import mongoose, { Schema, model, models, type Model, type Types } from 'mongoose';

export const ROLES = [
  'super_admin',
  'admin',
  'hr',
  'hr_admin',
  'hr_manager',
  'department_manager',
  'team_leader',
  'payroll_officer',
  'recruiter',
  'employee',
] as const;
export type Role = (typeof ROLES)[number];

export const LEGACY_ROLES = ['hr'] as const;

export const LEAVE_TYPES = ['annual', 'sick', 'casual', 'unpaid'] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];
export type PaidLeaveType = Exclude<LeaveType, 'unpaid'>;

export const LEAVE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export interface Salary {
  basic: number;
  allowances: number;
  deductions: number;
}

export interface LeaveBalance {
  annual: number;
  sick: number;
  casual: number;
}

/** A populated user reference (only the fields selected by a query). */
export interface UserLite {
  _id: Types.ObjectId;
  name: string;
  email?: string;
  empId?: string;
  department?: string;
  designation?: string;
  role: Role;
}

export const EDUCATION_LEVELS = ['matric', 'intermediate', 'graduation'] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

export const GENDERS = ['male', 'female', 'other'] as const;
export const MARITAL_STATUSES = ['single', 'married', 'divorced', 'widowed'] as const;
export const EMPLOYMENT_TYPES = ['permanent', 'contract', 'temporary', 'internship'] as const;

export const EMPLOYMENT_STATUSES = [
  'active',
  'probation',
  'confirmed',
  'notice_period',
  'resigned',
  'terminated',
] as const;
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export interface EducationRecord {
  level: EducationLevel;
  institute?: string;
  passingYear?: string;
  qualification?: string;
}

export interface WorkHistoryRecord {
  company?: string;
  designation?: string;
  joiningDate?: string;
  leavingDate?: string;
  salary?: number;
  reason?: string;
}

export interface EmergencyContact {
  name?: string;
  relationship?: string;
  phone?: string;
  address?: string;
}

export interface BankDetails {
  bankName?: string;
  accountTitle?: string;
  accountNumber?: string;
  branch?: string;
}

export interface DeclarationInfo {
  employeeSignature?: string;
  signedDate?: string;
  companySignature?: string;
}

export const HISTORY_TYPES = [
  'profile_update',
  'department_transfer',
  'designation_change',
  'promotion',
  'status_change',
  'manager_change',
] as const;
export type HistoryType = (typeof HISTORY_TYPES)[number];

export interface EmployeeHistoryRecord {
  type: HistoryType;
  from?: string;
  to?: string;
  reason?: string;
  actorName?: string;
  createdAt: Date;
}

export interface EmploymentProfile {
  fatherName?: string;
  dateOfBirth?: string;
  cnic?: string;
  gender?: string;
  maritalStatus?: string;
  currentAddress?: string;
  permanentAddress?: string;
  education: EducationRecord[];
  workHistory: WorkHistoryRecord[];
  totalExperience?: string;
  employmentType?: string;
  emergency: EmergencyContact;
  bank: BankDetails;
  declaration: DeclarationInfo;
}

