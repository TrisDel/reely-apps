import { app, video } from "reely";

app({
  home: async () => [
    { title: "New", items: [video({ id: "1", titel: "A first film", sub: "2026" })] },
  ],
  play: async (id) => ({ url: `https://example.org/${id}.mp4` }),
});
