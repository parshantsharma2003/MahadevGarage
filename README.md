# Mahadev Mechanical Car Garage

Production-ready website and protected admin dashboard for **Mahadev Mechanical Car Garage**, located near JK Garden, Gohana-Panipat Road, Gohana, Haryana, India.

## Technology Stack

- **Framework:** Astro (JavaScript only — no TypeScript)
- **Styling:** Tailwind CSS v4 with self-hosted `Archivo` and `IBM Plex Sans` fonts
- **Interactivity:** React islands only where needed (`EnquiryForm`, `GalleryGrid`, and `/admin` dashboard)
- **Backend / Database / Auth / Storage:** Supabase (PostgreSQL with Row Level Security, Supabase Auth, Supabase Storage)
- **Hosting:** Vercel (static HTML deployment on free tier)

## Project Structure

```
├── astro.config.mjs         # Static build, React, Sitemap, Tailwind Vite plugin
├── vercel.json              # Clean URLs, caching, security headers, noindex on /admin
├── .env.example             # Public environment variable template
├── supabase/
│   └── schema.sql           # Idempotent DB schema, triggers, RLS, Storage policies & seed data
├── public/
│   ├── favicon.svg
│   └── robots.txt
└── src/
    ├── assets/images/       # Authentic workshop photography (optimized to AVIF/WebP at build)
    ├── data/business.js     # Verified baseline info & core services (zero fake details)
    ├── lib/                 # Supabase client, public fetchers, validation, formatting, media
    ├── styles/global.css    # Design system tokens and utility classes
    ├── layouts/             # BaseLayout, PublicLayout, AdminLayout
    ├── components/          # Header, Footer, SeoHead, Breadcrumbs, ReviewsSection, React islands
    │   └── admin/           # AdminApp, AdminLogin, ServicesManager, GalleryManager, EnquiriesManager, SettingsManager
    └── pages/               # Public SEO pages + protected /admin portal + 404
```

## Quick Links

- Complete Supabase, Storage, RLS, and admin bootstrap instructions: **[SETUP.md](SETUP.md)**
- Numbered SQL migrations: [`supabase/migrations/`](supabase/migrations)
- Admin bootstrap script (CLI only): [`scripts/provision-admin.mjs`](scripts/provision-admin.mjs)

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
3. Start the local dev server:
   ```bash
   npm run dev
   ```
4. Build the production static site:
   ```bash
   npm run build
   ```
5. Preview the production build:
   ```bash
   npm run preview
   ```

> **Note:** The public site builds and renders cleanly even before Supabase credentials are added, using only the verified business location and actual services listed in `src/data/business.js`. Phone, WhatsApp, email, opening hours, and reviews stay empty until configured by the owner—no fake data is shown.

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `PUBLIC_SUPABASE_URL` | Yes (for live DB/Admin/Enquiries) | Supabase Project URL (`https://...supabase.co`) |
| `PUBLIC_SUPABASE_ANON_KEY` | Yes (for live DB/Admin/Enquiries) | Supabase public `anon` key (safe with RLS enabled) |
| `PUBLIC_SITE_URL` | Recommended | Canonical production URL without trailing slash (e.g. `https://yourdomain.com`) |

**Security rule:** Never add `SUPABASE_SERVICE_ROLE_KEY` to `.env`, Vercel frontend variables, or GitHub. This application intentionally never uses a service-role key in frontend code.

## Supabase Setup (Database, Auth & Storage)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run the numbered migrations in [`supabase/migrations/`](supabase/migrations) in order (`001_initial_schema.sql`, `002_rls_and_storage.sql`, `003_seed_data.sql`). See **[SETUP.md](SETUP.md)** for full details.
   - Creates `profiles`, `services`, `gallery`, `enquiries`, `business_settings`, and `customer_reviews`.
   - Enables Row Level Security on every table and prevents self-promotion to `role = 'admin'`.
   - Adds a database-level sanitization & anti-spam rate-limit trigger on `enquiries` (max 3 submissions per phone number per hour).
   - Creates public Storage buckets `garage-gallery` and `service-images` (JPEG/PNG/WebP/AVIF, max 5 MB) restricted to admin uploads/deletes.
   - Seeds the 5 real core services (`ON CONFLICT (slug) DO NOTHING`) and singleton `business_settings` row.
