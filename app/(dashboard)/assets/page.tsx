'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Alert, Empty, Field, Modal, Stat, Toast, useToast } from '@/components/ui';
import api, { errMsg, money } from '@/lib/client/api';
import type {
  AssetAssignmentRecord,
  AssetCategory,
  AssetCondition,
  AssetRecord,
  AssetsData,
  AssetStatus,
  PersonLite,
} from '@/lib/client/types';
import {
  ASSET_CATEGORY_LABELS,
  ASSET_CONDITION_LABELS,
  ASSET_STATUS_LABELS,
  canManageAssetsRole,
} from '@/lib/client/types';

interface AssetForm {
  _id?: string;
  tag: string;
  name: string;
  category: AssetCategory;
  brand: string;
  model: string;
  serial: string;
  purchaseDate: string;
  purchaseCost: string;
  vendor: string;
  location: string;
  status: AssetStatus;
  condition: AssetCondition;
  notes: string;
}

const blank: AssetForm = {
  tag: '',
  name: '',
  category: 'laptop',
  brand: '',
  model: '',
  serial: '',
  purchaseDate: '',
  purchaseCost: '',
  vendor: '',
  location: '',
  status: 'available',
  condition: 'good',
  notes: '',
};

const refId = (value?: { _id?: string } | string | null): string =>
  typeof value === 'object' && value ? value._id || '' : typeof value === 'string' ? value : '';
const nameOf = (value?: { name?: string } | string | null): string =>
  value && typeof value === 'object' ? value.name || '—' : '—';
const fmtDate = (value?: string): string => (value ? new Date(value).toLocaleDateString() : '—');

