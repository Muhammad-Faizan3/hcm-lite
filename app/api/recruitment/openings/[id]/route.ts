import { json, readJson, route, type RouteContext } from '@/lib/api';
import { canManageRecruitment, requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import { Candidate, Interview, JobOpening, User } from '@/lib/models';
import { assertSalaryRange, normalizeOpening } from '@/lib/recruitment';

type IdContext = RouteContext<{ id: string }>;

export const GET = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot view recruitment');
  const { id } = await ctx.params;

  const opening = await JobOpening.findById(id)
    .populate('hiringManager', 'name email empId designation')
    .populate('createdBy', 'name');
  if (!opening) throw httpError(404, 'Job opening not found');

  const [candidates, interviews] = await Promise.all([
    Candidate.find({ opening: id }).populate('hiredUser', 'name empId').sort({ createdAt: -1 }),
    Interview.find({ opening: id })
      .populate('interviewer', 'name designation')
      .populate('candidate', 'name stage')
      .sort({ scheduledAt: -1 }),
  ]);

  return json({ opening, candidates, interviews });
});

export const PUT = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot manage recruitment');
  const { id } = await ctx.params;

  const opening = await JobOpening.findById(id);
  if (!opening) throw httpError(404, 'Job opening not found');

  const body = await readJson<Record<string, unknown>>(req);
  const patch = normalizeOpening(body, true);
  assertSalaryRange(
    patch.salaryMin !== undefined ? patch.salaryMin : opening.salaryMin,
    patch.salaryMax !== undefined ? patch.salaryMax : opening.salaryMax,
  );
  if (patch.hiringManager) {
    const manager = await User.findOne({ _id: String(patch.hiringManager), active: true }).select('_id');
    if (!manager) throw httpError(400, 'Hiring manager not found or inactive');
  }

  if (patch.status && patch.status !== opening.status) {
    if (patch.status === 'open' && !opening.publishedAt) opening.publishedAt = new Date();
    if (patch.status === 'closed') opening.closedAt = new Date();
    if (patch.status !== 'closed') opening.closedAt = undefined;
  }

  Object.assign(opening, patch);
  await opening.save();
  await logAudit(actor, 'UPDATE', 'JobOpening', `${opening.title} (${opening.status})`);
  return json(opening);
});

export const DELETE = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot manage recruitment');
  const { id } = await ctx.params;

  const opening = await JobOpening.findById(id);
  if (!opening) throw httpError(404, 'Job opening not found');

  const candidates = await Candidate.countDocuments({ opening: id });
  if (candidates > 0) {
    throw httpError(400, `Move or remove the ${candidates} candidate(s) before deleting this opening`);
  }

  await opening.deleteOne();
  await logAudit(actor, 'DELETE', 'JobOpening', opening.title);
  return json({ ok: true });
});
