import { getAuto, registerAutopost, runOnce, scheduleNext, setEnabled } from './autopost.js';
import { delistNow, getDelists, getWatch, markDelisted, refreshDelists, registerDelistAlerts, registerOffersWatch, runWatch, setWatchOn, verifyDelists } from './offers-watch.js';
import { getPosh, registerPoshbot, resumePosh, setPoshSettings, startPosh, stopPosh, tick as poshTick } from './poshbot.js';

// The live app, plus the older address in case that deployment is repaired.
const CROSS_LINK_ORIGINS = ['https://crosslinkos.vercel.app', 'https://newcrosslisterv4000.vercel.app'];
const MARKETPLACES = ['poshmark', 'depop', 'mercari'];

const startUrls = {
  poshmark: 'https://poshmark.com/create-listing',
  depop: 'https://www.depop.com/sell/',
  mercari: 'https://www.mercari.com/sell/',
};

function isMarketplace(value) {
  return MARKETPLACES.includes(value);
}

function platformFromUrl(value) {
  try {
    const host = new URL(value).hostname;
    if (host.endsWith('poshmark.com')) return 'poshmark';
    if (host.endsWith('depop.com')) return 'depop';
    if (host.endsWith('mercari.com')) return 'mercari';
  } catch { /* empty */ }
  return null;
}

async function getState() {
  const result = await chrome.storage.session.get(['queue', 'connections', 'lastHandoffAt', 'photosByItem']);
  return {
    queue: Array.isArray(result.queue) ? result.queue : [],
    connections: result.connections && typeof result.connections === 'object' ? result.connections : {},
    lastHandoffAt: result.lastHandoffAt,
    photosByItem: result.photosByItem && typeof result.photosByItem === 'object' ? result.photosByItem : {},
  };
}

const PHOTO_BUDGET_BYTES = 7_000_000;
const MAX_PHOTOS_PER_ITEM = 8;

/**
 * Photos arrive once per item. They are kept out of the per-draft records so an
 * item queued for all three marketplaces is not stored three times, and the set
 * is trimmed to stay inside the session-storage quota.
 */
function sanitizePhotos(photosByItem) {
  const result = {};
  if (!photosByItem || typeof photosByItem !== 'object') return result;
  let budget = PHOTO_BUDGET_BYTES;
  for (const [itemId, photos] of Object.entries(photosByItem)) {
    if (!Array.isArray(photos)) continue;
    const kept = [];
    for (const photo of photos.slice(0, MAX_PHOTOS_PER_ITEM)) {
      if (typeof photo !== 'string' || !photo.startsWith('data:image/')) continue;
      const size = Math.ceil(((photo.length - photo.indexOf(',') - 1) * 3) / 4);
      if (size > budget) break;
      budget -= size;
      kept.push(photo);
    }
    if (kept.length) result[itemId] = kept;
  }
  return result;
}

/** Brand, size, condition, category and the like: short strings only. */
function sanitizeDetails(details) {
  const result = {};
  if (!details || typeof details !== 'object') return result;
  for (const [key, value] of Object.entries(details).slice(0, 40)) {
    if (/^[A-Za-z0-9_.]{1,40}$/.test(key) && (typeof value === 'string' || typeof value === 'number')) result[key] = String(value).slice(0, 200);
  }
  return result;
}

async function publishToCrossLinkOS(message) {
  const tabs = await chrome.tabs.query({ url: CROSS_LINK_ORIGINS.map((origin) => `${origin}/*`) });
  await Promise.all(tabs.map(async (tab) => {
    if (tab.id) {
      try { await chrome.tabs.sendMessage(tab.id, message); } catch { /* The bridge is not loaded in this tab yet. */ }
    }
  }));
}

