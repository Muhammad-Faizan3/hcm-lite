'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import api, { errMsg } from '@/lib/client/api';
import type { LeaveDraft } from '@/lib/client/types';
import { useAuth } from './AuthProvider';

interface Message {
  from: 'a' | 'u';
  text: string;
  draft?: LeaveDraft;
}

export default function ChatWidget() {
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [msgs, setMsgs] = useState<Message[]>([]);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    setMsgs([
      {
        from: 'a',
        text: `Hi ${user.name.split(' ')[0]}! Ask me about your leave balance, attendance, HR policy${
          user.role !== 'employee' ? ', or today’s team numbers' : ''
        }. You can also say “I need sick leave tomorrow” and I’ll fill in the form.`,
      },
    ]);
  }, [user]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs, open]);

  if (!user) return null;

  const send = async (q?: string) => {
    const message = (q ?? text).trim();
    if (!message || busy) return;
    setText('');
    setBusy(true);
    setMsgs((current) => [...current, { from: 'u', text: message }]);
    try {
      const { data } = await api.post<{ reply: string; leaveDraft?: LeaveDraft }>('/ai/chat', { message });
      setMsgs((current) => [...current, { from: 'a', text: data.reply, draft: data.leaveDraft }]);
    } catch (error) {
      setMsgs((current) => [...current, { from: 'a', text: errMsg(error) }]);
    }
    setBusy(false);
  };

  const reviewDraft = (draft: LeaveDraft) => {
    sessionStorage.setItem('leave-prefill', JSON.stringify(draft));
    setOpen(false);
    router.push('/leaves');
  };

  const chips =
    user.role === 'employee'
      ? ['What is my leave balance?', 'What is the leave policy?', 'I need a casual leave tomorrow']
      : ['Who is on leave today?', 'Which leave requests are pending?', 'What is the leave policy?'];

  if (!open) {
    return (
      <button className="chat-fab" onClick={() => setOpen(true)}>
        Ask AI
      </button>
    );
  }

  return (
    <div className="chat" role="dialog" aria-label="AI assistant">
      <div className="chat-h">
        <b>HCM assistant</b>
        <button onClick={() => setOpen(false)} aria-label="Close chat">
          ×
        </button>
      </div>
      <div className="chat-b">
        {msgs.map((message, index) => (
          <div key={index} className={`msg ${message.from}`}>
            {message.text}
            {message.draft && (
              <div className="draft">
                <b>{message.draft.type}</b> leave · {message.draft.from} → {message.draft.to}
                <br />
                {message.draft.reason}
                <div style={{ marginTop: 6 }}>
                  <button className="btn sm" onClick={() => reviewDraft(message.draft as LeaveDraft)}>
                    Review and submit
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
        {busy && <div className="msg a">Thinking…</div>}
        {msgs.length < 2 && (
          <div className="chips">
            {chips.map((chip) => (
              <button key={chip} onClick={() => send(chip)}>
                {chip}
              </button>
            ))}
          </div>
        )}
        <div ref={end} />
      </div>
      <div className="chat-f">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && send()}
          placeholder="Ask a question…"
          aria-label="Message"
        />
        <button className="btn" onClick={() => send()} disabled={busy}>
          Send
        </button>
      </div>
    </div>
  );
}
