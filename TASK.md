# Your task: should we ship prompt v2?

Product wants to switch from `shared/prompts/system.v1.md` to `system.v2.md` because the answers "look much better".

The eval runner prints outputs but scores nothing. Add scoring so we can decide based on evidence:

- a pass/fail result with a reason for each case,
- results by category,
- a comparison against `shared/evals/baseline.json` that exits non-zero when the change shouldn't ship.

Then run v1 and v2 and tell us:

1. Would you ship v2? Why or why not?
2. What would you monitor after release?
3. A short message (a few lines) to the product manager explaining your call.

## How the session works

- **First 10 minutes: plan out loud.** Before you type or open an AI tool, tell us how you read the task, how you'll break it down, and where you expect problems.
- **Then build.** Use any AI tool you like, with your screen shared. Think out loud.
- **Things may change.** The panel may bring new information part-way through, as happens in real work.
- **Ask us.** Some product and compliance facts are not written down here. If you need to know something to decide, ask the panel.

Later in the session we'll discuss how you'd take this service to production. No preparation is needed for that.
