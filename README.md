<p align="center"><img src="apps/old-films/icon.png" alt="" width="180"> &nbsp; <img src="template/icon.png" alt="" width="180"></p>

<h1 align="center">Apps for reely</h1>

<p align="center">
  The apps you can add to <a href="https://github.com/TrisDel/reely">reely</a>, the calm TV box.<br>
  <b>Make one in an evening, or let an AI make it.</b>
</p>

---

An app for reely is one small file. It says what there is to watch; reely
draws the screens, handles the remote and plays the film. A working app is
about ten lines:

```ts
import { app, video } from "reely";

app({
  home: async () => [{ title: "New", items: [video({ id: "42", title: "Harbour at dawn" })] }],
  play: async (id) => ({ url: `https://films.example.org/${id}.mp4` }),
});
```

## 📺 The apps

| | App | What it shows |
|---|---|---|
| <img src="apps/nba/icon.png" width="78" alt=""> | **NBA** | Every game of the last few evenings in two or three minutes, without the score |
| <img src="apps/nfl/icon.png" width="78" alt=""> | **NFL** | The highlights of every game, week by week, without the score |
| <img src="apps/mlb/icon.png" width="78" alt=""> | **MLB** | Baseball: the highlights of every game, and in the winter the newest videos |
| <img src="apps/youtube/icon.png" width="78" alt=""> | **YouTube** | Search YouTube and follow channels, without an account |
| <img src="apps/peertube/icon.png" width="78" alt=""> | **PeerTube** | Videos from hundreds of free sites, without ads |
| <img src="apps/old-films/icon.png" width="78" alt=""> | **Old Films** | Films up to 1930 from the Internet Archive |
| <img src="apps/wiki-reader/icon.png" width="78" alt=""> | **Wiki Reader** | Wikipedia to read on the TV: today's article, the most read and this day in history |
| <img src="apps/radio/icon.png" width="78" alt=""> | **Radio** | Tens of thousands of stations from all over the world |
| <img src="apps/podcasts/icon.png" width="78" alt=""> | **Podcasts** | Find any podcast and listen to it, with the newest episode first |
| <img src="apps/memory/icon.png" width="78" alt=""> | **Memory** | The card game: find the pairs, with the remote or a game controller |
| <img src="apps/clocks/icon.png" width="78" alt=""> | **Clocks** | Four big clocks with the time in cities around the world |
| <img src="apps/earthquakes/icon.png" width="78" alt=""> | **Earthquakes** | The world's earthquakes of the past week, on a map and in a chart |
| <img src="apps/launches/icon.png" width="78" alt=""> | **Launches** | The next rocket launches, and a message just before one lifts off |

On your TV you'll find them on the Apps page, under **From the store** (you
need reely 0.38 or newer, 0.39.1 for the newest NBA and NFL, 0.40 for MLB, and 0.43 for
YouTube and PeerTube).

## ⭐ Quality comes first

The store is meant to stay small and good. **An app is only taken in when it's
genuinely useful or fun on a TV, and works well.** A hundred thin apps would
make reely worse, so an app that doesn't meet this is turned down, however
much work went into it. Before you send one in, check that:

- **it's worth having on a TV**: something people would choose to watch,
  read, hear or play from the sofa, not a website squeezed onto a screen;
- **it's easy with a remote**: a clear first page, few steps to what you
  want, and words that say what will happen;
- **it looks finished**: pictures that fit, no empty cards or rows, titles
  that read naturally, and texts written in whole sentences;
- **it keeps working**: it answers quickly, says in plain words when a site
  is down, and copes with odd answers instead of stopping;
- **it does one thing well** rather than many things halfway.

When it's close, you'll get notes on what to improve. When it isn't something
the store needs, you'll hear why.

## 🛠️ Make one

1. Install [Deno](https://deno.com), and fork this repository.
2. `deno task new my-app` makes a folder to start from.
3. `deno task try apps/my-app` shows what it does, without a TV.
4. `deno task check apps/my-app` says what still has to be fixed, and how.
5. Open a pull request.

**With an AI:** give it this repository and say what you'd like to watch.
Everything it has to know is on one page, [AGENTS.md](AGENTS.md), and it can
test its own work with `try` and `check`.

## ✅ What happens when you send one in

GitHub runs the app in the same way reely does, and writes a short report. It
says which websites the app connects to, whether its films can be opened, and
whether there's anything unusual in the code. After that, a person decides.
**Nothing gets into the store automatically.**

It has to be open source (any licence), and may only show what's free to
show. The rules are in [AGENTS.md](AGENTS.md#the-rules).

## 🔒 Is it safe to add an app?

- An app can **only connect to the websites it names**, and reely shows you
  which ones before you add it.
- It can't see your films, your files or anything else on your home network.
- A person looks at every app before it gets into the store.
- The list of apps is signed, so a box refuses an app that was changed
  afterwards.
- If an app turns out to be bad, we take it out of the store with a line in
  `pulled.json`. It then stops working on every box that has it.

Found something wrong with an app? [Open an issue](https://github.com/TrisDel/reely-apps/issues).

## Licences

Each app has its own licence, in its `app.json`. Everything else here (the
tools, the examples and `reely.ts`) is under the [MIT licence](LICENSE).
