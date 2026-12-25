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
| <img src="apps/old-films/icon.png" width="78" alt=""> | **Old Films** | Films up to 1930 from the Internet Archive |

> [!NOTE]
> The store page in reely itself is being built. Until it's there, this is
> where apps are made and checked, and Old Films comes along with reely.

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

GitHub runs the app the way reely does and writes down what it found: which
websites it reaches, whether its films really open, and anything odd in the
code. Then a person looks at it. **Nothing gets in by itself.**

It has to be open source (any licence), and may only show what's free to
show. The rules are in [AGENTS.md](AGENTS.md#the-rules).

## 🔒 Is it safe to add an app?

- An app reaches **only the websites it names**, and reely shows those before
  you add it.
- It can't see your films, your files or anything else at home.
- Every app here was looked at by a person.

And once the store page is there:

- The list is signed: a box refuses an app that was changed afterwards.
- An app that turns out to be bad is taken back with a line in
  `pulled.json`, and stops on every box that has it.

Found something wrong with an app? [Open an issue](https://github.com/TrisDel/reely-apps/issues).

## Licences

Each app has its own licence, in its `app.json`. Everything else here (the
tools, the examples and `reely.ts`) is under the [MIT licence](LICENSE).
