import { ArrowHead } from "@/components/article/ArtParts";
import {
  Chip,
  DownHead,
  Graph,
  Note,
  PANEL,
  Panel,
  Remark,
  Sub,
  UpHead,
  Wire,
  Zone,
  type DiagramArt,
  type NodeSpec,
} from "@/components/article/DiagramParts";
import type { PostDiagramName } from "@/data/posts";

const CANARY_STAGES = [
  { label: "5%", weight: 5 },
  { label: "Analyse", checks: ["Errors < 1%", "p95 < 400 ms"] },
  { label: "25%", weight: 25 },
  { label: "Analyse", checks: ["Errors < 1%", "p95 < 400 ms"] },
  { label: "50%", weight: 50 },
  { label: "Analyse", checks: ["Saturation", "Business KPI"] },
  { label: "100%", weight: 100 },
];

const CANARY_W = 80;

const CANARY_NODES: NodeSpec[] = CANARY_STAGES.map(({ label, weight }, i) => ({
  id: `stage${i}`,
  x: 16 + i * 100,
  y: 16,
  w: CANARY_W,
  h: 84,
  label,
  icon: weight === undefined ? "shield" : "route",
  stack: true,
  accent: weight === 100,
}));

const ROLLBACK_NODE: NodeSpec[] = [
  {
    id: "rollback",
    x: 210,
    y: 196,
    w: 300,
    label: "Abort and roll back",
    sub: "Stable keeps 100%, no one paged",
    icon: "refresh",
  },
];

const GATE_DROPS = [
  { from: 156, to: 260 },
  { from: 356, to: 356 },
  { from: 556, to: 460 },
];

const DROP_TURN = 8;

function gateDrop(from: number, to: number) {
  if (from === to) return `M${from} 146 V184`;
  const turn = Math.sign(to - from) * DROP_TURN;
  return `M${from} 146 V160 Q${from} 168 ${from + turn} 168 H${to - turn} Q${to} 168 ${to} 176 V184`;
}

function CanarySteps() {
  return (
    <>
      <Graph
        nodes={[...CANARY_NODES, ...ROLLBACK_NODE]}
        links={CANARY_NODES.slice(1).map((node, i) => ({ from: `stage${i}`, to: node.id }))}
      />
      {CANARY_STAGES.map(({ weight, checks }, i) => {
        const x = 16 + i * 100;
        if (weight !== undefined) {
          return (
            <g key={i} data-d="bar">
              <rect
                x={x}
                y={112}
                width={CANARY_W}
                height={10}
                rx={5}
                strokeWidth={1.5}
                className="stroke-line-strong"
              />
              <rect
                x={x}
                y={112}
                width={(CANARY_W * weight) / 100}
                height={10}
                rx={5}
                stroke="none"
                className="fill-accent"
              />
            </g>
          );
        }
        return (
          <g key={i} data-d="fade">
            {(checks ?? []).map((check, line) => (
              <Sub key={check} x={x + CANARY_W / 2} y={120 + line * 14} anchor="middle">
                {check}
              </Sub>
            ))}
          </g>
        );
      })}
      {GATE_DROPS.map(({ from, to }) => (
        <Wire key={from} d={gateDrop(from, to)} dashed port={false} className="stroke-red text-red">
          <DownHead x={to} y={194} />
        </Wire>
      ))}
      <Note x={360} y={284} anchor="middle">
        Each gate compares canary pods with stable pods, not with last week
      </Note>
    </>
  );
}

const DEPLOY_NODES: NodeSpec[] = [
  {
    id: "merge",
    x: 16,
    y: 36,
    w: 210,
    label: "Merge",
    sub: "Main stays releasable",
    icon: "branch",
  },
  { id: "image", x: 255, y: 36, w: 210, label: "Image", sub: "Built once, signed", icon: "box" },
  {
    id: "prod",
    x: 494,
    y: 36,
    w: 210,
    label: "Production",
    sub: "Flag off: code is dark",
    icon: "server",
  },
];

