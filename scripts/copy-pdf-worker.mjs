// Serve pdf.js (and its worker) as static ES modules. The browser loads them directly,
// which sidesteps webpack's trouble with pdf.js v5's pre-bundled build.
import { copyFileSync, mkdirSync } from "fs";
mkdirSync("public/pdfjs", { recursive: true });
for (const f of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
  copyFileSync(`node_modules/pdfjs-dist/build/${f}`, `public/pdfjs/${f}`);
}
console.log("Copied pdf.js to public/pdfjs/");
