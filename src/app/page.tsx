import { listDocuments } from "@/lib/store";
import { DocumentListItem } from "@/components/molecules";
import { UploadDropzone } from "@/components/organisms";

export const dynamic = "force-dynamic";

export default async function Home() {
  const docs = await listDocuments();
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <section className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight">Send, sign and understand documents</h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          SignFlow AI places signature fields for you, then gives every signer a plain-English summary, risk flags and a chat
          that answers questions with links to the exact page.
        </p>
      </section>

      <UploadDropzone />

      <section className="mt-12">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Your documents</h2>
        {docs.length === 0 ? (
          <p className="rounded-xl bg-white p-6 text-sm text-slate-500 ring-1 ring-slate-200">No documents yet.</p>
        ) : (
          <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
            {docs.map((d) => (
              <DocumentListItem key={d.id} doc={d} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
