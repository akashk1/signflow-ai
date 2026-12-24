import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { SignDocument } from "./types";

/** Burns every filled field into the PDF and appends a signing certificate page. */
export async function flattenSignedPdf(original: Uint8Array, doc: SignDocument): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(original);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pages = pdf.getPages();

  for (const field of doc.fields) {
    if (!field.value) continue;
    const page = pages[field.page - 1];
    if (!page) continue;
    const { width: W, height: H } = page.getSize();
    const x = field.x * W;
    const w = field.width * W;
    const h = field.height * H;
    const y = H - field.y * H - h; // pdf-lib uses a bottom-left origin

    if (field.value.startsWith("data:image/png;base64,")) {
      const png = await pdf.embedPng(Buffer.from(field.value.split(",")[1], "base64"));
      const scale = Math.min(w / png.width, h / png.height);
      page.drawImage(png, { x, y: y + (h - png.height * scale) / 2, width: png.width * scale, height: png.height * scale });
    } else {
      const size = Math.min(11, h * 0.7);
      page.drawText(field.value, { x: x + 2, y: y + (h - size) / 2 + 1, size, font, maxWidth: w - 4 });
    }
  }

  // Certificate of completion
  const cert = pdf.addPage([612, 792]);
  let y = 720;
  const line = (text: string, opts: { size?: number; b?: boolean; color?: [number, number, number] } = {}) => {
    cert.drawText(text, { x: 64, y, size: opts.size ?? 10, font: opts.b ? bold : font, color: rgb(...(opts.color ?? [0.15, 0.15, 0.2])) });
    y -= (opts.size ?? 10) + 8;
  };
  line("Certificate of Completion", { size: 20, b: true, color: [0.31, 0.27, 0.9] });
  line(`Document: ${doc.title}`, { size: 11 });
  line(`Document ID: ${doc.id}`);
  line(`Original SHA-256: ${doc.originalHash}`, { size: 8 });
  y -= 10;
  line("Signers", { size: 13, b: true });
  for (const s of [...doc.signers].sort((a, b) => a.order - b.order)) {
    line(`${s.order}. ${s.name}${s.email ? ` <${s.email}>` : ""}`, { b: true });
    line(`    Signed: ${s.signedAt ? new Date(s.signedAt).toUTCString() : "-"}`);
  }
  y -= 10;
  line("Audit trail", { size: 13, b: true });
  for (const e of doc.audit) {
    if (y < 60) break;
    line(`${new Date(e.at).toUTCString()}  ·  ${e.action}  ·  ${e.actor}${e.detail ? `  ·  ${e.detail}` : ""}`, { size: 8.5 });
  }
  return pdf.save();
}
