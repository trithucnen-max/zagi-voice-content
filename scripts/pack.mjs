import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const distDir = path.join(root, 'dist');
fs.mkdirSync(distDir, { recursive: true });
const outZip = path.join(distDir, `${pkg.name}-${pkg.version}.zip`);
if (fs.existsSync(outZip)) fs.unlinkSync(outZip);

const entries = ['zagi-plugin.json', 'package.json', 'icon.svg', 'backend', 'ui'].filter(p => fs.existsSync(path.join(root, p)));
execFileSync('zip', ['-r', '-q', outZip, ...entries], { cwd: root });
console.log(`Packed ${outZip}`);
