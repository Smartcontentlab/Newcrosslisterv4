import assert from "node:assert/strict";
import { isListingPhoto, movePhoto, sortPhotoFiles, takeListingPhotos } from "../src/lib/listing-photo-pick";

let passed = 0;
const test = (name: string, fn: () => void) => { try { fn(); passed++; console.log("ok  -", name); } catch (e) { console.error("FAIL -", name, "\n", e); process.exitCode = 1; } };

test("folder photos stay in file-name order", () => {
  const sorted = sortPhotoFiles([{ name: "10-back.jpg" }, { name: "02-front.jpg" }, { name: "01-cover.jpg" }]);
  assert.deepEqual(sorted.map((file) => file.name), ["01-cover.jpg", "02-front.jpg", "10-back.jpg"]);
});

test("HEIC and empty MIME photos from a phone are accepted", () => {
  assert.equal(isListingPhoto({ name: "IMG_1001.HEIC", type: "", size: 2_000_000 }), true);
  assert.equal(isListingPhoto({ name: "notes.txt", type: "text/plain", size: 20 }), false);
  assert.equal(isListingPhoto({ name: "huge.jpg", type: "image/jpeg", size: 13 * 1024 * 1024 }), false);
});

test("a bulk pick keeps the first 16 and reports leftovers", () => {
  const files = Array.from({ length: 18 }, (_, index) => ({ name: `${String(index + 1).padStart(2, "0")}.jpg`, type: "image/jpeg", size: 1000 }));
  const picked = takeListingPhotos(files, 0);
  assert.equal(picked.accepted.length, 16);
  assert.equal(picked.leftover, 2);
  assert.equal(picked.accepted[0].name, "01.jpg");
});

test("cover reorder moves a later photo to the front", () => {
  assert.deepEqual(movePhoto(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
});

console.log(`\n${passed} listing photo checks passed`);
