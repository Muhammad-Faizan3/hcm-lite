import { httpError } from './helpers';
import {
  EDUCATION_LEVELS,
  EMPLOYMENT_TYPES,
  GENDERS,
  MARITAL_STATUSES,
  type EducationRecord,
  type EmploymentProfile,
  type WorkHistoryRecord,
} from './models';
import { isYmd, ymd } from './utils';

const text = (value: unknown, max = 200): string => String(value ?? '').trim().slice(0, max);
const lower = (value: unknown): string => text(value, 40).toLowerCase();

const dateValue = (value: unknown, label: string): string => {
  const result = text(value, 10);
  if (!result) return '';
  if (!isYmd(result)) throw httpError(400, `${label} must be a valid date`);
  if (result > ymd()) throw httpError(400, `${label} cannot be in the future`);
  return result;
};

const phoneValue = (value: unknown, label: string): string => {
  const result = text(value, 30);
  if (result && !/^[0-9+()\-\s]{7,25}$/.test(result)) {
    throw httpError(400, `${label} must be a valid phone number`);
  }
  return result;
};

const oneOf = (value: unknown, allowed: readonly string[], label: string): string => {
  const result = lower(value);
  if (!result) return '';
  if (!allowed.includes(result)) throw httpError(400, `Choose a valid ${label}`);
  return result;
};

const money = (value: unknown, label: string): number | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  const result = Number(value);
  if (!Number.isFinite(result) || result < 0) {
    throw httpError(400, `${label} must be a non-negative number`);
  }
  return Math.round(result * 100) / 100;
};

const objectValue = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

function normalizeEducation(value: unknown): EducationRecord[] {
  const input = Array.isArray(value) ? value : [];
  if (input.length > EDUCATION_LEVELS.length) {
    throw httpError(400, 'Only Matric, Intermediate and Graduation education records are supported');
  }

  const byLevel = new Map<string, EducationRecord>();
  for (const entry of input) {
    const row = objectValue(entry);
    const level = lower(row.level);
    if (!level) continue;
    if (!(EDUCATION_LEVELS as readonly string[]).includes(level)) {
      throw httpError(400, 'Choose a valid education level');
    }
    const passingYear = text(row.passingYear, 4);
    if (passingYear && (!/^\d{4}$/.test(passingYear) || +passingYear < 1950 || +passingYear > 2100)) {
      throw httpError(400, 'Passing year must be a four-digit year');
    }
    byLevel.set(level, {
      level: level as EducationRecord['level'],
      institute: text(row.institute, 150),
      passingYear,
      qualification: text(row.qualification, 150),
    });
  }

  return EDUCATION_LEVELS.map(
    (level) => byLevel.get(level) || { level, institute: '', passingYear: '', qualification: '' },
  );
}

function normalizeWorkHistory(value: unknown): WorkHistoryRecord[] {
  const input = Array.isArray(value) ? value : [];
  if (input.length > 20) throw httpError(400, 'You can add at most 20 previous jobs');

  const rows: WorkHistoryRecord[] = [];
  for (const entry of input) {
    const row = objectValue(entry);
    const company = text(row.company, 150);
    const designation = text(row.designation, 150);
    const joiningDate = dateValue(row.joiningDate, 'Previous joining date');
    const leavingDate = dateValue(row.leavingDate, 'Previous leaving date');
    const salary = money(row.salary, 'Previous salary');
    const reason = text(row.reason, 300);

    if (!company && !designation && !joiningDate && !leavingDate && salary === undefined && !reason) continue;
    if (!joiningDate) throw httpError(400, 'Previous joining date is required for each work history entry');
    if (leavingDate && leavingDate < joiningDate) {
      throw httpError(400, 'Previous leaving date cannot be before the joining date');
    }
    rows.push({ company, designation, joiningDate, leavingDate, ...(salary === undefined ? {} : { salary }), reason });
  }
  return rows;
}

/**
 * Validates and normalizes the employment-form payload. Unknown keys are
 * dropped so the route always stores a predictable shape.
 */
export function normalizeEmployment(value: unknown): EmploymentProfile {
  const input = objectValue(value);
  const emergency = objectValue(input.emergency);
  const bank = objectValue(input.bank);
  const declaration = objectValue(input.declaration);

  const dob = dateValue(input.dateOfBirth, 'Date of birth');
  if (dob && dob < '1900-01-01') throw httpError(400, 'Date of birth is not valid');

  const rawCnic = text(input.cnic, 20).replace(/\s+/g, '');
  let cnic = '';
  if (rawCnic) {
    const match = /^(\d{5})-?(\d{7})-?(\d)$/.exec(rawCnic);
    if (!match) throw httpError(400, 'CNIC must be in 12345-1234567-1 format');
    cnic = `${match[1]}-${match[2]}-${match[3]}`;
  }

  return {
    fatherName: text(input.fatherName, 120),
    dateOfBirth: dob,
    cnic,
    gender: oneOf(input.gender, GENDERS, 'gender'),
    maritalStatus: oneOf(input.maritalStatus, MARITAL_STATUSES, 'marital status'),
    currentAddress: text(input.currentAddress, 400),
    permanentAddress: text(input.permanentAddress, 400),
    education: normalizeEducation(input.education),
    workHistory: normalizeWorkHistory(input.workHistory),
    totalExperience: text(input.totalExperience, 60),
    employmentType: oneOf(input.employmentType, EMPLOYMENT_TYPES, 'employment type'),
    emergency: {
      name: text(emergency.name, 120),
      relationship: text(emergency.relationship, 80),
      phone: phoneValue(emergency.phone, 'Emergency contact phone'),
      address: text(emergency.address, 300),
    },
    bank: {
      bankName: text(bank.bankName, 120),
      accountTitle: text(bank.accountTitle, 120),
      accountNumber: text(bank.accountNumber, 60),
      branch: text(bank.branch, 120),
    },
    declaration: {
      employeeSignature: text(declaration.employeeSignature, 120),
      signedDate: dateValue(declaration.signedDate, 'Declaration date'),
      companySignature: text(declaration.companySignature, 120),
    },
  };
}
