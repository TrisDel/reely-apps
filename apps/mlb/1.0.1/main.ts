// Baseball, day by day, from the MLB's channel on YouTube: one video per game,
// with the day in its title. In the winter there are no games; then it shows
// what else the channel has. Nothing here says who won.
import { app, type Card, type Row, Say, type Tube, video, youtube } from "reely";

const CHANNEL = "@MLB", DAYS = 5, DAY = 86_400_000;
type Game = { name: string; day: number; tube: Tube };

const say = (at: number, how: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...how }).format(at).replace(/,/g, "");
const minutes = (seconds?: number) => seconds ? ` · ${Math.max(1, Math.round(seconds / 60))} min` : "";

/** "Mets vs. Marlins Game Highlights (9/7/26) | MLB Highlights". */
function gameIn(tube: Tube): Game | undefined {
  const m = /^\W*(?:[^:|]{3,40}:\s*)?([\p{L}\d .']{3,30}?)\s+(?:vs\.?|at|@)\s+([\p{L}\d .']{3,30}?)(?:\s*[-–—:|])?\s+((?:full\s+|extended\s+|game\s+\d\s+|game\s+)*)highlights\b/iu.exec(tube.title);
  const d = /\b(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\b/.exec(tube.title);
  if (!m || !d) return undefined;
  // In the playoffs the same two meet again and again: "Game 5".
  const which = /\bgame\s+\d\b/i.exec(m[3])?.[0].toLowerCase().replace("g", "G");
  return { name: `${m[1].trim()} vs ${m[2].trim()}${which ? ` · ${which}` : ""}`, day: Date.UTC(Number(d[3]) % 100 + 2000, Number(d[1]) - 1, Number(d[2])), tube };
}
const card = (g: Game): Card => video({ id: g.tube.id, title: g.name, sub: say(g.day, { weekday: "short", day: "numeric", month: "short" }) + minutes(g.tube.seconds), art: g.tube.art });

/** Roughly, as the channel's list knows it: "6 days ago". */
function ago(at?: number): string {
  if (!at) return "";
  const days = Math.max(0, Math.floor((Date.now() / 1000 - at) / 86400));
  const many = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"} ago`;
  return days === 0 ? "Today" : days < 7 ? many(days, "day") : days < 31 ? many(Math.floor(days / 7), "week") : many(Math.floor(days / 30.5), "month");
}
/** What the channel wrote, without the "| MLB Highlights", the emoji and the remark in brackets. A title with a score in it isn't shown. */
function other(tube: Tube): Card | undefined {
  const title = tube.title.split("|")[0].replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim().replace(/(.{12,}?)\s*\([^()]*\)$/, "$1");
  if (!title || (tube.seconds && tube.seconds < 60) || /\b\d{1,2}\s?[-–]\s?\d{1,2}\b/.test(tube.title.split("|")[0])) return undefined;
  const sub = ago(tube.about) + minutes(tube.seconds);
  return video({ id: tube.id, title, sub: sub.replace(/^ · /, ""), art: tube.art });
}

function rows(list: Tube[]): Row[] {
  const games = new Map<string, Game>(), rest: Card[] = [];
  for (const tube of list) {
    const g = gameIn(tube), key = g && g.name + g.day;
    if (g && key) {
      if (!games.has(key)) games.set(key, g);
    } else {
      const c = other(tube);
      if (c) rest.push(c);
    }
  }
  const days = [...new Set([...games.values()].map((g) => g.day))].sort((a, b) => b - a).slice(0, DAYS);
  const played = days.map((day): Row => ({
    title: say(day, { weekday: "long", day: "numeric", month: "long" }),
    items: [...games.values()].filter((g) => g.day === day).map(card),
  }));
  // During the season only the games: the other titles tell too much.
  if (days.length && Date.now() - days[0] < 10 * DAY) return played;
  const best = rest.filter((c) => /highlight|\btop \d+|\bbest\b|\bplays\b|home run/i.test(c.title)), news = rest.filter((c) => !best.includes(c));
  return [
    { title: "The newest videos", items: news.slice(0, 40) },
    { title: "Highlights and best plays", items: best.slice(0, 40) },
    ...played,
  ].filter((r) => r.items.length);
}

let kept: { at: number; rows: Row[] } | undefined;
/** Asked again after ten minutes; searching uses the same list. */
async function all(): Promise<Row[]> {
  if (!kept || Date.now() - kept.at > 600_000) kept = { at: Date.now(), rows: rows(await youtube.channel(CHANNEL, 150)) };
  return kept.rows;
}

app({
  home: async () => {
    const now = await all();
    if (!now.length) throw new Say("There are no new videos at the moment.");
    return now;
  },
  search: async (text) => {
    const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    if (!words.length) return [];
    return (await all()).flatMap((r) => r.items).filter((c) => words.every((w) => c.title.toLowerCase().includes(w)));
  },
  play: (id) => ({ youtube: id }),
});
