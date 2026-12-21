# B’anne Bakery

A website and pickup-order prototype for B’anne Bakery in San Jose’s Japantown. Built with browser JavaScript, CSS, and a Node API. No runtime npm dependencies.

## Open the demo

After deploying the project, open `/demo` on the same domain for a guided presentation. Add an item, use sample details at checkout, then open **Owner** from the footer and sign in with `banne-demo`. Sample orders, uploads, and published edits are private to the tab. The presentation uses browser storage and needs no email sender or database. Share the storefront homepage for browsing and keep the demo link for the walkthrough.

Open the separate `banne-bakery-preview.html` file in a browser. It runs without a server. The owner password is `banne-demo`. Use sample contact details. Drafts and demo orders stay in that browser.

For the full app, open a terminal in this folder and run `npm run dev` with Node 22 or later, then visit `http://localhost:4173`. Local development uses files under `.banne-data/` and offers the same demo password unless you set `OWNER_PASSWORD`. This version exercises the server, password session, photo uploads, and order handling. Demo emails are visible under Owner → Incoming orders.

## Events and catering orders

`/events` lists upcoming events (past dates hide themselves) and explains catering. Each catering order made in the editor's
Catering orders tab gets a private page at `/order-status?code=XXXXXXXX` showing the client their items, quantities, status and
a message from the bakery. The order list is never sent with the public site content: `/api/order-status` returns one order
for one code. In demo mode, orders live in the publishing browser, apart from the built-in example (`?code=EXAMPLE`).

## Google reviews

The editor's Reviews tab shows B'anne's Google rating, review count and newest reviews. Set `GOOGLE_PLACES_API_KEY`
(a Google Cloud key with the Places API (New) enabled) in Vercel and the tab checks Google every few minutes; the server
caches results for 10 minutes. `GOOGLE_PLACE_ID` is optional; without it the listing is looked up once by name and address.
Without a key the tab shows a dated snapshot of the listing. Google's API returns at most five reviews per request.

## Website editor (/dashboard)

Open `/dashboard` (also linked as **Owner** in the footer) to change the site without code: home page text and slideshow, videos, the full menu (names, prices, descriptions, sold out), the Our story page, opening and special hours, the Visit page, and business details such as phone and the online ordering link. Press **Save changes** and the site updates straight away.

- **Demo mode (current default on Vercel):** no server storage. Publishing saves to the visitor's own browser (localStorage for content, IndexedDB for uploaded photos and videos), and that browser's view of the site shows the published version. Everyone else sees the defaults in `public/seed.js`. Set `SITE_STORAGE=blob` to publish for everyone instead.
- With `SITE_STORAGE=blob`, content is saved to `site/content.json` in the project's Vercel Blob store (`BLOB_READ_WRITE_TOKEN`). Photos and videos upload from the browser straight to the same store. Photos are scaled to 2,200 px WebP before upload. Video covers are taken from the clip automatically.
- Set `OWNER_PASSWORD` in Vercel to turn the editor on. `SESSION_SECRET` is optional when Blob is connected.
- Locally (`npm run dev`), content and uploads are kept under `.banne-data/` and the password is `banne-demo` unless `OWNER_PASSWORD` is set.
- Anything not saved yet falls back to the defaults in `public/seed.js`.

## Vercel setup

Use the Studio 1801 team and the project name `banne-bakery`. Import this folder as the project root. The included configuration sets Framework Preset to Other, Build Command to `npm run build`, and Output Directory to `dist`. Select Node.js 24.x. Vercel serves the `api/index.js` function alongside the generated public pages.

Add the following environment variables to enable the owner editor and orders on Vercel.

| Variable | Purpose |
| --- | --- |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Read and write token |
| `DATA_NAMESPACE` | Set distinct values for preview and production, such as `banne-preview` and `banne-production` |
| `OWNER_PASSWORD` | Steve’s private owner password. Use a new password for hosted deployments |
| `SESSION_SECRET` | A randomly generated secret of at least 32 bytes, kept server-side |
| `ORDER_MODE` | Leave at `demo` for the review build. Use `live` only once pickup and email details are confirmed |
| `RESEND_API_KEY` | Resend API key for live delivery |
| `ORDER_FROM_EMAIL` | Sender address on a verified Resend domain |
| `STEVE_ORDER_EMAIL` | Confirmed order inbox |

The server stores an order before attempting delivery. An email that cannot be sent stays pending in the owner inbox. Owners can retry an email there within 23 hours of order creation. Pay-at-pickup orders do not collect payment details. The subtotal excludes applicable taxes.

Publishing in the owner editor updates the content for that environment. A review deployment with its own namespace keeps drafts, orders, and published changes apart from production.

## Bakery details used

- [B’anne Bakery](https://www.bannebakery.com/) supplied the logo, color palette, and bakery photos.
- [Official menu](https://www.bannebakery.com/menus/) supplied Bread, Pastries & Cookies, Lunch, and Drinks, plus product names and prices.
- [SpotOn storefront](https://order.spoton.com/so-banne-bakery-24688/san-jose-ca/BL-8969-7892-685F/) supplied real item photos and current listed prices when a matching item differed from the menu PDFs. The demo combines these sources. Items with an unconfirmed price can show “Price to confirm.” Items without a verified photo show “Photo coming soon.”
- [Contact page](https://www.bannebakery.com/contact/) supplied the location, regular hours, phone, and Instagram. The [bakery holiday notice](https://www.bannebakery.com/wp-content/uploads/banne-japantown-holiday-hours-compact.png) supplied the December 23 opening and December 25 to 27 closures.
- The footer links to the bakery’s current privacy policy and terms. Review the privacy and terms links against this checkout before launch.

## Steve’s confirmation before live ordering

Confirm which items he wants to offer online, pickup times and order lead times, pickup versus delivery, custom and cake orders, pay-at-pickup, the primary order inbox, who maintains the site, and how this site fits alongside his existing domain and SpotOn storefront. The demo offers 30-minute pickup slots during published opening hours up to 14 days ahead. The owner can edit weekly or special hours. SpotOn synchronization and online card payments are outside the demo.
