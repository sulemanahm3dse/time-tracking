import { route } from '@/lib/api';
import { sendTest } from '@/server/services/notification-service';

export const POST = route(async ({ userId }) => sendTest(userId));
