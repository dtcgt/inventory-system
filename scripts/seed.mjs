// One-time setup script. Populates Firestore with the categories and
// materials from your original material list, each material starting
// at 0 qty. Safe to re-run — it upserts, it won't duplicate.
//
// Requires scripts/serviceAccountKey.json (see README for how to get it).
// Run with: npm run seed

import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const serviceAccount = JSON.parse(readFileSync(join(__dirname, "serviceAccountKey.json"), "utf8"));

initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

const CATEGORIES = {
  "CONSUMABLES": { safeStock: 10, materials: ["TIE WIRE #18", "TIE WIRE #16", "TEK SCREW (ALL SIZE)", "BLACK SCREW (ALL SIZE)", "CUTTING DISC", "16mm BARS - G33", "COMMON NAIL #2", "COMMON NAIL #3", "COMMON NAIL #4", "NIHON WELDING ROD - 2.5MM", "GLOVES"] },
  "PPR PIPE": { safeStock: 20, materials: ["PPR PIPE 1/2\""] },
  "CLAMP": { safeStock: 20, materials: ["FIXED CLAMP"] },
  "CEMENT & MASONRY": { safeStock: 30, materials: ["REPUBLIC CEMENT 40KG", "CHB 5\"", "S1 SAND (CU.M)", "VIBRO SAND", "3/4 & 3/8 GRAVEL", "G1 GRAVEL"] },
  "REBARS": { safeStock: 50, materials: ["12mm - G40", "9mm Bars - G33", "10mm Bars - G33", "12mm Bars - G33", "16mm Bars - G33"] },
  "PIPE & SCAFFOLDING": { safeStock: 20, materials: ["1 1/2\" GI PIPE S40", "1 1/2\" GI PIPE S20", "2\" GI PIPE S20", "2X6 C-PURLIN, 2MM", "2X4 C-PURLIN, 2MM", "2X3 C-PURLIN, 2MM", "GI STEEL", "1x2 TUBULAR, 2MM", "2X2 TUBULAR, 2MM", "2X4 TUBULAR, 2MM", "2X6 TUBULAR, 2MM", "3\" ANGLE BAR, 2MM", "4X8FT GI PLATE, 4MM", "4X8FT GI SHEET, 2MM", "METAL FURRING 0.50MM", "2X3 CHANNEL BAR"] },
  "ROOFING": { safeStock: 10, materials: ["RIB TYPE (MODEL UNIT)", "10mm Bars - G33 (Roofing)", "12mm Bars - G33 (Roofing)", "16mm Bars - G33 (Roofing)"] },
  "FORMWORKS & LUMBER": { safeStock: 20, materials: ["PVC TUFFBOARD (MODEL UNIT)", "3/4 PHENOLIC BOARD", "1/2 PHENOLIC BOARD", "1/4 PLYWOOD", "1/2 PLYWOOD", "3/4 PLYWOOD", "ECOFOR LUMBER 2X2X16FT", "COCO LUMBER 2X4X10FT", "COCO LUMBER 2X3X8FT", "COCO LUMBER 2X2X8FT", "S4S 2X3X10FT"] },
  "WHITEBOARD": { safeStock: 10, materials: ["WHITE BOARD"] }
};

function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

async function seed() {
  for (const [catName, info] of Object.entries(CATEGORIES)) {
    const catId = slug(catName);
    await db.collection("categories").doc(catId).set({ name: catName, safeStock: info.safeStock });
    for (const mat of info.materials) {
      const matId = `${catId}__${slug(mat)}`;
      // merge: true so re-running the seed never resets qty you've already recorded
      await db.collection("materials").doc(matId).set({ name: mat, categoryId: catId, qty: 0 }, { merge: true });
    }
    console.log(`Seeded ${catName} (${info.materials.length} materials)`);
  }
  console.log("Done.");
  process.exit(0);
}

seed().catch(err => { console.error(err); process.exit(1); });
