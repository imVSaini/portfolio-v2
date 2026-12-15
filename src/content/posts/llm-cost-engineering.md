The first bill for an LLM feature is small enough to ignore. The tenth is a meeting. Nothing broke in between: usage grew, conversations got longer, someone added three tools to the prompt, and an agent loop started taking twelve steps where it used to take four.

Most advice about this is “use a cheaper model”. That is one lever out of five, and rarely the first one to pull. I track LLM spend per tenant on an AI chatbot I built, and I treat cost as an architectural property. It is decided by what you send, in what order, how often and who is allowed to. This post covers those decisions, with prices checked on 15 December 2026. They will change; the arithmetic will not.

## Price the outcome

Cost per token is a supplier’s number. The [FinOps Foundation’s guidance](https://www.finops.org/wg/finops-for-ai-overview/) puts the alternative in one line: “Measure the use case, not the token.” Its metric is the total cost of all runs divided by the runs that met the quality bar.

The difference matters as soon as you compare models. A call at $0.002 that succeeds 60% of the time costs $0.0033 per success before anyone deals with the failures. If each failure then sends a customer to a person, the call price is a rounding error. Without [an eval that defines success](/blog/eval-driven-development-for-llm-features), you cannot compute the denominator, and every cost decision is a guess about quality.

Tokens are not a stable unit either. Anthropic’s [pricing page](https://platform.claude.com/docs/en/about-claude/pricing) notes that its newer tokenizer produces roughly 30% more tokens for the same text than older models did. Compare the cost of the same task, never the price per million.

## Where the tokens go

Each request resends everything: the system prompt, the tool definitions, the retrieved context and the whole conversation so far. The user’s question is usually the smallest part.

Loops make it worse, because the history grows with every step. If each step of an agent adds 2,000 tokens, a 20-step run does not send 40,000 input tokens. It sends 2,000 + 4,000 + … + 40,000, which is 420,000. Double the steps and the input roughly quadruples.

That gives an order of attack: cap the steps, trim what each step adds, then make the repeated part cheap. Returning 200 rows from a tool when the model needs five is a cost bug that is paid again on every later step.

## Caching is a layout problem

Providers store the processed form of a prompt’s beginning and charge much less to reuse it. The match is on an exact prefix. One changed character invalidates everything after it, so the order of the prompt decides whether caching works at all.

{% diagram name="promptPrefix" caption="Stable parts first, changing parts last. A timestamp at the top of the system prompt changes the prefix on every request, so nothing below it is ever reused." alt="Two stacked prompts side by side. On the left, labelled cacheable, the order is tools, system prompt, tenant context, conversation, then the new message. A bracket marks everything above the new message as read from cache. On the right, labelled never cached, a timestamp sits at the top above the same blocks, and a red marker shows that everything below it is processed at full price on each request." /%}

- Put tool definitions first, then the system prompt, then per-tenant context, then history, then the new message. Anthropic’s cache follows exactly that hierarchy: [changing a tool invalidates everything](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) after it.
- Keep the date, the request ID and the user’s name out of the top. They belong in the last message.
- Serialise deterministically. Tools built from an unordered set, or JSON with shifting key order, produce a different prefix from identical data.
- Do not add and remove tools mid-conversation. [OpenAI’s guide](https://developers.openai.com/api/docs/guides/prompt-caching) suggests keeping the list stable and restricting it with `allowed_tools`.
- Watch context compaction. Summarising the history saves tokens and resets the cache, so do it rarely and in large steps.

## When caching costs more

On several current models, writing to the cache costs more than not caching. The break-even point is easy to work out and almost nobody does.

Take Claude Sonnet 5.5 at $2 per million input tokens. A write that lives for five minutes costs 1.25 times the input price, and a read costs 0.05 times. With a hit rate of `h`, the cached prefix is cheaper when `0.05h + 1.25(1 − h) < 1`, which is any hit rate above about 21%. The one-hour option costs twice the input price to write, and needs about 51%.

For a 20,000-token prefix, 500 new tokens and a 400-token answer, the whole request costs about $0.045 without the cache and $0.007 on a hit. On a miss that writes, it is $0.055.

- Steady traffic on a shared prompt clears those thresholds easily. A tenant who sends one message an hour does not.
- A prompt below the minimum size is simply not cached, with no error. The minimum varies by model.
- Parallel requests all miss until the first one starts responding. Warm the cache with one call before fanning out.
- The rules move. OpenAI charges 1.25 times input for writes from GPT-5.6 onwards, and [Google’s documentation](https://aistudio.google.com/docs/caching) says Gemini 4 will start charging for writes on 12 January 2027.

Log the real numbers, because the estimate and the bill will differ. In Anthropic’s API, `input_tokens` counts only the tokens after the last cache breakpoint. A dashboard that reads that field alone will under-report badly.

```python
from decimal import Decimal

# USD per million tokens, checked 2026-12-15. Load from config, not code.
PRICES = {
    "claude-sonnet-5-5": {
        "input": Decimal("2.00"),
        "cache_write": Decimal("2.50"),  # five-minute lifetime
        "cache_read": Decimal("0.10"),
        "output": Decimal("10.00"),
    },
}


def cost_usd(model: str, usage) -> Decimal:
    price = PRICES[model]  # an unknown model should fail, not cost zero
    total = (
        usage.input_tokens * price["input"]
        + (usage.cache_creation_input_tokens or 0) * price["cache_write"]
        + (usage.cache_read_input_tokens or 0) * price["cache_read"]
        + usage.output_tokens * price["output"]
    )
    return total / 1_000_000
```

## Route by task, not by hope

The November [Technology Radar](https://www.thoughtworks.com/radar) puts “Blanket frontier model usage” in its Caution ring. The fix is to choose a model per task, and there are three ways to do it.

- **Static routing.** Classification goes to a small model, drafting to a large one, set in config. It is predictable, testable and where nearly everyone should stop.
- **Escalation.** Try the small model, check the result, retry on the large one. It works only when checking is cheap and reliable: a schema, a test, a lookup. You pay for both calls on every escalation, so a high escalation rate costs more than starting large.
- **A learned router.** A model picks the model. It adds latency, a new failure mode and something else to evaluate. It needs a great deal of traffic to pay for itself.

Two costs get missed. Caches belong to a model, so switching mid-conversation throws the prefix away. And each route needs its own eval run when a provider ships a new version, so five models is five times the regression work.

## Take the batch discount

Anything nobody is waiting for should not run at interactive prices. [Anthropic](https://platform.claude.com/docs/en/build-with-claude/batch-processing) and [OpenAI](https://developers.openai.com/api/docs/guides/batch) both charge half for batch jobs that finish within 24 hours. Anthropic says the discount combines with caching and suggests the one-hour lifetime for it, with hits on a best-effort basis.

Nightly summaries, re-embedding, document backfills and eval runs are the usual candidates. The work is in the plumbing: results arrive out of order, so match them on your own ID, and a batch can expire half finished, so each item has to be safe to retry.

## Budgets that stop things

A dashboard tells you about yesterday. A runaway loop spends money now, so the limit has to be in the request path.

{% diagram name="llmGateway" caption="Every call passes one gateway. It reserves the worst case against the tenant’s budget before the call and settles the real cost afterwards, so parallel requests cannot all slip under the limit." alt="Features and agents on the left call an LLM gateway in the middle. The gateway performs four steps in order: reserve budget, pick model, call provider, settle cost. An arrow leads right to model providers. Below, a ledger stores the settled cost per tenant, feature and run. A dashed red arrow from the reserve step leads to a box labelled over budget: smaller model, queue or a clear refusal." /%}

- **Reserve, then settle.** Checking the balance before a call and charging after it lets twenty parallel requests all pass. Reserve the maximum, using the input size and the output cap, and refund the difference.
- **Limit the run as well as the month.** A cap on steps, tokens and cost per run is what stops a loop at two dollars instead of two thousand.
- **Attribute at the call.** Record tenant, feature, model and prompt version on every request. You cannot add them later, and “which feature is this?” is the first question anyone asks.
- **Decide what happens at the limit.** A smaller model, a queue or an honest refusal are all fine. A generic 500 is not. This is [graceful degradation](/blog/graceful-degradation-under-load) with money as the scarce resource.

Retries belong in here too. A client that retries three times inside a job that retries three times can pay for nine calls to produce one error.

> Cheap tokens do not make a cheap feature. A short prompt, a stable prefix and a loop that knows when to stop do.

## When not to bother

- Under a few hundred dollars a month, engineering time costs more than the tokens. Set a provider spend limit, log usage and move on.
- Before the feature works, optimise for quality. Cost work on a feature nobody keeps is waste twice over.
- Caching whole answers by similarity is tempting and risky. Two questions can be close in meaning with different correct answers, and a cache shared across tenants can leak one customer’s data to another. Reuse prefixes first.

## Lessons

- Track cost per successful outcome, split by tenant and feature, from the first release.
- Order prompts from most to least stable, and test that the prefix is byte-identical between requests.
- Work out your break-even hit rate before turning caching on, then watch the real one.
- Route statically, batch everything that can wait and evaluate each route.
- Enforce budgets before the call, per run and per tenant.
