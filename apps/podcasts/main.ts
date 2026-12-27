// Podcasts. Apple's charts say what's popular, its search finds the rest,
// and reely reads each podcast's own feed for the episodes. No account, no key.
import { album, app, type Card, type Page, podcasts, type Row, Say } from "reely";

const CHARTS = "https://rss.applemarketingtools.com/api/v2";
const COUNTRIES: [string, string][] = [["Popular in the Netherlands", "nl"], ["Popular in the United States", "us"], ["Popular in the United Kingdom", "gb"]];

type Chart = { feed?: { results?: { id: string; name: string; artistName?: string; artworkUrl100?: string }[] } };
async function chart(country: string): Promise<Card[]> {
  const r = await fetch(`${CHARTS}/${country}/podcasts/top/30/podcasts.json`, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`${r.status} from the charts`);
  const j = await r.json() as Chart;
  // The pictures are small in the list; the same address gives bigger ones.
  return (j.feed?.results ?? []).filter((p) => /^\d+$/.test(p.id)).map((p) =>
    album({ id: p.id, title: p.name, sub: p.artistName, art: p.artworkUrl100?.replace(/\/\d+x\d+bb\./, "/600x600bb.") })
  );
}

async function home(): Promise<Row[]> {
  const rows = (await Promise.all(COUNTRIES.map(async ([title, c]) => ({ title, items: await chart(c).catch(() => []) }))))
    .filter((r) => r.items.length);
  if (!rows.length) throw new Say("The charts didn't answer. Search for a podcast, or try again in a moment.");
  return rows;
}

const day = (at?: number) => at ? new Date(at * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : undefined;

async function open(id: string): Promise<Page> {
  const p = await podcasts.podcast(id);
  // Rows of 60: the newest first.
  const rows: Row[] = [];
  const all = p.episodes.map((e) => ({ ...e, sub: day(e.at) }));
  for (let i = 0; i < all.length && rows.length < 5; i += 60) rows.push({ title: i ? "Older" : "Episodes", items: all.slice(i, i + 60) });
  return { title: p.title, facts: [p.sub ?? "", `${p.episodes.length} episodes`].filter((f) => f), text: p.text, art: p.art, rows };
}

app({
  home,
  search: (text) => podcasts.search(text, 30),
  open,
  play: (id) => ({ podcast: id }),
});
