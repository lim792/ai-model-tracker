# Data files

This folder holds the public catalogue that the static site and RSS feed read. A daily Grok Bot routine (outside this repository) is expected to keep `models.json` and `status.json` up to date.

## Files

| File | Role |
| --- | --- |
| `models.json` | Live catalogue. Starts as `[]`. The site and `feed.xml` use this file. |
| `status.json` | Last successful check and how many models that check added. |
| `demo-models.json` | Fictional sample rows. The site shows these only when `models.json` is empty. |
| `README.md` | This schema note. |

## `models.json` schema

`models.json` is a JSON array. Each item is one distinct model:

```json
{
  "id": "maker-model-slug",
  "name": "Model name",
  "maker": "Lab name",
  "type": "Text",
  "release_date": "YYYY-MM-DD",
  "summary": "One plain sentence in British English.",
  "openness": "Closed",
  "licence": null,
  "parameters": null,
  "inputs": ["text"],
  "outputs": ["text"],
  "context_window_tokens": null,
  "max_output_tokens": null,
  "pricing": {
    "unit": "per 1M tokens",
    "input_usd": null,
    "output_usd": null,
    "notes": null
  },
  "availability": ["API"],
  "source_url": "https://example.com/official-announcement",
  "pricing_source_url": null,
  "added": "YYYY-MM-DD"
}
```

### Field rules

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Stable slug: maker and model, lowercase, hyphenated. Example: `openai-gpt-example`. |
| `name` | string | Official model name. |
| `maker` | string | Lab or company that released the model. |
| `type` | string | One of `Text`, `Voice`, `Image`, `Video`, `Multimodal`. |
| `release_date` | string | Official release date, `YYYY-MM-DD`. |
| `summary` | string | One plain sentence in British English. No marketing slogans. |
| `openness` | string | `Open weights` or `Closed`. |
| `licence` | string or null | Licence name when published. |
| `parameters` | string or null | Parameter count as published, for example `70B`. |
| `inputs` | array | Zero or more of `text`, `image`, `audio`, `video`. |
| `outputs` | array | Zero or more of `text`, `image`, `audio`, `video`. |
| `context_window_tokens` | number or null | Context window in tokens, when published. |
| `max_output_tokens` | number or null | Maximum output tokens, when published. |
| `pricing` | object or null | `null` when no official price is published. |
| `pricing.unit` | string | For example `per 1M tokens`, `per image`, `per second of video`, `per minute of audio`, `per 1M characters`. |
| `pricing.input_usd` | number or null | Input price in US dollars. |
| `pricing.output_usd` | number or null | Output price in US dollars. |
| `pricing.notes` | string or null | Short official caveats, such as batch discounts. |
| `availability` | array | For example `API`, `App`, `Open weights download`. |
| `source_url` | string | Official announcement URL. |
| `pricing_source_url` | string or null | Official pricing page, when one exists. |
| `added` | string | Date the row was added to this file, `YYYY-MM-DD`. |

Unknown values **must** be `null`. Do not guess, estimate, or fill gaps from third-party blogs, leak posts, or model cards that the maker has not published.

## `status.json` schema

```json
{
  "last_checked": null,
  "items_added": 0
}
```

- `last_checked`: ISO 8601 timestamp of the latest successful check, or `null` before the first run.
- `items_added`: number of new models appended during that latest check. Use `0` when nothing new was found.

## Catalogue rules

1. **Official sources only** for specifications and prices. Prefer the maker’s announcement, documentation, model card, or pricing page.
2. **`null` when not published.** Leave a field empty rather than inferring it.
3. **One entry per distinct model**, not per minor variant, unless the variant is priced differently or is presented as a separate product.
4. **Newest checks append**; do not rewrite history except to correct a documented error.
5. **No API keys** belong in these files or anywhere else in the repository.
6. **Demo data stays fictional.** Names start with `Example`, the maker is `Example Lab`, and URLs use `example.com`.

## Corrections

If a row is wrong or incomplete, open a GitHub issue on this repository with the model `id`, the field, the official source URL, and the corrected value. Do not send unpublished figures.
