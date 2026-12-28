// The world's earthquakes, from the US Geological Survey's feeds: free,
// without a key, in the public domain, and updated every minute.
import { type Answer, app, article, type Block, type Card, type Page, type Row, Say } from "reely";

const FEED = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary";

type Quake = {
  id: string;
  properties: { mag: number | null; place: string | null; time: number; url?: string; tsunami?: number; felt?: number | null; alert?: string | null; title?: string };
  geometry: { coordinates: [number, number, number] };
};

// "2.5_week": magnitude 2.5 and up, the past week. A small cache, so the
// map, the chart and a quake's own page come from one answer.
const kept = new Map<string, { at: number; quakes: Quake[] }>();
async function quakes(which: string): Promise<Quake[]> {
  const k = kept.get(which);
  if (k && Date.now() - k.at < 5 * 60000) return k.quakes;
  const r = await fetch(`${FEED}/${which}.geojson`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} from the USGS`);
  const all = ((await r.json()).features ?? []) as Quake[];
  const good = all.filter((q) => typeof q.properties?.mag === "number" && Array.isArray(q.geometry?.coordinates));
  kept.set(which, { at: Date.now(), quakes: good });
  return good;
}

// Where on a map: the map can't show the poles beyond 85°, and a longitude
// past 180 is brought back round the world.
function spot(q: Quake): { lat: number; lon: number } | null {
  const [lon, lat] = q.geometry.coordinates;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85) return null;
  return { lat, lon: ((lon + 540) % 360) - 180 };
}
const mag = (q: Quake) => (q.properties.mag ?? 0).toFixed(1);
// "45 km SW of Ishikawa, Japan" → "Ishikawa, Japan" for a title; the rest stays in the text.
const place = (q: Quake) => (q.properties.place ?? "Somewhere at sea").replace(/^[\d.]+ km [NSEW]{1,3} of /, "");
const when = (t: number) => new Date(t).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
function ago(t: number): string {
  const minutes = Math.round((Date.now() - t) / 60000);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return `${Math.round(hours / 24)} days ago`;
}
// How strong, in words people use.
function strength(m: number): string {
  if (m >= 8) return "A great earthquake";
  if (m >= 7) return "A major earthquake";
  if (m >= 6) return "A strong earthquake";
  if (m >= 5) return "A moderate earthquake";
  if (m >= 4) return "A light earthquake";
  return "A minor earthquake";
}

function card(q: Quake): Card {
  return article({ id: q.id, title: `${mag(q)} · ${place(q)}`, sub: ago(q.properties.time) });
}

async function home(): Promise<Row[]> {
  const week = await quakes("4.5_week");
  if (!week.length) throw new Say("The USGS has no earthquakes for the past week right now. Try again in a little while.");
  const strongest = [...week].sort((a, b) => (b.properties.mag ?? 0) - (a.properties.mag ?? 0)).slice(0, 20);
  const newest = [...week].sort((a, b) => b.properties.time - a.properties.time).slice(0, 20);
  return [
    { title: "The past week", items: [article({ id: "week", title: "The week on a map", sub: `${week.length} earthquakes of 4.5 and stronger` }),
                                      article({ id: "days", title: "How many each day", sub: "Small ones too, from 2.5" })] },
    { title: "The strongest this week", items: strongest.map(card) },
    { title: "The newest", items: newest.map(card) },
  ];
}

// Every one of 4.5 and up this week, the strongest 50 with their size.
async function week(): Promise<Page> {
  const all = await quakes("4.5_week");
  const strongest = [...all].sort((a, b) => (b.properties.mag ?? 0) - (a.properties.mag ?? 0)).slice(0, 50);
  const top = strongest[0];
  return {
    title: "The week on a map",
    facts: [`${all.length} earthquakes`, "4.5 and stronger"],
    text: top ? `The strongest was ${mag(top)}, ${place(top)}, ${ago(top.properties.time)}.` : undefined,
    read: [
      { map: { lat: 15, lon: 150, zoom: 2, pins: strongest.flatMap((q) => { const p = spot(q); return p ? [{ ...p, label: mag(q) }] : []; }),
               caption: "The 50 strongest of the past week. Most lie along the edges of the Pacific, where the plates of the earth's crust meet." } },
      { heading: "The strongest" },
      ...strongest.slice(0, 10).map((q): Block => ({ link: `${mag(q)}, ${place(q)}, ${ago(q.properties.time)}`, id: q.id })),
    ],
    from: "the US Geological Survey, in the public domain",
  };
}

// How many a day, in three sizes, for the past seven days (UTC).
async function days(): Promise<Page> {
  const all = await quakes("2.5_week");
  const labels: string[] = [], names: string[] = [], small: number[] = [], middle: number[] = [], big: number[] = [];
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  for (let d = 6; d >= 0; --d) {
    const from = today.getTime() - d * 86400000, to = from + 86400000;
    const these = all.filter((q) => q.properties.time >= from && q.properties.time < to);
    labels.push(d === 0 ? "Today" : new Date(from).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }));
    names.push(d === 0 ? "today" : d === 1 ? "yesterday" : new Date(from).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" }));
    small.push(these.filter((q) => (q.properties.mag ?? 0) < 4).length);
    middle.push(these.filter((q) => (q.properties.mag ?? 0) >= 4 && (q.properties.mag ?? 0) < 5).length);
    big.push(these.filter((q) => (q.properties.mag ?? 0) >= 5).length);
  }
  const busiest = names[small.map((s, i) => s + middle[i] + big[i]).reduce((b, n, i, a) => (n > a[b] ? i : b), 0)];
  return {
    title: "How many each day",
    facts: [`${all.length} earthquakes of 2.5 and stronger`, "the past seven days"],
    text: `The busiest day was ${busiest}. Today isn't over yet, so its bars are still growing.`,
    read: [
      { chart: { kind: "bar", title: "Earthquakes each day, by size", labels, series: [
        { name: "2.5 to 4", values: small }, { name: "4 to 5", values: middle }, { name: "5 and stronger", values: big }] } },
      { text: "Most earthquakes of 2.5 to 4 are only measured, not felt. From 5 on, people nearby feel them clearly, and from 6 on they can do damage." },
      { chart: { kind: "line", title: "The strongest of each day", labels,
        series: [{ name: "Magnitude", values: labels.map((_, i) => {
          const from = today.getTime() - (6 - i) * 86400000;
          const these = all.filter((q) => q.properties.time >= from && q.properties.time < from + 86400000);
          return these.length ? Math.max(...these.map((q) => q.properties.mag ?? 0)) : null;
        }) }] } },
    ],
    from: "the US Geological Survey, in the public domain",
  };
}

