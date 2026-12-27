// The checks, tried with apps that are wrong in every way we could think of.
import { build, type Index } from "../tools/build.ts";
import { docs } from "../tools/docs.ts";
import { chartProblems, mapProblems, addressProblem, filmProblem, lint, lookAtCard, lookAtNotes, lookAtScene, settingsProblems, soundAt, lookAtPage, lookAtReading, meant, root, Running, siteOk, types } from "../tools/lib.ts";
import { check } from "../tools/reely.ts";
import { review } from "../tools/review.ts";

const equal = (a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)}\n is not ${JSON.stringify(b)}`); };
const has = (list: string[], part: string) => { if (!list.some((l) => l.includes(part))) throw new Error(`no "${part}" in\n${list.join("\n")}`); };

const GOOD = { id: "harbour", name: "Harbour TV", version: "1.0.0", reely: 1, about: "Quiet films", by: "me", licence: "MIT", sites: ["a.example"] };
const CODE = `import { app, video } from "reely";
app({
  home: () => [{ title: "New", items: [video({ id: "1", title: "Harbour at dawn", art: "https://a.example/1.png" })] }],
  search: (text) => text.startsWith("H") ? [video({ id: "1", title: "Harbour at dawn" })] : [],
  play: (id) => ({ url: "https://a.example/" + id + ".mp4" }),
});`;

/** A store with one app in it. */
async function store(about: Record<string, unknown> = {}, code = CODE): Promise<string> {
  const dir = await Deno.makeTempDir();
  await Deno.mkdir(dir + "/apps/harbour", { recursive: true });
  await Deno.writeTextFile(dir + "/pulled.json", "[]");
  await Deno.writeTextFile(dir + "/apps/harbour/app.json", JSON.stringify({ ...GOOD, ...about }));
  await Deno.writeTextFile(dir + "/apps/harbour/main.ts", code);
  await Deno.copyFile(root + "/template/icon.png", dir + "/apps/harbour/icon.png");
  return dir;
}
/** a.example, on this computer. */
function website() {
  const s = Deno.serve({ port: 0, hostname: "127.0.0.1", onListen() {} }, (r) => {
    const p = new URL(r.url).pathname;
    if (p === "/page.mp4") return new Response("<html>", { headers: { "content-type": "text/html" } });
    if (p === "/1.mp4") return new Response("film", { headers: { "content-type": "video/mp4" } });
    if (p === "/1.png") return new Response("picture", { headers: { "content-type": "image/png" } });
    return new Response("no", { status: 404 });
  });
  Deno.env.set("REEL_APPS_SITE", `https://a.example=http://127.0.0.1:${s.addr.port}`);
  return { async [Symbol.asyncDispose]() { Deno.env.delete("REEL_APPS_SITE"); await s.shutdown(); } };
}

Deno.test("words that are nearly right", () => {
  equal(meant("titel", ["title", "items"]), "title");
  equal(meant("licens", ["licence", "sites"]), "licence");
  equal(meant("colour", ["title", "items"]), undefined);
});

Deno.test("addresses and sites", () => {
  for (const s of ["archive.org", "a.b-c.example"]) equal(siteOk(s), true);
  for (const s of ["localhost", "nas.local", "192.0.2.1", "*.org", "a.org:80", "https://a.org", "A.org", "a.org,b.org", "", 7, null]) equal(siteOk(s), false);
  for (const u of ["https://a.example/x", "https://cdn.a.example/x"]) equal(addressProblem(u, ["a.example"]), "");
  for (const u of ["http://a.example/", "https://evila.example/", "https://a.example.evil.org/", "https://a.example:8443/", "https://x:y@a.example/", "file:///etc/passwd", "x", 7])
    if (!addressProblem(u, ["a.example"])) throw new Error(String(u));
});

