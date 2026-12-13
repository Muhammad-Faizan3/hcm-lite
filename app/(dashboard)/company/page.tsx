'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Field, Toast, useToast } from '@/components/ui';
import api, { errMsg } from '@/lib/client/api';
import type { Company } from '@/lib/client/types';

export default function CompanyPage() {
  const [company, setCompany] = useState<Company | null>(null);
  const [error, setError] = useState('');
  const [department, setDepartment] = useState('');
  const [toast, say] = useToast();

  useEffect(() => {
    api
      .get<Company>('/company')
      .then((response) => setCompany(response.data))
      .catch((error) => say(errMsg(error), 'err'));
  }, [say]);

  if (!company) return <div className="empty">Loading…</div>;

  const set = <K extends keyof Company>(key: K, value: Company[K]) =>
    setCompany((current) => (current ? { ...current, [key]: value } : current));

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      await api.put('/company', company);
      say('Company settings saved');
    } catch (error) {
      setError(errMsg(error));
    }
  };

  const addDepartment = () => {
    const value = department.trim();
    if (value && !company.departments.includes(value)) {
      set('departments', [...company.departments, value]);
    }
    setDepartment('');
  };

  return (
    <>
      <h1>Company setup</h1>
      <p className="sub">Details used on payslips and for attendance rules.</p>
      <form className="card" onSubmit={save}>
        <Alert msg={error} />
        <div className="fgrid">
          <Field label="Company name">
            <input required value={company.name || ''} onChange={(event) => set('name', event.target.value)} />
          </Field>
          <Field label="Address">
            <input value={company.address || ''} onChange={(event) => set('address', event.target.value)} />
          </Field>
          <Field label="Email">
            <input
              type="email"
              value={company.email || ''}
              onChange={(event) => set('email', event.target.value)}
            />
          </Field>
          <Field label="Phone">
            <input value={company.phone || ''} onChange={(event) => set('phone', event.target.value)} />
          </Field>
          <Field label="Work starts">
            <input
              type="time"
              value={company.workStart}
              onChange={(event) => set('workStart', event.target.value)}
            />
          </Field>
          <Field label="Work ends">
            <input type="time" value={company.workEnd} onChange={(event) => set('workEnd', event.target.value)} />
          </Field>
          <Field label="Grace period (minutes)">
            <input
              type="number"
              min="0"
              value={company.graceMinutes}
              onChange={(event) => set('graceMinutes', +event.target.value)}
            />
          </Field>
          <Field label="Working days per month (for payroll)">
            <input
              type="number"
              min="1"
              max="31"
              value={company.workingDays}
              onChange={(event) => set('workingDays', +event.target.value)}
            />
          </Field>
        </div>
        <Field label="Departments">
          <div className="row" style={{ marginBottom: 6 }}>
            {company.departments.map((item) => (
              <span key={item} className="badge">
                {item}{' '}
                <a
                  href="#"
                  onClick={(event) => {
                    event.preventDefault();
                    set(
                      'departments',
                      company.departments.filter((value) => value !== item),
                    );
                  }}
                  aria-label={`Remove ${item}`}
                >
                  ×
                </a>
              </span>
            ))}
          </div>
          <div className="row" style={{ marginBottom: 0 }}>
            <input
              style={{ maxWidth: 220 }}
              placeholder="New department"
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
            />
            <button type="button" className="btn ghost" onClick={addDepartment}>
              Add department
            </button>
          </div>
        </Field>
        <button className="btn">Save company settings</button>
      </form>
      <Toast t={toast} />
    </>
  );
}
