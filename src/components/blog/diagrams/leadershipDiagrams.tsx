import {
  Bar,
  Graph,
  PANEL,
  Remark,
  Sub,
  UpHead,
  Wire,
  Zone,
  type DiagramArt,
  type NodeSpec,
} from "@/components/article/DiagramParts";
import type { PostDiagramName } from "@/data/posts";

const GATES: Pick<NodeSpec, "label" | "sub" | "icon">[] = [
  { label: "Types", sub: "Strict compiler", icon: "check" },
  { label: "Lint", sub: "Rules and format", icon: "list" },
  { label: "Tests", sub: "Unit and end-to-end", icon: "refresh" },
  { label: "Security", sub: "Secrets, deps, SAST", icon: "shield" },
  { label: "Size", sub: "Under 400 lines", icon: "box" },
];

const REVIEW_NODES: NodeSpec[] = [
  { id: "agent", x: 16, y: 150, w: 150, label: "Agent draft", sub: "Opens a PR", icon: "spark" },
  ...GATES.map((gate, i) => ({
    ...gate,
    id: `gate${i}`,
    x: 212,
    y: 46 + i * 56,
    w: 218,
    h: 44,
  })),
  {
    id: "rules",
    x: 476,
    y: 16,
    w: 228,
    label: "AGENTS.md",
    sub: "Rules the agent reads",
    icon: "doc",
  },
  {
    id: "human",
    x: 476,
    y: 130,
    w: 228,
    label: "Human review",
    sub: "Intent, design, risk",
    icon: "users",
    accent: true,
  },
  {
    id: "merge",
    x: 476,
    y: 246,
    w: 228,
    label: "Merge",
    sub: "Small, explained, owned",
    icon: "branch",
  },
];

function ReviewGates() {
  return (
    <>
      <Zone x={196} y={16} w={250} h={316} label="Automated gates" meta="No human yet" />
      <Graph
        nodes={REVIEW_NODES}
        links={[
          { from: "agent", to: "gate0" },
          ...GATES.slice(1).map((_, i) => ({ from: `gate${i}`, to: `gate${i + 1}` })),
          { from: "gate4", to: "human" },
          { from: "human", to: "merge" },
        ]}
      />
      <Wire d="M590 130 V76" dashed>
        <UpHead x={590} y={74} />
      </Wire>
      <Remark x={580} y={108} anchor="end">
        Said twice? Make it a rule
      </Remark>
      <Wire d="M206 300 H99 Q91 300 91 292 V210" dashed className="stroke-red text-red">
        <UpHead x={91} y={208} />
      </Wire>
      <Remark x={16} y={352}>
        Gate failures go straight back to the agent. People review intent, not commas.
      </Remark>
    </>
  );
}

const ATTENTION = [
  { name: "Style", before: 30, after: 0 },
  { name: "Obvious bugs", before: 25, after: 5 },
  { name: "Missing tests", before: 20, after: 5 },
  { name: "Design fit", before: 15, after: 35 },
  { name: "Intent and risk", before: 10, after: 55 },
];

const ATTENTION_AXIS = 236;

function ReviewAttention() {
  return (
    <>
      <g data-d="fade">
        <rect x={16} y={16} width={14} height={14} rx={4} strokeWidth={1.5} className={PANEL} />
        <Sub x={38} y={27}>
          Reviewing without gates
        </Sub>
        <rect
          x={200}
          y={16}
          width={14}
          height={14}
          rx={4}
          strokeWidth={1.5}
          className="fill-accent stroke-accent"
        />
        <Sub x={222} y={27}>
          With gates and written rules
        </Sub>
      </g>
      {ATTENTION.map(({ name, before, after }, i) => {
        const x = 40 + i * 134;
        return (
          <g key={name}>
            <Bar x={x + 12} w={44} h={before * 3} axis={ATTENTION_AXIS} />
            {after > 0 && (
              <Bar
                x={x + 62}
                w={44}
                h={after * 3}
                axis={ATTENTION_AXIS}
                className="fill-accent stroke-accent"
              />
            )}
            <Remark x={x + 34} y={ATTENTION_AXIS - before * 3 - 8} anchor="middle">
              {`${before}%`}
            </Remark>
            <Remark x={x + 84} y={ATTENTION_AXIS - after * 3 - 8} anchor="middle">
              {`${after}%`}
            </Remark>
            <Remark x={x + 59} y={ATTENTION_AXIS + 20} anchor="middle">
              {name}
            </Remark>
          </g>
        );
      })}
      <path d={`M16 ${ATTENTION_AXIS} H704`} strokeWidth={1.5} className="stroke-line-strong" />
      <Remark x={704} y={282} anchor="end">
        Illustrative split of one reviewer’s time
      </Remark>
    </>
  );
}

export const leadershipDiagrams = {
  reviewGates: { height: 362, Art: ReviewGates },
  reviewAttention: { height: 292, Art: ReviewAttention },
} satisfies Partial<Record<PostDiagramName, DiagramArt>>;
