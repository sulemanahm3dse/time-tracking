// Natural-language quick add: "Study CS610 7pm 1h", "Gym tomorrow 6:30am 45m", "Standup 14:00 15min".
import { addMinutesToTime, pad } from '@/lib/format';
import { addDaysStr } from '@/lib/time';

export interface QuickAddResult {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  categoryId: string | null;
  usedDefaultTime: boolean;
}

export interface QuickAddContext {
  today: string; // local "yyyy-MM-dd"
  nowTime: string; // local "HH:mm"
  defaultDurationMinutes: number;
  categories: { id: string; name: string }[];
}

const TIME_12H = /\s(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s?(am|pm)(?=\s)/i;
const TIME_24H = /\s(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)(?=\s)/i;
const DUR_HM = /\s(?:for\s+)?(\d+(?:\.\d+)?)\s?(?:h|hr|hrs|hour|hours)(?:\s?(\d+)\s?(?:m|min|mins|minute|minutes))?(?=\s)/i;
const DUR_M = /\s(?:for\s+)?(\d+)\s?(?:m|min|mins|minute|minutes)(?=\s)/i;

export function parseQuickAdd(input: string, ctx: QuickAddContext): QuickAddResult | null {
  let text = ` ${input.trim()} `;
  let date = ctx.today;

  if (/\s(tomorrow|tmrw)(?=\s)/i.test(text)) {
    date = addDaysStr(ctx.today, 1);
    text = text.replace(/\s(tomorrow|tmrw)(?=\s)/i, ' ');
  } else if (/\stoday(?=\s)/i.test(text)) {
    text = text.replace(/\stoday(?=\s)/i, ' ');
  }

  let startTime: string | null = null;
  const m12 = text.match(TIME_12H);
  if (m12) {
    let h = Number(m12[1]);
    const min = Number(m12[2] ?? 0);
    const pm = m12[3].toLowerCase() === 'pm';
    if (h >= 1 && h <= 12 && min < 60) {
      if (pm && h < 12) h += 12;
      if (!pm && h === 12) h = 0;
      startTime = `${pad(h)}:${pad(min)}`;
      text = text.replace(TIME_12H, ' ');
    }
  }
  if (!startTime) {
    const m24 = text.match(TIME_24H);
    if (m24) {
      startTime = `${pad(Number(m24[1]))}:${m24[2]}`;
      text = text.replace(TIME_24H, ' ');
    }
  }

  let duration: number | null = null;
  const hm = text.match(DUR_HM);
  if (hm) {
    duration = Math.round(Number(hm[1]) * 60 + Number(hm[2] ?? 0));
    text = text.replace(DUR_HM, ' ');
  } else {
    const mm = text.match(DUR_M);
    if (mm) {
      duration = Number(mm[1]);
      text = text.replace(DUR_M, ' ');
    }
  }

  const title = text.replace(/\s+/g, ' ').trim();
  if (!title) return null;

  const usedDefaultTime = !startTime;
  if (!startTime) {
    const [h, m] = ctx.nowTime.split(':').map(Number);
    const next = Math.min(23 * 60 + 45, Math.ceil((h * 60 + m + 1) / 15) * 15);
    startTime = `${pad(Math.floor(next / 60))}:${pad(next % 60)}`;
  }

  const durationMinutes = Math.max(1, Math.min(duration ?? ctx.defaultDurationMinutes, 24 * 60));
  const endTime = addMinutesToTime(startTime, durationMinutes);
  const lower = title.toLowerCase();
  const category =
    ctx.categories.find((c) => new RegExp(`\\b${escapeRegex(c.name.toLowerCase())}\\b`).test(lower)) ??
    null;

  return {
    title,
    date,
    startTime,
    endTime,
    durationMinutes,
    categoryId: category?.id ?? null,
    usedDefaultTime,
  };
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
