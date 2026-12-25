import { createClient } from '@supabase/supabase-js';

const dryRun = process.argv.includes('--dry-run');
const [userId, displayName, password, role = 'super_admin', venueId = null] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const ALLOWED_ROLES = ['super_admin', 'organiser', 'tech_volunteer', 'volunteer'];

if (!userId || !displayName || !password) {
  console.error('Usage: node admin/supabase_create_staff.mjs <userId> <displayName> <password> [role] [venueId] [--dry-run]');
  console.error('Allowed roles: super_admin, organiser, tech_volunteer, volunteer');
  console.error('Password policy: at least 12 characters, containing at least one letter and one digit.');
  process.exit(1);
}
if (!ALLOWED_ROLES.includes(role)) {
  console.error(`Invalid role "${role}". Allowed roles: ${ALLOWED_ROLES.join(', ')}`);
  process.exit(1);
}
if (password.length < 12 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
  console.error('Password must be at least 12 characters and contain at least one letter and one digit.');
  process.exit(1);
}

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars.');
  process.exit(1);
}

const email = `${userId.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '')}@aiubhu.internal`;
if (dryRun) {
  console.log('[DRY-RUN] Would create staff:', { userId, email, displayName, role, venueId });
  process.exit(0);
}

const supabase = createClient(url, key);
const { data: created, error: authErr } = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  app_metadata: { role, venue_id: venueId },
});
if (authErr || !created.user) {
  console.error('Auth create failed:', authErr?.message);
  process.exit(1);
}

const { error: dbErr } = await supabase.from('staff').insert({
  id: created.user.id,
  user_id: userId,
  display_name: displayName,
  role,
  venue_id: venueId,
  disabled: false,
  must_change_password: false,
});
if (dbErr) {
  console.error('Staff insert failed:', dbErr.message);
  process.exit(1);
}
console.log('Created staff account:', created.user.id, userId, role);
