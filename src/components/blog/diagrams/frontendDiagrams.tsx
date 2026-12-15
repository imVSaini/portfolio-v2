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
  UpHead,
  Wire,
  Zone,
  type DiagramArt,
  type NodeSpec,
} from "@/components/article/DiagramParts";
import type { PostDiagramName } from "@/data/posts";
import { cn } from "@/lib/cn";

const TREE_NODES: NodeSpec[] = [
  { id: "page", x: 260, y: 16, w: 200, label: "Page", sub: "Server · static", icon: "layout" },
  { id: "header", x: 16, y: 116, w: 200, label: "Header", sub: "Server · static", icon: "layout" },
  {
    id: "products",
    x: 260,
    y: 116,
    w: 200,
    label: "Products",
    sub: "Server · use cache",
    icon: "box",
  },
  {
    id: "reviews",
    x: 504,
    y: 116,
    w: 200,
    label: "Reviews",
    sub: "Server · streamed",
    icon: "list",
  },
  {
    id: "search",
    x: 16,
    y: 216,
    w: 200,
    label: "Search box",
    sub: "Client · input state",
    icon: "monitor",
    accent: true,
  },
  {
    id: "cart",
    x: 260,
    y: 216,
    w: 200,
    label: "Add to cart",
    sub: "Client · click handler",
    icon: "card",
    accent: true,
  },
  {
    id: "form",
    x: 504,
    y: 216,
    w: 200,
    label: "Review form",
    sub: "Client · form state",
    icon: "doc",
    accent: true,
  },
];

function ServerTree() {
  return (
    <>
      <Graph
        nodes={TREE_NODES}
        links={[
          { from: "page", to: "header", fromX: 320 },
          { from: "page", to: "products" },
          { from: "page", to: "reviews", down: true, fromX: 400 },
          { from: "header", to: "search" },
          { from: "products", to: "cart" },
          { from: "reviews", to: "form" },
        ]}
      />
      <g data-d="fade">
        <rect
          x={16}
          y={292}
          width={14}
          height={14}
          rx={4}
          strokeWidth={1.5}
          className={PANEL_ACCENT}
        />
        <Sub x={38} y={303}>
          Client component: ships JavaScript and hydrates
        </Sub>
        <rect x={372} y={292} width={14} height={14} rx={4} strokeWidth={1.5} className={PANEL} />
        <Sub x={394} y={303}>
          Server component: HTML only, no JavaScript
        </Sub>
      </g>
    </>
  );
}

/** Pixels per millisecond on the streaming timeline. */
const MS = 1.3;

const TIMELINE_START = 170;

function at(ms: number) {
  return TIMELINE_START + ms * MS;
}

const STREAMS = [
  {
    name: "Static shell",
    from: 0,
    to: 60,
    tone: "accent",
    note: "Layout, header, cached products",
    inside: false,
  },
  {
    name: "Fallbacks",
    from: 60,
    to: 380,
    tone: "wait",
    note: "Skeletons hold the space until each hole fills",
    inside: true,
  },
  {
    name: "Personal price",
    from: 120,
    to: 210,
    tone: "plain",
    note: "Reads cookies",
    inside: false,
  },
  { name: "Reviews", from: 120, to: 380, tone: "plain", note: "Slow query, last in", inside: true },
  {
    name: "Hydration",
    from: 90,
    to: 240,
    tone: "plain",
    note: "Client leaves only",
    inside: false,
  },
] as const;

const STREAM_TONES = {
  accent: "fill-accent stroke-accent",
  plain: PANEL,
  wait: "stroke-line-strong",
} as const;

const TICKS = [0, 100, 200, 300, 400];