Deno.test("what app.json may say", async () => {
  equal((await lint(await store() + "/apps/harbour")).problems, []);
  for (const [about, says] of [
    [{ id: "other" }, "the folder is called"], [{ name: "" }, '"name" is missing'], [{ name: "A name that is far too long" }, "16 fit"],
    [{ version: "1.0" }, "three numbers"], [{ reely: 13 }, "is a number from 1 to 12"], [{ follow: true }, '"reely": 5'], [{ follow: false, reely: 5 }, '"follow" is true'], [{ licence: "Mine" }, "isn't a licence"], [{ licence: undefined }, '"licence" is missing'],
    [{ sites: [] }, "one to ten"], [{ sites: ["https://a.org"] }, "no website's name"], [{ sites: ["router.lan"] }, "no website's name"],
    [{ licence: undefined, license: "MIT" }, 'Did you mean "licence"'], [{ key: "x" }, `doesn't know "key"`],
  ] as [Record<string, unknown>, string][]) has((await lint(await store(about) + "/apps/harbour")).problems, says);
});

Deno.test("what may be in the folder", async () => {
  const d = await store() + "/apps/harbour";
  await Deno.writeTextFile(d + "/more.ts", "x");
  await Deno.symlink("/etc/passwd", d + "/README.md");
  await Deno.remove(d + "/icon.png");
  const p = (await lint(d)).problems;
  has(p, "more.ts: an app is"); has(p, "README.md: only plain files"); has(p, "icon.png is missing");
  const e = await store() + "/apps/harbour";
  await Deno.writeTextFile(e + "/icon.png", "not a picture at all, but long enough to look at");
  has((await lint(e)).problems, "isn't a PNG");
});

Deno.test("the code: other imports are refused, odd things are pointed out", async () => {
  for (const c of ['import x from "npm:chalk";', 'import { readFileSync } from "node:fs";', 'await import("https://a.example/x.ts");', 'export * from "file:///etc/passwd";'])
    has((await lint(await store({}, c + "\n" + CODE) + "/apps/harbour")).problems, 'imports only "reely"');
  const notes = (await lint(await store({}, CODE + '\nconst a = atob("eA=="); eval(a); // ' + "x".repeat(500)) + "/apps/harbour")).notes;
  has(notes, "makes code"); has(notes, "unpacks"); has(notes, "characters long");
});

Deno.test("mistakes in plain words", async () => {
  const p = (await check(await store({}, CODE.replace('title: "Harbour at dawn", art', 'titel: "Harbour at dawn", art')) + "/apps/harbour")).problems;
  has(p, "main.ts line 3"); has(p, "'titel' does not exist"); has(p, "'title'");
});

Deno.test("a good app", async () => {
  await using _ = website();
  const r = await check(await store() + "/apps/harbour");
  equal(r.problems, []);
  has(r.seen, 'play "Harbour at dawn": https://a.example/1.mp4'); has(r.seen, 'search "Harbour": 1 found');
});

Deno.test("apps that run, but not well", async () => {
  await using _ = website();
  const said = async (from: string, to: string) => (await check(await store({}, CODE.replace(from, to)) + "/apps/harbour")).problems;
  has(await said('"https://a.example/" + id + ".mp4"', '"https://elsewhere.example/x.mp4"'), "add it to \"sites\"");
  has(await said('id + ".mp4"', '"page.mp4"'), "is a web page, not a film");
  has(await said('id + ".mp4"', '"gone.mp4"'), "answers 404");
  has(await said("a.example/1.png", "a.example/none.png"), "picture: ");
  has(await said('app({', 'await fetch("https://elsewhere.example/");\napp({'), "home: no answer");
  has(await said('home: () => [{ title: "New"', 'home: () => [{ title: String(JSON.parse("{")) '.trim()), "home: no answer");
  has(await said('text.startsWith("H") ? [', 'text.includes("&") ? JSON.parse(text) : text ? ['), "no answer");
  has((await check(await store({}, 'import { app } from "reely";\napp({ home: () => [], play: () => ({ url: "https://a.example/1.mp4" }) });') + "/apps/harbour")).problems, "nothing on its first page");
  has((await check(await store({}, 'import { app, video } from "reely";\napp({ home: () => [{ title: "New", items: [video({ id: "1", title: "A" })] }] });') + "/apps/harbour")).problems, "There's no play");
});

