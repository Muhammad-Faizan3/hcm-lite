import bcrypt from 'bcryptjs';
import { json, readJson, route } from '@/lib/api';
import { signToken } from '@/lib/auth';
import { logAudit } from '@/lib/helpers';
import { User } from '@/lib/models';

interface LoginBody {
  email?: string;
  password?: string;
}

export const POST = route(async (req) => {
  const { email = '', password = '' } = await readJson<LoginBody>(req);
  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
  if (!user || !user.active || !user.password || !(await bcrypt.compare(String(password), user.password))) {
    return json({ message: 'Incorrect email or password' }, 401);
  }

  const token = signToken(user);
  await logAudit(user, 'LOGIN', 'User', user.email);
  const result = user.toObject();
  delete result.password;
  return json({ token, user: result });
});
