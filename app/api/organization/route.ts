import { json, readJson, route } from '@/lib/api';
import { canManageOrganization, requireUser } from '@/lib/auth';
import { getCompany, httpError, logAudit } from '@/lib/helpers';
import { Department, Designation, User, type IDepartment, type IDesignation } from '@/lib/models';

interface OrganizationBody {
  id?: string;
  kind?: 'department' | 'designation';
  name?: string;
  code?: string;
  title?: string;
  head?: string;
  branch?: string;
  department?: string;
  level?: number;
  active?: boolean;
}

const trimmed = (value: unknown, max = 120): string => String(value ?? '').trim().slice(0, max);

export const GET = route(async (req) => {
  await requireUser(req);
  const [departments, designations] = await Promise.all([
    Department.find().populate('head', 'name email empId designation').sort({ name: 1 }),
    Designation.find().populate('department', 'name').sort({ title: 1 }),
  ]);
  return json({ departments, designations });
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManageOrganization(actor.role)) throw httpError(403, 'You cannot manage the organization structure');
  const body = await readJson<OrganizationBody>(req);

  if (body.kind === 'department') {
    const name = trimmed(body.name);
    if (!name) throw httpError(400, 'Department name is required');
    const department = await Department.create({
      name,
      code: trimmed(body.code, 20) || undefined,
      head: body.head || undefined,
      branch: trimmed(body.branch) || undefined,
      active: body.active !== false,
    });
    await addCompanyDepartment(name);
    await logAudit(actor, 'CREATE', 'Department', department.name);
    return json(department, 201);
  }

  if (body.kind === 'designation') {
    const title = trimmed(body.title);
    if (!title) throw httpError(400, 'Designation title is required');
    const designation = await Designation.create({
      title,
      department: body.department || undefined,
      level: body.level,
      active: body.active !== false,
    });
    await logAudit(actor, 'CREATE', 'Designation', designation.title);
    return json(designation, 201);
  }

  throw httpError(400, 'Choose department or designation');
});

export const PUT = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManageOrganization(actor.role)) throw httpError(403, 'You cannot manage the organization structure');
  const body = await readJson<OrganizationBody>(req);
  if (!body.id) throw httpError(400, 'Choose a department or designation to update');

  if (body.kind === 'department') {
    const department = await Department.findById(body.id);
    if (!department) throw httpError(404, 'Department not found');
    const previous = department.name;

    if (body.name !== undefined) {
      const name = trimmed(body.name);
      if (!name) throw httpError(400, 'Department name is required');
      if (name !== previous) {
        if (await Department.exists({ name, _id: { $ne: department._id } })) {
          throw httpError(409, 'A department with that name already exists');
        }
        // Keep the free-text department stored on employees in sync.
        await User.updateMany({ department: previous }, { department: name });
        department.name = name;
      }
    }
    if (body.code !== undefined) department.code = trimmed(body.code, 20) || undefined;
    if (body.branch !== undefined) department.branch = trimmed(body.branch) || undefined;
    if (body.head !== undefined) department.head = (body.head || undefined) as IDepartment['head'];
    if (body.active !== undefined) department.active = body.active;

    await department.save();
    if (department.name !== previous) await renameCompanyDepartment(previous, department.name);
    await logAudit(actor, 'UPDATE', 'Department', department.name);
    return json(department);
  }

  if (body.kind === 'designation') {
    const designation = await Designation.findById(body.id);
    if (!designation) throw httpError(404, 'Designation not found');
    const previous = designation.title;

    if (body.title !== undefined) {
      const title = trimmed(body.title);
      if (!title) throw httpError(400, 'Designation title is required');
      if (title !== previous) {
        const filter: Record<string, unknown> = { title, _id: { $ne: designation._id } };
        if (designation.department) filter.department = designation.department;
        if (await Designation.exists(filter)) {
          throw httpError(409, 'That designation already exists for the department');
        }
        const department = designation.department
          ? await Department.findById(designation.department).select('name')
          : null;
        await User.updateMany(
          { designation: previous, ...(department ? { department: department.name } : {}) },
          { designation: title },
        );
        designation.title = title;
      }
    }
    if (body.department !== undefined) {
      designation.department = (body.department || undefined) as IDesignation['department'];
    }
    if (body.level !== undefined) designation.level = body.level;
    if (body.active !== undefined) designation.active = body.active;

    await designation.save();
    await logAudit(actor, 'UPDATE', 'Designation', designation.title);
    return json(designation);
  }

  throw httpError(400, 'Choose department or designation');
});

export const DELETE = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManageOrganization(actor.role)) throw httpError(403, 'You cannot manage the organization structure');
  const params = req.nextUrl.searchParams;
  const id = params.get('id');
  const kind = params.get('kind');
  if (!id) throw httpError(400, 'Choose a department or designation to remove');

  if (kind === 'department') {
    const department = await Department.findById(id);
    if (!department) throw httpError(404, 'Department not found');
    const [employees, designations] = await Promise.all([
      User.countDocuments({ department: department.name }),
      Designation.countDocuments({ department: department._id }),
    ]);
    if (employees > 0) throw httpError(400, `Reassign the ${employees} employee(s) in this department first`);
    if (designations > 0) throw httpError(400, `Remove or reassign the ${designations} designation(s) first`);

    await department.deleteOne();
    await removeCompanyDepartment(department.name);
    await logAudit(actor, 'DELETE', 'Department', department.name);
    return json({ ok: true });
  }

  if (kind === 'designation') {
    const designation = await Designation.findById(id);
    if (!designation) throw httpError(404, 'Designation not found');
    const employees = await User.countDocuments({ designation: designation.title });
    if (employees > 0) throw httpError(400, `Reassign the ${employees} employee(s) with this designation first`);

    await designation.deleteOne();
    await logAudit(actor, 'DELETE', 'Designation', designation.title);
    return json({ ok: true });
  }

  throw httpError(400, 'Choose department or designation');
});

async function addCompanyDepartment(name: string): Promise<void> {
  const company = await getCompany();
  if (!company.departments.includes(name)) company.departments.push(name);
  await company.save();
}

async function renameCompanyDepartment(previous: string, next: string): Promise<void> {
  const company = await getCompany();
  company.departments = Array.from(new Set(company.departments.map((item) => (item === previous ? next : item))));
  await company.save();
}

async function removeCompanyDepartment(name: string): Promise<void> {
  const company = await getCompany();
  company.departments = company.departments.filter((item) => item !== name);
  await company.save();
}
