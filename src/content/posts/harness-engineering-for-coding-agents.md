Two teams use the same coding agent on the same model. One merges its work with a light review. The other rewrites half of it. The difference is rarely the prompt. It is what surrounds the agent: what it can find out, what it can run, and what tells it that it is wrong.

That surrounding has a name now. Birgitta Böckeler’s [article on Martin Fowler’s site](https://martinfowler.com/articles/harness-engineering.html) describes the harness as everything in an agent except the model. The [November Technology Radar](https://www.thoughtworks.com/radar) made “Harness engineering at scale” one of its four themes. For a tech lead this is good news, because the model is not yours to improve and the harness is.

## Guides and sensors

Böckeler splits the harness in two, and the split is the most useful idea in the field. **Guides** act before the agent does: instructions, conventions, examples, a script that scaffolds a module. **Sensors** act after it: a compiler, a test, a linter, a reviewer.

A second axis is how each one works. Computational controls are deterministic and fast, such as a type checker. Inferential ones use a model, such as an AI reviewer. They cost more and they can be wrong.

{% diagram name="harnessLoop" caption="Guides steer before the agent acts; sensors correct it afterwards. Every failure that reaches a person should end up as a change to one side or the other." alt="In the centre, a coding agent. On the left, a column of guides, containing a short AGENTS.md, scaffolds and examples, feeds into the agent. On the right, a column of sensors, containing types and lint, tests and an AI review, receives the agent’s changes. A dashed red line returns from the sensors to the agent, labelled fix and retry. From the sensors, changes that pass go down to a human review box. A dashed line from human review returns to the guides, labelled a repeated comment becomes a rule." /%}

Most teams start with guides because writing a Markdown file is easy. I would start with sensors. An instruction is a request. A failing check is a fact, and the agent will keep working until it goes away.

## Keep AGENTS.md short

The common advice is to generate a context file and let it grow. The evidence is against it. [A study from ETH Zurich and LogicStar](https://arxiv.org/abs/2602.11988), revised in September, tested repository context files across several agents. It found that they do not generally improve task success, while raising inference cost by over 20% on average.

- Files written by developers did better than generated ones. The authors suggest leaving generated files out for now.
- Repository overviews, which are popular and recommended by vendors, did not help. An agent can list a directory.
- Agents did follow the instructions. That is the catch: unnecessary rules are obeyed too, and each costs tokens and attention.

The study covers Python repositories and measures whether tasks get solved, not whether the code matches your architecture, so it does not prove the files useless. It does shift the burden of proof. The Radar lists “Agent instruction bloat” under Caution for the same reason.

What earns a line is something the agent cannot discover and will get wrong: the command that runs one test, the library you are moving away from, the directory that is generated. If a linter can enforce it, delete the line and write the rule.

OpenAI’s team reached the same shape from the other direction. Its [account of building a product with Codex](https://openai.com/index/harness-engineering/) describes an `AGENTS.md` of about 100 lines that points into a structured `docs` folder: “a map, not a 1,000-page instruction manual”.

## Make errors teach

A lint message written for a person who knows the codebase says what is wrong. An agent needs to know what to do instead. OpenAI’s team writes its custom lint messages to carry the remedy into the agent’s context. It is the cheapest improvement on this list.

```ts
export const boundaries = {
  files: ["src/features/**/*.ts"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: ["@/db/*"],
            message:
              "Features must not query the database directly. Add a function to " +
              "src/repositories/<entity>.ts and import that. " +
              "Example: src/repositories/invoice.ts.",
          },
        ],
      },
    ],
  },
};
```

The message names the rule, the place to put the code and a file to copy. It reaches the agent at the moment it is relevant and costs nothing the rest of the time, which no instruction file can manage. It also helps the new person on the team, who was never going to read the wiki.

Keep the output short. A test run that prints 4,000 lines of passing tests pushes the one useful failure out of view. Print failures, and print them last.

## Fast checks first

Each sensor has a price in seconds, and an agent pays it on every attempt. Put them in order.

- **Every edit:** types and lint on changed files, in seconds. The [native TypeScript compiler](/blog/typescript-7-migration) makes this realistic on codebases where it was not.
- **Before finishing:** the tests for the affected module, run with one documented command.
- **In CI:** the whole suite, end-to-end tests, security scans.
- **On a schedule:** mutation testing, dead code and dependency drift. The Radar has mutation testing under Adopt this time, and agents are the reason to care. It answers the question a coverage number cannot: would these tests notice if the code were wrong?

Flaky tests are worse here than they ever were for people. A person knows which test to ignore. An agent will try to fix it, and may succeed by deleting the assertion.

## Who checks the tests?

When the same agent writes the code and the tests, the tests confirm what the code does. That is not the same as what it should do. Böckeler is direct about the limit: trusting AI-generated tests is “not good enough yet”, and no sensor can catch a requirement nobody stated.

- Write the acceptance criteria yourself, before the work starts. This is the part of the job that did not get faster.
- Make changes to existing tests stand out in review. New tests alongside new code are normal; an edited assertion needs a reason.
- Check behaviour from outside. Anthropic’s [work on long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) found that testing through a real browser improved results dramatically. It also kept a list of features the agent could mark as passing and was told never to remove.

## Review where it counts

The Radar puts “Human-in-the-loop theater” under Caution: approval as a ritual, because review cannot keep up with what is being produced. Asking for more careful review does not fix a queue. Reviewing less, on purpose, does.

{% diagram name="reviewTiers" caption="Sort changes by what happens if they are wrong, not by size. Review attention is the scarce resource, so spend it on the top tier." alt="Three horizontal tiers. The top tier, high risk, covers auth, payments, migrations and public APIs, and goes to a human who reviews design and code. The middle tier, medium risk, covers features behind a flag, and gets an AI review followed by a human reading the summary and tests. The bottom tier, low risk, covers copy, dependency patches and generated code, and merges automatically when checks pass. An arrow on the side shows human attention increasing towards the top." /%}

Set the tier from paths and labels in CI rather than by asking the author. Then protect the tier rules, the CI configuration and the lint config themselves, because an agent that can edit its own checks will eventually make one pass that way. I have written more about [review and ownership](/blog/code-review-when-ai-writes-the-code) separately.

## The harness is a product

It needs an owner, and it decays. Rules outlive the problem they solved, docs describe last year’s structure, and the new model no longer makes the mistake half your instructions guard against.

- Keep a list of agent failures that reached review. A failure that happens twice becomes a check. One that a check cannot express becomes an instruction.
- Delete as well as add. After a model upgrade, remove rules one at a time and see whether anything gets worse.
- Keep ten or so real tasks from your own history and rerun them when the harness changes. It is a small sample and far better than a feeling.
- Measure rework, escaped defects and time to merge. The Radar lists coding throughput as a measure of productivity under Caution, and pull requests per day is precisely the number an agent can inflate.

OpenAI’s write-up is honest about the maintenance. Before the team automated it, cleaning up low-quality agent output took every Friday, 20% of the week.

> You cannot review quality into code that arrives faster than you can read it. You can make the wrong code harder to write.

## Where the evidence is thin

- The best-known results come from vendors describing their own products. OpenAI reports about 1,500 merged pull requests in five months, gives no defect rate, and says the approach should not be assumed to generalise without similar investment.
- That project started from an empty repository. A ten-year-old codebase without tests is a different problem, and there the first harness investment is the tests.
- For a prototype or a one-off script, none of this pays back.

## Lessons

- Build sensors before guides. A check beats an instruction wherever one can be written.
- Keep `AGENTS.md` to what the agent cannot discover, write it yourself and prune it.
- Put the fix in the error message.
- Own the acceptance criteria, and make edited tests visible.
- Tier review by risk, and protect the files that define the tiers.
- Give the harness an owner, a failure log and a small set of tasks to test it against.
