// Generates a sample two-party contract so the app can be demoed without a real document.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { writeFileSync } from "fs";

const doc = await PDFDocument.create();
const font = await doc.embedFont(StandardFonts.Helvetica);
const bold = await doc.embedFont(StandardFonts.HelveticaBold);

const pages = [
  [
    ["h", "FREELANCE SERVICES AGREEMENT"],
    ["p", "This Freelance Services Agreement (the \"Agreement\") is entered into on January 5, 2027 between"],
    ["p", "Northwind Studio LLC (the \"Client\") and Jordan Rivera (the \"Contractor\")."],
    ["s", "1. Services"],
    ["p", "The Contractor will design and build a marketing website, including up to three rounds of revisions."],
    ["s", "2. Payment"],
    ["p", "The Client will pay a fixed fee of $12,000, with 40% due on signing and 60% due on delivery."],
    ["p", "Invoices not paid within 15 days incur a late fee of 5% per month on the outstanding balance."],
    ["s", "3. Term and Renewal"],
    ["p", "This Agreement starts on the date above and runs for 12 months. It renews automatically for"],
    ["p", "successive 12-month terms unless either party gives written notice at least 90 days before renewal."],
    ["s", "4. Termination"],
    ["p", "The Client may terminate for convenience with 30 days notice, but must pay a termination fee equal"],
    ["p", "to 50% of the remaining fee. The Contractor may terminate only for material breach."],
    ["s", "5. Intellectual Property"],
    ["p", "All work product, including pre-existing tools and code used by the Contractor, becomes the sole"],
    ["p", "property of the Client upon creation, whether or not payment has been made."],
  ],
  [
    ["s", "6. Non-Compete"],
    ["p", "For 24 months after termination, the Contractor shall not provide similar services to any company"],
    ["p", "in the same industry as the Client, anywhere in the world."],
    ["s", "7. Liability"],
    ["p", "The Contractor's total liability is unlimited. The Client's total liability is capped at $500."],
    ["s", "8. Dispute Resolution"],
    ["p", "Any dispute will be resolved by binding arbitration in Delaware. Both parties waive a jury trial."],
    ["s", "9. Governing Law"],
    ["p", "This Agreement is governed by the laws of the State of Delaware."],
    ["gap", ""],
    ["p", "IN WITNESS WHEREOF, the parties have signed this Agreement as of the date written below."],
    ["gap", ""],
    ["s", "CLIENT: Northwind Studio LLC"],
    ["line", "Signature:"],
    ["line", "Printed Name:"],
    ["line", "Date:"],
    ["gap", ""],
    ["s", "CONTRACTOR: Jordan Rivera"],
    ["line", "Signature:"],
    ["line", "Printed Name:"],
    ["line", "Date:"],
    ["line", "Initials:"],
  ],
];

for (const lines of pages) {
  const page = doc.addPage([612, 792]);
  let y = 730;
  for (const [kind, text] of lines) {
    if (kind === "h") {
      page.drawText(text, { x: 72, y, size: 18, font: bold });
      y -= 34;
    } else if (kind === "s") {
      page.drawText(text, { x: 72, y, size: 12, font: bold });
      y -= 20;
    } else if (kind === "p") {
      page.drawText(text, { x: 72, y, size: 10.5, font });
      y -= 16;
    } else if (kind === "line") {
      page.drawText(text, { x: 72, y, size: 10.5, font });
      page.drawLine({ start: { x: 160, y: y - 3 }, end: { x: 400, y: y - 3 }, thickness: 0.8, color: rgb(0.3, 0.3, 0.3) });
      y -= 30;
    } else {
      y -= 14;
    }
  }
}

writeFileSync("public/samples/freelance-agreement.pdf", await doc.save());
console.log("Wrote public/samples/freelance-agreement.pdf");
