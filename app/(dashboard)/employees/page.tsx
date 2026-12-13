'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Alert, Badge, Empty, Field, Modal, PasswordInput, Toast, useToast } from '@/components/ui';
import api, { errMsg } from '@/lib/client/api';
import type { Company, EmployeeRecord, Role, Salary } from '@/lib/client/types';

interface EmployeeForm {
  _id?: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  department: string;
  designation: string;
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
  phone: '',
  salary: { basic: 0, allowances: 0, deductions: 0 },
};

export default function EmployeesPage() {
  const { user } = useAuth();
  const [list, setList] = useState<EmployeeRecord[]>([]);
  const [q, setQ] = useState('');
  const [company, setCompany] = useState<Pick<Company, 'departments'>>({ departments: [] });
  const [form, setForm] = useState<EmployeeForm | null>(null);
  const [error, setError] = useState('');
  const [toast, say] = useToast();

  const load = useCallback(
    () =>
      api
        .get<EmployeeRecord[]>('/users', { params: { q } })
        .then((response) => setList(response.data))
        .catch((error) => say(errMsg(error), 'err')),
    [q, say],
  );

  useEffect(() => {
    const id = setTimeout(load, 250);
    return () => clearTimeout(id);
  }, [load]);

  useEffect(() => {
    api.get<Company>('/company').then((response) => setCompany(response.data));
  }, []);

  if (!user) return null;

  const canEdit = (employee: EmployeeRecord) =>
    ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'].includes(user.role) ||
    employee.role === 'employee';
  const set = <K extends keyof EmployeeForm>(key: K, value: EmployeeForm[K]) =>
    setForm((current) => (current ? { ...current, [key]: value } : current));

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setError('');
    try {
      if (form._id) await api.put(`/users/${form._id}`, form);
      else await api.post('/users', form);
      setForm(null);
      say(form._id ? 'Employee updated' : 'Employee registered');
      load();
    } catch (error) {
      setError(errMsg(error));
    }
  };

  const toggle = async (employee: EmployeeRecord) => {
    try {
      await api.put(`/users/${employee._id}`, { active: !employee.active });
      say(employee.active ? 'Employee deactivated' : 'Employee reactivated');
      load();
    } catch (error) {
      say(errMsg(error), 'err');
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
        <input placeholder="Search name, email or ID" value={q} onChange={(event) => setQ(event.target.value)} />
        <button
          className="btn"
          onClick={() => {
            setError('');
            setForm(blank);
          }}
        >
          Register employee
        </button>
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
                  {company.departments.map((department) => (
                    <option key={department}>{department}</option>
                  ))}
                </select>
              </Field>
              <Field label="Designation">
                <input value={form.designation || ''} onChange={(event) => set('designation', event.target.value)} />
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
