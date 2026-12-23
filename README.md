# Dinusha Gem & Jewellery — website package

A responsive English/Sinhala luxury catalogue with WhatsApp enquiries and a Supabase-powered product dashboard.

## WhatsApp
The supplied business WhatsApp number **0779324482** is prefilled (international format `94779324482`). The owner can change it any time from Admin Dashboard → Store contact settings. The public site's WhatsApp buttons automatically use the saved number.

## What the dashboard does
Open `admin.html` to sign in. After Supabase setup, the owner can:
- Add and edit products in English and Sinhala
- Select Natural Gems, Gold Jewellery, Silver Jewellery or Gemstone Jewellery
- Set a price or leave it blank for "Price on request"
- Upload product photos (JPG, PNG, WebP; max 5 MB)
- Delete products
- Change the business WhatsApp number from the dashboard's Store contact settings section

Products, the WhatsApp contact number and photos are stored in Supabase and appear on the public catalogue. This is not a payment checkout; enquiries go to WhatsApp.

## One-time free setup (required for shared admin updates)
The website files alone cannot provide a secure shared admin dashboard. Connect a free Supabase project:

1. Create a project at https://supabase.com/ (choose the Free plan).
2. In Supabase → SQL Editor, run all the SQL in `supabase-setup.sql`.
3. In Supabase → Authentication → Providers / Sign-in, keep Email enabled.
4. In Supabase → Authentication → Settings, disable public sign-ups. Do not allow visitors to create accounts.
5. In Supabase → Authentication → Users, add the owner's email as a user and set a strong password. Do not share the password in chat.
6. In Project Settings → API, copy the Project URL and the `anon` / publishable public key.
7. Paste those two values into `supabase-config.js`. Never use the `service_role` or secret key in browser files.
8. Commit/upload all website files to your GitHub repository and deploy the repository with Cloudflare Pages:
   - Cloudflare dashboard → Workers & Pages → Create application → Pages → Connect to Git.
   - Select the repository.
   - Framework preset: None.
   - Build command: leave blank.
   - Build output directory: `/`.
   - Deploy.

Then open `https://YOUR-SITE.pages.dev/admin.html` and sign in with the owner account.

## Security notes
- The dashboard relies on Supabase Auth and Row Level Security. The SQL grants management access to authenticated users, so public sign-ups MUST remain disabled. Only create the owner's account yourself.
- The anon/public key is intended for browser use when RLS is enabled. Never publish a service-role or secret key.
- Keep the owner's login credentials private and enable strong password protection.
- Free services have quotas, fair-use limits and changing terms. Check current provider terms and usage limits before publishing.
- Use product photos that the business has permission to publish. Do not claim a gem is natural, certified or of a particular origin unless verified.

## Files
- `index.html` — public storefront
- `admin.html` — private dashboard sign-in and product editor
- `script.js` — public catalogue and WhatsApp links
- `admin.js` — dashboard logic
- `supabase-config.js` — paste Supabase URL and anon key here
- `supabase-setup.sql` — database and storage setup
- `style.css`, `admin.css` — design
