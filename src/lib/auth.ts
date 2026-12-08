"use client";

/* Staff passcode, as on the prototype's /staff page: set once (10+ characters), then used to sign
   in. This browser-only version keeps a SHA-256 hash locally; the backend will hold it for real. */

import { useSyncExternalStore } from "react";

const HASH_KEY = "ccadmin:passcode";
const SESSION_KEY = "ccadmin:session";
export const MIN_PASSCODE = 10;

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function hash(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("camperco:" + s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const hasPasscode = () => !!localStorage.getItem(HASH_KEY);

export async function setupPasscode(passcode: string) {
  if (passcode.length < MIN_PASSCODE) throw new Error(`Use at least ${MIN_PASSCODE} characters.`);
  if (hasPasscode()) throw new Error("A passcode is already set. Sign in instead.");
  localStorage.setItem(HASH_KEY, await hash(passcode));
  sessionStorage.setItem(SESSION_KEY, "1");
  emit();
}

export async function signIn(passcode: string) {
  if ((await hash(passcode)) !== localStorage.getItem(HASH_KEY)) throw new Error("That passcode isn't right. Check it and try again.");
  sessionStorage.setItem(SESSION_KEY, "1");
  emit();
}

export function signOut() {
  sessionStorage.removeItem(SESSION_KEY);
  emit();
}

export type Session = "signed-in" | "signed-out" | "setup";

function read(): Session {
  if (!hasPasscode()) return "setup";
  return sessionStorage.getItem(SESSION_KEY) ? "signed-in" : "signed-out";
}

/** null while prerendering on the server. */
export function useSession(): Session | null {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    read,
    () => null,
  );
}
