import { json, readJson, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import * as ai from '@/lib/services/ai';

export const POST = route(async (req) => {
  const user = await requireUser(req);
  const { text } = await readJson<{ text?: string }>(req);
  return json(await ai.parseLeave(user, String(text || '').slice(0, 1000)));
});
