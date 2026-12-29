import { licenseInput, saveLicense } from '@/features/license/server';
import { isPhysicianOrAdmin } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const PUT = writeRoute(licenseInput, ({ db, hospitalId }, { licenseKey }) => saveLicense(db, hospitalId, licenseKey), isPhysicianOrAdmin);
