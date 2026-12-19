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
  manager?: PersonLite | string | null;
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

export type DocumentExpiryStatus = 'none' | 'valid' | 'expiring' | 'expired';

export const DOCUMENT_EXPIRY_LABELS: Record<DocumentExpiryStatus, string> = {
  none: 'No expiry',
  valid: 'Valid',
  expiring: 'Expiring soon',
  expired: 'Expired',
};

export interface EmployeeDocumentMeta {
  _id: string;
  kind: DocumentKind;
  name: string;
  mimeType: string;
  size: number;
  expiryDate?: string;
  daysLeft?: number | null;
  expiryStatus: DocumentExpiryStatus;
  createdAt?: string;
}

export interface DocumentExpiryItem {
  _id: string;
  name: string;
  kind: DocumentKind;
  employee: PersonLite;
  expiryDate?: string;
  daysLeft: number | null;
  expiryStatus: DocumentExpiryStatus;
}

export interface DocumentExpirySummary {
  tracked: number;
  valid: number;
  expiring: number;
  expired: number;
  alerts: number;
}

export interface DocumentExpiryData {
  items: DocumentExpiryItem[];
  summary: DocumentExpirySummary;
  alertDays: number;
  canManage: boolean;
}

export const HR_MANAGER_ROLES: Role[] = ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'];
export const canManageHrRole = (role: Role): boolean => HR_MANAGER_ROLES.includes(role);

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

export type OpeningStatus = 'draft' | 'open' | 'paused' | 'closed';
export type CandidateStage =
  | 'applied'
  | 'screening'
  | 'interview'
  | 'offer'
  | 'hired'
  | 'rejected'
  | 'withdrawn';
export type InterviewMode = 'onsite' | 'video' | 'phone';
export type InterviewStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show';
export type InterviewRecommendation = 'proceed' | 'hold' | 'reject';
export type OfferStatus = 'draft' | 'sent' | 'accepted' | 'declined';

export const OPENING_STATUS_LABELS: Record<OpeningStatus, string> = {
  draft: 'Draft',
  open: 'Open',
  paused: 'Paused',
  closed: 'Closed',
};

export const CANDIDATE_STAGE_LABELS: Record<CandidateStage, string> = {
  applied: 'Applied',
  screening: 'Screening',
  interview: 'Interview',
  offer: 'Offer',
  hired: 'Hired',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};

export const INTERVIEW_MODE_LABELS: Record<InterviewMode, string> = {
  onsite: 'On-site',
  video: 'Video call',
  phone: 'Phone',
};

export const INTERVIEW_STATUS_LABELS: Record<InterviewStatus, string> = {
  scheduled: 'Scheduled',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No show',
};

export const INTERVIEW_RECOMMENDATION_LABELS: Record<InterviewRecommendation, string> = {
  proceed: 'Proceed to next round',
  hold: 'Hold',
  reject: 'Reject',
};

export const OFFER_STATUS_LABELS: Record<OfferStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  accepted: 'Accepted',
  declined: 'Declined',
};

export interface JobOpeningRecord {
  _id: string;
  title: string;
  department?: string;
  designation?: string;
  employmentType?: EmploymentType;
  location?: string;
  openings: number;
  description?: string;
  requirements?: string;
  salaryMin?: number;
  salaryMax?: number;
  status: OpeningStatus;
  hiringManager?: PersonLite | string | null;
  createdBy?: PersonLite | string | null;
  publishedAt?: string;
  closedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  candidateCount?: number;
  hiredCount?: number;
}

export interface StageEventRecord {
  stage: CandidateStage;
  note?: string;
  actorName?: string;
  createdAt?: string;
}

export interface CandidateOfferRecord {
  designation?: string;
  basic: number;
  allowances: number;
  deductions: number;
  joinDate?: string;
  status: OfferStatus;
  notes?: string;
}

