/**
 * Secure CLI bootstrap script to manually provision an administrator account.
 *
 * - Never auto-promotes the first user who signs up.
 * - Reads SUPABASE_SERVICE_ROLE_KEY strictly from runtime environment variables.
 * - Intentionally placed outside src/ so it is never bundled into the browser.
 *
 * Usage (PowerShell):
 *   $env:SUPABASE_URL="https://<project>.supabase.co"
 *   $env:SUPABASE_SERVICE_ROLE_KEY="<your-service-role-key>"
 *   $env:ADMIN_EMAIL="owner@yourdomain.com"
 *   $env:ADMIN_PASSWORD="<strong-12+-char-password>"
 *   node scripts/provision-admin.mjs
 *
 * Usage (Bash):
 *   SUPABASE_URL="https://<project>.supabase.co" \
 *   SUPABASE_SERVICE_ROLE_KEY="<your-service-role-key>" \
 *   ADMIN_EMAIL="owner@yourdomain.com" \
 *   ADMIN_PASSWORD="<strong-12+-char-password>" \
 *   node scripts/provision-admin.mjs
 */

import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL?.trim();
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!url || !serviceKey || !email || !password) {
  console.error(
    'Missing required environment variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAIL, ADMIN_PASSWORD'
  );
  process.exit(1);
}

if (!/^https:\/\//.test(url)) {
  console.error('SUPABASE_URL must begin with https://');
  process.exit(1);
}

if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('Provide a valid ADMIN_EMAIL.');
  process.exit(1);
}

if (password.length < 12) {
  console.error('ADMIN_PASSWORD must be at least 12 characters long.');
  process.exit(1);
}

const adminClient = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  let userId = null;

  const { data: listData, error: listError } = await adminClient.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });

  if (listError) {
    throw new Error(`Failed to inspect auth users: ${listError.message}`);
  }

  const existing = listData?.users?.find((u) => u.email?.toLowerCase() === email);

  if (existing) {
    userId = existing.id;
    console.log(`Found existing auth user for ${email} (${userId}).`);
  } else {
    const { data: created, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (createError || !created?.user?.id) {
      throw new Error(`Failed to create auth user: ${createError?.message || 'unknown error'}`);
    }
    userId = created.user.id;
    console.log(`Created confirmed auth user ${email} (${userId}).`);
  }

  const { error: profileError } = await adminClient
    .from('profiles')
    .upsert({ id: userId, role: 'admin' }, { onConflict: 'id' });

  if (profileError) {
    throw new Error(`Failed to promote profile to admin: ${profileError.message}`);
  }

  console.log(`SUCCESS: ${email} (${userId}) now has role='admin' in public.profiles.`);
  console.log('Reminder: Unset SUPABASE_SERVICE_ROLE_KEY and ADMIN_PASSWORD from your shell session.');
}

main().catch((err) => {
  console.error('Admin provisioning failed:', err.message);
  process.exit(1);
});