function StreamingShell() {
  return (
    <>
      {STREAMS.map(({ name, from, to, tone, note, inside }, i) => {
        const y = 24 + i * 38;
        const x1 = at(from);
        const x2 = at(to);
        return (
          <g key={name}>
            <Note x={16} y={y + 16}>
              {name}
            </Note>
            <rect
              x={TIMELINE_START}
              y={y}
              width={at(400) - TIMELINE_START}
              height={24}
              rx={7}
              fill="currentColor"
              fillOpacity={0.05}
              stroke="none"
            />
            <rect
              data-d="bar"
              x={x1}
              y={y}
              width={x2 - x1}
              height={24}
              rx={7}
              strokeWidth={1.5}
              {...(tone === "wait" && { strokeDasharray: "5 5" })}
              className={STREAM_TONES[tone]}
            />
            <Remark x={inside ? x1 + 10 : x2 + 8} y={y + 16}>
              {note}
            </Remark>
          </g>
        );
      })}
      <path
        d={`M${TIMELINE_START} 218 H${at(400)}`}
        strokeWidth={1.5}
        className="stroke-line-strong"
      />
      {TICKS.map((tick) => (
        <Remark key={tick} x={at(tick)} y={236} anchor="middle">
          {`${tick} ms`}
        </Remark>
      ))}
      <path
        data-d="fade"
        d={`M${at(60)} 16 V218`}
        strokeWidth={1.5}
        strokeDasharray="5 5"
        className="stroke-accent motion-safe:animate-dash-flow"
      />
      <Chip x={at(60) - 52} y={248} w={104} label="Shell painted" tone="accent" />
      <Remark x={at(400)} y={264} anchor="end">
        Illustrative timings
      </Remark>
    </>
  );
}

const SEGMENTS = [
  { x1: 60, x2: 250, label: "Someone else’s long task", tone: PANEL },
  { x1: 250, x2: 420, label: "Your event handlers", tone: "fill-accent stroke-accent" },
  { x1: 420, x2: 510, label: "Style, layout, paint", tone: PANEL },
];

const PHASE_BRACKETS = [
  { x1: 110, x2: 250, label: "Input delay" },
  { x1: 250, x2: 420, label: "Processing" },
  { x1: 420, x2: 510, label: "Presentation" },
];

function InpAnatomy() {
  return (
    <>
      <Note x={16} y={84}>
        Main thread
      </Note>
      <rect
        x={40}
        y={92}
        width={640}
        height={40}
        rx={10}
        fill="currentColor"
        fillOpacity={0.05}
        stroke="none"
      />
      {SEGMENTS.map(({ x1, x2, label, tone }) => (
        <g key={label} data-d="bar" className={cn(tone !== PANEL && "text-faded-black")}>
          <rect
            x={x1}
            y={92}
            width={x2 - x1}
            height={40}
            rx={8}
            strokeWidth={1.5}
            className={tone}
          />
          <Sub x={x1 + 10} y={116}>
            {label}
          </Sub>
        </g>
      ))}
      <Chip x={80} y={22} w={60} label="Click" tone="accent" />
      <Wire d="M110 46 V88">
        <DownHead x={110} y={90} />
      </Wire>
      <Chip x={462} y={22} w={96} label="Next paint" />
      <Wire d="M510 46 V88">
        <DownHead x={510} y={90} />
      </Wire>
      {PHASE_BRACKETS.map(({ x1, x2, label }) => (
        <g key={label} data-d="fade">
          <path d={`M${x1 + 2} 146 v8 H${x2 - 2} v-8`} strokeWidth={1.5} />
          <Label x={(x1 + x2) / 2} y={176} anchor="middle" size={9}>
            {label}
          </Label>
        </g>
      ))}
      <path data-d="draw" d="M112 196 v8 H508 v-8" strokeWidth={2} className="stroke-accent" />
      <Note x={310} y={232} anchor="middle">
        INP: click to next paint, for the slowest interactions
      </Note>
      <Remark x={310} y={254} anchor="middle">
        Good means 200 ms or less for at least 75% of visits.
      </Remark>
    </>
  );
}

const CHUNK = 44;

const CHUNK_GAP = 8;

const LATER_CHUNKS = Array.from({ length: 7 }, (_, j) => 326 + j * (CHUNK + CHUNK_GAP));

