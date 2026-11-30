Browser agents use websites the way a first-time visitor does, minus the patience: take a screenshot, find the button, click, wait, take another screenshot. It works, slowly, at a high cost in tokens, and it breaks the next time someone moves the button. The agent is reverse-engineering an interface built for eyes and a mouse to reach functions your frontend already has.

[WebMCP](https://webmachinelearning.github.io/webmcp/) lets the page say what it can do instead. A page registers tools, each a JavaScript function with a name, a description and a JSON Schema for its input, and an agent in the browser calls them directly. It is a Draft Community Group Report from the W3C Web Machine Learning Community Group, edited by engineers at Google and Microsoft, and by its own description not a W3C Standard nor on the Standards Track. Chrome shipped it behind a flag in 146 and opened an [origin trial](https://developer.chrome.com/blog/ai-webmcp-origin-trial) in 149, which its intent to experiment runs through 156, with shipping planned for 157. Plans move. It is worth building as an enhancement now, and not worth betting a product on yet.

## MCP on the server, WebMCP in the page

{% diagram name="mcpVsWebmcp" caption="MCP puts tools behind a server that any agent host can call with a token. WebMCP puts them in the open page, called by an agent in the user’s own browser, inside the user’s own session." alt="Two layouts side by side. On the left, labelled MCP, an agent host acting as MCP client calls a remote MCP server over HTTP with a bearer token, and the server calls your API; it runs headless, with no browser involved. On the right, labelled WebMCP, the user’s browser contains both the browser agent and the open page; the agent discovers and calls tools the page registered on document.modelContext, and the page calls your API with the user’s existing session. A person is shown beside the browser, present while the agent works." /%}

The spec says pages that use WebMCP can be thought of as Model Context Protocol servers whose tools are implemented in client-side script. The resemblance is in the model: named tools, JSON Schema inputs, structured results. The mechanics are different.

- **There is no wire protocol.** WebMCP is a JavaScript API. The spec does not define JSON-RPC or a transport, and leaves it to the browser how tools reach the agent.
- **The caller is a browser agent.** Chrome’s docs describe tools exposed to agents running in the browser, including agents powered by extensions, and Chrome’s intent mentions on-device models calling them through the Prompt API.
- **Tools run in the user’s session.** A tool executes in the page, with the page’s state and cookies, while the user is there. Chrome describes it as designed for local browser workflows with a human in the loop.
- **Discovery is per page.** An agent learns a site’s tools by visiting it. There is no registry and no way to call a page that is not open.

So the choice is not either-or. Headless automation and agent platforms calling your product from their servers want an [MCP server](/blog/stateless-mcp-servers-in-production). A user in your app, asking their browser’s agent to do the tedious part, wants WebMCP. Many products will want both, built on the same domain functions.

## The imperative API

Tools are registered on `document.modelContext`. Chrome’s intent to experiment and many guides still say `navigator.modelContext`; the current spec and Chrome’s documentation use the document.

```ts
type CartStore = {
  add(sku: string, quantity: number, options: { signal: AbortSignal }): Promise<Cart>;
};

export async function registerCartTools(cart: CartStore, signal: AbortSignal) {
  if (!("modelContext" in document)) return;

  await document.modelContext.registerTool(
    {
      name: "add_to_cart",
      description: "Add a product to the cart by SKU. Returns the item count and the new total.",
      inputSchema: {
        type: "object",
        properties: {
          sku: { type: "string", description: "SKU shown on the product page" },
          quantity: { type: "integer", minimum: 1, maximum: 10 },
        },
        required: ["sku"],
      },
      annotations: { readOnlyHint: false },
      execute: async ({ sku, quantity = 1 }, { signal: call }) => {
        const updated = await cart.add(sku, quantity, { signal: call });
        return { items: updated.count, total: updated.formattedTotal };
      },
    },
    { signal },
  );
}
```

- `registerTool` returns a promise. The community group resolved in May to make it one, for forward compatibility, so await it.
- There is no `unregisterTool`. Aborting the signal passed at registration removes the tool. In a single-page app, register on mount and abort on unmount, so the agent sees only the tools that make sense on the current screen.
- `execute` receives the input and its own abort signal. Pass it down, so a cancelled call cancels the request behind it.
- Tool names are 1 to 128 ASCII letters, digits, `_`, `-` and `.`. Chrome suggests budgets of 500 characters per description, 150 per parameter description and 1.5K per tool output, because every word lands in the model’s context.
- `getTools()` and `executeTool()` on the same object let a test, or DevTools, list and call tools the way an agent would.

## Forms as tools

Most of a site’s important actions are already forms, and the [declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api) turns them into tools with attributes. `toolname` and `tooldescription` go on the form; `toolparamdescription` describes a field, falling back to its label. Without `toolautosubmit`, the agent fills the form and the user presses submit, which is the right default for anything that matters.

```tsx
export function ReturnForm({ orderId }: { orderId: string }) {
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const submit = event.nativeEvent as SubmitEvent;
    if (!submit.agentInvoked) return;
    event.preventDefault();
    submit.respondWith(startReturn(orderId, new FormData(event.currentTarget)));
  }

  return (
    <form
      action="/returns"
      method="post"
      toolname="start_return"
      tooldescription="Start a return for one item in this order. The customer submits it."
      onSubmit={onSubmit}
    >
      <ItemSelect orderId={orderId} name="item" />
      <label>
        Reason
        <textarea name="reason" toolparamdescription="Why the customer is returning it" />
      </label>
      <button type="submit">Start return</button>
    </form>
  );
}
```

- `SubmitEvent.agentInvoked` tells the handler an agent filled the form. `respondWith()`, after `preventDefault()`, sends a result back to the agent instead of navigating.
- The `:tool-form-active` and `:tool-submit-active` pseudo-classes match while an agent is working on a form. Style them, so the user can see which fields the agent filled.
- Forms carry their own validation, labels and accessibility, which makes them the cheapest tools to ship and the hardest to get badly wrong.

## The page is now an API for a model

{% diagram name="webmcpTrust" caption="The agent is not a trust boundary. Each later layer enforces something the one before it cannot, and only the server is under your full control." alt="Four layers from left to right. The browser agent plans and calls tools, marked as the layer prompt injection can steer. The browser applies the tools permissions policy, origin exposure and annotation hints that can trigger user confirmation. The page tool validates input, returns only what the task needs and labels untrusted content. Your server enforces authorization, rate limits per session and step-up authentication for payments and other irreversible actions." /%}

Chrome’s [guidance on securing tools](https://developer.chrome.com/docs/ai/webmcp/secure-tools) is direct about the risk: it is impossible to guarantee safety inside a large language model, and indirect prompt injection is a repeatable attack on agentic systems. Your tool’s output becomes the agent’s input, and your reviews, messages and product questions were written by strangers.

- **Annotate honestly.** `untrustedContentHint` marks output that contains user-generated or external data. `consequentialHint` marks actions that are significant or irreversible, such as payments and bookings, so the agent or browser can ask the user first. `readOnlyHint` marks tools that change nothing.
- **Hints are not enforcement.** Whether to ask the user is the agent’s decision. In May the community group was still forming a concrete design for user interaction and had not finished a formal threat model. Design as if no confirmation ever happens.
- **Authorize on the server.** A tool runs with the user’s session, so anything it can do, a manipulated agent can do in the user’s name. Expose nothing through a tool that the interface would not allow, rate-limit tool-driven calls per session and require step-up authentication for money movement.
- **Return the minimum.** Chrome’s intent warns that an exploited agent can exfiltrate sensitive information in its context. An order-status tool returns the status, not the address and the card.
- **Keep tools on your origin.** Tools are gated by the `tools` permissions policy, which defaults to the page’s own origin. A cross-origin iframe needs `allow="tools"`, and sharing across origins needs `exposedTo` on registration. Grant neither to embeds you do not control.

## Ship it as an enhancement

- Feature-detect `document.modelContext` and register only when it exists. Nothing changes for visitors without an agent.
- Test in production through the origin trial, which is time-limited and may carry usage limits, and keep the integration behind a flag of your own.
- Wrap the API in one module. Since the trial opened, Chrome has deprecated JSON-string input to `executeTool` and added `outputSchema`; more will move before it ships.
- Make tools thin adapters over the functions your interface already calls. A second implementation is a second set of bugs, and the one agents use will be the less tested.
- Log agent-invoked submissions and tool calls separately from human ones. Agent traffic needs its own error rates and its own funnel.

> Screenshot agents use your site the way it looks. WebMCP agents use it the way it works, which makes the contract yours to design.

## The trade-offs

- Today only Chromium implements it, behind a trial. Anything built on it is an experiment with an expiry date.
- The API is still changing, and each change is a migration for every tool you registered.
- Tools are a new surface to secure and test, held to the same standard as any public API.
- An agent calling tools skips your interface: its confirmations, its warnings and its upsells. What must happen has to live in the tool or the server.
- Tools exist only while the page is open, so they do not replace an API for automation that runs without a user.

## Lessons

- Use MCP servers for headless agents and WebMCP for agents working beside a user in your app.
- Start with forms: declarative tools reuse validation and labels you already have.
- Tie tool lifetime to the screen with abort signals, and keep descriptions short and exact.
- Annotate untrusted and consequential tools, then enforce everything on the server anyway.
- Feature-detect, wrap the API and treat the whole integration as an experiment until it ships.
