import { PageHeader } from '@/components/PageHeader';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Truck } from 'lucide-react';
import { Link } from 'wouter';
import { useToast } from '@/hooks/use-toast';
import { apiFetch } from '@/lib/supabase';

type Stage = 'sold' | 'pulled' | 'packed' | 'printed' | 'shipped';
type Card = {
  orderId: number; itemTitle: string; sku: string | null; marketplace: string; buyer: string | null;
  soldFor: number; listedAt: number; percentOfList: number | null; profit: number; soldAt: string; stage: Stage;
};

// Shay's flow: SOLD -> PULL -> PACK -> PRINT -> SHIPPED. Each column's button moves a card to the next.
const COLUMNS: { stage: Stage; title: string; hint: string; next: string }[] = [
  { stage: 'sold', title: 'Sold', hint: 'Find it on the rack', next: 'Pulled' },
  { stage: 'pulled', title: 'Pulled', hint: 'Pack it', next: 'Packed' },
  { stage: 'packed', title: 'Packed', hint: 'Print the label', next: 'Label printed' },
  { stage: 'printed', title: 'Label printed', hint: 'Drop it off or scan the QR', next: 'Shipped' },
  { stage: 'shipped', title: 'Shipped', hint: 'Last 7 days', next: '' },
];
const ORDER: Stage[] = COLUMNS.map((c) => c.stage);
const money = (v: number) => `$${Number(v || 0).toFixed(2)}`;
const site = (m: string) => ({ poshmark: 'Poshmark', depop: 'Depop', mercari: 'Mercari', ebay: 'eBay' }[m] ?? m);
const ageOf = (iso: string) => { const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000); return d <= 0 ? 'today' : d === 1 ? '1 day ago' : `${d} days ago`; };

export default function Shipping() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<number | null>(null);
  const query = useQuery({
    queryKey: ['fulfillment'],
    queryFn: async () => { const r = await apiFetch('/api/fulfillment'); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Could not load'); return d as Card[]; },
    refetchInterval: 2 * 60 * 1000,
  });
  const cards = query.data ?? [];
  const open = cards.filter((c) => c.stage !== 'shipped').length;

  const move = async (card: Card, stage: Stage) => {
    setBusy(card.orderId);
    try {
      const r = await apiFetch(`/api/fulfillment/${card.orderId}/stage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stage }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Could not save');
      await queryClient.invalidateQueries({ queryKey: ['fulfillment'] });
      void queryClient.invalidateQueries({ queryKey: ['/api/orders'] });
      if (stage === 'shipped') toast({ title: 'Marked shipped', description: card.itemTitle });
    } catch (e) { toast({ title: 'Not saved', description: e instanceof Error ? e.message : 'Retry', variant: 'destructive' }); } finally { setBusy(null); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        label="Sales / sold · pull · pack · print · ship"
        title="Fulfillment"
        badge={open ? `${open} to ship` : undefined}
        description="Every sale lands in Sold by itself (recorded by you, Hermes or the Offers & Sales watch). Move each one along as you go."
        actions={<Link href="/offers" className="inline-flex h-11 items-center rounded-none border border-foreground px-5 text-xs font-extrabold uppercase tracking-[0.05em] hover:bg-muted">Offers & sales</Link>}
      />
      {query.isLoading ? <div className="h-64 animate-pulse border border-border bg-muted" />
        : query.isError ? <p className="text-sm text-destructive">{query.error instanceof Error ? query.error.message : 'Could not load.'}</p>
        : !cards.length ? <div className="border-2 border-dashed border-border bg-card p-12 text-center"><Truck className="mx-auto text-muted-foreground" size={26} /><p className="mt-3 font-semibold">Nothing to ship.</p><p className="mt-1 text-sm text-muted-foreground">New sales show up here by themselves.</p></div>
        : <div className="grid gap-4 overflow-x-auto pb-2 lg:grid-cols-5">
          {COLUMNS.map((column) => {
            const list = cards.filter((c) => c.stage === column.stage);
            return <section key={column.stage} className="min-w-[230px] border-2 border-border bg-muted" aria-label={column.title}>
              <header className="border-b border-border px-4 py-3"><p className="text-xs font-extrabold uppercase tracking-[0.08em]">{column.title} <span className="text-muted-foreground">· {list.length}</span></p><p className="mt-0.5 text-xs text-muted-foreground">{column.hint}</p></header>
              <div className="space-y-3 p-3">
                {list.map((card) => {
                  const index = ORDER.indexOf(card.stage);
                  return <article key={card.orderId} className="border border-border bg-card p-3">
                    <p className="font-semibold leading-snug text-foreground">{card.itemTitle}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{site(card.marketplace)}{card.buyer ? ` · @${card.buyer}` : ''} · sold {ageOf(card.soldAt)}{card.sku ? ` · ${card.sku}` : ''}</p>
                    <p className="mt-2 text-sm"><span className="font-semibold">{money(card.soldFor)}</span>{card.listedAt ? <span className="text-muted-foreground"> · listed {money(card.listedAt)}{card.percentOfList != null && card.percentOfList < 100 ? ` (${card.percentOfList}%)` : card.percentOfList === 100 ? ' (full price)' : ''}</span> : null}</p>
                    <p className="text-xs text-muted-foreground">Profit {money(card.profit)}</p>
                    <div className="mt-3 flex gap-2">
                      {index > 0 && <button type="button" aria-label={`Back to ${COLUMNS[index - 1].title}`} disabled={busy === card.orderId} onClick={() => void move(card, ORDER[index - 1])} className="h-9 border border-border px-2 text-muted-foreground hover:bg-muted disabled:opacity-50"><ArrowLeft size={14} /></button>}
                      {column.next && <button type="button" disabled={busy === card.orderId} onClick={() => void move(card, ORDER[index + 1])} className="inline-flex h-9 flex-1 items-center justify-center gap-1 border-2 border-foreground bg-primary px-2 text-[0.7rem] font-extrabold uppercase tracking-[0.05em] text-primary-foreground hover:bg-accent-hover disabled:opacity-50">{column.next} <ArrowRight size={14} /></button>}
                    </div>
                  </article>;
                })}
              </div>
            </section>;
          })}
        </div>}
    </div>
  );
}