function YieldChunks() {
  return (
    <>
      <Note x={16} y={62}>
        One long task
      </Note>
      <rect
        data-d="bar"
        x={170}
        y={40}
        width={430}
        height={34}
        rx={8}
        strokeWidth={1.5}
        className={PANEL}
      />
      <Remark x={182} y={61}>
        Renders 2,000 rows in one go
      </Remark>
      <rect
        data-d="bar"
        x={600}
        y={40}
        width={50}
        height={34}
        rx={8}
        strokeWidth={1.5}
        className="fill-accent stroke-accent"
      />
      <Chip x={232} y={8} w={56} label="Click" tone="accent" />
      <path data-d="fade" d="M260 32 V40" strokeWidth={1.5} />
      <rect
        data-d="bar"
        x={260}
        y={82}
        width={340}
        height={18}
        rx={5}
        strokeWidth={1.5}
        strokeDasharray="5 5"
        className="fill-red/15 stroke-red"
      />
      <Remark x={270} y={95}>
        The click waits for the whole task
      </Remark>

      <Note x={16} y={172}>
        Yielding chunks
      </Note>
      {[170, 222].map((x) => (
        <rect
          key={x}
          data-d="bar"
          x={x}
          y={150}
          width={CHUNK}
          height={34}
          rx={8}
          strokeWidth={1.5}
          className={PANEL}
        />
      ))}
      <rect
        data-d="bar"
        x={274}
        y={150}
        width={CHUNK}
        height={34}
        rx={8}
        strokeWidth={1.5}
        className="fill-accent stroke-accent"
      />
      {LATER_CHUNKS.map((x) => (
        <rect
          key={x}
          data-d="bar"
          x={x}
          y={150}
          width={CHUNK}
          height={34}
          rx={8}
          strokeWidth={1.5}
          className={PANEL}
        />
      ))}
      <Chip x={232} y={118} w={56} label="Click" tone="accent" />
      <path data-d="fade" d="M260 142 V150" strokeWidth={1.5} />
      <Remark x={274} y={202}>
        Handled after one chunk
      </Remark>
      <Note x={16} y={232}>
        Same work, same total time. The click no longer waits for all of it.
      </Note>
      <Remark x={16} y={252}>
        Between chunks, await scheduler.yield() lets the browser run pending input first.
      </Remark>
    </>
  );
}

const SHELL_NODE: NodeSpec[] = [
  {
    id: "shell",
    x: 260,
    y: 28,
    w: 200,
    label: "App shell",
    sub: "Composes features",
    icon: "layout",
  },
];

const FEATURE_NODES: NodeSpec[] = [
  { id: "deals", x: 32, y: 166, w: 200, label: "Deals", sub: "Owner: Growth", icon: "box" },
  { id: "billing", x: 260, y: 166, w: 200, label: "Billing", sub: "Owner: Payments", icon: "card" },
  {
    id: "reports",
    x: 488,
    y: 166,
    w: 200,
    label: "Reports",
    sub: "Owner: Insights",
    icon: "chart",
  },
];

const UI_NODES: NodeSpec[] = [
  {
    id: "tokens",
    x: 32,
    y: 322,
    w: 200,
    label: "Tokens",
    sub: "Colour, space, type",
    icon: "layers",
  },
  {
    id: "primitives",
    x: 260,
    y: 322,
    w: 200,
    label: "Primitives",
    sub: "Button, Dialog",
    icon: "box",
    accent: true,
  },
  {
    id: "patterns",
    x: 488,
    y: 322,
    w: 200,
    label: "Patterns",
    sub: "Forms, tables",
    icon: "layout",
  },
];

