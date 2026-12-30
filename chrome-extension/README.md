# CrossLinkOS Draft Fill — Local Chrome Extension

CrossLinkOS Draft Fill is a **personal, unpacked Chrome extension** for the CrossLinkOS workflow. It receives seller-selected Poshmark, Depop, and Mercari drafts from the authenticated CrossLinkOS Draft Board, fills the already-open marketplace listing form, and then stops so you can review it and press Post yourself. Filling never clicks Save, List or Post.

**Auto-post (v0.3.0, optional):** when you turn it on in the side panel with a CrossLinkOS access key, the extension also posts drafts you **approved** in CrossLinkOS (or through Hermes), on Poshmark and Depop only. It posts one draft every 2 to 5 minutes, at most 25 a day. It only presses List or Post when every required field filled and the photos attached, and it reports back to CrossLinkOS as Live (with the link) or Needs attention (with the reason). It pauses on any CAPTCHA or security check and after two failures in a row, and never tries to get past them.

> **Privacy boundary:** Marketplace passwords, MFA codes, and cookies are never collected, copied, or stored. The temporary queue lives in Chrome extension session memory and is cleared when Chrome restarts, when the extension reloads, or when the seller clears it. Listing photos are passed once per item and attached to the form's photo picker, where you can still reorder or remove them.

## Install for personal use

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** in the upper-right corner.
3. Select **Load unpacked**.
4. Choose the `chrome-extension` folder from this repository.
5. Pin **CrossLinkOS Draft Fill** from Chrome’s extensions menu, if desired.
6. Open the deployed CrossLinkOS app and visit **Connections**. Select **Check local extension** to confirm Chrome has loaded it.

The extension uses Chrome’s Manifest V3 Side Panel API, which requires Chrome 114 or later. Chrome documents the `sidePanel` permission, its persistent companion-panel model, and its user-gesture restrictions in its Side Panel API reference. [Chrome Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel)

## Seller workflow

