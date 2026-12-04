import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { DEFAULT_CATEGORIES } from '../src/server/services/category-service';
import { addDaysStr, toLocalDateStr, zonedDateTime } from '../src/lib/time';

const prisma = new PrismaClient();
const TZ = process.env.SEED_TIMEZONE ?? 'UTC';

async function main() {
  const email = (process.env.SEED_EMAIL ?? 'demo@example.com').toLowerCase();
  const password = process.env.SEED_PASSWORD ?? 'demo-password-123';

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: 'Demo User',
      passwordHash: await bcrypt.hash(password, 12),
      timezone: TZ,
      notificationPreference: { create: {} },
      settings: { create: {} },
    },
  });

  for (const c of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: { userId_name: { userId: user.id, name: c.name } },
      update: {},
      create: { userId: user.id, ...c },
    });
  }

  // Sample data only for a fresh account.
  if ((await prisma.activity.count({ where: { userId: user.id } })) === 0) {
    const cats = await prisma.category.findMany({ where: { userId: user.id } });
    const cat = (name: string) => cats.find((c) => c.name === name)?.id ?? null;
    const today = toLocalDateStr(new Date(), TZ);
    const at = (t: string) => zonedDateTime(today, t, TZ);

    const samples: [string, string, string, string, number | null][] = [
      ['Morning routine', '08:00', '09:00', 'Personal', null],
      ['Development', '09:00', '10:00', 'Development', 10],
      ['CS610 Lecture', '10:00', '11:30', 'Study', 10],
      ['Break', '11:30', '12:00', 'Break', null],
      ['Development', '12:00', '13:30', 'Development', 5],
      ['Gym', '17:00', '18:00', 'Exercise', 15],
    ];
    for (const [title, s, e, category, reminderMinutes] of samples) {
      await prisma.activity.create({
        data: {
          userId: user.id,
          title,
          categoryId: cat(category),
          startAt: at(s),
          endAt: at(e),
          reminderMinutes,
        },
      });
    }

    // A recurring weekday activity stored as ONE row + one rule.
    await prisma.activity.create({
      data: {
        userId: user.id,
        title: 'Study CS610',
        categoryId: cat('Study'),
        startAt: zonedDateTime(today, '19:00', TZ),
        endAt: zonedDateTime(today, '20:00', TZ),
        reminderMinutes: 10,
        recurrence: { create: { freq: 'WEEKDAYS', interval: 1, byWeekday: '', until: null } },
      },
    });

    // A finished activity from yesterday with two sessions, so History/Statistics have data.
    const yesterday = addDaysStr(today, -1);
    const done = await prisma.activity.create({
      data: {
        userId: user.id,
        title: 'Project planning',
        categoryId: cat('Work'),
        startAt: zonedDateTime(yesterday, '10:00', TZ),
        endAt: zonedDateTime(yesterday, '11:30', TZ),
        status: 'COMPLETED',
        completedAt: zonedDateTime(yesterday, '11:30', TZ),
      },
    });
    for (const [s, e] of [
      ['10:00', '10:45'],
      ['11:00', '11:30'],
    ]) {
      const start = zonedDateTime(yesterday, s, TZ);
      const end = zonedDateTime(yesterday, e, TZ);
      await prisma.activitySession.create({
        data: {
          userId: user.id,
          activityId: done.id,
          startedAt: start,
          endedAt: end,
          duration: (end.getTime() - start.getTime()) / 1000,
        },
      });
    }
  }

  console.log(`Seeded. Sign in with ${email} / ${password} (change it or register your own account).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
