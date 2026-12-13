import { json, readJson, route, type RouteContext } from '@/lib/api';
import { canManageOnboarding, requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import { User } from '@/lib/models';
import { defaultOnboardingTasks, onboardingProgress } from '@/lib/recruitment';

interface ToggleBody {
  key?: string;
  done?: boolean;
}

export const PUT = route<{ id: string }>(async (req, ctx: RouteContext<{ id: string }>) => {
  const actor = await requireUser(req);
  const { id } = await ctx.params;
  const own = String(actor._id) === id;
  if (!own && !canManageOnboarding(actor.role)) {
    throw httpError(403, 'You can only update your own onboarding checklist');
  }

  const user = await User.findById(id);
  if (!user) throw httpError(404, 'Employee not found');

  const body = await readJson<ToggleBody>(req);
  const key = String(body.key || '').trim();
  if (!key) throw httpError(400, 'Choose an onboarding task');

  if (!user.onboarding || !user.onboarding.tasks.length) {
    if (!canManageOnboarding(actor.role)) throw httpError(403, 'Onboarding has not been started for this employee');
    user.onboarding = { startedAt: new Date(), tasks: defaultOnboardingTasks() };
  }

  const task = user.onboarding.tasks.find((item) => item.key === key);
  if (!task) throw httpError(404, 'Onboarding task not found');

  const done = body.done === undefined ? !task.done : Boolean(body.done);
  task.done = done;
  if (done) {
    task.doneAt = new Date();
    task.doneBy = actor.name;
  } else {
    task.doneAt = undefined;
    task.doneBy = undefined;
  }

  const allDone = user.onboarding.tasks.every((item) => item.done);
  user.onboarding.completedAt = allDone ? user.onboarding.completedAt || new Date() : undefined;
  await user.save();

  await logAudit(actor, 'UPDATE', 'Onboarding', `${user.name}: ${task.label} → ${done ? 'done' : 'pending'}`);
  return json({
    user: { _id: user._id, name: user.name, empId: user.empId },
    onboarding: user.onboarding,
    progress: onboardingProgress(user.onboarding.tasks),
  });
});
