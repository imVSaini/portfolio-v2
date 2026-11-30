Until this summer, a remote MCP server behind a load balancer needed sticky sessions. The client opened with an `initialize` handshake, the server answered with an `Mcp-Session-Id`, and every later request had to land on the instance that held that session, or on one that could find it in Redis. Scaling out meant session affinity, a shared store and a deploy plan for draining long-lived streams. None of it had anything to do with the tools the server existed to expose.

The [2026-07-28 MCP specification](https://blog.modelcontextprotocol.io/posts/2026-07-28/), released on 28 July, removes that machinery. The handshake is gone, protocol-level sessions are gone, and an MCP server can now sit behind a plain round-robin load balancer like any other HTTP API. The work does not disappear; it moves. State that used to hide in a session has to become explicit, and authorization becomes the part worth designing carefully.

## What the specification removes

The [changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog) is long, but the changes that reshape a deployment are few.

- The `initialize` and `notifications/initialized` exchange. A client can send its first real request immediately.
- The `Mcp-Session-Id` header and protocol sessions. Servers must not mint or echo session ids.
- The standalone GET stream. Clients that want change notifications open `subscriptions/listen` and opt in per type, such as `toolsListChanged`.
- Stream resumability. `Last-Event-ID` is gone: a broken response stream loses the in-flight request, and the client must send it again with a new request id.
- `ping` and `logging/setLevel`. The log level now travels with each request.

{% diagram name="statelessMcp" caption="Before, every request had to find the instance holding its session. Now each request carries its own context, so any instance can serve it and the session store goes away." alt="Two layouts side by side. On the left, labelled before, a client sends an initialize handshake and receives a session id; a load balancer with sticky routing pins it to one of three servers, all of which share a session store. On the right, labelled 2026-07-28, a client sends self-describing requests carrying protocol version and capabilities in each body; a round-robin load balancer spreads them across three identical servers with no shared store." /%}

## Every request describes itself

What the handshake used to negotiate once now rides on every request, in `params._meta`: the protocol version, the client’s capabilities and, by recommendation, the client’s name and version. The protocol version is also mirrored in the `MCP-Protocol-Version` header, along with the method and, for tool calls, the tool name.

```ts
// POST /mcp
// MCP-Protocol-Version: 2026-07-28
// Mcp-Method: tools/call
// Mcp-Name: search_invoices
const request = {
  jsonrpc: "2.0",
  id: 41,
  method: "tools/call",
  params: {
    name: "search_invoices",
    arguments: { customer: "cus_812", status: "overdue" },
    _meta: {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": { elicitation: {} },
      "io.modelcontextprotocol/clientInfo": { name: "support-console", version: "4.2.0" },
    },
  },
};
```

- The headers exist so that gateways can route, rate-limit and authorize without parsing JSON-RPC bodies. A per-tool rate limit becomes a rule on `Mcp-Name`.
- The server must reject a request whose headers disagree with its body, with HTTP 400 and the `HeaderMismatch` error. Without that check, a gateway could authorize one tool while the server runs another.
- A client that wants to pick a version up front can call `server/discover`. Servers must implement it; clients may skip it and simply send requests.
- An unsupported version gets a 400 listing the versions the server does speak, so negotiation costs one extra round trip only when it fails.

## State moves into handles

Dropping the protocol session does not make your application stateless. A shopping cart, an open database transaction or a half-finished import still has state. The specification’s answer is to make it visible: a tool mints a handle, returns it, and the model passes it back as an ordinary argument on the next call. The blog announcing the release puts it plainly: mint an explicit handle from a tool and have the model pass it back.

That handle is now input from the outside world, and it should be treated as such. The same rule the specification gives for `requestState`, the state a server sends back to itself across a multi-round-trip call, applies to any handle you mint: it is attacker-controlled, so if it affects authorization or business logic it must be integrity-protected and bound to the caller.

```ts
import { createHmac, timingSafeEqual } from "node:crypto";

type ImportHandle = { importId: string; principal: string; expires: number };

function mintHandle(importId: string, principal: string): string {
  const body: ImportHandle = { importId, principal, expires: Date.now() + 15 * 60_000 };
  const payload = Buffer.from(JSON.stringify(body)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function readHandle(handle: string, principal: string): ImportHandle {
  const [payload = "", mac = ""] = handle.split(".");
  const expected = Buffer.from(sign(payload));
  if (mac.length !== expected.length || !timingSafeEqual(Buffer.from(mac), expected)) {
    throw new Error("Handle was not issued by this server");
  }
  const body = JSON.parse(Buffer.from(payload, "base64url").toString()) as ImportHandle;
  if (body.principal !== principal || body.expires < Date.now()) {
    throw new Error("Handle expired or belongs to another caller");
  }
  return body;
}

function sign(payload: string): string {
  return createHmac("sha256", process.env.HANDLE_KEY ?? "").update(payload).digest("base64url");
}
```

- Keep the real state in your database, keyed by the id inside the handle. The handle proves who may use it, not what it contains.
- Bind it to the authenticated principal and a short expiry, so a handle leaked into a log or another conversation is useless.
- A signature does not make a handle single-use. Anything that must happen once, such as confirming a payment, needs a server-side record of redemption.

## Lists become cacheable

`tools/list`, `prompts/list`, `resources/list` and `resources/read` can now return `ttlMs`, a freshness hint, and `cacheScope`, either `public` or `private`. Since list endpoints no longer vary per connection, a tool catalogue that is the same for everyone can be cached at the client or a shared gateway. Mark per-tenant catalogues `private`, or one customer’s tools will be offered to another. The specification also asks for `tools/list` in a deterministic order, which keeps the tool definitions identical from call to call and friendlier to prompt caching.

## Authorization is the real work

With sessions gone, nothing about a request is trusted because of what came before it. Every request carries a bearer token, and the server validates it every time. The [authorization specification](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) builds on OAuth 2.1 and a set of RFCs that are worth reading rather than skimming.

{% diagram name="mcpAuthFlow" caption="Discovery starts from a 401. The client learns which authorization server to use from the resource itself, asks for a token for that resource, and the server accepts only tokens whose audience is its own URL." alt="A client calls an MCP server without a token and receives a 401 with a resource metadata URL. The client fetches protected resource metadata from the server, which names the authorization server. The client discovers that server’s endpoints, registers through a client ID metadata document, and requests authorization with a resource parameter naming the MCP server. The issued token carries that server as its audience, and the MCP server validates the audience on every request before calling downstream APIs with its own credentials." /%}

- The server publishes Protected Resource Metadata (RFC 9728), and its 401 challenge points at it in `WWW-Authenticate`. Clients discover the authorization server from there.
- Clients must send the `resource` parameter (RFC 8707) in both the authorization and token requests, naming the server’s canonical URL. The server must accept only tokens issued for that audience.
- Never pass a client’s token through to a downstream API. Call downstream services with the server’s own credentials or an exchanged token. A server that forwards tokens turns every upstream into a confused deputy.
- Client ID Metadata Documents are now the preferred way for a client to identify itself to an authorization server it has never met: the client id is an HTTPS URL that serves the client’s metadata. Dynamic Client Registration is deprecated.
- Clients validate the `iss` parameter on the authorization response (RFC 9207) before redeeming the code, which closes off mix-up attacks between authorization servers.

## Long-running work and retries

A tool that takes minutes should not hold an HTTP response open. The Tasks extension, `io.modelcontextprotocol/tasks`, returns a handle that the client polls with `tasks/get`, and `tasks/update` carries input the task needs mid-flight. It is an extension in beta, not core, so check that the clients you care about support it before depending on it.

The loss of resumability matters more than it looks. A broken stream means the client sends the request again, under a new id, and your tool runs twice. Any tool with side effects needs an idempotency key, derived from the arguments or passed explicitly, and a server-side record of what already happened.

## Migrating without breaking old clients

- Servers answer GET and DELETE on the endpoint with 405, ignore any `Mcp-Session-Id` they receive and never mint one.
- To keep serving clients that still speak the 2025 lifecycle, run the old endpoint beside the new one and retire it on a date you announce.
- Clients try a modern request first. A 400 with a recognised JSON-RPC error means a modern server with different versions; an empty or unfamiliar body means falling back to `initialize`.
- Roots, Sampling and Logging are deprecated, with at least twelve months before removal. Pass paths as tool parameters, call model APIs directly, and send logs to stderr or OpenTelemetry.

> The session was never the protocol’s state. It was your application’s state, stored where nobody could see it. The new specification makes you put it somewhere you can.

## The trade-offs

- Every request carries more bytes: version, capabilities and client details, every time. On a chatty server, that is a measurable share of traffic.
- Handles shift state management onto the server author, and a careless implementation leaks state across callers.
- Authorization done properly involves several RFCs and an authorization server that supports them. Internal servers can lean on an existing identity provider; public ones carry real integration cost.
- Old clients will be around for a while. Running two endpoints is cheap; forgetting to remove the old one is not.

## Lessons

- Put MCP servers behind ordinary load balancers and delete the session store.
- Validate that headers match the body before a gateway’s decision is trusted.
- Turn cross-call state into signed, expiring handles bound to the caller, backed by your database.
- Accept only tokens issued for your server’s URL, and never forward them downstream.
- Make every side-effecting tool idempotent. Retries are now part of the protocol.
