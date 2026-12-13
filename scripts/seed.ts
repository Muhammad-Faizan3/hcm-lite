import { loadEnvConfig } from '@next/env';
import { validateJwtSecret } from '../lib/config';

async function main(): Promise<void> {
  loadEnvConfig(process.cwd(), true);

  if (process.env.NODE_ENV === 'production') {
    console.error('Refusing to run the destructive demo seed script in production.');
    process.exit(1);
  }

  const mongoose = (await import('mongoose')).default;
  const { mongoUriFromEnv } = await import('../lib/config');
  const { seed } = await import('../lib/seed');

  const jwtSecret: string | undefined = process.env.JWT_SECRET;
  validateJwtSecret(jwtSecret);
  await mongoose.connect(mongoUriFromEnv());
  await seed({ reset: true });
  console.log('Database reset and seeded.');
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
