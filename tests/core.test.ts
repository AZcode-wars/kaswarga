import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  formatDateISO,
  formatPatrolWindowWib,
  formatWibDateTime,
  getPatrolDateISOWIB,
  getPatrolDateWIB,
  getPatrolDayOfWeekWIB,
  getWibHour,
  resolveOfflineScanTime,
} from '../src/lib/patrol-date';
import {
  calculateQrisPgFee,
  verifyMidtransSignature,
} from '../src/lib/payment-gateway';
import {
  cashTopupSchema,
  dailyRateSchema,
  normalizePhone,
  payoutCreateSchema,
  qrisTopupSchema,
  updateHouseSchema,
} from '../src/lib/validation';
import { isStagingPatrolTestMode, isWeakPin } from '../src/lib/auth';
import {
  isHouseLowBalance,
  shouldSendLowBalanceNotif,
} from '../src/lib/push';

function isWithinPatrolWindow(hour: number, startHour: number, endHour: number): boolean {
  if (startHour === endHour) return true;
  if (startHour > endHour) {
    return hour >= startHour || hour < endHour;
  }
  return hour >= startHour && hour < endHour;
}

test('patrol-date: cycles overnight correctly in WIB', () => {
  // 2026-12-20 02:00 WIB == 2026-12-19 19:00 UTC -> patrol date is 2026-12-19
  const diniHari = new Date('2026-12-19T19:00:00.000Z');
  assert.equal(getWibHour(diniHari), 2);
  assert.equal(formatDateISO(getPatrolDateWIB(diniHari)), '2026-12-19');

  // 2026-12-20 05:59 WIB == 2026-12-19 22:59 UTC -> still 2026-12-19 (Sabtu = 6)
  const sebelumCutoff = new Date('2026-12-19T22:59:00.000Z');
  assert.equal(getWibHour(sebelumCutoff), 5);
  assert.equal(formatDateISO(getPatrolDateWIB(sebelumCutoff)), '2026-12-19');
  assert.equal(getPatrolDayOfWeekWIB(sebelumCutoff), 6);

  // 2026-12-20 06:00 WIB == 2026-12-19 23:00 UTC -> switches to 2026-12-20 (Ahad = 0)
  const pasCutoff = new Date('2026-12-19T23:00:00.000Z');
  assert.equal(getWibHour(pasCutoff), 6);
  assert.equal(formatDateISO(getPatrolDateWIB(pasCutoff)), '2026-12-20');
  assert.equal(getPatrolDayOfWeekWIB(pasCutoff), 0);

  // 2026-12-20 09:28 WIB == 2026-12-20 02:28 UTC -> Sunday morning is 2026-12-20 (Ahad = 0)
  const pagiAhad = new Date('2026-12-20T02:28:00.000Z');
  assert.equal(getWibHour(pagiAhad), 9);
  assert.equal(formatDateISO(getPatrolDateWIB(pagiAhad)), '2026-12-20');
  assert.equal(getPatrolDayOfWeekWIB(pagiAhad), 0);

  // 2026-12-20 22:30 WIB == 2026-12-20 15:30 UTC -> patrol date is 2026-12-20
  const malam = new Date('2026-12-20T15:30:00.000Z');
  assert.equal(getWibHour(malam), 22);
  assert.equal(formatDateISO(getPatrolDateWIB(malam)), '2026-12-20');

  assert.equal(formatPatrolWindowWib(22, 4), '22.00 – 04.00 WIB');
  assert.match(formatWibDateTime(malam), /22:30/);
  assert.equal(getPatrolDateISOWIB(diniHari), '2026-12-19');
  assert.equal(getPatrolDateISOWIB(malam), '2026-12-20');
});

