# The Camper Co · Admin

The admin panel for The Camper Co. Built with Next.js 16 (App Router, Cache Components) and React 19, with plain CSS in the same cream-and-orange theme as the public site (`camper_co`).

## Running it

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npx next start -p 3200
```

Set `NEXT_PUBLIC_SITE_URL` to the public site's address. It is used for the "View public website" link and the customer payment links ("Copy payment link" on a booking). It defaults to `http://localhost:3000`.

The admin signs in at `/login` with an email and password kept in environment variables. Copy `.env.example` to `.env.local` and set:

| Variable | What it is |
|---|---|
| `ADMIN_EMAIL` | The admin's sign-in email |
| `ADMIN_PASSWORD` | The admin's password |
| `SESSION_SECRET` | A long random string that signs the session cookie. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. Changing it signs the admin out everywhere |

Restart the server after changing them. On Vercel, add the same three under Project Settings → Environment Variables and redeploy. Never commit `.env.local`.

The server checks the email and password, then sets an `httpOnly` session cookie that lasts 7 days. `src/proxy.ts` sends anyone without a valid session to `/login`, then back to the page they wanted.

## What's in it

| Area | Pages | What the admin can do |
| --- | --- | --- |
| Dashboard | `/` | Today's figures, new website requests (confirm or cancel), customers waiting on documents, CSV export of upcoming hires |
| Bookings | `/bookings`, `/bookings/new`, `/bookings/[ref]` | Filter by stage, search, export. Take phone bookings (clash-checked against bookings and blocked dates). For a booking: confirm/cancel/reopen, a pre-collection checklist, record a licence check, request the balance, record payments, copy the customer's online payment link, mark requested payments received, take or refund the deposit, and keep notes |
| Hire agreement | `/bookings/[ref]/agreement` | Generate, mark as sent, mark as signed, print or save as PDF |
| Damage sheet | `/bookings/[ref]/damage` | Collection and return checks: mileage, fuel, cleanliness, 8 exterior panels, 10 interior items, photos, sign-off, print |
| Customers & payments | `/customers`, `/customers/new`, `/customers/[id]` | One list of customers with their ID status and payment status (Paid / Part paid / Unpaid, balance due on upcoming and current hires). Monthly money figures, filter by balance due, paid or ID status, search, record a payment, export customers or a payment statement, add, edit. A customer shows their bookings, payments (mark requested ones received), documents and notes, with a "New booking" shortcut. `/payments` redirects here |
| Notifications | bell at the top right, `/notifications` | Overdue balances (unpaid 14 days before pick-up), new document uploads, booking requests and enquiries. The bell shows the newest 5; "View all" opens the full list (not in the sidebar). Mark one or all as read to clear them |
| Enquiries | `/enquiries` | Contact-form messages: mark as handled or reopen, export |
| Vehicles | `/vehicles`, `/vehicles/new`, `/vehicles/[slug]` | Filter by status, add a van, and edit its details, prices, website text, photo and blocked dates |
| Availability | `/availability` | Month grid of the whole fleet: block or release days, clear a month's blocks, and open a booking from a booked day |
| Documents | `/documents` | Review uploads (verify or reject), see missing required documents, request them, and filter to one customer with `?customer=` |

## Code map

- `src/lib/types.ts`: the record shapes (vehicle, customer, booking, payment, document, enquiry).
- `src/lib/store.ts`: the data store. **For now it is `localStorage`**, seeded from `src/lib/seed.ts` on first run.
- `src/lib/actions.ts`: every change the UI makes. These are the functions the backend (`camper_co_backend`) will replace with API calls.
- `src/lib/derive.ts`: facts computed from the records: money owed, hire stage, ID status, readiness, vehicle status.
- `src/lib/session.ts`, `src/app/login/actions.ts`, `src/proxy.ts`: sign-in against the environment variables, the signed session cookie, and the redirect to `/login`.
- `src/components/`: Shell (sidebar and sign-in gate), shared UI, and the payment, customer, vehicle and calendar pieces.

Rules shared with the public site:
- Booking references are `TC-` plus 6 characters.
- Drivers must be 21–79.
- A £25 extra-driver fee and a £150 pet deposit apply.

## Before going live

- The data is sample data held in each browser. The admin and the public site don't share data yet: bookings made on the website only show up here once both apps talk to the backend.
- There is one admin account, set by environment variables. Several admins with their own logins would need the backend.
- Document files and damage-sheet photos store names only; uploads need backend storage.
