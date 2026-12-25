// The checks, tried with apps that are wrong in every way we could think of.
import { build, type Index } from "../tools/build.ts";
import { docs } from "../tools/docs.ts";
import { addressProblem, lint, meant, root, siteOk } from "../tools/lib.ts";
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
    [{ version: "1.0" }, "three numbers"], [{ reely: 2 }, "has to be 1"], [{ licence: "Mine" }, "isn't a licence"], [{ licence: undefined }, '"licence" is missing'],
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
  for (const kind of ["apps", "examples"]) for await (const d of Deno.readDir(`${root}/${kind}`)) equal([d.name, (await lint(`${root}/${kind}/${d.name}`)).problems], [d.name, []]);
});
