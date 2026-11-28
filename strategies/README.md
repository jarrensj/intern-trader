# Strategies

One file per strategy. The agent only proposes trades that match a strategy in this folder.

## Adding a strategy

1. Copy `_template.md` to a new file named after the strategy, e.g. `pullback-to-50dma.md`.
2. Fill in every section. Use numbers, not adjectives: "−5% from entry", not "if it drops a lot".
3. Set the status:
   - `active`: the agent can propose real orders
   - `paper`: the agent logs what it would have done, but places no orders
   - `off`: ignored

New strategies start as `paper` until they've proven themselves.

<!-- TODO: add a CLAUDE.md that points the agent at this folder so it loads active and paper strategies on every scan. -->
