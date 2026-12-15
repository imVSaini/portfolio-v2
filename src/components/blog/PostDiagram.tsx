import { DiagramFrame } from "@/components/article/DiagramFrame";
import { PostDiagramArt } from "@/components/blog/PostDiagramArt";
import type { PostDiagramName } from "@/data/posts";

const TITLES: Record<PostDiagramName, string> = {
  cellRouter: "Cells behind a router",
  shuffleShards: "Shuffle sharding",
  workflowSprawl: "A hand-rolled workflow",
  journalReplay: "Journal and replay",
  retryBudget: "Retries under load",
  degradeLadder: "Degradation levels",
  skipLocked: "A queue in Postgres",
  postgresEnvelope: "When to leave Postgres",
  lockQueue: "The lock queue",
  expandContract: "Expand and contract",
  ragPipeline: "Retrieval pipeline",
  toolLoop: "Tool-calling loop",
  serverTree: "Server and client components",
  streamingShell: "Shell, then streams",
  inpAnatomy: "Anatomy of an interaction",
  yieldChunks: "Yielding to input",
  moduleBoundaries: "Module boundaries",
  tokenLayers: "Design token layers",
  canarySteps: "Canary with analysis",
  deployRelease: "Deploy is not release",
  supplyChain: "Threats and controls",
  signedBuild: "Keyless signing",
  reviewGates: "Gates before people",
  reviewAttention: "Where review time goes",
  statelessMcp: "Sessions versus stateless",
  mcpAuthFlow: "Authorization flow",
  viteToolchain: "Two bundlers become one",
  viteMigration: "A two-step migration",
  hybridHandshake: "Hybrid key exchange",
  pqRollout: "Rollout by network path",
  evalLoop: "The eval loop",
  passK: "pass@k versus pass^k",
  agentSpanTree: "An agent run as a trace",
  telemetryPipeline: "Keeping content out",
  sandboxTiers: "Three isolation tiers",
  egressProxy: "Egress through a proxy",
  agentSignals: "Four layers of signal",
  onlineEval: "Online evaluation",
  mcpVsWebmcp: "MCP versus WebMCP",
  webmcpTrust: "Where each check lives",
  repackPhases: "Rebuilding a table online",
  waitForLsn: "Read your own writes",
  tsMigration: "Two upgrades, not one",
  tsSideBySide: "Two compilers, one install",
  promptPrefix: "Prompt order and caching",
  llmGateway: "A gateway with budgets",
  harnessLoop: "Guides and sensors",
  reviewTiers: "Review by risk",
  craClock: "Article 14 deadlines",
  sbomInventory: "From advisory to release",
};

type PostDiagramProps = {
  name: PostDiagramName;
  caption: string;
  /** Says what the drawing shows, for readers who cannot see it. */
  alt: string;
};

export function PostDiagram({ name, caption, alt }: PostDiagramProps) {
  return (
    <DiagramFrame title={TITLES[name]} caption={caption}>
      <PostDiagramArt name={name} alt={alt} className="w-full min-w-136" />
    </DiagramFrame>
  );
}
