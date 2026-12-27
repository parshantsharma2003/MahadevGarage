# SETUP.md — Mahadev Mechanical Car Garage

Step-by-step guide to connect the public website and protected admin dashboard to **Supabase** (PostgreSQL, Auth, Storage) and run locally or deploy on **Vercel**.

---

## 1. Create a Supabase Project

1. Sign in to [supabase.com](https://supabase.com) and click **New Project**.
2. Choose a name (e.g. `mahadev-car-garage`), select the nearest region (e.g. **Mumbai / South Asia (`ap-south-1`)**), and set a strong database password.
3. Wait for the project to finish provisioning.

### Disable Public Sign-Up

1. In your Supabase Dashboard, go to **Authentication → Providers → Email**.
2. Turn **OFF** **Allow new users to sign up**.
3. Save changes.

### Configure Auth Redirect URLs (Required for Invite, Confirmation & Recovery Links)

New Supabase projects default **Site URL** to `http://localhost:3000`, whereas Astro runs on **`http://localhost:4321`**.

1. Go to **Authentication → URL Configuration** in your Supabase Dashboard.
2. Set **Site URL** to:
   - Production: `https://mahadevgarage.vercel.app`
   - (Or `http://localhost:4321` while testing invite/recovery links strictly locally.)
3. Under **Redirect URLs**, add all of these:
   - `http://localhost:4321/admin/callback`
   - `http://localhost:4321/admin/login`
   - `https://mahadevgarage.vercel.app/admin/callback`
   - `https://mahadevgarage.vercel.app/admin/login`
4. Save changes.

> **Security invariant:** Even if an Auth user were somehow created, the database trigger `handle_new_auth_user()` always inserts `role = 'user'` in `public.profiles` — the first user to sign up is **never** automatically made an administrator.

---

## 2. Run the SQL Migrations (in order)

Open **Supabase Dashboard → SQL Editor → New Query** and execute each migration file in strict order:

1. [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql)
   - Creates `profiles`, `services`, `gallery`, `enquiries`, `business_settings`, and `customer_reviews`.
   - Creates `public.is_admin()`, `handle_new_auth_user()`, `prevent_profile_role_escalation()`, `enforce_enquiry_integrity()` (sanitization + phone format + 3/hour anti-spam throttle), and `set_updated_at()`.
2. [`supabase/migrations/002_rls_and_storage.sql`](supabase/migrations/002_rls_and_storage.sql)
   - Enables **Row Level Security (RLS)** on every table.
   - Configures least-privilege policies for `anon` and `authenticated` roles.
   - Creates public Storage buckets **`garage-gallery`** and **`service-images`** with 5 MB max file size and MIME allowlist (`image/jpeg`, `image/png`, `image/webp`, `image/avif`) plus admin-only write policies.
3. [`supabase/migrations/003_seed_data.sql`](supabase/migrations/003_seed_data.sql)
   - Inserts the singleton `business_settings` row (`id = 1`) with only the verified Gohana address/landmark (no fake phone, email, hours, or social URLs).
   - Inserts the 5 real core services (`Full Car Service – ₹3,499`, `Car AC Service – ₹999`, `Car Washing – ₹150`, `Car Detailing`, `Engine Carbon Cleaning`) using `ON CONFLICT (slug) DO NOTHING`.

---

## 3. Verify Storage Bucket Configuration

After running `002_rls_and_storage.sql`, go to **Storage** in the Supabase Dashboard and confirm both buckets appear:

| Bucket | Public Read | Upload/Update/Delete | Max File Size | Allowed MIME Types |
| --- | --- | --- | --- | --- |
| `garage-gallery` | Yes (`anon`, `authenticated`) | Admin only (`public.is_admin()`) | 5 MB (`5242880` bytes) | `image/jpeg`, `image/png`, `image/webp`, `image/avif` |
| `service-images` | Yes (`anon`, `authenticated`) | Admin only (`public.is_admin()`) | 5 MB (`5242880` bytes) | `image/jpeg`, `image/png`, `image/webp`, `image/avif` |

If you prefer to create buckets manually in the UI first, re-running `002_rls_and_storage.sql` is idempotent and will still apply the exact limits and RLS policies.

---

## 4. Bootstrap the First Administrator Account

Never hardcode passwords or commit a `service_role` key. Choose **one** of the two secure methods below:

### Option A — CLI Provisioning Script (Recommended)

From a trusted local terminal (never in browser code or CI public logs):

**PowerShell:**
```powershell
$env:SUPABASE_URL="https://<your-project-ref>.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="<your-service-role-key>"
$env:ADMIN_EMAIL="owner@yourdomain.com"
$env:ADMIN_PASSWORD="<strong-password-min-12-chars>"
node scripts/provision-admin.mjs

# Clear sensitive values from this session immediately after success
Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY, Env:ADMIN_PASSWORD
```

**Bash / macOS / Linux:**
```bash
SUPABASE_URL="https://<your-project-ref>.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<your-service-role-key>" \
ADMIN_EMAIL="owner@yourdomain.com" \
ADMIN_PASSWORD="<strong-password-min-12-chars>" \
node scripts/provision-admin.mjs
```

### Option B — Supabase Dashboard + SQL Editor

1. Go to **Authentication → Users → Add user → Create new user**.
2. Enter the owner's email and a strong password, and enable **Auto Confirm User**.
3. Copy the new user's **UUID**.
4. In **SQL Editor**, run:
   ```sql
   INSERT INTO public.profiles (id, role)
   VALUES ('<PASTE-USER-UUID-HERE>', 'admin')
   ON CONFLICT (id) DO UPDATE SET role = 'admin';
   ```

Verify the profile row:
```sql
SELECT id, role, created_at FROM public.profiles WHERE role = 'admin';
```

---

## 5. Environment Variables

Go to **Supabase Dashboard → Project Settings → API** and copy:
- **Project URL** (`https://<project-ref>.supabase.co`)
- **`anon` public key** (safe for browser use **only** with RLS enabled)

Create `.env` in the project root (copied from [`.env.example`](.env.example)):

```env
PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
PUBLIC_SUPABASE_ANON_KEY=<your-anon-public-key>
PUBLIC_SITE_URL=http://localhost:4321
```

**Critical security rules:**
- **Never** commit `.env` to Git (`.gitignore` already excludes it).
- **Never** place `SUPABASE_SERVICE_ROLE_KEY` in `.env`, Vercel frontend environment variables, or any `PUBLIC_*` variable.

---

## 6. Local Development & Production Build

```bash
# 1. Install dependencies
npm install

# 2. Start local dev server (http://localhost:4321)
npm run dev

# 3. Build production static site into dist/
npm run build

# 4. Preview built static output locally
npm run preview
```

---

## 7. Post-Setup Smoke Test Checklist

Run these manual checks against your connected Supabase project before going live:

1. **Public read access (`anon`):**
   - Homepage, `/services`, and `/services/*` load published services from `public.services`.
   - Unpublished services (`published = false`) are NOT visible on the public site or via `anon` API query.
   - Public `anon` query `SELECT * FROM enquiries` returns an empty set / permission denied.
2. **Public enquiry submission:**
   - Submitting `/contact#enquiry-form` inserts a row into `public.enquiries` with `status = 'new'`.
   - Attempting to submit `status = 'completed'` or `admin_notes = 'x'` as `anon` is blocked by RLS and trigger.
   - Submitting 4 enquiries with the same phone number inside 60 minutes is blocked by the rate-limit trigger.
3. **Privilege escalation test:**
   - A standard non-admin user (`role = 'user'`) signing in at `/admin/login` is rejected and redirected back with an unauthorized notice.
   - Attempting `UPDATE profiles SET role = 'admin'` as a non-admin user fails with RLS/trigger error.
4. **Admin CRUD flows:**
   - Sign in at `/admin/login` with your provisioned admin account → lands on `/admin/dashboard` with real DB counts.
   - `/admin/services`: add/edit a service, upload a service image to `service-images`, update price + SEO title/description, toggle `published`, delete test service.
   - `/admin/gallery`: upload 2+ images to `garage-gallery` (verify main + `thumbs/` WebP objects appear), reorder, edit metadata, toggle `published`, delete test images (verify storage objects are removed).
   - `/admin/enquiries`: search, filter, open enquiry, update status (`New → Contacted → In Progress → Completed`), test Call/WhatsApp links, export CSV.
   - `/admin/settings`: update real phone, WhatsApp, email, address, Maps URL, opening hours, and social links; verify save persists on reload.

---

## 8. Deploying to Vercel (Free Tier)

1. Push the repository to GitHub (verify `.env` is not tracked).
2. Import the repository in **Vercel** (`Framework Preset: Astro`, `Build Command: npm run build`, `Output Directory: dist`).
3. Add Vercel Environment Variables:
   - `PUBLIC_SUPABASE_URL`
   - `PUBLIC_SUPABASE_ANON_KEY`
   - `PUBLIC_SITE_URL` (your production URL, no trailing slash)
4. Deploy.
5. After editing static SEO metadata, adding a new service slug, or changing business settings in `/admin`, trigger a Vercel **Redeploy** (or configure a Vercel Deploy Hook) so static HTML pages reflect the latest database state.
6. Update the `Sitemap:` line in [`public/robots.txt`](public/robots.txt) if you connect a custom domain.
