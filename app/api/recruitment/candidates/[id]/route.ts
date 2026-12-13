import { json, readJson, route, type RouteContext } from '@/lib/api';
import { canManageRecruitment, requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import { Candidate, Interview, type CandidateStage } from '@/lib/models';
import {
  assertStageTransition,
  normalizeCandidate,
  normalizeOffer,
  type CandidatePayload,
} from '@/lib/recruitment';

type IdContext = RouteContext<{ id: string }>;

export const GET = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot view recruitment');
  const { id } = await ctx.params;

  const candidate = await Candidate.findById(id)
    .populate('opening', 'title department designation status openings salaryMin salaryMax hiringManager')
    .populate('hiredUser', 'name empId email designation department');
  if (!candidate) throw httpError(404, 'Candidate not found');

  const interviews = await Interview.find({ candidate: id })
    .populate('interviewer', 'name email designation department')
    .sort({ scheduledAt: -1 });

  return json({ candidate, interviews });
});

interface CandidateUpdateBody extends CandidatePayload {
  opening?: string;
  stage?: CandidateStage;
  rejectionReason?: string;
  leaveReason?: string;
  offer?: Record<string, unknown> | null;
  note?: string;
}

export const PUT = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot manage recruitment');
  const { id } = await ctx.params;

  const candidate = await Candidate.findById(id);
  if (!candidate) throw httpError(404, 'Candidate not found');

  const body = await readJson<CandidateUpdateBody>(req);

  if (body.opening !== undefined) {
    throw httpError(400, 'A candidate cannot be moved to another job opening');
  }

  const patch = normalizeCandidate(body as Record<string, unknown>, true);
  Object.assign(candidate, patch);

  if (body.offer !== undefined) {
    if (body.offer === null) {
      candidate.offer = undefined;
    } else {
      const offer = normalizeOffer(body.offer, true);
      if (offer) candidate.offer = { ...(candidate.offer || { basic: 0, allowances: 0, deductions: 0, status: 'draft' }), ...offer };
    }
  }

  if (body.rejectionReason !== undefined) {
    candidate.rejectionReason = String(body.rejectionReason || '').trim().slice(0, 1000) || undefined;
  }

  if (body.stage && body.stage !== candidate.stage) {
    assertStageTransition(candidate.stage, body.stage);
    if (body.stage === 'rejected' && !candidate.rejectionReason) {
      throw httpError(400, 'Add a rejection reason when rejecting a candidate');
    }
    candidate.stage = body.stage;
    candidate.stageHistory = [
      ...(candidate.stageHistory || []),
      {
        stage: body.stage,
        note: String(body.note || '').trim().slice(0, 500) || undefined,
        actorName: actor.name,
        createdAt: new Date(),
      },
    ];
  }

  await candidate.save();
  await logAudit(actor, 'UPDATE', 'Candidate', `${candidate.name} (${candidate.stage})`);

  const saved = await Candidate.findById(candidate._id)
    .populate('opening', 'title department designation status openings salaryMin salaryMax hiringManager')
    .populate('hiredUser', 'name empId email designation department');
  return json(saved);
});

export const DELETE = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot manage recruitment');
  const { id } = await ctx.params;

  const candidate = await Candidate.findById(id);
  if (!candidate) throw httpError(404, 'Candidate not found');
  if (candidate.stage === 'hired' || candidate.hiredUser) {
    throw httpError(400, 'A hired candidate cannot be deleted; manage the employee record instead');
  }

  await Promise.all([Interview.deleteMany({ candidate: id }), candidate.deleteOne()]);
  await logAudit(actor, 'DELETE', 'Candidate', candidate.name);
  return json({ ok: true });
});
