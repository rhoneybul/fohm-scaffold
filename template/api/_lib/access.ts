/**
 * Who is calling, and what may they do. The app sends the Supabase Auth
 * access token; the server verifies it, finds the account linked to that
 * login, and decides access: members only their own rows, coaches their own
 * members' (accounts.coach_id), the owner everything. The owner is whoever
 * signs up with OWNER_EMAIL, confirmed (or with OWNER_CODE); coach accounts
 * need COACH_CODE.
 */
import { bearer, userFromToken, type AuthUser } from './auth.js';
import { HttpError, sql, toRecord } from './db.js';

export type Role = 'member' | 'coach' | 'owner';

export interface Actor {
  id: string;
  role: Role;
  /** Pro now: from Stripe or given by the owner, while plan_until is empty or ahead. */
  pro: boolean;
  /** The Supabase Auth user id: the caller's own folder in media storage. */
  authId: string;
}

type PlanRow = { plan?: string | null; plan_until?: Date | string | null };
/** The plan an account has now: Pro counts while plan_until is empty or still ahead. */
export const planOf = (row: PlanRow): 'free' | 'pro' => (row.plan === 'pro' && (!row.plan_until || new Date(row.plan_until).getTime() > Date.now()) ? 'pro' : 'free');

/** Paid features need Pro (owners and coaches always have them). */
export function requirePro(actor: Actor) {
  if (actor.role === 'member' && !actor.pro) throw new HttpError(402, 'That’s part of Pro.');
}

export const isOwner = (a: Actor) => a.role === 'owner';
/** The owner or a coach: the people who see and answer members. */
export const isStaff = (a: Actor) => a.role === 'owner' || a.role === 'coach';

export async function authUserFrom(req: Request): Promise<AuthUser> {
  return userFromToken(bearer(req));
}

export async function accountForAuthUser(user: AuthUser) {
  const rows = await sql()`select * from accounts where auth_user_id = ${user.id}`;
  return rows.length ? toRecord('users', rows[0]) : null;
}

export async function actorFrom(req: Request): Promise<Actor> {
  const user = await authUserFrom(req);
  const rows = await sql()`select id, role, plan, plan_until from accounts where auth_user_id = ${user.id}`;
  if (!rows.length) throw new HttpError(403, 'Finish setting up your account first');
  return { id: rows[0].id, role: rows[0].role, pro: planOf(rows[0]) === 'pro', authId: user.id };
}

/** OWNER_EMAIL: the owner's address. Not a secret: an account is made the owner only once Supabase has confirmed it. */
export const ownerEmail = () => (process.env.OWNER_EMAIL ?? '').trim().toLowerCase();

/** Whoever signs up with OWNER_EMAIL, confirmed, is the owner, whatever they asked for. */
export const isOwnerEmail = (user: AuthUser) => Boolean(ownerEmail()) && user.confirmed && user.email === ownerEmail();

/**
 * A role's code from the environment. Unset, local dev takes the default;
 * on Vercel (production, and previews, which share its database) there is
 * none, so nobody can claim the role with the code printed in the template
 * (anyone signing up as the owner with 'change-me' would see every account).
 */
const roleCode = (value: string | undefined, devDefault: string) => (value || (process.env.VERCEL_ENV ? '' : devDefault)).trim().toLowerCase();

/** Set OWNER_CODE in production to let the owner sign up with it (OWNER_EMAIL, confirmed, works without). */
export const ownerCode = () => roleCode(process.env.OWNER_CODE, 'change-me');

export function requireOwnerCode(code: unknown) {
  if (typeof code !== 'string' || !ownerCode() || code.trim().toLowerCase() !== ownerCode()) throw new HttpError(403, 'That owner code isn’t right.');
}

/** Set COACH_CODE in production to let coaches sign up; unset there, nobody can. */
export const coachCode = () => roleCode(process.env.COACH_CODE, 'coach-me');

export function requireCoachCode(code: unknown) {
  if (typeof code !== 'string' || !coachCode() || code.trim().toLowerCase() !== coachCode()) throw new HttpError(403, 'That coach code isn’t right.');
}
