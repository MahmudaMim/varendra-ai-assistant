import { Link } from "react-router-dom";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-mist-100 p-6 text-center">
      <Logo className="h-14 w-14" />
      <h1 className="text-5xl font-bold text-forest-800">404</h1>
      <p className="text-charcoal-700/80">This page could not be found.</p>
      <div className="flex gap-2">
        <Button onClick={() => window.history.back()}>Go back</Button>
        <Link
          to="/"
          className="inline-flex h-10 items-center rounded-lg bg-forest-700 px-4 text-sm font-medium text-white shadow-sm hover:bg-forest-800"
        >
          Open the assistant
        </Link>
      </div>
    </div>
  );
}
