// What the tools share: reading an app's folder, running the app locked up
// the way reely does, and looking at what it answers.

export type About = {
  id: string; name: string; version: string; reely: number; about: string; more?: string;
  by: string; licence: string; sites: string[];
};
export type Found = { problems: string[]; notes: string[]; about?: About };

export const root = new URL("..", import.meta.url).pathname.replace(/\/$/, "");

const LICENCES = ["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "MPL-2.0", "GPL-2.0-only", "GPL-2.0-or-later", "GPL-3.0-only",
  "GPL-3.0-or-later", "LGPL-3.0-only", "LGPL-3.0-or-later", "AGPL-3.0-only", "AGPL-3.0-or-later", "EUPL-1.2", "Unlicense", "0BSD", "CC0-1.0"];
const FILES = ["app.json", "main.ts", "icon.png", "README.md"];
const KEYS = ["id", "name", "version", "reely", "about", "more", "by", "licence", "sites"];
const CARD = ["kind", "id", "title", "sub", "art", "seconds", "web"], ROW = ["title", "items"], PAGE = ["title", "facts", "text", "art", "from", "rows"];

/** "titel" is close to "title". */
export function meant(word: string, words: string[]): string | undefined {
  const far = (a: string, b: string) => {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  };
  return words.map((w) => [far(word.toLowerCase(), w), w] as const).filter(([n]) => n <= 2).sort((a, b) => a[0] - b[0])[0]?.[1];
}
function unknown(o: Record<string, unknown>, known: string[], where: string, problems: string[]) {
  for (const k of Object.keys(o)) {
    if (known.includes(k)) continue;
    const m = meant(k, known.filter((w) => !(w in o)));
    problems.push(`${where}: reely doesn't know "${k}".` + (m ? ` Did you mean "${m}"?` : ` It knows: ${known.join(", ")}.`));
  }
}

/** A real domain: nothing at home, no address in numbers, no port. */
export function siteOk(site: unknown): site is string {
  return typeof site === "string" && site.length <= 120 && /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z]$/.test(site)
    && !["local", "lan", "home", "internal", "localhost", "arpa", "localdomain"].includes(site.split(".").pop()!);
}

/** https, from one of its sites (or a part of one). "" when it's fine. */
export function addressProblem(url: unknown, sites: string[]): string {
  if (typeof url !== "string" || !URL.canParse(url)) return `${JSON.stringify(url)} is no address`;
  const u = new URL(url);
  if (u.protocol !== "https:") return `${url} has to start with https://`;
  if (u.port || u.username || u.password) return `${url} may not have a port or a sign-in in it`;
  if (u.hostname === "i.ytimg.com" && sites.includes("youtube.com")) return "";       // YouTube's pictures
  if (!sites.some((s) => u.hostname === s || u.hostname.endsWith("." + s)))
    return `${u.hostname} isn't one of the app's sites (${sites.join(", ")}): add it to "sites" in app.json`;
  return "";
}

