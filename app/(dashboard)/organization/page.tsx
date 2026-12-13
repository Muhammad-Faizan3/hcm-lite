'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert, Badge, Empty, Field, Modal, Toast, useToast } from '@/components/ui';
import api, { errMsg } from '@/lib/client/api';
import type {
  DepartmentRecord,
  DesignationRecord,
  OrganizationData,
  PersonLite,
} from '@/lib/client/types';

interface DepartmentForm {
  _id?: string;
  name: string;
  code: string;
  branch: string;
  head: string;
  active: boolean;
}

interface DesignationForm {
  _id?: string;
  title: string;
  department: string;
  level: string;
  active: boolean;
}

const blankDepartment: DepartmentForm = { name: '', code: '', branch: '', head: '', active: true };
const blankDesignation: DesignationForm = { title: '', department: '', level: '1', active: true };

const refId = (value?: { _id?: string } | string | null): string => {
  if (!value) return '';
  return typeof value === 'string' ? value : value._id || '';
};

export default function OrganizationPage() {
  const [data, setData] = useState<OrganizationData>({ departments: [], designations: [] });
  const [people, setPeople] = useState<PersonLite[]>([]);
  const [department, setDepartment] = useState<DepartmentForm | null>(null);
  const [designation, setDesignation] = useState<DesignationForm | null>(null);
  const [error, setError] = useState('');
  const [toast, say] = useToast();

  const load = useCallback(
    () =>
      api
        .get<OrganizationData>('/organization')
        .then((response) => setData(response.data))
        .catch((loadError) => say(errMsg(loadError), 'err')),
    [say],
  );

  useEffect(() => {
    void load();
    api
      .get<PersonLite[]>('/users/directory')
      .then((response) => setPeople(response.data))
      .catch(() => undefined);
  }, [load]);

  const saveDepartment = async (event: FormEvent) => {
    event.preventDefault();
    if (!department) return;
    setError('');
    try {
      const payload = {
        kind: 'department',
        id: department._id,
        name: department.name,
        code: department.code,
        branch: department.branch,
        head: department.head || undefined,
        active: department.active,
      };
      if (department._id) await api.put('/organization', payload);
      else await api.post('/organization', payload);
      say(department._id ? 'Department updated' : 'Department added');
      setDepartment(null);
      await load();
    } catch (saveError) {
      setError(errMsg(saveError));
    }
  };

  const saveDesignation = async (event: FormEvent) => {
    event.preventDefault();
    if (!designation) return;
    setError('');
    try {
      const payload = {
        kind: 'designation',
        id: designation._id,
        title: designation.title,
        department: designation.department || undefined,
        level: Number(designation.level) || 1,
        active: designation.active,
      };
      if (designation._id) await api.put('/organization', payload);
      else await api.post('/organization', payload);
      say(designation._id ? 'Designation updated' : 'Designation added');
      setDesignation(null);
      await load();
    } catch (saveError) {
      setError(errMsg(saveError));
    }
  };

  const toggleDepartment = async (row: DepartmentRecord) => {
    try {
      await api.put('/organization', { kind: 'department', id: row._id, active: !row.active });
      say(row.active ? 'Department deactivated' : 'Department reactivated');
      await load();
    } catch (toggleError) {
      say(errMsg(toggleError), 'err');
    }
  };

  const toggleDesignation = async (row: DesignationRecord) => {
    try {
      await api.put('/organization', { kind: 'designation', id: row._id, active: !row.active });
      say(row.active ? 'Designation deactivated' : 'Designation reactivated');
      await load();
    } catch (toggleError) {
      say(errMsg(toggleError), 'err');
    }
  };

  const removeDepartment = async (row: DepartmentRecord) => {
    if (!window.confirm(`Delete the ${row.name} department?`)) return;
    try {
      await api.delete('/organization', { params: { kind: 'department', id: row._id } });
      say('Department deleted');
      await load();
    } catch (deleteError) {
      say(errMsg(deleteError), 'err');
    }
  };

  const removeDesignation = async (row: DesignationRecord) => {
    if (!window.confirm(`Delete the ${row.title} designation?`)) return;
    try {
      await api.delete('/organization', { params: { kind: 'designation', id: row._id } });
      say('Designation deleted');
      await load();
    } catch (deleteError) {
      say(errMsg(deleteError), 'err');
    }
  };

  return (
    <>
      <div className="row">
        <div>
          <h1>Organization structure</h1>
          <p className="sub" style={{ margin: 0 }}>
            Manage departments, designations and department heads.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="row">
            <h2 style={{ margin: 0 }}>Departments</h2>
            <div className="sp" />
            <button
              className="btn sm"
              onClick={() => {
                setError('');
                setDepartment({ ...blankDepartment });
              }}
            >
              Add department
            </button>
          </div>
          {data.departments.length === 0 ? (
            <Empty>No departments yet.</Empty>
          ) : (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Code</th>
                    <th>Head</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.departments.map((row) => (
                    <tr key={row._id}>
                      <td>
                        <b>{row.name}</b>
                        {row.branch && (
                          <>
                            <br />
                            <small>{row.branch}</small>
                          </>
                        )}
                      </td>
                      <td>{row.code || '—'}</td>
                      <td>{typeof row.head === 'object' && row.head ? row.head.name : '—'}</td>
                      <td>
                        <Badge v={row.active ? 'active' : 'inactive'} />
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <button
                          className="btn ghost sm"
                          onClick={() => {
                            setError('');
                            setDepartment({
                              _id: row._id,
                              name: row.name,
                              code: row.code || '',
                              branch: row.branch || '',
                              head: refId(row.head),
                              active: row.active,
                            });
                          }}
                        >
                          Edit
                        </button>{' '}
                        <button className="btn ghost sm" onClick={() => toggleDepartment(row)}>
                          {row.active ? 'Deactivate' : 'Reactivate'}
                        </button>{' '}
                        <button className="btn ghost sm" onClick={() => removeDepartment(row)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <div className="row">
            <h2 style={{ margin: 0 }}>Designations</h2>
            <div className="sp" />
            <button
              className="btn sm"
              onClick={() => {
                setError('');
                setDesignation({ ...blankDesignation });
              }}
            >
              Add designation
            </button>
          </div>
          {data.designations.length === 0 ? (
            <Empty>No designations yet.</Empty>
          ) : (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Department</th>
                    <th>Level</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.designations.map((row) => (
                    <tr key={row._id}>
                      <td>
                        <b>{row.title}</b>
                      </td>
                      <td>{typeof row.department === 'object' && row.department ? row.department.name : '—'}</td>
                      <td>{row.level ?? '—'}</td>
                      <td>
                        <Badge v={row.active ? 'active' : 'inactive'} />
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <button
                          className="btn ghost sm"
                          onClick={() => {
                            setError('');
                            setDesignation({
                              _id: row._id,
                              title: row.title,
                              department: refId(row.department),
                              level: String(row.level ?? 1),
                              active: row.active,
                            });
                          }}
                        >
                          Edit
                        </button>{' '}
                        <button className="btn ghost sm" onClick={() => toggleDesignation(row)}>
                          {row.active ? 'Deactivate' : 'Reactivate'}
                        </button>{' '}
                        <button className="btn ghost sm" onClick={() => removeDesignation(row)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {department && (
        <Modal title={department._id ? 'Edit department' : 'Add department'} onClose={() => setDepartment(null)}>
          <form onSubmit={saveDepartment}>
            <Alert msg={error} />
            <div className="fgrid">
              <Field label="Department name">
                <input
                  required
                  value={department.name}
                  onChange={(event) => setDepartment({ ...department, name: event.target.value })}
                />
              </Field>
              <Field label="Code">
                <input
                  value={department.code}
                  placeholder="e.g. ENG"
                  onChange={(event) => setDepartment({ ...department, code: event.target.value })}
                />
              </Field>
              <Field label="Branch">
                <input
                  value={department.branch}
                  onChange={(event) => setDepartment({ ...department, branch: event.target.value })}
                />
              </Field>
              <Field label="Department head">
                <select
                  value={department.head}
                  onChange={(event) => setDepartment({ ...department, head: event.target.value })}
                >
                  <option value="">Not assigned</option>
                  {people.map((person) => (
                    <option key={person._id} value={person._id}>
                      {person.name}
                      {person.designation ? ` — ${person.designation}` : ''}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setDepartment(null)}>
                Cancel
              </button>
              <button className="btn">Save department</button>
            </div>
          </form>
        </Modal>
      )}

      {designation && (
        <Modal title={designation._id ? 'Edit designation' : 'Add designation'} onClose={() => setDesignation(null)}>
          <form onSubmit={saveDesignation}>
            <Alert msg={error} />
            <div className="fgrid">
              <Field label="Job title">
                <input
                  required
                  value={designation.title}
                  onChange={(event) => setDesignation({ ...designation, title: event.target.value })}
                />
              </Field>
              <Field label="Department">
                <select
                  value={designation.department}
                  onChange={(event) => setDesignation({ ...designation, department: event.target.value })}
                >
                  <option value="">Any department</option>
                  {data.departments.map((row) => (
                    <option key={row._id} value={row._id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Level">
                <input
                  type="number"
                  min="1"
                  value={designation.level}
                  onChange={(event) => setDesignation({ ...designation, level: event.target.value })}
                />
              </Field>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setDesignation(null)}>
                Cancel
              </button>
              <button className="btn">Save designation</button>
            </div>
          </form>
        </Modal>
      )}

      <Toast t={toast} />
    </>
  );
}
