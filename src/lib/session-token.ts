import { SignJWT, jwtVerify } from 'jose';

/** Edge-safe session token helpers (used by middleware and server code). */
// Firebase Hosting (in front of Cloud Run) forwards only a cookie named __session; any other name is stripped.
export const SESSION_COOKIE = '__session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14;

export interface SessionClaims {
  sub: string;
  role: 'customer' | 'admin';
  email: string;
}

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error('AUTH_SECRET must be set (at least 32 characters). See .env.example.');
  return new TextEncoder().encode(s);
}

export async function signSession(c: SessionClaims): Promise<string> {
  return new SignJWT({ role: c.role, email: c.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(c.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    if (!payload.sub || (payload.role !== 'customer' && payload.role !== 'admin')) return null;
    return { sub: payload.sub, role: payload.role, email: String(payload.email ?? '') };
  } catch {
    return null;
  }
}
