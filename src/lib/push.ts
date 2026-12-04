// Server-only Web Push sender (VAPID). VAPID_PRIVATE_KEY never leaves the server.
import webpush from 'web-push';

let configured = false;

export function isPushConfigured(): boolean {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!pub || !priv || !subject) return false;
  webpush.setVapidDetails(subject, pub, priv);
  configured = true;
  return true;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  kind?: string;
}

export type PushResult = 'sent' | 'expired' | 'failed';

/** 'expired' means the browser says the subscription is gone (404/410) and it should be deleted. */
export async function sendPush(
  sub: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload,
): Promise<PushResult> {
  if (!isPushConfigured()) return 'failed';
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { TTL: 60 * 60, urgency: 'high', timeout: 10_000 },
    );
    return 'sent';
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) return 'expired';
    console.warn('[push] delivery failed', status ?? '', (e as Error).message);
    return 'failed';
  }
}
