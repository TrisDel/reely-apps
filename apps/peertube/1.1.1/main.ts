// PeerTube: free video sites all over the world, searched through Sepia Search
// (by Framasoft, who make PeerTube). reely asks the sites themselves.
import { app, type Card, peertube, type Row, Say } from "reely";

// The first page: what's new on Framatube, and a few subjects that do well
// on a TV, found across all PeerTube sites. Each row comes as soon as it's there.
const SUBJECTS: [string, string][] = [
  ["Nature and animals", "nature documentary"], ["Science", "science"], ["Animation", "animation short film"],
  ["Music", "live concert"], ["Travel", "travel"], ["Cooking", "cooking"], ["Free software", "free software"],
];
async function* home(): AsyncGenerator<Row[]> {
  const asked: [string, Promise<Card[]>][] = [
    ["New on Framatube", peertube.newest("framatube.org", 20)],
    ...SUBJECTS.map(([title, words]): [string, Promise<Card[]>] => [title, peertube.search(words)]),
  ];
  const rows: (Row | null)[] = asked.map(() => null);
  const seen = new Set<string>();
  for (const [i, [title, cards]] of asked.entries()) {
    const items = (await cards.catch(() => [] as Card[])).filter((c) => !seen.has(c.id) && seen.add(c.id)).slice(0, 20);
    if (items.length >= (i ? 4 : 1)) rows[i] = { title, items };     // a subject with one or two looks unfinished
    const some = rows.filter((r): r is Row => !!r);
    if (some.length) yield some;
  }
  if (!rows.some((r) => r)) throw new Say("Sepia Search didn't answer. Try again in a moment.");
}

/** "name@site", or a channel's address: https://site/c/name, .../c/name@other.site/videos. */
function channelIn(text: string): string {
  const t = text.trim();
  const m = /^(?:https?:\/\/)?([^/\s@]+)\/(?:c|video-channels)\/([^/?#\s@]+)(?:@([^/?#\s]+))?/i.exec(t);
  const [name, site] = m ? [m[2], m[3] ?? m[1]] : t.replace(/^@/, "").split("@");
  if (!/^\w[\w.:-]*$/.test(name) || !site?.includes(".")) throw new Say("That isn't a channel. Type it as name@site, or paste its address.");
  return `${name}@${site.toLowerCase()}`;
}

app({
  home,
  search: (text) => peertube.search(text),
  channel: (id, count) => peertube.channel(channelIn(id), count),
  play: (id) => ({ peertube: id }),
});
