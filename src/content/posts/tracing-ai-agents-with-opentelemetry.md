An agent run that takes forty seconds and costs two dollars is not one operation. It is a planning call, three tool calls, a retry after a malformed tool argument, a retrieval step that returned nothing useful and two more model calls to recover. A log line per model call tells you each piece happened. It cannot tell you which one made the run slow, which one made it expensive, or which tool result sent the model down the wrong path.

That is a tracing problem, and OpenTelemetry already solves tracing. Its [GenAI semantic conventions](https://github.com/open-telemetry/semantic-conventions-genai) give agent runs, model calls and tool calls standard span names, attributes and metrics, so the same dashboards work across providers and frameworks. They recently moved into their own repository, whose first standalone release is v0.1.0, and every GenAI span, metric and attribute in it is still marked Development. That status shapes how to adopt them, and it is no reason to wait.

## The shape of an agent trace

The conventions model an agent run as a tree. An agent span covers the whole run; inference spans, one per model call, and tool spans, one per tool execution, sit beneath it in the order they happened.

{% diagram name="agentSpanTree" caption="One agent run as a trace: inference and tool spans under the agent span, laid out in time. The slow step and the expensive step are rarely the same one." alt="A trace waterfall. The top bar, invoke_agent support-assistant, spans the whole run of 38 seconds. Beneath it in sequence: chat with the model for planning, execute_tool search_orders, chat again, execute_tool refund_policy marked as an error and retried, execute_tool refund_policy succeeding, and a final chat that streams the answer. Each chat bar is annotated with input and output token counts, and the longest bar, a tool call, is highlighted." /%}

- Inference spans are named `{gen_ai.operation.name} {gen_ai.request.model}`, such as `chat` followed by the model id, with kind CLIENT.
- Tool spans are named `execute_tool {gen_ai.tool.name}` and are INTERNAL when the tool runs in your process.
- An agent running in your process gets an INTERNAL `invoke_agent` span named after the agent; a call to a remote agent service gets a CLIENT one.
- Because they are ordinary spans, HTTP and database spans from your existing instrumentation nest under the tool that caused them, and the trace reaches all the way to the slow query.

## Attributes that earn their place

The conventions define many attributes. A handful answer most production questions.

- `gen_ai.operation.name` and `gen_ai.provider.name`: what kind of call it was, against which provider. Provider name is required on inference spans.
- `gen_ai.request.model` and `gen_ai.response.model`: what you asked for and what actually served the request, which differ more often than people expect.
- `gen_ai.usage.input_tokens` and `gen_ai.usage.output_tokens`, plus `gen_ai.usage.cache_read.input_tokens` and `gen_ai.usage.reasoning.output_tokens`: the raw material of a cost model, and the only way to see whether prompt caching is working.
- `gen_ai.response.finish_reasons`: a run that keeps ending on a length limit is a bug, not a slow model.
- `gen_ai.conversation.id`: ties runs to a conversation. The conventions say not to fall back to trace ids or random UUIDs when there is no real conversation id.
- `gen_ai.agent.name` and `gen_ai.tool.name`, which must stay low-cardinality, so dashboards can group by them.

Framework instrumentation fills in most of these for model calls. Tools are usually your own code, and a few lines of manual instrumentation give each one a span.

```ts
import { SpanKind, SpanStatusCode, trace } from "@opentelemetry/api";

const tracer = trace.getTracer("support-assistant");

export async function runTool(call: ToolCall, tools: ToolRegistry): Promise<ToolResult> {
  return tracer.startActiveSpan(
    `execute_tool ${call.name}`,
    {
      kind: SpanKind.INTERNAL,
      attributes: {
        "gen_ai.operation.name": "execute_tool",
        "gen_ai.tool.name": call.name,
        "gen_ai.tool.type": "function",
        ...(call.id && { "gen_ai.tool.call.id": call.id }),
      },
    },
    async (span) => {
      try {
        return await tools.execute(call);
      } catch (error) {
        span.setAttribute("error.type", error instanceof Error ? error.name : "unknown");
        span.setStatus({ code: SpanStatusCode.ERROR });
        throw error;
      } finally {
        span.end();
      }
    },
  );
}
```

## Content stays out by default

The most useful data for debugging an agent, the prompts, the outputs and the tool arguments, is also the most dangerous to put in a telemetry backend. It contains customer data, often personal data, and observability platforms are rarely held to the retention and access rules of the primary database.

The conventions reflect that. `gen_ai.input.messages`, `gen_ai.output.messages`, system instructions, tool definitions and tool call arguments and results are all opt-in. Instrumentation that follows the conventions reads `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT`, which defaults to `NO_CONTENT`. There are also reference variants of the content attributes, designed to point at content stored elsewhere instead of inlining it.

{% diagram name="telemetryPipeline" caption="Spans and metrics flow through a Collector that strips content and samples whole traces. Content, when it is kept at all, goes to a separate store with its own access rules, referenced from the span." alt="The application emits spans and metrics with content capture off. They flow into an OpenTelemetry Collector with three stages: a redaction step that deletes content attributes, a tail sampler that keeps whole traces for errors, slow runs and a ten percent baseline, and an exporter. Spans and metrics go to the observability backend. A separate dashed path sends opted-in conversation content to a restricted content store with short retention, linked to the trace only by a reference." /%}

- Leave content capture off in production. Turn it on in development and staging, where the data is synthetic.
- When you need real content to debug, store it where your customer data already lives, with the same retention and access controls, and put only a reference on the span.
- Enforce it in the Collector as well as the SDK. One service with the wrong environment variable should not be able to leak prompts into the backend.

## Metrics for cost and latency

Traces explain individual runs; metrics show the trend. The repository defines histograms for inference duration, `gen_ai.client.inference.duration`, time to first chunk for streaming, `gen_ai.client.inference.time_to_first_chunk`, and token counters per type, such as `gen_ai.client.inference.usage.input_tokens`. Agent and tool spans get their own duration metrics.

These names are recent. The first standalone release replaced `gen_ai.client.token.usage` and renamed the `gen_ai.client.operation.*` latency metrics, and plenty of blog posts and dashboards still use the old ones. Pin the conventions version your instrumentation emits, and expect to rename things when you upgrade.

## Sample whole runs

Head sampling decides at the start of a trace whether to keep it. For agents that is the wrong moment: you do not yet know whether the run will fail, take a minute or cost ten times the average. Tail sampling in the Collector waits until the trace is complete, then decides.

```yaml
processors:
  attributes/strip-content:
    actions:
      - key: gen_ai.input.messages
        action: delete
      - key: gen_ai.output.messages
        action: delete
      - key: gen_ai.tool.call.arguments
        action: delete
      - key: gen_ai.tool.call.result
        action: delete
  tail_sampling:
    decision_wait: 60s           # longer than your slowest agent run
    policies:
      - name: errors
        type: status_code
        status_code: { status_codes: [ERROR] }
      - name: slow-runs
        type: latency
        latency: { threshold_ms: 20000 }
      - name: baseline
        type: probabilistic
        probabilistic: { sampling_percentage: 10 }
```

- Set `decision_wait` longer than your slowest run, or long runs are decided before they finish.
- Tail sampling needs all spans of a trace on the same Collector instance. Put a load-balancing exporter keyed on trace id in front of the sampling tier.
- Keep metrics unsampled. Cost and token dashboards built from sampled traces are wrong by exactly the sampling rate.

## MCP calls join the same trace

The repository also covers MCP. MCP spans are named after the method and target, such as `tools/call` followed by the tool name, with CLIENT and SERVER kinds on each side and `mcp.method.name` as the key attribute. Trace context travels in the request’s `params._meta` as `traceparent`, so a tool executed by a remote MCP server appears inside the agent’s trace rather than as an unrelated one. Where your agent framework already creates an `execute_tool` span for the call, the conventions say the MCP instrumentation should not add a second one.

## Living with Development status

- Pin the semantic conventions version in your instrumentation, and upgrade deliberately rather than whenever a library bumps.
- Frameworks often emit several generations of attribute names at once. Normalise them in the Collector with a transform step, so dashboards see one name.
- Build dashboards on a small, stable core: operation, provider, model, tokens, duration and error type. Those are the least likely to change.
- Read the changelog when you upgrade. A renamed metric fails silently, as a flat line on a dashboard nobody checks.

> Prompts tell you what the agent was asked. Traces tell you what it actually did, in what order and at what cost. You need both, stored in very different places.

## The trade-offs

- Traces of long agent runs are large. Tail sampling saves storage and costs Collector memory, sized by traffic times decision window.
- Keeping content out of telemetry makes some bugs harder to diagnose. The answer is a controlled path to the content, not inlining it.
- Development-status conventions will change. Instrumenting now means renames later; not instrumenting means debugging blind until then.
- Manual tool spans are a little extra code in every tool. A shared wrapper keeps it to one place.

## Lessons

- Trace agent runs as span trees: agent, then inference and tool spans in order.
- Record provider, model, tokens, finish reasons and errors on every model call.
- Keep prompts and outputs out of telemetry by default, and enforce it in the Collector.
- Tail-sample whole runs, keeping errors, slow runs and a baseline, and never sample metrics.
- Pin the conventions version and build dashboards on the stable core.
