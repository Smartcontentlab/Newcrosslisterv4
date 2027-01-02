import assert from "node:assert/strict";
import { depopHandoffFields, mapToDepop, packageSizeForWeight } from "../src/lib/marketplace-map";

let passed = 0;
const test = (name: string, fn: () => void) => { try { fn(); passed++; console.log("ok  -", name); } catch (e) { console.error("FAIL -", name, "\n", e); process.exitCode = 1; } };

test("maps Women Tops / Tees to Depop T-shirts", () => {
  assert.deepEqual(mapToDepop("Women", "Tops", "Tees - Short Sleeve"), { depopDepartment: "Women", depopCategory: "Tops", depopSubcategory: "T-shirts" });
});

test("handoff fills package size from weight when the seller left it blank", () => {
  const extra = depopHandoffFields({ department: "Men", category: "Jeans", subcategory: "Straight", weight: "1.5" });
  assert.equal(extra.depopCategory, "Bottoms");
  assert.equal(extra.depopSubcategory, "Jeans");
  assert.equal(extra.depopPackageSize, "Large");
  assert.equal(packageSizeForWeight(0.4), "Extra small");
});

console.log(`\n${passed} marketplace map checks passed`);