const RELEASE_NODES: NodeSpec[] = [
  { id: "staff", x: 16, y: 162, w: 160, label: "Staff", sub: "Dogfood first", icon: "users" },
  { id: "one", x: 192, y: 162, w: 160, label: "1% of users", sub: "Watch errors", icon: "chart" },
  { id: "beta", x: 368, y: 162, w: 160, label: "Beta tenants", sub: "Opted in", icon: "flag" },
  {
    id: "all",
    x: 544,
    y: 162,
    w: 160,
    label: "Everyone",
    sub: "Delete the flag",
    icon: "globe",
    accent: true,
  },
];

function DeployRelease() {
  return (
    <>
      <Note x={704} y={24} anchor="end">
        Deploy: code reaches servers
      </Note>
      <Note x={704} y={150} anchor="end">
        Release: people see it
      </Note>
      <Graph
        nodes={[...DEPLOY_NODES, ...RELEASE_NODES]}
        links={[
          { from: "merge", to: "image" },
          { from: "image", to: "prod" },
          { from: "prod", to: "staff", dashed: true },
          { from: "staff", to: "one" },
          { from: "one", to: "beta" },
          { from: "beta", to: "all" },
        ]}
      />
      <Wire
        d="M624 218 V238 Q624 246 616 246 H104 Q96 246 96 238 V222"
        dashed
        className="stroke-red text-red"
      >
        <UpHead x={96} y={220} />
      </Wire>
      <Remark x={360} y={270} anchor="middle">
        Kill switch: back to off in seconds, without a deploy
      </Remark>
    </>
  );
}

const CHAIN_STAGES = [
  {
    label: "Source",
    icon: "branch",
    threat: "Stolen token",
    control: "Passkeys, short tokens",
  },
  {
    label: "Dependencies",
    icon: "box",
    threat: "Malicious update",
    control: "Lockfile + cooldown",
  },
  {
    label: "Build",
    icon: "refresh",
    threat: "Tampered workflow",
    control: "Pinned actions, OIDC",
  },
  {
    label: "Artifact",
    icon: "lock",
    threat: "Swapped image",
    control: "Provenance, signature",
  },
  {
    label: "Deploy",
    icon: "server",
    threat: "Unsigned image runs",
    control: "Verify at admission",
  },
] as const;

function SupplyChain() {
  return (
    <>
      <g className="text-red">
        <Note x={16} y={22}>
          Threat
        </Note>
      </g>
      <Graph
        nodes={CHAIN_STAGES.map(({ label, icon }, i) => ({
          id: label,
          x: 16 + i * 143,
          y: 112,
          w: 116,
          h: 84,
          label,
          icon,
          stack: true,
          accent: label === "Artifact",
        }))}
        links={CHAIN_STAGES.slice(1).map(({ label }, i) => ({
          from: CHAIN_STAGES[i]?.label ?? "",
          to: label,
        }))}
      />
      {CHAIN_STAGES.map(({ label, threat, control }, i) => {
        const x = 16 + i * 143;
        const centre = x + 58;
        return (
          <g key={label}>
            <g data-d="node">
              <rect
                x={x - 6}
                y={32}
                width={128}
                height={40}
                rx={10}
                strokeWidth={1.5}
                className="fill-red/15 stroke-red"
              />
              <Sub x={centre} y={56} anchor="middle">
                {threat}
              </Sub>
            </g>
            <Wire d={`M${centre} 72 V106`} dashed className="stroke-red text-red">
              <DownHead x={centre} y={108} />
            </Wire>
            <g data-d="node">
              <rect
                x={x - 6}
                y={232}
                width={128}
                height={40}
                rx={10}
                strokeWidth={1.5}
                className="fill-accent/10 stroke-accent"
              />
              <Sub x={centre} y={256} anchor="middle">
                {control}
              </Sub>
            </g>
            <Wire d={`M${centre} 232 V202`}>
              <UpHead x={centre} y={200} />
            </Wire>
          </g>
        );
      })}
      <Note x={16} y={292}>
        Control
      </Note>
      <Remark x={704} y={292} anchor="end">
        Signing the image does nothing for a poisoned dependency. Each stage needs its own.
      </Remark>
    </>
  );
}

