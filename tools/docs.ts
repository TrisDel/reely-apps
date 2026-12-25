// Puts the types and the examples, as they are, into AGENTS.md:
//   deno task docs            (the tests check that it was done)
import { root } from "./lib.ts";

export async function docs(): Promise<string> {
  const sdk = await Deno.readTextFile(root + "/reely.ts");
  const types = sdk.slice(sdk.indexOf("/** Something to show"), sdk.indexOf("let answers")).trim();
  let text = await Deno.readTextFile(root + "/AGENTS.md");
  const put = (mark: string, kind: string, what: string) => {
    const from = `<!-- ${mark} -->`, to = `<!-- /${mark} -->`, a = text.indexOf(from), b = text.indexOf(to);
    if (a < 0 || b < a) throw new Error("AGENTS.md: no place for " + mark);
    text = text.slice(0, a + from.length) + "\n```" + kind + "\n" + what.trim() + "\n```\n" + text.slice(b);
  };
  put("types", "ts", types);
  for (const m of [...text.matchAll(/<!-- ((?:apps|examples)\/[a-z/.-]+) -->/g)].map((x) => x[1]))
    put(m, m.endsWith("json") ? "json" : "ts", await Deno.readTextFile(`${root}/${m}`));
  return text;
}
if (import.meta.main) await Deno.writeTextFile(root + "/AGENTS.md", await docs());
