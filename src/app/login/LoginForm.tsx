"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { Field } from "@/components/ui";
import { signIn, type SignInState } from "./actions";

/** Admin sign-in. The email and password are checked on the server against the environment. */
export function LoginForm() {
  const from = useSearchParams().get("from") ?? "/";
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, {});

  return (
    <main className="login">
      <form className="panel sticker form" action={action}>
        <div>
          <Image src="/logo.webp" alt="The Camper Co" width={150} height={40} priority />
          <h1>Admin sign in</h1>
          <p className="muted">Sign in with your admin email and password.</p>
        </div>
        <input type="hidden" name="from" value={from} />
        <Field id="email" label="Email">
          <input id="email" name="email" className="input" type="email" inputMode="email" autoComplete="username" defaultValue={state.email} key={state.email} required autoFocus />
        </Field>
        <Field id="password" label="Password">
          <input id="password" name="password" className="input" type="password" autoComplete="current-password" required />
        </Field>
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? <span className="spinner" aria-hidden="true" /> : null}
          Sign in
        </button>
      </form>
    </main>
  );
}