function ModuleBoundaries() {
  return (
    <>
      <Zone x={16} y={16} w={688} h={84} label="apps/web" meta="Routes, layout" />
      <Zone x={16} y={128} w={688} h={140} label="packages/features" />
      <Zone x={16} y={292} w={688} h={100} label="packages/ui · design system" />
      <Graph
        nodes={[...SHELL_NODE, ...FEATURE_NODES, ...UI_NODES]}
        links={[
          { from: "shell", to: "deals", fromX: 320 },
          { from: "shell", to: "billing" },
          { from: "shell", to: "reports", down: true, fromX: 400 },
          { from: "deals", to: "primitives", down: true, toX: 320 },
          { from: "billing", to: "primitives", fromX: 380, toX: 380 },
          { from: "reports", to: "patterns" },
          { from: "tokens", to: "primitives" },
          { from: "primitives", to: "patterns" },
        ]}
      />
      {FEATURE_NODES.map(({ id, x }) => (
        <Chip key={id} x={x + 112} y={154} w={76} label="index.ts" tone="accent" />
      ))}
      <Wire d="M160 222 C160 252 300 252 300 226" dashed className="stroke-red text-red">
        <UpHead x={300} y={224} />
      </Wire>
      <path
        data-d="fade"
        d="M224 238 l10 10 M234 238 l-10 10"
        strokeWidth={2}
        className="stroke-red"
      />
      <Remark x={396} y={254}>
        Deep imports into another feature fail lint
      </Remark>
    </>
  );
}

const TOKEN_COLUMNS = [
  {
    x: 16,
    title: "Primitive",
    meta: "Raw values",
    rows: ["orange.500", "sand.50", "ink.900"],
  },
  {
    x: 255,
    title: "Semantic",
    meta: "Meaning",
    rows: ["accent", "surface", "text"],
  },
  {
    x: 494,
    title: "Component",
    meta: "One use",
    rows: ["button.bg", "card.bg", "body.text"],
  },
];

const SWATCHES = ["fill-orange", "fill-manila-light", "fill-faded-black"];

const THEMES = [
  { x: 239, label: "Light" },
  { x: 312, label: "Dark" },
  { x: 385, label: "Brand B" },
];

function TokenLayers() {
  return (
    <>
      {TOKEN_COLUMNS.map(({ x, title, meta, rows }, column) => (
        <g key={title}>
          <Panel x={x} y={16} w={210} h={176} title={title} meta={meta} accent={column === 1} />
          {rows.map((row, i) => {
            const y = 72 + i * 36;
            return (
              <g key={row} data-d="bar">
                <rect
                  x={x + 16}
                  y={y}
                  width={178}
                  height={26}
                  rx={8}
                  strokeWidth={1.5}
                  className={PANEL}
                />
                <circle
                  cx={x + 32}
                  cy={y + 13}
                  r={6}
                  strokeWidth={1.5}
                  className={cn(SWATCHES[i], "stroke-line-strong")}
                />
                <Sub x={x + 46} y={y + 17}>
                  {row}
                </Sub>
              </g>
            );
          })}
          {column > 0 &&
            rows.map((row, i) => {
              const y = 72 + i * 36 + 13;
              return <Joint key={row} x1={x - 29} y1={y} x2={x} y2={y} />;
            })}
        </g>
      ))}
      <Note x={16} y={252}>
        Themes
      </Note>
      {THEMES.map(({ x, label }) => (
        <g key={label}>
          <Chip x={x} y={236} w={64} label={label} />
          <Wire d={`M${x + 32} 236 C${x + 32} 214 360 216 360 198`} dashed>
            <UpHead x={360} y={196} />
          </Wire>
        </g>
      ))}
      <Remark x={16} y={292}>
        Components never name a raw colour. A theme remaps the middle column and nothing else.
      </Remark>
      <Remark x={16} y={312}>
        Dark mode or a second brand costs one file, not a sweep through every component.
      </Remark>
    </>
  );
}