/** The folder, without running anything. */
export async function lint(folder: string): Promise<Found> {
  const problems: string[] = [], notes: string[] = [], name = folder.replace(/\/+$/, "").split("/").pop()!;
  const there = new Set<string>();
  for await (const f of Deno.readDir(folder)) {
    there.add(f.name);
    if (!f.isFile) problems.push(`${f.name}: only plain files belong in an app (${FILES.join(", ")}).`);
    else if (!FILES.includes(f.name)) problems.push(`${f.name}: an app is ${FILES.slice(0, 3).join(", ")}, and a README.md if you like. Nothing else goes along.`);
  }
  for (const f of FILES.slice(0, 3)) if (!there.has(f)) problems.push(`${f} is missing.`);
  if (problems.length) return { problems, notes };

  // app.json
  let a: Record<string, unknown> = {};
  try {
    a = JSON.parse(await Deno.readTextFile(folder + "/app.json"));
    if (typeof a !== "object" || !a || Array.isArray(a)) throw new Error("it has to be one { … }");
  } catch (e) {
    problems.push(`app.json can't be read: ${(e as Error).message}`);
    return { problems, notes };
  }
  unknown(a, KEYS, "app.json", problems);
  const words = (key: string, longest: number, why = "") => {
    const v = a[key];
    if (typeof v !== "string" || !v.trim()) problems.push(`app.json: "${key}" is missing.`);
    else if (v.length > longest) problems.push(`app.json: "${key}" is ${v.length} characters, ${longest} fit${why}.`);
  };
  if (typeof a.id !== "string" || !/^[a-z][a-z0-9-]{1,30}$/.test(a.id)) problems.push('app.json: "id" is 2 to 31 small letters, digits and dashes, and starts with a letter.');
  else if (a.id !== name) problems.push(`app.json: "id" is "${a.id}", but the folder is called "${name}". They have to be the same.`);
  words("name", 16, " under its tile");
  words("about", 22, " on its card");
  if (a.more !== undefined) words("more", 200, " on the page where it's added");
  words("by", 60);
  if (typeof a.version !== "string" || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(a.version)) problems.push('app.json: "version" is three numbers: "1.0.0".');
  if (![1, 2, 3, 4].includes(a.reely as number)) problems.push('app.json: "reely" has to be 1, 2 for an app that uses YouTube or plays a part of a film (from, to), 3 when home gives its page bit by bit (yield), or 4 for reely 0.40 and newer.');
  if (typeof a.licence !== "string") problems.push('app.json: "licence" is missing. Any open-source licence is fine: "MIT", for example.');
  else if (!LICENCES.includes(a.licence)) problems.push(`app.json: "${a.licence}" isn't a licence we know. One of: ${LICENCES.join(", ")}.`);
  if (!Array.isArray(a.sites) || a.sites.length < 1 || a.sites.length > 10) problems.push('app.json: "sites" names the one to ten websites the app reaches: ["archive.org"].');
  else for (const s of a.sites) if (!siteOk(s)) problems.push(`app.json: ${JSON.stringify(s)} in "sites" is no website's name. Only the name: "archive.org", without https://, a port or a *.`);

  // main.ts
  const code = await Deno.readTextFile(folder + "/main.ts");
  if (/\basync\s*\*\s*home\b|\bhome\s*:\s*async\s+function\s*\*/.test(code) && Number(a.reely) < 3) problems.push('main.ts gives its page bit by bit (yield): that takes "reely": 3 in app.json.');
  if (/\byoutube\s*\.\s*(channel|video)\b|\byoutube\s*:/.test(code)) {
    if (Number(a.reely) < 2) problems.push('main.ts uses YouTube: that takes "reely": 2 in app.json.');
    if (!Array.isArray(a.sites) || !a.sites.includes("youtube.com")) problems.push('main.ts uses YouTube: add "youtube.com" to "sites" in app.json.');
  }
  if (code.length > 200_000) problems.push(`main.ts is ${Math.round(code.length / 1000)} kB: 200 is the most.`);
  for (const m of code.matchAll(/(?:^|[;\n])\s*(?:import|export)\b[^;\n]*?\bfrom\s*["']([^"']+)["']|\bimport\s*\(?\s*["']([^"']+)["']/g))
    if ((m[1] ?? m[2]) !== "reely") problems.push(`main.ts imports "${m[1] ?? m[2]}". An app is one file and imports only "reely".`);
  // For whoever looks at it: nothing wrong by itself.
  const line = (i: number) => code.slice(0, i).split("\n").length;
  for (const [what, why] of [[/\beval\s*\(|\bnew\s+Function\b/, "makes code while it runs"], [/\bimport\s*\(/, "loads code while it runs"], [/\bnew\s+Worker\b/, "starts a worker"],
    [/\batob\s*\(/, "unpacks something"], [/\bDeno\s*[.[]/, "uses Deno itself, which is locked"], [/\bglobalThis\b/, "touches globalThis"]] as const) {
    const m = what.exec(code);
    if (m) notes.push(`main.ts line ${line(m.index)} ${why}.`);
  }
  const long = code.split("\n").findIndex((l) => l.length > 400);
  if (long >= 0) notes.push(`main.ts line ${long + 1} is ${code.split("\n")[long].length} characters long: is it meant to be read?`);

  // icon.png
  const png = await Deno.readFile(folder + "/icon.png"), v = new DataView(png.buffer);
  if (png.length < 33 || v.getUint32(0) !== 0x89504e47) problems.push("icon.png isn't a PNG.");
  else {
    if (v.getUint32(16) !== 1040 || v.getUint32(20) !== 640) problems.push(`icon.png is ${v.getUint32(16)} × ${v.getUint32(20)}: it has to be 1040 × 640.`);
    if (![4, 6].includes(png[25])) problems.push("icon.png has no transparency: its corners are round (132 pixels), and outside them it's see-through.");
    if (png.length > 500_000) problems.push(`icon.png is ${Math.round(png.length / 1000)} kB: 500 is the most.`);
  }
  return { problems, notes, about: problems.length ? undefined : a as unknown as About };
}

/** TypeScript's own check, in its own words. */
export async function types(folder: string): Promise<string[]> {
  const r = await new Deno.Command(Deno.execPath(), {
    args: ["check", "--quiet", "--config", root + "/deno.json", folder + "/main.ts"], stdout: "null", stderr: "piped", env: { NO_COLOR: "1" },
  }).output();
  if (r.success) return [];
  const text = new TextDecoder().decode(r.stderr);
  const found = [...text.matchAll(/^(TS\d+ \[ERROR\]: [\s\S]*?)\n\s+at .*?main\.ts:(\d+):\d+/gm)].map((m) =>
    `main.ts line ${m[2]}: ${m[1].replace(/^TS\d+ \[ERROR\]: /, "").split("\n")[0].trim()}`);
  return found.length ? found : ["main.ts: " + text.trim().split("\n").slice(0, 6).join("\n    ")];
}

// ---- running it, locked up exactly as on the box (reely: src/apps/AppRunner.cpp) ----
const dataUrl = (code: string) => "data:application/typescript;base64," + btoa(String.fromCharCode(...new TextEncoder().encode(code)));
const big = (code: string) => {        // String.fromCharCode takes only so many at once
  let s = "";
  for (const b of new TextEncoder().encode(code)) s += String.fromCharCode(b);
  return "data:application/typescript;base64," + btoa(s);
};

/** Is yt-dlp here? */
export async function canAskYouTube(): Promise<boolean> {
  try { await new Deno.Command(ytdlp(), { args: ["--version"], stdin: "null", stdout: "null", stderr: "null" }).output(); return true; } catch { return false; }
}
const ytdlp = () => Deno.env.get("REEL_YTDLP") ?? "yt-dlp";

/** What an app asks of YouTube, as reely does it on the box (src/videos/YouTubeSource.cpp): yt-dlp looks. */
async function askYouTube(o: { what?: string; of?: string; count?: number }): Promise<unknown> {
  const of = String(o.of), list = o.what === "channel";
  if (list ? !/^(UC[\w-]{22}|@[\w.·-]{2,60})$/u.test(of) : o.what !== "video" || !/^[\w-]{11}$/.test(of)) throw new Error(`"${of}" is no channel ("@name") or video`);
  const args = list
    ? ["--flat-playlist", "--extractor-args", "youtubetab:approximate_date", "--playlist-end", String(Math.min(300, Math.max(1, Number(o.count) || 30))), "--",
      `https://www.youtube.com/${of.startsWith("@") ? of : "channel/" + of}/videos`]
    : ["--no-playlist", "--ignore-no-formats-error", "--", "https://www.youtube.com/watch?v=" + of];
  if (!await canAskYouTube()) throw new Error("yt-dlp isn't here; an app that uses YouTube needs it (https://github.com/yt-dlp/yt-dlp)");
  const r = await new Deno.Command(ytdlp(), { args: ["--skip-download", "--no-warnings", "--dump-json", ...args], stdin: "null", stdout: "piped", stderr: "piped" }).output();
  const lines = new TextDecoder().decode(r.stdout).split("\n").filter((l) => l).map((l) => JSON.parse(l));
  if (!lines.length) throw new Error("YouTube: " + (new TextDecoder().decode(r.stderr).trim().split("\n").pop() || "no answer").slice(0, 300));
  if (list) return lines.filter((v) => /^[\w-]{11}$/.test(v.id) && v.title && !String(v.url).includes("/shorts/"))
    .map((v) => ({ id: v.id, title: v.title, art: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, seconds: v.duration ?? undefined, about: v.timestamp ?? undefined }));
  const v = lines[0];
  return { title: v.title, seconds: v.duration, at: v.timestamp, chapters: (v.chapters ?? []).map((c: { title: string; start_time: number; end_time: number }) => ({ title: c.title, from: c.start_time, to: c.end_time })) };
}

export class Running {
  #youtube = false;
  #helping = 0;
  can: string[] = [];
  /** How long until the first rows of home, when it gives them bit by bit. */
  firstMs?: number;
  #homeAt = 0;
  log: string[] = [];
  #child: Deno.ChildProcess;
  #writer: WritableStreamDefaultWriter<Uint8Array>;
  #waiting = new Map<number, (a: { answer?: unknown; error?: string }) => void>();
  #last = 0;
  #dir: string;
  #done: Promise<unknown>;
  ended = false;

  private constructor(child: Deno.ChildProcess, dir: string) {
    this.#child = child;
    this.#dir = dir;
    this.#writer = child.stdin.getWriter();
    const lines = async (from: ReadableStream<Uint8Array>, each: (l: string) => void) => {
      let rest = "";
      for await (const part of from.pipeThrough(new TextDecoderStream())) {
        const all = (rest + part).split("\n");
        rest = all.pop()!;
        all.forEach(each);
      }
      if (rest) each(rest);
    };
    this.#done = Promise.all([
      lines(child.stdout, (l) => {
        const at = l.indexOf("\u001ereely ");
        if (at < 0) return;
        const o = JSON.parse(l.slice(at + 7));
        if (o.can) this.can = o.can;
        else if (o.want !== undefined) {
          this.#helping++;
          (this.#youtube ? askYouTube(o) : Promise.reject(new Error('"youtube.com" isn\'t in "sites"'))).then((answer) => ({ answer }), (e) => ({ error: (e as Error).message }))
            .then((r) => this.#writer.write(new TextEncoder().encode(JSON.stringify({ got: o.want, ...r }) + "\n")))
            .catch(() => {/* it's gone */}).finally(() => this.#helping--);
        }
        else if ("part" in o) this.firstMs ??= Math.round(performance.now() - this.#homeAt);
        else { this.#waiting.get(o.id)?.(o); this.#waiting.delete(o.id); }
      }),
      lines(child.stderr, (l) => { if (l.trim() && this.log.length < 200) this.log.push(l.length > 300 ? l.slice(0, 300) + " …" : l); }),
      child.status,
    ]).finally(() => {
      this.ended = true;
      for (const w of this.#waiting.values()) w({ error: "it stopped" });
      this.#waiting.clear();
    });
  }

  static async start(folder: string, sites: string[]): Promise<Running> {
    const dir = await Deno.makeTempDir({ prefix: "reely-app-" });
    const boot = new URL("file://" + dir + "/boot.ts").href, net = [...sites];
    let first = 'import { serve } from "reely";\n';
    // Tests: "https://a.example=http://127.0.0.1:1234", a stand-in for a site.
    const [site, at] = (Deno.env.get("REEL_APPS_SITE") ?? "").split("=");
    if (at) {
      first += `const real = fetch; globalThis.fetch = (u: any, o?: any) => real(String(u).replace(${JSON.stringify(site)}, ${JSON.stringify(at)}), o);\n`;
      net.push(new URL(at).host);
    }
    first += `await import("${big(await Deno.readTextFile(folder + "/main.ts"))}");\nawait serve();\n`;
    await Deno.writeTextFile(dir + "/boot.ts", first);
    await Deno.writeTextFile(dir + "/map.json", JSON.stringify({ imports: { reely: dataUrl(await Deno.readTextFile(root + "/reely.ts")), "file:///": null, [boot]: boot } }));
    const child = new Deno.Command(Deno.execPath(), {
      args: ["run", "--quiet", "--no-prompt", "--no-remote", "--no-npm", "--no-lock", "--no-config", "--import-map=map.json",
        "--v8-flags=--max-old-space-size=128", "--allow-net=" + net.join(","), "boot.ts"],
      cwd: dir, clearEnv: true, env: { HOME: dir, DENO_DIR: dir + "/deno", DENO_NO_UPDATE_CHECK: "1", NO_COLOR: "1" },
      stdin: "piped", stdout: "piped", stderr: "piped",
    }).spawn();
    const running = new Running(child, dir);
    running.#youtube = sites.includes("youtube.com");
    return running;
  }

  /** What it answers, or why it doesn't. */
  async ask(what: string, of?: string, ms = 30000): Promise<{ answer?: unknown; error?: string; ms: number }> {
    const id = ++this.#last, from = performance.now();
    if (this.ended) return { error: "it stopped", ms: 0 };
    if (what === "home") { this.#homeAt = from; this.firstMs = undefined; }
    const got = new Promise<{ answer?: unknown; error?: string }>((yes) => this.#waiting.set(id, yes));
    let timer: ReturnType<typeof setTimeout> | undefined;
    // While it waits for YouTube the clock stands still, as on the box.
    let left = ms;
    const late = new Promise<{ error: string }>((yes) => {
      timer = setInterval(() => { if (this.#helping) left = ms; else if ((left -= 100) <= 0) yes({ error: `no answer within ${ms / 1000} seconds` }); }, 100);
    });
    try { await this.#writer.write(new TextEncoder().encode(JSON.stringify({ id, ask: what, of }) + "\n")); } catch { /* ended says so */ }
    const r = await Promise.race([got, late]);
    clearInterval(timer);
    return { ...r, ms: Math.round(performance.now() - from) };
  }

  async stop() {
    try { this.#child.kill("SIGKILL"); } catch { /* it's gone */ }
    await this.#done.catch(() => {});
    await this.#writer.close().catch(() => {});
    await Deno.remove(this.#dir, { recursive: true }).catch(() => {});
  }
}

// ---- looking at an answer ---------------------------------------------------
type Any = Record<string, unknown>;
const isObject = (v: unknown): v is Any => typeof v === "object" && v !== null && !Array.isArray(v);

/** What play answers: { url } or { youtube }, and maybe a part of it. */
export function filmProblem(f: unknown, sites: string[]): string {
  if (!isObject(f)) return "it has to give { url } or { youtube }";
  const p: string[] = [];
  unknown(f, ["url", "youtube", "from", "to"], "the answer", p);
  if (p.length) return p[0].replace(/\.$/, "");
  for (const k of ["from", "to"]) if (f[k] !== undefined && !(typeof f[k] === "number" && (f[k] as number) >= 0)) return `"${k}" is a number of seconds`;
  if (f.youtube === undefined) return addressProblem(f.url, sites);
  if (typeof f.youtube !== "string" || !/^[\w-]{11}$/.test(f.youtube)) return `${JSON.stringify(f.youtube)} is no YouTube video's id`;
  return sites.includes("youtube.com") ? "" : 'add "youtube.com" to "sites" in app.json';
}

export function lookAtCard(c: unknown, where: string, sites: string[]): string[] {
  const p: string[] = [];
  if (!isObject(c)) return [`${where} isn't a card: make it with video({ … }) or poster({ … }).`];
  unknown(c, CARD, where, p);
  if (c.kind !== "video" && c.kind !== "poster") p.push(`${where}: make it with video({ … }) or poster({ … }).`);
  if (typeof c.id !== "string" || !c.id || c.id.length > 500) p.push(`${where}: "id" is a text of 1 to 500 characters.`);
  if (typeof c.title !== "string" || !c.title.trim()) p.push(`${where}: "title" is missing.`);
  if (c.sub !== undefined && typeof c.sub !== "string") p.push(`${where}: "sub" has to be a text.`);
  if (c.seconds !== undefined && !(typeof c.seconds === "number" && c.seconds >= 0)) p.push(`${where}: "seconds" is a number, 0 or more.`);
  for (const k of ["art", "web"]) if (c[k] !== undefined && c[k] !== "") { const w = addressProblem(c[k], sites); if (w) p.push(`${where}: "${k}": ${w}.`); }
  return p;
}
export function lookAtRows(rows: unknown, where: string, sites: string[]): string[] {
  if (!Array.isArray(rows)) return [`${where} has to be a list of rows: [{ title, items }].`];
  const p: string[] = [];
  if (rows.length > 20) p.push(`${where} has ${rows.length} rows; reely shows 20.`);
  rows.forEach((r, i) => {
    const at = `${where}, row ${i + 1}` + (isObject(r) && typeof r.title === "string" ? ` (${r.title})` : "");
    if (!isObject(r)) { p.push(`${at} isn't { title, items }.`); return; }
    unknown(r, ROW, at, p);
    if (typeof r.title !== "string" || !r.title.trim()) p.push(`${at}: "title" is missing.`);
    if (!Array.isArray(r.items)) { p.push(`${at}: "items" has to be a list of cards.`); return; }
    if (r.items.length > 60) p.push(`${at} has ${r.items.length} cards; reely shows 60.`);
    const ids = new Set();
    r.items.forEach((c, n) => {
      p.push(...lookAtCard(c, `${at}, card ${n + 1}`, sites));
      if (isObject(c)) { if (ids.has(c.id)) p.push(`${at}, card ${n + 1}: the id "${c.id}" is there twice.`); ids.add(c.id); }
    });
  });
  return p;
}
export function lookAtPage(g: unknown, where: string, sites: string[]): string[] {
  if (!isObject(g)) return [`${where} has to give a page: { title, facts, text, art, from, rows }.`];
  const p: string[] = [];
  unknown(g, PAGE, where, p);
  if (typeof g.title !== "string" || !g.title.trim()) p.push(`${where}: "title" is missing.`);
  if (g.facts !== undefined && !(Array.isArray(g.facts) && g.facts.every((f) => typeof f === "string"))) p.push(`${where}: "facts" is a list of short texts.`);
  for (const k of ["text", "from"]) if (g[k] !== undefined && typeof g[k] !== "string") p.push(`${where}: "${k}" has to be a text.`);
  if (g.art) { const w = addressProblem(g.art, sites); if (w) p.push(`${where}: "art": ${w}.`); }
  if (g.rows !== undefined) p.push(...lookAtRows(g.rows, where, sites));
  return p;
}