export default function AssetsPage() {
  const { user } = useAuth();
  const [data, setData] = useState<AssetsData>({
    items: [],
    summary: { total: 0, available: 0, assigned: 0, maintenance: 0, retired: 0, activeAssignments: 0 },
    assignments: [],
    canManage: false,
  });
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [people, setPeople] = useState<PersonLite[]>([]);
  const [form, setForm] = useState<AssetForm | null>(null);
  const [assignTo, setAssignTo] = useState<{ asset: AssetRecord; employee: string; condition: AssetCondition } | null>(null);
  const [returning, setReturning] = useState<{ asset: AssetRecord; condition: AssetCondition } | null>(null);
  const [detail, setDetail] = useState<AssetRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, say] = useToast();

  const canManage = user ? canManageAssetsRole(user.role) : false;

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (status !== 'all') params.set('status', status);
      if (category !== 'all') params.set('category', category);
      if (search.trim()) params.set('q', search.trim());
      const response = await api.get<AssetsData>(`/assets?${params.toString()}`);
      setData(response.data);
    } catch (loadError) {
      say(errMsg(loadError), 'err');
    }
  }, [status, category, search, say]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!canManage) return;
    api.get<PersonLite[]>('/users/directory').then((res) => setPeople(res.data)).catch(() => undefined);
  }, [canManage]);

  const openCreate = () => { setError(''); setForm({ ...blank }); };
  const openEdit = (asset: AssetRecord) => {
    setError('');
    setForm({
      _id: asset._id,
      tag: asset.tag,
      name: asset.name,
      category: asset.category,
      brand: asset.brand || '',
      model: asset.model || '',
      serial: asset.serial || '',
      purchaseDate: asset.purchaseDate || '',
      purchaseCost: asset.purchaseCost?.toString() || '',
      vendor: asset.vendor || '',
      location: asset.location || '',
      status: asset.status,
      condition: asset.condition,
      notes: asset.notes || '',
    });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setError('');
    setBusy(true);
    try {
      const payload = {
        ...form,
        purchaseCost: form.purchaseCost === '' ? undefined : Number(form.purchaseCost),
      };
      if (form._id) await api.put(`/assets/${form._id}`, payload);
      else await api.post('/assets', payload);
      say(form._id ? 'Asset updated' : 'Asset created');
      setForm(null);
      await load();
    } catch (saveError) {
      setError(errMsg(saveError));
    } finally {
      setBusy(false);
    }
  };

  const removeAsset = async (asset: AssetRecord) => {
    if (!window.confirm(`Delete "${asset.tag} · ${asset.name}"?`)) return;
    try {
      await api.delete(`/assets/${asset._id}`);
      say('Asset deleted');
      await load();
    } catch (e) { say(errMsg(e), 'err'); }
  };

  const setAssetStatus = async (asset: AssetRecord, next: AssetStatus) => {
    try {
      await api.put(`/assets/${asset._id}`, { status: next });
      say(`Asset marked ${ASSET_STATUS_LABELS[next].toLowerCase()}`);
      await load();
    } catch (e) { say(errMsg(e), 'err'); }
  };

  const submitAssign = async (event: FormEvent) => {
    event.preventDefault();
    if (!assignTo) return;
    setBusy(true);
    try {
      await api.post('/assets/assign', {
        asset: assignTo.asset._id,
        employee: assignTo.employee,
        conditionOnAssign: assignTo.condition,
      });
      say('Asset assigned');
      setAssignTo(null);
      await load();
    } catch (e) { say(errMsg(e), 'err'); }
    finally { setBusy(false); }
  };

  const submitReturn = async (event: FormEvent) => {
    event.preventDefault();
    if (!returning) return;
    setBusy(true);
    try {
      await api.post('/assets/return', {
        asset: returning.asset._id,
        conditionOnReturn: returning.condition,
      });
      say('Asset returned');
      setReturning(null);
      await load();
      if (detail?._id === returning.asset._id) await openDetail(returning.asset);
    } catch (e) { say(errMsg(e), 'err'); }
    finally { setBusy(false); }
  };

  const openDetail = async (asset: AssetRecord) => {
    try {
      const response = await api.get<AssetRecord>(`/assets/${asset._id}`);
      setDetail(response.data);
    } catch (e) { say(errMsg(e), 'err'); }
  };

  const activeAssignments = data.assignments.filter((row) => !row.returnedAt);

  return (
    <>
      <div className="row">
        <div>
          <h1>Assets</h1>
          <p className="sub" style={{ margin: 0 }}>
            {canManage ? 'Company inventory, assignments and return history.' : 'Assets currently assigned to you.'}
          </p>
        </div>
        <div className="sp" />
        {canManage && <button className="btn" onClick={openCreate}>New asset</button>}
      </div>

      <div className="grid">
        <Stat label="Total assets" value={data.summary.total} />
        <Stat label="Available" value={data.summary.available} tone="ok" />
        <Stat label="Assigned" value={data.summary.assigned} />
        <Stat label="Maintenance" value={data.summary.maintenance} tone="warn" />
        <Stat label="Retired" value={data.summary.retired} tone="bad" />
      </div>

      <section className="card">
        <div className="row" style={{ marginBottom: 10 }}>
          <input
            placeholder="Search tag, name, serial…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={{ maxWidth: 280 }}
          />
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All statuses</option>
            {(Object.keys(ASSET_STATUS_LABELS) as AssetStatus[]).map((key) => (
              <option key={key} value={key}>{ASSET_STATUS_LABELS[key]}</option>
            ))}
          </select>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="all">All categories</option>
            {(Object.keys(ASSET_CATEGORY_LABELS) as AssetCategory[]).map((key) => (
              <option key={key} value={key}>{ASSET_CATEGORY_LABELS[key]}</option>
            ))}
          </select>
        </div>
        {data.items.length === 0 ? (
          <Empty>{canManage ? 'No assets yet.' : 'No assets are assigned to you.'}</Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Holder</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((asset) => (
                  <tr key={asset._id}>
                    <td className="goal-cell">
                      <b>{asset.tag}</b>
                      <small>{asset.name}{asset.serial ? ` · ${asset.serial}` : ''}</small>
                    </td>
                    <td>{ASSET_CATEGORY_LABELS[asset.category]}</td>
                    <td>{asset.location || '—'}</td>
                    <td>{nameOf(asset.currentHolder)}</td>
                    <td>
                      <span className={`badge b-${asset.status}`}>{ASSET_STATUS_LABELS[asset.status]}</span>{' '}
                      <span className={`badge b-${asset.condition}`}>{ASSET_CONDITION_LABELS[asset.condition]}</span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="btn ghost sm" onClick={() => openDetail(asset)}>View</button>{' '}
                      {canManage && <button className="btn ghost sm" onClick={() => openEdit(asset)}>Edit</button>}{' '}
                      {canManage && asset.status === 'available' && (
                        <button className="btn ghost sm" onClick={() => setAssignTo({ asset, employee: '', condition: 'good' })}>Assign</button>
                      )}{' '}
                      {canManage && asset.status === 'assigned' && (
                        <button className="btn ghost sm" onClick={() => setReturning({ asset, condition: 'good' })}>Return</button>
                      )}{' '}
                      {canManage && asset.status === 'maintenance' && (
                        <button className="btn ghost sm" onClick={() => setAssetStatus(asset, 'available')}>Mark ready</button>
                      )}{' '}
                      {canManage && asset.status !== 'retired' && asset.status !== 'assigned' && (
                        <button className="btn ghost sm" onClick={() => setAssetStatus(asset, 'retired')}>Retire</button>
                      )}{' '}
                      {canManage && <button className="btn ghost sm" onClick={() => removeAsset(asset)}>Delete</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {canManage && (
        <section className="card">
          <h2>Assignment history</h2>
          {data.assignments.length === 0 ? (
            <Empty>No assignments recorded yet.</Empty>
          ) : (
            <div className="scroll">
              <table>
                <thead>
                  <tr><th>Asset</th><th>Employee</th><th>Assigned</th><th>Returned</th><th>Condition</th></tr>
                </thead>
                <tbody>
                  {data.assignments.map((row: AssetAssignmentRecord) => (
                    <tr key={row._id}>
                      <td>{row.asset && typeof row.asset === 'object' ? `${row.asset.tag} · ${row.asset.name}` : '—'}</td>
                      <td>{nameOf(row.employee)}</td>
                      <td>{fmtDate(row.assignedAt)}</td>
                      <td>{fmtDate(row.returnedAt)}</td>
                      <td>
                        <span className={`badge b-${row.conditionOnReturn || row.conditionOnAssign}`}>
                          {ASSET_CONDITION_LABELS[row.conditionOnReturn || row.conditionOnAssign]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {form && (
        <Modal title={form._id ? 'Edit asset' : 'New asset'} onClose={() => setForm(null)}>
          <form onSubmit={save}>
            <Alert msg={error} />
            <div className="fgrid">
              <Field label="Asset tag"><input required value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })} /></Field>
              <Field label="Name"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Category">
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as AssetCategory })}>
                  {(Object.keys(ASSET_CATEGORY_LABELS) as AssetCategory[]).map((key) => <option key={key} value={key}>{ASSET_CATEGORY_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="Brand"><input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></Field>
              <Field label="Model"><input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></Field>
              <Field label="Serial"><input value={form.serial} onChange={(e) => setForm({ ...form, serial: e.target.value })} /></Field>
              <Field label="Purchase date"><input type="date" value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} /></Field>
              <Field label="Purchase cost"><input type="number" min="0" value={form.purchaseCost} onChange={(e) => setForm({ ...form, purchaseCost: e.target.value })} /></Field>
              <Field label="Vendor"><input value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} /></Field>
              <Field label="Location"><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
              <Field label="Status">
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AssetStatus })}>
                  {(Object.keys(ASSET_STATUS_LABELS) as AssetStatus[]).map((key) => <option key={key} value={key}>{ASSET_STATUS_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="Condition">
                <select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value as AssetCondition })}>
                  {(Object.keys(ASSET_CONDITION_LABELS) as AssetCondition[]).map((key) => <option key={key} value={key}>{ASSET_CONDITION_LABELS[key]}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Notes"><textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancel</button>
              <button className="btn" disabled={busy}>{busy ? 'Saving…' : form._id ? 'Save changes' : 'Create asset'}</button>
            </div>
          </form>
        </Modal>
      )}

      {assignTo && (
        <Modal title={`Assign · ${assignTo.asset.tag}`} onClose={() => setAssignTo(null)}>
          <form onSubmit={submitAssign}>
            <Field label="Employee">
              <select value={assignTo.employee} onChange={(e) => setAssignTo({ ...assignTo, employee: e.target.value })} required>
                <option value="">Select employee</option>
                {people.map((person) => <option key={person._id} value={person._id}>{person.name}{person.department ? ` — ${person.department}` : ''}</option>)}
              </select>
            </Field>
            <Field label="Condition at handover">
              <select value={assignTo.condition} onChange={(e) => setAssignTo({ ...assignTo, condition: e.target.value as AssetCondition })}>
                {(Object.keys(ASSET_CONDITION_LABELS) as AssetCondition[]).map((key) => <option key={key} value={key}>{ASSET_CONDITION_LABELS[key]}</option>)}
              </select>
            </Field>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setAssignTo(null)}>Cancel</button>
              <button className="btn" disabled={busy || !assignTo.employee}>{busy ? 'Saving…' : 'Assign asset'}</button>
            </div>
          </form>
        </Modal>
      )}

      {returning && (
        <Modal title={`Return · ${returning.asset.tag}`} onClose={() => setReturning(null)}>
          <form onSubmit={submitReturn}>
            <Field label="Condition on return">
              <select value={returning.condition} onChange={(e) => setReturning({ ...returning, condition: e.target.value as AssetCondition })}>
                {(Object.keys(ASSET_CONDITION_LABELS) as AssetCondition[]).map((key) => <option key={key} value={key}>{ASSET_CONDITION_LABELS[key]}</option>)}
              </select>
            </Field>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setReturning(null)}>Cancel</button>
              <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Return asset'}</button>
            </div>
          </form>
        </Modal>
      )}

      {detail && (
        <Modal title={`${detail.tag} · ${detail.name}`} onClose={() => setDetail(null)}>
          <p className="sub" style={{ marginTop: 0 }}>
            <span className={`badge b-${detail.status}`}>{ASSET_STATUS_LABELS[detail.status]}</span>{' '}
            <span className={`badge b-${detail.condition}`}>{ASSET_CONDITION_LABELS[detail.condition]}</span>
          </p>
          <dl className="kv">
            <dt>Category</dt><dd>{ASSET_CATEGORY_LABELS[detail.category]}</dd>
            <dt>Brand / model</dt><dd>{[detail.brand, detail.model].filter(Boolean).join(' ') || '—'}</dd>
            <dt>Serial</dt><dd>{detail.serial || '—'}</dd>
            <dt>Purchase</dt><dd>{detail.purchaseDate || '—'}{detail.purchaseCost ? ` · ${money(detail.purchaseCost)}` : ''}</dd>
            <dt>Vendor</dt><dd>{detail.vendor || '—'}</dd>
            <dt>Location</dt><dd>{detail.location || '—'}</dd>
            <dt>Holder</dt><dd>{nameOf(detail.currentHolder)}</dd>
            <dt>Notes</dt><dd>{detail.notes || '—'}</dd>
          </dl>
          <h3 style={{ marginTop: 16 }}>History</h3>
          {!detail.assignments?.length ? <Empty>No assignment history.</Empty> : (
            <div className="scroll">
              <table>
                <thead><tr><th>Employee</th><th>Assigned</th><th>Returned</th><th>Condition</th></tr></thead>
                <tbody>
                  {detail.assignments.map((row) => (
                    <tr key={row._id}>
                      <td>{nameOf(row.employee)}</td>
                      <td>{fmtDate(row.assignedAt)}</td>
                      <td>{fmtDate(row.returnedAt)}</td>
                      <td>{ASSET_CONDITION_LABELS[row.conditionOnReturn || row.conditionOnAssign]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {canManage && detail.status === 'assigned' && (
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn sm" onClick={() => setReturning({ asset: detail, condition: 'good' })}>Return asset</button>
            </div>
          )}
        </Modal>
      )}

      <Toast t={toast} />
    </>
  );
}