export interface IUser {
  empId?: string;
  name: string;
  email: string;
  password?: string;
  role: Role;
  department?: string;
  designation?: string;
  phone?: string;
  joinDate?: Date;
  active: boolean;
  salary: Salary;
  leaveBalance: LeaveBalance;
  employment: EmploymentProfile;
  employmentStatus: EmploymentStatus;
  manager?: Types.ObjectId | UserLite;
  archivedAt?: Date;
  history: EmployeeHistoryRecord[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ICompany {
  name: string;
  address?: string;
  email?: string;
  phone?: string;
  workStart: string;
  workEnd: string;
  graceMinutes: number;
  workingDays: number;
  departments: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IDepartment {
  name: string;
  code?: string;
  head?: Types.ObjectId | UserLite;
  branch?: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IDesignation {
  title: string;
  department?: Types.ObjectId | IDepartment;
  level?: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAttendance {
  user: Types.ObjectId | UserLite;
  date: string;
  checkIn?: Date;
  checkOut?: Date;
  hours: number;
  status: 'present' | 'late';
  createdAt: Date;
  updatedAt: Date;
}

export interface ILeave {
  user: Types.ObjectId | UserLite;
  type: LeaveType;
  from: string;
  to: string;
  days: number;
  reason?: string;
  status: LeaveStatus;
  reviewedBy?: Types.ObjectId | Pick<IUser, 'name'>;
  comment?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPayroll {
  user: Types.ObjectId | UserLite;
  month: string;
  basic: number;
  allowances: number;
  deductions: number;
  unpaidDays: number;
  unpaidDeduction: number;
  presentDays: number;
  gross: number;
  net: number;
  generatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAnnouncement {
  title: string;
  body: string;
  author?: Types.ObjectId | Pick<IUser, 'name'>;
  createdAt: Date;
  updatedAt: Date;
}

export interface INotification {
  user: Types.ObjectId;
  message?: string;
  link?: string;
  read: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAuditLog {
  actor?: Types.ObjectId;
  actorName?: string;
  role?: string;
  action?: string;
  entity?: string;
  details?: string;
  createdAt: Date;
  updatedAt: Date;
}

export const DOCUMENT_KINDS = ['cnic', 'photograph', 'certificates', 'experience', 'cv'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export interface EmployeeDocumentMeta {
  _id: string;
  kind: DocumentKind;
  name: string;
  mimeType: string;
  size: number;
  createdAt: Date;
}

export interface IEmployeeDocument {
  user: Types.ObjectId;
  kind: DocumentKind;
  name: string;
  mimeType: string;
  size: number;
  data: Buffer;
  uploadedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ref = (modelName: string, required = false) => ({
  type: Schema.Types.ObjectId,
  ref: modelName,
  required,
});

const salarySchema = new Schema(
  {
    basic: { type: Number, default: 0, min: 0 },
    allowances: { type: Number, default: 0, min: 0 },
    deductions: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const leaveBalanceSchema = new Schema(
  {
    annual: { type: Number, default: 14 },
    sick: { type: Number, default: 8 },
    casual: { type: Number, default: 6 },
  },
  { _id: false },
);

const educationSchema = new Schema(
  {
    level: { type: String, enum: EDUCATION_LEVELS, required: true },
    institute: String,
    passingYear: String,
    qualification: String,
  },
  { _id: false },
);

const workHistorySchema = new Schema(
  {
    company: String,
    designation: String,
    joiningDate: String,
    leavingDate: String,
    salary: { type: Number, min: 0 },
    reason: String,
  },
  { _id: false },
);

const emergencyContactSchema = new Schema(
  {
    name: String,
    relationship: String,
    phone: String,
    address: String,
  },
  { _id: false },
);

const bankDetailsSchema = new Schema(
  {
    bankName: String,
    accountTitle: String,
    accountNumber: String,
    branch: String,
  },
  { _id: false },
);

const declarationSchema = new Schema(
  {
    employeeSignature: String,
    signedDate: String,
    companySignature: String,
  },
  { _id: false },
);

const employmentSchema = new Schema(
  {
    fatherName: String,
    dateOfBirth: String,
    cnic: String,
    gender: String,
    maritalStatus: String,
    currentAddress: String,
    permanentAddress: String,
    education: { type: [educationSchema], default: [] },
    workHistory: { type: [workHistorySchema], default: [] },
    totalExperience: String,
    employmentType: String,
    emergency: { type: emergencyContactSchema, default: () => ({}) },
    bank: { type: bankDetailsSchema, default: () => ({}) },
    declaration: { type: declarationSchema, default: () => ({}) },
  },
  { _id: false },
);

const employeeHistorySchema = new Schema(
  {
    type: { type: String, enum: HISTORY_TYPES, required: true },
    from: String,
    to: String,
    reason: String,
    actorName: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const userSchema = new Schema(
  {
    empId: String,
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'employee' },
    department: String,
    designation: String,
    phone: String,
    joinDate: Date,
    active: { type: Boolean, default: true },
    salary: { type: salarySchema, default: () => ({}) },
    leaveBalance: { type: leaveBalanceSchema, default: () => ({}) },
    employment: { type: employmentSchema, default: () => ({}) },
    employmentStatus: { type: String, enum: EMPLOYMENT_STATUSES, default: 'active' },
    manager: ref('User'),
    archivedAt: Date,
    history: { type: [employeeHistorySchema], default: [] },
  },
  { timestamps: true },
);

const companySchema = new Schema(
  {
    name: { type: String, default: 'My Company' },
    address: String,
    email: String,
    phone: String,
    workStart: { type: String, default: '09:00' },
    workEnd: { type: String, default: '17:00' },
    graceMinutes: { type: Number, default: 15 },
    workingDays: { type: Number, default: 22 },
    departments: { type: [String], default: ['Engineering', 'HR', 'Finance', 'Sales'] },
  },
  { timestamps: true },
);

const departmentSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true },
    head: ref('User'),
    branch: String,
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
departmentSchema.index({ name: 1 }, { unique: true });

const designationSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    department: ref('Department'),
    level: { type: Number, default: 1, min: 1 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
designationSchema.index({ title: 1, department: 1 }, { unique: true });

const attendanceSchema = new Schema(
  {
    user: { ...ref('User', true), required: true },
    date: { type: String, required: true },
    checkIn: Date,
    checkOut: Date,
    hours: { type: Number, default: 0 },
    status: { type: String, enum: ['present', 'late'], default: 'present' },
  },
  { timestamps: true },
);
attendanceSchema.index({ user: 1, date: 1 }, { unique: true });

const leaveSchema = new Schema(
  {
    user: { ...ref('User', true), required: true },
    type: { type: String, enum: LEAVE_TYPES, required: true },
    from: { type: String, required: true },
    to: { type: String, required: true },
    days: { type: Number, required: true },
    reason: String,
    status: { type: String, enum: LEAVE_STATUSES, default: 'pending' },
    reviewedBy: ref('User'),
    comment: String,
  },
  { timestamps: true },
);

const payrollSchema = new Schema(
  {
    user: { ...ref('User', true), required: true },
    month: { type: String, required: true },
    basic: Number,
    allowances: Number,
    deductions: Number,
    unpaidDays: Number,
    unpaidDeduction: Number,
    presentDays: Number,
    gross: Number,
    net: Number,
    generatedBy: ref('User'),
  },
  { timestamps: true },
);
payrollSchema.index({ user: 1, month: 1 }, { unique: true });

const announcementSchema = new Schema(
  {
    title: { type: String, required: true },
    body: { type: String, required: true },
    author: ref('User'),
  },
  { timestamps: true },
);

const notificationSchema = new Schema(
  {
    user: { ...ref('User', true), required: true, index: true },
    message: String,
    link: String,
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const auditLogSchema = new Schema(
  {
    actor: ref('User'),
    actorName: String,
    role: String,
    action: String,
    entity: String,
    details: String,
  },
  { timestamps: true },
);

const employeeDocumentSchema = new Schema(
  {
    user: { ...ref('User', true), required: true, index: true },
    kind: { type: String, enum: DOCUMENT_KINDS, required: true },
    name: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true, min: 0 },
    data: { type: Buffer, required: true, select: false },
    uploadedBy: ref('User'),
  },
  { timestamps: true },
);
employeeDocumentSchema.index({ user: 1, kind: 1 });

export const User: Model<IUser> = (models.User as Model<IUser>) || model<IUser>('User', userSchema);
export const Company: Model<ICompany> = (models.Company as Model<ICompany>) || model<ICompany>('Company', companySchema);
export const Department: Model<IDepartment> =
  (models.Department as Model<IDepartment>) || model<IDepartment>('Department', departmentSchema);
export const Designation: Model<IDesignation> =
  (models.Designation as Model<IDesignation>) || model<IDesignation>('Designation', designationSchema);
export const Attendance: Model<IAttendance> =
  (models.Attendance as Model<IAttendance>) || model<IAttendance>('Attendance', attendanceSchema);
export const Leave: Model<ILeave> = (models.Leave as Model<ILeave>) || model<ILeave>('Leave', leaveSchema);
export const Payroll: Model<IPayroll> = (models.Payroll as Model<IPayroll>) || model<IPayroll>('Payroll', payrollSchema);
export const Announcement: Model<IAnnouncement> =
  (models.Announcement as Model<IAnnouncement>) || model<IAnnouncement>('Announcement', announcementSchema);
export const Notification: Model<INotification> =
  (models.Notification as Model<INotification>) || model<INotification>('Notification', notificationSchema);
export const AuditLog: Model<IAuditLog> = (models.AuditLog as Model<IAuditLog>) || model<IAuditLog>('AuditLog', auditLogSchema);
export const EmployeeDocument: Model<IEmployeeDocument> =
  (models.EmployeeDocument as Model<IEmployeeDocument>) ||
  model<IEmployeeDocument>('EmployeeDocument', employeeDocumentSchema);

export { mongoose };
