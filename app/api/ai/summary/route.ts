import { json, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { logAudit } from '@/lib/helpers';
import * as ai from '@/lib/services/ai';

export const POST = route(async (req) => {
  const user = await requireUser(req);
  await logAudit(user, 'AI_SUMMARY', 'AI');
  return json({ summary: await ai.summarize(user) });
});
