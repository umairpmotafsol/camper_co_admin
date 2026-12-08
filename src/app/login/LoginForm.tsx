"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MIN_PASSCODE, setupPasscode, signIn, useSession } from "@/lib/auth";
import { Field } from "@/components/ui";

/** First visit: create the team passcode. After that: sign in with it. */
export function LoginForm() {
  const session = useSession();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session === "signed-in") router.replace("/");
  }, [session, router]);

  if (!session || session === "signed-in") return <p className="loading" style={{ padding: 40 }}>Loading…</p>;
  const setup = session === "setup";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (setup) {
      if (code.length < MIN_PASSCODE) return setError(`Use at least ${MIN_PASSCODE} characters.`);
      if (code !== confirm) return setError("The two passcodes don't match.");
    }
    setBusy(true);
    try {
      await (setup ? setupPasscode(code) : signIn(code));
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <form className="panel sticker form" onSubmit={submit} noValidate>
        <div>
          <Image src="/logo.webp" alt="The Camper Co" width={150} height={40} priority />
          <h1>{setup ? "Create a staff passcode" : "Sign in to the hire desk"}</h1>
          <p className="muted">
            {setup
              ? "This protects customer bookings and documents. Choose something long and memorable, and share it only with the team."
              : "Enter the team passcode."}
          </p>
        </div>
        <Field id="code" label={setup ? "New staff passcode" : "Staff passcode"} help={setup ? `At least ${MIN_PASSCODE} characters.` : undefined}>
          <input id="code" className="input" type="password" autoComplete={setup ? "new-password" : "current-password"} value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
        </Field>
        {setup && (
          <Field id="confirm" label="Confirm passcode">
            <input id="confirm" className="input" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? <span className="spinner" aria-hidden="true" /> : null}
          {setup ? "Save passcode and sign in" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
