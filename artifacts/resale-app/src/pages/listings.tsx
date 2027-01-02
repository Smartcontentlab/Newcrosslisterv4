import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronRight, ExternalLink, Loader2, RotateCcw, Search, Send, ShieldCheck } from 'lucide-react';
import { Link } from 'wouter';
import ItemImage from '@/components/ItemImage';
import { PageHeader } from '@/components/PageHeader';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useToast } from '@/hooks/use-toast';
import { apiFetch } from '@/lib/supabase';
import { preparePhotosForHandoff } from '@/lib/photo-handoff';
import { depopHandoffFields, mapListingFields } from '@/lib/marketplace-catalog';

const MARKETPLACES = ['poshmark', 'depop', 'mercari'] as const;
type Marketplace = (typeof MARKETPLACES)[number];
type DraftStatus = 'draft' | 'ready' | 'approved' | 'prefilled' | 'draft_saved' | 'published' | 'sold' | 'delisted' | 'needs_attention';
// Missing draft fields are stored as item keys ("marketplaceDetails.originalPrice"); show their labels.
const missingLabels = (draft: { missingFields: string[]; requiredFields?: Array<{ key: string; label?: string }> }) =>
  draft.missingFields.map((key) => draft.requiredFields?.find((field) => field.key === key)?.label ?? key.replace(/^marketplaceDetails\./, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase()));
// Which Listing studio section holds the missing fields, so "Fix it" lands on it.
const fixSection = (missing: string[]) => (missing.length > 0 && missing.every((key) => key.startsWith('marketplaceDetails.') || key === 'photos') && missing.some((key) => key.startsWith('marketplaceDetails.')) ? 'marketplace-details' : 'listing-details');
type Draft = { id: number; marketplace: Marketplace; status: DraftStatus; title: string | null; description: string | null; tags: string[]; price: number; missingFields: string[]; requiredFields?: Array<{ key: string; label?: string; value?: string | number | boolean | null }>; externalUrl?: string | null; externalListingId?: string | null; updatedAt: string; };
type BoardItem = { item: { id: number; title: string; brand?: string | null; category?: string | null; size?: string | null; color?: string | null; weight?: number | null; sku?: string | null; measurements?: string | null; condition: string; price: number; marketplaceDetails?: Record<string, unknown> | null; photos: string[]; photoRecords?: Array<{ original: string; processed?: string | null; active: 'original' | 'processed' }>; updatedAt: string; }; drafts: Draft[]; };
type SelectedDraft = { row: BoardItem; draft: Draft | null; marketplace: Marketplace } | null;

const statusMeta: Record<DraftStatus, { label: string; className: string; summary: string }> = {
  draft: { label: 'Needs details', className: 'border-warning/35 bg-warning-tint text-warning', summary: 'The CrossLinkOS draft exists but needs the listed required details.' },
  ready: { label: 'Ready to push', className: 'border-border bg-accent-tint text-foreground', summary: 'The draft is complete in CrossLinkOS and ready to send to your extension. It has not been posted or saved in the marketplace.' },
  approved: { label: 'Approved — auto-post', className: 'border-foreground bg-accent-tint text-foreground', summary: 'You approved this draft. The extension posts it in your Chrome on its next check, when auto-post is turned on there, and marks it Live with the link.' },
  prefilled: { label: 'Prefilled — review', className: 'border-input bg-accent-tint text-foreground', summary: 'The extension reported that it filled the open marketplace form. Review every field and save or publish manually.' },
  draft_saved: { label: 'Draft saved', className: 'border-border bg-success-tint text-foreground', summary: 'You confirmed the marketplace draft was saved after review. CrossLinkOS does not assume it is live.' },
  published: { label: 'Live', className: 'border-border bg-success-tint text-foreground', summary: 'You confirmed this listing is live on the marketplace.' },
  sold: { label: 'Sold', className: 'border-border bg-success-tint text-foreground', summary: 'This platform recorded the sale.' },
  delisted: { label: 'Delisted', className: 'border-muted-foreground/35 bg-muted text-muted-foreground', summary: 'You confirmed this remaining-platform listing was removed.' },
  needs_attention: { label: 'Needs attention', className: 'border-destructive bg-destructive/10 text-destructive', summary: 'This platform draft needs your review before it can move forward.' },
};

