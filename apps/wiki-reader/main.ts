// Wikipedia to read on the TV: its own front page (today's article, the most
// read ones, this day in history), a search, and every article as a page to
// read. Wikipedia's API needs no key; its texts are CC BY-SA, which is why
// every page says where it's from.
import { type Answer, app, article, type Block, type Card, type Page, type Row, Say } from "reely";

const WIKI = "https://en.wikipedia.org";
// Wikipedia asks every program to say who it is.
const HEADERS = { "User-Agent": "reely Wiki Reader/1.0 (https://github.com/TrisDel/reely-apps)", "Accept": "application/json" };

async function get(url: string) {
  const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${r.status} from ${url}`);
  return await r.json();
}
const api = (q: Record<string, string>) =>
  get(`${WIKI}/w/api.php?` + new URLSearchParams({ format: "json", formatversion: "2", origin: "*", ...q }));

type Pic = { source?: string };
type Summary = { titles?: { normalized?: string }; title?: string; description?: string; thumbnail?: Pic; extract?: string };

// A page's title is its id: "Night train", as Wikipedia writes it.
function card(s: Summary, sub?: string): Card | null {
  const title = s.titles?.normalized ?? s.title;
  if (!title) return null;
  return article({ id: title, title, sub: sub ?? s.description, art: s.thumbnail?.source });
}
const cards = (list: (Card | null)[]) => {
  const seen = new Set<string>();
  return list.filter((c): c is Card => !!c && !seen.has(c.id) && !!seen.add(c.id));
};
const day = (d: Date) => [d.getUTCFullYear(), String(d.getUTCMonth() + 1).padStart(2, "0"), String(d.getUTCDate()).padStart(2, "0")].join("/");

async function home(): Promise<Row[]> {
  const now = new Date();
  // "Most read" is about the day before, so it comes with yesterday's page.
  const [today, yesterday] = await Promise.all([
    get(`${WIKI}/api/rest_v1/feed/featured/${day(now)}`),
    get(`${WIKI}/api/rest_v1/feed/featured/${day(new Date(now.getTime() - 86400000))}`).catch(() => null),
  ]);
  const rows: Row[] = [];
  const first = cards([today?.tfa ? card(today.tfa) : null, ...(today?.news ?? []).flatMap((n: { links?: Summary[] }) => (n.links ?? []).slice(0, 1).map((l) => card(l)))]);
  if (first.length) rows.push({ title: "Today", items: first });
  const read = (yesterday?.mostread ?? today?.mostread)?.articles ?? [];
  const most = cards(read.filter((a: Summary) => !/^(Main_Page|Special:)/.test(a.title ?? "")).slice(0, 30).map((a: Summary) => card(a)));
  if (most.length) rows.push({ title: "Most read", items: most });
  const events = (today?.onthisday ?? []) as { text: string; year: number; pages?: Summary[] }[];
  const history = cards(events.slice(0, 30).map((e) => e.pages?.[0] ? card(e.pages[0], `${e.year}: ${e.text}`) : null));
  if (history.length) rows.push({ title: "On this day", items: history });
  if (!rows.length) throw new Say("Wikipedia has nothing for today yet. Try again in a moment.");
  return rows;
}

type Found = { title: string; description?: string; thumbnail?: { source?: string } };
async function found(q: Record<string, string>): Promise<Card[]> {
  const j = await api({ action: "query", prop: "pageimages|description", piprop: "thumbnail", pithumbsize: "640", gsrnamespace: "0", ...q });
  const pages = ((j?.query?.pages ?? []) as (Found & { index?: number })[]).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  return cards(pages.map((p) => article({ id: p.title, title: p.title, sub: p.description, art: p.thumbnail?.source })));
}

async function search(text: string): Promise<Card[]> {
  const words = text.trim();
  return words ? await found({ generator: "search", gsrsearch: words, gsrlimit: "24" }) : [];
}

// The end of an article is for lists of sources, not for reading.
const END = /^(see also|references|notes|footnotes|external links|further reading|bibliography|sources|citations|works cited|notes and references)$/i;
// Pictures that are only signs or flags.
const NOT_A_PICTURE = /\b(icon|logo|flag|symbol|commons|wiki|edit|question|ambox|padlock|portal|stub)\b|\.svg$/i;

/** Wikipedia's plain text: "== Name ==" lines, and paragraphs. */
function blocks(extract: string): { lead: string; read: Block[] } {
  const read: Block[] = [];
  let lead = "";
  for (const raw of extract.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const h = /^(={2,6})\s*(.*?)\s*\1$/.exec(line);
    if (h) {
      if (END.test(h[2])) break;
      // A heading straight after another one had nothing under it.
      if (read.length && "heading" in read[read.length - 1]) read.pop();
      read.push({ heading: h[2] });
    } else if (!lead) lead = line;
    else read.push({ text: line.slice(0, 5000) });
  }
  if (read.length && "heading" in read[read.length - 1]) read.pop();
  return { lead, read: read.slice(0, 260) };
}

type Image = { title: string; imageinfo?: { thumburl?: string; mime?: string; thumbwidth?: number; thumbheight?: number }[] };
async function pictures(title: string): Promise<string[]> {
  const j = await api({ action: "query", generator: "images", titles: title, gimlimit: "20", prop: "imageinfo", iiprop: "url|mime|size", iiurlwidth: "1280" }).catch(() => null);
  return ((j?.query?.pages ?? []) as Image[])
    .filter((p) => !NOT_A_PICTURE.test(p.title))
    .map((p) => p.imageinfo?.[0])
    .filter((i) => i?.thumburl && /jpe?g|png/.test(i.mime ?? "") && (i.thumbwidth ?? 0) >= 500 && (i.thumbheight ?? 0) >= 300)
    .map((i) => i!.thumburl!)
    .slice(0, 6);
}

async function open(id: string): Promise<Page> {
  const [j, pics, more] = await Promise.all([
    api({ action: "query", prop: "extracts|pageimages|description", explaintext: "1", exsectionformat: "wiki", piprop: "original", titles: id, redirects: "1" }),
    pictures(id),
    found({ generator: "search", gsrsearch: `morelike:${id}`, gsrlimit: "8" }).catch(() => []),
  ]);
  const p = j?.query?.pages?.[0];
  if (!p || p.missing || !p.extract) throw new Say("Wikipedia doesn't have this page any more.");
  const { lead, read } = blocks(p.extract);
  // The pictures go between the parts, one after the first paragraph of each.
  const lead_picture = p.original?.source as string | undefined;
  const others = pics.filter((u) => !lead_picture || !u.includes(lead_picture.split("/").pop()!.slice(0, 30)));
  const out: Block[] = [];
  let pictureNext = false;
  for (const b of read) {
    out.push(b);
    if ("heading" in b) pictureNext = true;
    else if (pictureNext && others.length) {
      out.push({ picture: others.shift()! });
      pictureNext = false;
    }
  }
  return {
    title: p.title,
    facts: p.description ? [p.description] : [],
    text: lead,
    art: lead_picture && /\.(jpe?g|png)$/i.test(lead_picture) ? lead_picture : undefined,
    read: out.length ? out : [{ text: "That's all Wikipedia says about this." }],
    from: "Wikipedia, under CC BY-SA 4.0",
    rows: more.length ? [{ title: "Read more", items: more.filter((c) => c.id !== p.title) }] : [],
  };
}

// "Okay Nabu, ask Wiki Reader about the Eiffel Tower": the article that fits best.
async function voice(words: string): Promise<Answer> {
  const w = words.toLowerCase().replace(/[?.!]/g, "").trim()
    .replace(/^(?:tell me |show me |read me |find |look up |search for |open )?(?:about |for )?(?:what|who|where) (?:is|was|are|were) /, "")
    .replace(/^(?:tell me |show me |read me |find |look up |search for |open )?(?:about |for )?/, "")
    .replace(/^(?:the article (?:about|on) )/, "").trim();
  if (!w) return { say: "Say what you'd like to read about, for example \"ask Wiki Reader about the Eiffel Tower\"." };
  const [first] = await search(w);
  if (!first) return { say: `Wikipedia has no article about "${w}".` };
  return { say: `Here's ${first.title}`, open: first };
}

app({ home, search, open, voice });