Deno.test("apps that show YouTube", async () => {
  Deno.env.set("REEL_YTDLP", root + "/tests/fake_ytdlp.py");
  const code = (play: string) => `import { app, video, youtube } from "reely";
app({
  home: async () => [{ title: "New", items: (await youtube.channel("@NBA", 5)).map((v) => video({ id: v.id, title: v.title, art: v.art })) }],
  play: async (id) => (${play}),
});`, about = { reely: 2, sites: ["youtube.com"] };
  const lintOf = async (a: Record<string, unknown>) => (await lint(await store(a, code("{ youtube: id }")) + "/apps/harbour")).problems;
  has(await lintOf({ sites: ["youtube.com"] }), '"reely": 2'); has(await lintOf({ reely: 2 }), 'add "youtube.com"');
  equal(await lintOf(about), []);
  const said = async (play: string) => { const app = await Running.start(await store(about, code(play)) + "/apps/harbour", ["youtube.com"]); try { return (await app.ask("play", "sg4bd04NB1I")).answer; } finally { await app.stop(); } };
  equal(await said("{ youtube: id, from: (await youtube.video(id)).chapters[1].from }"), { youtube: "sg4bd04NB1I", from: 200 });
  equal(filmProblem({ youtube: "sg4bd04NB1I", from: 1, to: 9 }, ["youtube.com"]), "");
  for (const f of [{ youtube: "x" }, { youtube: "sg4bd04NB1I", from: "1" }, { yuotube: "sg4bd04NB1I" }, "x", {}]) if (!filmProblem(f, ["youtube.com"])) throw new Error(JSON.stringify(f));
  // Without yt-dlp the code is checked, and it says that the rest wasn't.
  Deno.env.set("REEL_YTDLP", "/nowhere/yt-dlp");
  const half = await check(await store(about, code("{ youtube: id }")) + "/apps/harbour");
  equal(half.problems, []); has(half.notes, "wasn't tried");
  Deno.env.set("REEL_YTDLP", root + "/tests/fake_ytdlp.py");
  // An app without it on its list gets nothing.
  const not = await Running.start(await store({}, code("{ youtube: id }")) + "/apps/harbour", ["a.example"]);
  try { has([String((await not.ask("home")).error)], "youtube.com"); } finally { await not.stop(); }
});

Deno.test("NBA and NFL: the evenings, the weeks, and no scores", async () => {
  Deno.env.set("REEL_YTDLP", root + "/tests/fake_ytdlp.py");
  const rows = async (id: string, what = "home", of?: string) => { const app = await Running.start(`${root}/apps/${id}`, ["youtube.com"]); try { return (await app.ask(what, of)).answer; } finally { await app.stop(); } };
  type R = { title: string; items: { id: string; title: string; sub: string; art: string }[] }[];
  const nba = await rows("nba") as R, nfl = await rows("nfl") as R;
  // Bit by bit: the whole evenings first.
  const bits = await Running.start(`${root}/apps/nba`, ["youtube.com"]);
  try { await bits.ask("home"); equal(bits.firstMs !== undefined, true); } finally { await bits.stop(); }
  equal(nba.map((r) => r.title), ["Tuesday 22 December", "Monday 21 December", "Sunday 20 December"]);
  equal(nba[0].items.map((c) => c.title), ["All games of the night", "Raptors at Wizards", "Pistons at Thunder", "Mavericks at Warriors", "Best plays of the night"]);
  equal([nba[0].items[1].sub, nba[0].items[1].art], ["Tue 22 Dec · 3 min", "https://i.ytimg.com/vi/raptorsWiz1/hqdefault.jpg"]);
  equal(await rows("nba", "play", nba[0].items[2].id), { youtube: "sg4bd04NB1I", from: 200, to: 381 });
  equal(nba[1].items.map((c) => c.title), ["76ers at Hornets", "Trail Blazers at Hornets", "Best plays of the night"]);       // no recap: the longer ones
  equal(nfl.map((r) => [r.title, r.items.length]), [["Week 15", 5], ["Earlier weeks", 2]]);
  equal([nfl[0].items[0].id, nfl[0].items[4].sub], ["cowboysRams", "Thu 17 Dec · 12 min"]);        // the shorter of two, and the day in America
  equal((await rows("nfl", "search", "rams") as R).length, 1);
});