export interface CandidateRecord {
  _id: string;
  opening:
    | string
    | Pick<
        JobOpeningRecord,
        '_id' | 'title' | 'department' | 'designation' | 'status' | 'openings' | 'salaryMin' | 'salaryMax' | 'hiringManager'
      >;
  name: string;
  email: string;
  phone?: string;
  source?: string;
  currentCompany?: string;
  currentDesignation?: string;
  experienceYears?: number;
  expectedSalary?: number;
  noticePeriod?: string;
  resumeLink?: string;
  stage: CandidateStage;
  rating?: number;
  notes?: string;
  rejectionReason?: string;
  offer?: CandidateOfferRecord;
  stageHistory?: StageEventRecord[];
  hiredUser?: PersonLite | string | null;
  hiredAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface InterviewFeedbackRecord {
  rating?: number;
  strengths?: string;
  concerns?: string;
  recommendation?: InterviewRecommendation;
  notes?: string;
}

export interface InterviewRecord {
  _id: string;
  candidate: string | Pick<CandidateRecord, '_id' | 'name' | 'stage'>;
  opening: string | Pick<JobOpeningRecord, '_id' | 'title'>;
  round: number;
  scheduledAt: string;
  mode: InterviewMode;
  interviewer?: PersonLite | string | null;
  locationOrLink?: string;
  status: InterviewStatus;
  feedback?: InterviewFeedbackRecord;
  createdAt?: string;
  updatedAt?: string;
}

export interface RecruitmentSummary {
  openOpenings: number;
  candidates: number;
  inInterview: number;
  offers: number;
  hired: number;
}

export interface OpeningsData {
  items: JobOpeningRecord[];
  summary: RecruitmentSummary;
}

export interface OpeningDetailData {
  opening: JobOpeningRecord;
  candidates: CandidateRecord[];
  interviews: InterviewRecord[];
}

export interface CandidateDetailData {
  candidate: CandidateRecord;
  interviews: InterviewRecord[];
}

export interface OnboardingTaskRecord {
  key: string;
  label: string;
  done: boolean;
  doneAt?: string;
  doneBy?: string;
}

export interface OnboardingRecord {
  startedAt?: string;
  completedAt?: string;
  tasks: OnboardingTaskRecord[];
}

export interface OnboardingProgress {
  total: number;
  done: number;
  percent: number;
}

export interface OnboardingItem {
  user: {
    _id: string;
    name: string;
    email?: string;
    empId?: string;
    department?: string;
    designation?: string;
    joinDate?: string;
    employmentStatus?: EmploymentStatus;
    manager?: PersonLite | string | null;
  };
  onboarding: OnboardingRecord;
  progress: OnboardingProgress;
}

export interface OnboardingData {
  scope: 'team' | 'self';
  items: OnboardingItem[];
  summary: {
    employees: number;
    completed: number;
    inProgress: number;
    notStarted: number;
    tasksDone: number;
    tasksTotal: number;
  };
}

export type GoalCategory = 'okr' | 'kpi' | 'development' | 'project';
export type GoalPriority = 'low' | 'medium' | 'high';
export type GoalStatus = 'not_started' | 'in_progress' | 'completed' | 'cancelled';
export type CycleType = 'annual' | 'half_yearly' | 'quarterly' | 'probation' | 'project';
export type CycleStatus = 'draft' | 'active' | 'closed';
export type ReviewStage = 'pending_self' | 'pending_manager' | 'completed';
export type GoalHealth = 'on_track' | 'at_risk' | 'overdue' | 'done' | 'cancelled';

export const GOAL_CATEGORY_LABELS: Record<GoalCategory, string> = {
  okr: 'OKR',
  kpi: 'KPI',
  development: 'Development',
  project: 'Project',
};

export const GOAL_PRIORITY_LABELS: Record<GoalPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const GOAL_HEALTH_LABELS: Record<GoalHealth, string> = {
  on_track: 'On track',
  at_risk: 'At risk',
  overdue: 'Overdue',
  done: 'Done',
  cancelled: 'Cancelled',
};

export const CYCLE_TYPE_LABELS: Record<CycleType, string> = {
  annual: 'Annual',
  half_yearly: 'Half-yearly',
  quarterly: 'Quarterly',
  probation: 'Probation',
  project: 'Project',
};

export const CYCLE_STATUS_LABELS: Record<CycleStatus, string> = {
  draft: 'Draft',
  active: 'Active',
  closed: 'Closed',
};

export const REVIEW_STAGE_LABELS: Record<ReviewStage, string> = {
  pending_self: 'Self review pending',
  pending_manager: 'Manager review pending',
  completed: 'Completed',
};

export const PERFORMANCE_MANAGER_ROLES: Role[] = [
  'super_admin',
  'admin',
  'hr',
  'hr_admin',
  'hr_manager',
];

export const PERFORMANCE_REVIEWER_ROLES: Role[] = [
  ...PERFORMANCE_MANAGER_ROLES,
  'department_manager',
  'team_leader',
];

export const canManagePerformanceRole = (role: Role): boolean =>
  PERFORMANCE_MANAGER_ROLES.includes(role);

export const canReviewPerformanceRole = (role: Role): boolean =>
  PERFORMANCE_REVIEWER_ROLES.includes(role);

export interface GoalSummary {
  total: number;
  completed: number;
  inProgress: number;
  notStarted: number;
  overdue: number;
  atRisk: number;
  averageProgress: number;
}

export interface ReviewSummary {
  total: number;
  pendingSelf: number;
  pendingManager: number;
  completed: number;
  averageRating: number | null;
}

export interface ReviewCycleRecord {
  _id: string;
  name: string;
  type: CycleType;
  startDate: string;
  endDate: string;
  selfReviewDue?: string;
  managerReviewDue?: string;
  status: CycleStatus;
  description?: string;
  createdBy?: PersonLite | string | null;
  launchedAt?: string;
  closedAt?: string;
  goalCount?: number;
  goalProgress?: number;
  reviewTotal?: number;
  reviewCompleted?: number;
  pendingSelf?: number;
  pendingManager?: number;
  averageRating?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PerformanceGoalRecord {
  _id: string;
  employee: (PersonLite & { manager?: PersonLite | string | null }) | string;
  cycle?:
    | Pick<ReviewCycleRecord, '_id' | 'name' | 'type' | 'status' | 'startDate' | 'endDate'>
    | string
    | null;
  title: string;
  description?: string;
  category: GoalCategory;
  priority: GoalPriority;
  weight: number;
  target?: string;
  progress: number;
  status: GoalStatus;
  dueDate?: string;
  createdBy?: PersonLite | string | null;
  completedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  health?: GoalHealth;
}

export interface ReviewEntryRecord {
  rating?: number;
  strengths?: string;
  improvements?: string;
  comments?: string;
  submittedAt?: string;
  submittedBy?: string;
}

export interface PerformanceReviewRecord {
  _id: string;
  employee: PersonLite & { manager?: PersonLite | string | null };
  cycle: Pick<
    ReviewCycleRecord,
    '_id' | 'name' | 'type' | 'status' | 'startDate' | 'endDate' | 'selfReviewDue' | 'managerReviewDue'
  >;
  reviewer?: PersonLite | string | null;
  selfReview?: ReviewEntryRecord;
  managerReview?: ReviewEntryRecord;
  stage: ReviewStage;
  rating?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface GoalsData {
  items: PerformanceGoalRecord[];
  summary: GoalSummary;
}

export interface ReviewsData {
  items: PerformanceReviewRecord[];
  summary: ReviewSummary;
}

export interface CyclesData {
  items: ReviewCycleRecord[];
  summary: {
    cycles: number;
    draft: number;
    active: number;
    closed: number;
    pendingReviews: number;
    completedReviews: number;
    averageRating: number | null;
  };
}

export type TrainingCategory = 'technical' | 'soft_skills' | 'compliance' | 'onboarding' | 'leadership' | 'other';
export type TrainingMode = 'onsite' | 'online' | 'hybrid';
export type TrainingProgramStatus = 'draft' | 'published' | 'completed' | 'cancelled';
export type TrainingEnrollmentStatus = 'nominated' | 'enrolled' | 'completed' | 'dropped';

export const TRAINING_CATEGORY_LABELS: Record<TrainingCategory, string> = {
  technical: 'Technical',
  soft_skills: 'Soft skills',
  compliance: 'Compliance',
  onboarding: 'Onboarding',
  leadership: 'Leadership',
  other: 'Other',
};

export const TRAINING_MODE_LABELS: Record<TrainingMode, string> = {
  onsite: 'On-site',
  online: 'Online',
  hybrid: 'Hybrid',
};

export const TRAINING_PROGRAM_STATUS_LABELS: Record<TrainingProgramStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const TRAINING_ENROLLMENT_STATUS_LABELS: Record<TrainingEnrollmentStatus, string> = {
  nominated: 'Nominated',
  enrolled: 'Enrolled',
  completed: 'Completed',
  dropped: 'Dropped',
};

export const TRAINING_MANAGER_ROLES: Role[] = ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'];
export const canManageTrainingRole = (role: Role): boolean => TRAINING_MANAGER_ROLES.includes(role);

export interface TrainingProgramRecord {
  _id: string;
  title: string;
  category: TrainingCategory;
  description?: string;
  trainer?: string;
  mode: TrainingMode;
  locationOrLink?: string;
  startDate?: string;
  endDate?: string;
  capacity?: number;
  status: TrainingProgramStatus;
  createdBy?: PersonLite | string | null;
  enrollmentCount?: number;
  completedCount?: number;
  myEnrollmentStatus?: TrainingEnrollmentStatus | null;
  isEnrolled?: boolean;
  seatsLeft?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface TrainingEnrollmentRecord {
  _id: string;
  program: Pick<TrainingProgramRecord, '_id' | 'title' | 'category' | 'mode' | 'startDate' | 'endDate' | 'status' | 'capacity'> | string;
  employee: PersonLite | string;
  status: TrainingEnrollmentStatus;
  nominatedBy?: PersonLite | string | null;
  notes?: string;
  completedAt?: string;
  score?: number;
  feedback?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TrainingProgramsData {
  items: TrainingProgramRecord[];
  summary: {
    programs: number;
    published: number;
    completed: number;
    draft: number;
    enrollments: number;
    completedEnrollments: number;
  };
  canManage: boolean;
}

export interface TrainingEnrollmentsData {
  items: TrainingEnrollmentRecord[];
  summary: {
    total: number;
    nominated: number;
    enrolled: number;
    completed: number;
    dropped: number;
  };
}

export interface ReportAccess {
  org: boolean;
  payroll: boolean;
  recruitment: boolean;
  performanceAll: boolean;
  trainingAll: boolean;
}

export interface NameCount {
  name: string;
  count: number;
}

export interface HeadcountReport {
  total: number;
  active: number;
  byDepartment: NameCount[];
  byStatus: NameCount[];
  byRole: NameCount[];
}

export interface AttendancePoint {
  month: string;
  days: number;
  late: number;
  hours: number;
}

export interface LeavePoint {
  month: string;
  days: number;
  requests: number;
  paidDays: number;
  unpaidDays: number;
}

export interface PayrollPoint {
  month: string;
  gross: number;
  net: number;
  deductions: number;
  count: number;
}

export interface RecruitmentReport {
  openings: number;
  open: number;
  candidates: number;
  hired: number;
  byStage: NameCount[];
}

export interface PerformanceReport {
  goals: number;
  completedGoals: number;
  averageProgress: number;
  reviews: number;
  completedReviews: number;
  averageRating: number;
}

export interface TrainingReport {
  programs: number;
  published: number;
  enrollments: number;
  completed: number;
  averageScore: number;
  byCategory: NameCount[];
}

export interface ReportsData {
  generatedAt: string;
  months: string[];
  scope: 'organization' | 'mine';
  access: ReportAccess;
  sections: {
    headcount: HeadcountReport | null;
    attendance: AttendancePoint[];
    leave: LeavePoint[];
    payroll: PayrollPoint[];
    recruitment: RecruitmentReport | null;
    performance: PerformanceReport;
    training: TrainingReport;
  };
}

export type AssetCategory = 'laptop' | 'desktop' | 'mobile' | 'tablet' | 'accessory' | 'furniture' | 'vehicle' | 'other';
export type AssetStatus = 'available' | 'assigned' | 'maintenance' | 'retired';
export type AssetCondition = 'excellent' | 'good' | 'fair' | 'poor' | 'broken';

export const ASSET_CATEGORY_LABELS: Record<AssetCategory, string> = {
  laptop: 'Laptop',
  desktop: 'Desktop',
  mobile: 'Mobile',
  tablet: 'Tablet',
  accessory: 'Accessory',
  furniture: 'Furniture',
  vehicle: 'Vehicle',
  other: 'Other',
};

export const ASSET_STATUS_LABELS: Record<AssetStatus, string> = {
  available: 'Available',
  assigned: 'Assigned',
  maintenance: 'Maintenance',
  retired: 'Retired',
};

export const ASSET_CONDITION_LABELS: Record<AssetCondition, string> = {
  excellent: 'Excellent',
  good: 'Good',
  fair: 'Fair',
  poor: 'Poor',
  broken: 'Broken',
};

export const ASSET_MANAGER_ROLES: Role[] = ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'];
export const canManageAssetsRole = (role: Role): boolean => ASSET_MANAGER_ROLES.includes(role);

export interface AssetAssignmentRecord {
  _id: string;
  asset?: Pick<AssetRecord, '_id' | 'tag' | 'name'> | string;
  employee: PersonLite | string;
  assignedAt: string;
  returnedAt?: string;
  assignedBy?: PersonLite | string | null;
  returnedBy?: PersonLite | string | null;
  conditionOnAssign: AssetCondition;
  conditionOnReturn?: AssetCondition;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AssetRecord {
  _id: string;
  tag: string;
  name: string;
  category: AssetCategory;
  brand?: string;
  model?: string;
  serial?: string;
  purchaseDate?: string;
  purchaseCost?: number;
  vendor?: string;
  location?: string;
  status: AssetStatus;
  condition: AssetCondition;
  notes?: string;
  currentHolder?: PersonLite | string | null;
  assignedAt?: string;
  createdBy?: PersonLite | string | null;
  assignments?: AssetAssignmentRecord[];
  createdAt?: string;
  updatedAt?: string;
}

export interface AssetStats {
  total: number;
  available: number;
  assigned: number;
  maintenance: number;
  retired: number;
  activeAssignments: number;
}

export interface AssetsData {
  items: AssetRecord[];
  summary: AssetStats;
  assignments: AssetAssignmentRecord[];
  canManage: boolean;
}

export interface ShiftRecord {
  _id: string;
  name: string;
  code: string;
  start: string;
  end: string;
  graceMinutes: number;
  weeklyOff: number;
  description?: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ShiftAssignmentRecord {
  _id: string;
  employee: PersonLite | string;
  shift: Pick<ShiftRecord, '_id' | 'name' | 'code' | 'start' | 'end' | 'weeklyOff'> | string;
  effectiveFrom: string;
  effectiveTo?: string;
  assignedBy?: PersonLite | string | null;
  notes?: string;
  createdAt?: string;
}

export interface ShiftStats {
  shifts: number;
  activeShifts: number;
  assignments: number;
  activeAssignments: number;
}

export interface ShiftsData {
  items: ShiftRecord[];
  assignments: ShiftAssignmentRecord[];
  stats: ShiftStats;
  canManage: boolean;
}

export interface RosterCell {
  date: string;
  shiftId: string;
  code: string;
  name: string;
  start: string;
  end: string;
  off: boolean;
}

export interface RosterRow {
  employee: { _id: string; name: string; empId?: string; department?: string };
  cells: Array<RosterCell | null>;
}

export interface RosterData {
  from: string;
  to: string;
  days: string[];
  rows: RosterRow[];
  departments: string[];
  canManage: boolean;
}

export const WEEKDAY_LABELS = [
  'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat',
] as const;

export const canManageShiftsRole = (role: Role): boolean => HR_MANAGER_ROLES.includes(role);
