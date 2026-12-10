import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/authCrypto.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { getOrCreateFirebaseUser, getUserWithRolesAndKyc } from '../db/users.ts';
import {
  type AppRole,
  type Permission,
  type UserRoleGrant,
  hasPermissionForActiveRole,
} from '../lib/rbac.ts';

export interface AuthenticatedUserContext {
  id: number;
  uid: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  preferredLanguage: string;
  preferredCalendar: string;
  locationId: number | null;
  subCity: string | null;
  woreda: string | null;
  kebele: string | null;
  status: string;
  statusReason: string | null;
  activeRole: AppRole;
  roles: UserRoleGrant[];
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUserContext;
}

async function resolveUserFromToken(token: string): Promise<AuthenticatedUserContext | null> {
  const localPayload = verifySessionToken(token);
  if (localPayload) {
    const profile = await getUserWithRolesAndKyc(localPayload.userId);
    if (!profile) return null;
    return {
      ...profile,
      activeRole: profile.activeRole as AppRole,
    };
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email ?? `${decoded.uid}@firebase.local`;
    const dbUser = await getOrCreateFirebaseUser({
      uid: decoded.uid,
      email,
      fullName: decoded.name,
    });
    const full = await getUserWithRolesAndKyc(dbUser.id);
    if (!full) return null;
    return {
      ...full,
      activeRole: full.activeRole as AppRole,
    };
  } catch {
    return null;
  }
}

export async function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const resolved = await resolveUserFromToken(token);
        if (resolved) {
          req.authUser = resolved;
        }
      } catch (err) {
        console.error('optionalAuth error:', err);
      }
    }
  }
  next();
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing Bearer token.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Empty token.' });
  }

  try {
    const resolved = await resolveUserFromToken(token);
    if (!resolved) {
      return res.status(401).json({ error: 'Unauthorized: Invalid or expired token.' });
    }
    if (resolved.status === 'suspended' || resolved.status === 'rejected') {
      return res.status(403).json({
        error: `Account ${resolved.status}: ${resolved.statusReason || 'Contact support.'}`,
      });
    }
    req.authUser = resolved;
    next();
  } catch (error) {
    console.error('Auth verification failed:', error);
    return res.status(500).json({ error: 'Authentication service unavailable.' });
  }
}

export function requirePermission(permission: Permission) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const user = req.authUser;
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    const allowed = hasPermissionForActiveRole(user.roles, user.activeRole, permission);
    if (!allowed) {
      return res.status(403).json({
        error: `Forbidden: Role "${user.activeRole}" lacks "${permission}" permission.`,
      });
    }
    next();
  };
}

export async function hasAnySuperAdmin(): Promise<boolean> {
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.activeRole, 'super_admin'));
  return rows.length > 0;
}