Deno.test("MLB: day by day in the season, the newest videos in the winter", async () => {
  Deno.env.set("REEL_YTDLP", root + "/tests/fake_ytdlp.py");
  type R = { title: string; items: { id: string; title: string; sub: string }[] }[];
  const home = async () => { const app = await Running.start(`${root}/apps/mlb`, ["youtube.com"]); try { return (await app.ask("home")).answer as R; } finally { await app.stop(); } };
  const winter = await home();
  equal(winter.map((r) => r.title), ["The newest videos", "Highlights and best plays", "Monday 7 September"]);
  equal(winter[0].items.map((c) => [c.title, c.sub])[0], ["What to know about the new rules in 2027", "1 week ago · 7 min"]);
  equal(winter[1].items[2].title.startsWith("2026 Freddie Freeman"), true);
  equal(JSON.stringify(winter).includes("7-3"), false);
  Deno.env.set("REEL_FAKE_SEASON", "1");
  const season = await home();
  Deno.env.delete("REEL_FAKE_SEASON");
  equal(season.map((r) => r.items.map((c) => c.title)), [["Mets vs Marlins", "Dodgers vs Red Sox", "Blue Jays vs Orioles"], ["Rays vs Braves", "Rockies vs Yankees"], ["Dodgers vs Blue Jays · Game 5"]]);
});

Deno.test("YouTube: a search, and channels to follow", async () => {
  Deno.env.set("REEL_YTDLP", root + "/tests/fake_ytdlp.py");
  const r = await check(root + "/apps/youtube");
  equal(r.problems.filter((p) => !p.startsWith("picture: ")), []);       // YouTube's own pictures aren't within reach everywhere
  has(r.seen, "home: 0 rows"); has(r.seen, 'channel "Slow Rail": 5 videos'); has(r.seen, "YouTube railfilm_00");
  const app = await Running.start(root + "/apps/youtube", ["youtube.com"]);
  type C = { id: string; live?: boolean; by: { id: string } }[];
  try {
    const found = (await app.ask("search", "train")).answer as C;
    equal([found.length, found[3].live, found[0].by.id], [4, true, "UCslowrail00000000000000"]);
    for (const c of ["slowrail", "@slowrail", "https://www.youtube.com/@slowrail/videos", "UCslowrail00000000000000"]) equal(((await app.ask("channel", c)).answer as C).length, 5);
    has([String((await app.ask("channel", "not a channel!")).error)], "That isn't a channel");
  } finally { await app.stop(); }
});

Deno.test("PeerTube: reely asks the sites", async () => {
  const p = new Deno.Command("python3", { args: [root + "/tests/fake_peertube.py"], stdout: "piped" }).spawn(), lines = p.stdout.pipeThrough(new TextDecoderStream()).getReader();
  Deno.env.set("REEL_PEERTUBE", "http://127.0.0.1:" + /PORT (\d+)/.exec((await lines.read()).value!)![1]);
  const app = await Running.start(root + "/apps/peertube", ["sepiasearch.org"]);
  type C = { id: string; title: string; art: string; by: { id: string } }[];
  try {
    const home = (await app.ask("home")).answer as { title: string; items: C }[];
    equal([home[0].title, home[0].items[0].title], ["New on Framatube", "What is PeerTube?"]);
    const found = (await app.ask("search", "train")).answer as C;
    equal(found.map((c) => c.title), ["Night train", "Bread in one bowl", "Live from the yard"]);
    equal(addressProblem(found[1].art, ["sepiasearch.org"]), "");
    if (!addressProblem("https://nas.local/static/1.jpg", ["sepiasearch.org"]) || !addressProblem("https://video.other.net/else", ["sepiasearch.org"])) throw new Error("too much");
    equal(((await app.ask("channel", "https://tube.example.org/c/slow_rails/videos")).answer as C).map((c) => c.title), ["Night train", "Day train"]);
    const play = (await app.ask("play", found[0].id)).answer;
    equal([filmProblem(play, ["sepiasearch.org"]), filmProblem(play, ["a.example"]).includes("sepiasearch.org")], ["", true]);
  } finally { await app.stop(); lines.releaseLock(); await p.stdout.cancel().catch(() => {}); p.kill(); await p.status; Deno.env.delete("REEL_PEERTUBE"); }
});

