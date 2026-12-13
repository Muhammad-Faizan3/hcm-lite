import bcrypt from 'bcryptjs';
import { initialAdminFromEnv, type InitialAdmin } from './config';
import { Attendance, User } from './models';

export async function removeLegacyAttendanceIndex(): Promise<void> {
  const indexes = await Attendance.collection.indexes().catch(() => []);
  for (const index of indexes) {
    const keys = Object.keys(index.key);
    if (keys.length === 2 && index.key.employee === 1 && index.key.date === 1 && index.name) {
      await Attendance.collection.dropIndex(index.name);
      console.log(`Removed obsolete attendance index "${index.name}".`);
    }
  }
}

export async function bootstrapInitialAdmin(env: Record<string, string | undefined> = process.env): Promise<void> {
  const admin: InitialAdmin | null = initialAdminFromEnv(env);
  if (!admin) return;
  if (await User.exists({ role: 'admin' })) {
    console.log('Initial administrator already exists; bootstrap skipped.');
    return;
  }
  if (await User.exists({ email: admin.email })) {
    throw new Error('INITIAL_ADMIN_EMAIL is already registered to a non-admin account.');
  }
  try {
    await User.create({
      name: admin.name,
      email: admin.email,
      password: await bcrypt.hash(admin.password, 12),
      role: 'admin',
    });
    console.log('Initial administrator account created.');
  } catch (error) {
    const code = (error as { code?: number }).code;
    if (code !== 11000 || !(await User.exists({ role: 'admin' }))) throw error;
    console.log('Initial administrator already exists; bootstrap skipped.');
  }
}
