"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_DAYS, adminConfig, createSessionToken, sameSecret } from "@/lib/session";

export type SignInState = { error?: string; email?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Only return to a page on this site. */
const safeNext = (from: unknown) => (typeof from === "string" && from.startsWith("/") && !from.startsWith("//") ? from : "/");

/** Checks the email and password against ADMIN_EMAIL and ADMIN_PASSWORD, then sets the session cookie. */
export async function signIn(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");

  if (!EMAIL_RE.test(email)) return { email, error: "Enter an email address like name@example.com." };
  if (!password) return { email, error: "Enter your password." };

  const config = adminConfig();
  if (!config) return { email, error: "Sign-in isn't set up yet. Add ADMIN_EMAIL, ADMIN_PASSWORD and SESSION_SECRET to the environment, then restart." };

  const ok = (await sameSecret(email, config.email, config.secret)) && (await sameSecret(password, config.password, config.secret));
  if (!ok) {
    await new Promise((r) => setTimeout(r, 600)); // slows down password guessing
    return { email, error: "That email or password isn't right. Check them and try again." };
  }

  (await cookies()).set(SESSION_COOKIE, await createSessionToken(config.email, config.secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
  redirect(safeNext(form.get("from")));
}

export async function signOut() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
