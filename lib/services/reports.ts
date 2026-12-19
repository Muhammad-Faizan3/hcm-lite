import type { Types } from 'mongoose';
import {
  Attendance,
  Candidate,
  JobOpening,
  Leave,
  Payroll,
  PerformanceGoal,
  PerformanceReview,
  TrainingEnrollment,
  TrainingProgram,
  User,
  type IPerformanceReview,
} from '../models';
import {
  attendanceReport,
  headcountReport,
  leaveReport,
  payrollReport,
  performanceReport,
  recruitmentReport,
  reportAccess,
  trainingReport,
  type AttendancePoint,
  type HeadcountReport,
  type LeavePoint,
  type PayrollPoint,
  type PerformanceReport,
  type RecruitmentReport,
  type ReportAccess,
  type TrainingReport,
} from '../reports';

export interface ReportsResult {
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

type Owner = { user: Types.ObjectId };

/** Build the read-only analytics payload for a caller. No data crosses the role scope. */
export async function buildReports(
  userId: Types.ObjectId,
  role: Parameters<typeof reportAccess>[0],
  months: string[],
): Promise<ReportsResult> {
  const access = reportAccess(role);
  const owner: Owner = { user: userId };
  const from = `${months[0]}-01`;
  const to = `${months[months.length - 1]}-31`;

  const userRows = access.org
    ? await User.find({}).select('active department employmentStatus role').lean()
    : [];
  const [attendanceRows, leaveRows, payrollRows] = await Promise.all([
    Attendance.find({ ...(access.org ? {} : owner), date: { $gte: from, $lte: to } })
      .select('date status hours')
      .lean(),
    Leave.find({ ...(access.org ? {} : owner), from: { $lte: to }, to: { $gte: from } })
      .select('from days type status')
      .lean(),
    Payroll.find({ ...(access.payroll ? {} : owner), month: { $in: months } })
      .select('month gross net deductions')
      .lean(),
  ]);

  const recruitment = access.recruitment
    ? await (async () => {
        const [openings, candidates] = await Promise.all([
          JobOpening.find({}).select('status').lean(),
          Candidate.find({}).select('stage').lean(),
        ]);
        return recruitmentReport(
          openings.map((opening) => ({ status: String(opening.status) })),
          candidates.map((candidate) => ({ stage: String(candidate.stage) })),
        );
      })()
    : null;

  const [goalRows, reviewRows] = await Promise.all([
    PerformanceGoal.find(access.performanceAll ? {} : { employee: userId })
      .select('progress status')
      .lean(),
    PerformanceReview.find(access.performanceAll ? {} : { employee: userId })
      .select('selfReview managerReview')
      .lean(),
  ]);
  const performance = performanceReport(
    goalRows.map((goal) => ({
      progress: Number(goal.progress || 0),
      status: String(goal.status),
    })),
    reviewRows.map((review: Pick<IPerformanceReview, 'selfReview' | 'managerReview'>) => ({
      selfSubmitted: Boolean(review.selfReview?.submittedAt),
      managerSubmitted: Boolean(review.managerReview?.submittedAt),
      rating: review.managerReview?.rating ?? review.selfReview?.rating,
    })),
  );

  const [programRows, enrollmentRows] = await Promise.all([
    TrainingProgram.find(access.trainingAll ? {} : { status: { $in: ['published', 'completed'] } })
      .select('status category')
      .lean(),
    TrainingEnrollment.find(access.trainingAll ? {} : { employee: userId })
      .select('status score')
      .lean(),
  ]);
  const training = trainingReport(
    programRows.map((program) => ({ status: String(program.status), category: String(program.category) })),
    enrollmentRows.map((enrollment) => ({
      status: String(enrollment.status),
      score: enrollment.score,
    })),
  );

  return {
    generatedAt: new Date().toISOString(),
    months,
    scope: access.org ? 'organization' : 'mine',
    access,
    sections: {
      headcount: access.org
        ? headcountReport(
            userRows.map((user) => ({
              active: user.active,
              department: user.department,
              employmentStatus: user.employmentStatus,
              role: String(user.role),
            })),
          )
        : null,
      attendance: attendanceReport(
        attendanceRows.map((row) => ({
          date: String(row.date),
          status: String(row.status),
          hours: Number(row.hours || 0),
        })),
        months,
      ),
      leave: leaveReport(
        leaveRows.map((row) => ({
          from: String(row.from),
          days: Number(row.days || 0),
          type: String(row.type),
          status: String(row.status),
        })),
        months,
      ),
      payroll: payrollReport(
        payrollRows.map((row) => ({
          month: String(row.month),
          gross: Number(row.gross || 0),
          net: Number(row.net || 0),
          deductions: Number(row.deductions || 0),
        })),
        months,
      ),
      recruitment,
      performance,
      training,
    },
  };
}
