import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { auditLogs, kycApplications, userRoles, users } from './schema.ts';
import type { AppRole, UserRoleGrant } from '../lib/rbac.ts';

export async function getOrCreateFirebaseUser(params: {
  uid: string;
  email: string;
  fullName?: string;
}) {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, params.uid));
    if (existing.length > 0) {
      return existing[0];
    }

    const inserted = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        fullName: params.fullName?.trim() || params.email.split('@')[0] || 'Marketplace User',
        preferredLanguage: 'am',
        preferredCalendar: 'ec',
        status: 'active',
        activeRole: 'customer',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: params.email, updatedAt: new Date() },
      })
      .returning();

    const user = inserted[0];
    await db
      .insert(userRoles)
      .values({ userId: user.id, role: 'customer', status: 'active' })
      .onConflictDoNothing();

    const initialAdminEmail = (process.env.INITIAL_ADMIN_EMAIL || 'siseman01@gmail.com')
      .trim()
      .toLowerCase();
    if (params.email.trim().toLowerCase() === initialAdminEmail) {
      await db
        .insert(userRoles)
        .values([
          { userId: user.id, role: 'super_admin', status: 'active' },
          { userId: user.id, role: 'admin', status: 'active' },
        ])
        .onConflictDoNothing();
      await db
        .update(users)
        .set({ activeRole: 'super_admin' })
        .where(eq(users.id, user.id));
      user.activeRole = 'super_admin';
    }

    return user;
  } catch (error) {
    console.error('Database error in getOrCreateFirebaseUser:', error);
    throw new Error('Unable to load user profile.', { cause: error });
  }
}

export async function getUserWithRolesAndKyc(userId: number) {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    if (!user) return null;

    const roles = await db
      .select()
      .from(userRoles)
      .where(eq(userRoles.userId, userId));

    const kycs = await db
      .select()
      .from(kycApplications)
      .where(eq(kycApplications.userId, userId))
      .orderBy(desc(kycApplications.createdAt));

    const grants: UserRoleGrant[] = roles.map((r) => ({
      role: r.role as AppRole,
      status: r.status,
    }));

    return {
      ...user,
      passwordHash: undefined,
      roles: grants,
      kycApplications: kycs,
    };
  } catch (error) {
    console.error('Database error in getUserWithRolesAndKyc:', error);
    throw new Error('Failed to fetch user permissions.', { cause: error });
  }
}

export async function writeAuditLog(entry: {
  actorUserId?: number | null;
  actorEmail?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}) {
  try {
    await db.insert(auditLogs).values({
      actorUserId: entry.actorUserId ?? null,
      actorEmail: entry.actorEmail ?? null,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      reason: entry.reason ?? null,
      metadata: entry.metadata ?? null,
    });
  } catch (error) {
    console.error('Audit log insert failed:', error);
  }
}
