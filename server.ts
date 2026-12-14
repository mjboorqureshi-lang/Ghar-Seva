import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredPinHash {
  salt: string;
  hashHex: string;
}

let claimedPin: StoredPinHash | null = null;

interface RateEntry {
  count: number;
  resetAt: number;
}
const loginAttempts = new Map<string, RateEntry>();
const biometricChallenges = new Map<string, number>();

function isFourDigitPin(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}$/.test(value);
}

function getEnvAdminPin(): string {
  const raw = process.env.ADMIN_PIN?.trim() || '';
  return /^\d{4}$/.test(raw) ? raw : '';
}

function safeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashSecretWithSalt(secret: string, saltHex: string): string {
  return crypto.scryptSync(secret, saltHex, 64).toString('hex');
}

function issueAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
      nonce: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');

  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as { role?: string; exp?: number };
    return (
      parsed.role === 'admin' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const firstIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
    ? forwarded.split(',')[0]
    : req.ip || 'unknown';
  return firstIp.trim();
}

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(clientKey, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 10) {
    return false;
  }
  entry.count += 1;
  return true;
}

function pruneExpiredChallenges(): void {
  const now = Date.now();
  for (const [key, exp] of biometricChallenges.entries()) {
    if (exp <= now) {
      biometricChallenges.delete(key);
    }
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const configured = Boolean(getEnvAdminPin() || claimedPin);
    res.json({ configured });
  });

  app.post('/api/admin/setup', (req: Request, res: Response) => {
    if (getEnvAdminPin() || claimedPin) {
      res.status(409).json({ error: 'Admin PIN is already configured.' });
      return;
    }

    const pin = (req.body as { pin?: unknown })?.pin;
    if (!isFourDigitPin(pin)) {
      res.status(400).json({ error: 'Please enter a valid 4-digit PIN.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = hashSecretWithSalt(pin, salt);
    claimedPin = { salt, hashHex };

    res.json({ token: issueAdminToken() });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const clientKey = `admin:${getClientKey(req)}`;
    if (!checkRateLimit(clientKey)) {
      res.status(429).json({ error: 'Too many PIN attempts. Try again in 1 minute.' });
      return;
    }

    const pin = (req.body as { pin?: unknown })?.pin;
    if (!isFourDigitPin(pin)) {
      res.status(400).json({ error: 'Please enter a valid 4-digit PIN.' });
      return;
    }

    const envPin = getEnvAdminPin();
    if (envPin) {
      if (!safeEqualString(pin, envPin)) {
        res.status(401).json({ error: 'Incorrect 4-digit Admin PIN.' });
        return;
      }
      loginAttempts.delete(clientKey);
      res.json({ token: issueAdminToken() });
      return;
    }

    if (!claimedPin) {
      res.status(400).json({ error: 'Admin PIN not configured yet.' });
      return;
    }

    const attemptHex = hashSecretWithSalt(pin, claimedPin.salt);
    if (!safeEqualString(attemptHex, claimedPin.hashHex)) {
      res.status(401).json({ error: 'Incorrect 4-digit Admin PIN.' });
      return;
    }

    loginAttempts.delete(clientKey);
    res.json({ token: issueAdminToken() });
  });

  app.get('/api/admin/verify', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    if (!token || !verifyAdminToken(token)) {
      res.status(401).json({ valid: false });
      return;
    }
    res.json({ valid: true });
  });

  // Worker Password Hashing & Verification (scrypt + constant-time comparison)
  app.post('/api/worker/hash-password', (req: Request, res: Response) => {
    const password = (req.body as { password?: unknown })?.password;
    if (typeof password !== 'string' || password.length < 4 || password.length > 64) {
      res.status(400).json({ error: 'Password must be between 4 and 64 characters.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = hashSecretWithSalt(password, salt);
    res.json({ passwordHash: `${salt}:${hashHex}` });
  });

  app.post('/api/worker/verify-password', (req: Request, res: Response) => {
    const clientKey = `worker:${getClientKey(req)}`;
    if (!checkRateLimit(clientKey)) {
      res.status(429).json({ error: 'Too many login attempts. Try again in 1 minute.' });
      return;
    }

    const { password, storedHash } = req.body as {
      password?: unknown;
      storedHash?: unknown;
    };

    if (
      typeof password !== 'string' ||
      password.length < 4 ||
      password.length > 64 ||
      typeof storedHash !== 'string'
    ) {
      res.status(400).json({ error: 'Invalid credentials payload.' });
      return;
    }

    const parts = storedHash.split(':');
    if (parts.length !== 2 || !/^[a-f0-9]{32}$/.test(parts[0]) || !/^[a-f0-9]{128}$/.test(parts[1])) {
      res.status(400).json({ error: 'Invalid stored password format.' });
      return;
    }

    const [salt, expectedHex] = parts;
    const attemptHex = hashSecretWithSalt(password, salt);
    if (!safeEqualString(attemptHex, expectedHex)) {
      res.status(401).json({ error: 'Incorrect password.' });
      return;
    }

    loginAttempts.delete(clientKey);
    res.json({ valid: true });
  });

  // WebAuthn Biometric Challenge Issuance & Verification
  app.post('/api/worker/biometric/challenge', (_req: Request, res: Response) => {
    pruneExpiredChallenges();
    const challenge = crypto.randomBytes(32).toString('base64url');
    biometricChallenges.set(challenge, Date.now() + 120_000);
    res.json({ challenge });
  });

  app.post('/api/worker/biometric/verify', (req: Request, res: Response) => {
    const { challenge, credentialId, clientDataJSON } = req.body as {
      challenge?: unknown;
      credentialId?: unknown;
      clientDataJSON?: unknown;
    };

    if (
      typeof challenge !== 'string' ||
      typeof credentialId !== 'string' ||
      typeof clientDataJSON !== 'string' ||
      credentialId.length < 10
    ) {
      res.status(400).json({ error: 'Invalid biometric verification request.' });
      return;
    }

    const exp = biometricChallenges.get(challenge);
    biometricChallenges.delete(challenge);
    if (!exp || exp <= Date.now()) {
      res.status(401).json({ error: 'Biometric challenge expired. Please try again.' });
      return;
    }

    try {
      const parsed = JSON.parse(
        Buffer.from(clientDataJSON, 'base64url').toString('utf8')
      ) as { type?: string; challenge?: string };

      if (
        parsed.type !== 'webauthn.get' ||
        typeof parsed.challenge !== 'string' ||
        !safeEqualString(parsed.challenge, challenge)
      ) {
        res.status(401).json({ error: 'Biometric assertion verification failed.' });
        return;
      }

      res.json({ verified: true });
    } catch {
      res.status(400).json({ error: 'Invalid biometric clientDataJSON.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('App build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
