import type { HydratedDocument, Types } from 'mongoose';
import { AuditLog, Company, Notification, User, type ICompany, type IUser } from './models';

export type AuthUser = HydratedDocument<IUser>;

export interface AuditActor {
  _id?: Types.ObjectId;
  name?: string;
  email?: string;
  role?: string;
}

export const logAudit = (
  actor: AuditActor | null | undefined,
  action: string,
  entity: string,
  details = '',
): Promise<unknown> =>
  AuditLog.create({
    actor: actor?._id,
    actorName: actor?.name || actor?.email,
    role: actor?.role,
    action,
    entity,
    details,
  }).catch(() => undefined);

export const notify = (user: Types.ObjectId | string, message: string, link?: string): Promise<unknown> =>
  Notification.create({ user, message, link }).catch(() => undefined);

export const notifyRoles = async (
  roles: string[],
  message: string,
  link: string,
  excludeId?: Types.ObjectId,
): Promise<void> => {
  const users = await User.find({ role: { $in: roles }, active: true }).select('_id');
  await Promise.all(
    users.filter((u) => String(u._id) !== String(excludeId)).map((u) => notify(u._id, message, link)),
  );
};

export const getCompany = async (): Promise<HydratedDocument<ICompany>> =>
  (await Company.findOne()) || (await Company.create({}));

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const httpError = (status: number, message: string): never => {
  throw new HttpError(status, message);
};
