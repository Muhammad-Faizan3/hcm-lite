const JWT_PLACEHOLDERS = new Set([
  'change-me-to-a-long-random-string',
  'change-me',
  'secret',
  'your-secret',
  'your-secret-here',
]);

type Env = Record<string, string | undefined>;

export function validateJwtSecret(secret: unknown): asserts secret is string {
  if (
    typeof secret !== 'string' ||
    secret.length < 32 ||
    JWT_PLACEHOLDERS.has(secret.toLowerCase()) ||
    /^(change[-_ ]?me|your[-_ ]?secret|replace[-_ ]?me|secret|password)/i.test(secret)
  ) {
    throw new Error('JWT_SECRET must be a unique, randomly generated value of at least 32 characters.');
  }
}

export function requireAccountPassword(value: unknown): string {
  const password = String(value || '');
  if (!password) throw Object.assign(new Error('A password is required when creating an account'), { status: 400 });
  if (password.length < 8) throw Object.assign(new Error('Password must be at least 8 characters'), { status: 400 });
  return password;
}

export function shouldSeedDemoData({ nodeEnv, autoSeed }: { nodeEnv?: string; autoSeed?: string }): boolean {
  return nodeEnv === 'development' && autoSeed !== 'false';
}

export function isDemoMode(env: Env = process.env): boolean {
  return env.DEMO_MODE === 'true';
}

export function mongoUriFromEnv(env: Env = process.env): string {
  if (!isDemoMode(env)) {
    if (!env.MONGO_URI) throw new Error('MONGO_URI must be configured.');
    return env.MONGO_URI;
  }

  if (!env.DEMO_MONGO_URI) {
    throw new Error('DEMO_MODE=true requires a dedicated DEMO_MONGO_URI.');
  }
  if (env.MONGO_URI) {
    // A standard MongoDB URI may list several hosts separated by commas, which
    // the WHATWG URL parser rejects, so parse only what is needed for the
    // separation check (hosts + database name).
    const target = (uri: string) => {
      const match = /^mongodb(?:\+srv)?:\/\/(?:[^@/?#]+@)?([^/?#]+)(?:\/([^?#]*))?/i.exec(uri.trim());
      if (!match) throw new Error('Invalid MongoDB URI');
      const hosts = match[1].toLowerCase();
      const database = (match[2] || '').replace(/\/+$/, '').toLowerCase();
      return `${hosts}/${database}`;
    };
    let productionTarget: string;
    let demoTarget: string;
    try {
      productionTarget = target(env.MONGO_URI);
      demoTarget = target(env.DEMO_MONGO_URI);
    } catch {
      throw new Error('Could not validate the configured MongoDB URI separation.');
    }
    if (productionTarget === demoTarget) {
      throw new Error('DEMO_MONGO_URI must point to a database separate from MONGO_URI.');
    }
  }
  return env.DEMO_MONGO_URI;
}

export function isReadOnlyDemoRequest(method: string, path: string, demoMode: boolean): boolean {
  if (!demoMode || ['GET', 'HEAD', 'OPTIONS'].includes(method)) return false;
  return !(method === 'POST' && path === '/api/auth/login');
}

export interface InitialAdmin {
  name: string;
  email: string;
  password: string;
}

export function initialAdminFromEnv(env: Env): InitialAdmin | null {
  const name = String(env.INITIAL_ADMIN_NAME || '').trim();
  const email = String(env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(env.INITIAL_ADMIN_PASSWORD || '');
  if (!name && !email && !password) return null;
  if (!name || !email || !password) {
    throw new Error('Set INITIAL_ADMIN_NAME, INITIAL_ADMIN_EMAIL, and INITIAL_ADMIN_PASSWORD together.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('INITIAL_ADMIN_EMAIL must be a valid email address.');
  }
  if (password.length < 16) {
    throw new Error('INITIAL_ADMIN_PASSWORD must be at least 16 characters.');
  }
  return { name, email, password };
}
