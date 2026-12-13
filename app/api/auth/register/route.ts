import bcrypt from 'bcryptjs';
import { json, readJson, route } from '@/lib/api';
import { signToken } from '@/lib/auth';
import { logAudit } from '@/lib/helpers';
import { User } from '@/lib/models';

interface RegisterBody {
  name?: string;
  email?: string;
  password?: string;
}

export const POST = route(async (req) => {
  const body = await readJson<RegisterBody>(req);
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!name || !email || !password) {
    return json({ message: 'Name, email, and password are required' }, 400);
  }
  if (password.length < 8) {
    return json({ message: 'Password must be at least 8 characters' }, 400);
  }

  const user = await User.create({ name, email, password: await bcrypt.hash(password, 10), role: 'employee' });
  const token = signToken(user);
  await logAudit(user, 'REGISTER', 'User', user.email);
  const result = user.toObject();
  delete result.password;
  return json({ token, user: result }, 201);
});
