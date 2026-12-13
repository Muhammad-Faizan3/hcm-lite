import { NextResponse } from 'next/server';
import PDFDocument from 'pdfkit';
import { route, type RouteContext } from '@/lib/api';
import { canManagePayroll, requireUser } from '@/lib/auth';
import { getCompany, httpError } from '@/lib/helpers';
import { Payroll, type UserLite } from '@/lib/models';

export const runtime = 'nodejs';

export const GET = route<{ id: string }>(async (req, ctx: RouteContext<{ id: string }>) => {
  const actor = await requireUser(req);
  const { id } = await ctx.params;

  const payroll = await Payroll.findById(id).populate<{ user: UserLite }>('user');
  if (!payroll || !payroll.user) throw httpError(404, 'Payslip not found');

  const isOwner = String(payroll.user._id) === String(actor._id);
  if (!isOwner && !canManagePayroll(actor.role)) throw httpError(403, 'You can only download your own payslips');

  const company = await getCompany();
  const money = (n: number) =>
    Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  doc.font('Helvetica-Bold').fontSize(20).text(company.name);
  doc.font('Helvetica').fontSize(10).fillColor('#555').text(company.address || '');
  doc.moveDown().fillColor('#000').font('Helvetica-Bold').fontSize(14).text(`Payslip for ${payroll.month}`);
  doc.moveDown(0.5).font('Helvetica').fontSize(11);

  const details: Array<[string, string | number]> = [
    ['Employee', payroll.user.name],
    ['Employee ID', payroll.user.empId || '-'],
    ['Department', payroll.user.department || '-'],
    ['Designation', payroll.user.designation || '-'],
    ['Days present', payroll.presentDays],
    ['Unpaid leave days', payroll.unpaidDays],
  ];
  details.forEach(([key, value]) => doc.text(`${key}: ${value}`));

  doc.moveDown();
  const row = (label: string, value: number, bold = false) => {
    const y = doc.y;
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').text(label, 50, y, { width: 300 });
    doc.text(money(value), 350, y, { width: 190, align: 'right' });
    doc.moveDown(0.4);
  };

  row('Basic salary', payroll.basic);
  row('Allowances', payroll.allowances);
  row('Gross pay', payroll.gross, true);
  row('Fixed deductions', -payroll.deductions);
  row('Unpaid leave deduction', -payroll.unpaidDeduction);
  doc.moveTo(50, doc.y + 2).lineTo(540, doc.y + 2).stroke();
  doc.moveDown(0.6);
  row('Net pay', payroll.net, true);
  doc.moveDown(2).font('Helvetica').fontSize(9).fillColor('#777').text('This is a system-generated payslip.');
  doc.end();

  const pdf = await finished;
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="payslip-${payroll.user.empId || 'employee'}-${payroll.month}.pdf"`,
    },
  });
});