const SIGN_NODES: NodeSpec[] = [
  { id: "ci", x: 16, y: 30, w: 160, label: "CI job", sub: "OIDC identity", icon: "refresh" },
  { id: "fulcio", x: 200, y: 30, w: 170, label: "Fulcio", sub: "10-minute cert", icon: "key" },
  { id: "rekor", x: 394, y: 30, w: 170, label: "Rekor", sub: "Public log", icon: "list" },
  {
    id: "registry",
    x: 200,
    y: 170,
    w: 170,
    label: "Registry",
    sub: "Image + attestation",
    icon: "box",
  },
  {
    id: "admission",
    x: 394,
    y: 170,
    w: 170,
    label: "Admission",
    sub: "Checks the identity",
    icon: "shield",
    accent: true,
  },
  { id: "pod", x: 588, y: 170, w: 116, label: "Pod", sub: "Runs", icon: "server" },
];

function SignedBuild() {
  return (
    <>
      <Graph
        nodes={SIGN_NODES}
        links={[
          { from: "ci", to: "fulcio" },
          { from: "fulcio", to: "rekor", dashed: true },
          { from: "ci", to: "registry", down: true, fromX: 96, toX: 285 },
          { from: "registry", to: "admission" },
          { from: "admission", to: "pod" },
        ]}
      />
      <Wire d="M479 170 V88" dashed>
        <UpHead x={479} y={88} />
      </Wire>
      <Remark x={489} y={132}>
        Is it in the log?
      </Remark>
      <g className="text-red">
        <Note x={394} y={252}>
          Wrong workflow or no signature: rejected
        </Note>
      </g>
      <Remark x={16} y={286}>
        The policy names a repo, a workflow file and a branch, never a key someone could leak.
      </Remark>
    </>
  );
}

const SHARE_SCALE = 0.25;

function HybridHandshake() {
  return (
    <>
      <Graph
        nodes={[
          {
            id: "client",
            x: 16,
            y: 40,
            w: 150,
            h: 130,
            label: "Client",
            icon: "monitor",
            stack: true,
          },
          {
            id: "server",
            x: 554,
            y: 40,
            w: 150,
            h: 130,
            label: "Server",
            icon: "server",
            stack: true,
          },
          {
            id: "mlkem",
            x: 120,
            y: 196,
            w: 200,
            label: "ML-KEM secret",
            sub: "32 bytes",
            icon: "key",
          },
          {
            id: "x25519",
            x: 400,
            y: 196,
            w: 200,
            label: "X25519 secret",
            sub: "32 bytes",
            icon: "key",
          },
          {
            id: "schedule",
            x: 230,
            y: 288,
            w: 260,
            label: "Key schedule",
            sub: "64-byte input, both secrets",
            icon: "lock",
            accent: true,
          },
        ]}
        links={[
          { from: "mlkem", to: "schedule", toX: 320 },
          { from: "x25519", to: "schedule", toX: 400 },
        ]}
      />
      <Note x={360} y={56} anchor="middle">
        ClientHello, 1,216-byte share
      </Note>
      <Wire d="M166 68 H542">
        <ArrowHead x={552} y={68} />
      </Wire>
      <g data-d="bar">
        <rect
          x={200}
          y={84}
          width={32 * SHARE_SCALE}
          height={18}
          rx={3}
          strokeWidth={1.5}
          className={PANEL}
        />
        <rect
          x={212}
          y={84}
          width={1184 * SHARE_SCALE}
          height={18}
          rx={3}
          stroke="none"
          className="fill-accent"
        />
      </g>
      <Remark x={200} y={120}>
        X25519, 32 B
      </Remark>
      <Remark x={508} y={120} anchor="end">
        ML-KEM-768 key, 1,184 B
      </Remark>
      <Note x={360} y={142} anchor="middle">
        ServerHello, 1,120-byte share
      </Note>
      <Wire d="M554 154 H178">
        <ArrowHead x={168} y={154} angle={180} />
      </Wire>
      <Remark x={704} y={376} anchor="end">
        Breaking the connection means breaking both algorithms.
      </Remark>
    </>
  );
}

