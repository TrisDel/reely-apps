// The smallest app there is: a list that never changes, and where each film
// is. home is the only answer an app has to have; play makes it useful.
import { app, video } from "reely";

app({
  home: () => [{
    title: "Films",
    items: [
      video({ id: "TimeSave1936", title: "Time Savers for House Makers", sub: "1936" }),
      video({ id: "Children1940", title: "The Children Must Learn", sub: "1940" }),
      video({ id: "Tomorrow1954", title: "Tomorrow's Drivers", sub: "1954" }),
    ],
  }],
  play: (id) => ({ url: `https://archive.org/download/${id}/${id}_edit.mp4` }),
});
