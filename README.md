# The Camper Co · Hire desk

The staff admin panel for The Camper Co. Built with Next.js 16 (App Router, Cache Components) and React 19, with plain CSS in the same cream-and-orange theme as the public site (`camper_co`).

## Running it

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npx next start -p 3200
```

Optional: set `NEXT_PUBLIC_SITE_URL` to the public site's address for the "View public website" link. It defaults to `http://localhost:3000`.

The first visit asks you to create a staff passcode (10+ characters). After that, `/login` signs you in, and every other page redirects to `/login` until you do.

## What's in it

| Area | Pages | What staff can do |
| --- | --- | --- |
| Dashboard | `/` | Today's figures, new website requests (confirm or cancel), upcoming hires with ID/payment/readiness, documents and balances to chase, hires out now, CSV export |
| Bookings | `/bookings`, `/bookings/new`, `/bookings/[ref]` | Filter by stage, search, export. Take phone bookings (clash-checked against bookings and blocked dates). For a booking: confirm/cancel/reopen, a pre-collection checklist, record a licence check, request the balance, record payments, mark requested payments received, take or refund the deposit, and keep notes |
| Hire agreement | `/bookings/[ref]/agreement` | Generate, mark as sent, mark as signed, print or save as PDF |
| Damage sheet | `/bookings/[ref]/damage` | Collection and return checks: mileage, fuel, cleanliness, 8 exterior panels, 10 interior items, photos, sign-off, print |
| Customers | `/customers`, `/customers/new`, `/customers/[id]` | Filter by ID status, search, export, add, edit, and see bookings, payments, documents and notes, with a "New booking" shortcut |
| Enquiries | `/enquiries` | Contact-form messages: mark as handled or reopen, export |
| Vehicles | `/vehicles`, `/vehicles/new`, `/vehicles/[slug]` | Filter by status, add a van, and edit its details, prices, website text, photo and blocked dates |
| Availability | `/availability` | Month grid of the whole fleet: block or release days, clear a month's blocks, and open a booking from a booked day |
| Payments | `/payments` | Monthly figures, received/pending filter, record a payment, mark received, export a statement |
| Documents | `/documents` | Review uploads (verify or reject), see missing required documents, request them, and filter to one customer with `?customer=` |

## Code map

- `src/lib/types.ts`: the record shapes (vehicle, customer, booking, payment, document, enquiry).
- `src/lib/store.ts`: the data store. **For now it is `localStorage`**, seeded from `src/lib/seed.ts` on first run.
- `src/lib/actions.ts`: every change the UI makes. These are the functions the backend (`camper_co_backend`) will replace with API calls.
- `src/lib/derive.ts`: facts computed from the records: money owed, hire stage, ID status, readiness, vehicle status.
- `src/lib/auth.ts`: the passcode gate. It is a browser-side placeholder until the backend owns sessions.
- `src/components/`: Shell (sidebar and sign-in gate), shared UI, and the payment, customer, vehicle and calendar pieces.

Rules shared with the public site:
- Booking references are `TC-` plus 6 characters.
- Drivers must be 21–79.
- A £25 extra-driver fee and a £150 pet deposit apply.

## Before going live

- The data is sample data held in each browser. The admin and the public site don't share data yet: bookings made on the website only show up here once both apps talk to the backend.
- The passcode and session are client-side only. Real authentication must move to the backend.
- Document files and damage-sheet photos store names only; uploads need backend storage.
