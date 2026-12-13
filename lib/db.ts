import mongoose from 'mongoose';
import { isDemoMode, mongoUriFromEnv, shouldSeedDemoData, validateJwtSecret } from './config';
import { seed } from './seed';
import { bootstrapInitialAdmin, removeLegacyAttendanceIndex } from './startup';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
  init: Promise<void> | null;
}

const globalForMongoose = globalThis as typeof globalThis & { __hcmMongoose?: MongooseCache };

const cached: MongooseCache =
  globalForMongoose.__hcmMongoose ?? (globalForMongoose.__hcmMongoose = { conn: null, promise: null, init: null });

async function initialize(): Promise<void> {
  await removeLegacyAttendanceIndex();

  if (isDemoMode()) {
    if (await seed()) console.log('Empty isolated demo database: demo data created.');
    console.warn('Public read-only demo mode is enabled.');
    return;
  }

  await bootstrapInitialAdmin();
  if (shouldSeedDemoData({ nodeEnv: process.env.NODE_ENV, autoSeed: process.env.AUTO_SEED })) {
    if (await seed()) console.log('Empty development database: demo data created.');
  }
  if (process.env.NODE_ENV === 'production' && process.env.AUTO_SEED === 'true') {
    console.warn('AUTO_SEED=true is ignored in production.');
  }
}

/**
 * Reuses a single MongoDB connection (and startup initialisation) across
 * Next.js route handlers, including in serverless deployments.
 */
export async function connectDB(): Promise<typeof mongoose> {
  if (cached.conn) {
    if (cached.init) await cached.init;
    return cached.conn;
  }

  if (!cached.promise) {
    validateJwtSecret(process.env.JWT_SECRET);
    cached.promise = mongoose.connect(mongoUriFromEnv());
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }

  if (!cached.init) {
    cached.init = initialize().catch((error) => {
      cached.init = null;
      throw error;
    });
  }
  await cached.init;
  return cached.conn;
}
