# Handover: 50 to 100 apps for the reely store

You are starting in a new chat, and this page tells you what the owner wants
and how to work with him. How to make an app is in [AGENTS.md](AGENTS.md).
Read both before you do anything.

## What the owner asked for

- Make about 50 to 100 apps for reely's app store.
- Choose them from the best-selling and most downloaded apps in Google Play and
  Apple's App Store.
- When an app can't be made the way it is, make something similar.
- **First give him an overview of the apps you want to make. Don't build
  anything before he has said yes to it.**

## Know this before you choose

**The app kit can only make apps with something to watch.** An app answers
with rows of cards, and a card leads to a film or a sound that plays. It has no
screens or buttons of its own, nobody can sign in,
and `check` refuses an app without `play`. Most best-selling phone apps are
games, chat, tools and shops, so most of the charts don't fit as they are.

Put every app you look at in one of these three groups:

| Group | What it means | Examples of the kind |
|---|---|---|
| **A. Can be made now** | There is something to watch or listen to, and a free source that may be used | sports highlights, cooking, workouts, documentaries, nature, learning a language, videos for children |
| **B. Needs a bigger app kit** | It would suit a TV with a remote or a controller, but reely has to learn something first | puzzles and other simple games, a quiz, a timer, recipes to read |
| **C. Doesn't fit on a TV box** | It needs an account, a camera, a keyboard, payments or somebody's paid films | chat, banking, shops, photo editing, Netflix, a VPN |

For an app in group C, look for something similar that fits in A or B. If there
isn't anything sensible, leave it out and take the next one from the charts.

Group A alone probably won't give 50 good apps. Say so honestly in the
overview, and don't fill the list with apps that are the same idea with another
YouTube channel. Thirty good apps are better than a hundred that look alike.

## Step 1: the charts

Look the charts up, because they change every month. Use more than one source,
and take free and paid apps, and games as well. The owner lives in the
Netherlands, so look at the Dutch charts too when you can find them.

These were found on 26 December 2026. They were only seen as search results, so
open them and check them yourself:

- Appfigures, "The Most Downloaded and Highest Earning Apps", every month, both stores:
  <https://appfigures.com/resources/insights/most-downloaded-highest-earning-apps-may-2026>
- AppTweak, the most downloaded apps of 2025, both stores:
  <https://www.apptweak.com/en/reports/most-downloaded-apps-globally-android-ios?format=md>
- App Radar, the most downloaded apps in Google Play:
  <https://appradar.com/blog/most-downloaded-apps-in-google-play>
- Apple's biggest iPhone apps and games of 2026, free and paid:
  <https://www.cultofmac.com/news/popular-top-iphone-apps-games-2026>
- The 100 best-selling paid iPhone apps in the US:
  <https://m-s-y.com/en/app/ranking/top-paid-all-categories>

Write down the source and the date for every ranking you use. Never make up a
ranking or a number of downloads.

## Step 2: the overview

Give the owner one overview that he can read on his phone, and wait for his
answer. A table per group works well, with these columns:

| Column | What to write |
|---|---|
| Number | so that he can answer "leave out 7 and 12" |
| Our name | up to 16 characters, and our own |
| Inspired by | the phone app, and where it was in which chart |
| What it does on the TV | one ordinary sentence |
| Where it comes from | the website or the channel, and why it may be used |
| How sure | "tried", or "not tried yet" |

Below that, show:

- how many apps there are in each group, and which well-known apps you left out
  and why;
- which apps you'd make first (about ten), as a suggestion;
- what reely would have to learn for group B, and how many apps that gives.

Then ask one question: whether the list is good like this.

## Copying: what is fine and what isn't

Take the idea, and make the rest ourselves.

- **Fine:** the same purpose, the same kind of rows, the same rules for a puzzle.
- **Not fine:** the app's name, logo, icon, characters, texts, pictures, sounds or
  levels, or a tile that looks like theirs. A name like "Block Blast TV" is not
  ours to use. Use a name that says what it does.
- The owner wants no official logos in store apps. For a sport, the colours of
  the league are wanted.
- Show only what is free to show: a maker's own channel, open archives, public
  broadcasters that allow it, and work under an open licence. No pirated films,
  and no website that asks for an account or a key.
- Nothing for adults only, and no gambling.

## Step 3: build in groups of about ten

For each app:

