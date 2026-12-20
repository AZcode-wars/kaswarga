import * as webpush from 'web-push';
import { prisma } from './prisma';

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

const LOW_BALANCE_THROTTLE_MS = 24 * 60 * 60 * 1000; // 24 jam

let configured = false;

function getVapidConfig(): {
  publicKey: string;
  privateKey: string;
  subject: string;
} | null {
  const publicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (
    process.env.VAPID_SUBJECT || 'mailto:admin@kaswarga.id'
  ).trim();

  if (!publicKey || !privateKey) {
    return null;
  }

  return { publicKey, privateKey, subject };
}

export function isPushConfigured(): boolean {
  return getVapidConfig() !== null;
}

function ensureVapidConfigured(): boolean {
  if (configured) return true;
  const cfg = getVapidConfig();
  if (!cfg) return false;
  webpush.setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);
  configured = true;
  return true;
}

export function isHouseLowBalance(
  activeBalance: number,
  dailyRate: number
): boolean {
  return activeBalance < dailyRate * 3;
}

export function shouldSendLowBalanceNotif(
  activeBalance: number,
  dailyRate: number,
  lastLowBalanceNotifAt: Date | null,
  now = new Date()
): boolean {
  if (!isHouseLowBalance(activeBalance, dailyRate)) return false;
  if (!lastLowBalanceNotifAt) return true;
  return now.getTime() - lastLowBalanceNotifAt.getTime() >= LOW_BALANCE_THROTTLE_MS;
}

export async function sendPushToSubscriptions(
  subscriptions: Array<{
    id: string;
    endpoint: string;
    p256dh: string;
    auth: string;
  }>,
  payload: PushPayload
): Promise<{ sent: number; failed: number; removed: number }> {
  if (subscriptions.length === 0 || !ensureVapidConfigured()) {
    return { sent: 0, failed: 0, removed: 0 };
  }

  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/',
    tag: payload.tag || 'kaswarga',
  });

  let sent = 0;
  let failed = 0;
  const staleIds: string[] = [];
  const sentIds: string[] = [];

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          body,
          { TTL: 60 * 60 * 12 } // 12 jam
        );
        sent += 1;
        sentIds.push(sub.id);
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          staleIds.push(sub.id);
        } else {
          console.error('Web Push send error:', statusCode || err);
        }
      }
    })
  );

  if (staleIds.length > 0) {
    await prisma.pushSubscription
      .deleteMany({ where: { id: { in: staleIds } } })
      .catch(() => {});
  }

  if (sentIds.length > 0) {
    await prisma.pushSubscription
      .updateMany({
        where: { id: { in: sentIds } },
        data: { lastUsedAt: new Date() },
      })
      .catch(() => {});
  }

  return { sent, failed, removed: staleIds.length };
}

export async function sendPushToUsers(
  userIds: string[],
  payload: PushPayload
): Promise<{ sent: number; failed: number; removed: number }> {
  if (userIds.length === 0 || !isPushConfigured()) {
    return { sent: 0, failed: 0, removed: 0 };
  }
  const uniqueIds = Array.from(new Set(userIds));
  const subs = await prisma.pushSubscription.findMany({
    where: {
      userId: { in: uniqueIds },
      user: { isActive: true },
    },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  return sendPushToSubscriptions(subs, payload);
}

export async function sendPushToHouse(
  houseId: string,
  payload: PushPayload
): Promise<{ sent: number; failed: number; removed: number }> {
  if (!isPushConfigured()) {
    return { sent: 0, failed: 0, removed: 0 };
  }
  const subs = await prisma.pushSubscription.findMany({
    where: {
      user: { houseId, isActive: true },
    },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  return sendPushToSubscriptions(subs, payload);
}

export async function sendPushToAllActiveUsers(
  payload: PushPayload
): Promise<{ sent: number; failed: number; removed: number }> {
  if (!isPushConfigured()) {
    return { sent: 0, failed: 0, removed: 0 };
  }
  const subs = await prisma.pushSubscription.findMany({
    where: { user: { isActive: true } },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  return sendPushToSubscriptions(subs, payload);
}
