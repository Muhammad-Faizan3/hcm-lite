import type { FilterQuery, Types } from 'mongoose';
import { json, readJson, route } from '@/lib/api';
import { canManageRecruitment, requireUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import { Candidate, JobOpening, type ICandidate } from '@/lib/models';
import { normalizeCandidate } from '@/lib/recruitment';
import { escapeRegex } from '@/lib/utils';

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot view recruitment');

  const params = req.nextUrl.searchParams;
  const q: FilterQuery<ICandidate> = {};
  const opening = params.get('opening');
  if (opening) q.opening = opening;
  const stage = params.get('stage');
  if (stage && stage !== 'all') q.stage = stage;
  const search = params.get('q');
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    q.$or = ['name', 'email', 'phone', 'currentCompany'].map((field) => ({ [field]: pattern }));
  }

  const rows = await Candidate.find(q)
    .populate('opening', 'title department designation status openings')
    .populate('hiredUser', 'name empId')
    .sort({ createdAt: -1 })
    .limit(500);
  return json(rows);
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot manage recruitment');

  const body = await readJson<Record<string, unknown>>(req);
  const openingId = String(body.opening || '').trim();
  if (!openingId) throw httpError(400, 'Choose a job opening for this candidate');

  const opening = await JobOpening.findById(openingId);
  if (!opening) throw httpError(404, 'Job opening not found');
  if (opening.status === 'closed') throw httpError(400, 'You cannot add candidates to a closed opening');

  const data = normalizeCandidate(body);
  if (await Candidate.exists({ opening: opening._id, email: data.email })) {
    throw httpError(409, 'A candidate with that email already exists for this opening');
  }

  const candidate = await Candidate.create({
    ...data,
    opening: opening._id,
    stage: 'applied',
    stageHistory: [{ stage: 'applied', note: 'Application received', actorName: actor.name }],
  });

  if (opening.hiringManager && String(opening.hiringManager) !== String(actor._id)) {
    await notify(
      opening.hiringManager as Types.ObjectId,
      `New applicant ${candidate.name} for ${opening.title}.`,
      `/recruitment/${opening._id}`,
    );
  }

  await logAudit(actor, 'CREATE', 'Candidate', `${candidate.name} → ${opening.title}`);
  return json(candidate, 201);
});