Deno.test("radio and podcasts: reely asks the directories", async () => {
  const p = new Deno.Command("python3", { args: [root + "/tests/fake_listening.py"], stdout: "piped" }).spawn(), lines = p.stdout.pipeThrough(new TextDecoderStream()).getReader();
  const at = "http://127.0.0.1:" + /PORT (\d+)/.exec((await lines.read()).value!)![1];
  Deno.env.set("REEL_RADIO", at);
  Deno.env.set("REEL_APPLE", at);
  type C = { kind: string; id: string; title: string; sub?: string; art?: string; seconds?: number; at?: number }[];
  const radioApp = await Running.start(root + "/apps/radio", ["radio-browser.info"]);
  try {
    const found = (await radioApp.ask("search", "night")).answer as C;
    equal(found.map((c) => [c.kind, c.title, c.sub]), [["sound", "Night Jazz", "Netherlands · jazz, smooth"]]);
    equal(addressProblem(found[0].art, ["radio-browser.info"]), "");
    const top = ((await radioApp.ask("home")).answer as { title: string; items: C }[]);
    equal(top[0].items.map((c) => c.title), ["Night Jazz", "Classic Hour", "News Now"]);             // not the one at home
    equal(top[0].items[2].art, undefined);
    radioApp.settings.country = "BE";                                                            // what somebody chose
    const belgium = ((await radioApp.ask("home")).answer as { title: string; items: C }[]);
    equal([belgium[0].title, belgium[0].items.map((c) => c.title), belgium[1].title], ["Most listened to in Belgium", ["Classic Hour"], "Most listened to everywhere"]);
    const play = (await radioApp.ask("play", found[0].id)).answer as { radio: string };
    equal([filmProblem(play, ["radio-browser.info"]), await soundAt(play)], ["", at + "/sound/station1.mp3"]);
    has([filmProblem({ radio: "x" }, ["radio-browser.info"])], "no station's id");
  } finally { await radioApp.stop(); }
  const pods = await Running.start(root + "/apps/podcasts", ["itunes.apple.com", "rss.marketingtools.apple.com", "mzstatic.com"]);
  try {
    const found = (await pods.ask("search", "trains")).answer as C;
    equal(found.map((c) => [c.kind, c.id, c.title]), [["album", "1001", "Slow Trains"]]);
    const page = (await pods.ask("open", "1001")).answer as { title: string; facts: string[]; text: string; rows: { items: C }[] };
    equal([page.title, page.facts, page.text], ["Slow Trains", ["Rail Notes", "3 episodes"], "Trains that take their time.\nEvery week."]);
    equal(page.rows[0].items.map((c) => [c.title, c.seconds, c.sub]), [["The night train to Vienna", 3723, "18 December 2026"], ["Bread & coffee on board", 2723, "11 December 2026"], ["The first one", 2400, "4 December 2026"]]);
    equal(lookAtPage(page, "open", ["itunes.apple.com"]), []);
    const play = (await pods.ask("play", page.rows[0].items[1].id)).answer as { podcast: string };
    equal([filmProblem(play, ["itunes.apple.com"]), await soundAt(play)], ["", at + "/sound/ep2.mp3"]);
  } finally { await pods.stop(); lines.releaseLock(); await p.stdout.cancel().catch(() => {}); p.kill(); await p.status; Deno.env.delete("REEL_RADIO"); Deno.env.delete("REEL_APPLE"); }
  has((await lint(await store({ reely: 6 }, `import { app, radio } from "reely"; app({ home: async () => [{ title: "A", items: await radio.top() }] });`) + "/apps/harbour")).problems, '"reely": 7');
});

