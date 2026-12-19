import { json, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { reportMonths } from '@/lib/reports';
import { buildReports } from '@/lib/services/reports';

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  const requested = Number(req.nextUrl.searchParams.get('months') || 6);
  const months = reportMonths(requested);
  return json(await buildReports(actor._id, actor.role, months));
});
