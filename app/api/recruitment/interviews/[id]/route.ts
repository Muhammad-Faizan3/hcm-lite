import { json, readJson, route, type RouteContext } from '@/lib/api';
import { canManageRecruitment, requireUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import { Interview, User } from '@/lib/models';
import { normalizeInterview } from '@/lib/recruitment';
import type { Types } from 'mongoose';

type IdContext = RouteContext<{ id: string }>;

export const PUT = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot manage interviews');
  const { id } = await ctx.params;

  const interview = await Interview.findById(id);
  if (!interview) throw httpError(404, 'Interview not found');

  const body = await readJson<Record<string, unknown>>(req);
  const patch = normalizeInterview(body, true);

  if (patch.interviewer) {
    const interviewer = await User.findOne({ _id: String(patch.interviewer), active: true }).select('_id');
    if (!interviewer) throw httpError(400, 'Interviewer not found or inactive');
  }

  const previousStatus = interview.status;
  Object.assign(interview, patch);
  await interview.save();

  if (patch.status === 'completed' && previousStatus !== 'completed' && interview.interviewer) {
    await notify(
      interview.interviewer as Types.ObjectId,
      `Interview feedback recorded for ${String(interview.candidate)}.`,
      '/recruitment',
    ).catch(() => undefined);
  }

  await logAudit(actor, 'UPDATE', 'Interview', `${interview._id} (${interview.status})`);
  return json(
    await interview.populate([
      { path: 'interviewer', select: 'name email designation department' },
      { path: 'candidate', select: 'name email stage' },
    ]),
  );
});

export const DELETE = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot manage interviews');
  const { id } = await ctx.params;

  const interview = await Interview.findByIdAndDelete(id);
  if (!interview) throw httpError(404, 'Interview not found');
  await logAudit(actor, 'DELETE', 'Interview', `${interview._id}`);
  return json({ ok: true });
});