const PQ_STAGES = [
  { label: "Inventory", sub: "Every endpoint", share: null },
  { label: "Edge", sub: "CDN, balancer", share: 95 },
  { label: "Origins", sub: "Behind the edge", share: 60 },
  { label: "Internal", sub: "Mesh, services", share: 40 },
  { label: "Clients", sub: "Apps and SDKs", share: 15 },
];

const PQ_W = 116;

const PQ_NODES: NodeSpec[] = PQ_STAGES.map(({ label }, i) => ({
  id: `pq${i}`,
  x: 16 + i * (PQ_W + 26),
  y: 16,
  w: PQ_W,
  h: 84,
  label,
  icon: (["list", "globe", "server", "layers", "monitor"] as const)[i] ?? "list",
  stack: true,
  accent: i === 1,
}));

function PqRollout() {
  return (
    <>
      <Graph
        nodes={PQ_NODES}
        links={PQ_NODES.slice(1).map((node, i) => ({ from: `pq${i}`, to: node.id }))}
      />
      {PQ_STAGES.map(({ label, sub, share }, i) => {
        const x = 16 + i * (PQ_W + 26);
        return (
          <g key={label}>
            <Remark x={x + PQ_W / 2} y={120} anchor="middle">
              {sub}
            </Remark>
            {share !== null && (
              <>
                <g data-d="bar">
                  <rect
                    x={x}
                    y={134}
                    width={PQ_W}
                    height={10}
                    rx={5}
                    strokeWidth={1.5}
                    className="stroke-line-strong"
                  />
                  <rect
                    x={x}
                    y={134}
                    width={(PQ_W * share) / 100}
                    height={10}
                    rx={5}
                    stroke="none"
                    className="fill-accent"
                  />
                </g>
                <Remark x={x + PQ_W / 2} y={164} anchor="middle">
                  {`${share}% hybrid`}
                </Remark>
              </>
            )}
          </g>
        );
      })}
      <Wire d="M442 186 V194 H700 V186" dashed port={false} bare className="stroke-red text-red" />
      <Remark x={700} y={214} anchor="end">
        Keep the X25519 fallback until old peers are gone
      </Remark>
      <Remark x={16} y={250}>
        Illustrative shares. Measure the negotiated group at every hop.
      </Remark>
    </>
  );
}

const SECOND = 13.26;

const TRACE_LEFT = 200;

const TRACE_ROWS = [
  { name: "invoke_agent support-assistant", from: 0, to: 38, depth: 0, tone: "root" },
  { name: "chat", from: 0.2, to: 4.1, depth: 1, tone: "plain", note: "1,840 in / 96 out" },
  { name: "execute_tool search_orders", from: 4.3, to: 6, depth: 1, tone: "plain" },
  { name: "chat", from: 6.2, to: 9.4, depth: 1, tone: "plain", note: "2,410 in / 120 out" },
  {
    name: "execute_tool refund_policy",
    from: 9.6,
    to: 10.4,
    depth: 1,
    tone: "error",
    note: "error.type: timeout, retried",
  },
  {
    name: "execute_tool refund_policy",
    from: 10.6,
    to: 27.5,
    depth: 1,
    tone: "slow",
    note: "17 s",
  },
  { name: "chat", from: 27.8, to: 38, depth: 1, tone: "plain", note: "3,950 in / 410 out" },
] as const;

const TRACE_TONES = {
  root: PANEL,
  plain: "fill-line-strong stroke-line-strong",
  error: "fill-red/15 stroke-red",
  slow: "fill-accent stroke-accent",
} as const;

function at(seconds: number) {
  return TRACE_LEFT + seconds * SECOND;
}

