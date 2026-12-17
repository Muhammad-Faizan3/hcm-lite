import { json, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { User } from '@/lib/models';

/**
 * Minimal, non-sensitive employee directory. Any authenticated user may read
 * it so that forms (for example "reporting manager") can offer pickers. It
 * deliberately excludes salary, contact details, documents and passwords.
 */
export const GET = route(async (req) => {
  await requireUser(req);
  const rows = await User.find({ active: true })
    .select('name empId department designation role manager')
    .sort({ name: 1 })
    .limit(1000);
  return json(rows);
});