1. In CrossLinkOS, create and save a canonical item, then generate the P/D/M drafts.
2. On **Listings**, select one or more items whose platform chip says **Needs posted**.
3. Select **Prepare extension handoff**. This sends only the title, description, tags, price, and photo reminder to the extension’s temporary local queue.
4. Open the marketplace yourself and sign in directly in the normal Chrome tab.
5. Open that platform’s **new listing** form. For Depop that is `https://www.depop.com/products/create/`. Chrome’s CrossLinkOS side panel will show the appropriate queued draft.
6. Select **Fill draft in this form**. The extension fills visible title, description, price, and tag fields where the marketplace exposes compatible controls.
7. Read the side panel's report: it lists anything it couldn't fill (for example a size the marketplace doesn't offer). Finish those by hand, review everything, then decide whether to **save the marketplace draft** or **publish**.
8. Back in CrossLinkOS, use the platform chip to confirm **Draft saved** or **Live**. CrossLinkOS does not infer either state from the field-fill action.

## What the extension can and cannot do

| Capability | Behavior |
| --- | --- |
| Marketplace sign-in | The seller signs in directly on each marketplace. The extension may inspect the visible local page to report a high-level signed-in, signed-out, or unknown status. |
| Draft queue | The queue is kept in this Chrome profile so a restart does not wipe it. Photos that cannot fit the extension budget are reported in the side panel instead of being dropped quietly. Auto-post downloads stored `https://` photo URLs and attaches them as files. |
| Poshmark | Fills title, description, department and category, subcategory, size, condition, brand (picked from Poshmark's list), up to 2 colors, up to 3 style tags, and price. It also fills the Listing Price pop-up: original price, and Automate Offers from your Smart Sell setting (off, minimum price, or floor %). Mapped against the live form in Nov 2026. |
| Depop | Depop has no title field. The extension fills the description already approved in CrossLinkOS, plus category (under the right department), brand, condition, up to 2 colors, size, material, source, age, style, quantity, SKU, price and package size. Mapped against the live `/products/create/` form. |
| Mercari | Title, description, price and tags only. Mercari blocks its sell form until the account finishes government-ID verification, so the full mapping is still to do. |
| Photos | Attached to the form's photo picker when the handoff included them, including photos stored as Supabase `https://` links. Check them before posting. If a photo cannot be downloaded, auto-post stops and reports it. |
| Marketplace drafts | A successful fill means **Prefilled — review** only. It does not mean a marketplace draft is saved. |
| Publish / submit | Only in auto-post mode, only for drafts the seller approved, only on Poshmark and Depop. Otherwise the seller posts by hand after review. |
| Cookies / credentials | Never requested, read, or stored. |

## Troubleshooting

If the Connections page says the extension is not detected, refresh the CrossLinkOS browser tab after loading the unpacked extension. If the extension shows **Open Poshmark, Depop, or Mercari first**, navigate to that marketplace’s listing flow and wait until the form is visible. If a field cannot be found, wait for the marketplace page to finish loading and try again; selector layouts may change, and CrossLinkOS will report the draft as **Needs attention** rather than claiming success.

For external web-page access, Chrome requires an explicit `externally_connectable.matches` allow-list in the extension manifest. This package allows only the CrossLinkOS Vercel URL to initiate the limited local handoff. [Chrome externally_connectable reference](https://developer.chrome.com/docs/extensions/reference/manifest/externally-connectable)


## Poshmark Closet Tools (v0.4.0)

Side panel → **Poshmark Closet Tools**. Off until the seller presses Start.

- **Share my closet:** shares available listings to followers from the bottom of the closet up
  (oldest-shared first), never the same listing twice within 3 hours.
- **Follow closets in my feed, then their followers:** reads closets from the feed, follows each
  owner, then works through that closet's followers page; skips anyone already followed.
- **Follow back new followers.**
- Runs in its own small Chrome window (keep it open, not minimised), only inside active hours
  (default 8–23), with daily limits that vary a little (default 300 shares / 150 follows /
  100 follow-backs), 6–30 s between actions, 1–3 min between sessions and an 8–25 min break every
  25–45 actions.
- Stops immediately on a CAPTCHA, a "limit / try again later" message, an error, or a sign-out,
  and notifies the seller. It never solves or bypasses CAPTCHAs.
- Works by clicking Poshmark's own buttons by their visible words (poshmark-tools.js); the schedule
  lives in poshbot.js. Poshmark's terms restrict automation: the risk sits with the seller's account,
  which is why the defaults are conservative.

## Offers & Sales watch (v0.5.0)

Side panel → **Offers & Sales watch** (on by default; needs the access key pasted under Auto-post).

- Every 2.5 to 4 hours, inside the Closet Tools active hours, it opens a small window, reads Poshmark's offers page (`/offers/my_offers`, falling back to `/news`) and sales page (`/order/sales`), then Depop's (`/sellinghub/offers/` or `/messages/`, and `/sellinghub/sold-items/`), sends what it found to `POST /api/offers/sync`, and closes the window. **Check now** runs it at once.
- `page-reader.js` only reads. It finds "cards" (the smallest block with one listing link and a $ amount) instead of fixed CSS classes, so small page changes don't break it; skips offers the page marks accepted/declined/expired.
- The app's **Offers & sales** page (`/offers`) groups open offers by item across both sites, ranks them by take-home after fees, flags the better site and offers under the Poshmark minimum, and greys out offers older than ~a day.
- Sales: the first read of each site's sales page is saved as history (never recorded). After that, a new sale matched to an item (by listing link, else title) is recorded as an order: item marked sold, shipping checklist, delist task for the other site. Unmatched sales wait on the page for the seller to pick the item.
- Not verified against the live pages yet (Nov 2026): page URLs and card reading may need tuning on the first runs; the log shows how many offers/sales each page gave.
