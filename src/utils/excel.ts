import * as XLSX from 'xlsx';

export interface AlumniImportRow {
  admissionNumber: string;
  name: string;
  passoutBatchYear: string;
  completedClass?: string;
  zoneName?: string;
  phone?: string;
  email?: string;
  whatsappNumber?: string;
  currentStatus?: string;
  currentInstitution?: string;
  courseOrDegree?: string;
  currentCity?: string;
  currentState?: string;
  permanentAddress?: string;
  bloodGroup?: string;
  gender?: string;
}

export interface ValidatedImportResult {
  totalRows: number;
  validRows: AlumniImportRow[];
  invalidRows: { rowNumber: number; reason: string; data: any }[];
  errors: string[];
}

export const PREDEFINED_ZONES = [
  'Malappuram Central',
  'Edappal / Ponnani (Home Zone)',
  'Kozhikode & Northern Kerala',
  'Ernakulam & Southern Kerala',
  'GCC - UAE (Dubai / Abu Dhabi)',
  'GCC - Saudi Arabia (Jeddah / Riyadh)',
  'GCC - Qatar & Gulf Chapters',
  'Bangalore / Rest of India',
  'Overseas / Other',
];

/**
 * Generates and downloads the official DHDC Alumni Excel Demo Template
 */
export function downloadAlumniDemoTemplate() {
  const sampleData = [
    {
      'Admission No *': '1001',
      'Full Name *': 'Ahmad Bilal EK',
      'Batch *': '2024',
      'Completed Class': '10th Standard',
      'Zone / Chapter': 'Edappal / Ponnani (Home Zone)',
      'Phone Number': '9847123456',
      'WhatsApp Number': '9847123456',
      'Email': 'ahmad.bilal@example.com',
      'Gender': 'Male',
      'Blood Group': 'O+',
      'Current Status': 'Higher Studies',
      'Current College or Org': 'Farook College, Calicut',
      'Course or Designation': 'Higher Secondary (Science)',
      'Current City': 'Edappal',
      'State': 'Kerala',
      'Permanent Address': 'Baitul Noor, Manoor PO, Edappal',
    },
    {
      'Admission No *': '1002',
      'Full Name *': 'Sayyid Salman Al-Bukhari',
      'Batch *': '2023',
      'Completed Class': '10th Standard',
      'Zone / Chapter': 'GCC - UAE (Dubai / Abu Dhabi)',
      'Phone Number': '+971501234567',
      'WhatsApp Number': '+971501234567',
      'Email': 'salman.uae@example.com',
      'Gender': 'Male',
      'Blood Group': 'B+',
      'Current Status': 'Employed',
      'Current College or Org': 'Al Zahra Medical Logistics, Dubai',
      'Course or Designation': 'Operations Coordinator',
      'Current City': 'Dubai',
      'State': 'Dubai / UAE',
      'Permanent Address': 'Madeena Manzil, Ponnani',
    },
    {
      'Admission No *': '1003',
      'Full Name *': 'Shabeer Rahman PT',
      'Batch *': '2025',
      'Completed Class': '10th Standard',
      'Zone / Chapter': 'Malappuram Central',
      'Phone Number': '9447654321',
      'WhatsApp Number': '9447654321',
      'Email': 'shabeer.pt@example.com',
      'Gender': 'Male',
      'Blood Group': 'A+',
      'Current Status': 'Higher Studies',
      'Current College or Org': 'Darul Huda Islamic University',
      'Course or Designation': 'Degree Secondary',
      'Current City': 'Chemmad',
      'State': 'Kerala',
      'Permanent Address': 'Puthanveettil, Manoor',
    },
  ];

  const workbook = XLSX.utils.book_new();

  // Sheet 1: Alumni Data Template
  const dataSheet = XLSX.utils.json_to_sheet(sampleData);
  dataSheet['!cols'] = [
    { wch: 16 }, // Admission No
    { wch: 28 }, // Full Name
    { wch: 16 }, // Batch
    { wch: 18 }, // Completed Class
    { wch: 32 }, // Zone / Chapter
    { wch: 16 }, // Phone Number
    { wch: 16 }, // WhatsApp
    { wch: 26 }, // Email
    { wch: 10 }, // Gender
    { wch: 12 }, // Blood Group
    { wch: 18 }, // Current Status
    { wch: 30 }, // Current College
    { wch: 26 }, // Course
    { wch: 16 }, // Current City
    { wch: 16 }, // State
    { wch: 36 }, // Address
  ];
  XLSX.utils.book_append_sheet(workbook, dataSheet, 'Alumni Import');

  // Sheet 2: Institutional Zones Reference
  const zonesData = PREDEFINED_ZONES.map((z, idx) => ({
    'Sl No': idx + 1,
    'Institutional Zone Name': z,
    'Region': z.includes('GCC') ? 'International' : z.includes('Bangalore') ? 'India' : 'Kerala',
    'Notes': 'Copy exact zone name to Alumni Import sheet',
  }));
  const zonesSheet = XLSX.utils.json_to_sheet(zonesData);
  zonesSheet['!cols'] = [{ wch: 8 }, { wch: 36 }, { wch: 16 }, { wch: 45 }];
  XLSX.utils.book_append_sheet(workbook, zonesSheet, 'Allowed Zones Reference');

  // Instructions Sheet
  const instructions = [
    { 'FALAH DHDC ALUMNI BULK IMPORT GUIDE': '1. Columns marked with (*) are MANDATORY (Admission No, Full Name, Batch).' },
    { 'FALAH DHDC ALUMNI BULK IMPORT GUIDE': '2. Admission No must be unique. Duplicate admission numbers will update existing records.' },
    { 'FALAH DHDC ALUMNI BULK IMPORT GUIDE': '3. Batch should be the batch year (e.g., 2024, 2025).' },
    { 'FALAH DHDC ALUMNI BULK IMPORT GUIDE': '4. Initial login accounts will automatically be generated using Admission Number.' },
    { 'FALAH DHDC ALUMNI BULK IMPORT GUIDE': '5. Alumni will complete any remaining steps (Zone/Photo/Address) during initial login.' },
  ];
  const guideSheet = XLSX.utils.json_to_sheet(instructions);
  XLSX.utils.book_append_sheet(workbook, guideSheet, 'Instructions');

  XLSX.writeFile(workbook, 'FALAH_DHDC_Alumni_Import_Template.xlsx');
}

