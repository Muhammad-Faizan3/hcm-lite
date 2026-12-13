'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Alert, Badge, Empty, Field, Modal, PasswordInput, Toast, useToast } from '@/components/ui';
import api, { errMsg } from '@/lib/client/api';
import {
  EMPLOYMENT_STATUS_LABELS,
  type Company,
  type EmployeeRecord,
  type EmploymentStatus,
  type OrganizationData,
  type Paginated,
  type PersonLite,
  type Role,
  type Salary,
} from '@/lib/client/types';

const PAGE_SIZE = 20;

const EMPLOYMENT_STATUSES = Object.keys(EMPLOYMENT_STATUS_LABELS) as EmploymentStatus[];

interface EmployeeForm {
  _id?: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  department: string;
  designation: string;
  manager: string;
  employmentStatus: EmploymentStatus;
  phone: string;
  salary: Salary;
}

const blank: EmployeeForm = {
  name: '',
  email: '',
  password: '',
  role: 'employee',
  department: '',
  designation: '',
  manager: '',
  employmentStatus: 'active',
  phone: '',
  salary: { basic: 0, allowances: 0, deductions: 0 },
};

const refId = (value?: { _id?: string } | string | null): string =>
  value ? (typeof value === 'string' ? value : value._id || '') : '';

export default function EmployeesPage() {
  const { user } = useAuth();
  const [list, setList] = useState<EmployeeRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const [department, setDepartment] = useState('');
  const [company, setCompany] = useState<Pick<Company, 'departments'>>({ departments: [] });
  const [org, setOrg] = useState<OrganizationData>({ departments: [], designations: [] });
  const [people, setPeople] = useState<PersonLite[]>([]);
  const [form, setForm] = useState<EmployeeForm | null>(null);
  const [error, setError] = useState('');
  const [toast, say] = useToast();

  const load = useCallback(
    () =>
      api
        .get<Paginated<EmployeeRecord> | EmployeeRecord[]>('/users', {
          params: {
            q,
            page,
            limit: PAGE_SIZE,
            status: status || undefined,
            employmentStatus: employmentStatus || undefined,
            department: department || undefined,
          },
        })
        .then((response) => {
          const data = response.data;
          if (Array.isArray(data)) {
            setList(data);
            setTotal(data.length);
            setPages(1);
          } else {
            setList(data.items);
            setTotal(data.total);
            setPages(data.pages || 1);
          }
        })
        .catch((loadError) => say(errMsg(loadError), 'err')),
    [q, page, status, employmentStatus, department, say],
  );

  useEffect(() => {
    const id = setTimeout(load, 250);
    return () => clearTimeout(id);
  }, [load]);

  useEffect(() => {
    api
      .get<Company>('/company')
      .then((response) => setCompany(response.data))
      .catch(() => undefined);
    api
      .get<OrganizationData>('/organization')
      .then((response) => setOrg(response.data))
      .catch(() => undefined);
    api
      .get<PersonLite[]>('/users/directory')
      .then((response) => setPeople(response.data))
      .catch(() => undefined);
  }, []);

  if (!user) return null;

  const departmentNames = Array.from(
    new Set([
      ...org.departments.filter((row) => row.active).map((row) => row.name),
      ...company.departments,
    ]),
  ).sort((a, b) => a.localeCompare(b));

  const designationNames = org.designations
    .filter((row) => row.active)
    .filter((row) => {
      if (!form?.department) return true;
      const owner = typeof row.department === 'object' && row.department ? row.department.name : '';
      return !owner || owner === form.department;
    })
    .map((row) => row.title)
    .sort((a, b) => a.localeCompare(b));

  const canEdit = (employee: EmployeeRecord) =>
    ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'].includes(user.role) || employee.role === 'employee';
  const set = <K extends keyof EmployeeForm>(key: K, value: EmployeeForm[K]) =>
    setForm((current) => (current ? { ...current, [key]: value } : current));

  const filterDepartment = (value: string) => {
    setDepartment(value);
    setPage(1);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setError('');
    try {
      const payload = { ...form, manager: form.manager || undefined };
      if (form._id) await api.put(`/users/${form._id}`, payload);
      else await api.post('/users', payload);
      setForm(null);
      say(form._id ? 'Employee updated' : 'Employee registered');
      load();
    } catch (saveError) {
      setError(errMsg(saveError));
    }
  };

  const toggle = async (employee: EmployeeRecord) => {
    try {
      await api.put(`/users/${employee._id}`, { active: !employee.active });
      say(employee.active ? 'Employee deactivated' : 'Employee reactivated');
      load();
    } catch (toggleError) {
      say(errMsg(toggleError), 'err');
    }
  };

  return (
    <>
      <div className="row">
        <div>
          <h1>Employees</h1>
          <p className="sub" style={{ margin: 0 }}>
            Register and manage your team.
          </p>
        </div>
        <div className="sp" />
        <input
          placeholder="Search name, email or ID"
          value={q}
          onChange={(event) => {
            setQ(event.target.value);
            setPage(1);
          }}
        />
        <button
          className="btn"
          onClick={() => {
            setError('');
            setForm({ ...blank });
          }}
        >
          Register employee
        </button>
      </div>

      <div className="card">
        <div className="row" style={{ flexWrap: 'wrap', marginBottom: 0 }}>
          <label className="inline-filter">
            <span>Status</span>
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </label>
          <label className="inline-filter">
            <span>Employment</span>
            <select
              value={employmentStatus}
              onChange={(event) => {
                setEmploymentStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All</option>
              {EMPLOYMENT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {EMPLOYMENT_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
          <label className="inline-filter">
            <span>Department</span>
            <select value={department} onChange={(event) => filterDepartment(event.target.value)}>
              <option value="">All</option>
              {departmentNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="card scroll">
        {list.length === 0 ? (
          <Empty>No employees match your search.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Role</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Employment</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((employee) => (
                <tr key={employee._id}>
                  <td>{employee.empId}</td>
                  <td>
                    <b>{employee.name}</b>
                    <br />
                    <small>{employee.email}</small>
                  </td>
                  <td>
                    <Badge v={employee.role} />
                  </td>
                  <td>{employee.department || '—'}</td>
                  <td>{employee.designation || '—'}</td>
                  <td>{EMPLOYMENT_STATUS_LABELS[employee.employmentStatus || 'active']}</td>
                  <td>{employee.active ? 'Active' : 'Inactive'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <Link className="btn ghost sm" href={`/employees/${employee._id}`}>
                      Form
                    </Link>{' '}
                    {canEdit(employee) && (
                      <>
                        <button
                          className="btn ghost sm"
                          onClick={() => {
                            setError('');
                            setForm({
                              _id: employee._id,
                              name: employee.name,
                              email: employee.email,
                              password: '',
                              role: employee.role,
                              department: employee.department || '',
                              designation: employee.designation || '',
                              manager: refId(employee.manager),
                              employmentStatus: employee.employmentStatus || 'active',
                              phone: employee.phone || '',
                              salary: { ...employee.salary },
                            });
                          }}
                        >
                          Edit
                        </button>{' '}
                        {String(employee._id) !== String(user._id) && (
                          <button className="btn ghost sm" onClick={() => toggle(employee)}>
                            {employee.active ? 'Deactivate' : 'Reactivate'}
                          </button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <span className="sub" style={{ margin: 0 }}>
          {total} employee{total === 1 ? '' : 's'} · page {page} of {pages}
        </span>
        <button className="btn ghost sm" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>
          Previous
        </button>
        <button className="btn ghost sm" disabled={page >= pages} onClick={() => setPage((current) => current + 1)}>
          Next
        </button>
      </div>

      {form && (
        <Modal title={form._id ? 'Edit employee' : 'Register employee'} onClose={() => setForm(null)}>
          <form onSubmit={save}>
            <Alert msg={error} />
            <div className="fgrid">
              <Field label="Full name">
                <input required value={form.name} onChange={(event) => set('name', event.target.value)} />
              </Field>
              <Field label="Email">
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(event) => set('email', event.target.value)}
                />
              </Field>
              <Field label={form._id ? 'New password (optional)' : 'Password'}>
                <PasswordInput
                  required={!form._id}
                  minLength={8}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(event) => set('password', event.target.value)}
                />
              </Field>
              <Field label="Role">
                <select
                  value={form.role}
                  disabled={
                    !['super_admin', 'admin'].includes(user.role) ||
                    String(form._id) === String(user._id)
                  }
                  onChange={(event) => set('role', event.target.value as Role)}
                >
                  <option value="employee">Employee</option>
                  <option value="hr">HR</option>
                  <option value="hr_admin">HR Admin</option>
                  <option value="hr_manager">HR Manager</option>
                  <option value="department_manager">Department Manager</option>
                  <option value="team_leader">Team Leader</option>
                  <option value="payroll_officer">Payroll Officer</option>
                  <option value="recruiter">Recruiter</option>
                  <option value="admin">Admin</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </Field>
              <Field label="Department">
                <select value={form.department || ''} onChange={(event) => set('department', event.target.value)}>
                  <option value="">Select…</option>
                  {departmentNames.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Designation">
                <input
                  list="designation-options"
                  value={form.designation || ''}
                  onChange={(event) => set('designation', event.target.value)}
                />
                <datalist id="designation-options">
                  {designationNames.map((title) => (
                    <option key={title} value={title} />
                  ))}
                </datalist>
              </Field>
              <Field label="Reporting manager">
                <select value={form.manager} onChange={(event) => set('manager', event.target.value)}>
                  <option value="">Not assigned</option>
                  {people
                    .filter((person) => person._id !== form._id)
                    .map((person) => (
                      <option key={person._id} value={person._id}>
                        {person.name}
                        {person.designation ? ` — ${person.designation}` : ''}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Employment status">
                <select
                  value={form.employmentStatus}
                  onChange={(event) => set('employmentStatus', event.target.value as EmploymentStatus)}
                >
                  {EMPLOYMENT_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {EMPLOYMENT_STATUS_LABELS[value]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Phone">
                <input value={form.phone || ''} onChange={(event) => set('phone', event.target.value)} />
              </Field>
              {!form._id && (
                <Field label="Basic salary">
                  <input
                    type="number"
                    min="0"
                    value={form.salary.basic}
                    onChange={(event) => set('salary', { ...form.salary, basic: +event.target.value })}
                  />
                </Field>
              )}
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button className="btn">Save employee</button>
            </div>
          </form>
        </Modal>
      )}
      <Toast t={toast} />
    </>
  );
}
