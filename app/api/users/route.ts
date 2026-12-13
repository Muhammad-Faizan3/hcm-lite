import bcrypt from 'bcryptjs';
import type { FilterQuery } from 'mongoose';
import { json, readJson, route } from '@/lib/api';
import { isAdminRole, requireRole, requireUser } from '@/lib/auth';
import { requireAccountPassword } from '@/lib/config';
import { httpError, logAudit, notify } from '@/lib/helpers';
import {
  EMPLOYMENT_STATUSES,
  ROLES,
  User,
  type EmploymentStatus,
  type IUser,
  type Role,
  type Salary,
} from '@/lib/models';
import { escapeRegex } from '@/lib/utils';

interface CreateUserBody {
  name?: string;
  email?: string;
  password?: string;
  role?: Role;
  department?: string;
  designation?: string;
  phone?: string;
  salary?: Salary;
  joinDate?: string;
  manager?: string;
  employmentStatus?: EmploymentStatus;
}

export const GET = route(async (req) => {
  const user = await requireUser(req);
  requireRole(user, 'admin', 'hr');

  const params = req.nextUrl.searchParams;
  const q: FilterQuery<IUser> = {};
  if (params.get('department')) q.department = params.get('department') as string;
  if (params.get('designation')) q.designation = params.get('designation') as string;
  if (params.get('status') === 'archived') q.active = false;
  if (params.get('status') === 'active') q.active = true;
  if (params.get('employmentStatus')) q.employmentStatus = params.get('employmentStatus') as string;
  if (params.get('q')) {
    const search = new RegExp(escapeRegex(params.get('q') as string), 'i');
    q.$or = ['name', 'email', 'empId'].map((field) => ({ [field]: search }));
  }
  const page = Math.max(1, Number(params.get('page') || 1));
  const limit = Math.min(100, Math.max(1, Number(params.get('limit') || 100)));
  const [items, total] = await Promise.all([
    User.find(q)
      .populate('manager', 'name empId')
      .sort({ name: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(q),
  ]);
  if (!params.get('page') && !params.get('limit')) return json(items);
  return json({ items, total, page, limit, pages: Math.ceil(total / limit) });
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  requireRole(actor, 'admin', 'hr');

  const body = await readJson<CreateUserBody>(req);
  if (!body.name || !body.email) throw httpError(400, 'Name and email are required');

  const role: Role = body.role || 'employee';
  if (!ROLES.includes(role)) throw httpError(400, 'Invalid role');
  if (role !== 'employee' && !isAdminRole(actor.role)) {
    throw httpError(403, 'Only an admin can create Admin or HR accounts');
  }
  if (body.employmentStatus && !(EMPLOYMENT_STATUSES as readonly string[]).includes(body.employmentStatus)) {
    throw httpError(400, 'Invalid employment status');
  }
  if (body.manager) {
    const manager = await User.findOne({ _id: body.manager, active: true }).select('_id');
    if (!manager) throw httpError(400, 'Reporting manager not found or inactive');
  }

  const password = requireAccountPassword(body.password);
  const count = await User.countDocuments();
  const user = await User.create({
    name: body.name,
    email: body.email,
    department: body.department,
    designation: body.designation,
    phone: body.phone,
    role,
    empId: `EMP${1000 + count + 1}`,
    password: await bcrypt.hash(password, 10),
    salary: body.salary,
    joinDate: body.joinDate || new Date(),
    manager: body.manager || undefined,
    employmentStatus: body.employmentStatus || 'active',
  });

  await logAudit(actor, 'CREATE', 'Employee', `${user.name} (${user.role})`);
  await notify(user._id, `Welcome to the company, ${user.name}!`, '/');
  return json(user, 201);
});
