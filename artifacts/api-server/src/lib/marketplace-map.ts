/**
 * Maps saved item fields onto the labels Depop's create form uses.
 * Poshmark already stores department / category / subcategory; Depop's leaf names differ
 * (for example "Tees - Short Sleeve" -> "T-shirts").
 */

const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function packageSizeForWeight(weightLb: number): string {
  if (!(weightLb > 0)) return "";
  const oz = weightLb * 16;
  if (oz < 4) return "Extra extra small";
  if (oz < 8) return "Extra small";
  if (oz < 12) return "Small";
  if (weightLb < 1) return "Medium";
  if (weightLb < 2) return "Large";
  return "Extra large";
}

export function mapToDepop(department: string, category: string, subcategory: string): { depopDepartment: string; depopCategory: string; depopSubcategory: string } {
  const deptNorm = norm(department);
  const dept = /women/.test(deptNorm) ? "Women" : /men/.test(deptNorm) && !/women/.test(deptNorm) ? "Men" : /kid|child/.test(deptNorm) ? "Kids" : department ? "Everything else" : "";
  const cat = norm(category);
  const sub = norm(subcategory);
  let group = "";
  let leaf = subcategory || category;
  if (/top|shirt/.test(cat)) {
    group = "Tops";
    if (/hoodie|sweatshirt/.test(sub)) leaf = "Hoodies";
    else if (/polo/.test(sub)) leaf = "Polo shirts";
    else if (/blouse/.test(sub)) leaf = "Blouses";
    else if (/tank|cami/.test(sub)) leaf = "Tank tops and camis";
    else if (/crop/.test(sub)) leaf = "Crop tops";
    else leaf = "T-shirts";
  } else if (/jean/.test(cat)) { group = "Bottoms"; leaf = "Jeans"; }
  else if (/pant|short|skirt|bottom/.test(cat)) {
    group = "Bottoms";
    if (/short/.test(cat) || /short/.test(sub)) leaf = "Shorts";
    else if (/skirt/.test(cat) || /skirt/.test(sub)) leaf = "Skirts";
    else if (/legging/.test(sub)) leaf = "Leggings";
    else if (/jogger|sweatpant|track/.test(sub)) leaf = "Sweatpants";
    else leaf = "Pants";
  } else if (/dress/.test(cat)) { group = "Dresses"; leaf = /formal|prom|wedding/.test(sub) ? "Formal dresses" : "Casual dresses"; }
  else if (/jacket|coat|sweater/.test(cat)) {
    group = "Coats and jackets";
    if (/sweater|cardigan/.test(cat)) { group = "Tops"; leaf = "Sweaters"; }
    else if (/puffer/.test(sub)) leaf = "Puffer jackets";
    else if (/blazer/.test(sub)) leaf = "Blazers";
    else leaf = "Jackets";
  } else if (/shoe/.test(cat)) {
    group = "Footwear";
    if (/sneaker|athletic/.test(sub) || /sneaker/.test(cat)) leaf = "Sneakers";
    else if (/boot/.test(sub)) leaf = "Boots";
    else if (/heel/.test(sub)) leaf = "Heels";
    else if (/sandal/.test(sub)) leaf = "Sandals";
    else leaf = "Shoes";
  } else if (/bag/.test(cat)) { group = "Accessories"; leaf = "Bags"; }
  else if (/jewel/.test(cat)) { group = "Accessories"; leaf = "Jewellery"; }
  else if (/accessor|hat/.test(cat)) { group = "Accessories"; leaf = subcategory || "Other accessories"; }
  else if (/swim/.test(cat)) { group = "Swimwear"; leaf = subcategory || "Swimwear"; }
  else if (dept === "Everything else") { group = category || "Other"; leaf = subcategory || category; }
  return { depopDepartment: dept, depopCategory: group, depopSubcategory: leaf };
}

export function depopHandoffFields(details: Record<string, string>): Record<string, string> {
  const mapped = mapToDepop(details.department ?? "", details.category ?? "", details.subcategory ?? "");
  const extra: Record<string, string> = {};
  if (mapped.depopDepartment) extra.depopDepartment = mapped.depopDepartment;
  if (mapped.depopCategory) extra.depopCategory = mapped.depopCategory;
  if (mapped.depopSubcategory) extra.depopSubcategory = mapped.depopSubcategory;
  if (details.depopPackageSize) extra.depopPackageSize = details.depopPackageSize;
  else if (details.weight) extra.depopPackageSize = packageSizeForWeight(Number(details.weight));
  return extra;
}
