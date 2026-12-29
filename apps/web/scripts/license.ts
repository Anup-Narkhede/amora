/**
 * For whoever sells licenses for this app. Run on a private computer, never on the live system.
 *   tsx scripts/license.ts keys                                      make a key pair, once
 *   LICENSE_PRIVATE_KEY=... tsx scripts/license.ts issue <hospital ID> <tier> <last day, YYYY-MM-DD>
 */
import { generateKeyPairSync } from 'node:crypto';
import { issueLicense } from '../features/license/server';

const [command, hospitalId, tier, expires] = process.argv.slice(2);
try {
  if (command === 'keys') {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    console.log(`LICENSE_PUBLIC_KEY="${publicKey.export({ format: 'der', type: 'spki' }).toString('base64')}"`);
    console.log(`LICENSE_PRIVATE_KEY="${privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64')}"`);
    console.log('\nPut only the PUBLIC key on the live system. Keep the PRIVATE key secret: whoever has it can make licenses.');
  } else if (command === 'issue' && process.env.LICENSE_PRIVATE_KEY) {
    console.log(issueLicense({ hospitalId, tier, expires }, process.env.LICENSE_PRIVATE_KEY));
  } else {
    throw new Error('Usage: license keys | issue <hospital ID> <STARTER|MULTIPRO|ENTERPRISE> <YYYY-MM-DD>, with LICENSE_PRIVATE_KEY set');
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