/** Everything the extension can fill beyond the copy: the item's own fields, overlaid with this platform's saved values. */
function handoffDetails(row: BoardItem, draft: Draft): Record<string, string> {
  const details: Record<string, string> = {};
  const put = (key: string, value: unknown) => { if (value !== null && value !== undefined && String(value).trim() !== '') details[key] = String(value).trim(); };
  put('brand', row.item.brand); put('category', row.item.category); put('size', row.item.size); put('color', row.item.color);
  put('condition', row.item.condition); put('weight', row.item.weight); put('sku', row.item.sku); put('measurements', row.item.measurements);
  for (const [key, value] of Object.entries(row.item.marketplaceDetails ?? {})) if (typeof value !== 'object') put(key, value);
  for (const field of draft.requiredFields ?? []) if (!['title', 'description', 'price', 'photos'].includes(field.key)) put(field.key.replace(/^marketplaceDetails\./, ''), field.value);
  const mapped = mapListingFields({ department: details.department, category: details.category, subcategory: details.subcategory, size: details.size, title: row.item.title });
  if (mapped.department) details.department = mapped.department;
  if (mapped.category) details.category = mapped.category;
  if (mapped.subcategory) details.subcategory = mapped.subcategory;
  if (mapped.size) details.size = mapped.size;
  if (draft.marketplace === 'depop') Object.assign(details, depopHandoffFields(details));
  return details;
}

function photoFor(row: BoardItem) {
  const record = row.item.photoRecords?.[0];
  return record?.active === 'processed' && record.processed ? record.processed : record?.original ?? row.item.photos?.[0];
}
function draftFor(row: BoardItem, marketplace: Marketplace) { return row.drafts.find((draft) => draft.marketplace === marketplace) ?? null; }
function itemStage(row: BoardItem) {
  const drafts = row.drafts;
  if (!drafts.length) return 'Needs drafts';
  if (drafts.some((draft) => draft.status === 'needs_attention' || draft.status === 'draft')) return 'Needs details';
  const live = drafts.filter((draft) => draft.status === 'published').length;
  if (live === 3) return 'Live on all 3';
  if (live > 0) return `Live on ${live}/3`;
  if (drafts.some((draft) => draft.status === 'prefilled')) return 'Pushed for review';
  if (drafts.some((draft) => draft.status === 'draft_saved')) return 'Draft saved';
  return 'Ready to push';
}