test('patrol-date: cross-day offline sync preserves original patrol day after 06:00 WIB', () => {
  // Scan captured offline at 01:30 WIB on Sunday 2026-12-20 (Saturday night shift, dayOfWeek = 6)
  const offlineScanAt = '2026-12-19T18:30:00.000Z';
  // Synced when signal returns at 08:30 WIB on Sunday 2026-12-20 (Sunday morning, dayOfWeek = 0)
  const syncedAt = new Date('2026-12-20T01:30:00.000Z');

  assert.equal(getPatrolDayOfWeekWIB(syncedAt), 0);
  const resolved = resolveOfflineScanTime(offlineScanAt, syncedAt);
  assert.equal(resolved.isOfflineSync, true);
  assert.equal(getPatrolDayOfWeekWIB(resolved.effectiveTime), 6);
  assert.equal(formatDateISO(getPatrolDateWIB(resolved.effectiveTime)), '2026-12-19');
});

test('patrol-date: resolveOfflineScanTime validates age and future skew', () => {
  const now = new Date('2026-12-20T01:00:00.000Z'); // 08:00 WIB

  // Valid offline scan 8 hours earlier (00:00 WIB)
  const validPast = new Date(now.getTime() - 8 * 60 * 60 * 1000).toISOString();
  const ok = resolveOfflineScanTime(validPast, now);
  assert.equal(ok.isOfflineSync, true);
  assert.equal(ok.effectiveTime.toISOString(), validPast);

  // Too old (> 24 hours) -> falls back to server now
  const tooOld = new Date(now.getTime() - 25 * 60 * 60 * 1000).toISOString();
  const oldRes = resolveOfflineScanTime(tooOld, now);
  assert.equal(oldRes.isOfflineSync, false);
  assert.equal(oldRes.effectiveTime.getTime(), now.getTime());

  // Too far in future (> 5 minutes) -> falls back to server now
  const tooFuture = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
  const futRes = resolveOfflineScanTime(tooFuture, now);
  assert.equal(futRes.isOfflineSync, false);
  assert.equal(futRes.effectiveTime.getTime(), now.getTime());

  // Missing / invalid -> falls back to server now
  assert.equal(resolveOfflineScanTime(undefined, now).isOfflineSync, false);
  assert.equal(resolveOfflineScanTime('not-a-date', now).isOfflineSync, false);
});

test('isWithinPatrolWindow: overnight and daytime windows', () => {
  assert.equal(isWithinPatrolWindow(22, 22, 4), true);
  assert.equal(isWithinPatrolWindow(2, 22, 4), true);
  assert.equal(isWithinPatrolWindow(4, 22, 4), false);
  assert.equal(isWithinPatrolWindow(15, 22, 4), false);
  assert.equal(isWithinPatrolWindow(10, 8, 12), true);
  assert.equal(isWithinPatrolWindow(13, 8, 12), false);
  assert.equal(isWithinPatrolWindow(13, 6, 6), true);
});

test('validation: phone normalization and bounds', () => {
  assert.equal(normalizePhone('+62 812-3456-7890'), '081234567890');
  assert.equal(normalizePhone('6281234567890'), '081234567890');
  assert.equal(normalizePhone('081234567890'), '081234567890');

  assert.equal(qrisTopupSchema.safeParse({ amount: '5000' }).success, true);
  assert.equal(qrisTopupSchema.safeParse({ amount: '500' }).success, false);
  assert.equal(qrisTopupSchema.safeParse({ amount: '99999999' }).success, false);

  assert.equal(cashTopupSchema.safeParse({ houseId: 'h1', amount: '10000' }).success, true);
  assert.equal(cashTopupSchema.safeParse({ houseId: '', amount: '10000' }).success, false);

  assert.equal(dailyRateSchema.safeParse({ dailyRate: '1000' }).success, true);
  assert.equal(dailyRateSchema.safeParse({ dailyRate: '200000' }).success, false);

  // Bendahara updateHouseSchema must ignore/strip dailyRate
  const parsedHouse = updateHouseSchema.safeParse({
    houseNumber: 'A-01',
    dailyRate: 99000,
  });
  assert.equal(parsedHouse.success, true);
  if (parsedHouse.success) {
    assert.equal('dailyRate' in parsedHouse.data, false);
  }

  assert.equal(
    payoutCreateSchema.safeParse({
      amount: 5000,
      bankName: 'BRI',
      accountNumber: '1234567890',
      accountHolder: 'Kas RT 01',
    }).success,
    true
  );
  assert.equal(
    payoutCreateSchema.safeParse({
      amount: 5000,
      bankName: 'BRI',
      accountNumber: '12',
      accountHolder: 'Kas RT 01',
    }).success,
    false
  );
});

