const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const { getDb, pruneExpiredOtpRecords, backupDatabase } = require('../src/config/db');
const { createRateLimiter } = require('../src/middleware/rateLimiter');
const { authenticateToken, requireRole } = require('../src/middleware/auth');
const { verifyTurnstileToken } = require('../src/services/turnstile.service');
const { emitQueueUpdate, subscribeQueueUpdates } = require('../src/services/queueEvents');

test('SQLite schema creates appointment performance indexes', () => {
  const db = getDb();
  const indexes = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'appointments'")
    .all()
    .map((r) => r.name);

  assert.ok(indexes.includes('idx_appointments_slot_lookup'));
  assert.ok(indexes.includes('idx_appointments_id_number'));
  assert.ok(indexes.includes('idx_appointments_email'));
  assert.ok(indexes.includes('idx_appointments_date_status'));
});

test('pruneExpiredOtpRecords removes only stale OTPs older than 1 day', () => {
  const db = getDb();
  const staleEmail = 'stale-test-otp@example.com';
  const freshEmail = 'fresh-test-otp@example.com';

  db.prepare("DELETE FROM email_verifications WHERE email IN (?, ?)").run(staleEmail, freshEmail);
  db.prepare("INSERT INTO email_verifications (email, otp_code, expires_at) VALUES (?, '111111', datetime('now', '-2 days'))").run(staleEmail);
  db.prepare("INSERT INTO email_verifications (email, otp_code, expires_at) VALUES (?, '222222', datetime('now', '+15 minutes'))").run(freshEmail);

  const removed = pruneExpiredOtpRecords();
  assert.ok(removed >= 1);

  const staleRow = db.prepare('SELECT id FROM email_verifications WHERE email = ?').get(staleEmail);
  const freshRow = db.prepare('SELECT id FROM email_verifications WHERE email = ?').get(freshEmail);
  assert.equal(staleRow, undefined);
  assert.ok(freshRow);

  db.prepare('DELETE FROM email_verifications WHERE email = ?').run(freshEmail);
});

test('backupDatabase creates a readable SQLite snapshot', () => {
  const backupPath = backupDatabase(7);
  assert.ok(fs.existsSync(backupPath));
  assert.ok(fs.statSync(backupPath).size > 0);
});

test('rateLimiter tracks cf-connecting-ip and enforces 429 with Retry-After', () => {
  const limiter = createRateLimiter({ windowMs: 60000, max: 2, message: 'Limit hit' });

  const makeRes = () => {
    const headers = {};
    let statusCode = 200;
    let body = null;
    return {
      setHeader: (k, v) => { headers[k] = v; },
      status: (code) => {
        statusCode = code;
        return {
          json: (payload) => { body = payload; }
        };
      },
      getResult: () => ({ statusCode, body, headers })
    };
  };

  const req = { headers: { 'cf-connecting-ip': '203.0.113.10' }, ip: '127.0.0.1' };
  let nextCount = 0;

  limiter(req, makeRes(), () => { nextCount += 1; });
  limiter(req, makeRes(), () => { nextCount += 1; });
  assert.equal(nextCount, 2);

  const blockedRes = makeRes();
  limiter(req, blockedRes, () => { nextCount += 1; });
  assert.equal(nextCount, 2);
  const result = blockedRes.getResult();
  assert.equal(result.statusCode, 429);
  assert.equal(result.body.success, false);
  assert.ok(Number(result.headers['Retry-After']) >= 1);
});

test('authenticateToken and requireRole enforce auth boundaries', () => {
  const makeRes = () => {
    let statusCode = 200;
    let body = null;
    return {
      status: (code) => {
        statusCode = code;
        return { json: (payload) => { body = payload; } };
      },
      getResult: () => ({ statusCode, body })
    };
  };

  const missingRes = makeRes();
  authenticateToken({ headers: {} }, missingRes, () => {});
  assert.equal(missingRes.getResult().statusCode, 401);

  const badRes = makeRes();
  authenticateToken({ headers: { authorization: 'Bearer invalid.jwt.token' } }, badRes, () => {});
  assert.equal(badRes.getResult().statusCode, 403);

  const roleRes = makeRes();
  requireRole('admin')({ user: { role: 'assistant' } }, roleRes, () => {});
  assert.equal(roleRes.getResult().statusCode, 403);
});

test('verifyTurnstileToken rejects missing or oversized tokens immediately when secret is configured', async () => {
  const prevSecret = process.env.TURNSTILE_SECRET;
  process.env.TURNSTILE_SECRET = '0x4AAAAAA_TEST_SECRET';
  try {
    const emptyRes = await verifyTurnstileToken('', '127.0.0.1');
    assert.equal(emptyRes.success, false);

    const hugeRes = await verifyTurnstileToken('x'.repeat(2049), '127.0.0.1');
    assert.equal(hugeRes.success, false);
  } finally {
    if (prevSecret === undefined) delete process.env.TURNSTILE_SECRET;
    else process.env.TURNSTILE_SECRET = prevSecret;
  }
});

test('queueEvents broadcasts updates to subscribers and cleans up on unsubscribe', () => {
  const received = [];
  const unsubscribe = subscribeQueueUpdates((payload) => received.push(payload));

  emitQueueUpdate({ action: 'checked_in', assistant_id: '2', reference_code: 'EAR-TEST-123' });
  assert.equal(received.length, 1);
  assert.equal(received[0].action, 'checked_in');
  assert.equal(received[0].assistant_id, 2);
  assert.equal(received[0].reference_code, 'EAR-TEST-123');

  unsubscribe();
  emitQueueUpdate({ action: 'booked', assistant_id: 2, reference_code: 'EAR-TEST-456' });
  assert.equal(received.length, 1);
});
