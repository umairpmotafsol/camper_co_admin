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
| Dashboard | `/` | Four figures that jump to their lists: **Currently out**, **Upcoming hires**, **Overdue ID** and **Overdue payments** (overdue = pick-up within 30 days, `OVERDUE_DAYS` in `src/lib/notifications.ts`). Lists: Currently out (back date, payment, Out sheet / In sheet buttons), Upcoming hires (7 / 14 / 30 / 60 days / All, 7 by default, with payment, documents, Hire agreement and Out sheet), Overdue ID, Overdue payments and Refunds pending. CSV export of upcoming hires |
| Bookings | `/bookings`, `/bookings/new`, `/bookings/[ref]` | Filter by stage, search, export. Take phone bookings (clash-checked against bookings and blocked dates). Website bookings arrive already confirmed; there is no approval step. For a booking: cancel or restore (only if the dates are still free), a pre-collection checklist, record a licence check, request the balance, record payments, copy the customer's online payment link, mark requested payments received, take or refund the deposit, and keep notes |
| Hire agreement | `/bookings/[ref]/agreement` | A digital agreement with a signing pad on the hirer's signature line: the hirer ticks to accept, signs (finger, stylus, mouse or a USB pen pad) and presses Done; the signature, both names and the charges at signing are saved to the booking. Cancel a signature to sign again; print or save as PDF |
| Out & in sheets | `/bookings/[ref]/damage?sheet=out\|in` | The **out sheet** (vehicle going out) and **in sheet** (vehicle coming in): mileage, fuel, cleanliness, 8 exterior panels, 10 interior items, 12 fixed photo angles (the same on both, so each pair can be compared; the in sheet shows the out photo as a guide), close-ups, and the customer's signature on the pad. Save progress before signing; a signed sheet is locked until the signature is cancelled |
| Damage report | `/bookings/[ref]/report` | After the return: out against in (what got worse), photo pairs side by side, the **AI damage check** (findings with confidence; add each to the charges at an editable price or dismiss), suggested fuel and cleaning charges, manual charges, then **settle**: charges come out of a held deposit, the rest is refunded, and anything more is requested with a payment link. The customer is emailed the report (`emails` kind `charges`) |
| Customers & payments | `/customers`, `/customers/new`, `/customers/[id]` | One list of customers with their ID status and payment status (Paid / Part paid / Unpaid, balance due on upcoming and current hires). Monthly money figures, filter by balance due, paid or ID status, search, record a payment, export customers or a payment statement, add, edit. A customer shows their bookings, payments (mark requested ones received), documents and notes, with a "New booking" shortcut. `/payments` redirects here |
| Notifications | bell at the top right, `/notifications` | Overdue balances (unpaid 14 days before pick-up), new document uploads, new website bookings (last 7 days) and enquiries. The bell shows the newest 5; "View all" opens the full list (not in the sidebar). Mark one or all as read to clear them |
| Enquiries | `/enquiries` | Contact-form messages: mark as handled or reopen, export |
| Vehicles | `/vehicles`, `/vehicles/new`, `/vehicles/[slug]` | Filter by status, add a van, and edit its details, prices, website text, photo and blocked dates. Each vehicle has **Prices by date**: a calendar showing every night's price; select dates (tap, shift-tap for a run, whole month, Fri & Sat nights) and set a price or go back to the standard price. New bookings add up each night's price (`booking.nightly`); existing bookings keep theirs |
| Availability | `/availability` | Month grid of the whole fleet: block or release days, clear a month's blocks, and open a booking from a booked day |
| Documents | `/documents` | One row per customer (their key booking, a tag per document, overall status), filtered by To review / Missing / All verified. Opening a customer (`?customer=`) shows each of their documents as a card to verify, reject or request, plus their bookings |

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


## Signed paperwork emails

Signing creates `booking.emails` entries with status `waiting`. The hire agreement and the collection damage sheet go together in **one** email once both are signed. The return damage sheet goes on its own. Cancelling a signature withdraws a waiting email. The backend should render the signed documents as PDFs, email them, and set `status: "sent"` and `sentAt`.

