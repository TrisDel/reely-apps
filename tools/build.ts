// The list every reely box reads: deno run -A tools/build.ts OUT
//
// OUT is the published branch (gh-pages). An app's files go to
// apps/ID/VERSION/, and a version that was published once never changes: a
// change is a new version. index.json names the newest of each with its
// files' SHA-256, and only index.json is signed.
import { type About, lint, root } from "./lib.ts";

export type Entry = Omit<About, "reely"> & { reely: number; path: string; files: Record<string, string> };
export type Index = { format: 1; serial: number; apps: Entry[]; pulled: { id: string; why: string }[] };
const hex = async (b: Uint8Array) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as Uint8Array<ArrayBuffer>))].map((x) => x.toString(16).padStart(2, "0")).join("");
const newer = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  return (x[0] - y[0]) || (x[1] - y[1]) || (x[2] - y[2]);
};

export async function build(from: string, out: string, serial = Math.floor(Date.now() / 1000)): Promise<string[]> {
  const wrong: string[] = [], apps: Entry[] = [];
  let old: Index | undefined;
  try { old = JSON.parse(await Deno.readTextFile(out + "/index.json")); } catch { /* the first time */ }
  const pulled = JSON.parse(await Deno.readTextFile(from + "/pulled.json")) as Index["pulled"];
  if (!Array.isArray(pulled) || !pulled.every((p) => typeof p.id === "string" && typeof p.why === "string" && p.why)) wrong.push('pulled.json: [{ "id": "…", "why": "…" }]');
  const names: string[] = [];
  for await (const d of Deno.readDir(from + "/apps")) if (d.isDirectory) names.push(d.name); else wrong.push(`apps/${d.name} is no folder.`);
  for (const id of names.sort()) {
    const f = await lint(`${from}/apps/${id}`);
    if (!f.about) { wrong.push(...f.problems.map((p) => `apps/${id}: ${p}`)); continue; }
    if (pulled.some((p) => p.id === id)) { wrong.push(`apps/${id} is in pulled.json too: take one of the two away.`); continue; }
    const { version } = f.about, path = `apps/${id}/${version}`, files: Entry["files"] = {}, bytes: Record<string, Uint8Array> = {};
    for (const name of ["app.json", "main.ts", "icon.png"]) files[name] = await hex(bytes[name] = await Deno.readFile(`${from}/apps/${id}/${name}`));
    const was = old?.apps.find((a) => a.id === id);
    if (was && newer(version, was.version) < 0) { wrong.push(`apps/${id}: ${version} is older than ${was.version}, which is out already.`); continue; }
    // Out already? Then it has to be the same.
    for (const name of Object.keys(files)) {
      const there = await Deno.readFile(`${out}/${path}/${name}`).catch(() => null);
      if (there && await hex(there) !== files[name]) wrong.push(`apps/${id}: ${name} changed, but the version is still ${version}. Make it a new version.`);
    }
    await Deno.mkdir(`${out}/${path}`, { recursive: true });
    if (!wrong.length) for (const [name, b] of Object.entries(bytes)) await Deno.writeFile(`${out}/${path}/${name}`, b);
    apps.push({ ...f.about, path, files });
  }
  if (old && old.serial >= serial) wrong.push("The list would be older than the one that's out.");
  if (!wrong.length) await Deno.writeTextFile(out + "/index.json", JSON.stringify({ format: 1, serial, apps, pulled } satisfies Index, null, 1) + "\n");
  return wrong;
}

if (import.meta.main) {
  if (!Deno.args[0]) { console.log("deno run -A tools/build.ts OUT"); Deno.exit(1); }
  const wrong = await build(root, Deno.args[0]);
  wrong.forEach((w) => console.log("✗ " + w));
  Deno.exit(wrong.length ? 1 : 0);
}
