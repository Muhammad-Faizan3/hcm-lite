import { describe, expect, it } from 'vitest';
import { normalizeEmployment } from '@/lib/employment';

describe('employment form validation', () => {
  it('normalizes a CNIC into 12345-1234567-1 format', () => {
    expect(normalizeEmployment({ cnic: '1234512345671' }).cnic).toBe('12345-1234567-1');
    expect(normalizeEmployment({ cnic: '12345-1234567-1' }).cnic).toBe('12345-1234567-1');
  });

  it('rejects malformed CNICs', () => {
    expect(() => normalizeEmployment({ cnic: '12345-123' })).toThrow(/CNIC/);
    expect(() => normalizeEmployment({ cnic: 'abcdefghijklm' })).toThrow(/CNIC/);
  });

  it('rejects dates in the future and impossible dates', () => {
    expect(() => normalizeEmployment({ dateOfBirth: '2999-01-01' })).toThrow(/future/);
    expect(() => normalizeEmployment({ dateOfBirth: 'not-a-date' })).toThrow(/valid date/);
  });

  it('rejects unknown enum values', () => {
    expect(() => normalizeEmployment({ gender: 'robot' })).toThrow(/gender/);
    expect(() => normalizeEmployment({ maritalStatus: 'complicated' })).toThrow(/marital status/);
    expect(() => normalizeEmployment({ employmentType: 'freelance' })).toThrow(/employment type/);
  });

  it('rejects negative previous salary', () => {
    expect(() =>
      normalizeEmployment({
        workHistory: [{ company: 'Acme', joiningDate: '2020-01-01', salary: -100 }],
      }),
    ).toThrow(/non-negative/);
  });

  it('rejects a leaving date before the joining date', () => {
    expect(() =>
      normalizeEmployment({
        workHistory: [{ company: 'Acme', joiningDate: '2020-06-01', leavingDate: '2019-06-01' }],
      }),
    ).toThrow(/before/);
  });

  it('requires a joining date for each work history entry', () => {
    expect(() => normalizeEmployment({ workHistory: [{ company: 'Acme' }] })).toThrow(/joining date/);
  });

  it('caps previous employment entries at 20', () => {
    const workHistory = Array.from({ length: 21 }, () => ({
      company: 'Acme',
      joiningDate: '2020-01-01',
      leavingDate: '2021-01-01',
    }));
    expect(() => normalizeEmployment({ workHistory })).toThrow(/at most 20/);
  });

  it('rejects invalid emergency contact phone numbers', () => {
    expect(() => normalizeEmployment({ emergency: { phone: 'call-me' } })).toThrow(/phone/);
  });

  it('rejects invalid four-digit passing years', () => {
    expect(() => normalizeEmployment({ education: [{ level: 'matric', passingYear: '18' }] })).toThrow(/year/);
    expect(() => normalizeEmployment({ education: [{ level: 'matric', passingYear: '1800' }] })).toThrow(/year/);
  });

  it('always returns the three education sections in order', () => {
    const result = normalizeEmployment({
      education: [{ level: 'graduation', institute: 'NED University', passingYear: '2018' }],
    });
    expect(result.education.map((row) => row.level)).toEqual(['matric', 'intermediate', 'graduation']);
    expect(result.education[2].institute).toBe('NED University');
  });

  it('drops unknown keys and stores a predictable shape', () => {
    const result = normalizeEmployment({ fatherName: 'Ali', unexpected: 'ignored' }) as unknown as Record<string, unknown>;
    expect(result.fatherName).toBe('Ali');
    expect(result.unexpected).toBeUndefined();
    expect(result.emergency).toEqual({ name: '', relationship: '', phone: '', address: '' });
  });
});