function AgentSpanTree() {
  return (
    <>
      {[0, 10, 20, 30].map((tick) => (
        <g key={tick} data-d="fade">
          <path
            d={`M${at(tick)} 30 V286`}
            strokeWidth={1}
            strokeDasharray="2 6"
            className="stroke-line"
          />
          <Sub x={at(tick) + 4} y={26}>
            {`${tick} s`}
          </Sub>
        </g>
      ))}
      {TRACE_ROWS.map((row, i) => {
        const y = 56 + i * 34;
        const end = at(row.to);
        const note = "note" in row ? row.note : null;
        const noteLeft = end > 600;
        return (
          <g key={`${row.name}-${row.from}`}>
            <Sub x={16 + row.depth * 12} y={y + 4}>
              {row.name}
            </Sub>
            <g data-d="bar">
              <rect
                x={at(row.from)}
                y={y - 9}
                width={end - at(row.from)}
                height={18}
                rx={4}
                strokeWidth={1.5}
                className={TRACE_TONES[row.tone]}
              />
            </g>
            {note && (
              <Remark
                x={noteLeft ? at(row.from) - 8 : end + 8}
                y={y + 4}
                anchor={noteLeft ? "end" : "start"}
              >
                {note}
              </Remark>
            )}
          </g>
        );
      })}
      <Remark x={16} y={310}>
        Token counts sit on the inference spans. The longest bar is a tool, not the model.
      </Remark>
    </>
  );
}

const PIPELINE_NODES: NodeSpec[] = [
  {
    id: "app",
    x: 16,
    y: 96,
    w: 170,
    label: "Application",
    sub: "Content capture off",
    icon: "layout",
  },
  {
    id: "redact",
    x: 246,
    y: 72,
    w: 250,
    h: 48,
    label: "Strip content",
    sub: "Delete message attributes",
    icon: "shield",
  },
  {
    id: "sample",
    x: 246,
    y: 136,
    w: 250,
    h: 48,
    label: "Tail sampling",
    sub: "Errors, slow, 10% baseline",
    icon: "clock",
  },
  {
    id: "export",
    x: 246,
    y: 192,
    w: 250,
    h: 44,
    label: "Export",
    sub: "Whole traces only",
    icon: "route",
  },
  {
    id: "backend",
    x: 556,
    y: 186,
    w: 148,
    label: "Backend",
    sub: "Spans, metrics",
    icon: "chart",
    accent: true,
  },
  {
    id: "content",
    x: 226,
    y: 280,
    w: 290,
    label: "Content store",
    sub: "Restricted, short retention",
    icon: "lock",
  },
];

function TelemetryPipeline() {
  return (
    <>
      <Zone x={226} y={40} w={290} h={210} label="Collector" />
      <Graph
        nodes={PIPELINE_NODES}
        links={[
          { from: "app", to: "redact" },
          { from: "redact", to: "sample" },
          { from: "sample", to: "export" },
          { from: "export", to: "backend" },
          { from: "app", to: "content", dashed: true, fromY: 140 },
        ]}
      />
      <Wire d="M516 308 H620 Q630 308 630 298 V256" dashed>
        <UpHead x={630} y={246} />
      </Wire>
      <Remark x={620} y={296} anchor="end">
        Reference only
      </Remark>
      <Remark x={16} y={366}>
        Prompts and outputs never reach the observability backend; a reference links them to the
        trace.
      </Remark>
    </>
  );
}

const TIERS = [
  {
    title: "Process sandbox",
    used: "Claude Code, Codex CLI",
    layers: [
      { label: "Agent", sub: "Your files, your shell", icon: "spark" },
      { label: "OS sandbox", sub: "Seatbelt, bubblewrap", icon: "shield" },
      { label: "Host kernel", sub: "Shared with the agent", icon: "server" },
    ],
  },
  {
    title: "User-space kernel",
    used: "claude.ai containers",
    layers: [
      { label: "Agent", sub: "Ephemeral container", icon: "box" },
      { label: "gVisor", sub: "Intercepts syscalls", icon: "shield" },
      { label: "Host kernel", sub: "Few syscalls reach it", icon: "server" },
    ],
  },
  {
    title: "MicroVM",
    used: "Docker Sandboxes, Cowork",
    layers: [
      { label: "Agent", sub: "Own filesystem", icon: "box" },
      { label: "Guest kernel", sub: "On a hypervisor", icon: "layers" },
      { label: "Host kernel", sub: "Behind the hypervisor", icon: "server" },
    ],
  },
] as const;

const TIER_X = 236;

const TIER_NODES: NodeSpec[] = TIERS.flatMap(({ layers }, column) =>
  layers.map(({ label, sub, icon }, row) => ({
    id: `tier${column}-${row}`,
    x: 32 + column * TIER_X,
    y: 72 + row * 56,
    w: 184,
    h: 44,
    label,
    sub,
    icon,
    accent: row === 1,
  })),
);