async function queueDrafts(payload) {
  if (!payload || !Array.isArray(payload.drafts)) throw new Error('The handoff did not include a draft queue.');
  const drafts = payload.drafts.filter((draft) => draft && Number.isInteger(draft.draftId) && Number.isInteger(draft.itemId) && isMarketplace(draft.marketplace) && typeof draft.title === 'string' && typeof draft.description === 'string' && Number.isFinite(Number(draft.price))).map((draft) => ({
    itemId: draft.itemId,
    draftId: draft.draftId,
    marketplace: draft.marketplace,
    title: draft.title.slice(0, 140),
    description: draft.description.slice(0, 5000),
    tags: Array.isArray(draft.tags) ? draft.tags.filter((tag) => typeof tag === 'string').slice(0, 25) : [],
    price: Number(draft.price),
    details: sanitizeDetails(draft.details),
    photoCount: Number(draft.photoCount) || 0,
    photoNotice: typeof draft.photoNotice === 'string' ? draft.photoNotice.slice(0, 240) : '',
    state: 'ready',
    receivedAt: new Date().toISOString(),
  }));
  if (!drafts.length) throw new Error('No valid ready P/D/M drafts were selected.');
  const photosByItem = sanitizePhotos(payload.photosByItem);
  await chrome.storage.session.set({ queue: drafts, photosByItem, lastHandoffAt: new Date().toISOString() });
  return { count: drafts.length, photoItems: Object.keys(photosByItem).length };
}

async function updateQueueEntry(draftId, patch) {
  const state = await getState();
  const queue = state.queue.map((draft) => draft.draftId === draftId ? { ...draft, ...patch } : draft);
  await chrome.storage.session.set({ queue });
  return queue.find((draft) => draft.draftId === draftId) ?? null;
}

async function reportSession(platform, session) {
  if (!isMarketplace(platform)) return;
  const state = await getState();
  const connections = { ...state.connections, [platform]: { session, checkedAt: new Date().toISOString() } };
  await chrome.storage.session.set({ connections });
}

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

