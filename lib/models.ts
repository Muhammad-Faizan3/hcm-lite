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
  manager?: Types.ObjectId | UserLite;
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

export const OPENING_STATUSES = ['draft', 'open', 'paused', 'closed'] as const;
export type OpeningStatus = (typeof OPENING_STATUSES)[number];

export const CANDIDATE_STAGES = [
  'applied',
  'screening',
  'interview',
  'offer',
  'hired',
  'rejected',
  'withdrawn',
] as const;
export type CandidateStage = (typeof CANDIDATE_STAGES)[number];

export const INTERVIEW_MODES = ['onsite', 'video', 'phone'] as const;
export type InterviewMode = (typeof INTERVIEW_MODES)[number];

export const INTERVIEW_STATUSES = ['scheduled', 'completed', 'cancelled', 'no_show'] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];

export const INTERVIEW_RECOMMENDATIONS = ['proceed', 'hold', 'reject'] as const;
export type InterviewRecommendation = (typeof INTERVIEW_RECOMMENDATIONS)[number];

export const OFFER_STATUSES = ['draft', 'sent', 'accepted', 'declined'] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const GOAL_CATEGORIES = ['okr', 'kpi', 'development', 'project'] as const;
export type GoalCategory = (typeof GOAL_CATEGORIES)[number];

export const GOAL_PRIORITIES = ['low', 'medium', 'high'] as const;
export type GoalPriority = (typeof GOAL_PRIORITIES)[number];

export const GOAL_STATUSES = ['not_started', 'in_progress', 'completed', 'cancelled'] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

export const CYCLE_TYPES = ['annual', 'half_yearly', 'quarterly', 'probation', 'project'] as const;
export type CycleType = (typeof CYCLE_TYPES)[number];

export const CYCLE_STATUSES = ['draft', 'active', 'closed'] as const;
export type CycleStatus = (typeof CYCLE_STATUSES)[number];

export const REVIEW_STAGES = ['pending_self', 'pending_manager', 'completed'] as const;
export type ReviewStage = (typeof REVIEW_STAGES)[number];

export const TRAINING_CATEGORIES = ['technical', 'soft_skills', 'compliance', 'onboarding', 'leadership', 'other'] as const;
export type TrainingCategory = (typeof TRAINING_CATEGORIES)[number];

export const TRAINING_MODES = ['onsite', 'online', 'hybrid'] as const;
export type TrainingMode = (typeof TRAINING_MODES)[number];

export const TRAINING_PROGRAM_STATUSES = ['draft', 'published', 'completed', 'cancelled'] as const;
export type TrainingProgramStatus = (typeof TRAINING_PROGRAM_STATUSES)[number];

export const TRAINING_ENROLLMENT_STATUSES = ['nominated', 'enrolled', 'completed', 'dropped'] as const;
export type TrainingEnrollmentStatus = (typeof TRAINING_ENROLLMENT_STATUSES)[number];

