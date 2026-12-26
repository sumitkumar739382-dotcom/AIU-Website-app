// Bootstrap the first super_admin account in Supabase
// Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node seed/seed_developer_supabase.mjs <userId> <displayName> <password> [--dry-run]
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
if (args.length < 3) {
  console.error('Usage: node seed/seed_developer_supabase.mjs <userId> <displayName> <password> [--dry-run]');
  console.error('Password must be at least 12 characters and contain at least one letter and one digit.');
  process.exit(1);
}
const [userId, displayName, password, ...rest] = args;
if (password.length < 12 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
  console.error('Password must be at least 12 characters and contain at least one letter and one digit.');
  process.exit(1);
}
const res = spawnSync(
  process.execPath,
  ['admin/supabase_create_staff.mjs', userId, displayName, password, 'super_admin', ...rest],
  { stdio: 'inherit' },
);
process.exit(res.status ?? 1);
