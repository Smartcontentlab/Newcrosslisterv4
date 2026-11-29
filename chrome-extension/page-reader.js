// Offers & Sales reader: runs on poshmark.com and depop.com and only READS the page it is on
// (offers or sales lists) when the service worker asks with READ_PAGE. It never clicks Accept,
// Counter, Decline or anything else, and never sends a message.
//
// The marketplaces' page structure changes, so instead of fixed CSS classes it looks for "cards":
// the smallest block that holds one listing link plus a dollar amount, and reads title, amount,
// buyer and the visible words around them.
(() => {
  if (window.__crosslinkosPageReader) return;
  window.__crosslinkosPageReader = true;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
  const site = location.hostname.includes('depop') ? 'depop' : 'poshmark';
  const LISTING_LINK = site === 'depop' ? "a[href*='/products/']" : "a[href*='/listing/']";
  const MONEY = /\$\s?(\d{1,5}(?:,\d{3})*(?:\.\d{2})?)/g;
  const toNumber = (s) => Number(String(s).replace(/,/g, ''));

  function blocked() {
    if (document.querySelector("iframe[src*='captcha' i], iframe[src*='recaptcha' i], iframe[src*='hcaptcha' i], iframe[src*='arkoselabs' i], .g-recaptcha")) return 'captcha';
    const body = norm(document.body?.innerText).toLowerCase().slice(0, 4000);
    if (/verify (that )?you('| a)re (a )?human|security check/.test(body)) return 'captcha';
    if (/\/login|\/signup|\/log-in|\/signin/.test(location.pathname)) return 'signed_out';
    if (/page (you requested )?(was |is )?not found|404|doesn.t exist|no longer available/.test(`${document.title} ${body.slice(0, 600)}`.toLowerCase())) return 'not_found';
    return null;
  }

  async function scrollSome(rounds = 6) {
    for (let i = 0; i < rounds; i += 1) { window.scrollTo(0, document.body.scrollHeight); await sleep(900 + Math.random() * 700); }
    window.scrollTo(0, 0);
  }

  /** Smallest ancestor of a listing link that also shows a $ amount and holds only that one listing. */
  function cards() {
    const found = new Set();
    for (const link of document.querySelectorAll(LISTING_LINK)) {
      let el = link;
      for (let depth = 0; depth < 8 && el && el !== document.body; depth += 1) {
        const listingLinks = new Set([...el.querySelectorAll(LISTING_LINK)].map((a) => a.getAttribute('href')?.split('?')[0]));
        if (listingLinks.size > 1) break;
        if (/\$\s?\d/.test(el.innerText || '')) { found.add(el); break; }
        el = el.parentElement;
      }
    }
    // Drop cards that contain another card.
    return [...found].filter((c) => ![...found].some((o) => o !== c && c.contains(o)));
  }

  function buyerIn(card) {
    if (site === 'poshmark') {
      const a = [...card.querySelectorAll("a[href*='/closet/']")].map((x) => x.getAttribute('href').split('/')[2]).find(Boolean);
      if (a) return a.split('?')[0];
    } else {
      const a = [...card.querySelectorAll('a[href]')].map((x) => x.getAttribute('href')).find((h) => /^\/[a-z0-9_.-]+\/?$/i.test(h) && !/^\/(products|messages|sellinghub|search|category)\b/i.test(h));
      if (a) return a.replace(/\//g, '');
    }
    const at = /@([a-z0-9_.-]{2,30})/i.exec(card.innerText || '');
    return at ? at[1] : undefined;
  }

  function read(card, mode) {
    const text = norm(card.innerText);
    const link = card.querySelector(LISTING_LINK);
    const href = link?.getAttribute('href') ?? '';
    const listingUrl = href ? new URL(href, location.origin).href.split('?')[0] : undefined;
    const title = norm(link?.getAttribute('title') || link?.querySelector('img')?.getAttribute('alt') || link?.innerText || '')
      || norm(card.querySelector('img')?.getAttribute('alt'));
    const offerAmount = /offer(?:ed|s)?[^$]{0,40}\$\s?(\d{1,5}(?:,\d{3})*(?:\.\d{2})?)/i.exec(text);
    const amounts = [...text.matchAll(MONEY)].map((m) => toNumber(m[1])).filter((n) => n > 0);
    const amount = mode === 'offers' ? (offerAmount ? toNumber(offerAmount[1]) : amounts[0]) : (amounts[0] ?? 0);
    const orderLink = card.querySelector("a[href*='/order/'], a[href*='sold-items/'], a[href*='/receipts/']")?.getAttribute('href');
    return {
      key: orderLink ? orderLink.split('?')[0] : undefined,
      listingUrl, listingTitle: title.slice(0, 200) || undefined,
      amount: amount ?? 0, buyer: buyerIn(card), detail: text.slice(0, 280),
    };
  }

  /** Is this listing still live? Used to confirm a delist actually happened. */
  function listingGone() {
    const stop = blocked();
    if (stop === 'not_found') return { ok: true, gone: true, why: 'listing page not found' };
    if (stop) return { ok: false, stop };
    const head = norm(document.querySelector('main')?.innerText || document.body?.innerText).toLowerCase().slice(0, 3000);
    if (/not for sale|no longer available|this (item|listing) (has been|was) (removed|deleted)|listing (has been )?removed/.test(head)) return { ok: true, gone: true, why: "listing shows not for sale / removed" };
    return { ok: true, gone: false };
  }

  async function readPage(mode) {
    if (mode === 'listing') { await sleep(1500); return listingGone(); }
    const stop = blocked(); if (stop) return { ok: false, stop };
    await sleep(1500);
    await scrollSome(mode === 'sales' ? 4 : 6);
    let rows = cards().map((c) => read(c, mode)).filter((r) => r.amount > 0);
    if (mode === 'offers') {
      // Only offers still waiting on the seller: skip ones the page says are finished.
      rows = rows.filter((r) => /offer/i.test(r.detail) && !/accepted|declined|expired|cancel+ed|withdrawn|you (sent|offered|countered)/i.test(r.detail));
    } else {
      rows = rows.filter((r) => !/cancel+ed|refunded/i.test(r.detail));
    }
    return { ok: true, url: location.href, cardsSeen: cards().length, rows: rows.slice(0, 200) };
  }

  // ---------------------------------------------------------------- Depop (pages seen Nov 2026)
  const usd = (s) => { const m = /US?\$\s?(\d{1,5}(?:,\d{3})*(?:\.\d{2})?)/.exec(s ?? ''); return m ? toNumber(m[1]) : 0; };
  const waitFor = async (fn, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(300); } return null; };

  /** Selling hub > Offers: one card per item ("M US$45.00 4 offers 3 to review [Review]"). Review opens
   *  that item's offers ("New offer received - Expires … buyer US$35.00 Accept Counter Decline"). Only
   *  Review and Back are clicked; never Accept, Counter or Decline. */
  async function depopOffers() {
    const stop = blocked(); if (stop) return { ok: false, stop };
    await waitFor(() => document.querySelector("a[href*='/products/']") || /no offers/i.test(document.body.innerText), 8000);
    const cardFor = (link) => { let c = link; for (let i = 0; i < 6 && c; i += 1) { if (/offer/i.test(c.innerText || '') && c.querySelector('button')) return c; c = c.parentElement; } return null; };
    const cards = () => [...document.querySelectorAll("a[href*='/products/']")].filter((a) => !/\/products\/create/.test(a.getAttribute('href'))).map((a) => ({ a, card: cardFor(a) })).filter((x) => x.card);
    const rows = [];
    const total = cards().length;
    for (let i = 0; i < total && i < 25; i += 1) {
      const entry = cards()[i]; if (!entry) break;
      const listingUrl = new URL(entry.a.getAttribute('href'), location.origin).href.split('?')[0];
      const review = [...entry.card.querySelectorAll('button')].find((b) => /^review$/i.test(norm(b.innerText)));
      if (!review) continue;
      review.click();
      const offerCards = await waitFor(() => { const list = [...document.querySelectorAll("[class*='offerCard']")]; return list.length ? list : null; }, 8000);
      for (const card of offerCards ?? []) {
        const t = norm(card.innerText);
        if (!/new offer|offer received|counter/i.test(t) || /accepted|declined|expired|cancel/i.test(t)) continue;
        const amount = usd(t); if (!amount) continue;
        const buyer = /\b([a-z0-9_.]{3,30})\s+US?\$/i.exec(t)?.[1];
        const expires = /expires ([^$]+?)(?:\s+[A-Z]{1,2})?\s+[a-z0-9_.]{3,30}\s+US?\$/i.exec(t)?.[1];
        rows.push({ listingUrl, amount, buyer, detail: expires ? `Expires ${expires.trim()}` : t.slice(0, 120), key: `${listingUrl.split('/products/')[1] ?? listingUrl}|${buyer ?? ''}|${amount}` });
      }
      history.back();
      await waitFor(() => cards().length >= Math.min(total, i + 1), 8000);
      await sleep(800 + Math.random() * 800);
    }
    return { ok: true, url: location.href, rows, complete: true };
  }

  /** Selling hub > Sold: rows "1 item sold to @buyer … Ship order US$12.97" linking to each order. */
  async function depopSoldList() {
    const stop = blocked(); if (stop) return { ok: false, stop };
    await waitFor(() => document.querySelector("a[href*='/sellinghub/sold-items/'][href$='/']") && document.querySelectorAll("a[href*='/sellinghub/sold-items/']").length > 1, 8000);
    const orders = [...document.querySelectorAll("a[href*='/sellinghub/sold-items/']")]
      .filter((a) => /\/sold-items\/\d+\/?$/.test(a.getAttribute('href').split('?')[0]))
      .map((a) => { const t = norm(a.innerText); return { orderUrl: new URL(a.getAttribute('href'), location.origin).href.split('?')[0], buyer: /sold to @([a-z0-9_.-]+)/i.exec(t)?.[1], canceled: /cancel|refund/i.test(t) }; });
    return { ok: true, orders: [...new Map(orders.map((o) => [o.orderUrl, o])).values()].slice(0, 20) };
  }

  /** One sold order: the product link and the item price (no address or other buyer details kept). */
  async function depopSoldDetail() {
    const stop = blocked(); if (stop) return { ok: false, stop };
    await waitFor(() => /items price/i.test(document.body.innerText), 8000);
    const product = [...document.querySelectorAll("a[href*='/products/']")].map((a) => a.getAttribute('href')).find((h) => !/\/products\/create/.test(h));
    const text = document.body.innerText;
    const price = usd(/items price[\s\S]{0,40}?(US?\$\s?[\d,.]+)/i.exec(text)?.[1]);
    return { ok: true, listingUrl: product ? new URL(product, location.origin).href.split('?')[0] : undefined, amount: price };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== 'READ_PAGE') return false;
    const special = { 'depop-offers': depopOffers, 'depop-sold-list': depopSoldList, 'depop-sold-detail': depopSoldDetail }[message.mode];
    if (special) { special().then(sendResponse).catch((error) => sendResponse({ ok: false, stop: 'error', message: error instanceof Error ? error.message : 'read failed' })); return true; }
    readPage(message.mode).then(sendResponse).catch((error) => sendResponse({ ok: false, stop: 'error', message: error instanceof Error ? error.message : 'read failed' }));
    return true;
  });
})();
