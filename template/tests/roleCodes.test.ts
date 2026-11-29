/**
 * The owner's and coaches' sign-up codes (api/_lib/access.ts): on Vercel
 * (production, and previews on its database) there is no default, so the
 * codes printed in the template open nothing there.
 * Plain Node, no database.
 */
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { coachCode, ownerCode, requireCoachCode, requireOwnerCode } from '../api/_lib/access';

const saved = { ...process.env };
afterEach(() => {
  process.env = { ...saved };
});

test('unset in production, neither the owner nor a coach can sign up by code', () => {
  process.env.VERCEL_ENV = 'production';
  delete process.env.OWNER_CODE;
  delete process.env.COACH_CODE;
  assert.equal(ownerCode(), '');
  assert.throws(() => requireOwnerCode('change-me'), /owner code/);
  assert.throws(() => requireOwnerCode(''), /owner code/);
  assert.throws(() => requireCoachCode('coach-me'), /coach code/);
});

test('set in production, the code set works', () => {
  process.env.VERCEL_ENV = 'production';
  process.env.COACH_CODE = 'Long-Random-Code';
  assert.doesNotThrow(() => requireCoachCode('long-random-code'));
  assert.throws(() => requireCoachCode('coach-me'));
});

test('a preview, on production’s database, takes no default either', () => {
  process.env.VERCEL_ENV = 'preview';
  delete process.env.OWNER_CODE;
  assert.throws(() => requireOwnerCode('change-me'));
});

test('local dev keeps the defaults', () => {
  delete process.env.VERCEL_ENV;
  delete process.env.OWNER_CODE;
  delete process.env.COACH_CODE;
  assert.equal(ownerCode(), 'change-me');
  assert.equal(coachCode(), 'coach-me');
});