test('payment-gateway: QRIS MDR fee and Midtrans signature verification', () => {
  assert.deepEqual(calculateQrisPgFee(10000, 'MIDTRANS_SANDBOX'), {
    grossAmount: 10000,
    pgFee: 70,
    netAmount: 9930,
  });
  assert.deepEqual(calculateQrisPgFee(10000, 'MOCK'), {
    grossAmount: 10000,
    pgFee: 0,
    netAmount: 10000,
  });

  const prev = process.env.MIDTRANS_SIGNATURE_KEY;
  process.env.MIDTRANS_SIGNATURE_KEY = 'test-secret-key';
  try {
    const raw = 'ord-120010000.00test-secret-key';
    const sig = crypto.createHash('sha512').update(raw).digest('hex');
    assert.equal(
      verifyMidtransSignature({
        orderId: 'ord-1',
        statusCode: '200',
        grossAmount: '10000.00',
        signatureKey: sig,
      }),
      true
    );
    assert.equal(
      verifyMidtransSignature({
        orderId: 'ord-1',
        statusCode: '200',
        grossAmount: '10000.00',
        signatureKey: 'invalid-sig',
      }),
      false
    );
  } finally {
    if (prev === undefined) delete process.env.MIDTRANS_SIGNATURE_KEY;
    else process.env.MIDTRANS_SIGNATURE_KEY = prev;
  }
});

test('auth: weak PIN detection', () => {
  assert.equal(isWeakPin('123456'), true);
  assert.equal(isWeakPin('000000'), true);
  assert.equal(isWeakPin('888888'), true);
  assert.equal(isWeakPin('482917'), false);
});

test('auth: staging patrol bypass is always false in production', () => {
  const prevEnv = process.env.VERCEL_ENV;
  const prevFlag = process.env.STAGING_BYPASS_PATROL;
  try {
    process.env.VERCEL_ENV = 'production';
    process.env.STAGING_BYPASS_PATROL = 'true';
    assert.equal(isStagingPatrolTestMode(), false);

    process.env.VERCEL_ENV = 'preview';
    process.env.STAGING_BYPASS_PATROL = 'true';
    assert.equal(isStagingPatrolTestMode(), true);

    process.env.STAGING_BYPASS_PATROL = 'false';
    assert.equal(isStagingPatrolTestMode(), false);
  } finally {
    if (prevEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = prevEnv;
    if (prevFlag === undefined) delete process.env.STAGING_BYPASS_PATROL;
    else process.env.STAGING_BYPASS_PATROL = prevFlag;
  }
});

test('push: low balance threshold (< 3x dailyRate) and 24h throttle', () => {
  const now = new Date('2026-12-20T05:00:00.000Z');
  assert.equal(isHouseLowBalance(2999, 1000), true);
  assert.equal(isHouseLowBalance(0, 1000), true);
  assert.equal(isHouseLowBalance(3000, 1000), false);
  assert.equal(isHouseLowBalance(5000, 1000), false);

  assert.equal(shouldSendLowBalanceNotif(2000, 1000, null, now), true);
  assert.equal(shouldSendLowBalanceNotif(3000, 1000, null, now), false);

  const recent = new Date(now.getTime() - 2 * 60 * 60 * 1000); // 2h ago
  assert.equal(shouldSendLowBalanceNotif(2000, 1000, recent, now), false);

  const stale = new Date(now.getTime() - 25 * 60 * 60 * 1000); // 25h ago
  assert.equal(shouldSendLowBalanceNotif(2000, 1000, stale, now), true);
});
