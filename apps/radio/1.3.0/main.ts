// Radio stations from everywhere. The list is Radio Browser's, which
// volunteers keep up to date; reely asks it, because the stations themselves
// are on thousands of sites. Every card is a station: OK plays it in reely's
// music player, which also shows the song that's on, when a station says so.
import { type Answer, app, type Card, radio, type Row, Say, settings } from "reely";

// Some stations stuff their name with keywords: "0R - MUSIC FOR SLEEP ||
// Sleep, Relax, Calm…". On a TV the first part says it, and reads better.
function tidy(cards: Card[]): Card[] {
  return cards.map((c) => {
    let t = (c.title ?? "").split(/\s+(?:\|\|?|•|·|–|—)\s+/)[0].replace(/\s{2,}/g, " ").trim();
    if (t.length > 60) t = t.slice(0, 57).replace(/[\s,.;:-]+\S*$/, "") + "…";
    return { ...c, title: t || c.title };
  });
}
const stations = {
  search: async (t: string, n: number) => tidy(await radio.search(t, n)),
  tag: async (t: string, n: number) => tidy(await radio.tag(t, n)),
  top: async (c: string, n: number) => tidy(await radio.top(c, n)),
};

// The names of the countries in "Stations from", as app.json has them.
const NAMES: Record<string, string> = {
  NL: "the Netherlands", BE: "Belgium", DE: "Germany", FR: "France", GB: "the United Kingdom", IE: "Ireland", ES: "Spain", IT: "Italy",
  PT: "Portugal", AT: "Austria", CH: "Switzerland", DK: "Denmark", SE: "Sweden", NO: "Norway", FI: "Finland", PL: "Poland", GR: "Greece",
  TR: "Turkey", US: "the United States", CA: "Canada", BR: "Brazil", MX: "Mexico", AU: "Australia", JP: "Japan", IN: "India", ZA: "South Africa",
};
// Up to 18 kinds, so that with the two rows of what's popular there are 20.
const KINDS: [string, string, string?][] = [
  ["News and talk", "news"], ["Pop", "pop"], ["Rock", "rock"], ["Dance", "dance"], ["Electronic", "electronic", "electro"],
  ["Hip hop", "hip hop", "hiphop"], ["Soul and R&B", "soul", "rnb"], ["Jazz", "jazz"], ["Blues", "blues"], ["Classical", "classical"],
  ["Country", "country"], ["Reggae", "reggae"], ["Latin", "latin"], ["Metal", "metal"], ["Indie", "indie"],
  ["The 80s", "80s", "name:80s"], ["The 90s", "90s", "name:90s"], ["Chill", "chillout", "chill"],
];

async function* home(): AsyncGenerator<Row[]> {
  const { country, kinds } = await settings<{ country: string; kinds: boolean }>();
  const wanted: [string, () => Promise<Card[]>][] = [];
  if (country) wanted.push([`Most listened to in ${NAMES[country] ?? country}`, () => stations.top(country, 40)]);
  wanted.push([country ? "Most listened to everywhere" : "Most listened to", () => stations.top("", 30)]);
  // Some kinds go by two names on Radio Browser, or only by the stations' names:
  // the second when the first has none.
  if (kinds) for (const [title, tag, other] of KINDS) wanted.push([title, async () => {
    const found = await stations.tag(tag, 20);
    if (found.length || !other) return found;
    return other.startsWith("name:") ? await stations.search(other.slice(5), 20) : await stations.tag(other, 20);
  }]);
  const rows: (Row | null)[] = wanted.map(() => null);
  // Each row as soon as it's there, in its own place.
  const asked = wanted.map(([title, get], i) =>
    get().then((items) => { if (items.length) rows[i] = { title, items }; else console.log(`Radio Browser has no stations for "${title}"`); })
      .catch((e) => console.log(`"${title}": ${e}`))
  );
  for (const one of asked) {
    await one;
    const some = rows.filter((r): r is Row => !!r);
    if (some.length) yield some;
  }
  if (!rows.some((r) => r)) throw new Say("Radio Browser didn't answer. Try again in a moment.");
}

// Words people use for a kind that Radio Browser calls something else.
const ALSO: Record<string, string> = {
  calm: "chillout", relaxing: "chillout", quiet: "chillout", chill: "chillout", lounge: "chillout",
  talk: "news", "the news": "news", hiphop: "hip hop", rap: "hip hop", "r and b": "soul", "rnb": "soul",
  "classical music": "classical", "eighties": "80s", "the eighties": "80s", "nineties": "90s", "the nineties": "90s",
};

// "Okay Nabu, ask Radio to play jazz": a station of that kind, or of that
// name; "search for …" shows the search instead.
async function voice(words: string): Promise<Answer> {
  let w = words.toLowerCase().replace(/[.!?]/g, "").trim();
  const look = w.match(/^(?:search(?: for)?|find|look for) (.+)$/);
  if (look) return { search: look[1] };
  w = w.replace(/^(?:please )?(?:play|put on|listen to|turn on|start|give me)\s+/, "").replace(/^(?:some|something|a|an)\s+/, "")
       .replace(/\s+(?:music|radio|station|please)$/g, "").replace(/\s+(?:music|radio|station)$/, "").trim();
  if (!w) return { say: "Say what you'd like to hear, for example \"ask Radio to play jazz\"." };
  const word = ALSO[w] ?? w;
  const kind = KINDS.find(([title, tag, other]) => [title.toLowerCase(), tag, other ?? ""].includes(word) || title.toLowerCase() === "the " + word);
  let found = kind ? await stations.tag(kind[1], 10) : [];
  if (!found.length && kind?.[2]) found = kind[2].startsWith("name:") ? await stations.search(kind[2].slice(5), 10) : await stations.tag(kind[2], 10);
  if (!found.length) found = await stations.search(w, 10);
  if (!found.length) found = await stations.tag(word, 10).catch(() => []);
  const station = found[0];
  if (!station) return { say: `I couldn't find a station for "${w}". Try a kind of music, or a station's name.` };
  return { say: `Playing ${station.title}`, play: station };
}

app({
  home,
  voice,
  // A station's name, or a kind of music: "jazz" finds both.
  search: async (text) => {
    const [named, kind] = await Promise.all([stations.search(text, 40), stations.tag(text.trim().toLowerCase(), 20).catch(() => [])]);
    const seen = new Set(named.map((c) => c.id));
    return [...named, ...kind.filter((c) => !seen.has(c.id))].slice(0, 60);
  },
  play: (id) => ({ radio: id }),
});
