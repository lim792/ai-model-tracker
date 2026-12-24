# AI Model Tracker

A public catalogue of new AI model releases across text, voice, image and video, with prices, context windows and other published specs. A daily Grok Bot routine researches official sources and appends rows to `data/models.json`. This repository is the static site and RSS feed that display those rows.

- Live site: [https://lim792.github.io/ai-model-tracker/](https://lim792.github.io/ai-model-tracker/)
- RSS feed: [https://lim792.github.io/ai-model-tracker/feed.xml](https://lim792.github.io/ai-model-tracker/feed.xml)

The site is plain HTML, CSS and JavaScript. It needs no build step and no backend. GitHub Pages should serve the `main` branch from the repository root. There are no API keys in this project. The visual design follows the shared light-mode system in [`docs/DESIGN.md`](docs/DESIGN.md).

Until the first real rows arrive, `data/models.json` is an empty array. The site then shows fictional Example Lab models from `data/demo-models.json` and a clear **Example data** banner.

## How Grok is used

| Role | What Grok does |
| --- | --- |
| Daily routine | A Grok Bot routine, kept outside this site’s code, uses live X search and web research to find official announcements from the last ~24 hours, extract published specs and prices, append new models to `data/models.json`, and update `data/status.json`. |
| Site | The tracker interface, data files, RSS builder and documentation were built with Grok Build. |

The reusable routine prompt lives in [`prompts/model-tracker-routine.md`](prompts/model-tracker-routine.md).

## Architecture

```mermaid
flowchart LR
  labs[Official lab blogs and X accounts]
  routine[Daily Grok Bot routine]
  models[data/models.json]
  status[data/status.json]
  site[Static site on GitHub Pages]
  action[GitHub Actions]
  feed[feed.xml]

  labs --> routine
  routine --> models
  routine --> status
  models --> site
  status --> site
  models --> action
  action --> feed
  feed --> readers[RSS readers]
  site --> visitors[Visitors]
```

1. The routine searches official sources and writes catalogue files.
2. GitHub Pages serves `index.html`, which reads `data/models.json` and `data/status.json` in the browser.
3. A push to `main` that changes `data/models.json` runs `scripts/build-feed.mjs` and commits `feed.xml` when the feed changed.

## Data fields

Each model in `data/models.json` uses this contract:

| Field | Meaning |
| --- | --- |
| `id` | Stable slug, `maker-model-slug` |
| `name` | Official model name |
| `maker` | Releasing lab or company |
| `type` | `Text`, `Voice`, `Image`, `Video` or `Multimodal` |
| `release_date` | `YYYY-MM-DD` |
| `summary` | One plain sentence in British English |
| `openness` | `Open weights` or `Closed` |
| `licence` | Licence name, or `null` |
| `parameters` | Published parameter count, or `null` |
| `inputs` / `outputs` | Any of `text`, `image`, `audio`, `video` |
| `context_window_tokens` | Context window in tokens, or `null` |
| `max_output_tokens` | Maximum output tokens, or `null` |
| `pricing` | Object with `unit`, `input_usd`, `output_usd` and `notes`, or `null` |
| `availability` | For example `API`, `App`, `Open weights download` |
| `source_url` | Official announcement |
| `pricing_source_url` | Official pricing page, or `null` |
| `added` | Date the row was added, `YYYY-MM-DD` |

`data/status.json` stores `last_checked` and `items_added` for the latest daily run. Full rules are in [`data/README.md`](data/README.md).

## Methodology

- Specs and prices come from official sources only: announcements, documentation, model cards and pricing pages.
- If a figure is not published, the field is `null`. The site shows **Not published**.
- There is one entry per distinct model, not per minor variant, unless that variant is priced differently or sold as a separate product.
- Summaries are one plain sentence in British English.
- Demo rows are fictional. Their names start with `Example`, the maker is `Example Lab`, and links use `example.com`.

## Corrections

If a row is wrong, open a GitHub issue with the model `id`, the field, the official source URL and the corrected value. Unpublished figures should stay `null`.

## Run locally

From the repository root:

```bash
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

To rebuild the RSS feed after editing `data/models.json`:

```bash
node scripts/build-feed.mjs
```

Node.js is required only for that feed script. The website itself has no build step.

## Reuse the routine prompt

Copy [`prompts/model-tracker-routine.md`](prompts/model-tracker-routine.md) into a daily Grok Bot routine. The prompt tells the routine to search official X accounts and blogs, record only published values, commit every day, and update `data/status.json` even when nothing new appears.

## Licence

This project is released under the [MIT Licence](LICENSE). Copyright lim792.
