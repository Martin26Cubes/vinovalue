// Copies the static site into dist/ for hosts that expect a build step and an output folder.
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
const out = 'dist';
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of ['index.html', 'manifest.webmanifest', '.htaccess', 'assets']) {
  if (existsSync(f)) cpSync(f, `${out}/${f}`, { recursive: true });
}
console.log('Static site copied to dist/');
