import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';

const requiredFiles = [
  'src/config/masterData.ts',
  'google-apps-script/Config.gs',
  'google-apps-script/Setup.gs',
  'google-apps-script/Api.gs',
  'database/schema/index.ts',
  'database/spreadsheet-structure.json',
  'backend/app.ts',
  'netlify/functions/api.ts',
  'docs/ANTIGRAVITY_HANDOFF.md',
];

console.log('=== Class Task Tracker — Config & Structure Check ===');

let missingFiles = 0;
for (const rel of requiredFiles) {
  const exists = fs.existsSync(path.resolve(process.cwd(), rel));
  console.log(`${exists ? '[OK]' : '[MISSING]'} ${rel}`);
  if (!exists) missingFiles += 1;
}

const gasUrl = String(process.env.GAS_WEB_APP_URL || '').trim();
const gasSecret = String(process.env.GAS_API_SECRET || '').trim();
const sessionSecret = String(process.env.SESSION_SECRET || '').trim();

console.log('\n=== Environment Variables Status ===');
console.log(`GAS_WEB_APP_URL : ${gasUrl ? 'SET' : 'NOT SET (menunggu setup Google Workspace)'}`);
console.log(`GAS_API_SECRET  : ${gasSecret ? 'SET' : 'NOT SET (menunggu setup Google Workspace)'}`);
console.log(`SESSION_SECRET  : ${sessionSecret ? 'SET' : 'NOT SET (opsional di dev, wajib di production)'}`);

if (missingFiles > 0) {
  process.exit(1);
}
