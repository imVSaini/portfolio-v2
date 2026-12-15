import { ArrowHead, Label } from "@/components/article/ArtParts";
import {
  Chip,
  DownHead,
  Graph,
  Joint,
  Note,
  PANEL,
  PANEL_ACCENT,
  Panel,
  Remark,
  Sub,
  Wire,
  Zone,
  type DiagramArt,
  type NodeSpec,
} from "@/components/article/DiagramParts";
import type { PostDiagramName } from "@/data/posts";
import { cn } from "@/lib/cn";

function Cross({ x, y }: { x: number; y: number }) {
  return (
    <path
      data-d="fade"
      d={`M${x - 6} ${y - 6} l12 12 M${x + 6} ${y - 6} l-12 12`}
      strokeWidth={2}
      className="stroke-red"
    />
  );
}

const CELL_PATH_NODES: NodeSpec[] = [
  {
    id: "control",
    x: 190,
    y: 16,
    w: 166,
    label: "Control plane",
    sub: "Off the request path",
    icon: "layers",
  },
  { id: "map", x: 190, y: 116, w: 166, label: "Cell map", sub: "Tenant → cell", icon: "list" },
  { id: "clients", x: 16, y: 216, w: 150, label: "Clients", sub: "Tenant in token", icon: "globe" },
  {
    id: "router",
    x: 190,
    y: 216,
    w: 166,
    label: "Cell router",
    sub: "Thin, stateless",
    icon: "route",
    accent: true,
  },
];

const CELLS = [
  { y: 16, label: "Cell 1 · tenants 1–400", failing: false },
  { y: 124, label: "Cell 2 · tenants 401–800", failing: true },
  { y: 232, label: "Cell 3 · tenants 801–1,200", failing: false },
];

const CELL_PARTS = [
  { dx: 12, label: "API", icon: "server" },
  { dx: 106, label: "Jobs", icon: "refresh" },
  { dx: 200, label: "DB", icon: "db" },
] as const;

function CellRouter() {
  return (
    <>
      <Graph
        nodes={CELL_PATH_NODES}
        links={[
          { from: "control", to: "map", dashed: true },
          { from: "map", to: "router" },
          { from: "clients", to: "router" },
        ]}
      />
      {CELLS.map(({ y, label, failing }) => {
        const centre = y + 57;
        return (
          <g key={label}>
            <Zone
              x={400}
              y={y}
              w={304}
              h={92}
              label={label}
              meta={failing ? "Failing" : "Healthy"}
              {...(failing && { className: "stroke-red" })}
            />
            <g opacity={failing ? 0.4 : 1}>
              <Graph
                nodes={CELL_PARTS.map((part) => ({
                  id: `${label}-${part.label}`,
                  x: 400 + part.dx,
                  y: y + 34,
                  w: 88,
                  h: 46,
                  label: part.label,
                  icon: part.icon,
                }))}
                links={[]}
              />
            </g>
            <Wire
              d={`M356 244 C377 244 377 ${centre} 388 ${centre} H398`}
              {...(failing && { className: "stroke-red text-red" })}
            >
              <ArrowHead x={398} y={centre} />
            </Wire>
          </g>
        );
      })}
      <Note x={360} y={352} anchor="middle">
        A bad deploy or a poison tenant takes down one cell, not the service
      </Note>
    </>
  );
}

const TENANTS = [
  { x: 16, name: "Tenant A", workers: [0, 3], poison: false },
  { x: 196, name: "Tenant B", workers: [1, 5], poison: false },
  { x: 376, name: "Tenant C", workers: [3, 6], poison: true },
  { x: 556, name: "Tenant D", workers: [2, 7], poison: false },
];

const WORKERS = Array.from({ length: 8 }, (_, i) => i);

const DOWN_WORKERS = new Set([3, 6]);

function workerCentre(index: number) {
  return 16 + index * 87 + 38;
}

