"use client";

/* The hire desk's data, kept in this browser until camper_co_backend exists. Components read it
   with useDB(); every change goes through update() in actions.ts, which saves and re-renders. */

import { useSyncExternalStore } from "react";
import { seed } from "./seed";
import type { DB } from "./types";

const KEY = "ccadmin:db:v1";
let db: DB | null = null;
const listeners = new Set<() => void>();

function load(): DB {
  if (db) return db;
  try {
    const raw = localStorage.getItem(KEY);
    db = raw ? (JSON.parse(raw) as DB) : seed();
  } catch {
    db = seed();
  }
  return db;
}

export function update(change: (draft: DB) => void) {
  const next = structuredClone(load());
  change(next);
  db = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) { db = null; listener(); }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The whole store, or null while the page is being prerendered on the server. */
export function useDB(): DB | null {
  return useSyncExternalStore(subscribe, load, () => null);
}
