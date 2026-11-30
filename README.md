# Roast & Crumb Cafe POS — Modular Web Package

## Included Files
- `index.html` — Main HTML layout for Customer Menu/Orders/Bill, Public Invoice & Star Feedback, Waiter Board, and Admin POS.
- `style.css` — Custom styling, glassmorphism topbar/cards, safe-area padding, and print rules.
- `core-customer.js` — Firebase Realtime Database sync, table QR verification, customer menu, cart, and group ordering.
- `admin-panel.js` — Admin PIN gate, GST ON/OFF toggle, Anytime UPI switcher, Menu manager, Customer CRM, and QR Studio.
- `invoice-whatsapp.js` — Public E-Bill view, 1–5 star feedback submission, automatic UPI notification matching, and WhatsApp bridge queue.

## Quick Hosting (GitHub Pages)
1. Upload all 5 code files (`index.html`, `style.css`, `core-customer.js`, `admin-panel.js`, `invoice-whatsapp.js`) to the root of a public GitHub repository.
2. Open **Settings → Pages** and select **Branch: `main` (`/root`)**.
3. Access your views:
   - **Customer Menu**: `https://<username>.github.io/<repo>/?t=<TABLE_TOKEN>`
   - **Admin POS**: `https://<username>.github.io/<repo>/?admin=1` (Default PIN: `1234`)
   - **Waiter Board**: `https://<username>.github.io/<repo>/?waiter=1`