Deno.test("settings", async () => {
  const p = (settings: unknown) => settingsProblems(settings);
  equal(p(undefined), []);
  equal(p([{ id: "country", label: "Stations from", kind: "choice", default: "", choices: [{ value: "", label: "Everywhere" }, { value: "NL", label: "The Netherlands" }] },
    { id: "clock", label: "Show the clock", kind: "switch", default: true }]), []);
  for (const [bad, words] of [[{}, "is a list"], [[{ id: "A", label: "x", kind: "switch", default: true }], '"id"'], [[{ id: "a", label: "", kind: "switch", default: true }], '"label"'],
    [[{ id: "a", label: "A", kind: "switch", default: "yes" }], "true or false"], [[{ id: "a", label: "A", kind: "choice", default: "x", choices: [{ value: "y", label: "Y" }, { value: "z", label: "Z" }] }], '"default"'],
    [[{ id: "a", label: "A", kind: "choice", default: "y", choices: [{ value: "y", label: "Y" }] }], "2 to 40"], [[{ id: "a", label: "A", kind: "slider", default: 1 }], '"choice" or "switch"'],
    [[{ id: "a", label: "A", kind: "switch", default: true }, { id: "a", label: "B", kind: "switch", default: false }], "twice"]] as [unknown, string][]) has(p(bad), words);
  const code = `import { app, settings, video } from "reely";
app({ home: async () => { const s = await settings<{ clock: boolean }>(); return [{ title: s.clock ? "On" : "Off", items: [video({ id: "1", title: "A" })] }]; }, play: () => ({ url: "https://a.example/1.mp4" }) });`;
  const folder = await store({ reely: 8, settings: [{ id: "clock", label: "Show the clock", kind: "switch", default: true }] }, code) + "/apps/harbour";
  const app = await Running.start(folder, ["a.example"]);
  try {
    equal(((await app.ask("home")).answer as { title: string }[])[0].title, "On");
    app.settings.clock = false;
    equal(((await app.ask("home")).answer as { title: string }[])[0].title, "Off");
  } finally { await app.stop(); }
  has((await lint(await store({ reely: 7 }, code) + "/apps/harbour")).problems, '"reely": 8');
  has((await lint(await store({ reely: 8 }, code) + "/apps/harbour")).notes, 'no "settings"');
});

Deno.test("a screen of its own, and no network without sites", async () => {
  const code = `import { app, box, screen, words } from "reely";
let n = 0;
const draw = (after?: number) => ({ shapes: [box({ x: 0, y: 0, w: 100, h: 100, color: "#123" }), words({ x: 10, y: 10, text: String(n) })], after });
app({ home: () => [{ title: "Play", items: [screen({ id: "one", title: "One" })] }],
  screen: () => { n = 0; return draw(); }, key: (k) => { if (k === "ok") n++; return draw(500); }, tick: () => draw(),
  open: async () => { await fetch("https://example.org/"); return { title: "out" }; } });`;
  const folder = await store({ reely: 9, sites: [] }, code) + "/apps/harbour";
  equal((await lint(folder)).problems, []);
  const app = await Running.start(folder, []);
  type S = { shapes: { text?: string }[]; after?: number };
  try {
    equal(((await app.ask("screen", "one")).answer as S).shapes[1].text, "0");
    const after = (await app.ask("key", "ok")).answer as S;
    equal([after.shapes[1].text, after.after], ["1", 500]);
    equal(lookAtScene(after, "key", []), []);
    has([String((await app.ask("open", "x")).error)], "");                                   // it may not reach anything
    has(app.log, "NotCapable");
  } finally { await app.stop(); }
  has((await lint(await store({ reely: 8, sites: [] }, code) + "/apps/harbour")).problems, '"sites"');
  has((await lint(await store({ reely: 8 }, code) + "/apps/harbour")).problems, '"reely": 9');
  const bad = lookAtScene({ shapes: [{ kind: "star" }, { kind: "box", x: "1", y: 0, w: 1, h: 1 }, { kind: "box", x: 0, y: 0, w: 1, h: 1, color: "red" }, { kind: "text", x: 0, y: 0 }], after: 5 }, "screen", []);
  for (const words of ["box, circle", '"x" is a number', '"color" is a colour', '"text" is missing', '"after"']) has(bad, words);
});

