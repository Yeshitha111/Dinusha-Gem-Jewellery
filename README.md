# Dinusha Gem & Jewellery — Black & Gold Luxury Website

A responsive English-only jewellery catalogue and private owner dashboard, built with HTML, CSS, JavaScript and Supabase. The public storefront has WhatsApp enquiries (no online checkout), dynamic categories, product quick-view, approved customer reviews, cinematic animations and owner-managed website content.

## What's included

### Public website
- Black-and-gold luxury visual design with the existing DG monogram.
- Cinematic hero with a transparent navigation header that becomes a fixed black header on scroll.
- Animated floating gold-dust particles, gold shimmer buttons, reveal transitions and product hover effects. Respects the visitor's reduced-motion preference.
- Responsive collections and product grids.
- Dynamic category cards and filters, plus product-name search.
- Product quick-view popup with one photo, details, availability and WhatsApp enquiry.
- Featured pieces, Why Choose Us, About, customer reviews and contact sections.
- Customer review submission; new reviews remain pending until the owner approves them.
- English-only content and contact details loaded from the owner dashboard.

### Private owner dashboard (`admin.html`)
- Owner email/password login through Supabase Auth. There is no public registration.
- Add, edit, hide, reserve, mark sold out and delete products. Upload one image per product.
- Mark products as featured.
- Create, rename, image-update and delete categories. A category with products assigned to it cannot be deleted until those products are moved or removed.
- Approve, unpublish, edit and delete customer reviews. Add owner-managed testimonials.
- Edit WhatsApp number, phone, email, address, opening hours, social links, business name, hero wording and About wording.
- Upload and remove hero, About, promotional and optional logo images. Category images are managed with their categories.

## Required setup

The supplied ZIP does not contain your Supabase project URL or public key. Those values are intentionally left blank in `supabase-config.js`; until you add them and run the SQL setup, the owner dashboard cannot log in and the live product data will not load.

1. Create a Supabase project at [supabase.com](https://supabase.com/).
2. In Supabase **SQL Editor**, run the complete updated `supabase-setup.sql`. It is designed to upgrade the original project and preserve existing products and the existing WhatsApp setting. It creates the new dynamic category, review and site-media tables, and adds product availability/featured fields.
3. In Supabase **Authentication → Providers / Sign-in**, keep Email enabled.
4. In Supabase **Authentication → Settings**, disable public sign-ups.
5. In Supabase **Authentication → Users**, manually create the single owner account. The dashboard is intended for one owner; do not create public or staff accounts.
6. In **Project Settings → API**, copy the Project URL and the `anon` / publishable public key.
7. Paste those values into `supabase-config.js`:

   ```js
   window.DINUSHA_SUPABASE_URL = "https://YOUR-PROJECT.supabase.co";
   window.DINUSHA_SUPABASE_ANON_KEY = "YOUR-ANON-PUBLIC-KEY";
   ```

8. Deploy the complete folder to a static host such as Cloudflare Pages or Netlify. Use no build command and set the output directory to the project root.
9. Open `https://YOUR-DOMAIN/admin.html`, sign in with the owner account, add products, review categories, and update store settings.

## Existing project compatibility

The original project already used Supabase tables named `products` and `store_settings`, and a storage bucket named `product-images`. The new SQL keeps those names, removes the old hard-coded category check, seeds the four original categories, and adds new capabilities without dropping existing products. Back up your Supabase project before applying any database migration.

## Security notes

- Never put a Supabase `service_role` or secret key in browser code. Only the anon/publishable key belongs in `supabase-config.js`.
- Keep public sign-ups disabled and create only the owner's Supabase user. Authenticated users can manage the store under the included Row Level Security policies.
- Public visitors can read the catalogue, site settings, website images and approved reviews. They can submit only pending reviews.
- The image bucket accepts JPG, PNG and WebP images up to 5 MB.
- The site uses Google Fonts, the Supabase JavaScript CDN and externally hosted fallback photography. A live deployment therefore needs an internet connection.
- WhatsApp links use the business number saved in Store Settings. The initial fallback number is the one present in the original project: `94779324482`.
- Use only product images and customer testimonials that the business has permission to publish. Do not claim a gemstone is natural, certified or from a particular origin unless verified.

## Project files

- `index.html` — public storefront
- `style.css` — public luxury design and animations
- `script.js` — storefront data, filters, quick view, reviews and animations
- `admin.html` — private owner dashboard
- `admin.css` — owner dashboard design
- `admin.js` — owner dashboard functionality
- `supabase-config.js` — Supabase project URL and anon key (blank until configured)
- `supabase-setup.sql` — database migration, Row Level Security and image storage policies
