import type { FilterQuery } from 'mongoose';
import { json, readJson, route } from '@/lib/api';
import { canManageRecruitment, requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import { Candidate, JobOpening, User, type IJobOpening } from '@/lib/models';
import { assertSalaryRange, normalizeOpening } from '@/lib/recruitment';
import { escapeRegex } from '@/lib/utils';

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot view recruitment');

  const params = req.nextUrl.searchParams;
  const q: FilterQuery<IJobOpening> = {};
  const status = params.get('status');
  if (status && status !== 'all') q.status = status;
  const department = params.get('department');
  if (department) q.department = department;
  const search = params.get('q');
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    q.$or = ['title', 'department', 'designation', 'location'].map((field) => ({ [field]: pattern }));
  }

  const [items, stageCounts, openOpenings] = await Promise.all([
    JobOpening.find(q)
      .populate('hiringManager', 'name email empId designation')
      .sort({ createdAt: -1 })
      .limit(200),
    Candidate.aggregate<{ _id: { opening: unknown; stage: string }; count: number }>([
      { $group: { _id: { opening: '$opening', stage: '$stage' }, count: { $sum: 1 } } },
    ]),
    JobOpening.countDocuments({ status: 'open' }),
  ]);

  const perOpening = new Map<string, number>();
  const summary = { openOpenings, candidates: 0, inInterview: 0, offers: 0, hired: 0 };
  for (const row of stageCounts) {
    const key = String(row._id.opening);
    perOpening.set(key, (perOpening.get(key) || 0) + row.count);
    summary.candidates += row.count;
    if (row._id.stage === 'interview') summary.inInterview += row.count;
    if (row._id.stage === 'offer') summary.offers += row.count;
    if (row._id.stage === 'hired') summary.hired += row.count;
  }

  const rows = items.map((opening) => {
    const data = opening.toObject();
    return {
      ...data,
      candidateCount: perOpening.get(String(opening._id)) || 0,
      hiredCount: stageCounts
        .filter((row) => String(row._id.opening) === String(opening._id) && row._id.stage === 'hired')
        .reduce((sum, row) => sum + row.count, 0),
    };
  });

  return json({ items: rows, summary });
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot manage recruitment');

  const body = await readJson<Record<string, unknown>>(req);
  const data = normalizeOpening(body);
  assertSalaryRange(data.salaryMin, data.salaryMax);
  if (data.hiringManager) {
    const manager = await User.findOne({ _id: String(data.hiringManager), active: true }).select('_id');
    if (!manager) throw httpError(400, 'Hiring manager not found or inactive');
  }

  const opening = await JobOpening.create({
    ...data,
    createdBy: actor._id,
    publishedAt: data.status === 'open' ? new Date() : undefined,
    closedAt: data.status === 'closed' ? new Date() : undefined,
  });
  await logAudit(actor, 'CREATE', 'JobOpening', opening.title);
  const created = await opening.populate('hiringManager', 'name email empId designation');
  return json(created, 201);
});
