import { json, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';

export const GET = route(async (req) => {
  const user = await requireUser(req);
  return json(user.toObject());
});