## AI damage check (backend)

`src/lib/inspection.ts` `sampleAiCheck()` stands in for the model. The backend should send each out/in photo pair (`DamageSheet.shots`, keyed by the angles in `PHOTO_ANGLES`) to the AI model and return `Finding[]` (area, angle, title, severity, confidence 0–1, suggested £) in the same shape. `runAiCheck()` keeps decisions already made.

## Extending a hire

On a booking that's upcoming or on hire, **Extend hire** picks a new return date. The extra nights are priced from the vehicle's date prices and checked against other hires and blocked dates. Sending creates `booking.extensions` (status `sent`), holds the extra nights, and queues an `extension_offer` email with the website link (`extensionLink()` in `src/lib/site.ts`). On the website, `/extend` shows the offer; the customer ticks, signs and pays the extra nights plus anything owing through Stripe. The backend then calls `completeExtension()`: the return date and nightly prices change, the payment is recorded (kind `Extension`), the old agreement moves to `agreementHistory`, and the new one carries the online signature and is emailed (`extension`). Until the backend exists, the website can't tell the admin, so the booking page has a **Demo: customer signs and pays** button. The link currently carries the offer itself; the backend should use a one-time token instead.

## Cancelling and account credit

**Cancel booking** (upcoming hires) offers **Cancel, no refund** or **Cancel and add credit to the customer's account**, with the credit amount adjustable up to what was paid. Cancelling frees the dates, withdraws waiting payment links and extensions, records `booking.cancellation`, and queues a `cancellation` email. Credit is a ledger (`db.credits`, one entry per change; `creditOf()` sums it), shown on the customer's **Credit** tab where it can also be added or taken away by hand with a reason. **New booking** asks to apply a chosen customer's credit, and a booking with a balance offers **Apply credit**. Used credit is a payment with method `Account credit`. Restoring a cancelled booking takes its credit back, and isn't allowed once that credit has been spent.

## Prep

`/prep` lists vans by prep state. Saving a booking's **in sheet** marks its van **Dirty** (`vehicle.prep`). Open a van (`/prep/[slug]`) and tick each job in `PREP_ITEMS` (`src/lib/prep.ts`; change the list there). When every job is ticked the van becomes **Ready**; unticking one makes it dirty again, and a ready van can be marked dirty by hand. The sidebar shows how many are dirty, and the Vehicles cards show Dirty or Ready. Prep never affects availability.

## Refund pending

Once a booking's in sheet is saved and its deposit is held, it is **Refund pending** (`refundPending()`): shown in the Bookings list (its own tab), on the booking page (**Compare & refund**), on the in sheet, and in the dashboard's **Refunds pending** panel. The damage report settles it three ways: **Full refund** (charges waived), **Refund minus deductions** (charges kept from the deposit, the rest refunded, anything more asked for) or **No refund** (the whole deposit kept; a note to the customer is required). The choice is stored as `assessment.outcome`.

## Phones

Tables with the `t-stack` class (dashboard lists, Bookings) turn into cards under 760px wide, using each cell's `data-label`, so nothing needs sideways scrolling. The out sheet (`?sheet=out`) and in sheet (`?sheet=in`) are separate pages with separate buttons.

### Phone layout

Under 1000px wide the sidebar is replaced by a top bar (menu button, search, bell) and a floating bottom tab bar (Dashboard, Bookings, Prep, More). Searching a booking reference opens it; anything else opens `/bookings?q=`. Under 760px the dashboard figures become a 2×2 grid of cards and booking lists use `BookingCard` (number plate and status, name and amount, van and dates, then the paperwork buttons) instead of tables. `/bookings?show=on_hire|upcoming|refund|returned|cancelled` opens a tab directly.

Every `table.t` becomes a stack of labelled cards under 760px: `TableLabels` (in the shell) copies each column heading onto its cells as `data-label`. Add `t-keep` to a table that must stay a table (the agreement's charges). Availability shows one van's month calendar on phones instead of the fleet grid. Checked at 360px: no page is wider than the screen.