function ViteToolchain() {
  return (
    <>
      <Panel x={16} y={16} w={688} h={124} title="Vite 7" meta="Two bundlers" />
      <Note x={36} y={86}>
        Dev
      </Note>
      <Wire d="M86 82 H130" port={false}>
        <ArrowHead x={138} y={82} />
      </Wire>
      <Chip x={140} y={70} w={120} label="esbuild" />
      <Note x={36} y={122}>
        Build
      </Note>
      <Wire d="M86 118 H130" port={false}>
        <ArrowHead x={138} y={118} />
      </Wire>
      <Chip x={140} y={106} w={120} label="Rollup" />
      <Joint x1={260} y1={118} x2={280} y2={118} />
      <Chip x={280} y={106} w={150} label="esbuild minify" />
      <Chip x={470} y={88} w={214} label="Dev and build can disagree" tone="red" />
      <Panel x={16} y={164} w={688} h={124} title="Vite 8" meta="One bundler" accent />
      <Note x={36} y={228}>
        Dev
      </Note>
      <Wire d="M86 224 H288">
        <ArrowHead x={298} y={224} />
      </Wire>
      <Note x={36} y={262}>
        Build
      </Note>
      <Wire d="M86 258 H288">
        <ArrowHead x={298} y={258} />
      </Wire>
      <Graph
        nodes={[
          {
            id: "rolldown",
            x: 300,
            y: 212,
            w: 190,
            h: 64,
            label: "Rolldown",
            sub: "Rust, Rollup plugin API",
            icon: "bolt",
            accent: true,
          },
        ]}
        links={[]}
      />
      <Joint x1={490} y1={228} x2={540} y2={228} />
      <Chip x={540} y={216} w={148} label="Oxc transforms" />
      <Joint x1={490} y1={260} x2={540} y2={260} />
      <Chip x={540} y={248} w={148} label="Lightning CSS" />
      <Remark x={16} y={316}>
        Rolldown runs the dev server and the build, so the two finally agree.
      </Remark>
    </>
  );
}

const MIGRATION_STEPS = [
  { label: "rolldown-vite", lines: ["Vite 7 config,", "new bundler"] },
  { label: "Fix plugins", lines: ["CJS imports,", "compare output"] },
  { label: "Vite 8", lines: ["Apply renames", "and targets"] },
  { label: "Ship", lines: ["Prod-build e2e,", "budgets, errors"] },
];

const MIGRATION_W = 152;

const MIGRATION_NODES: NodeSpec[] = MIGRATION_STEPS.map(({ label }, i) => ({
  id: `migrate${i}`,
  x: 16 + i * (MIGRATION_W + 26),
  y: 52,
  w: MIGRATION_W,
  h: 84,
  label,
  icon: (["box", "refresh", "bolt", "flag"] as const)[i] ?? "box",
  stack: true,
  accent: i === 2,
}));

function ViteMigration() {
  return (
    <>
      <Zone x={8} y={16} w={350} h={190} label="Release one" meta="Bundler only" />
      <Zone x={362} y={16} w={350} h={190} label="Release two" meta="Vite 8" />
      <Graph
        nodes={MIGRATION_NODES}
        links={MIGRATION_NODES.slice(1).map((node, i) => ({ from: `migrate${i}`, to: node.id }))}
      />
      {MIGRATION_STEPS.map(({ label, lines }, i) => (
        <g key={label} data-d="fade">
          {lines.map((line, row) => (
            <Sub
              key={line}
              x={16 + i * (MIGRATION_W + 26) + MIGRATION_W / 2}
              y={156 + row * 14}
              anchor="middle"
            >
              {line}
            </Sub>
          ))}
        </g>
      ))}
      <Wire d="M330 136 V186 Q330 196 320 196 H50 Q40 196 40 186 V150" dashed port={false}>
        <UpHead x={40} y={140} />
      </Wire>
      <Remark x={60} y={188}>
        Failures here are bundler differences
      </Remark>
      <Remark x={16} y={236}>
        Two releases, so a production regression points at exactly one step.
      </Remark>
    </>
  );
}

const MCP_SIDE: NodeSpec[] = [
  {
    id: "host",
    x: 40,
    y: 64,
    w: 288,
    label: "Agent host",
    sub: "MCP client, on its own servers",
    icon: "cloud",
  },
  {
    id: "mcpServer",
    x: 40,
    y: 168,
    w: 288,
    label: "MCP server",
    sub: "Bearer token on every request",
    icon: "server",
  },
  { id: "mcpApi", x: 40, y: 272, w: 288, label: "Your API", sub: "Server credentials", icon: "db" },
];

