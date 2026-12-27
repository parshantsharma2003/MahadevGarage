# SEO.md — Local SEO & Google Search Console Guide

Local SEO setup and verification documentation for **Mahadev Mechanical Car Garage** (Near JK Garden, Gohana-Panipat Road, Gohana, Haryana, India).

---

## 1. Keyword Mapping (No Keyword Stuffing, No Doorway Pages)

| Page | Primary Local Keyword Focus |
| --- | --- |
| `/` | Car service in Gohana, car garage in Gohana, car mechanic near JK Garden |
| `/services` | Car service prices in Gohana, car repair menu |
| `/services/full-car-service` | Full car service in Gohana (`₹3,499` starting) |
| `/services/car-ac-service` | Car AC service in Gohana (`₹999` starting) |
| `/services/car-washing` | Car washing in Gohana (`₹150` starting) |
| `/services/car-detailing` | Car detailing in Gohana |
| `/services/engine-carbon-cleaning` | Engine carbon cleaning in Gohana |
| `/about` | Car garage in Gohana, independent workshop near JK Garden |
| `/gallery` | Workshop gallery in Gohana |
| `/contact` | Car mechanic near JK Garden, Gohana-Panipat Road |

All `/admin*` routes and `/404` are set to `noindex, nofollow, noarchive` and excluded from `sitemap-index.xml` and `robots.txt`.

---

## 2. Structured Data (JSON-LD)

- **Site-wide (`PublicLayout.astro`):** `AutoRepair` (`@type: AutoRepair`, `@id: <site>#autorepair`) with real business name, address, area served (`Gohana`, `Gohana-Panipat Road`, `Sonipat`), optional real `telephone` / `email` / `openingHoursSpecification` / `sameAs` (omitted when unset — zero fabricated data).
- **Inner pages (`Breadcrumbs.astro`):** `BreadcrumbList`.
- **Service landing pages (`services/[slug].astro`):** `Service` linked to `#autorepair` (with `Offer` price only when a numeric starting price is confirmed) **plus** `FAQPage` matching the visible Common Customer Questions accordion.

---

## 3. Google Search Console Verification

### Option A — HTML Meta Tag (Recommended)

1. Open [Google Search Console](https://search.google.com/search-console) and add a **URL prefix** property for your live production domain (e.g. `https://yourdomain.com`).
2. Choose **HTML tag** verification and copy only the `content="..."` token value.
3. Add it to your Vercel Environment Variables (and `.env` locally):
   ```env
   PUBLIC_GSC_VERIFICATION=<paste-token-here>
   PUBLIC_SITE_URL=https://yourdomain.com
   ```
4. Trigger a Vercel redeploy. [`SeoHead.astro`](src/components/SeoHead.astro) will automatically emit:
   ```html
   <meta name="google-site-verification" content="<token>" />
   ```
5. Click **Verify** in Google Search Console.

### Option B — DNS TXT Record (Domain Property)

1. Add a **Domain** property (`yourdomain.com`) in Google Search Console.
2. Add the provided `google-site-verification=...` TXT record in your domain registrar's DNS settings.
3. Verify after DNS propagation.

### Submit Sitemap

1. In Search Console, open **Sitemaps**.
2. Submit: `sitemap-index.xml`
3. Confirm it indexes the 10 public URLs and reports `0` `/admin` URLs.

---

## 4. Google Business Profile Alignment (High Local SEO Impact)

Once your live phone number and opening hours are confirmed:
1. Claim/create **Mahadev Mechanical Car Garage** on [Google Business Profile](https://business.google.com) with primary category **Auto repair shop** and secondary categories such as **Car wash** and **Auto air conditioning service**.
2. Ensure **NAP consistency** (Name, Address, Phone) matches `/admin/settings` **character for character**:
   - Name: `Mahadev Mechanical Car Garage`
   - Address: `Near JK Garden, Gohana-Panipat Road, Gohana, Haryana`
3. Paste the exact Google Maps URL, embed URL, opening hours, phone, WhatsApp, and Google Review link into `/admin/settings` and redeploy so `AutoRepair` JSON-LD includes `telephone`, `openingHoursSpecification`, and verified `sameAs` links automatically.
4. Upload real workshop photographs to `garage-gallery` and `service-images` to replace the clearly marked temporary placeholders.

---

## 5. Honest Remaining SEO Items (Require Owner Input)

These items intentionally remain blank until supplied by the business owner — **never fabricated**:
- **Confirmed custom domain:** Update `PUBLIC_SITE_URL` in Vercel and the `Sitemap:` URL in [`public/robots.txt`](public/robots.txt) from the default Vercel domain to the final domain.
- **Official phone number & WhatsApp:** Required for `telephone` schema, click-to-call conversion, and WhatsApp links.
- **Confirmed opening hours:** Required for `openingHoursSpecification` schema and Google Business Profile sync.
- **Genuine business photographs:** Replace temporary gallery preview images via `/admin/gallery` and `/admin/services`.
- **Verified Google Business Profile & reviews:** Add real `google_review` URL and genuine customer reviews via `/admin/settings`.
- **Live Search Console verification & Core Web Vitals field check:** Run after first production deployment.
