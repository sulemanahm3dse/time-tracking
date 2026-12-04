import { createHash, randomBytes } from 'node:crypto';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { AppError, conflict } from '@/lib/errors';
import { sendPasswordResetEmail } from '@/lib/mail';
import { prisma } from '@/lib/prisma';
import { isValidTimeZone } from '@/lib/time';
import type { ForgotPasswordInput, LoginInput, RegisterInput, ResetPasswordInput } from '@/lib/validations/auth';
import { ensureDefaultCategories } from '@/server/services/category-service';

export async function register(input: RegisterInput): Promise<string> {
  if (process.env.ALLOW_REGISTRATION === 'false') {
    throw new AppError(403, 'Registration is disabled', 'REGISTRATION_DISABLED');
  }
  const exists = await prisma.user.findUnique({ where: { email: input.email } });
  if (exists) throw conflict('An account with this email already exists', 'EMAIL_TAKEN');
  const user = await prisma.user.create({
    data: {
      email: input.email,
      name: input.name || null,
      passwordHash: await hashPassword(input.password),
      timezone: input.timezone && isValidTimeZone(input.timezone) ? input.timezone : 'UTC',
      notificationPreference: { create: {} },
      settings: { create: {} },
    },
  });
  await ensureDefaultCategories(user.id);
  return user.id;
}

// A real bcrypt hash so unknown emails cost the same as wrong passwords (no user enumeration).
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword('not-a-real-password'));

export async function login(input: LoginInput): Promise<string> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const ok = await verifyPassword(input.password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !ok) throw new AppError(401, 'Invalid email or password', 'BAD_CREDENTIALS');
  return user.id;
}

export async function requestPasswordReset(input: ForgotPasswordInput, origin: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true, email: true } });
  if (!user) return;

  const rawToken = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash, expiresAt },
    }),
  ]);

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || origin).replace(/\/$/, '');
  const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;

  try {
    await sendPasswordResetEmail(user.email, resetUrl);
  } catch (err) {
    console.error('Failed to send password reset email:', err);
    throw new AppError(500, 'Could not send reset email. Check SMTP settings.', 'SMTP_ERROR');
  }
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  const tokenHash = createHash('sha256').update(input.token).digest('hex');
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw new AppError(400, 'This reset link is invalid or has expired', 'INVALID_RESET_TOKEN');
  }

  const passwordHash = await hashPassword(input.password);
  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
  ]);
}
