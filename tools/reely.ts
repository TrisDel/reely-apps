// deno task new my-app          a new app to start from
// deno task check apps/my-app   everything GitHub checks too
// deno task try apps/my-app     what it shows, printed (also: try … search words, open ID, play ID, channel ID)
import { addressProblem, canAskYouTube, filmProblem, type Found, isObject, lint, lookAtAnswer, lookAtNotes, lookAtScene, soundAt, lookAtCard, lookAtPage, lookAtRows, peertubeProblem, root, Running, types } from "./lib.ts";

type Card = { kind?: string; id: string; title: string; sub?: string; art?: string; by?: { id: string; name: string } };
type Page = { read?: unknown[] };
type Row = { title: string; items: Card[] };
const standIn = (url: string) => {
  const [site, at] = (Deno.env.get("REEL_APPS_SITE") ?? "").split("=");
  return at && url.startsWith(site) ? at + url.slice(site.length) : url;
};
/** Is something there that can be played or shown? */
async function reach(url: string, what: string): Promise<string> {
  try {
    const r = await fetch(standIn(url), { headers: { Range: "bytes=0-1023" }, signal: AbortSignal.timeout(25000) });
    await r.body?.cancel();
    const kind = r.headers.get("content-type") ?? "";
    if (!r.ok) return `${what}: ${url} answers ${r.status}`;
    if (/^text\/html/.test(kind)) return `${what}: ${url} is a web page, not a ${what === "play" ? "film" : "picture"}`;
    return "";
  } catch (e) { return `${what}: ${url} can't be reached (${(e as Error).message})`; }
}

