/**
 * Makes hms-project.zip to give to someone else. It holds only what is committed to Git, so your
 * database, backups, passwords and installed packages can never be in it.
 */
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const NAME = 'hms-project.zip';
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();

const waiting = git('status', '--short');
if (waiting) console.warn(`Not in the zip, because these changes are not committed:\n${waiting}\n`);
git('archive', '--format=zip', '--prefix=hms/', '-o', NAME, 'HEAD');
const files = git('ls-tree', '-r', '--name-only', 'HEAD').split('\n');
const secret = files.filter((file) => /(^|\/)\.env(\.(?!example$)|$)|\.postgres\/|backups\/|\.backup$/.test(file));
if (secret.length > 0) throw new Error(`Do not share ${NAME}. It contains: ${secret.join(', ')}`);
console.log(`Made ${ROOT}${NAME} (${(statSync(ROOT + NAME).size / 1e6).toFixed(1)} MB, ${files.length} files)`);