export default function Listings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedItemIds, setSelectedItemIds] = useState<Set<number>>(new Set());
  const [selectedDraft, setSelectedDraft] = useState<SelectedDraft>(null);
  const [liveUrl, setLiveUrl] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const boardQuery = useQuery({
    queryKey: ['workflow', 'draft-board'],
    queryFn: async () => {
      const response = await apiFetch('/api/workflow/draft-board');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load the Draft Board');
      return data as BoardItem[];
    },
  });

  const rows = useMemo(() => {
    const source = boardQuery.data ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return source;
    return source.filter(({ item }) => [item.title, item.brand, item.category, item.sku].filter(Boolean).some((value) => String(value).toLowerCase().includes(term)));
  }, [boardQuery.data, search]);
  const selectedRows = useMemo(() => (boardQuery.data ?? []).filter((row) => selectedItemIds.has(row.item.id)), [boardQuery.data, selectedItemIds]);
  const readySelections = useMemo(() => selectedRows.flatMap((row) => row.drafts.filter((draft) => draft.status === 'ready').map((draft) => ({ itemId: row.item.id, draftId: draft.id, marketplace: draft.marketplace }))), [selectedRows]);
  const toHandoff = (row: BoardItem, draft: Draft) => {
    const photoCount = row.item.photoRecords?.length ?? row.item.photos?.length ?? 0;
    return { itemId: row.item.id, draftId: draft.id, marketplace: draft.marketplace, title: draft.title ?? row.item.title, description: draft.description ?? '', tags: draft.tags, price: draft.price, details: handoffDetails(row, draft), photoCount, photoNotice: photoCount ? `${photoCount} photo(s) are sent with this handoff. Check them in the marketplace form before saving.` : 'This item has no photos yet.' };
  };
  const extensionHandoffDrafts = useMemo(() => selectedRows.flatMap((row) => row.drafts.filter((draft) => draft.status === 'ready').map((draft) => toHandoff(row, draft))), [selectedRows]);
  const toggleRow = (itemId: number) => setSelectedItemIds((current) => { const next = new Set(current); if (next.has(itemId)) next.delete(itemId); else next.add(itemId); return next; });

  const updateDraft = async (draftId: number, body: Partial<Pick<Draft, 'status' | 'title' | 'description' | 'tags' | 'price' | 'externalUrl'>>) => {
    setIsUpdating(true);
    try {
      const response = await apiFetch(`/api/workflow/marketplace-drafts/${draftId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Could not update this platform draft. Refresh the page and try again.');
      await queryClient.invalidateQueries({ queryKey: ['workflow', 'draft-board'] });
      if (selectedDraft?.draft?.id === draftId) setSelectedDraft((current) => current ? { ...current, draft: data } : current);
      toast({ title: 'Platform state updated', description: statusMeta[data.status as DraftStatus]?.summary ?? 'The status was saved.' });
      return data as Draft;
    } catch (error) {
      toast({ title: 'Update failed', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' });
      return null;
    } finally { setIsUpdating(false); }
  };

  useEffect(() => {
    const receiveExtensionStatus = async (event: Event) => {
      const detail = (event as CustomEvent<{ updates?: Array<{ draftId: number; status: 'prefilled' | 'needs_attention' }>; draftId?: number; status?: 'prefilled' | 'needs_attention' }>).detail;
      const updates = detail?.updates ?? (detail?.draftId && detail.status ? [{ draftId: detail.draftId, status: detail.status }] : []);
      if (!updates.length) return;
      await Promise.all(updates.map(async (update) => {
        const response = await apiFetch(`/api/workflow/marketplace-drafts/${update.draftId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: update.status }) });
        if (!response.ok) throw new Error('Could not record extension fill status');
      }));
      await queryClient.invalidateQueries({ queryKey: ['workflow', 'draft-board'] });
      toast({ title: 'Extension status recorded', description: updates.some((update) => update.status === 'prefilled') ? 'The marketplace form was filled for your review. It is not saved or published yet.' : 'The extension reported a form issue for your review.' });
    };
    window.addEventListener('crosslinkos:extension-fill-status', receiveExtensionStatus as EventListener);
    return () => window.removeEventListener('crosslinkos:extension-fill-status', receiveExtensionStatus as EventListener);
  }, [queryClient, toast]);

  /** Photos go once per item, not once per platform draft: the extension's session quota is small. */
  const collectHandoffPhotos = async (drafts = extensionHandoffDrafts, rows = selectedRows) => {
    const itemIds = new Set(drafts.map((draft) => draft.itemId));
    const entries = await Promise.all(Array.from(itemIds).map(async (itemId) => {
      const row = rows.find(({ item }) => item.id === itemId);
      const sources = row?.item.photoRecords?.length
        ? row.item.photoRecords.map((photo) => (photo.active === 'processed' && photo.processed ? photo.processed : photo.original))
        : row?.item.photos ?? [];
      const prepared = await preparePhotosForHandoff(sources);
      return [itemId, prepared] as const;
    }));
    return {
      photosByItem: Object.fromEntries(entries.map(([itemId, prepared]) => [itemId, prepared.photos])),
      skipped: entries.reduce((total, [, prepared]) => total + prepared.skipped, 0),
    };
  };

  const prepareExtensionHandoff = async (drafts = extensionHandoffDrafts, rows = selectedRows) => {
    if (!drafts.length) { toast({ title: 'No ready drafts selected', description: 'Select items that have at least one “Ready to push” P/D/M draft. To resend one, open it and choose Move back to Ready to push.' }); return; }
    let photosByItem: Record<number, string[]> = {};
    let skippedPhotos = 0;
    try {
      const prepared = await collectHandoffPhotos(drafts, rows);
      photosByItem = prepared.photosByItem;
      skippedPhotos = prepared.skipped;
    } catch (error) {
      toast({ title: 'Photos could not be prepared', description: `${error instanceof Error ? error.message : 'Unknown error'}. Continuing with text only; upload photos by hand.`, variant: 'destructive' });
    }
    let acknowledged = false;
    const receiveHandoff = (event: Event) => {
      const detail = (event as CustomEvent<{ ok?: boolean; error?: string; droppedPhotos?: number; queueNotice?: string }>).detail;
      acknowledged = true;
      window.removeEventListener('crosslinkos:extension-handoff-status', receiveHandoff as EventListener);
      if (detail?.ok) toast({ title: detail.droppedPhotos ? 'Extension handoff prepared with photo warnings' : 'Extension handoff prepared', description: `${drafts.length} ready marketplace form(s) are queued locally${skippedPhotos ? `, ${skippedPhotos} photo(s) left out to fit the extension's limit` : ''}${detail.queueNotice ? `. ${detail.queueNotice}` : ''}. Open the matching marketplace listing form, choose Fill, confirm category and shipping, then manually save or publish.`, variant: detail.droppedPhotos || skippedPhotos ? 'destructive' : undefined });
      else toast({ title: 'Extension handoff failed', description: detail?.error || 'Install or enable the CrossLinkOS Chrome extension, then try again.', variant: 'destructive' });
    };
    window.addEventListener('crosslinkos:extension-handoff-status', receiveHandoff as EventListener);
    window.dispatchEvent(new CustomEvent('crosslinkos:extension-handoff', { detail: { version: 2, preparedAt: new Date().toISOString(), drafts, photosByItem } }));
    window.setTimeout(() => {
      if (acknowledged) return;
      window.removeEventListener('crosslinkos:extension-handoff-status', receiveHandoff as EventListener);
      toast({ title: 'Extension not detected', description: 'Install or enable the CrossLinkOS Chrome extension, then prepare this handoff again.', variant: 'destructive' });
    }, 1100);
  };
  const confirmLive = async () => {
    if (!selectedDraft?.draft) return;
    const body: { status: 'published'; externalUrl?: string } = { status: 'published' };
    if (liveUrl.trim()) body.externalUrl = liveUrl.trim();
    const updated = await updateDraft(selectedDraft.draft.id, body);
    if (updated) setLiveUrl('');
  };

  const activeDraft = selectedDraft?.draft;
  const activeMeta = activeDraft ? statusMeta[activeDraft.status] : null;
  if (boardQuery.isLoading) return <div className="h-64 animate-pulse rounded-none border border-border bg-muted" />;
  if (boardQuery.isError) return <div className="rounded-none border border-destructive bg-destructive/10 p-6 text-sm text-destructive">{boardQuery.error instanceof Error ? boardQuery.error.message : 'Could not load the Draft Board.'}</div>;

  return <div className="space-y-6">
    <PageHeader
      label="Listings / draft board"
      title="One item. Three clear marketplace states."
      description="Each row is one physical item. Click a P, D or M chip to review that platform’s draft, and confirm only the actions you have actually completed."
      actions={<Link href="/listing-studio" className="inline-flex h-[42px] items-center justify-center gap-2 border-2 border-foreground bg-primary px-[18px] text-xs font-extrabold uppercase tracking-[0.05em] text-primary-foreground transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-95">Create a listing <ChevronRight size={16} /></Link>}
    />
    <section className="cx-panel rounded-none p-4 sm:p-5"><div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div className="relative w-full lg:max-w-md"><Search size={16} className="absolute left-3 top-3 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search item, brand, category, or SKU…" className="bg-card pl-9" /></div><div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className="rounded-none border border-border bg-card px-3 py-2">{rows.length} active item{rows.length === 1 ? '' : 's'}</span><span className="rounded-none border border-border bg-accent-tint px-3 py-2">P = Poshmark · D = Depop · M = Mercari</span></div></div>{selectedItemIds.size > 0 && <div className="mt-4 flex flex-col gap-3 rounded-none border border-border bg-accent-tint p-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-foreground"><span className="font-bold">{selectedItemIds.size}</span> item{selectedItemIds.size === 1 ? '' : 's'} selected · <span className="font-bold text-foreground">{readySelections.length}</span> ready P/D/M form{readySelections.length === 1 ? '' : 's'} queued. The extension fills one matching marketplace form at a time; you review required category, photo, and shipping choices, then manually save or publish.</p><button type="button" onClick={() => { void prepareExtensionHandoff(); }} className="inline-flex items-center justify-center gap-2 rounded-none border border-border bg-accent-tint px-3 py-2 text-xs font-bold text-foreground hover:bg-accent-tint"><Send size={14} />Queue ready P/D/M forms</button></div>}</section>
    <section className="overflow-hidden rounded-none border border-border bg-card">{rows.length === 0 ? <div className="p-12 text-center"><p className="font-semibold text-foreground">No active items match this view.</p><p className="mt-2 text-sm text-muted-foreground">Create a canonical listing, then generate P/D/M drafts to see it here.</p></div> : <div className="overflow-x-auto"><table className="min-w-[980px] w-full text-left"><thead className="border-b border-border bg-card font-semibold text-[0.6rem] uppercase tracking-wider text-muted-foreground"><tr><th className="w-12 px-4 py-4"><span className="sr-only">Select</span></th><th className="px-4 py-4">Item</th><th className="px-4 py-4">Price / condition</th><th className="px-4 py-4">Overall stage</th><th className="px-4 py-4 text-center">P</th><th className="px-4 py-4 text-center">D</th><th className="px-4 py-4 text-center">M</th></tr></thead><tbody className="divide-y divide-border/70">{rows.map((row) => <tr key={row.item.id} className="transition hover:bg-white/[0.025]"><td className="px-4 py-4"><input aria-label={`Select ${row.item.title}`} type="checkbox" checked={selectedItemIds.has(row.item.id)} onChange={() => toggleRow(row.item.id)} className="h-4 w-4 accent-primary" /></td><td className="px-4 py-4"><div className="flex items-center gap-3"><ItemImage src={photoFor(row)} alt={row.item.title} className="h-11 w-11 rounded-none border border-border object-cover" iconSize={16} /><div className="min-w-0"><p className="max-w-[280px] truncate text-sm font-bold text-foreground">{row.item.title}</p><p className="mt-1 text-xs text-muted-foreground">{[row.item.brand, row.item.category, row.item.size].filter(Boolean).join(' · ') || 'No item details yet'}</p></div></div></td><td className="px-4 py-4"><p className="font-semibold text-xs text-foreground">${Number(row.item.price || 0).toFixed(2)}</p><p className="mt-1 text-xs capitalize text-muted-foreground">{row.item.condition.replace('_', ' ')}</p></td><td className="px-4 py-4"><span className="rounded-none border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground">{itemStage(row)}</span></td>{MARKETPLACES.map((marketplace) => { const draft = draftFor(row, marketplace); const meta = draft ? statusMeta[draft.status] : null; return <td key={marketplace} className="px-4 py-4 text-center"><button type="button" onClick={() => { setSelectedDraft({ row, draft, marketplace }); setLiveUrl(draft?.externalUrl ?? ''); }} className={`min-w-24 rounded-none border px-2 py-2 text-center transition hover:brightness-110 ${meta ? meta.className : 'border-border bg-card text-muted-foreground hover:border-border'}`}><span className="block font-semibold text-[0.58rem] uppercase tracking-wider">{marketplace[0]}</span><span className="mt-1 block text-[0.62rem] font-semibold">{meta?.label ?? 'No draft'}</span></button></td>; })}</tr>)}</tbody></table></div>}</section>
    <section className="grid gap-3 md:grid-cols-3"><div className="rounded-none border border-border bg-accent-tint p-4"><p className="font-semibold text-[0.6rem] uppercase tracking-wider text-foreground">Ready to push</p><p className="mt-2 text-sm leading-5 text-muted-foreground">The CrossLinkOS copy is complete. It is ready to fill in the marketplace form, but is not yet saved or live there.</p></div><div className="rounded-none border border-input bg-accent-tint p-4"><p className="font-semibold text-[0.6rem] uppercase tracking-wider text-foreground">Prefilled — review</p><p className="mt-2 text-sm leading-5 text-muted-foreground">The extension filled an open marketplace form. You still review and save or publish manually.</p></div><div className="rounded-none border border-border bg-success-tint p-4"><p className="font-semibold text-[0.6rem] uppercase tracking-wider text-foreground">Live</p><p className="mt-2 text-sm leading-5 text-muted-foreground">You confirmed publication; record the marketplace URL if you have it for easier later delisting.</p></div></section>
    <Sheet open={Boolean(selectedDraft)} onOpenChange={(open) => { if (!open) setSelectedDraft(null); }}><SheetContent side="right" className="w-full overflow-y-auto border-border bg-background sm:max-w-xl"><SheetHeader><p className="cx-eyebrow">Platform draft review</p><SheetTitle>{selectedDraft?.row.item.title}</SheetTitle><SheetDescription>{selectedDraft ? `${selectedDraft.marketplace[0].toUpperCase()}${selectedDraft.marketplace.slice(1)} · ${activeMeta?.label ?? 'No draft yet'}` : ''}</SheetDescription></SheetHeader>{selectedDraft && !activeDraft ? <div className="mt-8 rounded-none border border-dashed border-border bg-card p-5"><p className="font-extrabold uppercase tracking-[0.05em]">No {selectedDraft.marketplace} draft exists yet.</p><p className="mt-2 text-xs leading-6 text-muted-foreground">Your saved details are kept. Open the item and click Generate P/D/M at the bottom; nothing needs to be typed again.</p><Link href={`/listing-studio?item=${selectedDraft.row.item.id}`} className="mt-4 inline-flex items-center gap-2 border-2 border-foreground bg-primary px-3 py-2 text-xs font-extrabold uppercase tracking-[0.05em] text-primary-foreground hover:bg-accent-hover">Open this item to generate drafts <ChevronRight size={14} /></Link></div> : activeDraft && activeMeta ? <div className="mt-7 space-y-5"><div className={`rounded-none border p-4 ${activeMeta.className}`}><div className="flex items-start gap-3"><ShieldCheck size={18} className="mt-0.5 shrink-0" /><div><p className="font-extrabold uppercase tracking-[0.05em]">{activeMeta.label}</p><p className="mt-1 text-xs leading-5 opacity-90">{activeMeta.summary}</p></div></div></div><div><Label>Draft title</Label><Input value={activeDraft.title ?? ''} readOnly className="mt-2 bg-card" /></div><div><Label>Draft description</Label><Textarea value={activeDraft.description ?? ''} readOnly className="mt-2 min-h-44 bg-card" /></div><div><Label>Tags</Label><Input value={activeDraft.tags.join(', ')} readOnly className="mt-2 bg-card" /></div><div className="grid grid-cols-2 gap-3"><div><Label>List price</Label><Input value={`$${Number(activeDraft.price ?? 0).toFixed(2)}`} readOnly className="mt-2 bg-card" /></div><div><Label>Marketplace URL</Label><Input value={liveUrl} onChange={(event) => setLiveUrl(event.target.value)} placeholder="Optional after publish" className="mt-2 bg-card" />{activeDraft.externalUrl && <a href={activeDraft.externalUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.05em] text-foreground hover:underline">Open listing <ExternalLink size={13} /></a>}</div></div>{activeDraft.missingFields.length > 0 && <div className="rounded-none border border-warning/30 bg-warning-tint p-4"><p className="text-xs font-extrabold uppercase tracking-[0.05em] text-warning">Still needs: {missingLabels(activeDraft).join(', ')}</p><p className="mt-2 text-xs leading-5 text-foreground">Open the item, fill these in and click Save &amp; Continue. The draft updates to Ready to push on its own.</p><Link href={`/listing-studio?item=${selectedDraft!.row.item.id}&focus=${fixSection(activeDraft.missingFields)}`} className="mt-3 inline-flex items-center gap-2 border-2 border-foreground bg-primary px-3 py-2 text-xs font-extrabold uppercase tracking-[0.05em] text-primary-foreground hover:bg-accent-hover">Fix it in Listing studio <ChevronRight size={14} /></Link></div>}{activeDraft.missingFields.length === 0 && <Link href={`/listing-studio?item=${selectedDraft!.row.item.id}`} className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.05em] text-foreground hover:underline">Edit this item in Listing studio <ChevronRight size={14} /></Link>}<div className="grid gap-2">{activeDraft.status === 'ready' && <div className="grid gap-1"><button type="button" onClick={() => { const row = selectedDraft!.row; void prepareExtensionHandoff([toHandoff(row, activeDraft)], [row]); }} className="rounded-none bg-primary border-2 border-foreground hover:bg-accent-hover px-3 py-3 text-xs font-extrabold uppercase tracking-[0.05em] text-primary-foreground"><Send size={15} className="mr-2 inline" />Send to {activeDraft.marketplace} with the extension</button><p className="text-[0.68rem] leading-5 text-muted-foreground">Then open the CrossLinkOS Draft Fill panel in Chrome (puzzle piece icon), Refresh queue, and use Open form, then Fill draft. Come back here and confirm once it is live.</p>{['poshmark', 'depop'].includes(activeDraft.marketplace) && <button type="button" disabled={isUpdating} onClick={() => updateDraft(activeDraft.id, { status: 'approved' })} className="mt-1 rounded-none border-2 border-foreground bg-card px-3 py-2.5 text-xs font-extrabold uppercase tracking-[0.05em] text-foreground hover:bg-accent-tint disabled:opacity-50"><Check size={15} className="mr-2 inline" />Approve for auto-post</button>}</div>}{activeDraft.status === 'approved' && <div className="grid gap-1"><button type="button" disabled={isUpdating} onClick={() => updateDraft(activeDraft.id, { status: 'ready' })} className="rounded-none border-2 border-foreground bg-card px-3 py-2.5 text-xs font-extrabold uppercase tracking-[0.05em] text-foreground hover:bg-accent-tint disabled:opacity-50"><RotateCcw size={15} className="mr-2 inline" />Cancel auto-post</button><p className="text-[0.68rem] leading-5 text-muted-foreground">Waiting for the extension's auto-post. Cancel to keep it as Ready to push.</p></div>}<p className="pt-2 text-[0.68rem] font-extrabold uppercase tracking-[0.05em] text-muted-foreground">After you post it on the marketplace</p><button type="button" disabled={isUpdating} onClick={() => updateDraft(activeDraft.id, { status: 'draft_saved' })} className="rounded-none border border-border bg-success-tint px-3 py-2.5 text-xs font-extrabold uppercase tracking-[0.05em] text-foreground hover:bg-success-tint disabled:opacity-50"><Check size={15} className="mr-2 inline" />I saved the marketplace draft</button><button type="button" disabled={isUpdating} onClick={confirmLive} className="rounded-none bg-primary border-2 border-foreground hover:bg-accent-hover px-3 py-2.5 text-xs font-extrabold uppercase tracking-[0.05em] text-primary-foreground  disabled:opacity-50">{isUpdating ? <Loader2 size={15} className="mr-2 inline animate-spin" /> : <ExternalLink size={15} className="mr-2 inline" />}I reviewed and published it</button>{activeDraft.status === 'ready' || !['needs_attention', 'prefilled', 'draft_saved'].includes(activeDraft.status) ? <button type="button" disabled={isUpdating} onClick={() => updateDraft(activeDraft.id, { status: 'needs_attention' })} className="rounded-none border border-destructive bg-destructive/10 px-3 py-2.5 text-xs font-extrabold uppercase tracking-[0.05em] text-destructive hover:bg-destructive/15 disabled:opacity-50">Mark needs attention</button> : <button type="button" disabled={isUpdating} onClick={() => updateDraft(activeDraft.id, { status: 'ready' })} className="rounded-none border-2 border-foreground bg-card px-3 py-2.5 text-xs font-extrabold uppercase tracking-[0.05em] text-foreground hover:bg-accent-tint disabled:opacity-50"><RotateCcw size={15} className="mr-2 inline" />Move back to Ready to push</button>}</div>{['needs_attention', 'prefilled', 'draft_saved'].includes(activeDraft.status) && <p className="text-[0.68rem] leading-5 text-muted-foreground">Only drafts that are Ready to push go to the extension. Move this one back to send it again, for example after a fill went wrong or to undo Needs attention.</p>}<p className="text-[0.68rem] leading-5 text-muted-foreground">CrossLinkOS records only your confirmation here. It does not publish, inspect your marketplace session, or claim a marketplace draft exists without your review.</p></div> : null}</SheetContent></Sheet>
  </div>;
}