3. **Disable public registration:** In Supabase Dashboard → **Authentication** → **Providers** → **Email**, turn **off** "Allow new users to sign up".
4. **Provision the first admin user securely (CLI script — never commit the `service_role` key):**
   ```powershell
   $env:SUPABASE_URL="https://<project>.supabase.co"
   $env:SUPABASE_SERVICE_ROLE_KEY="<your-service-role-key>"
   $env:ADMIN_EMAIL="owner@yourdomain.com"
   $env:ADMIN_PASSWORD="<strong-12+-char-password>"
   node scripts/provision-admin.mjs
   ```
   Or create the user manually in **Authentication** → **Users** and insert their UUID into `public.admin_users`:
   ```sql
   INSERT INTO public.admin_users (user_id, email, role)
   VALUES ('<PASTE-USER-UUID-HERE>', 'owner@yourdomain.com', 'owner');
   ```
5. Copy **Project URL** and **anon public key** from **Project Settings** → **API** into `.env` (locally) and Vercel Environment Variables (in production).

## Admin Dashboard Routes

All admin routes are marked `noindex, nofollow` in both HTML and `vercel.json` HTTP headers, excluded from `robots.txt` and `sitemap-index.xml`, and redirect unauthenticated or non-admin users to `/admin/login`:

- `/admin/login` — Secure email/password login (no public registration).
- `/admin/dashboard` — Real database metrics (total/new/pending/completed enquiries, published services, gallery images) and recent enquiries table.
- `/admin/services` — Add/edit/delete services, update pricing, upload optimized service photos, toggle publish status, and edit `seo_title` / `seo_description`.
- `/admin/gallery` — Batch upload multiple photos (auto-resized to WebP main + thumbnail variants), edit title/alt/caption/category, reorder, toggle publish status, and delete storage objects.
- `/admin/enquiries` — Search, filter, inspect, update status (`New`, `Contacted`, `In Progress`, `Completed`, `Cancelled`), add notes, quick Call & WhatsApp actions, and safe CSV export.
- `/admin/settings` — Update business phone, WhatsApp, email, address, Google Maps URL/embed, Instagram/Facebook links, Google Review URL, opening hours, and verified reviews.

## Security Model Summary

- **Zero hardcoded credentials** and **no service-role key** in frontend code.
- **Public read access** only for `services` (`is_published = true`), `gallery_images` (`is_published = true`), `customer_reviews` (`is_published = true`), and `site_settings`.
- **Enquiries table** is strictly write-only for public visitors (`WITH CHECK (status = 'new' AND admin_notes = '')`). Visitors can never read, modify, or delete enquiries.
- **Spam protection:** honeypot field, minimum fill-time check, client cooldown, AND PostgreSQL `BEFORE INSERT` trigger enforcing phone format, control-character stripping, and rate-limiting per phone number.
- **HTTP security headers** (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag`) configured in `vercel.json`.

## Deploying to Vercel (Free Tier)

1. Push this repository to GitHub (confirm `.env` is ignored).
2. Import the repository in [Vercel](https://vercel.com).
3. Framework preset: **Astro** (build command: `npm run build`, output directory: `dist`).
4. Add environment variables: `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, and `PUBLIC_SITE_URL`.
5. Update `public/robots.txt` sitemap URL once a custom domain is attached.
6. After adding a new service slug or updating static SEO metadata/prices in `/admin`, trigger a redeploy in Vercel (or wire a Vercel Deploy Hook) to regenerate fresh static HTML files.