function ShuffleShards() {
  return (
    <>
      <Graph
        nodes={TENANTS.map(({ x, name, workers, poison }) => ({
          id: name,
          x,
          y: 16,
          w: 148,
          label: name,
          sub: poison ? "Poison request" : `Workers ${workers.map((w) => w + 1).join(" · ")}`,
          icon: "users",
          accent: poison,
        }))}
        links={[]}
      />
      {TENANTS.flatMap(({ x, name, workers, poison }) =>
        workers.map((worker) => {
          const from = x + 74;
          const to = workerCentre(worker);
          return (
            <Wire
              key={`${name}-${worker}`}
              d={`M${from} 72 C${from} 110 ${to} 110 ${to} 148`}
              {...(poison && { className: "stroke-red text-red" })}
            >
              <DownHead x={to} y={148} />
            </Wire>
          );
        }),
      )}
      {WORKERS.map((worker) => (
        <g key={worker} opacity={DOWN_WORKERS.has(worker) ? 0.4 : 1}>
          <Graph
            nodes={[
              {
                id: `w${worker}`,
                x: 16 + worker * 87,
                y: 150,
                w: 76,
                h: 70,
                label: `W${worker + 1}`,
                icon: "server",
                stack: true,
              },
            ]}
            links={[]}
          />
        </g>
      ))}
      {[...DOWN_WORKERS].map((worker) => (
        <Cross key={worker} x={workerCentre(worker) + 28} y={160} />
      ))}
      <Note x={360} y={254} anchor="middle">
        8 workers, 2 per tenant: 28 possible shards
      </Note>
      <Remark x={360} y={276} anchor="middle">
        Tenant C takes out workers 4 and 7. Tenant A still has worker 1; B and D never notice.
      </Remark>
    </>
  );
}

const SPRAWL_NODES: NodeSpec[] = [
  { id: "api", x: 16, y: 16, w: 150, label: "API", sub: "Starts the order", icon: "server" },
  { id: "queue", x: 188, y: 16, w: 150, label: "Queue", sub: "At-least-once", icon: "list" },
  { id: "worker", x: 360, y: 16, w: 160, label: "Worker", sub: "Calls each step", icon: "refresh" },
  { id: "vendor", x: 542, y: 16, w: 162, label: "Payment API", sub: "Can time out", icon: "card" },
  { id: "cron", x: 16, y: 136, w: 150, label: "Cron", sub: "Finds stuck rows", icon: "clock" },
  {
    id: "status",
    x: 360,
    y: 136,
    w: 160,
    label: "Status table",
    sub: "Hand-written states",
    icon: "db",
    accent: true,
  },
  {
    id: "dlq",
    x: 542,
    y: 136,
    w: 162,
    label: "Dead letters",
    sub: "Failed for good",
    icon: "mail",
  },
  {
    id: "compensate",
    x: 360,
    y: 256,
    w: 160,
    label: "Compensator",
    sub: "Undoes half-done",
    icon: "refresh",
  },
  { id: "oncall", x: 542, y: 256, w: 162, label: "On-call", sub: "Reads a runbook", icon: "users" },
];

function WorkflowSprawl() {
  return (
    <>
      <Graph
        nodes={SPRAWL_NODES}
        links={[
          { from: "api", to: "queue" },
          { from: "queue", to: "worker" },
          { from: "worker", to: "vendor" },
          { from: "worker", to: "status", fromX: 420, toX: 420 },
          { from: "worker", to: "dlq", dashed: true, down: true, fromX: 496, toX: 623 },
          { from: "cron", to: "status", dashed: true },
          { from: "status", to: "compensate", dashed: true },
          { from: "dlq", to: "oncall", dashed: true },
        ]}
      />
      <Note x={360} y={346} anchor="middle">
        Five moving parts share one business process, and none of them sees all of it
      </Note>
    </>
  );
}

const STEPS = ["Reserve stock", "Charge card", "Create shipment", "Email receipt"];

const JOURNAL = ["Reserved", "ch_8f2", "", ""];

type RowState = "done" | "crash" | "idle" | "replayed" | "running";

const RUNS: { x: number; title: string; meta: string; states: RowState[] }[] = [
  { x: 16, title: "First run", meta: "Worker dies", states: ["done", "done", "crash", "idle"] },
  {
    x: 486,
    title: "After restart",
    meta: "Same code",
    states: ["replayed", "replayed", "running", "idle"],
  },
];

