import bcrypt from 'bcryptjs';
import { json, readJson, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { logAudit } from '@/lib/helpers';
import { User } from '@/lib/models';

interface ChangePasswordBody {
  currentPassword?: string;
  newPassword?: string;
}

export const POST = route(async (req) => {
  const authUser = await requireUser(req);
  const { currentPassword = '', newPassword = '' } = await readJson<ChangePasswordBody>(req);

  if (String(newPassword).length < 8) {
    return json({ message: 'New password must be at least 8 characters' }, 400);
  }

  const user = await User.findById(authUser._id).select('+password');
  if (!user || !user.password || !(await bcrypt.compare(String(currentPassword), user.password))) {
    return json({ message: 'Current password is incorrect' }, 400);
  }

  user.password = await bcrypt.hash(String(newPassword), 10);
  await user.save();
  await logAudit(authUser, 'CHANGE_PASSWORD', 'User', user.email);
  return json({ message: 'Password updated' });
});