registerAutopost();
registerPoshbot();
registerOffersWatch();
registerDelistAlerts();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    if (message?.type === 'DELIST_NOW') { try { sendResponse(await delistNow(message.id)); } catch (error) { sendResponse({ ok: false, message: error instanceof Error ? error.message : 'Delist failed' }); } return; }
    if (message?.type === 'DELIST_GET') { sendResponse({ ok: true, delists: await getDelists() }); return; }
    if (message?.type === 'DELIST_REFRESH') { try { sendResponse({ ok: true, delists: await refreshDelists() }); } catch (error) { sendResponse({ ok: false, message: error instanceof Error ? error.message : 'Could not load' }); } return; }
    if (message?.type === 'DELIST_DONE') { try { sendResponse({ ok: true, delists: await markDelisted(Number(message.id)) }); } catch (error) { sendResponse({ ok: false, message: error instanceof Error ? error.message : 'Could not save' }); } return; }
    if (message?.type === 'DELIST_VERIFY') { try { const r = await verifyDelists(); sendResponse({ ok: true, ...r, delists: await getDelists() }); } catch (error) { sendResponse({ ok: false, message: error instanceof Error ? error.message : 'Check failed' }); } return; }
    if (message?.type === 'WATCH_GET') { sendResponse({ ok: true, watch: await getWatch() }); return; }
    if (message?.type === 'WATCH_SET') { sendResponse({ ok: true, watch: await setWatchOn(Boolean(message.on)) }); return; }
    if (message?.type === 'WATCH_RUN_NOW') { void runWatch({ manual: true }); sendResponse({ ok: true }); return; }
    if (message?.type === 'POSH_GET') { sendResponse({ ok: true, posh: await getPosh() }); return; }
    if (message?.type === 'POSH_SETTINGS') { sendResponse({ ok: true, posh: await setPoshSettings(message.patch ?? {}) }); return; }
    if (message?.type === 'POSH_START') { sendResponse({ ok: true, posh: await startPosh() }); return; }
    if (message?.type === 'POSH_STOP_ALL') { sendResponse({ ok: true, posh: await stopPosh() }); return; }
    if (message?.type === 'POSH_RESUME') { sendResponse({ ok: true, posh: await resumePosh() }); return; }
    if (message?.type === 'POSH_RUN_NOW') { void poshTick({ manual: true }); sendResponse({ ok: true }); return; }
    if (message?.type === 'AUTO_GET') { sendResponse({ ok: true, auto: await getAuto() }); return; }
    if (message?.type === 'AUTO_SET') { sendResponse({ ok: true, auto: await setEnabled(Boolean(message.enabled), message.key) }); return; }
    if (message?.type === 'AUTO_RESUME') {
      const { auto } = await chrome.storage.local.get('auto');
      await chrome.storage.local.set({ auto: { ...(auto ?? {}), paused: '', failuresInRow: 0 } });
      await scheduleNext(0.1, 0.2);
      sendResponse({ ok: true, auto: await getAuto() });
      return;
    }
    if (message?.type === 'AUTO_RUN_NOW') { void runOnce(); sendResponse({ ok: true }); return; }
    if (message?.type === 'QUEUE_DRAFTS') {
      const result = await queueDrafts(message.payload);
      sendResponse({ ok: true, ...result });
      return;
    }
    if (message?.type === 'GET_QUEUE') {
      const state = await getState();
      sendResponse({ ok: true, ...state });
      return;
    }
    if (message?.type === 'CLEAR_QUEUE') {
      await chrome.storage.session.set({ queue: [] });
      sendResponse({ ok: true });
      return;
    }
    if (message?.type === 'OPEN_LISTING_FORM') {
      if (!isMarketplace(message.marketplace)) throw new Error('Unsupported marketplace.');
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.id) await chrome.tabs.update(tab.id, { url: startUrls[message.marketplace] });
      sendResponse({ ok: true });
      return;
    }
    if (message?.type === 'PROBE_SESSION') {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) throw new Error('No active tab found.');
      const platform = platformFromUrl(tab.url ?? '');
      if (!platform) throw new Error('Open Poshmark, Depop, or Mercari in the active tab first.');
      const result = await chrome.tabs.sendMessage(tab.id, { type: 'PROBE_SESSION', platform });
      if (result?.session) await reportSession(platform, result.session);
      sendResponse({ ok: true, platform, session: result?.session ?? 'unknown' });
      return;
    }
    if (message?.type === 'SESSION_REPORT') {
      await reportSession(message.platform, message.session);
      sendResponse({ ok: true });
      return;
    }
    if (message?.type === 'FILL_DRAFT') {
      const draft = message.draft;
      if (!draft || !isMarketplace(draft.marketplace)) throw new Error('Invalid draft request.');
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) throw new Error('No active tab found.');
      const platform = platformFromUrl(tab.url ?? '');
      if (platform !== draft.marketplace) throw new Error(`Open the ${draft.marketplace} listing form first, then choose Fill draft.`);
      const { photosByItem } = await getState();
      const photos = Array.isArray(photosByItem[String(draft.itemId)]) ? photosByItem[String(draft.itemId)] : [];
      const result = await chrome.tabs.sendMessage(tab.id, { type: 'FILL_DRAFT', draft: { ...draft, photos } });
      const status = result?.ok ? 'prefilled' : 'needs_attention';
      await updateQueueEntry(draft.draftId, { state: status, lastAttemptAt: new Date().toISOString(), result: result?.message ?? '' });
      await publishToCrossLinkOS({ type: 'FILL_STATUS', update: { draftId: draft.draftId, status } });
      sendResponse({ ok: Boolean(result?.ok), status, message: result?.message ?? 'The marketplace form could not be filled.' });
      return;
    }
    sendResponse({ ok: false, error: 'Unknown extension request.' });
  })().catch((error) => sendResponse({ ok: false, error: error instanceof Error ? error.message : 'Unexpected extension error.' }));
  return true;
});