const WEB_SIDE: NodeSpec[] = [
  {
    id: "browserAgent",
    x: 400,
    y: 84,
    w: 272,
    label: "Browser agent",
    sub: "Built in or an extension",
    icon: "spark",
  },
  {
    id: "page",
    x: 400,
    y: 176,
    w: 272,
    label: "Open page",
    sub: "Tools on document.modelContext",
    icon: "layout",
    accent: true,
  },
  {
    id: "webApi",
    x: 400,
    y: 272,
    w: 272,
    label: "Your API",
    sub: "The user’s own session",
    icon: "db",
  },
];

function McpVsWebmcp() {
  return (
    <>
      <Zone x={16} y={16} w={336} h={344} label="MCP" meta="Headless" />
      <Zone x={368} y={16} w={336} h={344} label="WebMCP" meta="In the browser" />
      <Zone x={384} y={48} w={304} h={200} label="User’s browser" />
      <Graph
        nodes={[...MCP_SIDE, ...WEB_SIDE]}
        links={[
          { from: "host", to: "mcpServer" },
          { from: "mcpServer", to: "mcpApi" },
          { from: "browserAgent", to: "page" },
          { from: "page", to: "webApi" },
        ]}
      />
      <Remark x={184} y={348} anchor="middle">
        Any agent platform can call it
      </Remark>
      <Remark x={536} y={348} anchor="middle">
        A person is present while it runs
      </Remark>
      <Remark x={16} y={390}>
        The same domain functions can sit behind both front doors.
      </Remark>
    </>
  );
}

const TRUST_STEPS = [
  { label: "Browser agent", lines: ["Plans and calls tools", "Steerable by injection"] },
  { label: "Browser", lines: ["Permissions policy", "exposedTo origins", "Hints may confirm"] },
  { label: "Page tool", lines: ["Validates input", "Returns the minimum", "Labels untrusted"] },
  {
    label: "Your server",
    lines: ["Authorizes", "Rate-limits per session", "Step-up for payments"],
  },
];

const TRUST_W = 148;

const TRUST_NODES: NodeSpec[] = TRUST_STEPS.map(({ label }, i) => ({
  id: `trust${i}`,
  x: 16 + i * (TRUST_W + 32),
  y: 52,
  w: TRUST_W,
  h: 84,
  label,
  icon: (["spark", "globe", "layout", "shield"] as const)[i] ?? "shield",
  stack: true,
  accent: i === TRUST_STEPS.length - 1,
}));

function WebmcpTrust() {
  return (
    <>
      <Chip x={16} y={16} w={TRUST_W} label="Not a boundary" tone="red" />
      <Graph
        nodes={TRUST_NODES}
        links={TRUST_NODES.slice(1).map((node, i) => ({ from: `trust${i}`, to: node.id }))}
      />
      {TRUST_STEPS.map(({ label, lines }, i) => (
        <g key={label} data-d="fade">
          {lines.map((line, row) => (
            <Sub
              key={line}
              x={16 + i * (TRUST_W + 32) + TRUST_W / 2}
              y={162 + row * 16}
              anchor="middle"
            >
              {line}
            </Sub>
          ))}
        </g>
      ))}
      <Wire d="M16 232 H692">
        <ArrowHead x={702} y={232} />
      </Wire>
      <Remark x={16} y={256}>
        Least under your control
      </Remark>
      <Remark x={704} y={256} anchor="end">
        Fully under your control
      </Remark>
      <Remark x={16} y={288}>
        Design as if no confirmation ever happens; the server is the only check you own.
      </Remark>
    </>
  );
}

