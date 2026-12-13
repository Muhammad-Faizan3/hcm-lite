import bcrypt from 'bcryptjs';
import {
  Announcement,
  Attendance,
  AuditLog,
  Company,
  EmployeeDocument,
  Leave,
  Notification,
  Payroll,
  User,
  type EmploymentProfile,
  type IUser,
} from './models';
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

  return true;
}
