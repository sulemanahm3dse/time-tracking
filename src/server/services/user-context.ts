import { prisma } from '@/lib/prisma';

export async function getTimezone(userId: string): Promise<string> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } });
  return user.timezone;
}
