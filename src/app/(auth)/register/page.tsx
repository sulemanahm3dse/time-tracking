import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AuthForm } from '@/components/auth/auth-form';

export const metadata: Metadata = { title: 'Create account' };

export default function RegisterPage() {
  if (process.env.ALLOW_REGISTRATION === 'false') notFound();
  return <AuthForm mode="register" />;
}
