import { json, readJson, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import * as ai from '@/lib/services/ai';

export const POST = route(async (req) => {
  const user = await requireUser(req);
  const { message: raw } = await readJson<{ message?: string }>(req);
  const message = String(raw || '').trim().slice(0, 1000);
  if (!message) throw httpError(400, 'Type a question first');

  if (ai.looksLikeLeave(message)) {
    const leaveDraft = await ai.parseLeave(user, message);
    await logAudit(user, 'AI_LEAVE_PREFILL', 'AI', message.slice(0, 100));
    return json({
      reply: `I've filled in a leave form for you: ${leaveDraft.type} leave from ${leaveDraft.from} to ${leaveDraft.to}. Review it and submit when you're ready.`,
      leaveDraft,
    });
  }

  await logAudit(user, 'AI_CHAT', 'AI', message.slice(0, 100));
  return json({ reply: await ai.chat(user, message) });
});
