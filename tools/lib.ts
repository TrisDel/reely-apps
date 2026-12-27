// What the tools share: reading an app's folder, running the app locked up
// the way reely does, and looking at what it answers.

export type About = {
  id: string; name: string; version: string; reely: number; about: string; more?: string;
  by: string; licence: string; sites: string[]; follow?: boolean; settings?: Setting[]; watch?: number;
};
export type Setting = { id: string; label: string; kind: "choice" | "switch"; choices?: { value: string; label: string }[]; default: string | boolean };
export type Found = { problems: string[]; notes: string[]; about?: About };

export const root = new URL("..", import.meta.url).pathname.replace(/\/$/, "");

const LICENCES = ["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "MPL-2.0", "GPL-2.0-only", "GPL-2.0-or-later", "GPL-3.0-only",
  "GPL-3.0-or-later", "LGPL-3.0-only", "LGPL-3.0-or-later", "AGPL-3.0-only", "AGPL-3.0-or-later", "EUPL-1.2", "Unlicense", "0BSD", "CC0-1.0"];
const FILES = ["app.json", "main.ts", "icon.png", "README.md"];
const KEYS = ["id", "name", "version", "reely", "about", "more", "by", "licence", "sites", "follow", "settings", "watch"];

/** What's wrong with "settings" in app.json, as reely reads it (OutsideApp::load). */
export function settingsProblems(v: unknown): string[] {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > 10) return ['app.json: "settings" is a list of up to 10: [{ id, label, kind, choices, default }].'];
  const p: string[] = [], ids = new Set();
  v.forEach((s, i) => {
    const at = `app.json, setting ${i + 1}`;
    if (typeof s !== "object" || !s || Array.isArray(s)) { p.push(`${at} isn't { id, label, kind, … }.`); return; }
    const o = s as Record<string, unknown>;
    unknown(o, ["id", "label", "kind", "choices", "default"], at, p);
    if (typeof o.id !== "string" || !/^[a-z][a-z0-9_-]{0,39}$/.test(o.id)) p.push(`${at}: "id" is small letters, digits, _ and -, up to 40.`);
    else if (ids.has(o.id)) p.push(`${at}: the id "${o.id}" is there twice.`);
    ids.add(o.id);
    if (typeof o.label !== "string" || !o.label.trim() || o.label.length > 60) p.push(`${at}: "label" is what people read, up to 60 characters.`);
    if (o.kind === "switch") {
      if (typeof o.default !== "boolean") p.push(`${at}: a switch's "default" is true or false.`);
    } else if (o.kind === "choice") {
      const c = o.choices;
      if (!Array.isArray(c) || c.length < 2 || c.length > 40 || !c.every((x) => typeof x?.value === "string" && x.value.length <= 100 && typeof x?.label === "string" && x.label.trim() && x.label.length <= 60)) {
        p.push(`${at}: "choices" is a list of 2 to 40: [{ value, label }].`);
      } else if (!c.some((x) => x.value === o.default)) p.push(`${at}: "default" has to be the value of one of its choices.`);
    } else p.push(`${at}: "kind" is "choice" or "switch".`);
  });
  return p;
}
const CARD = ["kind", "id", "title", "sub", "art", "seconds", "web", "at", "live", "by"], ROW = ["title", "items"], PAGE = ["title", "facts", "text", "art", "from", "rows", "read"];
/** What each "reely" in app.json is for; the last is the newest kit. */
export const KITS: Record<number, string> = {
  1: "the first one",
  2: "for an app that uses YouTube or plays a part of a film (from, to)",
  3: "when home gives its page bit by bit (yield)",
  4: "for reely 0.40 and newer",
  5: "when people can follow channels in it, or it remembers something, searches YouTube or shows PeerTube (reely 0.43)",
  6: "for pages to read: article cards and read in a page (reely 0.47)",
  7: "for something to listen to: sound and album cards, radio and podcasts (reely 0.48)",
  8: "when it has settings in app.json (reely 0.49)",
  9: "for a screen of its own: screen cards, screen, key and tick, or no sites at all (reely 0.50)",
  10: "for short messages over what plays: watch (reely 0.51)",
  11: "for charts and maps on a page to read (reely 0.54)",
  12: "when it can be spoken to: voice (reely 0.55)",
};
export const KIT = Math.max(...Object.keys(KITS).map(Number));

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
/** Pictures that radio and podcasts handed out, as reely keeps them on the box. */
export const given = new Set<string>();
export function addressProblem(url: unknown, sites: string[]): string {
  if (typeof url !== "string" || !URL.canParse(url)) return `${JSON.stringify(url)} is no address`;
  if (given.has(url) && (sites.includes("radio-browser.info") || sites.includes("itunes.apple.com"))) return "";
  const u = new URL(url);
  if (u.protocol !== "https:") return `${url} has to start with https://`;
  if (u.port || u.username || u.password) return `${url} may not have a port or a sign-in in it`;
  if (u.hostname === "i.ytimg.com" && sites.includes("youtube.com")) return "";       // YouTube's pictures
  if (sites.includes("sepiasearch.org") && siteOk(u.hostname) && /^\/(lazy-static|static|videos\/watch)\//.test(u.pathname)) return "";      // PeerTube's sites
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
  problems.push(...settingsProblems(a.settings));
  if (a.watch !== undefined && !(Number.isInteger(a.watch) && (a.watch as number) >= 5 && (a.watch as number) <= 1440)) problems.push('app.json: "watch" is how often it looks for news, in minutes: 5 to 1440.');
  if (a.watch !== undefined && Number(a.reely) < 10) problems.push('app.json has "watch": that takes "reely": 10.');
  if (a.settings !== undefined && Number(a.reely) < 8) problems.push('app.json has "settings": that takes "reely": 8.');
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
  if (!Number.isInteger(a.reely) || (a.reely as number) < 1 || (a.reely as number) > KIT) {
    problems.push(`app.json: "reely" is a number from 1 to ${KIT}: ` + Object.entries(KITS).map(([n, what]) => `${n} ${what}`).join("; ") + ".");
  }
  if (typeof a.licence !== "string") problems.push('app.json: "licence" is missing. Any open-source licence is fine: "MIT", for example.');
  else if (!LICENCES.includes(a.licence)) problems.push(`app.json: "${a.licence}" isn't a licence we know. One of: ${LICENCES.join(", ")}.`);
  if (!Array.isArray(a.sites) || a.sites.length > 10 || (a.sites.length < 1 && Number(a.reely) < 9)) problems.push('app.json: "sites" names the one to ten websites the app reaches: ["archive.org"]. From "reely": 9 on, an app that needs none (a game, a clock) has [ ].');
  else for (const s of a.sites) if (!siteOk(s)) problems.push(`app.json: ${JSON.stringify(s)} in "sites" is no website's name. Only the name: "archive.org", without https://, a port or a *.`);

  // main.ts
  const code = await Deno.readTextFile(folder + "/main.ts");
  if (/\basync\s*\*\s*home\b|\bhome\s*:\s*async\s+function\s*\*/.test(code) && Number(a.reely) < 3) problems.push('main.ts gives its page bit by bit (yield): that takes "reely": 3 in app.json.');
  if (/\byoutube\s*\.\s*(channel|video)\b|\byoutube\s*:/.test(code)) {
    if (Number(a.reely) < 2) problems.push('main.ts uses YouTube: that takes "reely": 2 in app.json.');
    if (!Array.isArray(a.sites) || !a.sites.includes("youtube.com")) problems.push('main.ts uses YouTube: add "youtube.com" to "sites" in app.json.');
  }
  if (/\b(memory\s*\.\s*[gs]et|peertube\s*\.\s*(search|channel|newest)|youtube\s*\.\s*search)\b|\bpeertube\s*:/.test(code) || a.follow !== undefined) {
    if (Number(a.reely) < 5) problems.push('It follows channels, remembers something, searches YouTube or shows PeerTube: that takes "reely": 5 in app.json.');
  }
  if (/\b(sound|album)\s*\(|\b(radio|podcasts)\s*\.\s*(search|top|tag|podcast)\b|\b(radio|podcast)\s*:/.test(code) && Number(a.reely) < 7) problems.push('main.ts has something to listen to (sound, album, radio, podcasts): that takes "reely": 7 in app.json.');
  if (/\bradio\s*\.\s*(search|top|tag)\b/.test(code) && Array.isArray(a.sites) && !a.sites.includes("radio-browser.info")) problems.push('main.ts uses radio: add "radio-browser.info" to "sites" in app.json.');
  if (/\bpodcasts\s*\.\s*(search|podcast)\b/.test(code) && Array.isArray(a.sites) && !a.sites.includes("itunes.apple.com")) problems.push('main.ts uses podcasts: add "itunes.apple.com" to "sites" in app.json.');
  if (/\bscreen\s*\(|\bscreen\s*:|\btick\s*:/.test(code) && Number(a.reely) < 9) problems.push('main.ts has a screen of its own: that takes "reely": 9 in app.json.');
  if (/\bsettings\s*(<[^>]*>)?\s*\(\s*\)/.test(code) && Number(a.reely) < 8) problems.push('main.ts asks for its settings: that takes "reely": 8 in app.json.');
  if (/\bsettings\s*(<[^>]*>)?\s*\(\s*\)/.test(code) && a.settings === undefined) notes.push('main.ts asks for its settings, but app.json has no "settings": it gets { }.');
  if (/\bvoice\s*[:,(]/.test(code) && /\bapp\s*\(\s*\{[\s\S]*\bvoice\b/.test(code) && Number(a.reely) < 12) problems.push('main.ts can be spoken to (voice): that takes "reely": 12 in app.json.');
  if (/\b(chart|map)\s*:\s*\{/.test(code) && Number(a.reely) < 11) problems.push('main.ts has a chart or a map on a page: that takes "reely": 11 in app.json.');
  if (/\barticle\s*\(|\bread\s*:/.test(code) && Number(a.reely) < 6) problems.push('main.ts shows pages to read (article, read): that takes "reely": 6 in app.json.');
  if (/\byoutube\s*\.\s*search\b/.test(code) && Array.isArray(a.sites) && !a.sites.includes("youtube.com")) problems.push('main.ts uses YouTube: add "youtube.com" to "sites" in app.json.');
  if (/\bpeertube\s*(\.\s*(search|channel|newest)\b|:)/.test(code) && Array.isArray(a.sites) && !a.sites.includes("sepiasearch.org")) problems.push('main.ts uses PeerTube: add "sepiasearch.org" to "sites" in app.json.');
  if (a.follow !== undefined && a.follow !== true) problems.push('app.json: "follow" is true, or it isn\'t there.');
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
  const of = String(o.of), find = o.what === "search", list = o.what === "channel" || find;
  if (find ? !of.trim() : list ? !/^(UC[\w-]{22}|@[\w.·-]{2,60})$/u.test(of) : o.what !== "video" || !/^[\w-]{11}$/.test(of)) throw new Error(`"${of}" is no channel ("@name") or video`);
  const args = find ? ["--flat-playlist", "--extractor-args", "youtubetab:approximate_date", "--", "ytsearch24:" + of.trim().slice(0, 200)] : list
    ? ["--flat-playlist", "--extractor-args", "youtubetab:approximate_date", "--playlist-end", String(Math.min(300, Math.max(1, Number(o.count) || 30))), "--",
      `https://www.youtube.com/${of.startsWith("@") ? of : "channel/" + of}/videos`]
    : ["--no-playlist", "--ignore-no-formats-error", "--", "https://www.youtube.com/watch?v=" + of];
  if (!await canAskYouTube()) throw new Error("yt-dlp isn't here; an app that uses YouTube needs it (https://github.com/yt-dlp/yt-dlp)");
  const r = await new Deno.Command(ytdlp(), { args: ["--skip-download", "--no-warnings", "--dump-json", ...args], stdin: "null", stdout: "piped", stderr: "piped" }).output();
  const lines = new TextDecoder().decode(r.stdout).split("\n").filter((l) => l).map((l) => JSON.parse(l));
  if (find && !lines.length && r.success) return [];
  if (!lines.length) throw new Error("YouTube: " + (new TextDecoder().decode(r.stderr).trim().split("\n").pop() || "no answer").slice(0, 300));
  if (list) return lines.filter((v) => /^[\w-]{11}$/.test(v.id) && v.title && !String(v.url).includes("/shorts/"))
    .map((v) => ({ id: v.id, title: v.title, art: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, seconds: v.duration ?? undefined, about: v.timestamp ?? undefined,
      live: v.live_status === "is_live" || undefined, by: byOf(v) }));
  const v = lines[0];
  return { title: v.title, seconds: v.duration, at: v.timestamp, chapters: (v.chapters ?? []).map((c: { title: string; start_time: number; end_time: number }) => ({ title: c.title, from: c.start_time, to: c.end_time })) };
}

const byOf = (v: Record<string, unknown>) => {
  const id = v.channel_id ?? v.playlist_channel_id, name = v.channel ?? v.uploader ?? v.playlist_channel ?? v.playlist_uploader;
  return id && name ? { id: String(id), name: String(name) } : undefined;
};

/** What an app asks of PeerTube, as reely does it on the box (src/videos/PeerTubeSource.cpp). */
async function askPeerTube(o: { what?: string; of?: string; count?: number }): Promise<unknown> {
  const of = String(o.of), count = Math.min(100, Math.max(1, Number(o.count) || 30));
  const get = async (site: string, path: string) => {
    if (!siteOk(site)) throw new Error(`"${site}" is no website's name`);
    const at = Deno.env.get("REEL_PEERTUBE"), r = await fetch((at ? `${at}/` : "https://") + site + path, { signal: AbortSignal.timeout(15000), redirect: at ? "follow" : "error" });
    if (!r.ok) throw new Error(`${site} answers ${r.status}`);
    return await r.json();
  };
  type V = Record<string, unknown> & { channel?: { name?: string; host?: string; displayName?: string } };
  const cards = (all: { data?: V[] }, from: string) => (all.data ?? []).flatMap((v) => {
    const site = URL.canParse(String(v.url)) ? new URL(String(v.url)).hostname : v.channel?.host ?? from, picture = v.previewUrl ?? v.thumbnailUrl, path = v.previewPath ?? v.thumbnailPath;
    if (!siteOk(site) || !/^[0-9a-f-]{36}$/.test(String(v.uuid)) || !v.name || v.nsfw) return [];
    const c = v.channel, by = c?.name && siteOk(c.host) ? { id: `${c.name}@${c.host}`, name: c.displayName || c.name } : undefined;
    return [{ kind: "video", id: `${v.uuid}@${site}`, title: v.name, art: picture ?? (path ? `https://${from || site}${path}` : undefined), seconds: v.isLive ? 0 : v.duration,
      at: Date.parse(String(v.publishedAt)) / 1000 || undefined, live: v.isLive || undefined, by, sub: by?.name, web: `https://${site}/videos/watch/${v.uuid}` }];
  });
  if (o.what === "peertube-search") return cards(await get("sepiasearch.org", `/api/v1/search/videos?search=${encodeURIComponent(of.trim())}&start=0&count=24&sort=-match&nsfw=false`), "");
  if (o.what === "peertube-newest") return cards(await get(of, `/api/v1/videos?isLocal=true&start=0&count=${count}&sort=-publishedAt&nsfw=false`), of);
  const [name, site] = of.split("@");
  return cards(await get(site ?? "", `/api/v1/video-channels/${encodeURIComponent(name)}/videos?start=0&count=${count}&sort=-publishedAt&nsfw=false`), site);
}
/** Radio and podcasts, as reely does them on the box (src/videos/Listening.cpp). */
const testing = () => !!(Deno.env.get("REEL_RADIO") || Deno.env.get("REEL_APPLE"));
const outsideOk = (url: unknown) => {
  if (typeof url !== "string" || !URL.canParse(url)) return false;
  const u = new URL(url);
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return false;
  return (testing() && u.hostname === "127.0.0.1") || (siteOk(u.hostname.toLowerCase()) && !/^[\d.]+$|:/.test(u.hostname));
};
const picture = (url: unknown) => {
  if (typeof url !== "string" || url.length > 2000 || !outsideOk(url) || (!url.startsWith("https://") && !testing())) return undefined;
  given.add(url);
  return url;
};
const clean = (s: unknown, most: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, most);
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
async function json(url: string) {
  const r = await fetch(url, { headers: { "User-Agent": "reely" }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`${new URL(url).hostname} answers ${r.status}`);
  return await r.json();
}
const radioAt = (path: string) => (Deno.env.get("REEL_RADIO") || "https://de1.api.radio-browser.info") + path;
const appleAt = (path: string) => (Deno.env.get("REEL_APPLE") || "https://itunes.apple.com") + path;
type Station = Record<string, string>;
function stationCard(s: Station) {
  const name = clean(s.name, 120);
  if (!UUID.test(s.stationuuid) || !name || !outsideOk(s.url_resolved)) return undefined;
  const tags = String(s.tags ?? "").split(",").map((t) => t.trim()).filter((t) => t);
  const sub = [clean(s.country, 40), tags.slice(0, 3).join(", ")].filter((t) => t).join(" · ").slice(0, 120);
  return { kind: "sound", id: s.stationuuid, title: name, sub, live: true, art: picture(s.favicon) };
}
async function stations(q: Record<string, string>, count: number) {
  const all = await json(radioAt("/json/stations/search?" + new URLSearchParams({ ...q, limit: String(count * 2), hidebroken: "true", order: "clickcount", reverse: "true" }))) as Station[];
  const names = new Set<string>(), cards = [];
  for (const s of all) {
    const c = stationCard(s);
    if (!c || names.has(c.title.toLowerCase())) continue;
    names.add(c.title.toLowerCase());
    cards.push(c);
  }
  return cards.slice(0, count);
}
type Episode = { kind: string; id: string; title: string; at?: number; seconds?: number; art?: string; url: string };
const feeds = new Map<string, { podcast: Record<string, unknown>; episodes: Map<string, Episode> }>();
const seconds = (s: string) => s.trim().split(":").reduce((n, p) => (Number.isFinite(n) && /^\d+$/.test(p) ? n * 60 + Number(p) : NaN), 0);
const tag = (xml: string, name: string) => {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i").exec(xml);
  return m ? m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1").trim() : "";
};
const attr = (xml: string, name: string, key: string) => new RegExp(`<${name}\\b[^>]*\\b${key}="([^"]*)"`, "i").exec(xml)?.[1]?.replace(/&amp;/g, "&") ?? "";
async function podcast(id: string) {
  if (!/^\d{1,15}$/.test(id)) throw new Error("That isn't a podcast.");
  const kept = feeds.get(id);
  if (kept) return kept;
  const p = (await json(appleAt(`/lookup?entity=podcast&id=${id}`))).results?.[0];
  if (!p || !outsideOk(p.feedUrl)) throw new Error("This podcast isn't there any more.");
  const r = await fetch(p.feedUrl, { headers: { "User-Agent": "reely" }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`${new URL(p.feedUrl).hostname} answers ${r.status}`);
  const xml = (await r.text()).slice(0, 8 * 1024 * 1024), episodes = new Map<string, Episode>();
  const head = xml.split(/<item[\s>]/i)[0];
  for (const m of xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/gi)) {
    const it = m[1], url = attr(it, "enclosure", "url"), guid = clean(tag(it, "guid") || url, 300), title = clean(tag(it, "title"), 200);
    if (episodes.size >= 300 || !guid || !title || !outsideOk(url) || episodes.has(guid)) continue;
    const at = Date.parse(tag(it, "pubDate")) / 1000, s = seconds(tag(it, "itunes:duration"));
    episodes.set(guid, { kind: "sound", id: `${id}/${guid}`, title, at: at > 0 ? at : undefined, seconds: s > 0 ? s : undefined, art: picture(attr(it, "itunes:image", "href")), url });
  }
  if (!episodes.size) throw new Error("This podcast has nothing to listen to.");
  const about = (tag(head, "description") || tag(head, "itunes:summary")).replace(/<br\s*\/?>|<\/p>/g, "\n").replace(/<[^>]*>/g, "").trim().slice(0, 1200);
  const art = picture(p.artworkUrl600 || attr(head, "itunes:image", "href"));
  const all = { podcast: { id, title: clean(p.collectionName, 200), sub: clean(p.artistName, 120), text: about, art,
    episodes: [...episodes.values()].map(({ url: _, ...card }) => ({ ...card, art: card.art ?? art })) }, episodes };
  feeds.set(id, all);
  return all;
}
async function askListening(o: { what?: string; of?: string; count?: number }): Promise<unknown> {
  const of = String(o.of ?? ""), count = Math.min(100, Math.max(1, Number(o.count) || 30));
  if (o.what === "radio-search" && of.trim()) return await stations({ name: of.replace(/\s+/g, " ").trim().slice(0, 100) }, count);
  if (o.what === "radio-tag" && of.trim()) return await stations({ tag: of.trim().toLowerCase().slice(0, 60), tagExact: "true" }, count);
  if (o.what === "radio-top") return await stations(/^[A-Z]{2}$/.test(of) ? { countrycode: of } : {}, count);
  if (o.what === "podcast-search" && of.trim()) {
    const all = await json(appleAt("/search?" + new URLSearchParams({ media: "podcast", entity: "podcast", term: of.trim().slice(0, 100), limit: String(Math.min(count, 50)) })));
    return (all.results ?? []).flatMap((p: Record<string, unknown>) => {
      const id = String(p.collectionId ?? ""), title = clean(p.collectionName, 200);
      return /^\d{1,15}$/.test(id) && title && outsideOk(p.feedUrl) ? [{ kind: "album", id, title, sub: clean(p.artistName, 120), art: picture(p.artworkUrl600) }] : [];
    });
  }
  if (o.what === "podcast") return (await podcast(of)).podcast;
  throw new Error(`"${of.slice(0, 80)}" is nothing to look for`);
}
/** Where a station or an episode is, as reely finds it before it plays. */
export async function soundAt(f: { radio?: string; podcast?: string }): Promise<string> {
  if (f.radio !== undefined) {
    const s = (await json(radioAt(`/json/stations/byuuid/${f.radio}`)))[0];
    if (!s || !stationCard(s)) throw new Error("this station isn't there any more");
    return s.url_resolved;
  }
  const [id, ...rest] = String(f.podcast).split("/"), e = (await podcast(id)).episodes.get(rest.join("/"));
  if (!e) throw new Error("this episode isn't there any more");
  return e.url;
}

/** Is this video still there? */
export async function peertubeProblem(id: string): Promise<string> {
  const [uuid, site] = id.split("@"), at = Deno.env.get("REEL_PEERTUBE");
  const r = await fetch(`${at ? at + "/" : "https://"}${site}/api/v1/videos/${uuid}`, { signal: AbortSignal.timeout(15000) }).catch((e) => ({ ok: false, status: (e as Error).message, body: null }));
  await r.body?.cancel();
  return r.ok ? "" : `the PeerTube video ${id}: ${r.status}`;
}

export class Running {
  /** What the app gets from settings(): its defaults, or what a test puts here. */
  settings: Record<string, unknown> = {};
  #memory = new Map<string, unknown>();       // a box keeps it; here it lasts as long as the run
  #sites: string[] = [];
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
          this.#wish(o).then((answer) => ({ answer }), (e) => ({ error: (e as Error).message }))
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
        "--v8-flags=--max-old-space-size=128", ...(net.length ? ["--allow-net=" + net.join(",")] : []), "boot.ts"],
      cwd: dir, clearEnv: true, env: { HOME: dir, DENO_DIR: dir + "/deno", DENO_NO_UPDATE_CHECK: "1", NO_COLOR: "1" },
      stdin: "piped", stdout: "piped", stderr: "piped",
    }).spawn();
    const running = new Running(child, dir);
    running.#sites = sites;
    // What people chose: here, what the app chose for them at first.
    const about = JSON.parse(await Deno.readTextFile(folder + "/app.json").catch(() => "{}"));
    for (const s of Array.isArray(about.settings) ? about.settings : []) running.settings[s.id] = s.default;
    return running;
  }

  async #wish(o: { what?: string; of?: string; count?: number; value?: unknown }): Promise<unknown> {
    const has = (site: string) => { if (!this.#sites.includes(site)) throw new Error(`"${site}" isn't in "sites"`); };
    if (o.what === "settings") return { ...this.settings };
    if (o.what === "recall") return this.#memory.get(String(o.of)) ?? null;
    if (o.what === "remember") {
      const all = new Map(this.#memory);
      if (o.value === null) all.delete(String(o.of)); else all.set(String(o.of), o.value);
      if (JSON.stringify([...all]).length > 65536) throw new Error("An app can remember 64 kB, and this is more.");
      this.#memory = all;
      return null;
    }
    if (o.what?.startsWith("peertube-")) { has("sepiasearch.org"); return await askPeerTube(o); }
    if (o.what?.startsWith("radio-")) { has("radio-browser.info"); return await askListening(o); }
    if (o.what?.startsWith("podcast")) { has("itunes.apple.com"); return await askListening(o); }
    has("youtube.com");
    return await askYouTube(o);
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
    try { await this.#writer.write(new TextEncoder().encode(JSON.stringify({ id, ask: what, of, count: what === "channel" ? 40 : undefined }) + "\n")); } catch { /* ended says so */ }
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
export const isObject = (v: unknown): v is Any => typeof v === "object" && v !== null && !Array.isArray(v);

/** What play answers: { url } or { youtube }, and maybe a part of it. */
export function filmProblem(f: unknown, sites: string[]): string {
  if (!isObject(f)) return "it has to give { url }, { youtube } or { peertube }";
  const p: string[] = [];
  unknown(f, ["url", "youtube", "peertube", "radio", "podcast", "from", "to"], "the answer", p);
  if (p.length) return p[0].replace(/\.$/, "");
  for (const k of ["from", "to"]) if (f[k] !== undefined && !(typeof f[k] === "number" && (f[k] as number) >= 0)) return `"${k}" is a number of seconds`;
  if (f.radio !== undefined) {
    if (typeof f.radio !== "string" || !UUID.test(f.radio)) return `${JSON.stringify(f.radio)} is no station's id: use the id of a card from radio`;
    return sites.includes("radio-browser.info") ? "" : 'add "radio-browser.info" to "sites" in app.json';
  }
  if (f.podcast !== undefined) {
    if (typeof f.podcast !== "string" || !/^\d{1,15}\/./.test(f.podcast)) return `${JSON.stringify(f.podcast)} is no episode's id: use the id of a card from podcasts`;
    return sites.includes("itunes.apple.com") ? "" : 'add "itunes.apple.com" to "sites" in app.json';
  }
  if (f.peertube !== undefined) {
    const site = String(f.peertube).split("@")[1];
    if (!/^[0-9a-f-]{36}@/.test(String(f.peertube)) || !siteOk(site)) return `${JSON.stringify(f.peertube)} is no PeerTube video's id`;
    return sites.includes("sepiasearch.org") ? "" : 'add "sepiasearch.org" to "sites" in app.json';
  }
  if (f.youtube === undefined) return addressProblem(f.url, sites);
  if (typeof f.youtube !== "string" || !/^[\w-]{11}$/.test(f.youtube)) return `${JSON.stringify(f.youtube)} is no YouTube video's id`;
  return sites.includes("youtube.com") ? "" : 'add "youtube.com" to "sites" in app.json';
}

export function lookAtCard(c: unknown, where: string, sites: string[]): string[] {
  const p: string[] = [];
  if (!isObject(c)) return [`${where} isn't a card: make it with video({ … }) or poster({ … }).`];
  unknown(c, CARD, where, p);
  if (!["video", "poster", "article", "sound", "album", "screen"].includes(String(c.kind))) p.push(`${where}: make it with video({ … }), poster({ … }), article({ … }), sound({ … }), album({ … }) or screen({ … }).`);
  if (typeof c.id !== "string" || !c.id || c.id.length > 500) p.push(`${where}: "id" is a text of 1 to 500 characters.`);
  if (typeof c.title !== "string" || !c.title.trim()) p.push(`${where}: "title" is missing.`);
  if (c.sub !== undefined && typeof c.sub !== "string") p.push(`${where}: "sub" has to be a text.`);
  if (c.seconds !== undefined && !(typeof c.seconds === "number" && c.seconds >= 0)) p.push(`${where}: "seconds" is a number, 0 or more.`);
  if (c.at !== undefined && !(typeof c.at === "number" && c.at >= 0)) p.push(`${where}: "at" is a number of seconds since 1970.`);
  if (c.live !== undefined && typeof c.live !== "boolean") p.push(`${where}: "live" is true or false.`);
  if (c.by !== undefined && !(isObject(c.by) && typeof c.by.id === "string" && c.by.id && typeof c.by.name === "string" && c.by.name)) p.push(`${where}: "by" is a channel: { id, name }.`);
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
  if (g.read !== undefined) p.push(...lookAtReading(g.read, where, sites));
  return p;
}
/** What's wrong with what watch() answers, as reely reads it (OutsideApp::notes). */
export function lookAtNotes(n: unknown, where: string, sites: string[]): string[] {
  if (!Array.isArray(n)) return [`${where} has to give a list of messages: [{ id, text }], or [ ] when there's nothing new.`];
  const p: string[] = [];
  if (n.length > 5) p.push(`${where} gives ${n.length} messages; reely takes 5, and shows 3 an hour.`);
  n.forEach((x, i) => {
    const at = `${where}, message ${i + 1}`;
    if (!isObject(x)) { p.push(`${at} isn't { id, text }.`); return; }
    unknown(x, ["id", "text", "sub", "art"], at, p);
    if (typeof x.id !== "string" || !x.id || x.id.length > 200) p.push(`${at}: "id" is a text of 1 to 200 characters, the same each time for the same news.`);
    if (typeof x.text !== "string" || !x.text.trim()) p.push(`${at}: "text" is missing.`);
    else if (x.text.length > 140) p.push(`${at}: "text" is ${x.text.length} characters; 140 fit.`);
    if (x.art !== undefined) { const w = addressProblem(x.art, sites); if (w) p.push(`${at}: "art": ${w}.`); }
  });
  return p;
}
const SHAPES: Record<string, string[]> = {
  box: ["x", "y", "w", "h", "color", "radius", "border", "borderColor", "opacity"],
  circle: ["x", "y", "r", "color", "border", "borderColor", "opacity"],
  line: ["x", "y", "x2", "y2", "width", "color", "opacity"],
  text: ["x", "y", "text", "size", "w", "align", "bold", "color", "opacity"],
  picture: ["x", "y", "w", "h", "url", "radius", "opacity"],
};
const COLOUR = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
/** What's wrong with a scene, as reely reads it (OutsideApp::scene). */
export function lookAtScene(g: unknown, where: string, sites: string[]): string[] {
  if (!isObject(g)) return [`${where} has to give a scene: { shapes: [ … ] }.`];
  const p: string[] = [];
  unknown(g, ["background", "shapes", "after", "say", "done"], where, p);
  if (g.background !== undefined && !COLOUR.test(String(g.background))) p.push(`${where}: "background" is a colour: "#101218".`);
  if (g.after !== undefined && !(typeof g.after === "number" && g.after >= 100)) p.push(`${where}: "after" is 100 milliseconds or more.`);
  if (!Array.isArray(g.shapes)) return [...p, `${where}: "shapes" is a list: [box({ … }), words({ … })].`];
  if (g.shapes.length > 600) p.push(`${where}: ${g.shapes.length} shapes; reely draws 600.`);
  g.shapes.slice(0, 600).forEach((s, i) => {
    const at = `${where}, shape ${i + 1}`;
    if (!isObject(s) || !SHAPES[String(s.kind)]) { p.push(`${at}: make it with box, circle, line, words or picture.`); return; }
    unknown(s, ["kind", ...SHAPES[String(s.kind)]], at, p);
    for (const k of ["x", "y", "w", "h", "r", "x2", "y2", "size", "radius", "border", "width", "opacity"]) {
      if (s[k] !== undefined && !(typeof s[k] === "number" && Number.isFinite(s[k]))) p.push(`${at}: "${k}" is a number.`);
    }
    for (const k of ["color", "borderColor"]) if (s[k] !== undefined && !COLOUR.test(String(s[k]))) p.push(`${at}: "${k}" is a colour: "#rgb", "#rrggbb" or "#rrggbbaa".`);
    if (s.kind === "text" && (typeof s.text !== "string" || !s.text.trim())) p.push(`${at}: "text" is missing.`);
    if (s.kind === "picture") { const w = addressProblem(s.url, sites); if (w) p.push(`${at}: "url": ${w}.`); }
  });
  return p.slice(0, 20);
}
const BLOCKS: Record<string, string[]> = { heading: ["heading"], text: ["text"], picture: ["picture", "caption"], quote: ["quote", "by"], list: ["list"], link: ["link", "id"], chart: ["chart"], map: ["map"] };
const num = (x: unknown) => typeof x === "number" && Number.isFinite(x);
/** A chart block ("reely": 11). */
export function chartProblems(c: unknown, at: string): string[] {
  const p: string[] = [];
  if (!isObject(c)) return [`${at}: "chart" is { kind, labels, series }.`];
  unknown(c, ["kind", "title", "unit", "labels", "series", "caption"], at, p);
  if (c.kind !== "line" && c.kind !== "bar") p.push(`${at}: a chart's "kind" is "line" or "bar".`);
  const labels = c.labels;
  if (!Array.isArray(labels) || labels.length < 2 || labels.length > 60 || !labels.every((l) => typeof l === "string")) p.push(`${at}: "labels" is a list of 2 to 60 texts, one for each value.`);
  if (!Array.isArray(c.series) || !c.series.length || c.series.length > 4) p.push(`${at}: "series" is a list of 1 to 4: [{ name: "Rain", values: [3, 0, 7] }].`);
  else c.series.forEach((s, i) => {
    if (!isObject(s) || !Array.isArray(s.values) || !s.values.every((v) => v === null || num(v))) p.push(`${at}, series ${i + 1}: "values" is a list of numbers, or null for a gap.`);
    else if (Array.isArray(labels) && s.values.length !== labels.length) p.push(`${at}, series ${i + 1}: ${s.values.length} values for ${labels.length} labels.`);
  });
  for (const k of ["title", "unit", "caption"]) if (c[k] !== undefined && typeof c[k] !== "string") p.push(`${at}: "${k}" has to be a text.`);
  return p;
}
/** A map block ("reely": 11). */
export function mapProblems(m: unknown, at: string): string[] {
  const p: string[] = [];
  if (!isObject(m)) return [`${at}: "map" is { lat, lon, zoom, pins }.`];
  unknown(m, ["lat", "lon", "zoom", "pins", "caption"], at, p);
  const place = (o: Record<string, unknown>) => num(o.lat) && num(o.lon) && Math.abs(o.lat as number) <= 85 && Math.abs(o.lon as number) <= 180;
  const pins = m.pins;
  if (pins !== undefined && (!Array.isArray(pins) || pins.length > 50)) p.push(`${at}: "pins" is a list of up to 50: [{ lat, lon, label }].`);
  else (pins ?? []).forEach((x: unknown, i: number) => { if (!isObject(x) || !place(x)) p.push(`${at}, pin ${i + 1}: needs "lat" (-85 to 85) and "lon" (-180 to 180).`); });
  if ((m.lat !== undefined || m.lon !== undefined) && !place(m)) p.push(`${at}: "lat" is -85 to 85 and "lon" -180 to 180.`);
  if (m.lat === undefined && !(Array.isArray(pins) && pins.length)) p.push(`${at}: give a place (lat and lon) or at least one pin.`);
  if (m.zoom !== undefined && !(Number.isInteger(m.zoom) && (m.zoom as number) >= 2 && (m.zoom as number) <= 17)) p.push(`${at}: "zoom" is 2 (the world) to 17 (a street).`);
  return p;
}
/** What voice() answers ("reely": 12). */
export function lookAtAnswer(a: unknown, where: string, sites: string[]): string[] {
  if (!isObject(a)) return [`${where}: voice answers { say, open, play, search }.`];
  const p: string[] = [];
  unknown(a, ["say", "open", "play", "search"], where, p);
  if (a.say !== undefined && (typeof a.say !== "string" || !a.say.trim())) p.push(`${where}: "say" is a short sentence.`);
  else if (typeof a.say === "string" && a.say.length > 120) p.push(`${where}: "say" has ${a.say.length} characters; keep it under 120, so it fits in two lines.`);
  if (a.search !== undefined && (typeof a.search !== "string" || !a.search.trim())) p.push(`${where}: "search" is the words to search for.`);
  const actions = ["open", "play", "search"].filter((k) => a[k] !== undefined);
  if (actions.length > 1) p.push(`${where}: give one of open, play and search, not ${actions.join(" and ")}.`);
  if (!actions.length && a.say === undefined) p.push(`${where}: an empty answer; say at least what people can ask.`);
  for (const k of ["open", "play"]) if (a[k] !== undefined) p.push(...lookAtCard(a[k], `${where}, ${k}`, sites));
  return p;
}
export function lookAtReading(read: unknown, where: string, sites: string[]): string[] {
  if (!Array.isArray(read)) return [`${where}: "read" is a list of blocks: [{ text: "…" }, { heading: "…" }, …].`];
  const p: string[] = [];
  if (read.length > 300) p.push(`${where}: "read" has ${read.length} blocks; reely shows 300.`);
  let all = 0;
  read.forEach((b, i) => {
    const at = `${where}, block ${i + 1}`;
    const kind = isObject(b) ? Object.keys(BLOCKS).find((k) => k in b) : undefined;
    if (!isObject(b) || !kind) { p.push(`${at} is none of { heading }, { text }, { picture, caption }, { quote, by }, { list }, { link, id }, { chart }, { map }.`); return; }
    unknown(b, BLOCKS[kind], at, p);
    const v = b[kind];
    if (kind === "chart") { p.push(...chartProblems(v, at)); return; }
    if (kind === "map") { p.push(...mapProblems(v, at)); return; }
    if (kind === "list") {
      if (!Array.isArray(v) || !v.length || !v.every((x) => typeof x === "string" && x.trim())) p.push(`${at}: "list" is a list of texts.`);
    } else if (typeof v !== "string" || !v.trim()) p.push(`${at}: "${kind}" has to be a text.`);
    else if (kind === "text" && v.length > 5000) p.push(`${at}: a paragraph of ${v.length} characters; 5000 is the most, so split it.`);
    else if (kind === "heading" && v.length > 200) p.push(`${at}: a heading of 200 characters is the most.`);
    if (kind === "picture") { const w = addressProblem(v, sites); if (w) p.push(`${at}: "picture": ${w}.`); }
    if (kind === "link" && (typeof b.id !== "string" || !b.id || b.id.length > 500)) p.push(`${at}: a link needs the "id" that open() gets: a text of 1 to 500 characters.`);
    for (const k of ["caption", "by"]) if (b[k] !== undefined && typeof b[k] !== "string") p.push(`${at}: "${k}" has to be a text.`);
    all += typeof v === "string" ? v.length : 0;
  });
  if (all > 120_000) p.push(`${where}: the page has ${all} characters of text; 120000 is the most.`);
  return p;
}