/** The whole check. say: what it's doing, for a person who waits. */
export async function check(folder: string, say: (line: string) => void = () => {}): Promise<Found & { seen: string[] }> {
  const seen: string[] = [], f = await lint(folder);
  if (!f.about) return { ...f, seen };
  const { problems, notes, about } = f, sites = about.sites;
  problems.push(...await types(folder));
  if (problems.length) return { problems, notes, seen };
  if (sites.includes("youtube.com") && !await canAskYouTube()) {
    notes.push("It shows YouTube, and yt-dlp isn't installed here. So its code was checked, but the app itself wasn't tried: do that on your own computer.");
    return { problems, notes, about, seen };
  }
  say("Running it…");
  const app = await Running.start(folder, sites);
  try {
    const why = (r: { error?: string }) => r.error || app.log.slice(0, 3).join("\n      ") || "it gave no reason";
    const home = await app.ask("home");
    if (home.error !== undefined) { problems.push(`home: no answer. ${why(home)}`); return { problems, notes, seen }; }
    problems.push(...lookAtRows(home.answer, "home", sites));
    const rows = (Array.isArray(home.answer) ? home.answer : []) as Row[], cards = rows.flatMap((r) => r.items ?? []).filter((c) => c?.id);
    // One where you follow channels may start empty: then what a search finds.
    if (about.follow) {
      if (!app.can.includes("channel")) problems.push('app.json says "follow": true, but main.ts has no channel.');
      if (!cards.length && app.can.includes("search")) {
        const r = await app.ask("search", "music");
        if (Array.isArray(r.answer)) cards.push(...r.answer as Card[]);
        else problems.push(`search "music": no answer. ${why(r)}`);
      }
    }
    if (!cards.length) problems.push("home: there's nothing on its first page.");
    for (const line of app.log.slice(0, 3)) seen.push(`it wrote: ${line.slice(0, 300)}`);
    seen.push(`home: ${rows.length} rows, ${cards.length} cards, in ${home.ms} ms${app.firstMs === undefined ? "" : `, the first after ${app.firstMs} ms`}`);
    if ((app.firstMs ?? home.ms) > 10000) notes.push(`home took ${Math.round((app.firstMs ?? home.ms) / 1000)} seconds: people see "Loading…" that long.`);
    const some = [...new Map([cards[0], cards[Math.floor(cards.length / 2)], cards[cards.length - 1]].filter(Boolean).map((c) => [c.id, c])).values()];
    const art = cards.find((c) => c.art)?.art;
    if (art && !addressProblem(art, sites)) { const w = await reach(art, "picture"); if (w) problems.push(w + "."); }
    // Something to read leads to its page; everything else to something to watch.
    const toWatch = cards.some((c) => c.kind !== "article" && c.kind !== "album" && c.kind !== "screen");
    if (cards.some((c) => c.kind === "screen") && !app.can.includes("screen")) problems.push("There's no screen: a screen card has to lead to the app's own screen.");
    if (toWatch && !app.can.includes("play")) problems.push("There's no play: a card has to lead to something to watch.");
    if (cards.some((c) => c.kind === "album") && !app.can.includes("open")) problems.push("There's no open: an album card has to lead to its page.");
    if (cards.some((c) => c.kind === "article") && !app.can.includes("open")) problems.push("There's no open: a card to read has to lead to its page.");
    const tryPlay = async (c: Card) => {
        const r = await app.ask("play", c.id), at = `play "${c.title}"`, film = r.answer as { url?: string; youtube?: string; peertube?: string; radio?: string; podcast?: string; from?: number; to?: number } | undefined;
        let url = film?.url;
        const wrong = r.error !== undefined ? `no answer. ${why(r)}` : filmProblem(film, sites);
        if (wrong) problems.push(`${at}: ${wrong}.`);
        else if (film && ("radio" in film || "podcast" in film)) {
          // A station that's away is the station's, not the app's: thousands more are there.
          const say = "radio" in film ? notes : problems;
          try { url = await soundAt(film); const w = await reach(url, "play"); if (w) say.push(`${at}: ${w}.`); } catch (e) { say.push(`${at}: ${(e as Error).message}.`); }
        } else if (film && "peertube" in film) { const w = await peertubeProblem(String(film.peertube)); if (w) problems.push(`${at}: ${w}.`); }
        else if (url) { const w = await reach(url, "play"); if (w) problems.push(`${at}: ${w}.`); }
        seen.push(`${at}: ${url ?? (film?.youtube ? "YouTube " + film.youtube : film?.peertube ? "PeerTube " + film.peertube : "nothing")}${film?.to ? `, from ${film.from ?? 0} to ${film.to} s` : ""}`);
    };
    for (const c of some) {
      if (c.kind === "screen") {
        if (!app.can.includes("screen")) continue;
        // Opened, a few keys, and the tick it asks for.
        const at = `screen "${c.title}"`;
        let r = await app.ask("screen", c.id), shown = 0, n = 0;
        const look = (what: string) => {
          if (r.error !== undefined) { problems.push(`${at}, ${what}: no answer. ${why(r)}`); return false; }
          problems.push(...lookAtScene(r.answer, `${at}, ${what}`, sites));
          shown = Math.max(shown, ((r.answer as { shapes?: unknown[] })?.shapes ?? []).length);
          n++;
          return true;
        };
        if (look("at first")) {
          for (const k of ["right", "ok", "down", "ok", "left", "up", "menu"]) { r = await app.ask("key", k); if (!look(`after ${k}`)) break; }
          if (app.can.includes("tick")) { r = await app.ask("tick"); look("tick"); }
        }
        seen.push(`${at}: ${n} scenes, up to ${shown} shapes`);
        continue;
      }
      if (app.can.includes("open") && c.kind !== "sound") {
        const r = await app.ask("open", c.id), at = `open "${c.title}"`;
        if (r.error !== undefined) problems.push(`${at}: no answer. ${why(r)}`);
        else problems.push(...lookAtPage(r.answer, at, sites));
        const read = (r.answer as Page | undefined)?.read;
        if (c.kind === "article" && r.error === undefined && !read?.length) problems.push(`${at}: it's a card to read, but its page has nothing in "read".`);
        const pictures = Array.isArray(read) ? read.filter((b) => isObject(b) && "picture" in b) as { picture: string }[] : [];
        if (pictures[0] && !addressProblem(pictures[0].picture, sites)) { const w = await reach(pictures[0].picture, "picture"); if (w) problems.push(`${at}: ${w}.`); }
        const words = Array.isArray(read) ? read.reduce((n: number, b) => n + (isObject(b) ? String(Object.values(b)[0] ?? "").split(/\s+/).length : 0), 0) : 0;
        seen.push(`${at}: ${r.ms} ms` + (Array.isArray(read) ? `, ${read.length} blocks to read, ${words} words, ${pictures.length} pictures` : ""));
        // An album's page: its first sound plays too.
        const first = c.kind === "album" ? (r.answer as { rows?: Row[] } | undefined)?.rows?.[0]?.items?.[0] : undefined;
        if (first && first.kind === "sound" && app.can.includes("play")) await tryPlay(first);
      }
      if (app.can.includes("play") && c.kind !== "article" && c.kind !== "album" && c.kind !== "screen") await tryPlay(c);
    }
    if (app.can.includes("watch")) {
      if (!about.watch) notes.push('main.ts has watch, but app.json has no "watch": reely never asks it.');
      const r = await app.ask("watch");
      if (r.error !== undefined) problems.push(`watch: no answer. ${why(r)}`);
      else { problems.push(...lookAtNotes(r.answer, "watch", sites)); seen.push(`watch: ${(r.answer as unknown[]).length} messages, ${r.ms} ms`); }
    } else if (about.watch) problems.push('app.json has "watch", but main.ts has no watch.');
    // Spoken to: something it can't understand, and the name of one of its own cards.
    if (app.can.includes("voice")) {
      for (const words of ["hello there", ...(cards[0] ? [`play ${cards[0].title}`] : [])]) {
        const r = await app.ask("voice", words), at = `voice "${words}"`;
        if (r.error !== undefined) problems.push(`${at}: no answer. ${why(r)}`);
        else { problems.push(...lookAtAnswer(r.answer, at, sites)); seen.push(`${at}: ${JSON.stringify((r.answer as Record<string, unknown>).say ?? "")}${["open", "play", "search"].filter((k) => (r.answer as Record<string, unknown>)[k]).map((k) => ", " + k).join("")}, ${r.ms} ms`); }
      }
    }
    const by = cards.find((c) => c.by)?.by;
    if (about.follow && !by) problems.push('No card says which channel it\'s from ("by"), so nobody can follow one.');
    if (about.follow && by && app.can.includes("channel")) {
      const r = await app.ask("channel", by.id), at = `channel "${by.name}"`;
      if (!Array.isArray(r.answer)) problems.push(`${at}: ${r.error !== undefined ? "no answer. " + why(r) : "has to give a list of cards"}.`);
      else { r.answer.forEach((c, i) => problems.push(...lookAtCard(c, `${at}, card ${i + 1}`, sites))); seen.push(`${at}: ${r.answer.length} videos, ${r.ms} ms`); }
    }
    if (app.can.includes("search") && some[0]) {
      const word = some[0].title.split(/\s+/).sort((a, b) => b.length - a.length)[0];
      for (const text of [word, "qzxv jkwq", `"'%&?#/\\ é 日本`]) {
        const r = await app.ask("search", text), at = `search ${JSON.stringify(text)}`;
        if (r.error !== undefined) problems.push(`${at}: no answer. ${why(r)}`);
        else if (!Array.isArray(r.answer)) problems.push(`${at}: has to give a list of cards ([] when there's nothing).`);
        else {
          r.answer.forEach((c, i) => problems.push(...lookAtCard(c, `${at}, card ${i + 1}`, sites)));
          if (text === word && !r.answer.length) notes.push(`${at} finds nothing, though it's in a title on the first page.`);
          seen.push(`${at}: ${r.answer.length} found, ${r.ms} ms`);
        }
      }
    }
    if (app.ended) problems.push("It stopped by itself while it was asked things.");
  } finally { await app.stop(); }
  const many = problems.length;
  return { problems: many > 25 ? [...problems.slice(0, 25), `… and ${many - 25} more like these.`] : problems, notes, about, seen };
}

