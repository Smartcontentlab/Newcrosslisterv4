import assert from "node:assert/strict";
import { categoriesFor, depopHandoffFields, mapListingFields, packageSizeForWeight, sizesFor, subcategoriesFor } from "../src/lib/marketplace-catalog";

let passed = 0;
const test = (name: string, fn: () => void) => { try { fn(); passed++; console.log("ok  -", name); } catch (e) { console.error("FAIL -", name, "\n", e); process.exitCode = 1; } };

test("Poshmark Women lists the live Tops category and tee subcategories", () => {
  assert.ok(categoriesFor("Women").includes("Tops"));
  assert.ok(categoriesFor("Women").includes("Jackets & Coats"));
  assert.ok(subcategoriesFor("Women", "Tops").includes("Tees - Short Sleeve"));
});

test("free text Clothing / Jackets maps onto Poshmark dropdowns", () => {
  const mapped = mapListingFields({ department: "Womens", category: "Clothing", subcategory: "Jackets", size: "medium", title: "Navy puffer jacket" });
  assert.equal(mapped.department, "Women");
  assert.equal(mapped.category, "Jackets & Coats");
  assert.equal(mapped.subcategory, "Puffers");
  assert.equal(mapped.size, "M");
});

test("hoodie subcategory maps for Women Tops", () => {
  const mapped = mapListingFields({ department: "Women", category: "Clothing", subcategory: "Hoodies", title: "Lululemon hoodie" });
  assert.equal(mapped.category, "Tops");
  assert.equal(mapped.subcategory, "Sweatshirts & Hoodies");
});

test("Depop handoff uses T-shirts for a short-sleeve tee", () => {
  const extra = depopHandoffFields({ department: "Women", category: "Tops", subcategory: "Tees - Short Sleeve", size: "M", weight: "0.4" });
  assert.equal(extra.depopDepartment, "Women");
  assert.equal(extra.depopCategory, "Tops");
  assert.equal(extra.depopSubcategory, "T-shirts");
  assert.equal(extra.depopPackageSize, "Extra small");
});

test("package size follows packed weight bands", () => {
  assert.equal(packageSizeForWeight(0.2), "Extra extra small");
  assert.equal(packageSizeForWeight(0.9), "Medium");
  assert.equal(packageSizeForWeight(1.5), "Large");
  assert.equal(packageSizeForWeight(3), "Extra large");
});

test("shoe sizes differ by department", () => {
  assert.ok(sizesFor("Women", "Shoes").includes("7.5"));
  assert.ok(sizesFor("Men", "Shoes").includes("13"));
});

console.log(`\n${passed} marketplace catalog checks passed`);
