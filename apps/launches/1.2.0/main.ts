// The next rocket launches, from Launch Library 2 by The Space Devs: free to
// use without a key, about 15 questions an hour. Its messages say when one
// lifts off soon.
import { type Answer, app, article, type Block, type Card, type Note, type Page, type Row, Say } from "reely";

const API = "https://ll.thespacedevs.com/2.3.0";

type Launch = {
  id: string; name: string; net: string; status?: { name?: string; abbrev?: string };
  image?: string | { image_url?: string; thumbnail_url?: string } | null;
  launch_service_provider?: { name?: string };
  rocket?: { configuration?: { full_name?: string; name?: string } };
  mission?: { name?: string; description?: string; type?: string; orbit?: { name?: string } } | null;
  pad?: { name?: string; latitude?: number | string | null; longitude?: number | string | null; location?: { name?: string } };
  window_start?: string; window_end?: string;
};

async function launches(path: string): Promise<Launch[]> {
  const r = await fetch(API + path, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
  if (r.status === 429) throw new Say("The Space Devs ask us to wait a little. Try again in a few minutes.");
  if (!r.ok) throw new Error(`${r.status} from The Space Devs`);
  return ((await r.json()).results ?? []) as Launch[];
}

const picture = (l: Launch, big = false) =>
  typeof l.image === "string" ? l.image : (big ? l.image?.image_url : l.image?.thumbnail_url ?? l.image?.image_url) ?? undefined;
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
function soon(iso: string): string {
  const minutes = Math.round((Date.parse(iso) - Date.now()) / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `in ${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return `in ${hours} hour${hours === 1 ? "" : "s"}`;
  return `in ${Math.round(hours / 24)} days`;
}
// "Falcon 9 Block 5 | Starlink Group 10-5": the rocket, then what it carries.
const parts = (l: Launch) => {
  const [rocket, what] = l.name.split(" | ");
  return { rocket: l.rocket?.configuration?.full_name ?? rocket, what: what ?? l.mission?.name ?? l.name };
};

function card(l: Launch): Card {
  const { rocket, what } = parts(l);
  return article({ id: l.id, title: what, sub: `${rocket} · ${soon(l.net)}`, art: picture(l) });
}

async function home(): Promise<Row[]> {
  const next = await launches("/launches/upcoming/?limit=30&mode=normal");
  if (!next.length) throw new Say("No launches are planned right now.");
  const go = next.filter((l) => l.status?.abbrev === "Go"), later = next.filter((l) => l.status?.abbrev !== "Go");
  const rows: Row[] = [];
  if (go.length) rows.push({ title: "Ready to go", items: go.map(card) });
  if (later.length) rows.push({ title: "Planned", items: later.map(card) });
  return rows;
}

async function open(id: string): Promise<Page> {
  const [l] = await launches(`/launches/?id=${encodeURIComponent(id)}&mode=normal`);
  if (!l) throw new Say("This launch isn't there any more.");
  const { rocket, what } = parts(l);
  const read: Block[] = [];
  read.push({ heading: "When" }, { text: `${when(l.net)}, ${soon(l.net)}. ${l.status?.name ? `The status is “${l.status.name}”.` : ""}`.trim() });
  if (l.pad?.name || l.pad?.location?.name) read.push({ heading: "Where" }, { text: [l.pad?.name, l.pad?.location?.name].filter((x) => x).join(", ") + "." });
  // The pad on a map: the launch site and what's around it.
  const lat = Number(l.pad?.latitude), lon = Number(l.pad?.longitude);
  if (Number.isFinite(lat) && Number.isFinite(lon) && (lat !== 0 || lon !== 0)) {
    read.push({ map: { lat, lon, zoom: 11, pins: [{ lat, lon, label: l.pad?.name ?? "The pad" }] } });
  }
  if (l.mission?.description) read.push({ heading: "The mission" }, { text: l.mission.description });
  const facts = [l.mission?.type, l.mission?.orbit?.name].filter((x): x is string => !!x);
  if (facts.length) read.push({ list: facts });
  return {
    title: what,
    facts: [rocket, l.launch_service_provider?.name ?? ""].filter((x) => x),
    text: `Lifts off ${soon(l.net)}.`,
    art: picture(l, true),
    read,
    from: "The Space Devs (Launch Library 2)",
  };
}

// A message about half an hour before a launch that's ready to go.
async function watch(): Promise<Note[]> {
  const next = await launches("/launches/upcoming/?limit=10&mode=list");
  return next
    .filter((l) => l.status?.abbrev === "Go" && Date.parse(l.net) - Date.now() < 35 * 60000 && Date.parse(l.net) > Date.now())
    .map((l) => {
      const { rocket, what } = parts(l);
      return { id: `${l.id}@${l.net}`, text: `${rocket} lifts off ${soon(l.net)}`, sub: what, art: picture(l) };
    });
}

// "Okay Nabu, ask Launches when the next one is": the next launch, said and opened.
async function voice(words: string): Promise<Answer> {
  const w = words.toLowerCase();
  const next = await launches("/launches/upcoming/?limit=10&mode=normal");
  if (!next.length) return { say: "No launches are planned right now." };
  // "the next starship", "when does falcon go": the first whose name has that word.
  const named = next.find((l) => w.split(/\s+/).some((x) => x.length > 3 && !["next", "launch", "when", "does", "rocket", "going", "lift"].includes(x) && l.name.toLowerCase().includes(x)));
  const l = named ?? next[0];
  const { rocket, what } = parts(l);
  return { say: `${rocket} with ${what} lifts off ${soon(l.net)}`, open: card(l) };
}

app({ home, open, watch, voice });
