"use client";
import { useActionState } from "react";
import Image from "next/image";
import { loginAction } from "@/app/(en)/admin/actions";

export function AdminLogin() {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <main lang="el" className="grid min-h-screen place-items-center bg-brand p-6">
      <form action={action} className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-2xl">
        <Image src="/brand/im-logo.jpg" alt="Innometrics" width={56} height={56} className="rounded-xl" />
        <h1 className="mt-6 font-display text-base font-bold uppercase tracking-[0.18em]">Admin</h1>
        <p className="mt-1 text-sm text-navy-900/60">Αιτήματα ξενοδοχείων</p>
        <label className="mt-8 block">
          <span className="field-label">Κωδικός</span>
          <input type="password" name="password" required autoFocus autoComplete="current-password" className="field" />
        </label>
        {state?.error && <p className="mt-3 text-sm text-red-600">{state.error}</p>}
        <button disabled={pending} className="btn-primary mt-6 w-full">
          {pending ? "…" : "Είσοδος"}
        </button>
      </form>
    </main>
  );
}
