# Making an app for reely

This page is all you need, for a person or an AI. Read it once, copy an
example, run `check`, send it in.

reely is a TV front end for a small PC. An app brings content; reely draws
the screens, handles the remote, plays the film, and gives every app search,
Continue watching and Watch later. So an app is **one file that answers
questions**. It has no screens, no buttons and no player.

**Making many apps for the store's owner?** Read [HANDOVER.md](HANDOVER.md)
first. It says what he asked for. The most important rule is that he sees an
overview of the apps, and says yes to it, before you make any of them.

## The steps

```sh
deno task new my-app          # apps/my-app, ready to fill in
deno task try apps/my-app     # what its first page shows, printed
deno task check apps/my-app   # everything GitHub checks too; says what's wrong and how to fix it
```

You need [Deno](https://deno.com) 2 and nothing else. `try` takes more:
`deno task try apps/my-app search night train`, `… open ID`, `… play ID`.

Done means: **`check` ends with "✓ Ready to send in."** Then open a pull
request with only `apps/my-app/` in it.

## What's in the folder

| File | |
|---|---|
| `app.json` | what the app is |
| `main.ts` | what it does; one file, imports only `"reely"` |
| `icon.png` | its tile: 1040 × 640, rounded corners (132 px), see-through outside them |

`tools/icon.py` makes the tile from two colours and a simple SVG drawing,
in the same style as reely's own tiles: light from the top left, the drawing
standing off the tile on a soft shadow, and a light edge. Draw it mostly in
white, with a detail or two in a darker shade of the tile's colour, and keep
the drawing as `tools/icons/<id>.svg` with its colours in
`tools/icons/tiles.json`, so the tile can be made again.

`app.json`, every field:

| Field | |
|---|---|
| `id` | the folder's name: small letters, digits, dashes. Never changes |
| `name` | under the tile, up to 16 characters |
| `version` | `"1.0.0"`; every change that goes in needs a higher one |
| `reely` | `1`; `2` when it shows YouTube or plays a part of a film; `3` when `home` gives its page bit by bit; `4` for reely 0.40 and newer only; `5` (reely 0.43) when people can follow channels, or it remembers something, searches YouTube or shows PeerTube; `6` (reely 0.47) when it has pages to read; `7` (reely 0.48) when it has something to listen to; `8` (reely 0.49) when it has `settings`; `9` (reely 0.50) when it has a screen of its own, or no `sites`; `10` (reely 0.51) when it has `watch` |
| `about` | on its card, up to 22 characters |
| `more` | a sentence or two, up to 200 characters (may be left out) |
| `by` | who made it |
| `licence` | any open-source licence, by its short name: `"MIT"`, `"GPL-3.0-or-later"` |
| `sites` | the websites it reaches: `["archive.org"]`. Names only. A part of one (`cdn.archive.org`) needs its own line to be fetched from; pictures and films may come from any part of a site you name. An app that needs no network, such as a game, has `[]` (`"reely": 9`) |
| `follow` | `true` when people can follow channels in it; otherwise leave it out |
| `settings` | what people can choose for it, up to 10 (see Settings); otherwise leave it out |
| `watch` | how often it looks for news to show over what plays, in minutes: 5 to 1440 (see Short messages); otherwise leave it out |

## What an app answers

`app({ home, search, open, play })`. Only `home` has to be there; `play` is
what makes a card do something.

| Question | Answer | Leave it out and |
|---|---|---|
| `home()` | rows of cards | – |
| `search(text)` | cards; `[]` for nothing | there's no search |
| `open(id)` | a page about one card | OK on a card plays it right away |
| `play(id)` | `{ url }`, the film's own address, or `{ youtube }` or `{ peertube }`, a video's id there | nothing plays |
| `channel(id, count)` | a channel's newest videos, as cards | nobody can follow channels |

All the types:

<!-- types -->
```ts
/** Something to show: a film, a video. */
export type Card = {
  /** "article": something to read, which opens a page to read ("reely": 6).
   * "sound": something to listen to, which plays at once in reely's music
   * player, and "album": a square card that opens a page, for a podcast or a
   * list of stations ("reely": 7). "screen": a wide card that opens the
   * app's own screen, for a game or a board ("reely": 9). */
  kind: "video" | "poster" | "article" | "sound" | "album" | "screen";
  /** Yours: it comes back in open() and play(). */
  id: string;
  title: string;
  /** A second line: a year, a channel. */
  sub?: string;
  /** A picture, https, from one of your sites. */
  art?: string;
  seconds?: number;
  /** Its page on the web, from one of your sites. */
  web?: string;
  /** When it was put there, in seconds since 1970, and whether it's going on
   * right now ("reely": 5). */
  at?: number;
  live?: boolean;
  /** The channel it's from. With "follow": true in app.json, people can follow
   * it from the menu of the card ("reely": 5). */
  by?: Channel;
};
export type Channel = { id: string; name: string };
export type Row = { title: string; items: Card[] };
/** A page about one thing. */
export type Page = {
  title: string;
  /** "1926", "1h 18m", "Buster Keaton": short, shown in one line. */
  facts?: string[];
  text?: string;
  art?: string;
  /** Who it comes from: "the Internet Archive". */
  from?: string;
  rows?: Row[];
  /** A page to read instead ("reely": 6): text, headings, pictures, quotes,
   * lists and links, top to bottom. title is its heading, facts the small line
   * above it, text the first lines in bigger letters, art the picture under
   * them, and rows come at the end as links. */
  read?: Block[];
};
/** One part of a page to read. A link opens open(id) of this app. */
export type Block =
  | { heading: string }
  | { text: string }
  | { picture: string; caption?: string }
  | { quote: string; by?: string }
  | { list: string[] }
  | { link: string; id: string }
  /** A chart ("reely": 11): lines or bars over 2 to 60 labels, up to four
   * series of numbers (null for a gap). */
  | { chart: Chart }
  /** A map ("reely": 11): around lat and lon, zoom 2 (the world) to 17 (a
   * street), with up to 50 pins. reely draws it from OpenStreetMap. */
  | { map: Map };
export type Chart = {
  kind: "line" | "bar";
  title?: string;
  /** After the highest value on the side: "°C", "mm". */
  unit?: string;
  labels: string[];
  series: { name?: string; values: (number | null)[] }[];
  caption?: string;
};
export type Map = {
  lat?: number;
  lon?: number;
  zoom?: number;
  pins?: { lat: number; lon: number; label?: string }[];
  caption?: string;
};
export type App = {
  /** The first page. When it takes a while, give what you have so far with
   * async *home() { yield some; … yield all; }: each time the whole page as it
   * is by then ("reely": 3). */
  home: () => Row[] | Promise<Row[]> | AsyncGenerator<Row[], void>;
  search?: (text: string) => Card[] | Promise<Card[]>;
  open?: (id: string) => Page | Promise<Page>;
  play?: (id: string) => Film | Promise<Film>;
  /** For an app with "follow": true: a channel's newest videos, about count of
   * them. id is the id in by, or what somebody typed to follow a channel: its
   * name or its address on the web ("reely": 5). */
  channel?: (id: string, count: number) => Card[] | Promise<Card[]>;
  /** A screen of your own ("reely": 9): a game, a clock, a board. OK on a
   * screen card asks screen(its id); every key after that asks key(); after
   * (in a scene) asks tick() that many milliseconds later. Each answers the
   * whole scene as it is now. Back closes it: that's reely's. */
  screen?: (id: string) => Scene | Promise<Scene>;
  key?: (key: Key) => Scene | Promise<Scene>;
  tick?: () => Scene | Promise<Scene>;
  /** Short messages over what plays ("reely": 10). With "watch": 15 in
   * app.json, reely asks this every 15 minutes, once people allowed it under
   * the app's Settings. Give only what's new and worth an interruption: reely
   * shows each id once, and at most 3 messages an hour. */
  watch?: () => Note[] | Promise<Note[]>;
  /** Spoken to ("reely": 12): "Okay Nabu, ask Radio to play jazz" gives
   * voice("play jazz"). Say something back, and open, play or search for
   * something if that's what was asked. */
  voice?: (words: string) => Answer | Promise<Answer>;
};
/** What an app answers when it's spoken to: say is shown where reely shows
 * what it heard; open opens a card's page, play plays a card, search shows
 * the app's search for those words. */
export type Answer = { say?: string; open?: Card; play?: Card; search?: string };
/** A short message: "Starship lifts off in 10 minutes". */
export type Note = { id: string; text: string; sub?: string; art?: string };
/** The keys of the remote, and of a game controller: its arrows, the lower
 * button (ok), the left or upper one (menu), Options (play), L1 and R1. */
export type Key = "up" | "down" | "left" | "right" | "ok" | "menu" | "play" | "previous" | "next";
/** What's on your screen. It's 1920 wide and 1080 high, whatever the TV;
 * x and y are from the top left. Colours are "#rgb", "#rrggbb" or "#rrggbbaa". */
export type Scene = {
  background?: string;
  /** Drawn in this order, up to 600. */
  shapes: Shape[];
  /** Ask tick() in this many milliseconds: 100 or more. */
  after?: number;
  /** A short message at the bottom of the screen, for a moment. */
  say?: string;
  /** Close the screen. */
  done?: boolean;
};
export type Shape =
  | { kind: "box"; x: number; y: number; w: number; h: number; color?: string; radius?: number; border?: number; borderColor?: string; opacity?: number }
  | { kind: "circle"; x: number; y: number; r: number; color?: string; border?: number; borderColor?: string; opacity?: number }
  | { kind: "line"; x: number; y: number; x2: number; y2: number; width?: number; color?: string; opacity?: number }
  | { kind: "text"; x: number; y: number; text: string; size?: number; w?: number; align?: "left" | "center" | "right"; bold?: boolean; color?: string; opacity?: number }
  | { kind: "picture"; x: number; y: number; w: number; h: number; url: string; radius?: number; opacity?: number };
type Draw<K> = Omit<Extract<Shape, { kind: K }>, "kind">;
/** A rectangle; x and y are its top left. */
export const box = (b: Draw<"box">): Shape => ({ kind: "box", ...b });
/** A circle; x and y are its middle. */
export const circle = (c: Draw<"circle">): Shape => ({ kind: "circle", ...c });
export const line = (l: Draw<"line">): Shape => ({ kind: "line", ...l });
/** Text; x and y are its top left, or with w and align its top middle or right. */
export const words = (t: Draw<"text">): Shape => ({ kind: "text", ...t });
/** A picture, https, from one of your sites. */
export const picture = (p: Draw<"picture">): Shape => ({ kind: "picture", ...p });
/** What to play: the film itself (https, from one of your sites), or a video on
 * YouTube or PeerTube by its id. With from and to (seconds) only that part.
 * For a sound card: the sound itself ({ url }, from one of your sites), a
 * radio station ({ radio: id }) or a podcast's episode ({ podcast: id }), with
 * the ids that radio and podcasts gave you ("reely": 7). */
export type Film = ({ url: string } | { youtube: string } | { peertube: string } | { radio: string } | { podcast: string }) & { from?: number; to?: number };

type WithoutKind = Omit<Card, "kind">;
/** A wide picture, 16:9. */
export const video = (card: WithoutKind): Card => ({ kind: "video", ...card });
/** A tall picture, 2:3. */
export const poster = (card: WithoutKind): Card => ({ kind: "poster", ...card });
/** Something to read: a wide picture, and OK opens its page ("reely": 6). */
export const article = (card: WithoutKind): Card => ({ kind: "article", ...card });

/** A screen of your own: OK opens it ("reely": 9). */
export const screen = (card: WithoutKind): Card => ({ kind: "screen", ...card });
/** Something to listen to: a square picture, and OK plays it ("reely": 7). */
export const sound = (card: WithoutKind): Card => ({ kind: "sound", ...card });
/** A square picture that opens its page: a podcast, a list of stations ("reely": 7). */
export const album = (card: WithoutKind): Card => ({ kind: "album", ...card });

/** Something the person may read: throw new Say("This film isn't there any more"). */
export class Say extends Error {}

/** A video on YouTube. about: roughly when it was put there (seconds since 1970). */
export type Tube = { id: string; title: string; art: string; seconds?: number; about?: number; live?: boolean; by?: Channel };
export type Chapter = { title: string; from: number; to: number };
/** YouTube, asked by reely itself: no key, no account. For apps with
 * "youtube.com" in sites, and "reely": 2. */
export const youtube = {
  /** A channel's newest videos, without Shorts: "@NBA". Up to 300; more take longer. */
  channel: (name: string, count = 30) => ask("channel", name, { count }) as Promise<Tube[]>,
  /** One video: its chapters, and exactly when it was put there (at, seconds
   * since 1970). A few seconds each, two at once; reely remembers them. */
  video: (id: string) => ask("video", id) as Promise<{ title: string; seconds?: number; at?: number; chapters: Chapter[] }>,
  /** What YouTube finds, up to 24 videos ("reely": 5). A new search ends the one before. */
  search: (text: string) => ask("search", text) as Promise<Tube[]>,
};

/** PeerTube: hundreds of video sites that belong together. reely asks them, because
 * an app can't name them all. For apps with "sepiasearch.org" in sites, and
 * "reely": 5. The answers are cards. */
export const peertube = {
  search: (text: string) => ask("peertube-search", text) as Promise<Card[]>,
  /** "name@site". */
  channel: (id: string, count = 30) => ask("peertube-channel", id, { count }) as Promise<Card[]>,
  /** The newest of one site: "framatube.org". */
  newest: (site: string, count = 30) => ask("peertube-newest", site, { count }) as Promise<Card[]>,
};

/** Radio stations from Radio Browser (radio-browser.info), a list that
 * volunteers keep of tens of thousands of stations. reely asks it, because the
 * stations are on more sites than an app can name. For apps with
 * "radio-browser.info" in sites, and "reely": 7. The answers are sound cards;
 * play one with { radio: card.id }. */
export const radio = {
  /** Stations by their name: "jazz", "NPO Radio 1". */
  search: (text: string, count = 30) => ask("radio-search", text, { count }) as Promise<Card[]>,
  /** Stations that call themselves this: "jazz", "classical", "news". */
  tag: (tag: string, count = 30) => ask("radio-tag", tag, { count }) as Promise<Card[]>,
  /** What most people listen to, in a country ("NL") or everywhere (""). */
  top: (country = "", count = 30) => ask("radio-top", country, { count }) as Promise<Card[]>,
};
export type Podcast = { id: string; title: string; sub?: string; text?: string; art?: string; episodes: Card[] };
/** Podcasts: Apple's podcast search finds them, and reely reads their feeds.
 * For apps with "itunes.apple.com" in sites, and "reely": 7. search gives
 * album cards; podcast(id) the podcast with its episodes, the newest first, as
 * sound cards; play one with { podcast: card.id }. */
export const podcasts = {
  search: (text: string, count = 24) => ask("podcast-search", text, { count }) as Promise<Card[]>,
  podcast: (id: string) => ask("podcast", id) as Promise<Podcast>,
};

/** What people chose in your app's settings ("reely": 8), by the ids in
 * "settings" in app.json: { country: "NL", clock: true }. A setting that was
 * never touched has its default. When somebody changes one, reely asks home()
 * again. */
export const settings = <T extends Record<string, string | boolean> = Record<string, string | boolean>>() => ask("settings", "") as Promise<T>;

/** What your app remembers on this box: a text, a number, a list, anything that
 * JSON can hold, up to 64 kB for all of it ("reely": 5). It's gone when somebody
 * removes the app completely. Which channels people follow, Watch later and
 * how far they watched is reely's work already. */
export const memory = {
  get: <T>(key: string) => ask("recall", key) as Promise<T | null>,
  /** null forgets it. */
  set: (key: string, value: unknown) => ask("remember", key, { value: value ?? null }) as Promise<void>,
};
```
<!-- /types -->

## YouTube

reely asks YouTube for you; there's no key and no account. Put `"youtube.com"`
in `sites` and `"reely": 2` in `app.json`. Then:

- `await youtube.channel("@NBA", 150)` gives a channel's newest videos.
- `await youtube.video(id)` gives one video's chapters, and exactly when it
  was put there. The list only knows that roughly.
- `play: (id) => ({ youtube: id })` plays it. With `from` and `to`, in seconds,
  only that part is played, as if it were a film of its own.

`youtube.video` takes a few seconds each time, and two run at once. Ask only
for the videos you need; reely remembers the answers. On your own computer
`try` and `check` need [yt-dlp](https://github.com/yt-dlp/yt-dlp).
`apps/nba` and `apps/nfl` are good examples.

`youtube.search(text)` finds videos (`"reely": 5`).

## Following channels

With `"follow": true` in `app.json` the app gets the pages that YouTube has: a
first page with new videos from the channels somebody follows, Watch later on
that page, and "Follow" in the menu of a card. reely keeps the channels and asks
for their new videos. The app does two things:

- it says on every card which channel it's from: `by: { id, name }`, and when it
  was put there: `at`;
- it answers `channel(id, count)` with that channel's newest videos. `id` may also
  be what somebody typed to follow one, so be kind to names and addresses.

`home` may be empty then. `apps/youtube` is a good example, and it's short.

## A screen of its own

A game, a clock, a board: with `"reely": 9` an app can draw a whole screen
itself and get every key. Make a card with `screen({ … })`. OK on it asks
`screen(id)`, which answers a scene: what to draw on a sheet of 1920 × 1080,
whatever the TV is. Every key after that asks `key(name)`, with `up`, `down`,
`left`, `right`, `ok`, `menu`, `play`, `previous` or `next`, which answers the
whole scene again. Back closes the screen; that one is reely's.

```ts
import { app, circle, screen, words, type Key } from "reely";

let x = 960;
const draw = () => ({
  background: "#101218",
  shapes: [
    words({ x: 960, y: 60, w: 1600, align: "center", text: "Left and right", size: 64, bold: true }),
    circle({ x, y: 540, r: 80, color: "#f2a93b" }),
  ],
});
app({
  home: () => [{ title: "Play", items: [screen({ id: "ball", title: "A ball" })] }],
  screen: () => draw(),
  key: (k: Key) => { if (k === "left") x -= 60; if (k === "right") x += 60; return draw(); },
});
```

The shapes are `box`, `circle`, `line`, `words` and `picture` (from one of
your `sites`), drawn in their order, up to 600. Colours are `"#rgb"`,
`"#rrggbb"` or `"#rrggbbaa"`. A scene with `after: 1000` asks `tick()` a
second later, for a clock or two cards that turn back. `say` shows a short
message for a moment, and `done: true` closes the screen. A game controller
works too: its arrows, the lower button for `ok`, the left or upper one for
`menu`, Options for `play`, and L1 and R1 for `previous` and `next`.

What the app keeps in variables lasts while its screen is open. A best score
goes in `memory`. `apps/memory` is a game and `apps/clocks` a board; neither
needs the network, so their `sites` are `[]`.

## Short messages

An app can show a short message over whatever is on, a film too: "Starship
lifts off in 10 minutes". With `"watch": 15` in `app.json` (`"reely": 10`),
reely asks `watch()` every 15 minutes, but only for an app on the home screen,
and only once people allowed it under the app's Settings. It's off until then.

```ts
watch: async () => [{ id: "launch-42", text: "Starship lifts off in 10 minutes", sub: "Flight 12", art: "https://…" }],
```

Give only what's new and worth an interruption, or `[]`. reely shows each `id`
once, and at most 3 messages of an app an hour; `text` may be 140 characters.
`apps/launches` is an example.

## Settings

What people may want to choose, such as their country, goes in `app.json`
(`"reely": 8`). reely shows Settings on the app's first page, and keeps what
was chosen:

```json
"settings": [
  { "id": "country", "label": "Stations from", "kind": "choice", "default": "",
    "choices": [{ "value": "", "label": "Everywhere" }, { "value": "NL", "label": "The Netherlands" }] },
  { "id": "kinds", "label": "Rows by kind of music", "kind": "switch", "default": true }
]
```

A `choice` has 2 to 40 choices, and its `default` is the value of one of them;
a `switch` is `true` or `false`. In `main.ts`, `await settings()` gives what
was chosen: `{ country: "NL", kinds: true }`. When somebody changes a setting,
reely asks `home` again. `apps/radio` is an example.

## Remembering something

`await memory.set("level", 3)` keeps it on the box, and
`await memory.get<number>("level")` gives it back, or `null`. All of it together
may be 64 kB. It needs `"reely": 5`. You don't need it for followed channels,
Watch later or how far somebody watched.

## Pages to read

News, an encyclopedia, recipes, stories: with `"reely": 6` an app can show text
to read, and not only films. Make the card with `article({ … })`. When
somebody chooses it, `open(id)` gives a page with `read`, a list of blocks from
top to bottom:

```ts
open: async (id) => ({
  title: "Night trains are back",
  facts: ["Travel", "5 minutes to read"],
  text: "The first lines, a bit bigger than the rest.",
  art: "https://example.org/train.jpg",
  read: [
    { text: "A paragraph." },
    { heading: "Where they go" },
    { picture: "https://example.org/map.jpg", caption: "From Amsterdam to Vienna" },
    { quote: "You fall asleep in one country and wake up in another.", by: "A guard" },
    { list: ["Beds", "Seats", "A dining car"] },
    { link: "The day train", id: "day-train" },
  ],
  from: "Example News, under CC BY 4.0",
  rows: [{ title: "Read more", items: [article({ id: "x", title: "Another one" })] }],
}),
```

The person scrolls with up and down; a `link` opens `open(id)` of your app as
the next page, and the cards in `rows` come at the end. A paragraph may be 5000
characters, a page 300 blocks and 120000 characters together. Plain text only:
no HTML, no markdown. Give the words and pictures you may show, and say where
they're from in `from`. `apps/wiki-reader` is an example.

## Charts and maps

With `"reely": 11`, a page to read can show a chart or a map between its
other blocks. reely draws them itself, so they look the same in every app.

```ts
read: [
  { chart: { kind: "bar", title: "Rain this week", unit: "mm",
             labels: ["Mon", "Tue", "Wed"],
             series: [{ name: "Rain", values: [3, null, 7.5] }] } },
  { map: { lat: 52.37, lon: 4.9, zoom: 12,
           pins: [{ lat: 52.37, lon: 4.9, label: "Amsterdam" }],
           caption: "Where it was" } },
],
```

A chart is `"line"` or `"bar"`, over 2 to 60 `labels`, with 1 to 4 `series`
that each have one value for every label; `null` leaves a gap. With more than
one series, each needs a `name`, which reely shows in a small legend. The
scale goes from the lowest value to the highest in round steps, and bars
always start at 0.

A map is around `lat` and `lon`, or around its first pin when you leave
those out. `zoom` goes from 2, the whole world, to 17, a street; 10 shows a
city. Up to 50 pins, each with an optional short `label`. The map's pictures
come from OpenStreetMap, which reely asks itself, and it names OpenStreetMap
on the map as they ask: your app doesn't need it in its `sites`.
`apps/earthquakes` has both.

## Being spoken to

With `"reely": 12` an app can be spoken to. "Okay Nabu, ask Radio to play
jazz" asks Radio's `voice` with what came after its name: `"play jazz"`.
"Tell" works as well as "ask", and a "to" at the start is taken off.

```ts
voice: async (words) => {
  const station = (await radio.tag("jazz", 1))[0];
  return station ? { say: `Playing ${station.title}`, play: station } : { say: "I couldn't find one." };
},
```

`say` is shown where reely shows what it heard, for a few seconds; keep it
to one short sentence. `play` plays a card, `open` opens a card's page and
`search` shows your app's search for those words; give at most one of those
three. People speak loosely, so be kind to extra words like "some" or
"please", and say what they can ask when you don't understand. `apps/radio`
is an example.

## Something to listen to

With `"reely": 7` an app can play sound without a picture: radio, podcasts,
audio books, recordings. Make the card with `sound({ … })`: it has a square
picture, and OK plays it at once in reely's music player, with its picture,
its title and `sub` under it. `play(id)` answers as for a film:

- `{ url }`: the sound itself, `https` and from one of your `sites`: an `.mp3`,
  `.m4a`, `.ogg`, `.opus`, `.flac` or a stream;
- `{ radio: id }`: a station from `radio`;
- `{ podcast: id }`: an episode from `podcasts`.

Give `live: true` to a card of a station: reely shows Live and nothing to skip.
Of the rest, reely remembers how far somebody listened, and goes on there.

`album({ … })` makes a square card that opens a page, such as a podcast with its
episodes in `rows`. On that page, Play plays the first sound card of the first
row.

Radio stations and podcasts are on thousands of sites, more than an app can
name. So reely asks the directories, and plays only what they say:

```ts
import { album, app, podcasts, radio } from "reely";

radio.search("jazz");        // stations by their name: sound cards
radio.tag("classical");      // stations that call themselves this
radio.top("NL");             // what most people listen to in a country, or "" for everywhere
podcasts.search("history");  // podcasts: album cards
podcasts.podcast(id);        // { title, sub, text, art, episodes }, the newest first
```

`radio` needs `"radio-browser.info"` in `sites`, from [Radio Browser](https://www.radio-browser.info),
a list that volunteers keep. `podcasts` needs `"itunes.apple.com"`: Apple's
podcast search says where a podcast's feed is, and reely reads the feed itself.
Neither needs an account or a key. `apps/radio` and `apps/podcasts` are examples.

## PeerTube

PeerTube is hundreds of sites, more than an app can name. So reely asks them:
put `"sepiasearch.org"` in `sites` and use `peertube.search`, `peertube.channel`
and `peertube.newest`. `play: (id) => ({ peertube: id })` plays one.

## The rules

1. **Addresses are `https` and of your own `sites`**, for pictures, pages and
   films. reely drops everything else.
2. **A film is a file or a playlist**: `.mp4`, `.mkv`, `.webm`, `.m3u8`. H.264
   up to 1080p plays on every box; prefer it when there's a choice. Not a web
   page with a player in it.
3. **Up to 20 rows of 60 cards.** Every `id` in a row is there once.
4. **Be quick.** Ask for things at the same time (`Promise.all`), and give each
   request a limit (`AbortSignal.timeout(20000)`). After 30 seconds reely
   stops the app and says it didn't answer. If your first page takes a while,
   show what you have so far: `async *home() { yield some; … yield all; }`.
5. **When something's wrong**, throw. The TV says "My App didn't answer". For
   a sentence of your own: `throw new Say("This film isn't there any more.")`.
   What you `console.log` goes to reely's log.
6. **Variables don't last.** The app is started when it's needed and stopped
   after five quiet minutes. What has to stay goes in `memory`.
7. **`search` gets whatever somebody types**: quotes, `&`, `%`, other alphabets.
   Encode it.
8. **No accounts, no API keys, no tracking.** Everybody can read the code.
9. **Only show what may be shown**: free films, open archives, a maker's own
   videos. No pirated films, nothing for adults only, and no logo or name
   that isn't yours to use.
10. **Quality comes first.** The store takes only apps that are genuinely
    useful or fun on a TV and work well; the others are turned down. Make it
    easy with a remote, leave no empty cards or rows, write whole and natural
    sentences, say in plain words when something is down, and cope with odd
    answers from a site. Try every page with `deno task try` before you send
    it in, and look at it as somebody on the sofa would.

## The locks

An app runs in Deno with nothing but the network, and there only the hosts in
`sites`. Files, programs, environment variables, `npm:` and web imports,
other hosts and the home network are refused, on your computer with `try` just
as on the box. If you meet `NotCapable: Requires net access to "x"`, add
`x` to `sites`, if the app really needs it.

## Examples

**The smallest**: a list that never changes (`examples/three-films`).

<!-- examples/three-films/app.json -->
```json
{
  "id": "three-films",
  "name": "Three Films",
  "version": "1.0.0",
  "reely": 1,
  "about": "The smallest app",
  "more": "Three old films from the Prelinger Archives: an example of how little an app can be.",
  "by": "reely",
  "licence": "MIT",
  "sites": ["archive.org"]
}
```
<!-- /examples/three-films/app.json -->
<!-- examples/three-films/main.ts -->
```ts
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
```
<!-- /examples/three-films/main.ts -->

**A website with an API, and a search** (`examples/time-capsule`).

<!-- examples/time-capsule/main.ts -->
```ts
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
```
<!-- /examples/time-capsule/main.ts -->

**Everything**: posters, a page for each film, picking the best file
(`apps/old-films`).

<!-- apps/old-films/main.ts -->
```ts
// Films up to 1930 from the Internet Archive (archive.org), which hands them
// out for free: a search, a list of files per film, no account and no key.
import { app, type Card, type Page, poster, type Row, Say } from "reely";

const SITE = "https://archive.org";
const FILMS = "mediatype:movies AND (collection:feature_films OR collection:silent_films) AND year:[1890 TO 1930]";
const ROWS: [string, string][] = [
  ["Most watched", ""],
  ["Comedies", "subject:(comedy OR slapstick)"],
  ["Thrillers and horror", "subject:(horror OR thriller OR mystery OR crime)"],
  ["Adventure and westerns", "subject:(adventure OR western)"],
  ["Drama and romance", "subject:(drama OR romance)"],
  ["Strange worlds", "subject:(fantasy OR \"science fiction\" OR sci-fi)"],
];

// The Archive gives one value as itself and several as a list.
type Some = string | string[] | number | undefined;
const all = (v: Some) => (Array.isArray(v) ? v : v === undefined ? [] : [String(v)]).map((s) => String(s).trim()).filter((s) => s);
const one = (v: Some) => all(v)[0] ?? "";

async function get(path: string) {
  const r = await fetch(SITE + path, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} from ${path}`);
  return await r.json();
}

/** "The General (1926) Buster Keaton [HD]" is The General. */
function nameOf(title: string) {
  const short = title.replace(/\s*[([{].*$/, "").replace(/\s+[-–|:]?\s*(18|19)\d\d\b.*$/, "").trim();
  return short || title.trim();
}

async function films(more: string, count: number, not = ""): Promise<Card[]> {
  const q = new URLSearchParams({ q: FILMS + (more ? ` AND ${more}` : ""), rows: String(count * 2), page: "1", output: "json" });
  for (const f of ["identifier", "title", "year"]) q.append("fl[]", f);
  q.append("sort[]", "downloads desc");
  const docs = (await get("/advancedsearch.php?" + q)).response?.docs ?? [];
  // The same film is often there more than once: the most watched copy counts.
  const seen = new Set([not]), cards: Card[] = [];
  for (const d of docs) {
    const title = nameOf(one(d.title)), id = one(d.identifier);
    if (!id || !title || seen.has(title.toLowerCase()) || cards.length >= count) continue;
    seen.add(title.toLowerCase());
    cards.push(poster({ id, title, sub: one(d.year), art: `${SITE}/services/img/${encodeURIComponent(id)}`, web: `${SITE}/details/${encodeURIComponent(id)}` }));
  }
  return cards;
}

const plain = (html: string) =>
  html.replace(/<(br|\/p|\/div)[^>]*>/gi, "\n").replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/https?:\/\/\S+/g, "").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();

type File = { name: string; format?: string; length?: string; height?: string; private?: string };
/** "4680.5" or "1:18:00", in seconds. */
const seconds = (l?: string) => (l ?? "").split(":").reduce((sum, n) => sum * 60 + (parseFloat(n) || 0), 0);

/** The file to play: the longest part, then one a small box decodes easily, then the sharpest up to 1080 lines. */
function best(files: File[]): File | undefined {
  const good = (f: File) => /\.(mp4|m4v)$/i.test(f.name) ? 3 : /\.(mkv|ogv|mpe?g|avi)$/i.test(f.name) ? 1 : 0;
  const height = (f: File) => { const h = Number(f.height) || 1; return h > 1080 ? 1 / h : h; };
  const films = files.filter((f) => good(f) > 0 && f.private !== "true");
  const longest = Math.max(0, ...films.map((f) => seconds(f.length)));
  return films.filter((f) => longest === 0 || seconds(f.length) > longest * 0.9)
    .sort((a, b) => good(b) - good(a) || height(b) - height(a))[0];
}

app({
  home: async () => {
    const rows = await Promise.allSettled(ROWS.map(async ([title, more]): Promise<Row> => ({ title, items: await films(more, 20) })));
    const good = rows.flatMap((r) => r.status === "fulfilled" ? [r.value] : []);
    for (const r of rows) if (r.status === "rejected") console.log("a row is missing:", String(r.reason));
    if (!good.length) throw new Say("The Internet Archive doesn't answer right now.");
    return good;
  },

  search: (text) => {
    const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    return words.length ? films(words.map((w) => `(title:${w}* OR creator:${w}* OR subject:${w})`).join(" AND "), 30) : [];
  },

  open: async (id): Promise<Page> => {
    const { metadata: m, files } = await get("/metadata/" + encodeURIComponent(id));
    if (!m) throw new Say("This film isn't at the Internet Archive any more.");
    const title = nameOf(one(m.title)), year = one(m.year) || (/\d{4}/.exec(one(m.date))?.[0] ?? "");
    const minutes = Math.round(seconds(best(files ?? [])?.length) / 60);
    const length = minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : minutes > 0 ? `${minutes}m` : "";
    const by = one(m.director) || one(m.creator);
    const text = plain(all(m.description).join("\n"));
    const kind = /comedy|slapstick|horror|thriller|mystery|crime|adventure|western|drama|romance|fantasy|science fiction/i
      .exec(all(m.subject).join(" "))?.[0].toLowerCase();
    const like = await films(kind ? `subject:"${kind}"` : year ? `year:[${Number(year) - 2} TO ${Number(year) + 2}]` : "", 12, title.toLowerCase())
      .catch(() => []);
    return {
      title, text: text.length > 600 ? text.slice(0, 600).replace(/\s+\S*$/, "") + " …" : text,
      facts: [year, length, by.length < 60 ? by : ""].filter((f) => f),
      art: `${SITE}/services/img/${encodeURIComponent(id)}`, from: "the Internet Archive",
      rows: like.length ? [{ title: "More like this", items: like }] : [],
    };
  },

  play: async (id) => {
    const file = best((await get("/metadata/" + encodeURIComponent(id))).files ?? []);
    if (!file) throw new Say("There's nothing to play for this one.");
    return { url: `${SITE}/download/${encodeURIComponent(id)}/${file.name.split("/").map(encodeURIComponent).join("/")}` };
  },
});
```
<!-- /apps/old-films/main.ts -->

## A change to an app that's there

Raise `version`, run `check`, open a pull request. A change that needs more
`sites` is fine, but boxes that have the app ask their owner first.
