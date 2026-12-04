import { NextResponse } from 'next/server';
import { route } from '@/lib/api';
import { exportData } from '@/server/services/data-service';

export const GET = route(async ({ userId }) => {
  const data = await exportData(userId);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      'content-type': 'application/json',
      'content-disposition': `attachment; filename="time-tracker-export-${new Date().toISOString().slice(0, 10)}.json"`,
      'cache-control': 'no-store',
    },
  });
});
