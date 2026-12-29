import { getFacility, saveSettings, settingsInput } from '@/features/hospitals/server';
import { isPhysicianOrAdmin } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => getFacility(db, hospitalId));
export const PUT = writeRoute(settingsInput, ({ db, hospitalId }, input) => saveSettings(db, hospitalId, input), isPhysicianOrAdmin);
