'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Empty } from '@/components/ui';
import api, { dt } from '@/lib/client/api';
import type { NotificationEnvelope, NotificationItem } from '@/lib/client/types';

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const router = useRouter();

  const load = () =>
    api
      .get<NotificationEnvelope>('/notifications')
      .then((response) => setItems(response.data.items))
      .catch(() => undefined);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = async (notification: NotificationItem) => {
    if (!notification.read) {
      await api.put(`/notifications/${notification._id}/read`);
      window.dispatchEvent(new Event('notif-changed'));
    }
    if (notification.link) router.push(notification.link);
    else load();
  };

  const all = async () => {
    await api.put('/notifications/read-all');
    window.dispatchEvent(new Event('notif-changed'));
    load();
  };

  return (
    <>
      <div className="row">
        <h1 style={{ margin: 0 }}>Notifications</h1>
        <div className="sp" />
        <button className="btn ghost" onClick={all}>
          Mark all as read
        </button>
      </div>
      <div className="card">
        {items.length === 0 ? (
          <Empty>You’re all caught up.</Empty>
        ) : (
          items.map((notification) => (
            <div
              key={notification._id}
              onClick={() => open(notification)}
              style={{
                padding: '10px 4px',
                borderBottom: '1px solid var(--line)',
                cursor: 'pointer',
                fontWeight: notification.read ? 400 : 600,
              }}
            >
              {!notification.read && '● '}
              {notification.message}
              <br />
              <small style={{ fontWeight: 400, color: 'var(--muted)' }}>{dt(notification.createdAt)}</small>
            </div>
          ))
        )}
      </div>
    </>
  );
}
