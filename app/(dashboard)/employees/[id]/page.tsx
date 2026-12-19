'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Alert, Empty, Field, Toast, useToast } from '@/components/ui';
import api, { errMsg } from '@/lib/client/api';
import {
  DOCUMENT_EXPIRY_LABELS,
  EMPLOYMENT_STATUS_LABELS,
  type BankDetails,
  type Company,
  type DeclarationInfo,
  type DocumentKind,
  type EducationLevel,
  type EmergencyContact,
  type EmployeeHistoryRecord,
  type EmployeeDocumentMeta,
  type EmployeeRecord,
  type EmploymentProfile,
  type EmploymentStatus,
  type OrganizationData,
  type PersonLite,
  type Salary,
  type WorkHistoryRecord,
} from '@/lib/client/types';

const EMPLOYMENT_STATUSES = Object.keys(EMPLOYMENT_STATUS_LABELS) as EmploymentStatus[];

const HISTORY_LABELS: Record<string, string> = {
  profile_update: 'Profile updated',
  department_transfer: 'Department transfer',
  designation_change: 'Designation change',
  promotion: 'Promotion',
  status_change: 'Status change',
  manager_change: 'Reporting manager change',
};

const refId = (value?: { _id?: string } | string | null): string =>
  value ? (typeof value === 'string' ? value : value._id || '') : '';

const EDUCATION_LABELS: Record<EducationLevel, string> = {
  matric: 'Matric',
  intermediate: 'Intermediate',
  graduation: 'Graduation',
};

const DOCUMENT_LABELS: Array<[DocumentKind, string]> = [
  ['cnic', 'CNIC copy'],
  ['photograph', 'Passport size photograph'],
  ['certificates', 'Educational certificates'],
  ['experience', 'Experience letter'],
  ['cv', 'Updated CV'],
];

interface FormState {
  name: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  manager: string;
  employmentStatus: EmploymentStatus;
  joinDate: string;
  salary: Salary;
  employment: EmploymentProfile;
}

const blankEmployment = (): EmploymentProfile => ({
  fatherName: '',
  dateOfBirth: '',
  cnic: '',
  gender: '',
  maritalStatus: '',
  currentAddress: '',
  permanentAddress: '',
  education: (Object.keys(EDUCATION_LABELS) as EducationLevel[]).map((level) => ({
    level,
    institute: '',
    passingYear: '',
    qualification: '',
  })),
  workHistory: [],
  totalExperience: '',
  employmentType: 'permanent',
  emergency: { name: '', relationship: '', phone: '', address: '' },
  bank: { bankName: '', accountTitle: '', accountNumber: '', branch: '' },
  declaration: { employeeSignature: '', signedDate: '', companySignature: '' },
});

function loadEmployment(value?: EmploymentProfile): EmploymentProfile {
  const base = blankEmployment();
  if (!value) return base;
  const education = base.education.map((row) => {
    const saved = value.education?.find((entry) => entry.level === row.level);
    return saved ? { ...row, ...saved } : row;
  });
  return {
    ...base,
    ...value,
    education,
    workHistory: (value.workHistory || []).map((row) => ({
      ...row,
      salary: row.salary === null ? undefined : row.salary,
    })),
    emergency: { ...base.emergency, ...(value.emergency || {}) },
    bank: { ...base.bank, ...(value.bank || {}) },
    declaration: { ...base.declaration, ...(value.declaration || {}) },
  };
}

const dateInput = (value?: string): string => (value ? String(value).slice(0, 10) : '');

const fromEmployee = (employee: EmployeeRecord): FormState => ({
  name: employee.name,
  email: employee.email,
  phone: employee.phone || '',
  department: employee.department || '',
  designation: employee.designation || '',
  manager: refId(employee.manager),
  employmentStatus: employee.employmentStatus || 'active',
  joinDate: dateInput(employee.joinDate),
  salary: { ...employee.salary },
  employment: loadEmployment(employee.employment),
});

const sizeLabel = (size: number): string =>
  size >= 1024 * 1024 ? `${(size / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(size / 1024))} KB`;

