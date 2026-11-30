Picture a prompt change that looks harmless: one sentence asking a support assistant to be more concise. It ships on a Tuesday. By Thursday, refund answers have stopped citing the policy they are based on, because “concise” quietly beat “cite your source”. Nothing failed. No test went red, because no test could. The team finds out from a customer.

LLM features change constantly, and much of the change is not yours: prompts get tuned weekly, providers update models, retrieval indexes drift as content changes. GitHub’s Octoverse reported that by September 2026 [more than 40% of pull requests](https://github.blog/news-insights/octoverse/octoverse-commits-pushes-reach-new-highs-in-2026-as-developers-build-with-agents/) on the platform started from an agent’s first draft, so even the code around these features is changing faster than people can review it. In November, Gartner predicted that [70% of software engineering teams](https://www.gartner.com/en/newsroom/press-releases/2026-11-18-gartner-identifies-the-top-strategic-technology-trends-in-software-engineering-for-2026-and-beyond) will have adopted eval-driven development by 2028, up from under 20% today. The practice is simple to state: define the behaviour you want as a set of graded tasks before you change the system, and let those tasks decide whether a change ships.

## Tests for behaviour you cannot assert exactly

A unit test checks that `total(cart)` returns 42. An eval checks that the answer to “can I return opened headphones?” cites the returns policy, gets the 30-day window right and does not promise a refund the policy does not allow. There are many correct answers and no single string to compare against, so an eval has three parts: a task, the outcome you grade, and a grader that decides.

{% diagram name="evalLoop" caption="Failures from production become tasks; graders score every change; the regression suite gates the merge; production traces feed the next round. The loop is the practice, not any single eval." alt="A loop of five stages. Production traces and user reports feed a stage that turns real failures into tasks. Tasks pass to graders: code checks first, then a model judge, with humans calibrating the judge. A regression gate, which must stay near 100%, blocks merges, while a capability suite runs nightly to track progress. Changes that pass ship to production, which closes the loop back to traces." /%}

## Start from real failures

The best first eval set is the list of things that have already gone wrong. Anthropic’s guide to [evaluating agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) suggests starting with 20 to 50 simple tasks drawn from real failures, and that matches experience: a small set that reflects real traffic beats a large synthetic one that reflects what the team imagined.

- Pull tasks from support tickets, thumbs-down feedback and incident reviews. Each one is a case you know matters.
- Balance the set. For every task where the assistant should do something, such as issue a refund, include one where it should not.
- Write down what a correct outcome is before you look at any output, or you will grade towards whatever the model happened to say.
- Version the set with the code. An eval set that lives in a spreadsheet is out of date the week after it is written.

## Graders: code first, judges second

Graders come in three kinds, and they trade cost against nuance. Code checks are fast, cheap and reproducible, and brittle when there are many valid phrasings. Model-based judges handle nuance and are non-deterministic and need calibrating. Human review is the gold standard and does not scale. The rule that works: code wherever it can decide, a model judge only where it must, and humans to calibrate the judge rather than to grade every run.

```python
from dataclasses import dataclass

@dataclass
class Case:
    question: str
    must_cite: str          # policy id the answer has to reference
    allowed_refund: bool

def grade_code(case: Case, answer: Answer) -> list[str]:
    failures = []
    if case.must_cite not in answer.citations:
        failures.append(f"missing citation {case.must_cite}")
    if answer.issued_refund and not case.allowed_refund:
        failures.append("refund issued against policy")
    return failures

JUDGE_RUBRIC = """Does the answer state the return window exactly as the cited policy does?
Reply PASS, FAIL or UNKNOWN, then one sentence of evidence quoted from the answer."""

def grade(case: Case, answer: Answer) -> Verdict:
    failures = grade_code(case, answer)
    if failures:
        return Verdict.fail(failures)        # no judge call needed
    return judge(JUDGE_RUBRIC, case, answer)  # one dimension per judge
```

- Grade the outcome, not the path. Checking that the agent called tools in one exact order fails valid solutions and teaches nothing.
- Give judges an `UNKNOWN` exit. A judge forced to choose between pass and fail guesses, and guesses look like signal.
- One judge per dimension. A single prompt asked to score accuracy, tone and safety at once blurs all three.
- Calibrate each judge against a few dozen human-labelled answers, and recalibrate when you change the judge’s model.

## Capability evals and regression evals

The two kinds answer different questions. A capability eval asks what the system can do well and should start with a low pass rate, because it describes behaviour you have not built yet. A regression eval asks whether the system still does everything it used to and should sit near 100%. When a capability eval reaches a high pass rate, its tasks graduate into the regression suite.

That split is what makes evals usable in CI. The regression suite is small, stable and fast, and it blocks merges. The capability suite is larger, noisier and runs nightly, and it tells you whether you are getting closer to the next feature.

```yaml
evals:
  regression:
    suite: evals/regression        # graduated tasks, near-100% expected
    trials: 3
    gate: pass_pow_k >= 0.95       # every trial must pass on 95% of tasks
    on: pull_request
  capability:
    suite: evals/capability
    trials: 5
    report: pass_at_k              # tracked over time, never blocks
    on: schedule
model:
  id: pinned-model-2026-10-01      # upgrades are a change like any other
```

## Consistency is a number

A model that answers correctly three times in four is not 75% reliable to a customer who asks once and gets the wrong answer. Two measures separate the cases. pass@k is the chance that at least one of k attempts succeeds, which suits a tool where a developer can retry. pass^k is the chance that all k attempts succeed, which is what a customer-facing feature needs.

{% diagram name="passK" caption="At a 75% per-trial success rate, pass@k climbs towards 100% as k grows while pass^k collapses. Which one you report decides whether a feature looks ready." alt="A bar chart with three groups for k equal to 1, 3 and 10. In each group, one bar shows pass@k and one shows pass^k, for a per-trial success rate of 75%. At k equals 1, both are 75%. At k equals 3, pass@k is 98% and pass^k is 42%. At k equals 10, pass@k is nearly 100% and pass^k is 6%." /%}

Run every task several times and report pass^k for anything users see. A feature at 75% per trial passes all three of three trials only 42% of the time, and that is the number that predicts support tickets.

## Read the transcripts

Scores tell you something changed. Transcripts tell you what. The Anthropic guide is blunt about it: you will not know whether your graders work unless you read the transcripts and grades from many trials. Every failure should look fair, a real mistake by the system rather than a grader rejecting a valid answer.

A task that fails every trial is usually a broken task, not an incapable model. The same guide describes a benchmark score rising from 42% to 95% once grading bugs were fixed, with no change to the model at all. Budget time to read transcripts every week, especially after a model upgrade, when old graders meet new phrasing.

> An eval suite you never read is a random number generator with a dashboard.

## Production closes the loop

Offline evals cover the cases you thought of. Production shows you the rest. Sample real traces, route low-confidence answers and negative feedback to review, and turn each confirmed failure into a new task. Over time the eval set becomes a precise record of what your users actually ask, which no amount of up-front design produces.

## The trade-offs

- Evals cost money: every trial is a model call, and judges double it. Keep the gating suite small and run the large one on a schedule.
- Judges drift when their model changes. Pin the judge model and recalibrate on upgrade, or the bar moves without anyone noticing.
- A suite at 100% detects regressions and says nothing about progress. Keep adding capability tasks.
- Writing good tasks is slow, skilled work, and it competes with feature work for the same people.

## Lessons

- Specify behaviour as graded tasks before changing prompts, models or retrieval.
- Start with 20 to 50 tasks from real failures, balanced between should and should not.
- Use code graders wherever they can decide, and calibrated single-dimension judges where they cannot.
- Gate merges on a regression suite measured with pass^k, and track capability separately.
- Read transcripts every week, and feed production failures back into the set.
