import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

// TEACHING: Fail fast at startup if JWT_SECRET is missing or empty.
// WHY: Signing tokens with a fallback or undefined secret is a critical security bug.
const rawSecret = process.env.JWT_SECRET;
if (!rawSecret || rawSecret.trim().length === 0) {
  throw new Error('Missing required environment variable: JWT_SECRET');
}
const JWT_SECRET: string = rawSecret;

// Type-safe augmentation so Express handlers can read req.userId without unsafe casts.
declare global {
  namespace Express {
    interface Request {
      userId?: number;
    }
  }
}

export function signAuthToken(userId: number): string {
  // TEACHING: JWT is signed (not encrypted) with an expiry; never put secrets or password hashes in the payload.
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '1h' });
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or malformed Authorization header' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing Bearer token' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    // TEACHING: Validate the decoded payload shape at runtime instead of using an unsafe `as` cast.
    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.userId !== 'number' ||
      !Number.isInteger(decoded.userId)
    ) {
      res.status(401).json({ error: 'Invalid token payload' });
      return;
    }

    req.userId = decoded.userId;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}