function SandboxTiers() {
  return (
    <>
      {TIERS.map(({ title, used }, column) => (
        <g key={title}>
          <Panel x={16 + column * TIER_X} y={16} w={216} h={236} title={title} />
          <Remark x={124 + column * TIER_X} y={276} anchor="middle">
            {used}
          </Remark>
        </g>
      ))}
      <Graph
        nodes={TIER_NODES}
        links={TIERS.flatMap((_, column) => [
          { from: `tier${column}-0`, to: `tier${column}-1` },
          { from: `tier${column}-1`, to: `tier${column}-2` },
        ])}
      />
      <Wire d="M16 306 H692">
        <ArrowHead x={702} y={306} />
      </Wire>
      <Remark x={16} y={330}>
        Lower overhead, shared kernel
      </Remark>
      <Remark x={704} y={330} anchor="end">
        Stronger isolation, own kernel
      </Remark>
    </>
  );
}

const EGRESS_NODES: NodeSpec[] = [
  {
    id: "agent",
    x: 36,
    y: 84,
    w: 196,
    label: "Agent",
    sub: "Shell, tools, commands",
    icon: "spark",
  },
  {
    id: "proxy",
    x: 300,
    y: 128,
    w: 184,
    h: 72,
    label: "Egress proxy",
    sub: "Allowlist, swap, log",
    icon: "shield",
    accent: true,
  },
  { id: "registry", x: 532, y: 40, w: 172, label: "Registry", sub: "Allowed", icon: "box" },
  {
    id: "codehost",
    x: 532,
    y: 120,
    w: 172,
    label: "Code host",
    sub: "Real token added",
    icon: "branch",
  },
  {
    id: "unknown",
    x: 532,
    y: 204,
    w: 172,
    label: "Unknown host",
    sub: "Blocked",
    icon: "globe",
  },
  {
    id: "metadata",
    x: 532,
    y: 280,
    w: 172,
    label: "Metadata",
    sub: "169.254.169.254",
    icon: "cloud",
  },
];

const BLOCKED = [
  { y: 232, d: "M484 176 C500 176 500 232 510 232" },
  { y: 308, d: "M484 188 C498 188 498 308 510 308" },
];

function EgressProxy() {
  return (
    <>
      <Zone x={16} y={40} w={236} h={196} label="Sandbox" meta="No credentials" />
      <Chip x={46} y={176} w={176} label="Token: placeholder" tone="ghost" />
      <Graph
        nodes={EGRESS_NODES}
        links={[
          { from: "agent", to: "proxy", toY: 148 },
          { from: "proxy", to: "registry", fromY: 146 },
          { from: "proxy", to: "codehost", fromY: 156 },
        ]}
      />
      {BLOCKED.map(({ y, d }) => (
        <g key={y} className="text-red">
          <Wire d={d} dashed port={false} bare className="stroke-red" />
          <path
            data-d="fade"
            d={`M515 ${y - 5} L525 ${y + 5} M525 ${y - 5} L515 ${y + 5}`}
            strokeWidth={2}
            className="stroke-red"
          />
        </g>
      ))}
      <Remark x={16} y={364}>
        Only the proxy holds credentials, and only the proxy can reach the network.
      </Remark>
    </>
  );
}

const CRA_NODES: NodeSpec[] = [
  {
    id: "warning",
    x: 110,
    y: 150,
    w: 176,
    label: "Early warning",
    sub: "Product, countries",
    icon: "bolt",
  },
  {
    id: "notice",
    x: 306,
    y: 150,
    w: 176,
    label: "Notification",
    sub: "Nature, mitigations",
    icon: "doc",
  },
  {
    id: "exploited",
    x: 500,
    y: 20,
    w: 204,
    label: "Exploited flaw",
    sub: "Report 14 days after a fix",
    icon: "shield",
    accent: true,
  },
  {
    id: "incident",
    x: 500,
    y: 92,
    w: 204,
    label: "Severe incident",
    sub: "Report one month later",
    icon: "flag",
    accent: true,
  },
];