const STATE_NOTE: Record<RowState, string> = {
  done: "done",
  crash: "crash",
  idle: "",
  replayed: "replayed",
  running: "runs now",
};

function rowClass(state: RowState) {
  if (state === "running") return PANEL_ACCENT;
  if (state === "crash") return "fill-red/15 stroke-red";
  return PANEL;
}

function JournalReplay() {
  return (
    <>
      {RUNS.map(({ x, title, meta, states }) => (
        <g key={title}>
          <Panel x={x} y={16} w={218} h={222} title={title} meta={meta} />
          {STEPS.map((step, i) => {
            const state = states[i] ?? "idle";
            const y = 72 + i * 40;
            return (
              <g
                key={step}
                data-d="bar"
                opacity={state === "replayed" ? 0.55 : 1}
                className={cn(state === "crash" && "text-red")}
              >
                <rect
                  x={x + 16}
                  y={y}
                  width={186}
                  height={30}
                  rx={8}
                  strokeWidth={1.5}
                  {...(state === "idle" && { strokeDasharray: "5 5" })}
                  className={state === "idle" ? "stroke-line-strong" : rowClass(state)}
                />
                <Label x={x + 28} y={y + 19.5} size={10}>
                  {step}
                </Label>
                <Sub x={x + 192} y={y + 19} anchor="end">
                  {STATE_NOTE[state]}
                </Sub>
              </g>
            );
          })}
        </g>
      ))}
      <Panel x={251} y={16} w={218} h={222} title="Journal" meta="Postgres" accent />
      {STEPS.map((step, i) => {
        const y = 72 + i * 40;
        const value = JOURNAL[i] ?? "";
        return (
          <g key={step} data-d="bar">
            <rect
              x={267}
              y={y}
              width={186}
              height={30}
              rx={8}
              strokeWidth={1.5}
              {...(!value && { strokeDasharray: "5 5" })}
              className={value ? PANEL : "stroke-line-strong"}
            />
            <Label x={279} y={y + 19.5} size={10}>
              {`Step ${i + 1}`}
            </Label>
            {value && (
              <Sub x={441} y={y + 19} anchor="end">
                {value}
              </Sub>
            )}
          </g>
        );
      })}
      {[236, 471].map((x) => (
        <Joint key={x} x1={x - 2} y1={127} x2={x + 15} y2={127} />
      ))}
      <Note x={360} y={264} anchor="middle">
        Finished steps return their recorded result. The card is charged once.
      </Note>
    </>
  );
}

const BASE_LOAD = [64, 64, 66, 64, 64, 62, 64, 64];

const BUDGETS = [
  {
    x: 16,
    title: "Without a budget",
    meta: "Every layer retries 3×",
    retries: [0, 0, 0, 36, 64, 86, 96, 96],
    tone: "fill-red/40 stroke-red",
    remark: "Retries add load exactly when there is least to spare.",
  },
  {
    x: 370,
    title: "With a retry budget",
    meta: "Retries ≤ 10%",
    retries: [0, 0, 0, 6, 6, 6, 6, 6],
    tone: "fill-accent stroke-accent",
    remark: "Load stays under capacity while the dependency recovers.",
  },
];

const LOAD_AXIS = 236;

const CAPACITY = 110;

