// The NBA, evening by evening. Its channel on YouTube posts one "Nightly
// Recap" with every game of the evening, and that video has a chapter for each
// game: so a chapter is a short recap. Nothing here says who won.
import { app, type Card, type Chapter, type Row, Say, type Tube, video, youtube } from "reely";

const CHANNEL = "@NBA", EVENINGS = 5;
const DAY = /(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2}),?\s+(\d{4})/i;
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

type Game = { a: string; b: string; word: string };
type Evening = { day: Date; recap?: Tube; best?: Tube; chapters: Chapter[]; waiting?: boolean; full: { game: Game; tube: Tube }[] };

/** "… | December 22, 2026": the day of the games. */
function dayOf(title: string): Date | undefined {
  const m = DAY.exec(title);
  return m ? new Date(Date.UTC(Number(m[3]), MONTHS.indexOf(m[1].toLowerCase()), Number(m[2]))) : undefined;
}
const say = (d: Date, how: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...how }).format(d).replace(/,/g, "");
const short = (d: Date) => say(d, { weekday: "short", day: "numeric", month: "short" });
const long = (d: Date) => say(d, { weekday: "long", day: "numeric", month: "long" });
const minutes = (seconds?: number) => seconds ? ` · ${Math.max(1, Math.round(seconds / 60))} min` : "";

/** "MAGIC at CAVALIERS" or "Magic vs. Cavaliers", written as names. */
function gameIn(title: string): Game | undefined {
  const m = /^\W*([\p{L}\d .']{3,40}?)\s+(at|vs\.?|@)\s+([\p{L}\d .']{3,40}?)\s*$/iu.exec(title.split(/[|–—]| - /)[0].replace(/\s*(full game|game)?\s*(highlights|recap)\s*$/i, ""));
  const name = (s: string) => s.trim().toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
  return m ? { a: name(m[1]), b: name(m[3]), word: /^vs/i.test(m[2]) ? "vs" : "at" } : undefined;
}
/** The same game, whichever way round it's written: "Los Angeles Lakers" is "Lakers". */
const same = (x: Game, y: Game) => {
  const is = (p: string, q: string) => p.endsWith(q) || q.endsWith(p);
  return (is(x.a, y.a) && is(x.b, y.b)) || (is(x.a, y.b) && is(x.b, y.a));
};

/** The evenings, newest first; more often as the chapters come in. */
async function* evenings(): AsyncGenerator<Evening[], void> {
  const days = new Map<number, Evening>();
  for (const tube of await youtube.channel(CHANNEL, 200)) {
    const day = dayOf(tube.title);
    if (!day) continue;
    const e = days.get(day.getTime()) ?? { day, chapters: [], full: [] }, game = gameIn(tube.title);
    if (/nightly recap/i.test(tube.title)) e.recap ??= tube;
    else if (/top \d+ plays of the night/i.test(tube.title)) e.best ??= tube;
    else if (game && /highlights|recap/i.test(tube.title) && !e.full.some((f) => same(f.game, game))) e.full.push({ game, tube });
    else continue;
    days.set(day.getTime(), e);
  }
  const last = [...days.values()].filter((e) => e.recap || e.full.length).sort((x, y) => y.day.getTime() - x.day.getTime()).slice(0, EVENINGS);
  // The whole evening can be watched right away. Every recap is asked for its
  // chapters at once, and the games join it, the newest evening first.
  const asked = last.map((e) => e.recap ? youtube.video(e.recap.id).then((v) => v.chapters, (why) => (console.log("no chapters:", String(why)), [])) : []);
  for (const e of last) e.waiting = !!e.recap;
  yield last;
  for (const [i, e] of last.entries()) {
    if (!e.waiting) continue;
    e.chapters = await asked[i];
    e.waiting = false;
    yield last;
  }
}

const part = (tube: Tube, from = 0, to = 0) => `${tube.id}:${Math.floor(from)}:${Math.ceil(to)}`;

function row(e: Evening): Row {
  const items: Card[] = [], date = short(e.day);
  const games = e.chapters.flatMap((c) => { const game = gameIn(c.title); return game ? [{ game, c }] : []; });
  if (e.recap) {
    // After the games and the best plays come the standings and the press: that's where it stops.
    const end = e.chapters.find((c) => c.from > 60 && /standings|press|post.?game|interview/i.test(c.title))?.from ?? 0;
    items.push(video({ id: part(e.recap, 0, end), title: "All games of the night", sub: date + minutes(end || e.recap.seconds), art: e.recap.art }));
  }
  for (const { game, c } of games) {
    items.push(video({
      id: part(e.recap!, c.from, c.to), title: `${game.a} ${game.word} ${game.b}`, sub: date + minutes(c.to - c.from),
      art: e.full.find((f) => same(f.game, game))?.tube.art ?? e.recap!.art,
    }));
  }
  if (e.waiting) return { title: long(e.day), items };
  // No recap yet, or one without chapters: the longer videos of each game.
  if (!games.length)
    for (const { game, tube } of e.full)
      items.push(video({ id: part(tube), title: `${game.a} ${game.word} ${game.b}`, sub: date + minutes(tube.seconds), art: tube.art }));
  const plays = e.chapters.find((c) => /top .*plays|plays of the night/i.test(c.title));
  if (plays) items.push(video({ id: part(e.recap!, plays.from, plays.to), title: "Best plays of the night", sub: date + minutes(plays.to - plays.from), art: e.best?.art ?? e.recap!.art }));
  else if (e.best) items.push(video({ id: part(e.best), title: "Best plays of the night", sub: date + minutes(e.best.seconds), art: e.best.art }));
  return { title: long(e.day), items };
}

let kept: { at: number; rows: Row[] } | undefined;
/** Asked again after ten minutes; searching uses the same list. */
async function* rows(): AsyncGenerator<Row[], void> {
  if (kept && Date.now() - kept.at < 600_000) { yield kept.rows; return; }
  let all: Row[] = [];
  for await (const e of evenings()) yield all = e.map(row);
  kept = { at: Date.now(), rows: all };
}

app({
  async *home() {
    let some = false;
    for await (const now of rows()) if (now.length) { some = true; yield now; }
    if (!some) throw new Say("There are no new games at the moment.");
  },
  search: async (text) => {
    const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    if (!words.length) return [];
    let all: Row[] = [];
    for await (const now of rows()) all = now;
    return all.flatMap((r) => r.items).filter((c) => words.every((w) => c.title.toLowerCase().includes(w)));
  },
  play: (id) => {
    const [tube, from, to] = id.split(":");
    return { youtube: tube, from: Number(from) || 0, to: Number(to) || 0 };
  },
});