export default function EmploymentFormPage() {
  const { user } = useAuth();
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const [employee, setEmployee] = useState<EmployeeRecord | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [company, setCompany] = useState<Pick<Company, 'name' | 'address' | 'departments'> | null>(null);
  const [org, setOrg] = useState<OrganizationData>({ departments: [], designations: [] });
  const [people, setPeople] = useState<PersonLite[]>([]);
  const [documents, setDocuments] = useState<EmployeeDocumentMeta[]>([]);
  const [expiryDrafts, setExpiryDrafts] = useState<Partial<Record<DocumentKind, string>>>({});
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState<DocumentKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, say] = useToast();

  const canEdit = !!user && ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'].includes(user.role);
  const isSelf = !!user && !!id && String(user._id) === id;
  const canManageDocuments = canEdit || isSelf;

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [employeeResponse, documentResponse, companyResponse, orgResponse, peopleResponse] = await Promise.all([
        api.get<EmployeeRecord>(`/users/${id}`),
        api.get<EmployeeDocumentMeta[]>(`/users/${id}/documents`).catch(() => ({ data: [] as EmployeeDocumentMeta[] })),
        api.get<Company>('/company'),
        api.get<OrganizationData>('/organization').catch(() => ({ data: { departments: [], designations: [] } })),
        api.get<PersonLite[]>('/users/directory').catch(() => ({ data: [] as PersonLite[] })),
      ]);
      setEmployee(employeeResponse.data);
      setForm(fromEmployee(employeeResponse.data));
      setDocuments(documentResponse.data);
      setCompany(companyResponse.data);
      setOrg(orgResponse.data);
      setPeople(peopleResponse.data);
      setError('');
    } catch (loadError) {
      setError(errMsg(loadError));
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!user) return null;
  if (!canEdit && !isSelf) {
    return (
      <>
        <h1>Employment form</h1>
        <div className="card">
          <Empty>You can only view your own employment form.</Empty>
          <div className="row" style={{ justifyContent: 'center', marginBottom: 0 }}>
            <Link className="btn ghost" href="/profile">
              Go to my profile
            </Link>
          </div>
        </div>
      </>
    );
  }

  const update = (patch: Partial<FormState>) => setForm((current) => (current ? { ...current, ...patch } : current));
  const updateEmployment = (patch: Partial<EmploymentProfile>) =>
    setForm((current) => (current ? { ...current, employment: { ...current.employment, ...patch } } : current));
  const updateEmergency = (patch: Partial<EmergencyContact>) =>
    setForm((current) =>
      current
        ? { ...current, employment: { ...current.employment, emergency: { ...current.employment.emergency, ...patch } } }
        : current,
    );
  const updateBank = (patch: Partial<BankDetails>) =>
    setForm((current) =>
      current ? { ...current, employment: { ...current.employment, bank: { ...current.employment.bank, ...patch } } } : current,
    );
  const updateDeclaration = (patch: Partial<DeclarationInfo>) =>
    setForm((current) =>
      current
        ? { ...current, employment: { ...current.employment, declaration: { ...current.employment.declaration, ...patch } } }
        : current,
    );

  const updateEducation = (level: EducationLevel, key: 'institute' | 'passingYear' | 'qualification', value: string) =>
    setForm((current) =>
      current
        ? {
            ...current,
            employment: {
              ...current.employment,
              education: current.employment.education.map((row) =>
                row.level === level ? { ...row, [key]: value } : row,
              ),
            },
          }
        : current,
    );

  const updateJob = <K extends keyof WorkHistoryRecord>(index: number, key: K, value: WorkHistoryRecord[K]) =>
    setForm((current) =>
      current
        ? {
            ...current,
            employment: {
              ...current.employment,
              workHistory: current.employment.workHistory.map((row, rowIndex) =>
                rowIndex === index ? { ...row, [key]: value } : row,
              ),
            },
          }
        : current,
    );

  const addJob = () =>
    setForm((current) =>
      current
        ? {
            ...current,
            employment: {
              ...current.employment,
              workHistory: [
                ...current.employment.workHistory,
                { company: '', designation: '', joiningDate: '', leavingDate: '', reason: '' },
              ],
            },
          }
        : current,
    );

  const removeJob = (index: number) =>
    setForm((current) =>
      current
        ? {
            ...current,
            employment: {
              ...current.employment,
              workHistory: current.employment.workHistory.filter((_, rowIndex) => rowIndex !== index),
            },
          }
        : current,
    );

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form || !id || !employee) return;
    setBusy(true);
    setError('');
    try {
      await api.put(`/users/${id}`, {
        name: form.name,
        email: form.email,
        phone: form.phone,
        department: form.department,
        designation: form.designation,
        manager: form.manager || undefined,
        employmentStatus: form.employmentStatus,
        joinDate: form.joinDate || undefined,
        employment: form.employment,
      });
      const salaryChanged =
        form.salary.basic !== employee.salary.basic ||
        form.salary.allowances !== employee.salary.allowances ||
        form.salary.deductions !== employee.salary.deductions;
      if (salaryChanged) await api.put(`/salary/${id}`, form.salary);
      setEditing(false);
      say('Employment form saved');
      await load();
    } catch (saveError) {
      setError(errMsg(saveError));
    } finally {
      setBusy(false);
    }
  };

  const uploadDocument = async (kind: DocumentKind, file: File | undefined) => {
    if (!file || !id) return;
    setUploading(kind);
    try {
      const data = new FormData();
      data.append('kind', kind);
      data.append('file', file);
      if (expiryDrafts[kind]) data.append('expiryDate', expiryDrafts[kind]);
      await api.post(`/users/${id}/documents`, data);
      say('Document uploaded');
      const response = await api.get<EmployeeDocumentMeta[]>(`/users/${id}/documents`);
      setDocuments(response.data);
    } catch (uploadError) {
      say(errMsg(uploadError), 'err');
    } finally {
      setUploading(null);
    }
  };

  const updateExpiry = async (kind: DocumentKind, value: string) => {
    if (!id) return;
    const document = documents.find((item) => item.kind === kind);
    setExpiryDrafts((current) => ({ ...current, [kind]: value }));
    if (!document) return;
    try {
      const response = await api.put<EmployeeDocumentMeta>(`/users/${id}/documents/${document._id}`, {
        expiryDate: value || null,
      });
      setDocuments((current) => current.map((item) => (item._id === document._id ? response.data : item)));
      say(value ? 'Expiry date saved' : 'Expiry date cleared');
    } catch (expiryError) {
      say(errMsg(expiryError), 'err');
    }
  };

  const downloadDocument = async (document: EmployeeDocumentMeta) => {
    if (!id) return;
    try {
      const response = await api.get(`/users/${id}/documents/${document._id}`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data as Blob);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = document.name;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      say(errMsg(downloadError), 'err');
    }
  };

  const deleteDocument = async (document: EmployeeDocumentMeta) => {
    if (!id) return;
    if (!window.confirm(`Delete ${document.name}?`)) return;
    try {
      await api.delete(`/users/${id}/documents/${document._id}`);
      setDocuments((current) => current.filter((item) => item._id !== document._id));
      say('Document deleted');
    } catch (deleteError) {
      say(errMsg(deleteError), 'err');
    }
  };

  if (!form || !employee) {
    return (
      <>
        <h1>Employment form</h1>
        <Alert msg={error} />
        {!error && <div className="card empty">Loading…</div>}
      </>
    );
  }

  const input = (
    label: ReactNode,
    value: string | undefined,
    onChange: (value: string) => void,
    options: {
      type?: string;
      min?: number;
      max?: string;
      placeholder?: string;
      pattern?: string;
      wide?: boolean;
      readOnly?: boolean;
    } = {},
  ) => (
    <Field label={label}>
      <input
        type={options.type || 'text'}
        value={value || ''}
        onChange={(event) => onChange(event.target.value)}
        disabled={!editing}
        readOnly={options.readOnly}
        min={options.min}
        max={options.max}
        placeholder={options.placeholder}
        pattern={options.pattern}
        className={options.wide ? 'span-2' : undefined}
      />
    </Field>
  );

  const documentKinds = DOCUMENT_LABELS.map(([kind, label]) => ({
    kind,
    label,
    items: documents.filter((document) => document.kind === kind),
  }));

  const departmentNames = Array.from(
    new Set([
      ...org.departments.filter((row) => row.active).map((row) => row.name),
      ...(company?.departments || []),
    ]),
  ).sort((a, b) => a.localeCompare(b));

  const designationNames = org.designations
    .filter((row) => row.active)
    .filter((row) => {
      if (!form.department) return true;
      const owner = typeof row.department === 'object' && row.department ? row.department.name : '';
      return !owner || owner === form.department;
    })
    .map((row) => row.title)
    .sort((a, b) => a.localeCompare(b));

  const managerChoices = people.filter((person) => person._id !== id);
  const historyRows: EmployeeHistoryRecord[] = [...(employee.history || [])].reverse();

  return (
    <>
      <div className="row print-hide">
        <Link className="btn ghost sm" href={canEdit ? '/employees' : '/profile'}>
          ← {canEdit ? 'Employees' : 'Profile'}
        </Link>
        <div className="sp" />
        {canEdit && !editing && (
          <button type="button" className="btn" onClick={() => setEditing(true)}>
            Edit form
          </button>
        )}
        <button type="button" className="btn ghost" onClick={() => window.print()}>
          Print / PDF
        </button>
      </div>

      <div className={`card form-doc ${editing ? 'editing' : 'view'}`}>
        <form onSubmit={save}>
          <div className="doc-head">
            <div>
              <h1>Employment Form</h1>
              <p>
                {company?.name || 'Company'} · {company?.address || ''}
              </p>
            </div>
            <div className="doc-meta">
              <b>{employee.empId || '—'}</b>
              <span>{employee.active ? 'Active employee' : 'Inactive employee'}</span>
            </div>
          </div>

          <Alert msg={error} />

          <section className="form-sec">
            <h2>1. Personal Information</h2>
            <div className="fgrid">
              {input('Full name', form.name, (value) => update({ name: value }))}
              {input('Father’s name', form.employment.fatherName, (value) => updateEmployment({ fatherName: value }))}
              {input('Date of birth', form.employment.dateOfBirth, (value) => updateEmployment({ dateOfBirth: value }), {
                type: 'date',
                max: new Date().toISOString().slice(0, 10),
              })}
              {input('CNIC number', form.employment.cnic, (value) => updateEmployment({ cnic: value }), {
                placeholder: '12345-1234567-1',
              })}
              <Field label="Gender">
                <select
                  value={form.employment.gender || ''}
                  disabled={!editing}
                  onChange={(event) => updateEmployment({ gender: event.target.value })}
                >
                  <option value="">Select…</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <Field label="Marital status">
                <select
                  value={form.employment.maritalStatus || ''}
                  disabled={!editing}
                  onChange={(event) => updateEmployment({ maritalStatus: event.target.value })}
                >
                  <option value="">Select…</option>
                  <option value="single">Single</option>
                  <option value="married">Married</option>
                  <option value="divorced">Divorced</option>
                  <option value="widowed">Widowed</option>
                </select>
              </Field>
              {input('Mobile number', form.phone, (value) => update({ phone: value }), { placeholder: '+92 300 1234567' })}
              {input('Email address', form.email, (value) => update({ email: value }), { type: 'email' })}
              <Field label="Current address">
                <textarea
                  rows={2}
                  value={form.employment.currentAddress || ''}
                  disabled={!editing}
                  onChange={(event) => updateEmployment({ currentAddress: event.target.value })}
                />
              </Field>
              <Field label="Permanent address">
                <textarea
                  rows={2}
                  value={form.employment.permanentAddress || ''}
                  disabled={!editing}
                  onChange={(event) => updateEmployment({ permanentAddress: event.target.value })}
                />
              </Field>
            </div>
          </section>

          <section className="form-sec">
            <h2>2. Educational Information</h2>
            <div className="scroll">
              <table className="form-table">
                <thead>
                  <tr>
                    <th>Level</th>
                    <th>Qualification</th>
                    <th>Institute name</th>
                    <th>Passing year</th>
                  </tr>
                </thead>
                <tbody>
                  {form.employment.education.map((row) => (
                    <tr key={row.level}>
                      <td>
                        <b>{EDUCATION_LABELS[row.level]}</b>
                      </td>
                      <td>
                        <input
                          value={row.qualification || ''}
                          disabled={!editing}
                          onChange={(event) => updateEducation(row.level, 'qualification', event.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          value={row.institute || ''}
                          disabled={!editing}
                          onChange={(event) => updateEducation(row.level, 'institute', event.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          value={row.passingYear || ''}
                          disabled={!editing}
                          placeholder="YYYY"
                          onChange={(event) => updateEducation(row.level, 'passingYear', event.target.value)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="form-sec">
            <h2>3. Employment History</h2>
            {form.employment.workHistory.length === 0 && <p className="sub">No previous employment recorded.</p>}
            {form.employment.workHistory.map((job, index) => (
              <div className="job-row" key={index}>
                <div className="fgrid">
                  {input('Previous company', job.company, (value) => updateJob(index, 'company', value))}
                  {input('Job title / designation', job.designation, (value) => updateJob(index, 'designation', value))}
                  {input('Joining date', job.joiningDate, (value) => updateJob(index, 'joiningDate', value), {
                    type: 'date',
                    max: new Date().toISOString().slice(0, 10),
                  })}
                  {input('Leaving date', job.leavingDate, (value) => updateJob(index, 'leavingDate', value), {
                    type: 'date',
                    max: new Date().toISOString().slice(0, 10),
                  })}
                  {input('Previous salary', job.salary === undefined ? '' : String(job.salary), (value) =>
                    updateJob(index, 'salary', value === '' ? undefined : Number(value)),
                  {
                    type: 'number',
                    min: 0,
                  })}
                  {input('Reason for leaving', job.reason, (value) => updateJob(index, 'reason', value))}
                </div>
                {editing && (
                  <button type="button" className="btn ghost sm print-hide" onClick={() => removeJob(index)}>
                    Remove job
                  </button>
                )}
              </div>
            ))}
            {editing && (
              <button type="button" className="btn ghost sm print-hide" onClick={addJob}>
                + Add previous job
              </button>
            )}
            <div className="fgrid" style={{ marginTop: 12 }}>
              {input('Total work experience', form.employment.totalExperience, (value) =>
                updateEmployment({ totalExperience: value }),
              { placeholder: 'e.g. 5 years 3 months' })}
            </div>
          </section>

          <section className="form-sec">
            <h2>4. Current Employment Details</h2>
            <div className="fgrid">
              <Field label="Position / designation">
                <input
                  list="form-designation-options"
                  value={form.designation}
                  disabled={!editing}
                  onChange={(event) => update({ designation: event.target.value })}
                />
                <datalist id="form-designation-options">
                  {designationNames.map((title) => (
                    <option key={title} value={title} />
                  ))}
                </datalist>
              </Field>
              <Field label="Department">
                <select
                  value={form.department}
                  disabled={!editing}
                  onChange={(event) => update({ department: event.target.value })}
                >
                  <option value="">Select…</option>
                  {departmentNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </Field>
              {input('Joining date', form.joinDate, (value) => update({ joinDate: value }), { type: 'date' })}
              <Field label="Employment type">
                <select
                  value={form.employment.employmentType || ''}
                  disabled={!editing}
                  onChange={(event) =>
                    updateEmployment({ employmentType: event.target.value as EmploymentProfile['employmentType'] })
                  }
                >
                  <option value="">Select…</option>
                  <option value="permanent">Permanent</option>
                  <option value="contract">Contract</option>
                  <option value="temporary">Temporary</option>
                  <option value="internship">Internship</option>
                </select>
              </Field>
              <Field label="Employment status">
                <select
                  value={form.employmentStatus}
                  disabled={!editing}
                  onChange={(event) => update({ employmentStatus: event.target.value as EmploymentStatus })}
                >
                  {EMPLOYMENT_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {EMPLOYMENT_STATUS_LABELS[value]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Reporting manager">
                <select
                  value={form.manager}
                  disabled={!editing}
                  onChange={(event) => update({ manager: event.target.value })}
                >
                  <option value="">Not assigned</option>
                  {managerChoices.map((person) => (
                    <option key={person._id} value={person._id}>
                      {person.name}
                      {person.designation ? ` — ${person.designation}` : ''}
                    </option>
                  ))}
                </select>
              </Field>
              {input('Basic salary', String(form.salary.basic), (value) => update({ salary: { ...form.salary, basic: +value } }), {
                type: 'number',
                min: 0,
              })}
              {input('Allowances', String(form.salary.allowances), (value) =>
                update({ salary: { ...form.salary, allowances: +value } }),
                { type: 'number', min: 0 },
              )}
              {input('Deductions', String(form.salary.deductions), (value) =>
                update({ salary: { ...form.salary, deductions: +value } }),
                { type: 'number', min: 0 },
              )}
              {input('Gross salary', String(form.salary.basic + form.salary.allowances), () => undefined, {
                readOnly: true,
              })}
            </div>
          </section>

          <section className="form-sec">
            <h2>5. Emergency Contact</h2>
            <div className="fgrid">
              {input('Contact person name', form.employment.emergency.name, (value) => updateEmergency({ name: value }))}
              {input('Relationship', form.employment.emergency.relationship, (value) =>
                updateEmergency({ relationship: value }),
              )}
              {input('Phone number', form.employment.emergency.phone, (value) => updateEmergency({ phone: value }), {
                placeholder: '+92 300 1234567',
              })}
              {input('Address', form.employment.emergency.address, (value) => updateEmergency({ address: value }), {
                wide: true,
              })}
            </div>
          </section>

          <section className="form-sec">
            <h2>6. Documents &amp; Bank Details</h2>
            <div className="doc-grid">
              {documentKinds.map(({ kind, label, items }) => (
                <div className="doc-item" key={kind}>
                  <b>{label}</b>
                  {items.length === 0 ? (
                    <small>Not uploaded</small>
                  ) : (
                    <ul>
                      {items.map((document) => (
                        <li key={document._id}>
                          <button type="button" className="doc-link" onClick={() => downloadDocument(document)}>
                            {document.name}
                          </button>
                          <small>{sizeLabel(document.size)}</small>
                          {document.expiryStatus !== 'none' && (
                            <small>
                              <span className={`badge b-${document.expiryStatus}`}>
                                {DOCUMENT_EXPIRY_LABELS[document.expiryStatus]}
                              </span>{' '}
                              {document.expiryDate || ''}
                            </small>
                          )}
                          {canManageDocuments && (
                            <button
                              type="button"
                              className="doc-remove print-hide"
                              aria-label={`Delete ${document.name}`}
                              onClick={() => deleteDocument(document)}
                            >
                              ×
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  {canManageDocuments && (
                    <label className="doc-expiry print-hide">
                      Expiry
                      <input
                        type="date"
                        aria-label={`${label} expiry date`}
                        value={expiryDrafts[kind] ?? items[0]?.expiryDate ?? ''}
                        onChange={(event) => void updateExpiry(kind, event.target.value)}
                      />
                    </label>
                  )}
                  {canManageDocuments && (
                    <label className="btn ghost sm doc-upload print-hide">
                      {uploading === kind ? 'Uploading…' : items.length ? 'Replace' : 'Upload'}
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                        disabled={uploading !== null}
                        onChange={(event) => {
                          void uploadDocument(kind, event.target.files?.[0]);
                          event.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>
              ))}
            </div>
            <h2 style={{ marginTop: 18 }}>Bank account details</h2>
            <div className="fgrid">
              {input('Bank name', form.employment.bank.bankName, (value) => updateBank({ bankName: value }))}
              {input('Account title', form.employment.bank.accountTitle, (value) => updateBank({ accountTitle: value }))}
              {input('Account number / IBAN', form.employment.bank.accountNumber, (value) =>
                updateBank({ accountNumber: value }),
              )}
              {input('Branch', form.employment.bank.branch, (value) => updateBank({ branch: value }))}
            </div>
          </section>

          <section className="form-sec">
            <h2>7. Declaration</h2>
            <p className="sub">
              I confirm that the information given above is true and complete. I understand that any false statement may
              result in disciplinary action or termination.
            </p>
            <div className="fgrid">
              {input('Employee signature', form.employment.declaration.employeeSignature, (value) =>
                updateDeclaration({ employeeSignature: value }),
              )}
              {input('Date', form.employment.declaration.signedDate, (value) => updateDeclaration({ signedDate: value }), {
                type: 'date',
                max: new Date().toISOString().slice(0, 10),
              })}
              {input('Company representative signature', form.employment.declaration.companySignature, (value) =>
                updateDeclaration({ companySignature: value }),
              )}
            </div>
            <div className="sig-grid">
              <div>
                <div className="sig-line" />
                <small>Employee signature</small>
              </div>
              <div>
                <div className="sig-line" />
                <small>Authorised representative</small>
              </div>
            </div>
          </section>

          <section className="form-sec">
            <h2>8. Employee History</h2>
            {historyRows.length === 0 ? (
              <p className="sub">No changes have been recorded yet.</p>
            ) : (
              <ul className="timeline">
                {historyRows.map((row, index) => (
                  <li key={`${row.type}-${index}`}>
                    <b>{HISTORY_LABELS[row.type] || row.type}</b>
                    <small>
                      {row.from || row.to ? (
                        <>
                          {row.from || '—'} → {row.to || '—'}
                          {' · '}
                        </>
                      ) : null}
                      {row.createdAt ? new Date(row.createdAt).toLocaleDateString() : ''}
                      {row.actorName ? ` · by ${row.actorName}` : ''}
                    </small>
                    {row.reason && (
                      <>
                        <br />
                        <small>{row.reason}</small>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {editing && (
            <div className="row print-hide" style={{ justifyContent: 'flex-end', margin: '18px 0 0' }}>
              <button type="button" className="btn ghost" onClick={() => setEditing(false)} disabled={busy}>
                Cancel
              </button>
              <button className="btn" disabled={busy}>
                {busy ? 'Saving…' : 'Save employment form'}
              </button>
            </div>
          )}
        </form>
      </div>
      <Toast t={toast} />
    </>
  );
}