function RetryBudget() {
  return (
    <>
      {BUDGETS.map(({ x, title, meta, retries, tone, remark }) => (
        <g key={title}>
          <Panel x={x} y={16} w={334} h={256} title={title} meta={meta} />
          {BASE_LOAD.map((base, i) => {
            const retry = retries[i] ?? 0;
            const bx = x + 28 + i * 36;
            return (
              <g key={i}>
                <rect
                  data-d="rise"
                  x={bx}
                  y={LOAD_AXIS - base}
                  width={24}
                  height={base}
                  rx={3}
                  strokeWidth={1.5}
                  className={PANEL}
                />
                {retry > 0 && (
                  <rect
                    data-d="rise"
                    x={bx}
                    y={LOAD_AXIS - base - retry}
                    width={24}
                    height={retry}
                    rx={3}
                    strokeWidth={1.5}
                    className={tone}
                  />
                )}
              </g>
            );
          })}
          <path
            d={`M${x + 16} ${LOAD_AXIS} H${x + 318}`}
            strokeWidth={1.5}
            className="stroke-line-strong"
          />
          <path
            data-d="fade"
            d={`M${x + 16} ${LOAD_AXIS - CAPACITY} H${x + 318}`}
            strokeWidth={1.5}
            strokeDasharray="5 5"
            className="stroke-accent motion-safe:animate-dash-flow"
          />
          <Remark x={x + 22} y={LOAD_AXIS - CAPACITY - 8}>
            Capacity
          </Remark>
          <path
            data-d="fade"
            d={`M${x + 130} 66 V${LOAD_AXIS}`}
            strokeWidth={1}
            strokeDasharray="2 4"
          />
          <Remark x={x + 136} y={74}>
            Dependency slows
          </Remark>
          <Remark x={x + 16} y={258}>
            {remark}
          </Remark>
        </g>
      ))}
    </>
  );
}

const LEVELS = [
  { name: "Normal", served: "Everything", off: "Nothing" },
  {
    name: "Shed extras",
    served: "Core pages with live data",
    off: "Recommendations, exports, previews",
  },
  {
    name: "Serve stale",
    served: "Reads from cache, writes queued",
    off: "Live counts and search suggestions",
  },
  {
    name: "Core only",
    served: "Sign-in, checkout, status page",
    off: "Everything else: 503 with Retry-After",
  },
];

function DegradeLadder() {
  return (
    <>
      <Note x={72} y={30}>
        Level
      </Note>
      <Note x={240} y={30}>
        Still served
      </Note>
      <Note x={476} y={30}>
        Switched off
      </Note>
      {LEVELS.map(({ name, served, off }, i) => {
        const y = 44 + i * 60;
        return (
          <g key={name}>
            <g data-d="bar">
              <rect
                x={56}
                y={y}
                width={648}
                height={48}
                rx={10}
                strokeWidth={1.5}
                className={i === LEVELS.length - 1 ? PANEL_ACCENT : PANEL}
              />
            </g>
            <g data-d="fade">
              <Label x={72} y={y + 28} size={10}>
                {`${i} · ${name}`}
              </Label>
              <Sub x={240} y={y + 28}>
                {served}
              </Sub>
              <Sub x={476} y={y + 28}>
                {off}
              </Sub>
            </g>
          </g>
        );
      })}
      <Wire d="M30 50 V266">
        <DownHead x={30} y={268} />
      </Wire>
      <Remark x={16} y={300}>
        Pressure rises downwards. Each level is a flag on-call can flip by hand, and a trigger can
        flip without them.
      </Remark>
    </>
  );
}

const MCP_SERVER_X = [28, 136, 244];

const MCP_BEFORE: NodeSpec[] = [
  { id: "client", x: 92, y: 52, w: 184, label: "Client", sub: "Handshake first", icon: "monitor" },
  {
    id: "lb",
    x: 92,
    y: 140,
    w: 184,
    label: "Sticky balancer",
    sub: "Pins each session",
    icon: "route",
  },
  ...MCP_SERVER_X.map((x, i) => ({
    id: `server${i}`,
    x,
    y: 232,
    w: 96,
    h: 72,
    label: "Server",
    icon: "server" as const,
    stack: true,
  })),
  {
    id: "store",
    x: 92,
    y: 328,
    w: 184,
    label: "Session store",
    sub: "Shared by every server",
    icon: "db",
  },
];

const MCP_AFTER: NodeSpec[] = [
  { id: "client2", x: 444, y: 52, w: 184, label: "Client", sub: "No handshake", icon: "monitor" },
  {
    id: "lb2",
    x: 444,
    y: 140,
    w: 184,
    label: "Any balancer",
    sub: "Plain round robin",
    icon: "route",
  },
  ...MCP_SERVER_X.map((x, i) => ({
    id: `fresh${i}`,
    x: x + 352,
    y: 232,
    w: 96,
    h: 72,
    label: "Server",
    icon: "server" as const,
    stack: true,
    accent: true,
  })),
];

const STORE_PORTS = [140, 184, 228];

