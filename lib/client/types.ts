export type Role =
  | 'super_admin'
  | 'admin'
  | 'hr'
  | 'hr_admin'
  | 'hr_manager'
  | 'department_manager'
  | 'team_leader'
  | 'payroll_officer'
  | 'recruiter'
  | 'employee';
export type LeaveType = 'annual' | 'sick' | 'casual' | 'unpaid';
export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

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

export type EducationLevel = 'matric' | 'intermediate' | 'graduation';
export type EmploymentType = 'permanent' | 'contract' | 'temporary' | 'internship';
export type EmploymentStatus =
  | 'active'
  | 'probation'
  | 'confirmed'
  | 'notice_period'
  | 'resigned'
  | 'terminated';
export type DocumentKind = 'cnic' | 'photograph' | 'certificates' | 'experience' | 'cv';
export type HistoryType =
  | 'profile_update'
  | 'department_transfer'
  | 'designation_change'
  | 'promotion'
  | 'status_change'
  | 'manager_change';

export const EMPLOYMENT_STATUS_LABELS: Record<EmploymentStatus, string> = {
  active: 'Active',
  probation: 'Probation',
  confirmed: 'Confirmed',
  notice_period: 'Notice period',
  resigned: 'Resigned',
  terminated: 'Terminated',
};

export interface EmployeeHistoryRecord {
  type: HistoryType;
  from?: string;
  to?: string;
  reason?: string;
  actorName?: string;
  createdAt?: string;
}

export interface PersonLite {
  _id: string;
  name: string;
  email?: string;
  empId?: string;
  designation?: string;
  department?: string;
  role?: Role;
}

export interface DepartmentRecord {
  _id: string;
  name: string;
  code?: string;
  branch?: string;
  active: boolean;
  head?: PersonLite | string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface DesignationRecord {
  _id: string;
  title: string;
  level?: number;
  active: boolean;
  department?: Pick<DepartmentRecord, '_id' | 'name'> | string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrganizationData {
  departments: DepartmentRecord[];
  designations: DesignationRecord[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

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
  employmentType?: EmploymentType | '';
  emergency: EmergencyContact;
  bank: BankDetails;
  declaration: DeclarationInfo;
}

export interface EmployeeDocumentMeta {
  _id: string;
  kind: DocumentKind;
  name: string;
  mimeType: string;
  size: number;
  createdAt?: string;
}

export interface SessionUser {
  _id: string;
  empId?: string;
  name: string;
  email: string;
  role: Role;
  department?: string;
  designation?: string;
  phone?: string;
  joinDate?: string;
  active: boolean;
  salary: Salary;
  leaveBalance: LeaveBalance;
  employment: EmploymentProfile;
  employmentStatus?: EmploymentStatus;
  manager?: PersonLite | string | null;
  history?: EmployeeHistoryRecord[];
}

export interface Company {
  _id?: string;
  name: string;
  address?: string;
  email?: string;
  phone?: string;
  workStart: string;
  workEnd: string;
  graceMinutes: number;
  workingDays: number;
  departments: string[];
}

export interface EmployeeRecord extends SessionUser {
  _id: string;
}

export interface AttendanceRecord {
  _id: string;
  date: string;
  checkIn?: string;
  checkOut?: string;
  hours?: number;
  status: 'present' | 'late';
  user?: { _id?: string; name?: string; department?: string };
}

interface LeaveUser {
  _id?: string;
  name?: string;
  department?: string;
  role?: Role;
}

export interface LeaveRecord {
  _id: string;
  type: LeaveType;
  from: string;
  to: string;
  days: number;
  reason?: string;
  status: LeaveStatus;
  comment?: string;
  user?: LeaveUser;
  reviewedBy?: { name?: string };
  createdAt?: string;
}

export interface PayrollRecord {
  _id: string;
  month: string;
  basic: number;
  allowances: number;
  deductions: number;
  unpaidDays: number;
  unpaidDeduction: number;
  presentDays: number;
  gross: number;
  net: number;
  user?: { name?: string; department?: string; empId?: string };
}

export interface AnnouncementRecord {
  _id: string;
  title: string;
  body: string;
  author?: { name?: string };
  createdAt?: string;
}

export interface NotificationItem {
  _id: string;
  message?: string;
  link?: string;
  read: boolean;
  createdAt?: string;
}

export interface NotificationEnvelope {
  items: NotificationItem[];
  unread: number;
}

export interface AuditRecord {
  _id: string;
  actorName?: string;
  role?: string;
  action?: string;
  entity?: string;
  details?: string;
  createdAt?: string;
}

export interface EmployeeStats {
  today: string;
  checkedIn: boolean;
  checkedOut: boolean;
  leaveBalance: LeaveBalance;
  presentThisMonth: number;
  lateThisMonth: number;
  hoursThisMonth: number;
  pendingLeaves: number;
  approvedLeaves: number;
  lastPayslip: { month: string; net: number } | null;
}

export interface OrgStats {
  today: string;
  totalEmployees: number;
  presentToday: number;
  lateToday: number;
  onLeaveToday: number;
  absentToday: number;
  pendingLeaves: number;
  byDepartment: Array<{ name: string; count: number }>;
  week: Array<{ date: string; present: number }>;
  lastPayroll: { month: string; total: number; count: number } | null;
  roles: { admin: number; hr: number; employee: number };
}

export interface DashboardData {
  scope: 'employee' | 'org';
  mine: EmployeeStats;
  org?: OrgStats;
}

export interface LeaveDraft {
  type: LeaveType;
  from: string;
  to: string;
  reason: string;
}

export interface AuthResponse {
  token: string;
  user: SessionUser;
}
