import test from 'node:test';
import assert from 'node:assert/strict';
import {
  consumeAdminSseTicket,
  getSessionSecret,
  hashPassword,
  isEmailAllowlistedAdmin,
  isPrimaryAdminClaimAvailable,
  issueAdminSseTicket,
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
    sv: 3,
  });
  const verifiedAdmin = verifyAuthToken(adminToken);
  assert.ok(verifiedAdmin);
  assert.equal(verifiedAdmin.role, 'admin');
  assert.equal(verifiedAdmin.email, 'mohammednizam7290@gmail.com');
  assert.equal(verifiedAdmin.sv, 3);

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

test('issueAdminSseTicket and consumeAdminSseTicket enforce single-use short-lived tickets', () => {
  const ticket = issueAdminSseTicket(42);
  assert.ok(ticket.length >= 32);
  assert.equal(consumeAdminSseTicket(ticket), 42);
  // Replay must return null
  assert.equal(consumeAdminSseTicket(ticket), null);
  assert.equal(consumeAdminSseTicket('invalid-ticket'), null);
});

test('getSessionSecret throws in production when SESSION_SECRET is unset', () => {
  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.SESSION_SECRET;
  const prevAllow = process.env.ALLOW_EPHEMERAL_SESSION;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.SESSION_SECRET;
    delete process.env.ALLOW_EPHEMERAL_SESSION;
    assert.throws(() => getSessionSecret(), /SESSION_SECRET/);

    process.env.SESSION_SECRET = '0123456789abcdef0123456789abcdef';
    assert.equal(getSessionSecret(), '0123456789abcdef0123456789abcdef');
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prevSecret;
    if (prevAllow === undefined) delete process.env.ALLOW_EPHEMERAL_SESSION;
    else process.env.ALLOW_EPHEMERAL_SESSION = prevAllow;
  }
});