function StatelessMcp() {
  return (
    <>
      <Zone x={16} y={16} w={336} h={384} label="Before" meta="Sessions" />
      <Zone x={368} y={16} w={336} h={384} label="2026-07-28" meta="Stateless" />
      <Graph
        nodes={[...MCP_BEFORE, ...MCP_AFTER]}
        links={[
          { from: "client", to: "lb" },
          ...MCP_SERVER_X.map((_, i) => ({ from: "lb", to: `server${i}` })),
          ...STORE_PORTS.map((toX, i) => ({
            from: `server${i}`,
            to: "store",
            toX,
            dashed: true,
          })),
          { from: "client2", to: "lb2" },
          ...MCP_SERVER_X.map((_, i) => ({ from: "lb2", to: `fresh${i}` })),
        ]}
      />
      <Chip x={196} y={112} w={136} label="Mcp-Session-Id" tone="red" />
      <Chip x={548} y={112} w={136} label="Version + caps" tone="accent" />
      <Chip x={461} y={340} w={150} label="No session store" tone="ghost" />
      <Remark x={16} y={430}>
        Any instance can serve any request, so scaling out is only adding instances.
      </Remark>
    </>
  );
}

const AUTH_STEPS = [
  { label: "401", lines: ["WWW-Authenticate", "resource_metadata"] },
  { label: "Metadata", lines: ["RFC 9728", "names the AS"] },
  { label: "Register", lines: ["Client ID", "metadata document"] },
  { label: "Authorize", lines: ["resource =", "server URL"] },
  { label: "Validate aud", lines: ["Every request", "no passthrough"] },
];

const AUTH_W = 116;

const AUTH_NODES: NodeSpec[] = [
  ...AUTH_STEPS.map(({ label }, i) => ({
    id: `auth${i}`,
    x: 16 + i * (AUTH_W + 26),
    y: 56,
    w: AUTH_W,
    h: 84,
    label,
    icon: (["lock", "doc", "card", "key", "shield"] as const)[i] ?? "lock",
    stack: true,
    accent: i === AUTH_STEPS.length - 1,
  })),
  {
    id: "downstream",
    x: 396,
    y: 196,
    w: 308,
    label: "Downstream API",
    sub: "Called with the server’s own credentials",
    icon: "cloud",
  },
];

function McpAuthFlow() {
  return (
    <>
      {AUTH_STEPS.map(({ label, lines }, i) => (
        <g key={label} data-d="fade">
          {lines.map((line, row) => (
            <Sub
              key={line}
              x={16 + i * (AUTH_W + 26) + AUTH_W / 2}
              y={22 + row * 14}
              anchor="middle"
            >
              {line}
            </Sub>
          ))}
        </g>
      ))}
      <Graph
        nodes={AUTH_NODES}
        links={[
          ...AUTH_STEPS.slice(1).map((_, i) => ({ from: `auth${i}`, to: `auth${i + 1}` })),
          { from: `auth${AUTH_STEPS.length - 1}`, to: "downstream" },
        ]}
      />
      <Chip x={124} y={212} w={200} label="No token passthrough" tone="red" />
      <Remark x={16} y={290}>
        Each step is a standard: RFC 9728 for discovery, RFC 8707 for the audience, OAuth 2.1
        throughout.
      </Remark>
    </>
  );
}

const PROMPT_TOP = 68;

const PROMPT_STEP = 42;

const PROMPTS = [
  {
    x: 16,
    title: "Cacheable",
    blocks: ["Tools", "System prompt", "Tenant context", "Conversation", "New message"],
    fresh: 4,
    from: 0,
    to: 3,
    note: "Read from cache",
    broken: false,
  },
  {
    x: 384,
    title: "Never cached",
    blocks: ["Timestamp", "Tools", "System prompt", "Tenant context", "Conversation"],
    fresh: 0,
    from: 1,
    to: 4,
    note: "Full price",
    broken: true,
  },
];

