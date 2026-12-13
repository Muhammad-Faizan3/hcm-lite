import { json, readJson, route, type RouteContext } from '@/lib/api';
import { canManageRecruitment, requireUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import { Candidate, Interview, User } from '@/lib/models';
import { normalizeInterview } from '@/lib/recruitment';
import type { Types } from 'mongoose';

export const POST = route<{ id: string }>(async (req, ctx: RouteContext<{ id: string }>) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot schedule interviews');
  const { id } = await ctx.params;

  const candidate = await Candidate.findById(id);
  if (!candidate) throw httpError(404, 'Candidate not found');
  if (['hired', 'rejected', 'withdrawn'].includes(candidate.stage)) {
    throw httpError(400, `A ${candidate.stage} candidate cannot be scheduled for an interview`);
  }

  const body = await readJson<Record<string, unknown>>(req);
  const data = normalizeInterview(body);
  if (!data.scheduledAt) throw httpError(400, 'Interview date and time is required');

  if (data.interviewer) {
    const interviewer = await User.findOne({ _id: String(data.interviewer), active: true }).select('_id');
    if (!interviewer) throw httpError(400, 'Interviewer not found or inactive');
  }

  const interview = await Interview.create({
    ...data,
    candidate: candidate._id,
    opening: candidate.opening,
  });

  if (candidate.stage !== 'interview' && candidate.stage !== 'offer') {
    candidate.stage = 'interview';
    candidate.stageHistory = [
      ...(candidate.stageHistory || []),
      {
        stage: 'interview',
        note: `Interview round ${interview.round} scheduled`,
        actorName: actor.name,
        createdAt: new Date(),
      },
    ];
    await candidate.save();
  }

  if (data.interviewer && String(data.interviewer) !== String(actor._id)) {
    await notify(
      data.interviewer as Types.ObjectId,
      `Interview scheduled with ${candidate.name}.`,
      `/recruitment/${candidate.opening}/candidates/${candidate._id}`,
    );
  }

  await logAudit(actor, 'SCHEDULE', 'Interview', `${candidate.name} round ${interview.round}`);
  return json(await interview.populate('interviewer', 'name email designation department'), 201);
});
