"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Field, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { login, type LoginState } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState<LoginState, FormData>(login, null);

  useEffect(() => {
    if (state && !state.ok) toast.error(state.message);
  }, [state]);

  return (
    <div className="w-full max-w-sm">
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
            <path d="M3 21V8l9-5 9 5v13" /><path d="M3 13h18" /><path d="M9 21v-5h6v5" />
          </svg>
        </div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">Hotel</h1>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to continue</p>
      </div>

      <form action={action} className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-sm">
        {next ? <input type="hidden" name="next" value={next} /> : null}

        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            autoFocus
            placeholder="you@hotel.local"
            required
          />
        </Field>

        <Field label="Password" htmlFor="password">
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            required
          />
        </Field>

        <SubmitButton className="w-full">Sign in</SubmitButton>
      </form>
    </div>
  );
}
