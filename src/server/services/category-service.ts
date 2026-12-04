import { conflict, notFound } from '@/lib/errors';
import { prisma } from '@/lib/prisma';
import type { CategoryInput } from '@/lib/validations/category';
import type { CategoryDTO } from '@/types';

export const DEFAULT_CATEGORIES = [
  { name: 'Development', icon: '💻', color: '#6366f1', description: 'Coding and engineering work' },
  { name: 'Study', icon: '📚', color: '#0ea5e9', description: 'Learning, courses, reading' },
  { name: 'Work', icon: '💼', color: '#8b5cf6', description: 'General work tasks' },
  { name: 'Meeting', icon: '🤝', color: '#f59e0b', description: 'Meetings and calls' },
  { name: 'Exercise', icon: '🏃', color: '#10b981', description: 'Workouts and movement' },
  { name: 'Personal', icon: '👤', color: '#ec4899', description: 'Personal errands and life' },
  { name: 'Break', icon: '☕', color: '#a3a3a3', description: 'Rest and breaks' },
  { name: 'Other', icon: '📌', color: '#64748b', description: 'Everything else' },
] as const;

const toDTO = (c: {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string | null;
}): CategoryDTO => ({
  id: c.id,
  name: c.name,
  icon: c.icon,
  color: c.color,
  description: c.description,
});

/** Seeds the default categories for a user (idempotent). They live in SQLite, not in the UI. */
export async function ensureDefaultCategories(userId: string) {
  const existing = await prisma.category.count({ where: { userId } });
  if (existing > 0) return;
  await prisma.category.createMany({
    data: DEFAULT_CATEGORIES.map((c) => ({ userId, ...c })),
  });
}

export async function list(userId: string): Promise<CategoryDTO[]> {
  const rows = await prisma.category.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
  return rows.map(toDTO);
}

async function assertUniqueName(userId: string, name: string, exceptId?: string) {
  const clash = await prisma.category.findFirst({
    where: { userId, name: { equals: name }, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
  });
  if (clash) throw conflict('A category with this name already exists', 'DUPLICATE_CATEGORY');
}

export async function create(userId: string, input: CategoryInput): Promise<CategoryDTO> {
  await assertUniqueName(userId, input.name);
  return toDTO(
    await prisma.category.create({
      data: { userId, ...input, description: input.description ?? null },
    }),
  );
}

export async function update(userId: string, id: string, input: CategoryInput): Promise<CategoryDTO> {
  const owned = await prisma.category.findFirst({ where: { id, userId } });
  if (!owned) throw notFound('Category');
  await assertUniqueName(userId, input.name, id);
  return toDTO(
    await prisma.category.update({
      where: { id },
      data: { ...input, description: input.description ?? null },
    }),
  );
}

/** Activities keep existing; their category becomes "none" (onDelete: SetNull). */
export async function remove(userId: string, id: string) {
  const res = await prisma.category.deleteMany({ where: { id, userId } });
  if (res.count === 0) throw notFound('Category');
}
