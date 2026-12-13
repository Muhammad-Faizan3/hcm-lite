import { json, route } from '@/lib/api';
import { canManageOnboarding, requireUser } from '@/lib/auth';
import { User } from '@/lib/models';
import { onboardingProgress } from '@/lib/recruitment';

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  const manager = canManageOnboarding(actor.role);

  const users = await User.find(
    manager ? { active: true, onboarding: { $exists: true } } : { _id: actor._id },
  )
    .select('name email empId department designation joinDate employmentStatus onboarding manager')
    .populate('manager', 'name empId')
    .sort({ 'onboarding.startedAt': -1, name: 1 })
    .limit(500);

  const items = users.map((user) => {
    const tasks = user.onboarding?.tasks || [];
    return {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        empId: user.empId,
        department: user.department,
        designation: user.designation,
        joinDate: user.joinDate,
        employmentStatus: user.employmentStatus,
        manager: user.manager,
      },
      onboarding: user.onboarding || { tasks: [] },
      progress: onboardingProgress(tasks),
    };
  });

  const summary = {
    employees: items.length,
    completed: items.filter((item) => item.progress.total > 0 && item.progress.percent === 100).length,
    inProgress: items.filter((item) => item.progress.percent > 0 && item.progress.percent < 100).length,
    notStarted: items.filter((item) => item.progress.percent === 0).length,
    tasksDone: items.reduce((sum, item) => sum + item.progress.done, 0),
    tasksTotal: items.reduce((sum, item) => sum + item.progress.total, 0),
  };

  return json({ scope: manager ? 'team' : 'self', items, summary });
});
