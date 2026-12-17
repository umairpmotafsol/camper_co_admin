/* Links to the public website. */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** The website's Pay your balance page with the reference filled in. Customers add their email and pay through Stripe. */
export const payLink = (reference: string) => `${SITE_URL}/pay?ref=${encodeURIComponent(reference)}`;

/** What an extension link shows the customer. */
export type ExtensionOffer = {
  id: string; reference: string; name: string; email: string; van: string;
  from: string; to: string; nightly: { day: string; price: number }[]; extra: number; owing: number; due: number; hireTotal: number;
};

/** The website's Extend your hire page for one offer. The backend will put a one-time token in the link
    and look the offer up; until then the offer itself travels in the link so the website can show it. */
export const extensionLink = (offer: ExtensionOffer) => {
  const json = JSON.stringify(offer);
  const token = btoa(String.fromCharCode(...new TextEncoder().encode(json))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${SITE_URL}/extend?offer=${token}`;
};
