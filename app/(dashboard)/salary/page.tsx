'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Field, Modal, Toast, useToast } from '@/components/ui';
import api, { errMsg, money } from '@/lib/client/api';
import type { EmployeeRecord, Salary } from '@/lib/client/types';

interface SalaryEdit extends EmployeeRecord {
  salary: Salary;
}

export default function SalaryPage() {
  const [list, setList] = useState<EmployeeRecord[]>([]);
  const [edit, setEdit] = useState<SalaryEdit | null>(null);
  const [error, setError] = useState('');
  const [toast, say] = useToast();

  const load = () =>
    api
      .get<EmployeeRecord[]>('/salary')
      .then((response) => setList(response.data))
      .catch((error) => say(errMsg(error), 'err'));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!edit) return;
    setError('');
    try {
      await api.put(`/salary/${edit._id}`, edit.salary);
      setEdit(null);
      say('Salary updated');
      load();
    } catch (error) {
      setError(errMsg(error));
    }
  };

  const set = (key: keyof Salary, value: number) =>
    setEdit((current) => (current ? { ...current, salary: { ...current.salary, [key]: value } } : current));

  return (
    <>
      <h1>Salary structure</h1>
      <p className="sub">Monthly basic pay, allowances and fixed deductions. Payroll uses these values.</p>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              <th>Employee</th>
              <th>Department</th>
              <th>Basic</th>
              <th>Allowances</th>
              <th>Deductions</th>
              <th>Net (before unpaid leave)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((employee) => (
              <tr key={employee._id}>
                <td>
                  <b>{employee.name}</b>
                  <br />
                  <small>{employee.empId}</small>
                </td>
                <td>{employee.department || '—'}</td>
                <td>{money(employee.salary.basic)}</td>
                <td>{money(employee.salary.allowances)}</td>
                <td>{money(employee.salary.deductions)}</td>
                <td>
                  <b>{money(employee.salary.basic + employee.salary.allowances - employee.salary.deductions)}</b>
                </td>
                <td>
                  <button
                    className="btn ghost sm"
                    onClick={() => {
                      setError('');
                      setEdit(JSON.parse(JSON.stringify(employee)) as SalaryEdit);
                    }}
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (
        <Modal title={`Salary: ${edit.name}`} onClose={() => setEdit(null)}>
          <form onSubmit={save}>
            <Alert msg={error} />
            <Field label="Basic salary">
              <input
                type="number"
                min="0"
                required
                value={edit.salary.basic}
                onChange={(event) => set('basic', +event.target.value)}
              />
            </Field>
            <Field label="Allowances">
              <input
                type="number"
                min="0"
                required
                value={edit.salary.allowances}
                onChange={(event) => set('allowances', +event.target.value)}
              />
            </Field>
            <Field label="Fixed deductions (tax, insurance)">
              <input
                type="number"
                min="0"
                required
                value={edit.salary.deductions}
                onChange={(event) => set('deductions', +event.target.value)}
              />
            </Field>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button className="btn">Save salary</button>
            </div>
          </form>
        </Modal>
      )}
      <Toast t={toast} />
    </>
  );
}
