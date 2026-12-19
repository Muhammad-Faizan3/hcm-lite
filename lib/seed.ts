import bcrypt from 'bcryptjs';
import {
  Announcement,
  Asset,
  AssetAssignment,
  Attendance,
  AuditLog,
  Candidate,
  Company,
  EmployeeDocument,
  Interview,
  JobOpening,
  Leave,
  Notification,
  Payroll,
  PerformanceGoal,
  PerformanceReview,
  ReviewCycle,
  Shift,
  ShiftAssignment,
  TrainingEnrollment,
  TrainingProgram,
  User,
  type EmploymentProfile,
  type IUser,
} from './models';
import { defaultOnboardingTasks } from './recruitment';
import { computeNet, weekdaysBetween, ymd } from './utils';

interface SeedOptions {
  reset?: boolean;
}

export async function seed({ reset = false }: SeedOptions = {}): Promise<boolean> {
  if (reset) {
    await User.deleteMany({});
    await Company.deleteMany({});
    await Attendance.deleteMany({});
    await Leave.deleteMany({});
    await Payroll.deleteMany({});
    await Announcement.deleteMany({});
    await Notification.deleteMany({});
    await AuditLog.deleteMany({});
    await EmployeeDocument.deleteMany({});
    await JobOpening.deleteMany({});
    await Candidate.deleteMany({});
    await Interview.deleteMany({});
    await PerformanceReview.deleteMany({});
    await PerformanceGoal.deleteMany({});
    await ReviewCycle.deleteMany({});
    await TrainingEnrollment.deleteMany({});
    await TrainingProgram.deleteMany({});
    await AssetAssignment.deleteMany({});
    await Asset.deleteMany({});
    await ShiftAssignment.deleteMany({});
    await Shift.deleteMany({});
  }
  if (await User.countDocuments()) return false;

  await Company.create({
    name: 'Acme Technologies',
    address: '12 Main Boulevard, Karachi',
    email: 'hr@acme.test',
    phone: '+92 21 1234567',
  });

  const h = (p: string) => bcrypt.hashSync(p, 10);
  const mk = (
    empId: string,
    name: string,
    email: string,
    pw: string,
    role: IUser['role'],
    department: string,
    designation: string,
    basic: number,
    allowances: number,
    deductions: number,
  ): Partial<IUser> => ({
    empId,
    name,
    email,
    password: h(pw),
    role,
    department,
    designation,
    joinDate: new Date('2023-03-01'),
    salary: { basic, allowances, deductions },
  });

  const users = await User.insertMany([
    mk('EMP1001', 'Ayesha Khan', 'admin@hcm.com', 'Admin@123', 'admin', 'Management', 'Administrator', 300000, 50000, 20000),
    mk('EMP1002', 'Bilal Ahmed', 'hr@hcm.com', 'Hr@12345', 'hr', 'HR', 'HR Manager', 180000, 30000, 12000),
    mk('EMP1003', 'Sara Malik', 'sara@hcm.com', 'Emp@12345', 'employee', 'Engineering', 'Software Engineer', 150000, 20000, 9000),
    mk('EMP1004', 'Hamza Raza', 'hamza@hcm.com', 'Emp@12345', 'employee', 'Engineering', 'QA Engineer', 110000, 15000, 7000),
    mk('EMP1005', 'Fatima Noor', 'fatima@hcm.com', 'Emp@12345', 'employee', 'Finance', 'Accountant', 120000, 15000, 8000),
    mk('EMP1006', 'Usman Tariq', 'usman@hcm.com', 'Emp@12345', 'employee', 'Sales', 'Sales Executive', 90000, 12000, 5000),
  ]);
  const [admin, hr, sara, hamza, fatima, usman] = users;

  const demoForm = (overrides: Partial<EmploymentProfile>): EmploymentProfile => ({
    fatherName: '',
    dateOfBirth: '',
    cnic: '',
    gender: '',
    maritalStatus: '',
    currentAddress: '',
    permanentAddress: '',
    education: [
      { level: 'matric', institute: '', passingYear: '', qualification: '' },
      { level: 'intermediate', institute: '', passingYear: '', qualification: '' },
      { level: 'graduation', institute: '', passingYear: '', qualification: '' },
    ],
    workHistory: [],
    totalExperience: '',
    employmentType: 'permanent',
    emergency: { name: '', relationship: '', phone: '', address: '' },
    bank: { bankName: '', accountTitle: '', accountNumber: '', branch: '' },
    declaration: { employeeSignature: '', signedDate: '', companySignature: '' },
    ...overrides,
  });

  await User.updateOne(
    { _id: admin._id },
    {
      employment: demoForm({
        fatherName: 'Imran Khan',
        dateOfBirth: '1987-06-14',
        cnic: '42101-1122334-6',
        gender: 'female',
        maritalStatus: 'married',
        currentAddress: 'Flat 4B, Clifton Block 2, Karachi',
        permanentAddress: 'House 18, Street 7, Gulshan-e-Iqbal, Karachi',
        education: [
          { level: 'matric', institute: 'Karachi Public School', passingYear: '2003', qualification: 'Science' },
          { level: 'intermediate', institute: 'Government College Karachi', passingYear: '2005', qualification: 'Pre-Engineering' },
          { level: 'graduation', institute: 'University of Karachi', passingYear: '2009', qualification: 'BBA (Human Resources)' },
        ],
        workHistory: [
          {
            company: 'Systems Limited',
            designation: 'HR Executive',
            joiningDate: '2012-03-01',
            leavingDate: '2018-08-31',
            salary: 95000,
            reason: 'Career growth',
          },
        ],
        totalExperience: '14 years',
        emergency: {
          name: 'Imran Khan',
          relationship: 'Father',
          phone: '+92 300 1234567',
          address: 'House 18, Street 7, Gulshan-e-Iqbal, Karachi',
        },
        bank: {
          bankName: 'Meezan Bank',
          accountTitle: 'Ayesha Khan',
          accountNumber: '0102 0102 3456 7890',
          branch: 'Clifton Branch',
        },
      }),
    },
  );

  await User.updateOne(
    { _id: sara._id },
    {
      employment: demoForm({
        fatherName: 'Tariq Malik',
        dateOfBirth: '1996-02-09',
        cnic: '42101-7654321-8',
        gender: 'female',
        maritalStatus: 'single',
        currentAddress: 'Apartment 12, Gulistan-e-Johar, Karachi',
        permanentAddress: 'House 22, Sector B, North Nazimabad, Karachi',
        education: [
          { level: 'matric', institute: 'Beaconhouse School System', passingYear: '2012', qualification: 'Science' },
          { level: 'intermediate', institute: 'Adamjee Government Science College', passingYear: '2014', qualification: 'Pre-Engineering' },
          { level: 'graduation', institute: 'NED University', passingYear: '2018', qualification: 'BS Software Engineering' },
        ],
        workHistory: [
          {
            company: 'Techlogix',
            designation: 'Junior Software Engineer',
            joiningDate: '2018-09-03',
            leavingDate: '2022-12-30',
            salary: 85000,
            reason: 'Better opportunity',
          },
        ],
        totalExperience: '8 years',
        emergency: {
          name: 'Tariq Malik',
          relationship: 'Father',
          phone: '+92 321 7654321',
          address: 'House 22, Sector B, North Nazimabad, Karachi',
        },
        bank: {
          bankName: 'HBL',
          accountTitle: 'Sara Malik',
          accountNumber: '1234 5678 9012 3456',
          branch: 'Johar Branch',
        },
      }),
    },
  );

  // attendance for the last 30 days, weekdays only
  const rows: Array<Record<string, unknown>> = [];
  for (let i = 1; i <= 30; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    users.forEach((u, idx) => {
      if ((i + idx) % 9 === 0) return; // occasional absence
      const late = (i * 3 + idx) % 7 === 0;
      const inT = new Date(d);
      inT.setHours(late ? 9 : 8, late ? 40 : 50, 0, 0);
      const outT = new Date(d);
      outT.setHours(17, 5 + ((i + idx) % 40), 0, 0);
      rows.push({
        user: u._id,
        date: ymd(d),
        checkIn: inT,
        checkOut: outT,
        hours: Math.round(((outT.getTime() - inT.getTime()) / 36e5) * 100) / 100,
        status: late ? 'late' : 'present',
      });
    });
  }
  await Attendance.insertMany(rows);

  const day = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return ymd(d);
  };
  const lv = (user: { _id: unknown }, type: string, a: string, b: string, status: string, reason: string) => ({
    user: user._id,
    type,
    from: a,
    to: b,
    days: Math.max(1, weekdaysBetween(a, b)),
    status,
    reason,
    reviewedBy: status === 'pending' ? undefined : hr._id,
  });
  await Leave.insertMany([
    lv(sara, 'annual', day(10), day(12), 'pending', 'Family trip'),
    lv(hamza, 'sick', day(-12), day(-12), 'approved', 'Fever'),
    lv(usman, 'casual', day(3), day(3), 'pending', 'Bank work'),
    lv(fatima, 'unpaid', day(-40), day(-38), 'approved', 'Personal'),
  ]);
  await User.updateOne({ _id: hamza._id }, { $inc: { 'leaveBalance.sick': -1 } });

  // last month payroll
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const month = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
  await Payroll.insertMany(
    users.map((u) => {
      const salary = u.salary || { basic: 0, allowances: 0, deductions: 0 };
      const { gross, unpaidDeduction, net } = computeNet(salary, 0, 22);
      return {
        user: u._id,
        month,
        basic: salary.basic,
        allowances: salary.allowances,
        deductions: salary.deductions,
        unpaidDays: 0,
        unpaidDeduction,
        presentDays: 20,
        gross,
        net,
        generatedBy: hr._id,
      };
    }),
  );

  await Announcement.insertMany([
    {
      title: 'Welcome to HCM Lite',
      body: 'Check in daily from the Attendance page and apply for leave from the Leaves page. Ask the AI assistant if you have questions about policy.',
      author: admin._id,
    },
    {
      title: 'Office closed on public holidays',
      body: 'The office will be closed on gazetted public holidays. Plan your leave accordingly.',
      author: hr._id,
    },
  ]);

  await Notification.insertMany(
    [sara, hamza, fatima, usman].map((u) => ({
      user: u._id,
      message: `Your payslip for ${month} is ready.`,
      link: '/payroll',
    })),
  );

  // recruitment demo: one open opening with candidates at different stages
  const opening = await JobOpening.create({
    title: 'Senior Software Engineer',
    department: 'Engineering',
    designation: 'Senior Software Engineer',
    employmentType: 'permanent',
    location: 'Karachi (hybrid)',
    openings: 2,
    description:
      'Build and maintain our HR platform across the Next.js frontend and Node.js APIs. You will own features end to end and mentor junior engineers.',
    requirements:
      '5+ years of JavaScript/TypeScript experience, strong React and Node.js skills, and experience with MongoDB. HR or payroll domain experience is a plus.',
    salaryMin: 180000,
    salaryMax: 260000,
    status: 'open',
    hiringManager: hr._id,
    createdBy: admin._id,
    publishedAt: new Date(),
  });

  const stageEvent = (stage: string, note: string) => ({
    stage,
    note,
    actorName: hr.name,
    createdAt: new Date(),
  });

  const candidates = await Candidate.insertMany([
    {
      opening: opening._id,
      name: 'Ali Raza',
      email: 'ali.raza@example.com',
      phone: '+92 300 1111111',
      source: 'LinkedIn',
      currentCompany: 'NetSol Technologies',
      currentDesignation: 'Software Engineer',
      experienceYears: 4,
      expectedSalary: 200000,
      noticePeriod: '1 month',
      stage: 'applied',
      stageHistory: [stageEvent('applied', 'Application received')],
    },
    {
      opening: opening._id,
      name: 'Nida Shah',
      email: 'nida.shah@example.com',
      phone: '+92 301 2222222',
      source: 'Employee referral',
      currentCompany: 'Systems Limited',
      currentDesignation: 'Senior Analyst',
      experienceYears: 6,
      expectedSalary: 240000,
      noticePeriod: '2 months',
      stage: 'screening',
      stageHistory: [
        stageEvent('applied', 'Application received'),
        stageEvent('screening', 'Profile matches the opening'),
      ],
    },
    {
      opening: opening._id,
      name: 'Omar Farooq',
      email: 'omar.farooq@example.com',
      phone: '+92 302 3333333',
      source: 'Company website',
      currentCompany: '10Pearls',
      currentDesignation: 'Senior Software Engineer',
      experienceYears: 7,
      expectedSalary: 250000,
      noticePeriod: '1 month',
      stage: 'interview',
      rating: 4,
      stageHistory: [
        stageEvent('applied', 'Application received'),
        stageEvent('screening', 'Profile matches the opening'),
        stageEvent('interview', 'Technical round scheduled'),
      ],
    },
    {
      opening: opening._id,
      name: 'Zara Iqbal',
      email: 'zara.iqbal@example.com',
      phone: '+92 303 4444444',
      source: 'Recruiter outreach',
      currentCompany: 'Arbisoft',
      currentDesignation: 'Senior Software Engineer',
      experienceYears: 8,
      expectedSalary: 260000,
      noticePeriod: '1 month',
      stage: 'offer',
      rating: 5,
      offer: {
        designation: 'Senior Software Engineer',
        basic: 230000,
        allowances: 35000,
        deductions: 18000,
        joinDate: day(30),
        status: 'sent',
        notes: 'Offer sent by email; awaiting acceptance.',
      },
      stageHistory: [
        stageEvent('applied', 'Application received'),
        stageEvent('screening', 'Profile matches the opening'),
        stageEvent('interview', 'Technical round completed'),
        stageEvent('offer', 'Offer sent to candidate'),
      ],
    },
    {
      opening: opening._id,
      name: 'Bilal Hussain',
      email: 'bilal.hussain@example.com',
      phone: '+92 304 5555555',
      source: 'LinkedIn',
      currentCompany: 'Freelance',
      currentDesignation: 'Web Developer',
      experienceYears: 2,
      expectedSalary: 150000,
      stage: 'rejected',
      rejectionReason: 'Not enough experience for a senior role',
      stageHistory: [
        stageEvent('applied', 'Application received'),
        stageEvent('rejected', 'Not enough experience for a senior role'),
      ],
    },
  ]);

  const byEmail = (email: string) => candidates.find((candidate) => candidate.email === email)!;
  const soon = new Date();
  soon.setDate(soon.getDate() + 3);
  soon.setHours(11, 0, 0, 0);
  const earlier = new Date();
  earlier.setDate(earlier.getDate() - 4);
  earlier.setHours(15, 0, 0, 0);

  await Interview.insertMany([
    {
      candidate: byEmail('omar.farooq@example.com')._id,
      opening: opening._id,
      round: 1,
      scheduledAt: soon,
      mode: 'video',
      interviewer: hr._id,
      locationOrLink: 'https://meet.example.com/omar-round-1',
      status: 'scheduled',
    },
    {
      candidate: byEmail('zara.iqbal@example.com')._id,
      opening: opening._id,
      round: 1,
      scheduledAt: earlier,
      mode: 'onsite',
      interviewer: admin._id,
      locationOrLink: 'Conference room B',
      status: 'completed',
      feedback: {
        rating: 5,
        strengths: 'Strong TypeScript, system design and mentoring experience.',
        concerns: 'Wants a hybrid schedule, which we can support.',
        recommendation: 'proceed',
        notes: 'Recommended to proceed with the offer.',
      },
    },
  ]);

  // an in-progress onboarding checklist so the employee view has demo data
  const onboardingTasks = defaultOnboardingTasks();
  onboardingTasks.slice(0, 3).forEach((task) => {
    task.done = true;
    task.doneAt = new Date();
    task.doneBy = hr.name;
  });
  await User.updateOne(
    { _id: sara._id },
    {
      onboarding: {
        startedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        tasks: onboardingTasks,
      },
    },
  );

  // performance demo: reporting lines, an active cycle with goals/reviews and a closed cycle for history
  await User.updateMany(
    { _id: { $in: [sara._id, hamza._id, fatima._id, usman._id] } },
    { manager: hr._id },
  );

  const thisYear = new Date().getFullYear();
  const lastYear = thisYear - 1;
  const cycle = await ReviewCycle.create({
    name: `${thisYear} Annual Performance Review`,
    type: 'annual',
    startDate: `${thisYear}-01-01`,
    endDate: `${thisYear}-12-31`,
    selfReviewDue: `${thisYear}-11-30`,
    managerReviewDue: `${thisYear}-12-15`,
    status: 'active',
    description:
      'Annual goal setting, self assessment and manager review. Ratings are on a 1–5 scale.',
    createdBy: hr._id,
    launchedAt: new Date(),
  });
  const pastCycle = await ReviewCycle.create({
    name: `${lastYear} Annual Performance Review`,
    type: 'annual',
    startDate: `${lastYear}-01-01`,
    endDate: `${lastYear}-12-31`,
    selfReviewDue: `${lastYear}-11-30`,
    managerReviewDue: `${lastYear}-12-15`,
    status: 'closed',
    description: 'Previous year appraisal history.',
    createdBy: hr._id,
    launchedAt: new Date(`${lastYear}-01-05T09:00:00Z`),
    closedAt: new Date(`${lastYear}-12-28T09:00:00Z`),
  });

  await PerformanceGoal.insertMany([
    {
      employee: sara._id,
      cycle: cycle._id,
      title: 'Ship performance management module',
      description: 'Deliver goals, review cycles and self/manager reviews to production.',
      category: 'project',
      priority: 'high',
      weight: 35,
      target: 'Production release approved by HR',
      progress: 70,
      status: 'in_progress',
      dueDate: day(20),
      createdBy: hr._id,
    },
    {
      employee: sara._id,
      cycle: cycle._id,
      title: 'Improve API response times',
      description: 'Bring p95 latency on core endpoints below 300 ms.',
      category: 'kpi',
      priority: 'high',
      weight: 25,
      target: 'p95 under 300 ms',
      progress: 35,
      status: 'in_progress',
      dueDate: day(-10),
      createdBy: hr._id,
    },
    {
      employee: sara._id,
      cycle: cycle._id,
      title: 'Complete advanced TypeScript certification',
      category: 'development',
      priority: 'medium',
      weight: 15,
      target: 'Certificate uploaded to HR',
      progress: 100,
      status: 'completed',
      dueDate: day(-20),
      completedAt: new Date(),
      createdBy: sara._id,
    },
    {
      employee: sara._id,
      title: 'Legacy reporting revamp',
      category: 'project',
      priority: 'low',
      weight: 5,
      progress: 10,
      status: 'cancelled',
      createdBy: hr._id,
    },
    {
      employee: hamza._id,
      cycle: cycle._id,
      title: 'Automate the regression suite',
      description: 'Cover critical payroll and attendance flows with end-to-end tests.',
      category: 'project',
      priority: 'high',
      weight: 30,
      target: '80% critical-path coverage',
      progress: 55,
      status: 'in_progress',
      dueDate: day(5),
      createdBy: hr._id,
    },
    {
      employee: fatima._id,
      cycle: cycle._id,
      title: 'Close monthly books within three days',
      category: 'kpi',
      priority: 'medium',
      weight: 20,
      target: 'Three consecutive on-time closes',
      progress: 90,
      status: 'in_progress',
      dueDate: day(10),
      createdBy: hr._id,
    },
    {
      employee: usman._id,
      cycle: cycle._id,
      title: 'Grow enterprise pipeline by 15%',
      category: 'okr',
      priority: 'high',
      weight: 30,
      target: '15% qualified pipeline growth',
      progress: 20,
      status: 'in_progress',
      dueDate: day(30),
      createdBy: hr._id,
    },
  ]);

  await PerformanceReview.insertMany([
    { employee: sara._id, cycle: cycle._id, reviewer: hr._id },
    {
      employee: hamza._id,
      cycle: cycle._id,
      reviewer: hr._id,
      selfReview: {
        rating: 4,
        strengths: 'Took ownership of the automated regression suite and unblocked the release.',
        improvements: 'Share test coverage updates more regularly with the team.',
        submittedAt: new Date(),
        submittedBy: hamza.name,
      },
    },
    {
      employee: fatima._id,
      cycle: cycle._id,
      reviewer: hr._id,
      selfReview: {
        rating: 4,
        strengths: 'Improved month-end close time and documented the checklist.',
        improvements: 'Automate the remaining reconciliation steps.',
        submittedAt: new Date(),
        submittedBy: fatima.name,
      },
      managerReview: {
        rating: 4,
        strengths: 'Reliable delivery and clear communication with auditors.',
        improvements: 'Mentor a junior analyst on reconciliation.',
        comments: 'Strong year; ready for more ownership next cycle.',
        submittedAt: new Date(),
        submittedBy: hr.name,
      },
    },
    { employee: usman._id, cycle: cycle._id, reviewer: hr._id },
    {
      employee: sara._id,
      cycle: pastCycle._id,
      reviewer: hr._id,
      selfReview: {
        rating: 4,
        strengths: 'Delivered the employee self-service and payslip PDF features.',
        improvements: 'Increase test coverage before releases.',
        submittedAt: new Date(`${lastYear}-12-02T10:00:00Z`),
        submittedBy: sara.name,
      },
      managerReview: {
        rating: 4,
        strengths: 'Consistent delivery and good collaboration with HR.',
        improvements: 'Delegate more during large releases.',
        comments: 'Exceeded expectations on delivery quality.',
        submittedAt: new Date(`${lastYear}-12-20T10:00:00Z`),
        submittedBy: hr.name,
      },
    },
    {
      employee: hamza._id,
      cycle: pastCycle._id,
      reviewer: hr._id,
      selfReview: {
        rating: 3,
        strengths: 'Improved manual QA turnaround.',
        improvements: 'Move testing earlier in the release cycle.',
        submittedAt: new Date(`${lastYear}-12-03T10:00:00Z`),
        submittedBy: hamza.name,
      },
      managerReview: {
        rating: 4,
        strengths: 'Growth in ownership of release testing.',
        improvements: 'Add automated coverage for payroll.',
        submittedAt: new Date(`${lastYear}-12-21T10:00:00Z`),
        submittedBy: hr.name,
      },
    },
  ]);

  const secureCoding = await TrainingProgram.create({
    title: 'Secure Coding Fundamentals',
    category: 'technical',
    description: 'OWASP basics, secure API patterns and code review checklist.',
    trainer: 'Bilal Ahmed',
    mode: 'online',
    locationOrLink: 'https://meet.example.com/secure-coding',
    startDate: day(7),
    endDate: day(7),
    capacity: 20,
    status: 'published',
    createdBy: hr._id,
  });
  const onboardingWorkshop = await TrainingProgram.create({
    title: 'New Hire Orientation',
    category: 'onboarding',
    description: 'Company policies, tools and HR onboarding walkthrough.',
    trainer: 'Ayesha Khan',
    mode: 'onsite',
    locationOrLink: 'Conference Room A',
    startDate: day(-14),
    endDate: day(-14),
    capacity: 30,
    status: 'completed',
    createdBy: hr._id,
  });
  const leadershipDraft = await TrainingProgram.create({
    title: 'Leadership Essentials',
    category: 'leadership',
    description: 'Coaching, feedback and delegation for new managers.',
    trainer: 'External Coach',
    mode: 'hybrid',
    startDate: day(30),
    endDate: day(31),
    capacity: 12,
    status: 'draft',
    createdBy: admin._id,
  });

  await TrainingEnrollment.insertMany([
    { program: secureCoding._id, employee: sara._id, status: 'enrolled', nominatedBy: hr._id },
    { program: secureCoding._id, employee: hamza._id, status: 'nominated', nominatedBy: hr._id },
    { program: onboardingWorkshop._id, employee: sara._id, status: 'completed', nominatedBy: hr._id, completedAt: new Date(), score: 92, feedback: 'Good onboarding session.' },
    { program: onboardingWorkshop._id, employee: fatima._id, status: 'completed', nominatedBy: hr._id, completedAt: new Date(), score: 88 },
    { program: leadershipDraft._id, employee: hr._id, status: 'nominated', nominatedBy: admin._id },
  ]);

  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);
  const laptopSara = await Asset.create({
    tag: 'LAP-001',
    name: 'MacBook Pro 14"',
    category: 'laptop',
    brand: 'Apple',
    model: 'M2 Pro',
    serial: 'C02SARAM2P',
    purchaseDate: day(-420),
    purchaseCost: 385000,
    vendor: 'Tech Hub',
    location: 'Engineering',
    status: 'assigned',
    condition: 'good',
    currentHolder: sara._id,
    assignedAt: daysAgo(45),
    createdBy: hr._id,
  });
  await Asset.create({
    tag: 'LAP-002',
    name: 'Dell Latitude 5440',
    category: 'laptop',
    brand: 'Dell',
    model: 'Latitude 5440',
    serial: 'DL5440HAMZ',
    purchaseDate: day(-300),
    purchaseCost: 265000,
    vendor: 'Tech Hub',
    location: 'IT Store',
    status: 'available',
    condition: 'excellent',
    createdBy: hr._id,
  });
  const mobileHamza = await Asset.create({
    tag: 'MOB-003',
    name: 'iPhone 14',
    category: 'mobile',
    brand: 'Apple',
    model: 'iPhone 14',
    serial: 'IP14QA123',
    purchaseDate: day(-200),
    purchaseCost: 210000,
    location: 'QA',
    status: 'assigned',
    condition: 'fair',
    currentHolder: hamza._id,
    assignedAt: daysAgo(30),
    createdBy: hr._id,
  });
  await Asset.create({
    tag: 'FUR-004',
    name: 'Ergonomic Office Chair',
    category: 'furniture',
    brand: 'Steelcase',
    location: 'Finance',
    status: 'maintenance',
    condition: 'poor',
    notes: 'Armrest needs replacement.',
    createdBy: hr._id,
  });
  const oldLaptop = await Asset.create({
    tag: 'LAP-005',
    name: 'ThinkPad T480',
    category: 'laptop',
    brand: 'Lenovo',
    serial: 'TP480OLD1',
    purchaseDate: day(-800),
    status: 'available',
    condition: 'good',
    location: 'IT Store',
    createdBy: hr._id,
  });
  await Asset.create({
    tag: 'LAP-006',
    name: 'HP EliteBook 840',
    category: 'laptop',
    brand: 'HP',
    serial: 'HP840RET1',
    status: 'retired',
    condition: 'broken',
    location: 'Store room',
    createdBy: hr._id,
  });

  await AssetAssignment.insertMany([
    {
      asset: laptopSara._id,
      employee: sara._id,
      assignedAt: daysAgo(45),
      assignedBy: hr._id,
      conditionOnAssign: 'good',
      notes: 'Daily workstation.',
    },
    {
      asset: mobileHamza._id,
      employee: hamza._id,
      assignedAt: daysAgo(30),
      assignedBy: hr._id,
      conditionOnAssign: 'fair',
    },
    {
      asset: oldLaptop._id,
      employee: fatima._id,
      assignedAt: daysAgo(400),
      returnedAt: daysAgo(120),
      assignedBy: hr._id,
      returnedBy: hr._id,
      conditionOnAssign: 'good',
      conditionOnReturn: 'good',
      notes: 'Upgraded to a desktop.',
    },
  ]);

  const demoPdf = Buffer.from('%PDF-1.4\n% HCM Lite demo document\n');
  await EmployeeDocument.insertMany([
    {
      user: sara._id,
      kind: 'cnic',
      name: 'Sara-CNIC.pdf',
      mimeType: 'application/pdf',
      size: demoPdf.length,
      data: demoPdf,
      expiryDate: day(10),
      uploadedBy: hr._id,
    },
    {
      user: hamza._id,
      kind: 'cnic',
      name: 'Hamza-CNIC.pdf',
      mimeType: 'application/pdf',
      size: demoPdf.length,
      data: demoPdf,
      expiryDate: day(-5),
      uploadedBy: hr._id,
    },
    {
      user: fatima._id,
      kind: 'experience',
      name: 'Fatima-Experience.pdf',
      mimeType: 'application/pdf',
      size: demoPdf.length,
      data: demoPdf,
      expiryDate: day(200),
      uploadedBy: hr._id,
    },
  ]);

  const generalShift = await Shift.create({
    name: 'General', code: 'GEN', start: '09:00', end: '17:00', graceMinutes: 15,
    weeklyOff: 0, description: 'Standard office hours.', active: true, createdBy: hr._id,
  });
  const morningShift = await Shift.create({
    name: 'Morning', code: 'MOR', start: '07:00', end: '15:00', graceMinutes: 10,
    weeklyOff: 0, active: true, createdBy: hr._id,
  });
  const eveningShift = await Shift.create({
    name: 'Evening', code: 'EVE', start: '14:00', end: '22:00', graceMinutes: 10,
    weeklyOff: 1, active: true, createdBy: hr._id,
  });

  await ShiftAssignment.insertMany([
    { employee: sara._id, shift: generalShift._id, effectiveFrom: day(-30), assignedBy: hr._id },
    { employee: hamza._id, shift: morningShift._id, effectiveFrom: day(-20), assignedBy: hr._id },
    { employee: fatima._id, shift: generalShift._id, effectiveFrom: day(-10), assignedBy: hr._id },
    { employee: usman._id, shift: eveningShift._id, effectiveFrom: day(-5), assignedBy: hr._id },
  ]);

  await Notification.create({
    user: sara._id,
    message: `Your ${cycle.name} self review is pending.`,
    link: '/performance/reviews',
  });

  return true;
}
