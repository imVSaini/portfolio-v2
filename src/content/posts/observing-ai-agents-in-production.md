The dashboard is green. p95 latency is normal, the error rate is under half a percent and nothing has returned a 5xx all day. Meanwhile the support agent has started quoting last year’s refund policy, and its runs now take eleven tool calls where they used to take four. Nothing is down. An agent rarely fails as an error; it fails as a fast, successful request with the wrong answer.

Most teams can already see what their agents do. LangChain’s [State of Agent Engineering](https://www.langchain.com/state-of-agent-engineering), a survey of 1,340 practitioners, found that 89% had some form of observability for their agents and 62% had detailed tracing of individual steps and tool calls. Only 52.4% ran offline evaluations, 37.3% ran online evaluations on production traffic, and quality was the most cited barrier to production, named by 32%. Seeing every step is not the same as knowing whether the steps were right. The [previous post](/blog/tracing-ai-agents-with-opentelemetry) covered how to trace agent runs. This one is about what to compute from those traces, how to score quality in production and what is worth an alert.

## Four layers of signal

{% diagram name="agentSignals" caption="Each layer answers a different question. Operational and cost signals come free with tracing; behaviour needs only span structure; quality needs evaluation." alt="Four stacked layers, from bottom to top. Operational: latency, time to first token, errors and rate limits, answering whether the agent responded. Cost: tokens per run, cache reads and cost per successful task, answering what it cost. Behaviour: steps per run, tool calls, tool errors and repeated calls, answering how it worked, derived from span structure without reading content. Quality: online evaluation scores, user feedback and escalations, answering whether it was right. A bracket marks the bottom three as available from traces alone and the top layer as requiring evaluation." /%}

- **Operational.** Latency, time to first token, errors and rate limits. Datadog’s [State of AI Engineering](https://www.datadoghq.com/state-of-ai-engineering/) found that in February 2026, 5% of LLM call spans across its customers reported an error, and 60% of those errors were exceeded rate limits. Necessary, and blind to quality.
- **Cost.** Tokens per run and per tenant, cache reads, and cost per successful task rather than per call. The same report found that 69% of input tokens were system prompts, while only 28% of calls to models that support caching read anything from the cache. Cost signals find waste before finance does.
- **Behaviour.** Steps per run, tool calls per run, tool error rates, retries, repeated identical calls and handoffs to a human. These come from the shape of the trace, not its content, which matters for privacy.
- **Quality.** Online evaluation scores, user feedback and escalations. The only layer that answers whether the agent was right, and the one most teams do not have.

## Behaviour is cheap and early

Anthropic’s write-up of its [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) describes monitoring agent decision patterns and interaction structures without monitoring the contents of individual conversations, to protect user privacy. That is the behaviour layer, and it is underrated. The same post found that token usage alone explained 80% of the variance in its agent’s performance on the BrowseComp evaluation, with the number of tool calls and the model choice explaining most of the rest. Effort and outcome move together, so a sudden change in the shape of effort is worth investigating before any score moves.

Behaviour metrics fall out of the span tree. With spans in a store you can query, a few lines compare agent versions run by run.

```sql
WITH runs AS (
  SELECT
    trace_id,
    max(attributes ->> 'app.agent.version') AS agent_version,
    count(*) FILTER (WHERE name LIKE 'execute_tool %') AS tool_calls,
    count(*) FILTER (WHERE name LIKE 'execute_tool %' AND status_code = 'ERROR') AS tool_errors,
    sum((attributes ->> 'gen_ai.usage.input_tokens')::bigint) AS input_tokens
  FROM spans
  WHERE start_time > now() - interval '24 hours'
  GROUP BY trace_id
)
SELECT
  agent_version,
  count(*) AS runs,
  percentile_cont(0.95) WITHIN GROUP (ORDER BY tool_calls) AS p95_tool_calls,
  sum(tool_errors)::numeric / nullif(sum(tool_calls), 0) AS tool_error_rate,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY input_tokens) AS p50_input_tokens
FROM runs
GROUP BY agent_version
ORDER BY agent_version;
```

- A jump in p95 tool calls usually means a loop: the agent calling the same tool again because it misread the result.
- A rising tool error rate on one tool is usually an upstream change, such as a renamed field or a new validation rule, not a model problem.
- Rising input tokens with flat output tokens means context is growing, often from tool results nobody truncates.

## Online evaluation on sampled traces

An offline set only grades the cases someone collected. Online evaluation scores a sample of real traffic, after the response has gone out, with the same graders. Among LangChain’s respondents with agents in production, 44.8% did it.

{% diagram name="onlineEval" caption="Evaluation runs beside production, never in front of it. Scores join the trace they judge, feed dashboards and alerts, and confirmed failures become offline tasks." alt="Production traces flow into a sampler that keeps errors, negative feedback, new versions and a random baseline. Sampled runs go to evaluator workers that run next to the restricted content store: code checks first, then a model judge. Their scores are attached back to the trace as evaluation events and feed dashboards and alerts. Failed and disputed runs go to a human review queue, and confirmed failures are added to the offline evaluation set." /%}

- **Keep it off the request path.** An evaluator is another model call. Run it asynchronously, after the user has the answer, so evaluation never adds latency or a new way to fail.
- **Sample what to grade, not what to keep.** Tail sampling already decided which traces to store. This second sample decides which stored runs are worth a model call: every errored run and every run with negative feedback, extra runs from new agent versions, and a small random slice so the scores also describe normal traffic.
- **Run evaluators where the content lives.** Graders need prompts and outputs, which you deliberately kept out of telemetry. Run them next to the restricted content store and send only scores and labels back.
- **Attach scores to the trace.** OpenTelemetry’s GenAI conventions define a `gen_ai.evaluation.result` event, with `gen_ai.evaluation.name`, `gen_ai.evaluation.score.value`, `gen_ai.evaluation.score.label` and `gen_ai.evaluation.explanation`. It should be parented to the span it evaluates, or carry `gen_ai.response.id` where that is not possible. Like the rest of the conventions it is marked Development, so pin the version.

With scores on the trace, “show me last night’s failed runs on the new prompt” becomes a filter rather than an investigation.

## Compare cohorts, not absolutes

Agent quality moves with every prompt edit, model update, tool change and shift in retrieved content, and a quality score in isolation is noisy. The useful question is not whether 87% is good. It is whether the new version scores lower than the old one on the same traffic.

- Tag every run with the agent version, the prompt version and the model that actually served it, from `gen_ai.response.model`. A provider can change behaviour without a deploy on your side.
- Roll out so both versions run at once. Anthropic uses rainbow deployments for its agents, shifting traffic gradually from the old version to the new while both keep running, because agent runs are long and stateful. The overlap gives you two cohorts on the same traffic for free.
- Compare evaluation pass rate, steps per run and cost per successful task between cohorts before shifting more traffic. It is the [canary analysis](/blog/progressive-delivery-canary-analysis) you already run for services, with quality added to the gate.

## Alerts worth waking someone for

Absolute thresholds on model quality fire constantly or never. Alert on change against a baseline instead.

```yaml
groups:
  - name: agent-quality
    rules:
      - record: agent:eval_pass_ratio:1h
        expr: |
          sum by (agent) (rate(agent_eval_results_total{label="pass"}[1h]))
          / sum by (agent) (rate(agent_eval_results_total[1h]))
      - record: agent:tool_calls_per_run:p95_1h
        expr: |
          histogram_quantile(0.95, sum by (agent, le) (rate(agent_run_tool_calls_bucket[1h])))
      - alert: AgentQualityDropped
        expr: agent:eval_pass_ratio:1h < (agent:eval_pass_ratio:1h offset 7d) - 0.05
        for: 30m
      - alert: AgentRunsLooping
        expr: agent:tool_calls_per_run:p95_1h > 1.5 * (agent:tool_calls_per_run:p95_1h offset 7d)
        for: 30m
```

- The evaluation pass rate dropping against last week, per agent.
- Steps or tool calls per run jumping, which catches loops long before the bill does.
- Cost per successful task rising. Cost per token is the provider’s metric; cost per outcome is yours.
- The error rate of a single tool, and rate-limit errors as a capacity signal.
- Escalations to humans and negative feedback, which are slower than evaluations and harder to argue with.

## When an alert fires

An agent regression rarely comes with a stack trace. The first job is to find what changed, and an agent has more moving parts than a service.

- **The model.** Compare `gen_ai.response.model` before and after the drop. If the model serving your requests changed, pin a dated version and run your offline evaluations against both.
- **A tool.** One tool’s error rate or result size moving on its own points upstream, at the API behind the tool, not at the agent.
- **Your own change.** If the drop lines up with a prompt, agent or retrieval version, roll that version back. Keep prompts and agent configuration as versioned deployables, so a rollback is a deploy and not an edit in a console.
- **The traffic.** If nothing changed and scores dropped for one tenant or one kind of request, the inputs moved. That is a gap in your evaluation set, not a regression.

Give each risky tool its own kill switch, so an agent misusing one capability loses that tool instead of going offline. Then send the confirmed failures, read under the same access rules as the content store, to the [offline evaluation set](/blog/eval-driven-development-for-llm-features), where the next change will meet them.

> Latency tells you the agent answered. Evaluation tells you it was right. Cohorts tell you whether it is right more often than it was yesterday.

## The trade-offs

- Online evaluation costs a model call per sampled run, and judges can double it. The sample rate is a budget decision, so make it explicitly.
- Online graders have no reference answer. They can check grounding, policy and format, but not whether an answer matched a known correct one, so they catch less than the offline set does.
- Evaluators need content, which widens what touches customer data. Keeping them beside the content store limits that, but does not remove it.
- Behaviour metrics are proxies. More steps can mean harder questions rather than a worse agent, which is why cohorts on the same traffic beat week-on-week charts.
- The evaluation event is in Development, so names may change underneath your dashboards.

## Lessons

- Treat a green operational dashboard as necessary, not as evidence the agent works.
- Derive behaviour metrics from span structure; they need no content and move early.
- Score a deliberate sample of production traffic asynchronously, next to the content, and attach the results to the trace.
- Tag every run with agent, prompt and model versions, and compare cohorts on the same traffic.
- Alert on change against a baseline, and triage by what changed: the model, a tool, your version or the traffic.
