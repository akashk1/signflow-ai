import Link from "next/link";

/**
 * `account` only decides which link shows: Sign out for the owner, a sign-in link for demo visitors.
 * The middleware and routes do the real checks.
 */
export function SiteHeader({ account = "none" }: { account?: "owner" | "visitor" | "none" }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-indigo-600 text-sm text-white">S</span>
          SignFlow <span className="text-indigo-600">AI</span>
        </Link>
        <nav className="flex items-center gap-4 text-sm text-slate-500">
          <Link href="/" className="hover:text-slate-900">
            Documents
          </Link>
          {account === "visitor" && (
            <Link href="/login" className="hover:text-slate-900">
              Owner sign in
            </Link>
          )}
          {account === "owner" && (
            <form method="post" action="/api/auth/logout">
              <button type="submit" className="hover:text-slate-900">
                Sign out
              </button>
            </form>
          )}
        </nav>
      </div>
    </header>
  );
}
