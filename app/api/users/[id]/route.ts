import bcrypt from 'bcryptjs';
import { json, readJson, route, type RouteContext } from '@/lib/api';
import { isAdminRole, requireRole, requireUser } from '@/lib/auth';
import { normalizeEmployment } from '@/lib/employment';
import { httpError, logAudit } from '@/lib/helpers';
import { ROLES, User, type EmploymentProfile, type IUser, type Role } from '@/lib/models';

const EDITABLE = ['name', 'email', 'department', 'designation', 'phone', 'joinDate', 'role', 'active', 'employmentStatus'] as const;

interface UpdateUserBody {
  name?: string;
  email?: string;
  department?: string;
  designation?: string;
  phone?: string;
  joinDate?: string;
  role?: Role;
  active?: boolean;
  employmentStatus?: IUser['employmentStatus'];
  reason?: string;
  password?: string;
  employment?: EmploymentProfile;
}

type IdContext = RouteContext<{ id: string }>;

export const GET = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  const { id } = await ctx.params;

  if (!['admin', 'hr'].includes(actor.role) && String(actor._id) !== id) {
    throw httpError(403, 'You can only view your own profile');
  }
  const user = await User.findById(id);
  if (!user) throw httpError(404, 'Employee not found');
  return json(user);
});

export const PUT = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  requireRole(actor, 'admin', 'hr');
  const { id } = await ctx.params;

  const target = await User.findById(id);
  if (!target) throw httpError(404, 'Employee not found');
  if (!isAdminRole(actor.role) && target.role !== 'employee') {
    throw httpError(403, 'HR cannot modify Admin or HR accounts');
  }

  const body = await readJson<UpdateUserBody>(req);
  if (body.role && body.role !== 'employee' && !isAdminRole(actor.role)) {
    throw httpError(403, 'Only an admin can assign Admin or HR roles');
  }
  if (body.role && !ROLES.includes(body.role)) throw httpError(400, 'Invalid role');
  if (String(target._id) === String(actor._id) && (body.active === false || (body.role && body.role !== target.role))) {
    throw httpError(400, 'You cannot disable or change the role of your own account');
  }

  const updates: Partial<IUser> = {};
  for (const key of EDITABLE) {
    if (body[key] !== undefined) {
      (updates as Record<string, unknown>)[key] = body[key];
    }
  }
  const history: IUser['history'] = [];
  if (body.department !== undefined && body.department !== target.department) {
    history.push({
      type: 'department_transfer',
      from: target.department,
      to: body.department,
      reason: body.reason,
      actorName: actor.name,
      createdAt: new Date(),
    });
  }
  if (body.designation !== undefined && body.designation !== target.designation) {
    history.push({
      type: body.designation ? 'promotion' : 'designation_change',
      from: target.designation,
      to: body.designation,
      reason: body.reason,
      actorName: actor.name,
      createdAt: new Date(),
    });
  }
  if (body.employmentStatus !== undefined && body.employmentStatus !== target.employmentStatus) {
    history.push({
      type: 'status_change',
      from: target.employmentStatus,
      to: body.employmentStatus,
      reason: body.reason,
      actorName: actor.name,
      createdAt: new Date(),
    });
  }
  if (body.active !== undefined && body.active !== target.active) {
    history.push({
      type: 'status_change',
      from: target.active ? 'active' : 'inactive',
      to: body.active ? 'active' : 'inactive',
      reason: body.reason,
      actorName: actor.name,
      createdAt: new Date(),
    });
  }
  Object.assign(target, updates);
  if (body.active === false) target.archivedAt = new Date();
  if (body.active === true) target.archivedAt = undefined;
  if (history.length) target.history = [...(target.history || []), ...history];

  if (body.employment !== undefined) {
    target.employment = normalizeEmployment(body.employment);
  }

  if (body.password) {
    if (body.password.length < 8) throw httpError(400, 'Password must be at least 8 characters');
    target.password = await bcrypt.hash(body.password, 10);
  }

  await target.save();
  await logAudit(actor, 'UPDATE', 'Employee', target.name);
  return json(target);
});

export const DELETE = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  requireRole(actor, 'admin');
  const { id } = await ctx.params;

  if (id === String(actor._id)) throw httpError(400, 'You cannot deactivate your own account');
  const user = await User.findByIdAndUpdate(
    id,
    {
      active: false,
      archivedAt: new Date(),
      $push: {
        history: {
          type: 'status_change',
          from: 'active',
          to: 'inactive',
          actorName: actor.name,
          createdAt: new Date(),
        },
      },
    },
    { new: true },
  );
  if (!user) throw httpError(404, 'Employee not found');
  await logAudit(actor, 'DEACTIVATE', 'Employee', user.name);
  return json(user);
});
