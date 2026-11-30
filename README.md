# Intern

Intern is a desk for reading other people's trading scans. Tag each list with whose it is, keep them on the same day, and the desk shows the names they share: where the side and the levels agree, and where they split.

A single scan still gets a clean read. The comparison is the point.

## Run it

Requires Node 22 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Load the sample desk, or open a day and paste two scans.

Desks are stored in `data/intern-trader.db` on this machine. That folder is gitignored. Nothing here is an account system.

## Environment

Copy `.env.example` to `.env.local`. Never commit real keys.

| Variable | Required | Purpose |
| --- | --- | --- |
| `LLM_API_KEY` | No | Key for an OpenAI-compatible chat completions API. Empty uses the offline text parser. |
| `LLM_BASE_URL` | No | Defaults to `https://api.openai.com/v1`. |
| `LLM_MODEL` | No | Defaults to `gpt-4o-mini`. Use a vision-capable model if you paste screenshots. |
| `INTERN_TRADER_DB` | No | SQLite file. Defaults to `./data/intern-trader.db`. |
| `INTERN_TRADER_UPLOADS` | No | Folder for screenshots. Defaults to `./data/uploads`. |

Screenshots need `LLM_API_KEY`. Pasted text and fetched pages work without it. If a model call fails, text falls back to the offline parser and the source says so.

## Use the desk

1. Open a day.
2. For each person, enter a name or handle and add their scan as text, a link, or a screenshot. You can paste an image straight into the form.
3. Read **Where they overlap**. Each shared ticker has a stamp:
   - **Agree** — same directional side, and prices for the same role are close.
   - **Split** — one person is bullish and another is bearish.
   - **Levels differ** — same side, but a shared price role is more than about 5% apart.
   - **Watch only** — on more than one list, without a shared side.
4. Names only one person mentioned sit in the table under that. Themes group the book (semis, crypto, and so on).

The words under each name are the notes from that scan. The stamp compares side and price. It does not try to score whether two paragraphs are the same idea.

## CLI

The CLI uses the same database as the dev server. Add `--server http://localhost:3000` to call a running app instead. `--json` prints the desk for an agent. Errors go to stderr unless `--json` is set, in which case stdout is `{ "error": "..." }` and the exit code is 1.

```bash
npm run digest -- add --author @maya --date 2026-11-30 --text "NVDA long entry 142 stop 136 target 160"
npm run digest -- add --author @leo --date 2026-11-30 --text-file scan.txt
npm run digest -- add --author @priya --date 2026-11-30 --url https://example.com/scan
npm run digest -- add --author @maya --date 2026-11-30 --image ./shot.png
npm run digest -- show 2026-11-30
npm run digest -- show 2026-11-30 --json
npm run digest -- list
npm run digest -- sample --date 2026-11-30
npm run digest -- doctor
```

`--text-file -` reads stdin. `doctor` reports whether a model key is set. It does not print the key.

## HTTP API

The API is JSON. It is not authenticated. Run it locally.

`GET /api/health`

```json
{ "ok": true, "llm": false, "model": "gpt-4o-mini", "baseUrl": "https://api.openai.com/v1", "parser": "heuristic" }
```

`GET /api/days` — recent desks.

`GET /api/days/2026-11-30` — the day, every source, and the combined report. A date with no scans returns an empty report.

`POST /api/days/2026-11-30/sources`

```json
{ "author": "@maya", "text": "NVDA long entry 142 stop 136 target 160" }
```

Send exactly one of `text`, `url`, or `imageBase64` (with `imageMediaType`, for example `image/png`). The response is the updated desk plus `sourceId`.

`DELETE /api/days/2026-11-30/sources/<sourceId>` — removes that scan and returns the updated desk.

`DELETE /api/days/2026-11-30` — removes the day.

`POST /api/sample` with `{ "date": "2026-11-30" }` loads three fictional scans onto an empty day.

`GET /api/uploads/<sourceId>` — a stored screenshot.

An agent can shell out to the CLI, or POST the scan and read the report JSON. Overlap rows are `report.overlaps[]` with `agreement` of `agree`, `split`, `levels`, or `thin`.

## Tests

```bash
npm test
```

The tests cover the offline parser, the agree/split rules, URL fetching (including private-address refusal), the database, the HTTP handlers, and the CLI.

## Limits

- Pages that only draw their list in the browser, including a lot of TradingView and Finviz views, often return an empty shell. Paste the text or a screenshot.
- The offline parser wants tickers in caps or with a `$`, plus words like long, short, and watch, and prices written near the name. Prose without that shape needs a model.
- Two writeups join on the ticker symbol. "Meta Platforms" does not match `META` unless the symbol was in the scan.
- Do not put this server on the public internet as-is. Anyone who can reach it can read and write the desk.
