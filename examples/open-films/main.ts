// The smallest app there is: a list that never changes, and where each film
// is. home is the only answer an app has to have; play makes it useful.
import { app, video } from "reely";

const films = [
  { id: "bunny", title: "Big Buck Bunny", sub: "2008", seconds: 596, file: "peach/bigbuckbunny_movies/big_buck_bunny_480p_h264.mov" },
  { id: "sintel", title: "Sintel", sub: "2010", seconds: 888, file: "durian/movies/Sintel.2010.720p.mkv" },
];

app({
  home: () => [{ title: "Films", items: films.map(({ file: _, ...film }) => video(film)) }],
  play: (id) => ({ url: "https://download.blender.org/" + films.find((f) => f.id === id)!.file }),
});