function PromptPrefix() {
  return (
    <>
      {PROMPTS.map(({ x, title, blocks, fresh, from, to, note, broken }) => {
        const top = PROMPT_TOP + from * PROMPT_STEP;
        const bottom = PROMPT_TOP + to * PROMPT_STEP + 32;
        return (
          <g key={title}>
            <Panel x={x} y={16} w={320} h={268} title={title} />
            {blocks.map((block, i) => {
              const y = PROMPT_TOP + i * PROMPT_STEP;
              return (
                <g key={block} data-d="node">
                  <rect
                    x={x + 16}
                    y={y}
                    width={176}
                    height={32}
                    rx={8}
                    strokeWidth={1.5}
                    className={
                      i !== fresh
                        ? "fill-hover stroke-line-strong"
                        : broken
                          ? "fill-red/15 stroke-red"
                          : "fill-accent/10 stroke-accent"
                    }
                  />
                  <Label x={x + 30} y={y + 20} size={10}>
                    {block}
                  </Label>
                </g>
              );
            })}
            <g data-d="fade">
              <path
                d={`M${x + 200} ${top} H${x + 208} V${bottom} H${x + 200}`}
                strokeWidth={1.5}
                className={broken ? "stroke-red" : "stroke-accent"}
              />
            </g>
            <Remark x={x + 218} y={(top + bottom) / 2 + 4}>
              {note}
            </Remark>
          </g>
        );
      })}
      <Remark x={16} y={314}>
        The cache matches an exact prefix. One change invalidates everything below it.
      </Remark>
    </>
  );
}

const GATEWAY_NODES: NodeSpec[] = [
  {
    id: "features",
    x: 16,
    y: 44,
    w: 160,
    label: "Features",
    sub: "Chat, drafting",
    icon: "layout",
  },
  { id: "agents", x: 16, y: 132, w: 160, label: "Agents", sub: "Capped per run", icon: "spark" },
  { id: "reserve", x: 250, y: 48, w: 210, h: 42, label: "Reserve budget", icon: "lock" },
  { id: "pick", x: 250, y: 104, w: 210, h: 42, label: "Pick model", icon: "route" },
  { id: "call", x: 250, y: 160, w: 210, h: 42, label: "Call provider", icon: "cloud" },
  { id: "settle", x: 250, y: 216, w: 210, h: 42, label: "Settle cost", icon: "check" },
  {
    id: "providers",
    x: 536,
    y: 153,
    w: 168,
    label: "Providers",
    sub: "Live or batch",
    icon: "cloud",
  },
  {
    id: "over",
    x: 536,
    y: 41,
    w: 168,
    label: "Over budget",
    sub: "Downgrade or queue",
    icon: "flag",
  },
  {
    id: "ledger",
    x: 250,
    y: 312,
    w: 210,
    label: "Ledger",
    sub: "Tenant, feature, run",
    icon: "db",
    accent: true,
  },
];

function LlmGateway() {
  return (
    <>
      <Zone x={230} y={16} w={250} h={258} label="LLM gateway" />
      <Graph
        nodes={GATEWAY_NODES}
        links={[
          { from: "features", to: "reserve" },
          { from: "agents", to: "reserve" },
          { from: "reserve", to: "pick" },
          { from: "pick", to: "call" },
          { from: "call", to: "settle" },
          { from: "call", to: "providers" },
          { from: "settle", to: "ledger" },
        ]}
      />
      <Wire d="M460 69 H534" dashed className="stroke-red text-red">
        <ArrowHead x={534} y={69} />
      </Wire>
      <Remark x={16} y={398}>
        Reserving first stops parallel requests from all slipping under the same limit.
      </Remark>
    </>
  );
}

export const architectureDiagrams = {
  cellRouter: { height: 364, Art: CellRouter },
  shuffleShards: { height: 290, Art: ShuffleShards },
  workflowSprawl: { height: 360, Art: WorkflowSprawl },
  journalReplay: { height: 278, Art: JournalReplay },
  retryBudget: { height: 288, Art: RetryBudget },
  degradeLadder: { height: 314, Art: DegradeLadder },
  statelessMcp: { height: 446, Art: StatelessMcp },
  mcpAuthFlow: { height: 306, Art: McpAuthFlow },
  promptPrefix: { height: 330, Art: PromptPrefix },
  llmGateway: { height: 414, Art: LlmGateway },
} satisfies Partial<Record<PostDiagramName, DiagramArt>>;