const TS_STAGES: NodeSpec[] = [
  { id: "v5", x: 16, y: 96, w: 184, label: "TypeScript 5.9", sub: "Old defaults", icon: "doc" },
  {
    id: "v6",
    x: 268,
    y: 96,
    w: 184,
    label: "TypeScript 6.0",
    sub: "Removals are warnings",
    icon: "flag",
    accent: true,
  },
  {
    id: "v7",
    x: 520,
    y: 96,
    w: 184,
    label: "TypeScript 7.0",
    sub: "Removals are errors",
    icon: "bolt",
  },
];

function TsMigration() {
  return (
    <>
      <Graph
        nodes={TS_STAGES}
        links={[
          { from: "v5", to: "v6" },
          { from: "v6", to: "v7" },
        ]}
      />
      <Wire
        d="M108 96 V62 Q108 52 118 52 H602 Q612 52 612 62 V84"
        dashed
        port={false}
        className="stroke-red text-red"
      >
        <DownHead x={612} y={94} />
      </Wire>
      <Remark x={360} y={40} anchor="middle">
        Skipping 6.0: everything breaks at once
      </Remark>
      <Remark x={234} y={186} anchor="middle">
        Fix the defaults
      </Remark>
      <Remark x={486} y={186} anchor="middle">
        Clear every warning
      </Remark>
      <Remark x={360} y={222} anchor="middle">
        Code that is clean on 6.0 should compile the same way on 7.0.
      </Remark>
    </>
  );
}

const TS_INSTALL: NodeSpec[] = [
  { id: "pkg", x: 16, y: 130, w: 164, label: "package.json", sub: "Two aliases", icon: "doc" },
  {
    id: "ts7",
    x: 236,
    y: 54,
    w: 204,
    label: "TypeScript 7",
    sub: "@typescript/native",
    icon: "bolt",
    accent: true,
  },
  { id: "ts6", x: 236, y: 206, w: 204, label: "TypeScript 6", sub: "typescript", icon: "box" },
  { id: "ci", x: 504, y: 24, w: 200, h: 48, label: "CI and hooks", sub: "npx tsc", icon: "check" },
  {
    id: "editor",
    x: 504,
    y: 92,
    w: 200,
    h: 48,
    label: "Editor",
    sub: "Native language server",
    icon: "monitor",
  },
  {
    id: "lint",
    x: 504,
    y: 176,
    w: 200,
    h: 48,
    label: "Typed lint",
    sub: "typescript-eslint",
    icon: "list",
  },
  {
    id: "frameworks",
    x: 504,
    y: 244,
    w: 200,
    h: 48,
    label: "Frameworks",
    sub: "Vue, Svelte, Astro",
    icon: "layers",
  },
];

function TsSideBySide() {
  return (
    <>
      <Graph
        nodes={TS_INSTALL}
        links={[
          { from: "pkg", to: "ts7" },
          { from: "pkg", to: "ts6" },
          { from: "ts7", to: "ci" },
          { from: "ts7", to: "editor" },
          { from: "ts6", to: "lint" },
          { from: "ts6", to: "frameworks" },
        ]}
      />
      <Remark x={16} y={328}>
        When the two disagree, tsc 7 in CI decides.
      </Remark>
    </>
  );
}

export const frontendDiagrams = {
  serverTree: { height: 316, Art: ServerTree },
  streamingShell: { height: 278, Art: StreamingShell },
  inpAnatomy: { height: 270, Art: InpAnatomy },
  yieldChunks: { height: 264, Art: YieldChunks },
  moduleBoundaries: { height: 404, Art: ModuleBoundaries },
  tokenLayers: { height: 326, Art: TokenLayers },
  viteToolchain: { height: 332, Art: ViteToolchain },
  viteMigration: { height: 252, Art: ViteMigration },
  mcpVsWebmcp: { height: 404, Art: McpVsWebmcp },
  webmcpTrust: { height: 304, Art: WebmcpTrust },
  tsMigration: { height: 240, Art: TsMigration },
  tsSideBySide: { height: 344, Art: TsSideBySide },
} satisfies Partial<Record<PostDiagramName, DiagramArt>>;