1. `deno task new my-app`, then fill in `app.json` and `main.ts`.
2. Make its tile with `tools/icon.py` (how it works is at the top of the file).
   Every app gets a colour of its own. Look at all of them together with
   `python3 tools/icon.py --sheet apps overview.png`, and at a small size.
3. `deno task check apps/my-app` until it says "Ready to send in".
4. Look at what it shows with `deno task try`. Are the titles complete? Are the
   pictures right? Is there something new every time?

Then send the group in as one pull request, with only the folders of those apps
in it. GitHub runs every app and writes a report in the pull request. Show the
owner the tiles, one line per app and the result, and **merge only after he has
said yes**. Everything on `main` is signed and goes to every box by itself.

The table in README.md goes in afterwards, separately: a pull request with apps
in it may not change other files, and the check fails if it does.

## What you can and can't test

- **Your workspace probably can't reach the websites.** It usually gets to GitHub
  and to package registries only, so `check` fails there on an app that is
  fine. The check on the pull request does reach them. You can also try the
  code against a stand-in: see `REEL_APPS_SITE` in `tools/lib.ts`.
- Opening a website with your own search tools shows whether a source exists
  and what its answers look like. It doesn't prove that the app works.
- **Apps with YouTube aren't run by GitHub.** Their code is checked, but nothing
  is shown, because yt-dlp isn't there. Don't run yt-dlp on GitHub's computers:
  a safety check stopped that before, and the owner hasn't asked for it. He can
  try an app on his own computer with `deno task try apps/my-app`; that needs
  Deno and yt-dlp.
- Tell the owner for every app whether it was really tried, and where.

## Limits that you will run into

- An app names at most 10 websites. So one app can't play radio stations that are
  spread over hundreds of addresses.
- There are up to 20 rows of 60 cards. On a page, `text` holds 1200 characters.
- The name is up to 16 characters, and `about` up to 22.
- An app can remember 64 kB (`memory`), and people can follow channels in it.
- The oldest box is slow: a small Celeron. Films in H.264 up to 1080p.
- A sound file should play, but no app has done that yet. Try one before you plan
  ten of them.
- With many apps, "still working" (`.github/workflows/still-working.yml`) may take
  longer than its 30 minutes. Split it up when that happens.

## A bigger app kit (group B)

Games, a quiz and apps that remember something need new parts in reely itself:
the repository [TrisDel/reely](https://github.com/TrisDel/reely), `src/apps`,
`qml/Outside*.qml` and `apps/reely.ts`. Don't start on that by yourself:

1. Put it in the overview as a proposal, with what it would make possible.
2. If the owner wants it, make drawings of the screens first. He approves
   drawings before anything is built.
3. Another chat works on reely as well. Read `HANDOVER.md` in that repository,
   and agree with the owner who changes reely, so that the two of you don't
   change the same thing. The next free number for `"reely"` in `app.json` is 6.
   It is meant for pages to read, and 7 for apps that draw their own screen.
4. `reely.ts` here and `apps/reely.ts` there have to stay the same.
5. An app still gets no access to files, to other apps or to the home network.

## Working with the owner

- Write whole, natural sentences, the way people talk. He asked for that
  explicitly, and it counts for the texts in the apps too. No shorthand.
- Ask easy questions, one at a time. He often answers with "Yes" or "Go".
- Drawings or examples first, then building.
- Say what you haven't tested. Don't say that something works, is free or exists
  when you haven't seen it. Links go straight to the thing itself.
- No API keys, no accounts, no tracking.
- He only wants to do things on the TV or on his phone, not on a command line.
- This repository is public. Never put passwords, keys, names, addresses or
  anything else personal in it. Look at `git diff --cached` before every push.
- Apps come from this repository only, and only he approves them.

## Keep this up to date

Once he has approved the list, put it in `PLAN.md`, with a state for each app:
planned, made, sent in, in the store, or dropped with the reason. Then the next
chat can go on where you stopped.

## Where things are now

- **On hold:** the owner wants the store to be able to do more before the many apps
  are made. Ask him before you start.
- In the store: NBA, NFL, MLB, Old Films, YouTube and PeerTube. Don't make those again.
- Part of reely already: TV (Plex and Jellyfin), Music, Weather and Games (old
  consoles).
- On hold: an app for Hacker News videos (HackerTube). Leave it out.
- reely 0.43.0 takes apps with `"reely"` up to 5.
