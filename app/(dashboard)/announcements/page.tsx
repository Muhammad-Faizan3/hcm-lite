'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Alert, Empty, Field, Toast, useToast } from '@/components/ui';
import api, { dt, errMsg } from '@/lib/client/api';
import type { AnnouncementRecord } from '@/lib/client/types';

interface AnnouncementForm {
  title: string;
  body: string;
}

const blank: AnnouncementForm = { title: '', body: '' };

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const staff = user?.role !== 'employee';
  const [list, setList] = useState<AnnouncementRecord[]>([]);
  const [form, setForm] = useState<AnnouncementForm>(blank);
  const [error, setError] = useState('');
  const [toast, say] = useToast();

  const load = () =>
    api
      .get<AnnouncementRecord[]>('/announcements')
      .then((response) => setList(response.data))
      .catch((error) => say(errMsg(error), 'err'));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!user) return null;

  const post = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      await api.post('/announcements', form);
      setForm(blank);
      say('Announcement posted');
      load();
    } catch (error) {
      setError(errMsg(error));
    }
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this announcement?')) return;
    try {
      await api.delete(`/announcements/${id}`);
      say('Announcement deleted');
      load();
    } catch (error) {
      say(errMsg(error), 'err');
    }
  };

  return (
    <>
      <h1>Announcements</h1>
      <p className="sub">News from HR and management.</p>
      {staff && (
        <div className="card">
          <h2>Post an announcement</h2>
          <Alert msg={error} />
          <form onSubmit={post}>
            <Field label="Title">
              <input
                required
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
              />
            </Field>
            <Field label="Message">
              <textarea
                required
                rows={3}
                value={form.body}
                onChange={(event) => setForm({ ...form, body: event.target.value })}
              />
            </Field>
            <button className="btn">Post to everyone</button>
          </form>
        </div>
      )}
      {list.length === 0 ? (
        <div className="card">
          <Empty>No announcements yet.</Empty>
        </div>
      ) : (
        list.map((announcement) => (
          <div className="card" key={announcement._id}>
            <div className="row" style={{ marginBottom: 6 }}>
              <h2 style={{ margin: 0 }}>{announcement.title}</h2>
              <div className="sp" />
              <small>
                {announcement.author?.name} · {dt(announcement.createdAt)}
              </small>
              {staff && (
                <button className="btn ghost sm" onClick={() => remove(announcement._id)}>
                  Delete
                </button>
              )}
            </div>
            <div style={{ whiteSpace: 'pre-wrap' }}>{announcement.body}</div>
          </div>
        ))
      )}
      <Toast t={toast} />
    </>
  );
}
