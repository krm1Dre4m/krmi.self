# krmi.self

A little corner of the internet for things I want to remember.

Mostly journal entries, songs I like, and photographs from ordinary days. Nothing particularly grand, just a place to keep them.

[Visit the site](https://krm1dre4m.github.io/krmi.self/)

## About the site

It's built with plain HTML, CSS, and JavaScript and hosted on GitHub Pages. No framework, dependencies, or build step.

## Running it locally

```sh
git clone https://github.com/krm1Dre4m/krmi.self.git
cd krmi.self
python -m http.server 8000
```

Open [localhost:8000](http://localhost:8000).

## Updating content

- Journal entries and their soundtracks live in `data/posts.js`.
- Songs and genres live in `data/collections.js`.
- Photos go in `assets/`. Journal photos appear in the gallery automatically.

Use unique post IDs and dates in `DD-MM-YYYY` format. An optional `time` field orders entries from the same day.

The existing entries serve as examples of the supported writing and photo formats. Spoiler-style censorship is visual only; the underlying text is still public.

## Tests

```sh
node --test tests/*.test.cjs
```

Requires Node.js 22 or newer.
