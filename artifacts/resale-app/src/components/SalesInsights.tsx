import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/supabase';

type Group = { key: string; sales: number; revenue: number; profit: number; avgPercentOfList: number | null; avgDaysToSell: number | null; avgProfit: number };
type Row = { orderId: number; title: string; brand: string | null; marketplace: string; listedPrice: number; soldPrice: number; percentOfList: number | null; offerTaken: boolean; fees: number; profit: number; daysToSell: number | null; soldAt: string; otherSites: string[] };
type Insights = {
  rows: Row[];
  totals: { sales: number; revenue: number; profit: number; fees: number; avgPercentOfList: number | null; avgDaysToSell: number | null; offersTakenShare: number | null };
  byMarketplace: Group[]; byBrand: Group[]; byCategory: Group[]; byPriceBand: Group[];
};

const money = (v: number) => `$${(v ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const site = (m: string) => ({ poshmark: 'Poshmark', depop: 'Depop', mercari: 'Mercari', ebay: 'eBay' }[m] ?? m);
const days = (d: number | null) => (d == null ? '–' : d < 1 ? 'under a day' : `${Math.round(d)} day${Math.round(d) === 1 ? '' : 's'}`);

function GroupTable({ title, groups, label = (k: string) => k }: { title: string; groups: Group[]; label?: (k: string) => string }) {
  if (!groups.length) return null;
  return <section className="border-2 border-border bg-card" aria-label={title}>
    <h3 className="border-b border-border px-5 py-3 text-[0.875rem] font-extrabold">{title}</h3>
    <table className="w-full text-sm">
      <thead><tr className="text-left text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground"><th className="px-5 py-2">Group</th><th className="px-2 py-2 text-right">Sold</th><th className="px-2 py-2 text-right">% of asking</th><th className="px-2 py-2 text-right">Days to sell</th><th className="px-5 py-2 text-right">Profit</th></tr></thead>
      <tbody>{groups.slice(0, 6).map((g) => <tr key={g.key} className="border-t border-border"><td className="px-5 py-2 font-medium">{label(g.key)}</td><td className="px-2 py-2 text-right tabular-nums">{g.sales}</td><td className="px-2 py-2 text-right tabular-nums">{g.avgPercentOfList == null ? '–' : `${g.avgPercentOfList}%`}</td><td className="px-2 py-2 text-right tabular-nums">{g.avgDaysToSell == null ? '–' : Math.round(g.avgDaysToSell)}</td><td className="px-5 py-2 text-right font-semibold tabular-nums">{money(g.profit)}</td></tr>)}</tbody>
    </table>
  </section>;
}

type Lessons = { basedOn: { sales: number; unsold: number }; lessons: string[]; pricing: { group: string; percentOfAsking: number; sales: number }[] };

/** What her sales taught CrossLinkOS. The same lessons go to the listing writer and to Hermes. */
function LessonsPanel() {
  const query = useQuery({
    queryKey: ['analytics', 'listing-lessons'],
    queryFn: async () => { const r = await apiFetch('/api/analytics/listing-lessons'); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Could not load'); return d as Lessons; },
  });
  if (!query.data) return null;
  const { lessons, pricing, basedOn } = query.data;
  return <section className="border-2 border-foreground bg-card p-5" aria-label="What your sales are teaching">
    <p className="cx-eyebrow">Learning from your sales</p>
    <h2 className="mt-1 text-[0.9375rem] font-extrabold">What's working, from {basedOn.sales} sale{basedOn.sales === 1 ? '' : 's'}</h2>
    <p className="mt-1 text-xs text-muted-foreground">These feed the listing writer and Hermes' pricing, and update as you sell.</p>
    <ul className="mt-3 space-y-2 text-sm">{lessons.map((l) => <li key={l} className="border-l-4 border-primary pl-3">{l}</li>)}</ul>
    {pricing.length > 0 && <p className="mt-3 text-xs text-muted-foreground">Sells at, on average: {pricing.map((p) => `${p.group.replace(/^(Brand|Category): /, '')} ${p.percentOfAsking}% of asking (${p.sales})`).join(' · ')}</p>}
  </section>;
}

/** Sales log (listed vs sold, where, how fast, profit) and the patterns across sales. */
export function SalesInsights() {
  const query = useQuery({
    queryKey: ['analytics', 'sales-insights'],
    queryFn: async () => { const r = await apiFetch('/api/analytics/sales-insights'); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Could not load sales'); return d as Insights; },
  });
  if (query.isLoading) return <div className="h-40 animate-pulse border border-border bg-muted" />;
  if (query.isError || !query.data) return <p className="text-sm text-destructive">Sales insights could not load.</p>;
  const { rows, totals } = query.data;
  if (!rows.length) return <div className="space-y-5"><LessonsPanel /><section className="border-2 border-border bg-card p-6 text-sm text-muted-foreground"><span className="font-semibold text-foreground">Sales log:</span> nothing yet. Every sale (recorded by you, Hermes or the Offers & Sales watch) shows here with what you listed it for, what it sold for, where and how fast.</section></div>;
  const stats = [
    ['Sales', String(totals.sales)],
    ['Sold for, on average', totals.avgPercentOfList == null ? '–' : `${totals.avgPercentOfList}% of asking`],
    ['Average time to sell', days(totals.avgDaysToSell)],
    ['Sold from an offer', totals.offersTakenShare == null ? '–' : `${Math.round(totals.offersTakenShare * 100)}%`],
    ['Fees paid', money(totals.fees)],
    ['Profit', money(totals.profit)],
  ];
  return <div className="space-y-5">
    <LessonsPanel />
    <div><p className="cx-eyebrow">Sales log</p><h2 className="mt-1 text-[0.9375rem] font-extrabold">Every sale: asking vs sold, where, how fast</h2></div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{stats.map(([k, v]) => <div key={k} className="border-2 border-border bg-card px-4 py-3"><p className="cx-eyebrow">{k}</p><p className="mt-1 text-base font-extrabold tabular-nums">{v}</p></div>)}</div>
    <section className="overflow-x-auto border-2 border-border bg-card" aria-label="Sales log">
      <table className="w-full min-w-[760px] text-sm">
        <thead><tr className="text-left text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground"><th className="px-5 py-2">Item</th><th className="px-2 py-2">Sold on</th><th className="px-2 py-2 text-right">Asking</th><th className="px-2 py-2 text-right">Sold for</th><th className="px-2 py-2 text-right">% of asking</th><th className="px-2 py-2 text-right">Took</th><th className="px-2 py-2 text-right">Fees</th><th className="px-5 py-2 text-right">Profit</th></tr></thead>
        <tbody>{rows.slice(0, 50).map((r) => <tr key={r.orderId} className="border-t border-border">
          <td className="px-5 py-2"><p className="font-medium text-foreground">{r.title}</p><p className="text-xs text-muted-foreground">{new Date(r.soldAt).toLocaleDateString()}{r.otherSites.length ? ` · also listed on ${r.otherSites.map(site).join(', ')}` : ''}</p></td>
          <td className="px-2 py-2">{site(r.marketplace)}{r.offerTaken ? <span className="ml-1 text-xs text-muted-foreground">(offer)</span> : null}</td>
          <td className="px-2 py-2 text-right tabular-nums">{money(r.listedPrice)}</td>
          <td className="px-2 py-2 text-right font-semibold tabular-nums">{money(r.soldPrice)}</td>
          <td className="px-2 py-2 text-right tabular-nums">{r.percentOfList == null ? '–' : `${r.percentOfList}%`}</td>
          <td className="px-2 py-2 text-right tabular-nums">{days(r.daysToSell)}</td>
          <td className="px-2 py-2 text-right tabular-nums">{money(r.fees)}</td>
          <td className={`px-5 py-2 text-right font-semibold tabular-nums ${r.profit < 0 ? 'text-destructive' : ''}`}>{money(r.profit)}</td>
        </tr>)}</tbody>
      </table>
    </section>
    <div><p className="cx-eyebrow">Patterns</p><h2 className="mt-1 text-[0.9375rem] font-extrabold">What sells, where, and how close to asking</h2><p className="mt-1 text-sm text-muted-foreground">Gets more useful with every sale. Sorted by profit.</p></div>
    <div className="grid gap-4 lg:grid-cols-2">
      <GroupTable title="By marketplace" groups={query.data.byMarketplace} label={site} />
      <GroupTable title="By price band (asking)" groups={query.data.byPriceBand} />
      <GroupTable title="By brand" groups={query.data.byBrand} />
      <GroupTable title="By category" groups={query.data.byCategory} />
    </div>
  </div>;
}
