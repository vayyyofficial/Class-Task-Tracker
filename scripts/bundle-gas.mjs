import fs from 'node:fs';
import path from 'node:path';

const GAS_DIR = path.resolve(process.cwd(), 'google-apps-script');
const OUTPUT_FILE = path.join(GAS_DIR, 'Code.gs');

const ORDERED_FILES = [
  'Config.gs',
  'SpreadsheetService.gs',
  'DriveService.gs',
  'ActivityLogService.gs',
  'AuthService.gs',
  'TaskService.gs',
  'MasterDataService.gs',
  'AcademicService.gs',
  'TimetableService.gs',
  'Setup.gs',
  'Api.gs',
];

const header = `/**
 * ============================================================================
 * CLASS TASK TRACKER — X ICP TKJ SMK TELKOM MALANG
 * BUNDLED GOOGLE APPS SCRIPT (SINGLE FILE)
 * ============================================================================
 * File ini digenerate otomatis dari 11 file modular di folder google-apps-script/
 * menggunakan perintah: npm run build:gas
 *
 * CARA PAKAI:
 * Cukup salin seluruh isi file ini ke file Code.gs di editor script.google.com.
 * Anda tidak perlu membuat banyak file satu per satu.
 * ============================================================================
 */
`;

const parts = [header];

for (const fileName of ORDERED_FILES) {
  const fullPath = path.join(GAS_DIR, fileName);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`File sumber GAS tidak ditemukan: ${fullPath}`);
  }
  const content = fs.readFileSync(fullPath, 'utf8').trim();
  parts.push(
    `\n// ============================================================================\n// MODULE: ${fileName}\n// ============================================================================\n\n${content}\n`
  );
}

fs.writeFileSync(OUTPUT_FILE, parts.join('\n'), 'utf8');
console.log(`Berhasil menggabungkan ${ORDERED_FILES.length} file ke google-apps-script/Code.gs`);
