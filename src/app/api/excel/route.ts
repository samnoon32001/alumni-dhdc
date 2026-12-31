import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import type { AlumniImportRow } from '@/utils/excel';

function toOptString(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const s = String(value).trim();
  return s ? s : undefined;
}

export async function POST(req: NextRequest) {
  try {
    const { rows } = await req.json();

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: 'No rows provided for import' }, { status: 400 });
    }

    let successCount = 0;
    const errors: string[] = [];

    // Cache existing zones for fast lookup
    const existingZones = await prisma.alumniZone.findMany();
    const zoneMap = new Map<string, string>();
    existingZones.forEach((z) => {
      zoneMap.set(z.name.toLowerCase().trim(), z.id);
    });

    for (const r of rows as AlumniImportRow[]) {
      try {
        const cleanAdm = String(r.admissionNumber ?? '').trim().replace(/\.0$/, '');
        const cleanName = String(r.name ?? '').trim();
        const cleanBatch = String(r.passoutBatchYear ?? '').trim().replace(/\.0$/, '');

        if (!cleanAdm || !cleanName || !cleanBatch) {
          errors.push(`Skipped row with missing required fields (Ad.No: "${cleanAdm}", Name: "${cleanName}", Batch: "${cleanBatch}").`);
          continue;
        }

        const completedClass = toOptString(r.completedClass) || '10th Standard';
        const phone = toOptString(r.phone)?.replace(/\.0$/, '');
        const whatsappNumber = toOptString(r.whatsappNumber)?.replace(/\.0$/, '');
        const email = toOptString(r.email);
        const gender = toOptString(r.gender);
        const bloodGroup = toOptString(r.bloodGroup);
        const currentStatus = toOptString(r.currentStatus) || 'Higher Studies';
        const currentInstitution = toOptString(r.currentInstitution);
        const courseOrDegree = toOptString(r.courseOrDegree);
        const currentCity = toOptString(r.currentCity);
        const currentState = toOptString(r.currentState) || 'Kerala';
        const permanentAddress = toOptString(r.permanentAddress);
        const rawZoneName = toOptString(r.zoneName);

        // Zone resolution
        let zoneId: string | null = null;
        let zoneName: string | null = null;
        if (rawZoneName) {
          const zTrim = rawZoneName;
          const existingId = zoneMap.get(zTrim.toLowerCase());
          if (existingId) {
            zoneId = existingId;
            zoneName = zTrim;
          } else {
            // Auto-create new zone
            const region = zTrim.includes('GCC') ? 'International' : zTrim.includes('Bangalore') ? 'India' : 'Kerala';
            const newZone = await prisma.alumniZone.create({
              data: { name: zTrim, region, isActive: true },
            }).catch(() => null);
            if (newZone) {
              zoneId = newZone.id;
              zoneName = newZone.name;
              zoneMap.set(zTrim.toLowerCase(), newZone.id);
            }
          }
        }

        // Upsert Alumni
        const savedAlumni = await prisma.alumni.upsert({
          where: { admissionNumber: cleanAdm },
          update: {
            name: cleanName,
            passoutBatchYear: cleanBatch,
            completedClass,
            phone,
            whatsappNumber,
            email,
            gender,
            bloodGroup,
            zoneId: zoneId || undefined,
            zoneName: zoneName || undefined,
            currentStatus,
            currentInstitution,
            courseOrDegree,
            currentCity,
            currentState,
            permanentAddress,
          },
          create: {
            admissionNumber: cleanAdm,
            name: cleanName,
            passoutBatchYear: cleanBatch,
            completedClass,
            phone: phone || null,
            whatsappNumber: whatsappNumber || null,
            email: email || null,
            gender: gender || null,
            bloodGroup: bloodGroup || null,
            zoneId: zoneId || null,
            zoneName: zoneName || null,
            currentStatus,
            currentInstitution: currentInstitution || null,
            courseOrDegree: courseOrDegree || null,
            currentCity: currentCity || null,
            currentState,
            permanentAddress: permanentAddress || null,
            isProfileCompleted: !!(zoneId && permanentAddress),
            completedSteps: zoneId ? 2 : 0,
          },
        });

        // Ensure User account exists for this alumnus
        const defaultPass = `${cleanAdm}${cleanAdm}${cleanAdm}`;
        const savedUser = await prisma.user.upsert({
          where: { username: cleanAdm },
          update: {
            role: 'alumni',
            name: cleanName,
            alumniId: savedAlumni.id,
            admissionNumber: cleanAdm,
            email,
            phone,
          },
          create: {
            id: `user-alumni-${savedAlumni.id}`,
            username: cleanAdm,
            role: 'alumni',
            name: cleanName,
            admissionNumber: cleanAdm,
            alumniId: savedAlumni.id,
            password: defaultPass,
            status: 'active',
            email: email || null,
            phone: phone || null,
          },
        });

        if (savedAlumni.userId !== savedUser.id) {
          await prisma.alumni.update({
            where: { id: savedAlumni.id },
            data: { userId: savedUser.id },
          });
        }

        successCount++;
      } catch (rowErr: any) {
        errors.push(`Error on row ${r.admissionNumber}: ${rowErr?.message}`);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Successfully imported ${successCount} alumni records!`,
      successCount,
      failedCount: errors.length,
      errors: errors.slice(0, 10),
    });
  } catch (err: any) {
    console.error('Bulk Import Error:', err);
    return NextResponse.json({ error: err?.message || 'Bulk import failed' }, { status: 500 });
  }
}
