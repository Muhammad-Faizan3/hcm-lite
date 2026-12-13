import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import type { Types } from 'mongoose';
import { json, readJson, route, type RouteContext } from '@/lib/api';
import { canManageRecruitment, requireUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import { Candidate, JobOpening, User, type EmploymentStatus, type Salary } from '@/lib/models';
import { defaultOnboardingTasks, normalizeEmail, normalizePhone } from '@/lib/recruitment';
import { isYmd } from '@/lib/utils';

interface HireBody {
  name?: string;
  email?: string;
  phone?: string;
  department?: string;
  designation?: string;
  joinDate?: string;
  salary?: Partial<Salary>;
  manager?: string;
  password?: string;
  employmentStatus?: EmploymentStatus;
}

const amount = (value: unknown, fallback: number): number => {
  if (value === '' || value === null || value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    throw httpError(400, 'Salary figures must be positive numbers');
  }
  return Math.round(n);
};

export const POST = route<{ id: string }>(async (req, ctx: RouteContext<{ id: string }>) => {
  const actor = await requireUser(req);
  if (!canManageRecruitment(actor.role)) throw httpError(403, 'You cannot hire candidates');
  const { id } = await ctx.params;

  const candidate = await Candidate.findById(id);
  if (!candidate) throw httpError(404, 'Candidate not found');
  if (candidate.stage === 'hired' || candidate.hiredUser) {
    throw httpError(400, 'This candidate is already hired');
  }
  if (candidate.stage !== 'offer') {
    throw httpError(400, 'Move the candidate to the offer stage before hiring');
  }

  const opening = await JobOpening.findById(candidate.opening);
  if (!opening) throw httpError(404, 'Job opening not found');

  const body = await readJson<HireBody>(req);
  const email = normalizeEmail(body.email || candidate.email);
  if (await User.exists({ email })) {
    throw httpError(409, 'An employee account with that email already exists');
  }

  const offer = candidate.offer;
  const salary: Salary = {
    basic: amount(body.salary?.basic, offer?.basic ?? 0),
    allowances: amount(body.salary?.allowances, offer?.allowances ?? 0),
    deductions: amount(body.salary?.deductions, offer?.deductions ?? 0),
  };
  if (salary.basic <= 0) throw httpError(400, 'Enter the basic salary for the new employee');

  const joinDate = String(body.joinDate || offer?.joinDate || '').trim();
  if (joinDate && !isYmd(joinDate)) throw httpError(400, 'Joining date must be a valid date');

  const name = String(body.name || candidate.name).trim();
  if (!name) throw httpError(400, 'Employee name is required');

  const manager = String(body.manager || '').trim();
  if (manager) {
    const found = await User.findOne({ _id: manager, active: true }).select('_id');
    if (!found) throw httpError(400, 'Reporting manager not found or inactive');
  }

  const password = String(body.password || '');
  if (password && password.length < 8) throw httpError(400, 'Password must be at least 8 characters');
  const tempPassword = password ? undefined : `Hcm${randomBytes(6).toString('hex')}`;

  const count = await User.countDocuments();
  const employee = await User.create({
    name,
    email,
    phone: normalizePhone(body.phone || candidate.phone) || undefined,
    department: String(body.department || opening.department || '').trim() || undefined,
    designation:
      String(body.designation || offer?.designation || opening.designation || opening.title || '').trim() ||
      undefined,
    role: 'employee',
    empId: `EMP${1000 + count + 1}`,
    password: await bcrypt.hash(password || tempPassword!, 10),
    salary,
    joinDate: joinDate ? new Date(joinDate) : new Date(),
    manager: manager || opening.hiringManager || undefined,
    employmentStatus: body.employmentStatus || 'probation',
    employment: {
      education: [],
      workHistory: [],
      emergency: {},
      bank: {},
      declaration: {},
    },
    onboarding: { startedAt: new Date(), tasks: defaultOnboardingTasks() },
    history: [
      {
        type: 'profile_update',
        to: `Hired for ${opening.title} via recruitment`,
        actorName: actor.name,
        createdAt: new Date(),
      },
    ],
  });

  candidate.stage = 'hired';
  candidate.hiredUser = employee._id;
  candidate.hiredAt = new Date();
  if (candidate.offer) candidate.offer.status = 'accepted';
  candidate.stageHistory = [
    ...(candidate.stageHistory || []),
    { stage: 'hired', note: `Employee ${employee.empId || ''}`.trim(), actorName: actor.name, createdAt: new Date() },
  ];
  await candidate.save();

  const hiredCount = await Candidate.countDocuments({ opening: opening._id, stage: 'hired' });
  if (hiredCount >= opening.openings && opening.status !== 'closed') {
    opening.status = 'closed';
    opening.closedAt = new Date();
    await opening.save();
  }

  const managerId = opening.hiringManager;
  await Promise.all([
    logAudit(actor, 'HIRE', 'Candidate', `${candidate.name} → ${employee.empId || employee.email}`),
    notify(
      employee._id,
      `Welcome to the company, ${employee.name}! Complete your onboarding checklist.`,
      '/onboarding',
    ),
    managerId && String(managerId) !== String(actor._id)
      ? notify(managerId as Types.ObjectId, `${candidate.name} was hired as ${employee.name}.`, '/onboarding')
      : Promise.resolve(undefined),
  ]);

  return json(
    {
      employee: await employee.populate('manager', 'name empId designation'),
      tempPassword,
      opening: { status: opening.status, filled: hiredCount, openings: opening.openings },
    },
    201,
  );
});
