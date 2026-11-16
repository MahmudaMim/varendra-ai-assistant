import type { ReactNode } from "react";

import { Logo } from "@/components/Logo";

/** Centered card layout used by the admin login page. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-forest-900 p-4">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(21,115,76,0.35),transparent_60%)]" />
      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo className="h-14 w-14" />
          <h1 className="mt-4 text-xl font-bold text-white">Varendra University</h1>
          <p className="text-sm text-white/70">AI Knowledge Assistant — Admin Panel</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white p-6 shadow-2xl">
          {children}
        </div>
      </div>
    </div>
  );
}