Deno.test("short messages over what plays", async () => {
  const code = `import { app, video } from "reely";
app({ home: () => [{ title: "A", items: [video({ id: "1", title: "A" })] }], play: () => ({ url: "https://a.example/1.mp4" }),
  watch: () => [{ id: "go-1", text: "Falcon 9 lifts off in 10 minutes", sub: "Starlink", art: "https://a.example/1.jpg" }] });`;
  const folder = await store({ reely: 10, watch: 15 }, code) + "/apps/harbour";
  equal((await lint(folder)).problems, []);
  const app = await Running.start(folder, ["a.example"]);
  try { equal(lookAtNotes((await app.ask("watch")).answer, "watch", ["a.example"]), []); } finally { await app.stop(); }
  has((await lint(await store({ reely: 9, watch: 15 }, code) + "/apps/harbour")).problems, '"reely": 10');
  has((await lint(await store({ reely: 10, watch: 1 }, code) + "/apps/harbour")).problems, "5 to 1440");
  const bad = lookAtNotes([{ text: "x" }, { id: "a", text: "x".repeat(141) }, { id: "b", text: "y", art: "https://b.example/1.jpg" }, 5], "watch", ["a.example"]);
  for (const words of ['"id"', "140 fit", '"art"', "isn't { id, text }"]) has(bad, words);
  has(lookAtNotes({}, "watch", []), "[ ] when there's nothing new");
});

Deno.test("what an app remembers", async () => {
  const code = `import { app, memory, video } from "reely";
app({ home: async () => { const n = (await memory.get<number>("times") ?? 0) + 1; await memory.set("times", n); return [{ title: String(n), items: [video({ id: "1", title: "A" })] }]; },
  open: async (id) => { await memory.set("big", "x".repeat(70000)); return { title: id }; }, play: () => ({ url: "https://a.example/1.mp4" }) });`;
  const app = await Running.start(await store({ reely: 5 }, code) + "/apps/harbour", ["a.example"]);
  try {
    await app.ask("home");
    equal(((await app.ask("home")).answer as { title: string }[])[0].title, "2");
    has([String((await app.ask("open", "1")).error)], "64 kB");
  } finally { await app.stop(); }
  has((await lint(await store({}, code) + "/apps/harbour")).problems, '"reely": 5');
});

Deno.test("pages to read", async () => {
  const code = `import { app, article } from "reely";
app({ home: () => [{ title: "Today", items: [article({ id: "Night train", title: "Night train" })] }],
  open: (id) => ({ title: id, read: [{ heading: "Where" }, { text: "From Amsterdam to Vienna." }, { picture: "https://a.example/1.jpg", caption: "In the snow" },
    { quote: "Sleep well.", by: "The guard" }, { list: ["Beds", "Seats"] }, { link: "Day train", id: "Day train" }] }) });`;
  const app = await Running.start(await store({ reely: 6 }, code) + "/apps/harbour", ["a.example"]);
  try {
    const page = (await app.ask("open", "Night train")).answer;
    equal(lookAtPage(page, "open", ["a.example"]), []);
    equal(lookAtCard({ kind: "article", id: "1", title: "A" }, "card", []), []);
  } finally { await app.stop(); }
  has((await lint(await store({ reely: 5 }, code) + "/apps/harbour")).problems, '"reely": 6');
  const bad = lookAtReading([{ text: "x".repeat(5001) }, { picture: "https://b.example/1.jpg" }, { link: "No id" }, { list: [] }, { poem: "?" }, { heading: "A", text: "B" }], "open", ["a.example"]);
  for (const words of ["5000 is the most", '"picture"', 'needs the "id"', '"list" is a list', "is none of", '"text"']) has(bad, words);
  has(lookAtReading("words", "open", []), '"read" is a list');
});

