import { redirect } from "next/navigation";
import { Alert, Button, Card, TextInput } from "@/components/atoms";
import { passwordRequired, safeNext } from "@/lib/session";

export const metadata = { title: "Sign in · SignFlow AI" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const target = safeNext(next);
  if (!passwordRequired()) redirect(target);

  return (
    <main className="mx-auto mt-20 max-w-sm px-4">
      <Card className="p-6">
        <h1 className="text-lg font-semibold">Sign in</h1>
        <p className="mt-1 text-sm text-slate-500">Enter the sender password to manage your documents.</p>
        <form method="post" action="/api/auth/login" className="mt-5 space-y-3">
          <input type="hidden" name="next" value={target} />
          <TextInput type="password" name="password" placeholder="Password" aria-label="Password" required autoFocus autoComplete="current-password" className="w-full" />
          {error && <Alert tone="error">That password isn&apos;t right.</Alert>}
          <Button type="submit" fullWidth>
            Sign in
          </Button>
        </form>
      </Card>
    </main>
  );
}
