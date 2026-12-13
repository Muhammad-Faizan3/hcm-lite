import { json, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { Leave } from '@/lib/models';

export const GET = route(async (req) => {
  const user = await requireUser(req);
  return json(await Leave.find({ user: user._id }).sort({ createdAt: -1 }));
});