Deno.test("the list: new versions only, never changed, never older", async () => {
  const from = await store(), out = await Deno.makeTempDir(), about = (v: string) => Deno.writeTextFile(from + "/apps/harbour/app.json", JSON.stringify({ ...GOOD, version: v }));
  const index = async () => JSON.parse(await Deno.readTextFile(out + "/index.json")) as Index;
  equal(await build(from, out, 100), []);
  const first = await index();
  equal([first.apps[0].path, Object.keys(first.apps[0].files)], ["apps/harbour/1.0.0", ["app.json", "main.ts", "icon.png"]]);
  equal(await build(from, out, 101), []);                                  // the same again
  has(await build(from, out, 101), "older than the one");
  await Deno.writeTextFile(from + "/apps/harbour/main.ts", CODE + "\n");
  has(await build(from, out, 102), "Make it a new version");
  equal((await index()).serial, 101);                                      // nothing went out
  equal(await Deno.readTextFile(out + "/apps/harbour/1.0.0/main.ts"), CODE);
  await about("1.10.0");
  equal(await build(from, out, 103), []);
  equal((await index()).apps[0].version, "1.10.0");
  await about("1.9.0");
  has(await build(from, out, 104), "older than 1.10.0");
  await Deno.writeTextFile(from + "/pulled.json", '[{"id":"harbour","why":"It was no good."}]');
  await about("1.11.0");
  has(await build(from, out, 105), "in pulled.json too");
  await Deno.remove(from + "/apps/harbour", { recursive: true });
  equal(await build(from, out, 106), []);
  equal([(await index()).apps, (await index()).pulled[0].id], [[], "harbour"]);
});

Deno.test("what the one who decides gets to read", async () => {
  await using _ = website();
  const base = await store(), pr = await store({ version: "1.1.0", sites: ["a.example", "b.example"] });
  const good = await review(base, pr, ["apps/harbour/app.json"]);
  equal(good.ok, true);
  has([good.text], "`b.example` **(new)**"); has([good.text], "more websites than before"); has([good.text], "Read `apps/harbour/main.ts`");
  const same = await review(base, base, ["apps/harbour/main.ts"]);
  equal(same.ok, false);
  has([same.text], "A change needs a new one");
  const sneaky = await review(base, pr, ["apps/harbour/app.json", ".github/workflows/publish.yml", "tools/lib.ts"]);
  equal(sneaky.ok, false);
  has([sneaky.text], "changes more than apps");
  const odd = await review(base, pr, ["apps/`<b>@all`/app.json"]);
  equal(odd.ok, false);
  if (/[<@]/.test(odd.text)) throw new Error(odd.text);
});

Deno.test("AGENTS.md has the types and examples as they are now", async () => {
  if (await docs() !== await Deno.readTextFile(root + "/AGENTS.md")) throw new Error("run: deno task docs");
});
Deno.test("everything in here is fine", async () => {
  for (const kind of ["apps", "examples"]) for await (const d of Deno.readDir(`${root}/${kind}`)) equal([d.name, [...(await lint(`${root}/${kind}/${d.name}`)).problems, ...await types(`${root}/${kind}/${d.name}`)]], [d.name, []]);
});

Deno.test("charts and maps on a page (reely 11)", () => {
  equal(lookAtReading([
    { chart: { kind: "bar", title: "Rain", unit: "mm", labels: ["Mon", "Tue"], series: [{ name: "Rain", values: [3, null] }] } },
    { map: { lat: 52.37, lon: 4.9, zoom: 12, pins: [{ lat: 52.37, lon: 4.9, label: "Amsterdam" }] } },
    { map: { pins: [{ lat: 48.2, lon: 16.37 }] } },
  ], "open", []), []);
  has(chartProblems({ kind: "pie", labels: ["a"], series: [] }, "c"), '"line" or "bar"');
  has(chartProblems({ kind: "line", labels: ["a", "b"], series: [{ values: [1] }] }, "c"), "1 values for 2 labels");
  has(chartProblems({ kind: "line", labels: ["a", "b"], series: [{ values: [1, "2"] }] }, "c"), "numbers, or null");
  has(mapProblems({ lat: 99, lon: 0 }, "m"), "-85 to 85");
  has(mapProblems({ zoom: 3 }, "m"), "at least one pin");
  has(mapProblems({ lat: 1, lon: 1, zoom: 20 }, "m"), "2 (the world) to 17");
});
