// The NFL, week by week, from its channel on YouTube: one video per game.
// Nothing here says who won.
import { app, type Card, type Row, Say, type Tube, video, youtube } from "reely";

const CHANNEL = "@NFL";
type Game = { a: string; b: string; week: string; tube: Tube; at?: number };

const minutes = (seconds?: number) => seconds ? ` · ${Math.max(1, Math.round(seconds / 60))} min` : "";
/** The day in America, where a game that starts in the evening ends the next day in Europe. */
const day = (at: number) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "America/New_York", weekday: "short", day: "numeric", month: "short" })
    .format(new Date((at - 6 * 3600) * 1000)).replace(/,/g, "");

/** "Dallas Cowboys vs. Los Angeles Rams - Extended Highlights | NFL 2026 Season Week 15". */
function gameIn(tube: Tube): Game | undefined {
  const m = /^\W*(.{3,40}?)\s+(?:vs\.?|at|@)\s+(.{3,40}?)[\s\-–—:|]+(?:full |extended )?(?:game )?highlights\b/i.exec(tube.title);
  const w = /\b(preseason\s+)?week\s+(\d{1,2})\b|\b(wild card|divisional|conference championship|(?:afc|nfc) championship|super bowl)\b/i.exec(tube.title);
  if (!m || !w) return undefined;
  const name = (s: string) => s.trim().split(/\s+/).pop()!;       // the Rams, not Los Angeles
  const week = w[2] ? `${w[1] ? "Preseason week" : "Week"} ${w[2]}` : w[3].toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase()).replace(/^(Afc|Nfc)/, (c) => c.toUpperCase());
  return { a: name(m[1]), b: name(m[2]), week, tube };
}

/** The games; first as the channel lists them, then with their dates. */
async function* games(): AsyncGenerator<Game[], void> {
  const found = new Map<string, Game>();
  for (const tube of await youtube.channel(CHANNEL, 250)) {
    const g = gameIn(tube);
    if (!g) continue;
    // Some games are there twice: the shorter one it is, but not a clip of a minute.
    const key = [g.a, g.b].sort().join() + g.week, was = found.get(key), long = (t: Tube) => t.seconds && t.seconds > 120 ? t.seconds : 1e6;
    if (!was || long(tube) < long(was.tube)) found.set(key, g);
  }
  const all = [...found.values()];
  yield all;
  // The list only knows roughly when a video came. Exactly takes a few
  // seconds each, so after a while it goes on without; reely keeps what it
  // found, and the next time they're all there.
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    Promise.all(all.map((g) => youtube.video(g.tube.id).then((v) => { g.at = v.at; }, () => {}))),
    new Promise((yes) => { timer = setTimeout(yes, 15000); }),
  ]);
  clearTimeout(timer);
  yield all;
}

function rows(all: Game[]): Row[] {
  const latest = all[0]?.week;       // the channel starts with the newest
  const card = (g: Game, more: string): Card =>
    video({ id: g.tube.id, title: `${g.a} vs ${g.b}`, sub: [g.at ? day(g.at) : "", more].filter((s) => s).join(" · ") + minutes(g.tube.seconds), art: g.tube.art });
  const now = all.filter((g) => g.week === latest), before = all.filter((g) => g.week !== latest).slice(0, 60);
  return [
    { title: latest, items: now.map((g) => card(g, g.at ? "" : g.week)) },
    { title: "Earlier weeks", items: before.map((g) => card(g, g.week)) },
  ].filter((r) => r.items.length);
}

let kept: { at: number; games: Game[] } | undefined;
/** Asked again after ten minutes; searching uses the same list. */
async function* list(): AsyncGenerator<Game[], void> {
  if (kept && Date.now() - kept.at < 600_000) { yield kept.games; return; }
  for await (const all of games()) {
    kept = { at: Date.now(), games: all };
    yield all;
  }
}

app({
  async *home() {
    for await (const now of list()) {
      if (!now.length) throw new Say("There are no new games at the moment.");
      yield rows(now);
    }
  },
  search: async (text) => {
    const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    if (!words.length) return [];
    const { value: all } = await list().next();       // the names are enough, no need to wait for the dates
    return (all ?? []).filter((g) => words.every((w) => g.tube.title.split("|")[0].toLowerCase().includes(w)))
      .map((g) => rows([g])[0].items[0]);
  },
  play: (id) => ({ youtube: id }),
});