export const ASSET_CATEGORIES = [
  'laptop',
  'desktop',
  'mobile',
  'tablet',
  'accessory',
  'furniture',
  'vehicle',
  'other',
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export const ASSET_STATUSES = ['available', 'assigned', 'maintenance', 'retired'] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const ASSET_CONDITIONS = ['excellent', 'good', 'fair', 'poor', 'broken'] as const;
export type AssetCondition = (typeof ASSET_CONDITIONS)[number];

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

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

export interface IOnboardingTask {
  key: string;
  label: string;
  done: boolean;
  doneAt?: Date;
  doneBy?: string;
}

export interface IOnboarding {
  startedAt?: Date;
  completedAt?: Date;
  tasks: IOnboardingTask[];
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
  onboarding?: IOnboarding;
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

export interface IJobOpening {
  title: string;
  department?: string;
  designation?: string;
  employmentType?: string;
  location?: string;
  openings: number;
  description?: string;
  requirements?: string;
  salaryMin?: number;
  salaryMax?: number;
  status: OpeningStatus;
  hiringManager?: Types.ObjectId | UserLite;
  createdBy?: Types.ObjectId | UserLite;
  publishedAt?: Date;
  closedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IStageEvent {
  stage: CandidateStage;
  note?: string;
  actorName?: string;
  createdAt: Date;
}

export interface ICandidateOffer {
  designation?: string;
  basic: number;
  allowances: number;
  deductions: number;
  joinDate?: string;
  status: OfferStatus;
  notes?: string;
}

export interface ICandidate {
  opening: Types.ObjectId | IJobOpening;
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
  offer?: ICandidateOffer;
  stageHistory: IStageEvent[];
  hiredUser?: Types.ObjectId | UserLite;
  hiredAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IInterviewFeedback {
  rating?: number;
  strengths?: string;
  concerns?: string;
  recommendation?: InterviewRecommendation;
  notes?: string;
}

export interface IInterview {
  candidate: Types.ObjectId | ICandidate;
  opening: Types.ObjectId | IJobOpening;
  round: number;
  scheduledAt: Date;
  mode: InterviewMode;
  interviewer?: Types.ObjectId | UserLite;
  locationOrLink?: string;
  status: InterviewStatus;
  feedback?: IInterviewFeedback;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPerformanceGoal {
  employee: Types.ObjectId | UserLite;
  cycle?: Types.ObjectId | IReviewCycle;
  title: string;
  description?: string;
  category: GoalCategory;
  priority: GoalPriority;
  weight: number;
  target?: string;
  progress: number;
  status: GoalStatus;
  dueDate?: string;
  createdBy?: Types.ObjectId | UserLite;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IReviewCycle {
  name: string;
  type: CycleType;
  startDate: string;
  endDate: string;
  selfReviewDue?: string;
  managerReviewDue?: string;
  status: CycleStatus;
  description?: string;
  createdBy?: Types.ObjectId | UserLite;
  launchedAt?: Date;
  closedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IReviewSubmission {
  rating?: number;
  strengths?: string;
  improvements?: string;
  comments?: string;
  submittedAt?: Date;
  submittedBy?: string;
}

export interface IPerformanceReview {
  employee: Types.ObjectId | UserLite;
  cycle: Types.ObjectId | IReviewCycle;
  reviewer?: Types.ObjectId | UserLite;
  selfReview?: IReviewSubmission;
  managerReview?: IReviewSubmission;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITrainingProgram {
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
  createdBy?: Types.ObjectId | UserLite;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITrainingEnrollment {
  program: Types.ObjectId | ITrainingProgram;
  employee: Types.ObjectId | UserLite;
  status: TrainingEnrollmentStatus;
  nominatedBy?: Types.ObjectId | UserLite;
  notes?: string;
  completedAt?: Date;
  score?: number;
  feedback?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAsset {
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
  currentHolder?: Types.ObjectId | UserLite;
  assignedAt?: Date;
  createdBy?: Types.ObjectId | UserLite;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAssetAssignment {
  asset: Types.ObjectId | IAsset;
  employee: Types.ObjectId | UserLite;
  assignedAt: Date;
  returnedAt?: Date;
  assignedBy?: Types.ObjectId | UserLite;
  returnedBy?: Types.ObjectId | UserLite;
  conditionOnAssign: AssetCondition;
  conditionOnReturn?: AssetCondition;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IShift {
  name: string;
  code: string;
  start: string;
  end: string;
  graceMinutes: number;
  weeklyOff: number;
  description?: string;
  active: boolean;
  createdBy?: Types.ObjectId | UserLite;
  createdAt: Date;
  updatedAt: Date;
}

export interface IShiftAssignment {
  employee: Types.ObjectId | UserLite;
  shift: Types.ObjectId | IShift;
  effectiveFrom: string;
  effectiveTo?: string;
  assignedBy?: Types.ObjectId | UserLite;
  notes?: string;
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

export const DOCUMENT_EXPIRY_STATUSES = ['none', 'valid', 'expiring', 'expired'] as const;
export type DocumentExpiryStatus = (typeof DOCUMENT_EXPIRY_STATUSES)[number];

export interface EmployeeDocumentMeta {
  _id: string;
  kind: DocumentKind;
  name: string;
  mimeType: string;
  size: number;
  expiryDate?: string;
  daysLeft?: number | null;
  expiryStatus: DocumentExpiryStatus;
  createdAt: Date;
}

export interface IEmployeeDocument {
  user: Types.ObjectId;
  kind: DocumentKind;
  name: string;
  mimeType: string;
  size: number;
  data: Buffer;
  expiryDate?: string;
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

const onboardingTaskSchema = new Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    done: { type: Boolean, default: false },
    doneAt: Date,
    doneBy: String,
  },
  { _id: false },
);

const onboardingSchema = new Schema(
  {
    startedAt: Date,
    completedAt: Date,
    tasks: { type: [onboardingTaskSchema], default: [] },
  },
  { _id: false },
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
    onboarding: { type: onboardingSchema },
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

const jobOpeningSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    department: String,
    designation: String,
    employmentType: { type: String, enum: EMPLOYMENT_TYPES, default: 'permanent' },
    location: String,
    openings: { type: Number, default: 1, min: 1, max: 100 },
    description: String,
    requirements: String,
    salaryMin: { type: Number, min: 0 },
    salaryMax: { type: Number, min: 0 },
    status: { type: String, enum: OPENING_STATUSES, default: 'draft' },
    hiringManager: ref('User'),
    createdBy: ref('User'),
    publishedAt: Date,
    closedAt: Date,
  },
  { timestamps: true },
);
jobOpeningSchema.index({ status: 1, department: 1 });

const stageEventSchema = new Schema(
  {
    stage: { type: String, enum: CANDIDATE_STAGES, required: true },
    note: String,
    actorName: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const offerSchema = new Schema(
  {
    designation: String,
    basic: { type: Number, default: 0, min: 0 },
    allowances: { type: Number, default: 0, min: 0 },
    deductions: { type: Number, default: 0, min: 0 },
    joinDate: String,
    status: { type: String, enum: OFFER_STATUSES, default: 'draft' },
    notes: String,
  },
  { _id: false },
);

const candidateSchema = new Schema(
  {
    opening: { ...ref('JobOpening', true), required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: String,
    source: String,
    currentCompany: String,
    currentDesignation: String,
    experienceYears: { type: Number, default: 0, min: 0, max: 60 },
    expectedSalary: { type: Number, default: 0, min: 0 },
    noticePeriod: String,
    resumeLink: String,
    stage: { type: String, enum: CANDIDATE_STAGES, default: 'applied' },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    notes: String,
    rejectionReason: String,
    offer: { type: offerSchema, default: undefined },
    stageHistory: { type: [stageEventSchema], default: [] },
    hiredUser: ref('User'),
    hiredAt: Date,
  },
  { timestamps: true },
);
candidateSchema.index({ opening: 1, email: 1 }, { unique: true });
candidateSchema.index({ opening: 1, stage: 1 });

const interviewFeedbackSchema = new Schema(
  {
    rating: { type: Number, min: 0, max: 5 },
    strengths: String,
    concerns: String,
    recommendation: { type: String, enum: INTERVIEW_RECOMMENDATIONS },
    notes: String,
  },
  { _id: false },
);

const interviewSchema = new Schema(
  {
    candidate: { ...ref('Candidate', true), required: true, index: true },
    opening: { ...ref('JobOpening', true), required: true, index: true },
    round: { type: Number, default: 1, min: 1, max: 10 },
    scheduledAt: { type: Date, required: true },
    mode: { type: String, enum: INTERVIEW_MODES, default: 'onsite' },
    interviewer: ref('User'),
    locationOrLink: String,
    status: { type: String, enum: INTERVIEW_STATUSES, default: 'scheduled' },
    feedback: { type: interviewFeedbackSchema },
  },
  { timestamps: true },
);
interviewSchema.index({ candidate: 1, scheduledAt: 1 });

const performanceGoalSchema = new Schema(
  {
    employee: { ...ref('User', true), index: true },
    cycle: ref('ReviewCycle'),
    title: { type: String, required: true, trim: true },
    description: String,
    category: { type: String, enum: GOAL_CATEGORIES, default: 'okr' },
    priority: { type: String, enum: GOAL_PRIORITIES, default: 'medium' },
    weight: { type: Number, default: 20, min: 0, max: 100 },
    target: String,
    progress: { type: Number, default: 0, min: 0, max: 100 },
    status: { type: String, enum: GOAL_STATUSES, default: 'not_started' },
    dueDate: String,
    createdBy: ref('User'),
    completedAt: Date,
  },
  { timestamps: true },
);
performanceGoalSchema.index({ employee: 1, status: 1 });
performanceGoalSchema.index({ cycle: 1 });

const reviewCycleSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: CYCLE_TYPES, default: 'annual' },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    selfReviewDue: String,
    managerReviewDue: String,
    status: { type: String, enum: CYCLE_STATUSES, default: 'draft' },
    description: String,
    createdBy: ref('User'),
    launchedAt: Date,
    closedAt: Date,
  },
  { timestamps: true },
);
reviewCycleSchema.index({ status: 1, startDate: -1 });

const reviewSubmissionSchema = new Schema(
  {
    rating: { type: Number, min: 1, max: 5 },
    strengths: String,
    improvements: String,
    comments: String,
    submittedAt: Date,
    submittedBy: String,
  },
  { _id: false },
);

const performanceReviewSchema = new Schema(
  {
    employee: { ...ref('User', true), index: true },
    cycle: { ...ref('ReviewCycle', true), index: true },
    reviewer: ref('User'),
    selfReview: { type: reviewSubmissionSchema },
    managerReview: { type: reviewSubmissionSchema },
  },
  { timestamps: true },
);
performanceReviewSchema.index({ employee: 1, cycle: 1 }, { unique: true });
performanceReviewSchema.index({ cycle: 1, reviewer: 1 });

const trainingProgramSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    category: { type: String, enum: TRAINING_CATEGORIES, default: 'other' },
    description: String,
    trainer: String,
    mode: { type: String, enum: TRAINING_MODES, default: 'onsite' },
    locationOrLink: String,
    startDate: String,
    endDate: String,
    capacity: { type: Number, min: 1, max: 5000 },
    status: { type: String, enum: TRAINING_PROGRAM_STATUSES, default: 'draft' },
    createdBy: ref('User'),
  },
  { timestamps: true },
);
trainingProgramSchema.index({ status: 1, startDate: -1 });

const trainingEnrollmentSchema = new Schema(
  {
    program: { ...ref('TrainingProgram', true), index: true },
    employee: { ...ref('User', true), index: true },
    status: { type: String, enum: TRAINING_ENROLLMENT_STATUSES, default: 'nominated' },
    nominatedBy: ref('User'),
    notes: String,
    completedAt: Date,
    score: { type: Number, min: 0, max: 100 },
    feedback: String,
  },
  { timestamps: true },
);
trainingEnrollmentSchema.index({ program: 1, employee: 1 }, { unique: true });
trainingEnrollmentSchema.index({ employee: 1, status: 1 });

const assetSchema = new Schema(
  {
    tag: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: ASSET_CATEGORIES, default: 'other' },
    brand: String,
    model: String,
    serial: String,
    purchaseDate: String,
    purchaseCost: { type: Number, min: 0 },
    vendor: String,
    location: String,
    status: { type: String, enum: ASSET_STATUSES, default: 'available' },
    condition: { type: String, enum: ASSET_CONDITIONS, default: 'good' },
    notes: String,
    currentHolder: ref('User'),
    assignedAt: Date,
    createdBy: ref('User'),
  },
  { timestamps: true },
);
assetSchema.index({ status: 1, category: 1 });
assetSchema.index({ currentHolder: 1, status: 1 });

const assetAssignmentSchema = new Schema(
  {
    asset: { ...ref('Asset', true), index: true },
    employee: { ...ref('User', true), index: true },
    assignedAt: { type: Date, default: Date.now, required: true },
    returnedAt: Date,
    assignedBy: ref('User'),
    returnedBy: ref('User'),
    conditionOnAssign: { type: String, enum: ASSET_CONDITIONS, default: 'good' },
    conditionOnReturn: { type: String, enum: ASSET_CONDITIONS },
    notes: String,
  },
  { timestamps: true },
);
assetAssignmentSchema.index({ asset: 1, returnedAt: 1 });
assetAssignmentSchema.index({ employee: 1, returnedAt: 1 });

const shiftSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    start: { type: String, required: true },
    end: { type: String, required: true },
    graceMinutes: { type: Number, default: 15, min: 0, max: 240 },
    weeklyOff: { type: Number, default: 0, min: 0, max: 6 },
    description: String,
    active: { type: Boolean, default: true },
    createdBy: ref('User'),
  },
  { timestamps: true },
);
shiftSchema.index({ active: 1, name: 1 });

const shiftAssignmentSchema = new Schema(
  {
    employee: { ...ref('User', true), index: true },
    shift: { ...ref('Shift', true), index: true },
    effectiveFrom: { type: String, required: true },
    effectiveTo: String,
    assignedBy: ref('User'),
    notes: String,
  },
  { timestamps: true },
);
shiftAssignmentSchema.index({ employee: 1, effectiveFrom: 1 });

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
    expiryDate: String,
    uploadedBy: ref('User'),
  },
  { timestamps: true },
);
employeeDocumentSchema.index({ user: 1, kind: 1 });
employeeDocumentSchema.index({ expiryDate: 1 });

export const User: Model<IUser> = (models.User as Model<IUser>) || model<IUser>('User', userSchema);
export const Company: Model<ICompany> = (models.Company as Model<ICompany>) || model<ICompany>('Company', companySchema);
export const Department: Model<IDepartment> =
  (models.Department as Model<IDepartment>) || model<IDepartment>('Department', departmentSchema);
export const Designation: Model<IDesignation> =
  (models.Designation as Model<IDesignation>) || model<IDesignation>('Designation', designationSchema);
export const JobOpening: Model<IJobOpening> =
  (models.JobOpening as Model<IJobOpening>) || model<IJobOpening>('JobOpening', jobOpeningSchema);
export const Candidate: Model<ICandidate> =
  (models.Candidate as Model<ICandidate>) || model<ICandidate>('Candidate', candidateSchema);
export const Interview: Model<IInterview> =
  (models.Interview as Model<IInterview>) || model<IInterview>('Interview', interviewSchema);
export const PerformanceGoal: Model<IPerformanceGoal> =
  (models.PerformanceGoal as Model<IPerformanceGoal>) ||
  model<IPerformanceGoal>('PerformanceGoal', performanceGoalSchema);
export const ReviewCycle: Model<IReviewCycle> =
  (models.ReviewCycle as Model<IReviewCycle>) || model<IReviewCycle>('ReviewCycle', reviewCycleSchema);
export const PerformanceReview: Model<IPerformanceReview> =
  (models.PerformanceReview as Model<IPerformanceReview>) ||
  model<IPerformanceReview>('PerformanceReview', performanceReviewSchema);
export const TrainingProgram: Model<ITrainingProgram> =
  (models.TrainingProgram as Model<ITrainingProgram>) ||
  model<ITrainingProgram>('TrainingProgram', trainingProgramSchema);
export const TrainingEnrollment: Model<ITrainingEnrollment> =
  (models.TrainingEnrollment as Model<ITrainingEnrollment>) ||
  model<ITrainingEnrollment>('TrainingEnrollment', trainingEnrollmentSchema);
export const Asset: Model<IAsset> = (models.Asset as Model<IAsset>) || model<IAsset>('Asset', assetSchema);
export const AssetAssignment: Model<IAssetAssignment> =
  (models.AssetAssignment as Model<IAssetAssignment>) ||
  model<IAssetAssignment>('AssetAssignment', assetAssignmentSchema);
export const Shift: Model<IShift> = (models.Shift as Model<IShift>) || model<IShift>('Shift', shiftSchema);
export const ShiftAssignment: Model<IShiftAssignment> =
  (models.ShiftAssignment as Model<IShiftAssignment>) ||
  model<IShiftAssignment>('ShiftAssignment', shiftAssignmentSchema);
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