/**
 * Finds the best matching header key in a parsed Excel row.
 * Prefers exact normalized matches before substring matches, and honors exclusions
 * so columns like "Admission Year" never shadow "Admission No *".
 */
function findHeaderKey(
  row: Record<string, any>,
  exactPatterns: string[],
  includePatterns: string[],
  excludePatterns: string[] = []
): string | undefined {
  const keys = Object.keys(row);
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

  for (const pat of exactPatterns) {
    const normPat = normalize(pat);
    const match = keys.find((k) => normalize(k) === normPat);
    if (match) return match;
  }

  for (const pat of includePatterns) {
    const normPat = normalize(pat);
    const match = keys.find((k) => {
      const nk = normalize(k);
      if (excludePatterns.some((ex) => nk.includes(normalize(ex)))) return false;
      return nk.includes(normPat);
    });
    if (match) return match;
  }

  return undefined;
}

/**
 * Safely converts an Excel cell value to a trimmed string (handles numbers/dates).
 */
function cellToString(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return '';
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(value).trim();
}

/**
 * Converts an Excel date cell (Date, serial number, DD/MM/YYYY, or YYYY-MM-DD)
 * into a YYYY-MM-DD string.
 */
function normalizeExcelDate(value: unknown): string | undefined {
  if (value === null || value === undefined || value === '') return undefined;

  if (value instanceof Date) {
    if (isNaN(value.getTime())) return undefined;
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const fromSerial = (serial: number): string | undefined => {
    if (!isFinite(serial) || serial <= 0) return undefined;
    const excelEpochMs = Date.UTC(1899, 11, 30);
    const dt = new Date(excelEpochMs + Math.round(serial) * 86400000);
    if (isNaN(dt.getTime())) return undefined;
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  if (typeof value === 'number') {
    return fromSerial(value);
  }

  const s = String(value).trim();
  if (!s) return undefined;

  // Numeric string Excel serial date (e.g. "46308")
  if (/^\d{4,6}(\.\d+)?$/.test(s)) {
    return fromSerial(Number(s));
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3];
    const dt = new Date(`${year}-${month}-${day}T00:00:00Z`);
    if (!isNaN(dt.getTime())) return `${year}-${month}-${day}`;
  }

  // YYYY-MM-DD or ISO-like
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return s;
}

/**
 * Extracts non-empty row objects from a worksheet, skipping blank rows and
 * detecting the header row if a title/banner row precedes it.
 */
function parseWorksheetRows(worksheet: XLSX.WorkSheet): any[] {
  const initialRows = XLSX.utils.sheet_to_json(worksheet, {
    defval: '',
    blankrows: false,
  }) as Record<string, any>[];

  if (initialRows.length === 0) return [];

  const keys = Object.keys(initialRows[0]);
  const emptyHeaderCount = keys.filter((k) => k.startsWith('__EMPTY')).length;
  const hasRealHeader = keys.some((k) => {
    const nk = k.toLowerCase().replace(/[^a-z0-9]/g, '');
    return nk.includes('admission') || nk.includes('adno') || nk.includes('admno');
  });

  if (!hasRealHeader && emptyHeaderCount >= Math.max(1, Math.floor(keys.length / 2))) {
    const matrix = XLSX.utils.sheet_to_json(worksheet, {
      header: 1,
      defval: '',
      blankrows: false,
    }) as any[][];

    const headerRowIndex = matrix.findIndex(
      (r) =>
        Array.isArray(r) &&
        r.some((cell) => {
          const nk = String(cell ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
          return nk.includes('admission') || nk === 'adno' || nk === 'admno';
        })
    );

    if (headerRowIndex > 0) {
      return XLSX.utils.sheet_to_json(worksheet, {
        defval: '',
        blankrows: false,
        range: headerRowIndex,
      }) as Record<string, any>[];
    }
  }

  return initialRows;
}

/**
 * Parses uploaded Excel file into raw objects
 */
export async function parseAlumniExcel(file: File): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array', cellDates: true });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        resolve(parseWorksheetRows(worksheet));
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Validates parsed Excel rows against Alumni requirements
 */
export function validateAlumniRows(rows: any[]): ValidatedImportResult {
  const validRows: AlumniImportRow[] = [];
  const invalidRows: { rowNumber: number; reason: string; data: any }[] = [];
  const errors: string[] = [];
  const seenAdmissionNumbers = new Set<string>();

  rows.forEach((row, index) => {
    const rowNum = index + 2; // Accounting for 1-based index and header row

    // Ignore completely blank rows
    const hasAnyValue = Object.values(row).some((v) => cellToString(v) !== '');
    if (!hasAnyValue) return;

    const admKey = findHeaderKey(
      row,
      ['admission no', 'admission number', 'ad no', 'adm no', 'adno', 'admno', 'reg no', 'roll no'],
      ['admission', 'adno', 'admno'],
      ['year', 'date', 'status', 'class', 'batch', 'type', 'mode', 'fee', 'category']
    );
    const nameKey = findHeaderKey(
      row,
      ['full name', 'alumni name', 'alumnus name', 'student name', 'name'],
      ['fullname', 'alumniname', 'alumnusname', 'studentname', 'name'],
      ['zone', 'chapter', 'college', 'school', 'org', 'company', 'institution', 'course', 'father', 'mother', 'guardian', 'parent', 'level', 'city', 'state', 'country', 'batch']
    );
    const batchKey = findHeaderKey(
      row,
      ['batch', 'batch year', 'passout batch', 'passout year', 'passout batch year', 'passing year', 'year of passing', 'year'],
      ['passout', 'batch', 'passingyear', 'year'],
      ['admissionyear', 'date', 'dob', 'birth']
    );
    const completedClassKey = findHeaderKey(
      row,
      ['completed class', 'class', 'last class'],
      ['completedclass', 'class']
    );
    const zoneKey = findHeaderKey(
      row,
      ['zone / chapter', 'zone', 'chapter', 'institutional zone'],
      ['zone', 'chapter']
    );
    const phoneKey = findHeaderKey(
      row,
      ['phone number', 'phone', 'mobile number', 'mobile', 'contact number', 'contact'],
      ['phone', 'mobile', 'contact'],
      ['whatsapp']
    );
    const whatsappKey = findHeaderKey(
      row,
      ['whatsapp number', 'whatsapp', 'wa number'],
      ['whatsapp']
    );
    const emailKey = findHeaderKey(
      row,
      ['email', 'email address', 'mail'],
      ['email', 'mail']
    );
    const genderKey = findHeaderKey(row, ['gender', 'sex'], ['gender', 'sex']);
    const bloodGroupKey = findHeaderKey(row, ['blood group', 'blood'], ['blood']);
    const statusKey = findHeaderKey(
      row,
      ['current status', 'status', 'occupation'],
      ['status', 'occupation'],
      ['admission', 'verification', 'marital']
    );
    const orgKey = findHeaderKey(
      row,
      ['current college or org', 'current institution', 'college', 'institution', 'organization', 'company'],
      ['college', 'org', 'institution', 'company', 'university']
    );
    const courseKey = findHeaderKey(
      row,
      ['course or designation', 'course', 'degree', 'designation'],
      ['course', 'designation', 'degree', 'job']
    );
    const cityKey = findHeaderKey(
      row,
      ['current city', 'city', 'place', 'location'],
      ['city', 'place', 'location']
    );
    const stateKey = findHeaderKey(row, ['state', 'current state'], ['state']);
    const addressKey = findHeaderKey(
      row,
      ['permanent address', 'address'],
      ['address'],
      ['email', 'mail', 'ip']
    );

    const rawAdm = admKey ? cellToString(row[admKey]).replace(/\.0$/, '') : '';
    const rawName = nameKey ? cellToString(row[nameKey]) : '';
    const rawBatch = batchKey ? cellToString(row[batchKey]).replace(/\.0$/, '') : '';

    if (!rawAdm) {
      invalidRows.push({ rowNumber: rowNum, reason: 'Missing Admission Number', data: row });
      return;
    }
    if (!rawName) {
      invalidRows.push({ rowNumber: rowNum, reason: 'Missing Full Name', data: row });
      return;
    }
    if (!rawBatch) {
      invalidRows.push({ rowNumber: rowNum, reason: 'Missing Batch', data: row });
      return;
    }
    if (seenAdmissionNumbers.has(rawAdm.toLowerCase())) {
      invalidRows.push({ rowNumber: rowNum, reason: `Duplicate Admission Number in spreadsheet: ${rawAdm}`, data: row });
      return;
    }

    seenAdmissionNumbers.add(rawAdm.toLowerCase());

    validRows.push({
      admissionNumber: rawAdm,
      name: rawName,
      passoutBatchYear: rawBatch,
      completedClass: completedClassKey ? cellToString(row[completedClassKey]) || '10th Standard' : '10th Standard',
      zoneName: zoneKey ? cellToString(row[zoneKey]) || undefined : undefined,
      phone: phoneKey ? cellToString(row[phoneKey]).replace(/\.0$/, '') || undefined : undefined,
      whatsappNumber: whatsappKey ? cellToString(row[whatsappKey]).replace(/\.0$/, '') || undefined : undefined,
      email: emailKey ? cellToString(row[emailKey]) || undefined : undefined,
      currentStatus: statusKey ? cellToString(row[statusKey]) || 'Higher Studies' : 'Higher Studies',
      currentInstitution: orgKey ? cellToString(row[orgKey]) || undefined : undefined,
      courseOrDegree: courseKey ? cellToString(row[courseKey]) || undefined : undefined,
      currentCity: cityKey ? cellToString(row[cityKey]) || undefined : undefined,
      currentState: stateKey ? cellToString(row[stateKey]) || 'Kerala' : 'Kerala',
      permanentAddress: addressKey ? cellToString(row[addressKey]) || undefined : undefined,
      bloodGroup: bloodGroupKey ? cellToString(row[bloodGroupKey]) || undefined : undefined,
      gender: genderKey ? cellToString(row[genderKey]) || undefined : undefined,
    });
  });

  return {
    totalRows: validRows.length + invalidRows.length,
    validRows,
    invalidRows,
    errors,
  };
}

// =========================================================================
// IFLAH FUND COLLECTION EXCEL UTILITIES
// =========================================================================

export interface IflahFundImportRow {
  admissionNumber: string;
  name?: string;
  levelName: string;
  amount: number;
  paymentDate?: string;
  paymentMethod?: string;
  transactionRef?: string;
  notes?: string;
}

export interface ValidatedIflahFundImportResult {
  totalRows: number;
  validRows: IflahFundImportRow[];
  invalidRows: { rowNumber: number; reason: string; data: any }[];
  errors: string[];
}

/**
 * Downloads official Excel template for IFLAH Fund Collection
 */
export function downloadIflahFundTemplate() {
  const sampleData = [
    {
      'Admission No *': '501',
      'Alumni Name': 'Mohamed Rashid',
      'Level (Rabee / Ramadan / Both) *': "Rabee'",
      'Amount (₹) *': 600,
      'Payment Mode': 'UPI',
      'Transaction Ref': 'UPI-492817291',
      'Payment Date (YYYY-MM-DD)': new Date().toISOString().split('T')[0],
      'Remarks / Notes': "Rabee' instalment contribution",
    },
    {
      'Admission No *': '502',
      'Alumni Name': 'Abdurahman K',
      'Level (Rabee / Ramadan / Both) *': 'Ramadan',
      'Amount (₹) *': 600,
      'Payment Mode': 'Bank Transfer',
      'Transaction Ref': 'NEFT-88291039',
      'Payment Date (YYYY-MM-DD)': new Date().toISOString().split('T')[0],
      'Remarks / Notes': 'Ramadan fund collection',
    },
    {
      'Admission No *': '503',
      'Alumni Name': 'ASHIQ CP',
      'Level (Rabee / Ramadan / Both) *': 'Both',
      'Amount (₹) *': 1200,
      'Payment Mode': 'UPI',
      'Transaction Ref': 'UPI-552019283',
      'Payment Date (YYYY-MM-DD)': new Date().toISOString().split('T')[0],
      'Remarks / Notes': 'Full annual payment (Rabee + Ramadan)',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  worksheet['!cols'] = [
    { wch: 16 }, // Admission No
    { wch: 22 }, // Alumni Name
    { wch: 32 }, // Level
    { wch: 14 }, // Amount
    { wch: 16 }, // Payment Mode
    { wch: 22 }, // Transaction Ref
    { wch: 24 }, // Payment Date
    { wch: 32 }, // Remarks
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'IFLAH_Fund_Collection');
  XLSX.writeFile(workbook, 'IFLAH_Fund_Collection_Demo_Template.xlsx');
}

/**
 * Parse an uploaded Excel file for IFLAH Fund imports
 */
export async function parseIflahFundExcel(file: File): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array', cellDates: true });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        resolve(parseWorksheetRows(worksheet));
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = (error) => reject(error);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Validate parsed IFLAH Fund rows
 */
export function validateIflahFundRows(
  rows: any[],
  knownAdmissionNumbers?: Set<string>
): ValidatedIflahFundImportResult {
  const validRows: IflahFundImportRow[] = [];
  const invalidRows: { rowNumber: number; reason: string; data: any }[] = [];
  const errors: string[] = [];
  const normalizedKnown =
    knownAdmissionNumbers && knownAdmissionNumbers.size > 0
      ? new Set(Array.from(knownAdmissionNumbers).map((a) => a.trim().replace(/\.0$/, '').toLowerCase()))
      : null;

  rows.forEach((row, index) => {
    const rowNum = index + 2;

    const hasAnyValue = Object.values(row).some((v) => cellToString(v) !== '');
    if (!hasAnyValue) return;

    const admKey = findHeaderKey(
      row,
      ['admission no', 'admission number', 'ad no', 'adm no', 'adno', 'admno', 'reg no', 'roll no'],
      ['admission', 'adno', 'admno'],
      ['year', 'date', 'status', 'class', 'batch', 'type', 'mode', 'fee', 'category']
    );
    const amountKey = findHeaderKey(
      row,
      ['amount', 'amount paid', 'paid amount', 'fee'],
      ['amount', 'paid', 'fee']
    );
    const levelKey = findHeaderKey(
      row,
      ['level', 'instalment', 'installment', 'term'],
      ['level', 'term', 'instalment', 'installment']
    );
    const nameKey = findHeaderKey(
      row,
      ['alumni name', 'alumnus name', 'full name', 'student name', 'name'],
      ['alumniname', 'alumnusname', 'fullname', 'studentname', 'name'],
      ['zone', 'chapter', 'level', 'bank', 'mode', 'method']
    );
    const modeKey = findHeaderKey(
      row,
      ['payment mode', 'payment method', 'mode', 'method'],
      ['mode', 'method']
    );
    const refKey = findHeaderKey(
      row,
      ['transaction ref', 'utr', 'reference', 'ref no', 'transaction id'],
      ['ref', 'transaction', 'utr']
    );
    const dateKey = findHeaderKey(
      row,
      ['payment date', 'date'],
      ['date'],
      ['update', 'create', 'birth', 'dob']
    );
    const notesKey = findHeaderKey(
      row,
      ['remarks / notes', 'remarks', 'notes', 'note', 'remark'],
      ['note', 'remark']
    );

    const rawAdm = admKey ? cellToString(row[admKey]).replace(/\.0$/, '') : '';
    const rawAmountStr = amountKey ? cellToString(row[amountKey]) : '';
    const cleanedAmountStr = rawAmountStr.replace(/[₹,\s]/g, '');
    const numAmount = parseFloat(cleanedAmountStr);

    if (!rawAdm) {
      invalidRows.push({ rowNumber: rowNum, reason: 'Missing Admission Number', data: row });
      return;
    }

    if (isNaN(numAmount) || numAmount <= 0) {
      invalidRows.push({ rowNumber: rowNum, reason: `Invalid Amount: "${rawAmountStr}" (must be > 0)`, data: row });
      return;
    }

    if (normalizedKnown && !normalizedKnown.has(rawAdm.toLowerCase())) {
      invalidRows.push({ rowNumber: rowNum, reason: `Admission Number "${rawAdm}" not found in Alumni Directory`, data: row });
      return;
    }

    const rawLevel = levelKey ? cellToString(row[levelKey]) : "Rabee'";
    const rawName = nameKey ? cellToString(row[nameKey]) : '';
    const rawMode = modeKey ? cellToString(row[modeKey]) : 'UPI';
    const rawRef = refKey ? cellToString(row[refKey]) : '';
    const rawDate = dateKey ? normalizeExcelDate(row[dateKey]) : undefined;
    const rawNotes = notesKey ? cellToString(row[notesKey]) : '';

    validRows.push({
      admissionNumber: rawAdm,
      name: rawName || undefined,
      levelName: rawLevel || "Rabee'",
      amount: numAmount,
      paymentMethod: rawMode || 'UPI',
      transactionRef: rawRef || undefined,
      paymentDate: rawDate,
      notes: rawNotes || undefined,
    });
  });

  return {
    totalRows: validRows.length + invalidRows.length,
    validRows,
    invalidRows,
    errors,
  };
}

/**
 * Export full IFLAH Fund Collection ledger to Excel (.xlsx)
 */
export function exportIflahFundLedger(donations: any[], cycleLabel: string) {
  const exportData = donations.map((d, index) => {
    const isCompleted = d.status === 'COMPLETED' || d.paidAmount >= d.targetAmount;
    const isPartial = d.paidAmount > 0 && d.paidAmount < d.targetAmount;
    const statusText = isCompleted ? 'FULLY PAID' : isPartial ? 'PARTIALLY PAID' : 'UNPAID / DUE';

    // Levels breakdown summary if available
    const levelsStr = d.levelsBreakdown
      ? d.levelsBreakdown.map((l: any) => `${l.levelName}: ₹${l.paid}/₹${l.target} (${l.isPaid ? 'PAID' : 'DUE'})`).join(' | ')
      : '';

    return {
      'Sl. No': index + 1,
      'Admission No': d.admissionNumber,
      'Alumnus Name': d.alumniName,
      'Batch': d.alumni?.passoutBatchYear || '',
      'Zone / Chapter': d.alumni?.zoneName || '',
      'Phone': d.alumni?.phone || '',
      'Collection Cycle': d.cycle?.label || cycleLabel,
      'Target Amount (₹)': d.targetAmount,
      'Amount Paid (₹)': d.paidAmount,
      'Balance Due (₹)': d.balanceAmount,
      'Status': statusText,
      'Levels Breakdown': levelsStr,
      'Last Payment Date': d.lastPaymentDate ? new Date(d.lastPaymentDate).toLocaleDateString('en-IN') : '',
      'Receipt No': d.receiptNumber || '',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  worksheet['!cols'] = [
    { wch: 8 },  // Sl. No
    { wch: 14 }, // Admission No
    { wch: 24 }, // Name
    { wch: 10 }, // Batch
    { wch: 22 }, // Zone
    { wch: 16 }, // Phone
    { wch: 30 }, // Cycle
    { wch: 16 }, // Target
    { wch: 16 }, // Paid
    { wch: 16 }, // Balance
    { wch: 16 }, // Status
    { wch: 40 }, // Levels Breakdown
    { wch: 18 }, // Last Payment Date
    { wch: 22 }, // Receipt No
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'IFLAH_Fund_Ledger');
  const safeLabel = cycleLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(workbook, `IFLAH_Fund_Ledger_${safeLabel}.xlsx`);
}
