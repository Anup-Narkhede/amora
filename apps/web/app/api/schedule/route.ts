import { getTherapistSchedule } from '@/features/schedule/server';
import { todayLocal } from '@/lib/dates';
import { readRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => getTherapistSchedule(db, hospitalId, todayLocal()));
