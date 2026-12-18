# Bump

**Upgrade your whole stack without reading the release notes yourself.**

| 767 | 806K | 1 | 64 of 68 |
|---|---|---|---|
| versions of official release notes, 9 libraries | tokens of notes on file | Savant request per plan, up to 1.2M tokens | plan steps verified word for word across 5 saved plans |

Pick the libraries you run, the versions you're on and the versions you want, or paste your `requirements.txt`, `pyproject.toml` or `package.json` and Bump fills them in (the file is read in your browser and never uploaded). Bump sends every release note in between, for every library at once, to **SubQ Savant in a single request**. It gets back an ordered upgrade checklist. Every step carries the exact line from the official notes, and Bump checks that line word for word and confirms it belongs to the exact release version before showing it.

Live site: https://bump-savant.vercel.app
Built for SubQ Contextmaxxing, **Best Document Intelligence ($5,000 prize)**.

**Project owner and competition entrant:** Fawaz Ibrahim.

Demo video (1:57, with narration): [docs/demo.mp4](docs/demo.mp4)

![Bump home](docs/img/home.png)

**X entry post:** [View the original SubQ competition post](https://x.com/fawaztechyt_/status/2133708990928629823).


## The problem

Upgrading a real project means reading the release notes for every version you skip, for every library you use. Going from Django 3.2 to 5.2 on Python 3.9 to 3.13 is 117 sets of release notes, about 146K tokens. Nobody reads all of that, so upgrades break on the one line people missed.

The worst breaks happen **where libraries meet**:
- FastAPI only supports Pydantic v2 from 0.100 on.
- Django 5.0 drops Python 3.8 and 3.9.
- pandas 2.x raises its NumPy floor.

These links are scattered across different libraries' notes, so you only catch them if you read everything.

## How Bump solves it

**Savant integration:** The app calls `https://api.subq.ai/v1/responses` with `subq-savant-1.4`. For each upgrade plan, it sends the release notes for every selected library and every version in the requested range together in one request, up to 1.2M tokens.

1. **We hold the real notes.** `pipeline/fetch_notes.py` pulls the official release notes for 767 versions of 9 libraries (Python, Django, pandas, NumPy, React, Pydantic, Flask, FastAPI, SQLAlchemy) straight from each project's docs, about 806K tokens in all.
2. **Savant reads the whole range at once.** Bump selects every version after "you run" up to and including "upgrade to", for every library in your stack, and sends all of it in one Savant request (up to 1.2M tokens). Because Savant sees every library side by side, it can order the steps so one upgrade waits for another.
3. **Every quote is checked.** Each step must quote the notes it came from. `api/plan.js` searches that exact library's notes for the quote, after normalising whitespace and markdown. If it isn't found word for word, the step is dropped and the page says how many were dropped.

![A plan](docs/img/plan.png)

## Why this needs Savant's long context

The checklist's order comes from reading all the libraries together. Savant takes a stack's full range in one go, so nothing gets cut out.

## What we tested

We checked whether one big read actually beats asking Savant about each library separately. For three saved stacks we ran each library on its own, giving it only its own notes but telling it about the rest of the stack (`pipeline/pieces.js`, results in `data/experiments/pieces.json`).

| Stack | One request | One library at a time |
|---|---|---|
| Django + Python | 10 steps, one list | 15 + 14 = 29 steps, two lists |
| Pydantic + FastAPI | 14 steps, one list | 15 + 13 = 28 steps, two lists |
| SQLAlchemy + Flask | 14 steps, one list | 14 + 15 = 29 steps, two lists |

Honest result: the per-library runs found the big cross-library rules too (for example "move to Python 3.13 only once Django is at 5.1.3"), because the notes mention them. One even caught something the single read left out: Pydantic 2.1.0 breaks FastAPI. What they don't give you is a plan. You get two long lists that repeat each other (the `BaseSettings` move shows up in both Pydantic and FastAPI lists), with no shared order, and you merge them yourself. The single read gives you one short checklist in the order to do it.

## Under the hood

![Under the hood](docs/img/hood.png)

The site shows the whole pipeline with real numbers: how much of each library's notes we hold, and how long each saved plan took. One thing we learned is that answer time barely depends on input size. React 17 → 19 was 18K tokens and took 147 s, while Django + Python was 146K tokens and took 88 s. The wait is Savant thinking, not reading.

## Results from the saved plans

| Stack | Notes read | Time | Steps | Quotes dropped |
|---|---|---|---|---|
| Django 3.2 → 5.2 on Python 3.9 → 3.13 | 117 versions, 146K tokens | 88 s | 10 | 0 |
| pandas 1.5 → 2.2 with NumPy 1.24 → 2.1 | 29 versions, 88K tokens | 137 s | 15 | 0 |
| Pydantic v1 → v2 with FastAPI 0.95 → 0.115 | 113 versions, 60K tokens | 123 s | 14 | 0 |
| SQLAlchemy 1.4 → 2.0 with Flask 2.2 → 3.1 | 105 versions, 108K tokens | 87 s | 14 | 0 |
| React 17 → 19 | 6 versions, 18K tokens | 147 s | 11 | 4 |

The React run shows the check working: Savant gave 15 steps, 4 quotes weren't found word for word in the notes, and those steps were removed.

## Try it

- **Saved plans** load instantly on the site.
- **Live runs** take about 1 to 3 minutes. Most of that is Savant thinking, not reading.
- **Production spot-check (18 Dec 2026):** Pydantic 1.10.0 → 2.10.6 sent 33,793 tokens covering 78 release-note versions. Savant returned 15 migration steps in 143 seconds; every displayed quote matched the exact library and release version, with zero rejected steps. This is one measured run, not a latency guarantee.
- Each visitor gets a few live runs per hour. The server holds the SubQ key, so nobody has to bring one.

![Mobile](docs/img/mobile.png)

## Run it yourself

```bash
pip install requests packaging
python pipeline/fetch_notes.py      # fetch and clean release notes into data/libs/
python pipeline/build_site.py       # build site/index.html
```

Deploy on Vercel with `SUBQ_API_KEY` set. `api/plan.js` is a plain Node function with no dependencies. To rebuild the saved plans, run the function locally on port 8797 and run `python pipeline/make_examples.py`.

## Files

- `api/plan.js`: picks the notes, makes one Savant request (streamed), checks quotes, streams NDJSON back with keep-alives.
- `pipeline/fetch_notes.py`: fetches official release notes per version.
- `pipeline/build_site.py`: injects the library and version lists into the page.
- `pipeline/make_examples.py`: builds the saved plans in `site/examples.json`.
- `site/`: the static page.

Built for SubQ's Contextmaxxing competition, on `subq-savant-1.4`.

## Tests

```bash
node --test tests/quote-verification.test.js
```

## AI assistance

AI tools were used to assist with parts of the implementation, debugging and documentation. The project direction and final submission are by Fawaz Ibrahim.
