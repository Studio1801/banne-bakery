# B’anne Bakery

A website and pickup-order prototype for B’anne Bakery in San Jose’s Japantown. Built with browser JavaScript, CSS, and a Node API. No runtime npm dependencies.

## Open the demo

After deploying the project, open `/demo` on the same domain for a guided presentation. Add an item, use sample details at checkout, then open **Owner** from the footer and sign in with `banne-demo`. Sample orders, uploads, and published edits are private to the tab. The presentation uses browser storage and needs no email sender or database. Share the storefront homepage for browsing and keep the demo link for the walkthrough.

Open the separate `banne-bakery-preview.html` file in a browser. It runs without a server. The owner password is `banne-demo`. Use sample contact details. Drafts and demo orders stay in that browser.

For the full app, open a terminal in this folder and run `npm run dev` with Node 22 or later, then visit `http://localhost:4173`. Local development uses files under `.banne-data/` and offers the same demo password unless you set `OWNER_PASSWORD`. This version exercises the server, password session, photo uploads, and order handling. Demo emails are visible under Owner → Incoming orders.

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
