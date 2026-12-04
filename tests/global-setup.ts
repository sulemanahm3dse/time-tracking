import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import path from 'node:path';

// Creates a throwaway SQLite database (prisma/test.db) from the schema for the DB-backed tests.
export default function setup() {
  const dbFiles = ['test.db', 'test.db-journal'].map((f) => path.resolve(__dirname, '../prisma', f));
  for (const f of dbFiles) rmSync(f, { force: true });
  execSync('npx prisma db push --skip-generate --force-reset', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: 'file:./test.db' },
    stdio: 'pipe',
  });
  return () => {
    for (const f of dbFiles) rmSync(f, { force: true });
  };
}
