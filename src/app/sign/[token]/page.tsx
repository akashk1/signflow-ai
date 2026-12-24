import { SignerView } from "./SignerView";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  return <SignerView token={(await params).token} />;
}
