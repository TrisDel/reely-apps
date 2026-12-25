// A website with an API: rows from it, a search, and wide pictures. OK on a
// card plays it right away, because there is no open.
import { app, Say, video } from "reely";

const SITE = "https://archive.org";
const get = async (path: string) => {
  const r = await fetch(SITE + path, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} from ${path}`);      // for the log; the TV says "didn't answer"
  return await r.json();
};

async function films(about: string) {
  const q = new URLSearchParams({ q: `collection:prelinger AND mediatype:movies AND ${about}`, rows: "24", output: "json" });
  for (const f of ["identifier", "title", "year"]) q.append("fl[]", f);
  q.append("sort[]", "downloads desc");
  const { response } = await get("/advancedsearch.php?" + q);
  return (response.docs as { identifier: string; title: string; year?: string | number }[]).map((d) =>
    video({ id: d.identifier, title: d.title, sub: d.year ? String(d.year) : undefined, art: `${SITE}/services/img/${d.identifier}` })
  );
}

app({
  home: async () => [
    { title: "Commercials", items: await films("subject:advertising") },
    { title: "At school", items: await films("subject:education") },
    { title: "On the road", items: await films("subject:automobiles") },
  ],

  // Whatever somebody types: only letters and digits go into the question.
  search: (text) => {
    const words = text.match(/[\p{L}\p{N}]+/gu) ?? [];
    return words.length ? films(words.map((w) => `title:${w}*`).join(" AND ")) : [];
  },

  play: async (id) => {
    const { files } = await get("/metadata/" + encodeURIComponent(id));
    const film = (files as { name: string; size?: string }[] ?? []).filter((f) => f.name.endsWith(".mp4"))
      .sort((a, b) => Number(b.size ?? 0) - Number(a.size ?? 0))[0];
    if (!film) throw new Say("This one can't be played.");     // Say: a sentence for the TV
    return { url: `${SITE}/download/${encodeURIComponent(id)}/${encodeURIComponent(film.name)}` };
  },
});
