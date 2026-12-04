import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import type { AuditAction, AuditLogDTO, AuditSource } from '@/types';

type DbClient = Prisma.TransactionClient | typeof prisma;

export interface WriteAuditInput {
  userId: string;
  activityId?: string | null;
  activityTitle: string;
  occurrenceDate?: string | null;
  action: AuditAction;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  reason?: string | null;
  source?: AuditSource;
}

/** Appends an immutable audit row inside the caller's transaction. */
export async function writeAudit(tx: DbClient, input: WriteAuditInput) {
  return tx.auditLog.create({
    data: {
      userId: input.userId,
      activityId: input.activityId ?? null,
      activityTitle: input.activityTitle,
      occurrenceDate: input.occurrenceDate ?? null,
      action: input.action,
      before: input.before ? JSON.stringify(input.before) : null,
      after: input.after ? JSON.stringify(input.after) : null,
      reason: input.reason ?? null,
      source: input.source ?? 'USER',
    },
  });
}

function parseJson(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function toAuditDTO(row: {
  id: string;
  userId: string;
  activityId: string | null;
  activityTitle: string;
  occurrenceDate: string | null;
  action: string;
  before: string | null;
  after: string | null;
  reason: string | null;
  source: string;
  createdAt: Date;
}): AuditLogDTO {
  return {
    id: row.id,
    userId: row.userId,
    activityId: row.activityId,
    activityTitle: row.activityTitle,
    occurrenceDate: row.occurrenceDate,
    action: row.action as AuditAction,
    before: parseJson(row.before),
    after: parseJson(row.after),
    reason: row.reason,
    source: row.source as AuditSource,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listAuditLogs(
  userId: string,
  filters: { from?: Date; to?: Date; action?: AuditAction; activityId?: string; limit?: number } = {},
): Promise<AuditLogDTO[]> {
  const rows = await prisma.auditLog.findMany({
    where: {
      userId,
      ...(filters.action ? { action: filters.action } : {}),
      ...(filters.activityId ? { activityId: filters.activityId } : {}),
      ...(filters.from || filters.to
        ? {
            createdAt: {
              ...(filters.from ? { gte: filters.from } : {}),
              ...(filters.to ? { lte: filters.to } : {}),
            },
          }
        : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: filters.limit ?? 200,
  });
  return rows.map(toAuditDTO);
}
