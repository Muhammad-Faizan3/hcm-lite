import { json, readJson, route } from '@/lib/api';
import { requireRole, requireUser } from '@/lib/auth';
import { getCompany, logAudit } from '@/lib/helpers';
import type { ICompany } from '@/lib/models';

export const GET = route(async (req) => {
  await requireUser(req);
  return json(await getCompany());
});

export const PUT = route(async (req) => {
  const user = await requireUser(req);
  requireRole(user, 'admin');
  const body = await readJson<Partial<ICompany>>(req);
  const company = await getCompany();

  if (body.name !== undefined) company.name = String(body.name);
  if (body.address !== undefined) company.address = String(body.address);
  if (body.email !== undefined) company.email = String(body.email);
  if (body.phone !== undefined) company.phone = String(body.phone);
  if (body.workStart !== undefined) company.workStart = String(body.workStart);
  if (body.workEnd !== undefined) company.workEnd = String(body.workEnd);
  if (body.graceMinutes !== undefined) company.graceMinutes = Number(body.graceMinutes);
  if (body.workingDays !== undefined) company.workingDays = Number(body.workingDays);
  if (Array.isArray(body.departments)) company.departments = body.departments.map(String);

  await company.save();
  await logAudit(user, 'UPDATE', 'Company', company.name);
  return json(company);
});
