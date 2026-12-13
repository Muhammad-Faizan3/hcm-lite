import { describe, expect, it } from 'vitest';
import {
  initialAdminFromEnv,
  isDemoMode,
  isReadOnlyDemoRequest,
  mongoUriFromEnv,
  requireAccountPassword,
  shouldSeedDemoData,
  validateJwtSecret,
} from '@/lib/config';

describe('configuration guards', () => {
  it('rejects placeholder and short JWT secrets', () => {
    expect(() => validateJwtSecret('change-me-to-a-long-random-string')).toThrow(/JWT_SECRET/);
    expect(() => validateJwtSecret('change-me-to-a-placeholder-secret-12345')).toThrow(/JWT_SECRET/);
    expect(() => validateJwtSecret('too-short')).toThrow(/JWT_SECRET/);
    expect(() => validateJwtSecret('unique-random-test-secret-123456789')).not.toThrow();
  });

  it('requires a non-default password for new employee accounts', () => {
    expect(() => requireAccountPassword(undefined)).toThrow(
      expect.objectContaining({ status: 400 }),
    );
    expect(() => requireAccountPassword('short')).toThrow(expect.objectContaining({ status: 400 }));
    expect(requireAccountPassword('valid-passphrase')).toBe('valid-passphrase');
  });

  it('disables the demo seed in production', () => {
    expect(shouldSeedDemoData({ nodeEnv: 'production', autoSeed: 'true' })).toBe(false);
    expect(shouldSeedDemoData({ nodeEnv: undefined, autoSeed: 'true' })).toBe(false);
    expect(shouldSeedDemoData({ nodeEnv: 'development', autoSeed: 'false' })).toBe(false);
    expect(shouldSeedDemoData({ nodeEnv: 'development', autoSeed: 'true' })).toBe(true);
  });

  it('requires a separate MongoDB database for the public demo', () => {
    expect(isDemoMode({ DEMO_MODE: 'true' })).toBe(true);
    expect(isDemoMode({ DEMO_MODE: 'false' })).toBe(false);
    expect(() =>
      mongoUriFromEnv({ DEMO_MODE: 'true', MONGO_URI: 'mongodb://db.example/live' }),
    ).toThrow(/dedicated DEMO_MONGO_URI/);
    expect(() =>
      mongoUriFromEnv({
        DEMO_MODE: 'true',
        MONGO_URI: 'mongodb+srv://user:pass@cluster.example/live',
        DEMO_MONGO_URI: 'mongodb+srv://user:pass@cluster.example/live',
      }),
    ).toThrow(/separate from MONGO_URI/);
    expect(
      mongoUriFromEnv({
        DEMO_MODE: 'true',
        MONGO_URI: 'mongodb+srv://user:pass@cluster.example/live',
        DEMO_MONGO_URI: 'mongodb+srv://demo:pass@cluster.example/demo',
      }),
    ).toBe('mongodb+srv://demo:pass@cluster.example/demo');
    expect(mongoUriFromEnv({ MONGO_URI: 'mongodb://localhost/live' })).toBe(
      'mongodb://localhost/live',
    );
  });

  it('validates MongoDB separation for multi-host Atlas URIs', () => {
    const live =
      'mongodb://user:pass@ac-1.mongodb.net:27017,ac-2.mongodb.net:27017,ac-3.mongodb.net:27017/hcm_lite?authSource=admin&ssl=true&retryWrites=true&w=majority';
    const demo = live.replace('/hcm_lite?', '/hcm_demo?');
    const sameHostDifferentDb = live.replace('/hcm_lite?', '/hcm_demo_2?');

    expect(
      mongoUriFromEnv({ DEMO_MODE: 'true', MONGO_URI: live, DEMO_MONGO_URI: demo }),
    ).toBe(demo);
    expect(
      mongoUriFromEnv({ DEMO_MODE: 'true', MONGO_URI: live, DEMO_MONGO_URI: sameHostDifferentDb }),
    ).toBe(sameHostDifferentDb);
    expect(() =>
      mongoUriFromEnv({ DEMO_MODE: 'true', MONGO_URI: live, DEMO_MONGO_URI: live }),
    ).toThrow(/separate from MONGO_URI/);
  });

  it('allows demo login and reads but blocks API writes', () => {
    expect(isReadOnlyDemoRequest('GET', '/api/users', true)).toBe(false);
    expect(isReadOnlyDemoRequest('POST', '/api/auth/login', true)).toBe(false);
    expect(isReadOnlyDemoRequest('POST', '/api/auth/register', true)).toBe(true);
    expect(isReadOnlyDemoRequest('PUT', '/api/leaves/1/review', true)).toBe(true);
    expect(isReadOnlyDemoRequest('DELETE', '/api/users/1', true)).toBe(true);
    expect(isReadOnlyDemoRequest('POST', '/api/users', false)).toBe(false);
  });

  it('requires complete initial admin credentials and a long password', () => {
    expect(initialAdminFromEnv({})).toBeNull();
    expect(() => initialAdminFromEnv({ INITIAL_ADMIN_NAME: 'Admin' })).toThrow(/together/);
    expect(() =>
      initialAdminFromEnv({
        INITIAL_ADMIN_NAME: 'Admin',
        INITIAL_ADMIN_EMAIL: 'admin@example.test',
        INITIAL_ADMIN_PASSWORD: 'short',
      }),
    ).toThrow(/16 characters/);
    expect(
      initialAdminFromEnv({
        INITIAL_ADMIN_NAME: ' Admin ',
        INITIAL_ADMIN_EMAIL: 'ADMIN@example.test',
        INITIAL_ADMIN_PASSWORD: 'a-secure-test-password',
      }),
    ).toEqual({
      name: 'Admin',
      email: 'admin@example.test',
      password: 'a-secure-test-password',
    });
  });
});
