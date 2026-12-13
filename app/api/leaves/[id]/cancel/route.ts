import { json, route, type RouteContext } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import { Leave } from '@/lib/models';

export const PUT = route<{ id: string }>(async (req, ctx: RouteContext<{ id: string }>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;

  const leave = await Leave.findOne({ _id: id, user: user._id });
  if (!leave) throw httpError(404, 'Leave request not found');
  if (leave.status !== 'pending') throw httpError(400, 'Only pending requests can be cancelled');

  leave.status = 'cancelled';
  await leave.save();
  await logAudit(user, 'CANCEL', 'Leave', `${leave.type} ${leave.from}→${leave.to}`);
  return json(leave);
});
