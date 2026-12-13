import { json, readJson, route } from '@/lib/api';
import { requireRole, requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import { Department, Designation } from '@/lib/models';

interface OrganizationBody {
  kind?: 'department' | 'designation';
  name?: string;
  code?: string;
  title?: string;
  department?: string;
  level?: number;
  active?: boolean;
}

export const GET = route(async (req) => {
  await requireUser(req);
  const [departments, designations] = await Promise.all([
    Department.find().populate('head', 'name email').sort({ name: 1 }),
    Designation.find().populate('department', 'name').sort({ title: 1 }),
  ]);
  return json({ departments, designations });
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  requireRole(actor, 'super_admin', 'admin', 'hr_admin', 'hr_manager', 'hr');
  const body = await readJson<OrganizationBody>(req);

  if (body.kind === 'department') {
    if (!body.name?.trim()) throw httpError(400, 'Department name is required');
    const department = await Department.create({
      name: body.name.trim(),
      code: body.code?.trim(),
      active: body.active !== false,
    });
    await logAudit(actor, 'CREATE', 'Department', department.name);
    return json(department, 201);
  }

  if (body.kind === 'designation') {
    if (!body.title?.trim()) throw httpError(400, 'Designation title is required');
    const designation = await Designation.create({
      title: body.title.trim(),
      department: body.department || undefined,
      level: body.level,
      active: body.active !== false,
    });
    await logAudit(actor, 'CREATE', 'Designation', designation.title);
    return json(designation, 201);
  }

  throw httpError(400, 'Choose department or designation');
});
