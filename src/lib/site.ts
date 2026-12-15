/* Links to the public website. */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** The website's Pay your balance page with the reference filled in. Customers add their email and pay through Stripe. */
export const payLink = (reference: string) => `${SITE_URL}/pay?ref=${encodeURIComponent(reference)}`;
