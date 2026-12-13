# Web 2050: Content Guide

How to add to the world. Everything is plain text in `content/`. Run `npm run build` after any change: it regenerates `dist/` and **fails with a clear message if any link is broken**.

```bash
npm run dev      # build, then serve at http://localhost:8050
```

**Publishing:** every push to `main` rebuilds the sites and publishes them to GitHub Pages (`.github/workflows/pages.yml`). Pages serves the project from a sub-folder, so that build sets `BASE_PATH=/web_2050`; local builds don't need it.

The story's source of truth is [story/bible (SPOILERS).md](<story/bible (SPOILERS).md>) (it gives away the whole plot): timeline, characters, what really happened, and the clue map. Check it before adding anything that touches the main plot. Never state the "real" answer outright.

## Cross-site links (work everywhere)

| Syntax | Goes to |
|---|---|
| `[[wiki:tharsis-2]]` or `[[wiki:tharsis-2\|custom text]]` | Commonpedia article |
| `[[post:p019]]` | Chorus post |
| `[[user:@mira.okafor]]` | Chorus profile |
| `[[file:f005]]` | Driftbox file |
| `[[tag:sol412]]` | Chorus hashtag page |
| `[[search:mass budget]]` | Seek results |

`|text` is optional on all of them. In Chorus posts, a plain `#hashtag` in the text is turned into a tag link automatically.

## Wiki article: `content/wiki/<slug>.md`

The file name is the URL slug.

```markdown
---
title: Ulysses Outpost
updated: 2050-01-14            # or "2050-01-14 18:20"
featured: true                  # optional: shown on the Commonpedia main page
categories: [Mars bases]
infobox:
  Type: Surface habitat
  Operator: "[[wiki:halcyon-aerospace|Halcyon]]"   # quote values with [[ ]], : or #
history:                        # optional: adds a "View history" page
  - time: 2050-03-12 23:48
    user: SteadyOrbit
    delta: "-341"
    summary: "rv: removing original research"
    tag: reverted               # optional label
    removed: "text that was taken out"   # optional, shown as a diff
    added: "text that was put in"        # optional
---
Body in Markdown: headings, **bold**, *italic*, lists, tables, > quotes, `code`.
```

## Chorus: `content/social/users.json` and `posts.json`

User:
```json
{ "handle": "orbitwatcher", "name": "orbitwatcher", "bio": "…", "color": "#2f8f83",
  "joined": "2040-02-29", "location": "…", "verified": false }
```

Post. Only `id`, `author`, `time` and `text` are required:
```json
{ "id": "p042", "author": "mira.okafor", "time": "2050-03-14 08:00",
  "text": "Post text. #sol412",
  "replyTo": "p041",
  "edited": "2050-03-14 08:04", "previousText": "what it said before the edit",
  "deleted": "author" }
```
- `replyTo` makes it a reply, and threads nest.
- `edited` with `previousText` shows "edited · show earlier version". Use `"edited": true` for a bare "edited" marker.
- `deleted`: `"author"` or `"moderator"` shows `[removed by …]`. The text is hidden and **not searchable**, but replies stay visible, so let other people's replies hint at what was said.
- Keep ids unique. The next free id is `p042`.

## Driftbox file: `content/files/<id>.md`

```markdown
---
id: f011
filename: something_official.pdf
uploader: jmd              # a Chorus handle links the two; "anonymous" is fine
size: 212 KB
date: 2050-03-01 12:00
style: memo                # memo | log | transcript | (blank = plain document)
description: One line shown in listings and search.
---
The document itself, in Markdown. Use a ``` block for logs and raw data.
```
The next free id is `f011`.

## Search

Seek indexes every article, every post that isn't deleted, and every file, all at build time. There's nothing to update by hand.

## Writing checklist

- Every new clue should be reachable by **at least two routes** (a link plus a searchable word). Add it to the clue map in the bible.
- Wiki: neutral and dry, with sources cited as `[[file:…]]` / `[[post:…]]`.
- Chorus: short and human. Not every post is plot.
- Driftbox: feels like a real document, with reference numbers and boilerplate.
- In-world "today" is **14 March 2050** (`src/config.js`). Don't date anything later.
- No real people, companies, agencies or missions.
