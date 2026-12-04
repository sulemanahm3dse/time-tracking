// Browser-side push helpers (service worker registration + subscribe/unsubscribe).
import { api } from '@/lib/api-client';

export type PushState =
  | 'unsupported'
  | 'misconfigured'
  | 'denied'
  | 'prompt'
  | 'unsubscribed'
  | 'subscribed';

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

export function isPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function registerServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch (e) {
    console.error('Service worker registration failed', e);
    return null;
  }
}

async function currentSubscription() {
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await registerServiceWorker());
  if (!reg) return { reg: null, sub: null };
  await navigator.serviceWorker.ready;
  return { reg, sub: await reg.pushManager.getSubscription() };
}

export async function getPushState(): Promise<PushState> {
  if (!isPushSupported()) return 'unsupported';
  if (!PUBLIC_KEY) return 'misconfigured';
  if (Notification.permission === 'denied') return 'denied';
  const { sub } = await currentSubscription();
  if (sub) return 'subscribed';
  return Notification.permission === 'granted' ? 'unsubscribed' : 'prompt';
}

async function saveToServer(sub: PushSubscription) {
  const json = sub.toJSON();
  await api('/api/push/subscribe', {
    method: 'POST',
    body: {
      endpoint: json.endpoint,
      keys: json.keys,
      userAgent: navigator.userAgent.slice(0, 300),
    },
  });
}

/** Asks for permission (if needed), subscribes this browser and stores the subscription. */
export async function enablePush(): Promise<void> {
  if (!isPushSupported()) throw new Error('This browser does not support push notifications.');
  if (!PUBLIC_KEY) throw new Error('Push is not configured: NEXT_PUBLIC_VAPID_PUBLIC_KEY is missing.');
  const permission =
    Notification.permission === 'default'
      ? await Notification.requestPermission()
      : Notification.permission;
  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Notifications are blocked. Allow them in your browser’s site settings, then try again.'
        : 'Notification permission was not granted.',
    );
  }
  const { reg, sub: existing } = await currentSubscription();
  if (!reg) throw new Error('The service worker could not be registered.');
  const options = { userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(PUBLIC_KEY) };
  let sub = existing;
  if (!sub) {
    try {
      sub = await reg.pushManager.subscribe(options);
    } catch {
      // A stale subscription made with a different VAPID key blocks re-subscribing.
      await (await reg.pushManager.getSubscription())?.unsubscribe();
      try {
        sub = await reg.pushManager.subscribe(options);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('push service error')) {
          throw new Error(
            'Push service unavailable. In Brave, enable "Use Google services for push messaging" in brave://settings/privacy, or check your network/ad-blocker.',
          );
        }
        throw err;
      }
    }
  }
  await saveToServer(sub);
}

export async function disablePush(): Promise<void> {
  if (!isPushSupported()) return;
  const { sub } = await currentSubscription();
  if (!sub) return;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  try {
    await api('/api/push/subscribe', { method: 'DELETE', body: { endpoint } });
  } catch {
    // The server prunes dead subscriptions on its next delivery attempt anyway.
  }
}

/** Re-posts an existing browser subscription so the server copy always exists (idempotent upsert). */
export async function syncSubscription(): Promise<void> {
  if (!isPushSupported() || Notification.permission !== 'granted') return;
  const { sub } = await currentSubscription();
  if (sub) await saveToServer(sub).catch(() => undefined);
}