const CRA_MARKS = [
  { x: 198, label: "24 hours" },
  { x: 394, label: "72 hours" },
];

function CraClock() {
  return (
    <>
      <Wire d="M92 84 H394" port={false} bare />
      <Wire d="M394 84 C450 84 440 48 486 48 H498" port={false}>
        <ArrowHead x={498} y={48} />
      </Wire>
      <Wire d="M394 84 C450 84 440 120 486 120 H498" port={false}>
        <ArrowHead x={498} y={120} />
      </Wire>
      <Chip x={16} y={72} w={76} label="Aware" tone="accent" />
      {CRA_MARKS.map(({ x, label }) => (
        <g key={label}>
          <path data-d="fade" d={`M${x} 84 V150`} strokeWidth={1.5} strokeDasharray="5 5" />
          <circle data-d="fade" cx={x} cy={84} r={6} stroke="none" className="fill-accent" />
          <Note x={x} y={62} anchor="middle">
            {label}
          </Note>
        </g>
      ))}
      <Graph nodes={CRA_NODES} links={[]} />
      <Remark x={16} y={242}>
        The clock starts when you become aware, not when the investigation ends.
      </Remark>
    </>
  );
}

const INVENTORY_ROWS = ["4.2 current", "4.1 supported", "3.9 supported"];

const INVENTORY_NODES: NodeSpec[] = [
  { id: "build", x: 16, y: 78, w: 166, label: "Build", sub: "Artefact and SBOM", icon: "box" },
  { id: "feeds", x: 16, y: 240, w: 166, label: "Advisories", sub: "Known flaws", icon: "globe" },
  {
    id: "match",
    x: 246,
    y: 240,
    w: 188,
    label: "Match",
    sub: "Every live release",
    icon: "route",
    accent: true,
  },
  {
    id: "triage",
    x: 500,
    y: 240,
    w: 204,
    label: "Triage",
    sub: "Can it be exploited here?",
    icon: "users",
  },
  {
    id: "fix",
    x: 500,
    y: 136,
    w: 204,
    label: "Yes: fix it",
    sub: "Report it if exploited",
    icon: "bolt",
  },
  {
    id: "record",
    x: 500,
    y: 344,
    w: 204,
    label: "No: record it",
    sub: "Keep the reasoning",
    icon: "doc",
  },
];

function SbomInventory() {
  return (
    <>
      <Panel x={236} y={20} w={208} h={164} title="Release inventory" />
      {INVENTORY_ROWS.map((row, i) => (
        <Chip key={row} x={252} y={74 + i * 34} w={176} label={row} />
      ))}
      <Graph
        nodes={INVENTORY_NODES}
        links={[
          { from: "feeds", to: "match" },
          { from: "match", to: "triage" },
          { from: "triage", to: "record" },
        ]}
      />
      <Wire d="M182 106 H234">
        <ArrowHead x={234} y={106} />
      </Wire>
      <Wire d="M340 184 V228">
        <DownHead x={340} y={238} />
      </Wire>
      <Wire d="M602 240 V204">
        <UpHead x={602} y={194} />
      </Wire>
      <Remark x={16} y={386}>
        One SBOM per release, kept for as long as that release is supported.
      </Remark>
    </>
  );
}

export const devopsDiagrams = {
  canarySteps: { height: 298, Art: CanarySteps },
  deployRelease: { height: 284, Art: DeployRelease },
  supplyChain: { height: 304, Art: SupplyChain },
  signedBuild: { height: 300, Art: SignedBuild },
  hybridHandshake: { height: 392, Art: HybridHandshake },
  pqRollout: { height: 266, Art: PqRollout },
  agentSpanTree: { height: 326, Art: AgentSpanTree },
  telemetryPipeline: { height: 382, Art: TelemetryPipeline },
  sandboxTiers: { height: 346, Art: SandboxTiers },
  egressProxy: { height: 380, Art: EgressProxy },
  craClock: { height: 258, Art: CraClock },
  sbomInventory: { height: 416, Art: SbomInventory },
} satisfies Partial<Record<PostDiagramName, DiagramArt>>;
