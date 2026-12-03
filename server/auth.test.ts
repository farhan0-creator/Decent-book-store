import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  isEmailAllowlistedAdmin,
  isPrimaryAdminClaimAvailable,
  sanitizeUser,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
  type DbUserRow,
} from './auth.ts';

test('isEmailAllowlistedAdmin permits strictly mohammednizam7290@gmail.com', () => {
  assert.equal(isEmailAllowlistedAdmin('mohammednizam7290@gmail.com'), true);
  assert.equal(isEmailAllowlistedAdmin('  MohammedNizam7290@GMAIL.COM  '), true);

  assert.equal(isEmailAllowlistedAdmin('zacian061@gmail.com'), false);
  assert.equal(isEmailAllowlistedAdmin('mohammednizam7290+1@gmail.com'), false);
  assert.equal(isEmailAllowlistedAdmin('mohammednizam7290@gmail.com.evil.com'), false);
  assert.equal(isEmailAllowlistedAdmin('admin@decentbookstore.com'), false);
  assert.equal(isEmailAllowlistedAdmin(''), false);
});

test('isPrimaryAdminClaimAvailable is permanently disabled to block unauthenticated takeover', () => {
  assert.equal(isPrimaryAdminClaimAvailable(), false);
});

test('signAuthToken and verifyAuthToken restrict admin role exclusively to mohammednizam7290@gmail.com', () => {
  const adminToken = signAuthToken({
    uid: 1,
    email: 'mohammednizam7290@gmail.com',
    role: 'admin',
  });
  const verifiedAdmin = verifyAuthToken(adminToken);
  assert.ok(verifiedAdmin);
  assert.equal(verifiedAdmin.role, 'admin');
  assert.equal(verifiedAdmin.email, 'mohammednizam7290@gmail.com');

  const forgedNonAdminToken = signAuthToken({
    uid: 2,
    email: 'zacian061@gmail.com',
    role: 'admin',
  });
  const verifiedNonAdmin = verifyAuthToken(forgedNonAdminToken);
  assert.ok(verifiedNonAdmin);
  assert.equal(verifiedNonAdmin.role, 'user');
});

test('sanitizeUser strips admin role from any non-allowlisted email row', () => {
  const baseRow: DbUserRow = {
    id: 99,
    full_name: 'Test User',
    email: 'intruder@example.com',
    password_hash: null,
    role: 'admin',
    provider: 'email',
    status: 'active',
    avatar_url: '',
    preferences_json: '{}',
    email_verified: 1,
    created_at: '2026-01-01T00:00:00Z',
    last_login_at: null,
  };

  const sanitizedIntruder = sanitizeUser(baseRow);
  assert.equal(sanitizedIntruder.role, 'user');

  const sanitizedOwner = sanitizeUser({
    ...baseRow,
    id: 1,
    full_name: 'Mohammed Nizam',
    email: 'mohammednizam7290@gmail.com',
    role: 'admin',
  });
  assert.equal(sanitizedOwner.role, 'admin');
});

test('hashPassword and verifyPassword validate scrypt hashes safely', () => {
  const hash = hashPassword('SuperStrongPass!99');
  assert.equal(verifyPassword('SuperStrongPass!99', hash), true);
  assert.equal(verifyPassword('WrongPass!99', hash), false);
  assert.equal(verifyPassword('SuperStrongPass!99', null), false);
});
