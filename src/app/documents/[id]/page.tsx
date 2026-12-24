import { DocumentEditor } from "./DocumentEditor";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <DocumentEditor id={(await params).id} />;
}
