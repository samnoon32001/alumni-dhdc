import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { parseLevels } from '@/utils/donationLevels';

function parseSafeDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return new Date();
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;

  const fromSerial = (serial: number): Date | null => {
    if (!isFinite(serial) || serial <= 0) return null;
    const dt = new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000);
    return isNaN(dt.getTime()) ? null : dt;
  };

  if (typeof value === 'number') return fromSerial(value);

  const s = String(value).trim();
  if (!s) return new Date();

  if (/^\d{4,6}(\.\d+)?$/.test(s)) return fromSerial(Number(s));

  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3];
    const dt = new Date(`${year}-${month}-${day}T00:00:00Z`);
    return isNaN(dt.getTime()) ? null : dt;
  }

  const dt = new Date(s);
  return isNaN(dt.getTime()) ? null : dt;
}

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();
    const { cycleId, rows } = data;

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: 'No rows provided for import' }, { status: 400 });
    }

    // 1. Determine cycle
    let targetCycle = null;
    if (cycleId) {
      targetCycle = await prisma.alumniDonationCycle.findUnique({ where: { id: cycleId } });
    }
    if (!targetCycle) {
      targetCycle = await prisma.alumniDonationCycle.findFirst({
        where: { isCurrent: true },
        orderBy: { startDate: 'desc' },
      });
    }
    if (!targetCycle) {
      targetCycle = await prisma.alumniDonationCycle.findFirst({
        orderBy: { startDate: 'desc' },
      });
    }

    if (!targetCycle) {
      return NextResponse.json({ error: 'No active collection cycle found' }, { status: 404 });
    }

    const cycleLevels = parseLevels(targetCycle.description);
    const computedTarget = cycleLevels.reduce((s, l) => s + (l.target || 0), 0) || targetCycle.defaultTarget || 1200;

    // 2. Fetch all alumni into a Map for fast lookup
    const allAlumni = await prisma.alumni.findMany({
      select: { id: true, admissionNumber: true, name: true },
    });
    const alumniMap = new Map<string, { id: string; admissionNumber: string; name: string }>();
    allAlumni.forEach((a) => {
      alumniMap.set(a.admissionNumber.trim().replace(/\.0$/, '').toLowerCase(), a);
    });

    let importedCount = 0;
    let skippedCount = 0;
    const errors: string[] = [];
    const usedReceiptNumbers = new Set<string>();

    const generateUniqueReceipt = () => {
      const year = new Date().getFullYear();
      let candidate = '';
      do {
        candidate = `DHDC-IFLAH-${year}-${Math.floor(100000 + Math.random() * 900000)}`;
      } while (usedReceiptNumbers.has(candidate));
      usedReceiptNumbers.add(candidate);
      return candidate;
    };

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      try {
        const admNoKey = String(row.admissionNumber ?? '').trim().replace(/\.0$/, '').toLowerCase();
        const alumnus = alumniMap.get(admNoKey);

        if (!alumnus) {
          skippedCount++;
          errors.push(`Row ${i + 1}: Admission number "${row.admissionNumber}" not found in alumni records.`);
          continue;
        }

        const numAmount = Number(String(row.amount ?? '').replace(/[₹,\s]/g, ''));
        if (isNaN(numAmount) || numAmount <= 0) {
          skippedCount++;
          errors.push(`Row ${i + 1}: Invalid amount "${row.amount}" for alumnus ${alumnus.name}.`);
          continue;
        }

        const parsedDate = parseSafeDate(row.paymentDate);
        if (!parsedDate) {
          skippedCount++;
          errors.push(`Row ${i + 1}: Invalid payment date "${row.paymentDate}" for alumnus ${alumnus.name}.`);
          continue;
        }

        const levelName = String(row.levelName || "Rabee'").trim() || "Rabee'";
        const paymentMethod = String(row.paymentMethod || 'UPI').trim() || 'UPI';
        const transactionRef = row.transactionRef ? String(row.transactionRef).trim() : null;
        const notesStr = row.notes ? String(row.notes).trim() : 'Imported via Excel';
        const taggedNotes = `[Level: ${levelName}] ${notesStr}`.trim();
        const cleanReceiptNumber = generateUniqueReceipt();

        // Find or create AlumniDonation
        let donation = await prisma.alumniDonation.findFirst({
          where: {
            alumniId: alumnus.id,
            cycleId: targetCycle.id,
          },
        });

        const currentTarget = donation?.targetAmount || computedTarget;
        const currentPaid = donation?.paidAmount || 0;
        const newPaid = currentPaid + numAmount;
        const newBalance = Math.max(0, currentTarget - newPaid);
        const newStatus = newPaid >= currentTarget ? 'COMPLETED' : newPaid > 0 ? 'PARTIAL' : 'PENDING';

        if (!donation) {
          donation = await prisma.alumniDonation.create({
            data: {
              alumniId: alumnus.id,
              admissionNumber: alumnus.admissionNumber,
              alumniName: alumnus.name,
              cycleId: targetCycle.id,
              targetAmount: currentTarget,
              paidAmount: newPaid,
              balanceAmount: newBalance,
              status: newStatus,
              lastPaymentDate: parsedDate,
              paymentMethod,
              transactionRef,
              receiptNumber: cleanReceiptNumber,
              notes: taggedNotes,
              recordedByName: 'Excel Bulk Importer',
            },
          });
        } else {
          donation = await prisma.alumniDonation.update({
            where: { id: donation.id },
            data: {
              paidAmount: newPaid,
              balanceAmount: newBalance,
              status: newStatus,
              lastPaymentDate: parsedDate,
              paymentMethod,
              transactionRef: transactionRef || donation.transactionRef,
              receiptNumber: donation.receiptNumber || cleanReceiptNumber,
              notes: taggedNotes,
              recordedByName: 'Excel Bulk Importer',
            },
          });
        }

        // Create Payment Record
        await prisma.alumniPaymentRecord.create({
          data: {
            donationId: donation.id,
            amount: numAmount,
            paymentDate: parsedDate,
            paymentMethod,
            transactionRef,
            receiptNumber: cleanReceiptNumber,
            notes: taggedNotes,
            recordedByName: 'Excel Bulk Importer',
          },
        });

        importedCount++;
      } catch (rowErr: any) {
        skippedCount++;
        errors.push(`Row ${i + 1} (Ad.No "${row?.admissionNumber}"): ${rowErr?.message || 'Failed to save row'}`);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Successfully imported ${importedCount} payment records into ${targetCycle.label}!`,
      importedCount,
      skippedCount,
      errors: errors.slice(0, 10), // return top 10 errors if any
    });
  } catch (err: any) {
    console.error('Bulk Import Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to import payments' }, { status: 500 });
  }
}
