# DEPLOYMENT.md — GitHub, Supabase & Vercel Deployment Guide

Deployment guide for **Mahadev Mechanical Car Garage** using the **free Vercel deployment domain (`*.vercel.app`)** initially.

---

## 1. Prerequisites

- Free [GitHub](https://github.com) account.
- Free [Supabase](https://supabase.com) project configured per **[SETUP.md](SETUP.md)**.
- Free [Vercel](https://vercel.com) account connected to GitHub.

---

## 2. Production Supabase Setup

1. Create a production Supabase project in the nearest region (`ap-south-1` Mumbai recommended).
2. Disable public sign-ups under **Authentication → Providers → Email**.
3. Run the numbered SQL migrations in **SQL Editor** in exact order:
   - [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql)
   - [`supabase/migrations/002_rls_and_storage.sql`](supabase/migrations/002_rls_and_storage.sql)
   - [`supabase/migrations/003_seed_data.sql`](supabase/migrations/003_seed_data.sql)
4. Verify Storage buckets exist: **`garage-gallery`** and **`service-images`** (both public-read, admin-only write, 5 MB max).
5. Bootstrap the first admin account using [`scripts/provision-admin.mjs`](scripts/provision-admin.mjs) or SQL Editor (see [SETUP.md](SETUP.md#4-bootstrap-the-first-administrator-account)).
6. Copy **Project URL** and **`anon` public key** from **Project Settings → API**.

---

## 3. Push Code to GitHub

From the project root:

```powershell
git init
git add .
git status   # Confirm .env is NOT listed!
git commit -m "Initial production release - Mahadev Mechanical Car Garage"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

Before pushing, verify `.env` is ignored by `.gitignore` and no `SUPABASE_SERVICE_ROLE_KEY` appears anywhere in committed files.

---

## 4. Deploy to Vercel (Free Tier)

1. Sign in to [Vercel](https://vercel.com) → **Add New → Project**.
2. Import your GitHub repository.
3. Confirm build settings (auto-detected from Astro + [`vercel.json`](vercel.json)):
   - **Framework Preset:** `Astro`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Add **Production Environment Variables** under **Settings → Environment Variables**:

   | Name | Value | Notes |
   | --- | --- | --- |
   | `PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` | Public project URL |
   | `PUBLIC_SUPABASE_ANON_KEY` | `<your-anon-public-key>` | Safe only with RLS enabled |
   | `PUBLIC_SITE_URL` | `https://<your-app>.vercel.app` | Update after first deploy URL is assigned |
   | `PUBLIC_GSC_VERIFICATION` | `<optional-token>` | Add when verifying Google Search Console |

   **Never** add `SUPABASE_SERVICE_ROLE_KEY` to Vercel frontend environment variables.

5. Click **Deploy**.
6. Once Vercel assigns your free `https://<your-app>.vercel.app` domain:
   - Update `PUBLIC_SITE_URL` in Vercel to match that exact URL (no trailing slash).
   - Update the `Sitemap:` line in [`public/robots.txt`](public/robots.txt) if the generated subdomain differs from `mahadev-garage.vercel.app`, commit, and push.
   - Add your Vercel URL to Supabase **Authentication → URL Configuration → Site URL** (`https://mahadevgarage.vercel.app`) and add both `/admin/callback` and `/admin/login` for production (`https://mahadevgarage.vercel.app/admin/callback`, `https://mahadevgarage.vercel.app/admin/login`) and local Astro dev (`http://localhost:4321/admin/callback`, `http://localhost:4321/admin/login`) under **Redirect URLs**.
   - Trigger one **Redeploy** so canonical URLs, `sitemap-index.xml`, Open Graph tags, and JSON-LD all use the live production origin.

---

## 5. Configure Business Details & Content

1. Sign in at `https://<your-app>.vercel.app/admin/login`.
2. Open **`/admin/settings`** and enter the real phone number, WhatsApp number, email, opening hours, Google Maps URL (and optional embed URL), social links, and Google Review link.
3. Replace temporary gallery preview images by uploading real workshop photographs in **`/admin/gallery`** and service photos in **`/admin/services`**.
4. Trigger a Vercel **Redeploy** (from **Deployments → Redeploy**) so static HTML pages regenerate with the latest DB content, prices, contact details, and SEO tags.

> **Optional automation:** Create a Vercel **Deploy Hook** in **Project Settings → Git → Deploy Hooks** for one-click static rebuilds after editing prices or settings.

---

## 6. Post-Deployment Live Verification Checklist

Do not consider deployment complete until every check below passes on the **actual live `https://<your-app>.vercel.app` URL**:

- [ ] Homepage, `/about`, `/services`, all 5 `/services/*` pages, `/gallery`, `/contact` return HTTP `200`.
- [ ] HTTP security headers present (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`).
- [ ] `/admin/dashboard` returns `X-Robots-Tag: noindex, nofollow, noarchive` and redirects unauthenticated visitors to `/admin/login`.
- [ ] Submitting `/contact#enquiry-form` creates a `status = 'new'` row in `enquiries` and is NOT readable via `anon` key.
- [ ] Admin login, service CRUD + `service-images` upload, gallery multi-upload to `garage-gallery`, enquiry status updates (`New → Contacted → In Progress → Completed`), and settings save all succeed.
- [ ] Mobile viewport (`390×844`): hamburger menu opens cleanly, bottom mobile bar shows **Call / WhatsApp / Book Service** without covering content.
- [ ] Real Lighthouse / PageSpeed Insights run on the live URL confirms targets: **LCP ≤ 2.5s**, **INP ≤ 200ms**, **CLS ≤ 0.1**.
- [ ] `/sitemap-index.xml` and `/robots.txt` load cleanly and exclude `/admin`.