async function quake(id: string): Promise<Page> {
  const q = (await quakes("4.5_week")).find((x) => x.id === id) ?? (await quakes("2.5_week")).find((x) => x.id === id);
  if (!q) throw new Say("This earthquake isn't in the past week any more.");
  const depth = q.geometry.coordinates[2];
  const m = q.properties.mag ?? 0;
  const p = spot(q);
  const read: Block[] = [
    ...(p ? [{ map: { ...p, zoom: m >= 6 ? 5 : 6, pins: [{ ...p, label: mag(q) }], caption: q.properties.place ?? undefined } }] : []),
    { heading: "When and where" },
    { text: `${when(q.properties.time)}, ${ago(q.properties.time)}. ${q.properties.place ? `It was ${q.properties.place}` : "It was at sea"}, about ${Math.round(depth)} km under the surface.` },
  ];
  const more: string[] = [];
  if (q.properties.felt) more.push(`${q.properties.felt} people told the USGS they felt it.`);
  if (q.properties.tsunami) more.push("A tsunami warning centre looked at it: check local news for what it said.");
  if (q.properties.alert) more.push(`The USGS alert for damage is ${q.properties.alert}.`);
  if (more.length) read.push({ heading: "What's known" }, { list: more });
  return {
    title: `${mag(q)} · ${place(q)}`,
    facts: [strength(m), `${Math.round(depth)} km deep`],
    text: `${strength(m)} of magnitude ${mag(q)}, ${ago(q.properties.time)}.`,
    read,
    from: "the US Geological Survey, in the public domain",
  };
}

// "Okay Nabu, ask Earthquakes where the last one was": the newest, the
// strongest, the map or the chart.
async function voice(words: string): Promise<Answer> {
  const w = words.toLowerCase();
  if (/\bmap\b|\bwhere (?:are|were) they\b/.test(w)) return { say: "Here's the week on a map", open: article({ id: "week", title: "The week on a map" }) };
  if (/how many|\bchart\b|each day|busy/.test(w)) return { say: "How many there were each day", open: article({ id: "days", title: "How many each day" }) };
  const week = await quakes("4.5_week");
  if (!week.length) return { say: "The USGS has no strong earthquakes for the past week right now." };
  const strongest = /strong|big|biggest|worst|largest/.test(w);
  const q = strongest ? [...week].sort((a, b) => (b.properties.mag ?? 0) - (a.properties.mag ?? 0))[0]
                      : [...week].sort((a, b) => b.properties.time - a.properties.time)[0];
  if (!strongest && !/last|latest|newest|recent|new|where|when/.test(w)) {
    return { say: "Ask for the last one, the strongest, the map, or how many a day." };
  }
  return { say: `${strongest ? "The strongest this week" : "The last one"} was ${mag(q)}, ${place(q)}, ${ago(q.properties.time)}`, open: card(q) };
}

app({ home, voice, open: (id) => id === "week" ? week() : id === "days" ? days() : quake(id) });