async function tryIt(folder: string, what = "home", of?: string) {
  const f = await lint(folder);
  if (!f.about) { f.problems.forEach((p) => console.log("✗ " + p)); return 1; }
  const app = await Running.start(folder, f.about.sites);
  try {
    const r = await app.ask(what, of);
    app.log.forEach((l) => console.log("  log: " + l));
    if (r.error !== undefined) { console.log(`✗ ${what}: ${r.error || "no answer (see the log lines)"}`); return 1; }
    const cards = (list: Card[]) => list.forEach((c) => console.log(`    ${c.title}${c.sub ? ` (${c.sub})` : ""}   id: ${c.id}`));
    const rows = (list: Row[]) => list.forEach((w) => { console.log(`  ${w.title}`); cards(w.items ?? []); });
    if (what === "home") rows(r.answer as Row[]);
    else if (what === "search" || what === "channel") cards(r.answer as Card[]);
    else if (what === "open") {
      const { rows: more, ...page } = r.answer as { rows?: Row[] };
      console.log(page);
      rows(more ?? []);
    } else console.log(r.answer);
    console.log(`\n${r.ms} ms${app.firstMs === undefined ? "" : `, the first rows after ${app.firstMs} ms`}. It can: ${app.can.join(", ")}.`);
    return 0;
  } finally { await app.stop(); }
}

async function make(id: string) {
  const folder = `${root}/apps/${id}`;
  if (!/^[a-z][a-z0-9-]{1,30}$/.test(id ?? "")) { console.log("deno task new my-app: small letters, digits and dashes."); return 1; }
  try { await Deno.stat(folder); console.log(`apps/${id} is there already.`); return 1; } catch { /* good */ }
  await Deno.mkdir(folder, { recursive: true });
  for (const f of ["main.ts", "icon.png"]) await Deno.copyFile(`${root}/template/${f}`, `${folder}/${f}`);
  const title = id.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ").slice(0, 16).trim();
  await Deno.writeTextFile(`${folder}/app.json`, (await Deno.readTextFile(`${root}/template/app.json`)).replace("my-app", id).replace("My App", title));
  console.log(`apps/${id} is there. Fill in app.json and main.ts, draw icon.png (1040 × 640), then:\n  deno task try apps/${id}\n  deno task check apps/${id}`);
  return 0;
}

if (import.meta.main) {
  const [command, folder, ...rest] = Deno.args;
  if (command === "new") Deno.exit(await make(folder));
  if (command === "try" && folder) Deno.exit(await tryIt(folder, rest[0], rest.slice(1).join(" ") || undefined));
  if (command === "check" && folder) {
    let bad = 0;
    for (const f of [folder, ...rest]) {
      const r = await check(f, console.log);
      console.log(`\n${f}`);
      r.seen.forEach((l) => console.log("  · " + l));
      r.notes.forEach((l) => console.log("  ? " + l));
      r.problems.forEach((l) => console.log("  ✗ " + l));
      console.log(r.problems.length ? `  ${r.problems.length} to fix.` : "  ✓ Ready to send in.");
      bad += r.problems.length;
    }
    Deno.exit(bad ? 1 : 0);
  }
  console.log("deno task new my-app\ndeno task try apps/my-app [search words | open ID | play ID | channel ID]\ndeno task check apps/my-app");
  Deno.exit(1);
}
