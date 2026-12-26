import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { el } from '../js/utils.js';

function createMockDom() {
  const makeNode = (tag) => ({
    tagName: tag.toUpperCase(),
    attrs: {},
    className: '',
    textContent: '',
    dataset: {},
    children: [],
    listeners: {},
    setAttribute(k, v) {
      this.attrs[k] = String(v);
    },
    addEventListener(k, fn) {
      this.listeners[k] = fn;
    },
    appendChild(child) {
      this.children.push(child);
      return child;
    },
  });

  const prev = globalThis.document;
  const prevNode = globalThis.Node;
  globalThis.Node = class Node {};
  globalThis.document = {
    createElement: makeNode,
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
  };
  return () => {
    if (prev === undefined) delete globalThis.document;
    else globalThis.document = prev;
    if (prevNode === undefined) delete globalThis.Node;
    else globalThis.Node = prevNode;
  };
}

describe('Launch audit hardening', () => {
  it('el() maps htmlFor, tabIndex, maxLength, and minLength to valid HTML attributes', () => {
    const restore = createMockDom();
    try {
      const label = el('label', { htmlFor: 'lf-item' }, 'Item');
      assert.equal(label.attrs.for, 'lf-item');
      assert.equal(label.attrs.htmlFor, undefined);

      const input = el('input', { id: 'lf-item', tabIndex: 0, minLength: 2, maxLength: 80 });
      assert.equal(input.attrs.tabindex, '0');
      assert.equal(input.attrs.minlength, '2');
      assert.equal(input.attrs.maxlength, '80');
      assert.equal(input.attrs.tabIndex, undefined);
      assert.equal(input.attrs.minLength, undefined);
      assert.equal(input.attrs.maxLength, undefined);
    } finally {
      restore();
    }
  });

  it('migration 0012 hardens default privileges, adds atomic rate-limit RPC, and auto-stamps updates', () => {
    const sql = fs.readFileSync('supabase/migrations/0012_audit_hardening.sql', 'utf8');
    assert.match(sql, /alter default privileges in schema public revoke select on tables from anon/i);
    assert.match(sql, /alter default privileges in schema public revoke insert, update, delete on tables from authenticated/i);
    assert.match(sql, /create or replace function public\.check_lost_found_rate_limit/i);
    assert.match(sql, /pg_advisory_xact_lock\(hashtext\(p_ip_hash\)\)/i);
    assert.match(sql, /revoke all on function public\.check_lost_found_rate_limit\(text, int, int\) from public, anon, authenticated/i);
    assert.match(sql, /grant execute on function public\.check_lost_found_rate_limit\(text, int, int\) to service_role/i);
    assert.match(sql, /create trigger trg_touch_lost_found_updated/i);
  });

  it('setup_all.sql includes migrations 0010_security_grants, 0011, and 0012', () => {
    const setup = fs.readFileSync('supabase/setup_all.sql', 'utf8');
    assert.match(setup, /revoke select on table public\.audit_log from anon/i);
    assert.match(setup, /staff_single_volunteer/i);
    assert.match(setup, /lost_found_items/i);
    assert.match(setup, /check_lost_found_rate_limit/i);
  });

  it('Edge Function enforces Content-Length cap, nosniff, safe storage paths, atomic RPC, and isolated GET/POST rate limits', () => {
    const fn = fs.readFileSync('supabase/functions/submit-lost-found/index.ts', 'utf8');
    assert.match(fn, /MAX_MULTIPART_BYTES\s*=\s*4\s*\*\s*1024\s*\*\s*1024/);
    assert.match(fn, /'X-Content-Type-Options':\s*'nosniff'/);
    assert.match(fn, /function isSafeStoragePath/);
    assert.match(fn, /function encodeStoragePath/);
    assert.match(fn, /check_lost_found_rate_limit/);
    assert.match(fn, /!recordRes\.ok/);
    assert.match(fn, /post\|\$\{ip\}\|\$\{rateSalt\}/);
    assert.match(fn, /get\|\$\{getIp\}\|\$\{getSalt\}/);
  });

  it('vercel.json includes Strict-Transport-Security', () => {
    const cfg = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
    const hsts = cfg.headers[0].headers.find((h) => h.key === 'Strict-Transport-Security')?.value || '';
    assert.match(hsts, /max-age=31536000/);
    assert.match(hsts, /includeSubDomains/);
  });

  it('privacy.html has no placeholder text and reflects Supabase/Turnstile storage accurately', () => {
    const html = fs.readFileSync('privacy.html', 'utf8');
    assert.doesNotMatch(html, /\[number of days\]/i);
    assert.match(html, /Supabase/);
    assert.match(html, /Turnstile/);
  });

  it('seed bootstrap script uses super_admin instead of legacy developer role', () => {
    const seed = fs.readFileSync('seed/seed_developer_supabase.mjs', 'utf8');
    assert.match(seed, /super_admin/);
    assert.doesNotMatch(seed, /['"]developer['"]/);
  });

  it('js/api.js removes legacy submitLostFound and cleans up orphaned gallery uploads on DB error', () => {
    const api = fs.readFileSync('js/api.js', 'utf8');
    assert.doesNotMatch(api, /export\s+async\s+function\s+submitLostFound\s*\(/);
    assert.match(api, /deleteStorageObject\('gallery',\s*storagePath\)/);
  });

  it('accessibility fixes remove nested buttons, add aria-pressed, and set autocomplete on password reset', () => {
    const eventsJs = fs.readFileSync('js/pages/events.js', 'utf8');
    const settingsJs = fs.readFileSync('js/pages/settings.js', 'utf8');
    const noticesJs = fs.readFileSync('js/pages/notices.js', 'utf8');
    const adminJs = fs.readFileSync('js/pages-admin.js', 'utf8');

    assert.doesNotMatch(eventsJs, /role:\s*'button'/);
    assert.doesNotMatch(eventsJs, /cardKeyActivate/);
    assert.doesNotMatch(settingsJs, /role:\s*'button'/);
    assert.match(settingsJs, /'aria-pressed'/);
    assert.match(noticesJs, /'aria-pressed'/);
    assert.match(adminJs, /autocomplete:\s*'new-password'/);
  });

  it('all service worker precache URLs exist on disk and unused aistudio images are removed', () => {
    const sw = fs.readFileSync('sw.js', 'utf8');
    const block = sw.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/);
    assert.ok(block, 'PRECACHE_URLS array must exist in sw.js');
    const urls = [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    assert.ok(urls.length > 0);
    for (const u of urls) {
      if (u === '/') continue;
      const diskPath = u.replace(/^\//, '');
      assert.ok(fs.existsSync(diskPath), `Precache URL missing on disk: ${u}`);
    }
    assert.equal(fs.existsSync('public/assets/aistudio/image_b8cec708.png'), false);
    assert.equal(fs.existsSync('public/assets/aistudio/image_fa01fdfc.png'), false);
  });

  it('enforces 8-character minimum staff passwords, Dean of Students copyright, exclusive committee accordion, and removes My Contingent from settings', async () => {
    const { isStrongStaffPassword } = await import('../js/utils.js');
    assert.equal(isStrongStaffPassword('Abcd1234'), true);
    assert.equal(isStrongStaffPassword('Abcd1234567890'), true);
    assert.equal(isStrongStaffPassword('Abcd123'), false);
    assert.equal(isStrongStaffPassword('abcdefgh'), false);
    assert.equal(isStrongStaffPassword('12345678'), false);
    assert.equal(isStrongStaffPassword(''), false);

    const mig13 = fs.readFileSync('supabase/migrations/0013_password_min_8.sql', 'utf8');
    const setup = fs.readFileSync('supabase/setup_all.sql', 'utf8');
    assert.match(mig13, /length\(coalesce\(p_password, ''\)\) < 8/);
    assert.match(mig13, /length\(coalesce\(p_new_password, ''\)\) < 8/);
    assert.match(setup, /0013_password_min_8\.sql/);

    const appJs = fs.readFileSync('js/app.js', 'utf8');
    assert.match(appJs, /© 2027 Office of the Dean of Students, Banaras Hindu University/);

    const infoJs = fs.readFileSync('js/pages/info.js', 'utf8');
    assert.match(infoJs, /name:\s*'festival-committees'/);
    assert.match(infoJs, /other\.open\s*=\s*false/);

    const settingsJs = fs.readFileSync('js/pages/settings.js', 'utf8');
    assert.doesNotMatch(settingsJs, /contingent_setting/);
    assert.doesNotMatch(settingsJs, /setMyContingent/);
  });
});
