// What GitHub runs for something that was sent in:
//   deno run -A tools/review.ts BASE PR
// BASE is what's there now, PR the same folder with the change in it. These
// tools are BASE's: a change can't change its own checks.
import { root } from "./lib.ts";
import { check } from "./reely.ts";

const git = async (dir: string, ...args: string[]) => {
  const r = await new Deno.Command("git", { args: ["-C", dir, ...args], stdout: "piped", stderr: "inherit" }).output();
  if (!r.success) throw new Error("git " + args[0]);
  return new TextDecoder().decode(r.stdout);
};
type About = { version: string; sites: string[]; name: string };
const read = async (path: string): Promise<About | null> => { try { return JSON.parse(await Deno.readTextFile(path)); } catch { return null; } };

/** Markdown for whoever decides, and whether it may go in. */
export async function review(base: string, pr: string, changed: string[]): Promise<{ text: string; ok: boolean }> {
  const out: string[] = [], safe = (s: unknown) => String(s).replace(/[<>&|`\n\r@]/g, " ").slice(0, 300);
  const apps = [...new Set(changed.map((f) => /^apps\/([^/]+)\//.exec(f)?.[1]).filter((x) => x !== undefined))];
  const other = changed.filter((f) => !/^apps\/[^/]+\//.test(f));
  let ok = true;
  if (other.length) {
    out.push(`> [!WARNING]\n> This changes more than apps: ${other.slice(0, 12).map((f) => "`" + safe(f) + "`").join(", ")}${other.length > 12 ? " …" : ""}. Look at that by hand.\n`);
    if (apps.length) { ok = false; out.push("**An app is sent in by itself.** Please leave the other files out.\n"); }
  }
  if (apps.length > 1) out.push(`This changes ${apps.length} apps at once.\n`);
  for (const id of apps) {
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(id)) { ok = false; out.push(`## ${safe(id)}\n- ❌ The folder's name: 2 to 31 small letters, digits and dashes.\n`); continue; }
    const was = await read(`${base}/apps/${id}/app.json`), now = await read(`${pr}/apps/${id}/app.json`);
    if (!now && was) { out.push(`## ${id}\nThis takes the app out of the store. Boxes that have it keep it; to stop it there too, put it in \`pulled.json\` with a reason.\n`); continue; }
    const r = await check(`${pr}/apps/${id}`);
    out.push(`## ${r.problems.length ? "❌" : "✅"} ${safe(r.about?.name ?? now?.name ?? id)} ${safe(now?.version ?? "")} ${was ? `(now ${safe(was.version)})` : "— new"}`);
    if (now && was && now.version === was.version) r.problems.push(`The version is still ${was.version}. A change needs a new one.`);
    if (r.problems.length) ok = false;
    const sites = Array.isArray(now?.sites) ? now!.sites : [], before = Array.isArray(was?.sites) ? was!.sites : [];
    out.push(`**It reaches:** ${sites.map((s) => "`" + safe(s) + "`" + (was && !before.includes(s) ? " **(new)**" : "")).join(", ") || "?"}\n`);
    if (was && sites.some((s) => !before.includes(s))) out.push("It wants to reach more websites than before: boxes that have it ask first.\n");
    if (r.problems.length) out.push("**To fix**\n" + r.problems.map((p) => "- " + safe(p)).join("\n") + "\n");
    if (r.notes.length) out.push("**Have a look at**\n" + r.notes.map((p) => "- " + safe(p)).join("\n") + "\n");
    if (r.seen.length) out.push("<details><summary>What it did</summary>\n\n" + r.seen.map((p) => "- " + safe(p)).join("\n") + "\n</details>\n");
    if (!r.problems.length) out.push(`Read \`apps/${id}/main.ts\` before you merge: the checks can't tell whether an app is nice, or allowed to show what it shows.\n`);
  }
  if (!apps.length) out.push("No app changed.");
  return { text: out.join("\n"), ok };
}

if (import.meta.main) {
  const [base, pr] = Deno.args;
  const changed = (await git(pr, "diff", "--name-only", "--no-renames", "-z", "BASE...HEAD")).split("\0").filter((x) => x);
  const { text, ok } = await review(base ?? root, pr, changed);
  console.log(text);
  const summary = Deno.env.get("GITHUB_STEP_SUMMARY");
  if (summary) await Deno.writeTextFile(summary, text, { append: true });
  Deno.exit(ok ? 0 : 1);
}
