import { agentHarness } from "@/data/posts/agentHarness";
import { agentObservability } from "@/data/posts/agentObservability";
import { agentSandboxing } from "@/data/posts/agentSandboxing";
import { agentTracing } from "@/data/posts/agentTracing";
import { aiCodeReview } from "@/data/posts/aiCodeReview";
import { cellArchitecture } from "@/data/posts/cellArchitecture";
import { cyberResilience } from "@/data/posts/cyberResilience";
import { durableExecution } from "@/data/posts/durableExecution";
import { evalDriven } from "@/data/posts/evalDriven";
import { gracefulDegradation } from "@/data/posts/gracefulDegradation";
import { inpResponsiveness } from "@/data/posts/inpResponsiveness";
import { llmCost } from "@/data/posts/llmCost";
import { llmFeatures } from "@/data/posts/llmFeatures";
import { postgres19 } from "@/data/posts/postgres19";
import { postgresDefault } from "@/data/posts/postgresDefault";
import { postQuantumTls } from "@/data/posts/postQuantumTls";
import { progressiveDelivery } from "@/data/posts/progressiveDelivery";
import { scalingFrontends } from "@/data/posts/scalingFrontends";
import type { Post, PostArtName, PostDiagramName } from "@/data/posts/schema";
import { serverComponents } from "@/data/posts/serverComponents";
import { statelessMcp } from "@/data/posts/statelessMcp";
import { supplyChainSecurity } from "@/data/posts/supplyChainSecurity";
import { typescript7 } from "@/data/posts/typescript7";
import { viteRolldown } from "@/data/posts/viteRolldown";
import { webMcp } from "@/data/posts/webMcp";
import { zeroDowntimeMigrations } from "@/data/posts/zeroDowntimeMigrations";

export { POST_DIAGRAM_NAMES } from "@/data/posts/schema";
export type { Post, PostArtName, PostDiagramName };

const sources: Post[] = [
  postgres19,
  agentHarness,
  typescript7,
  llmCost,
  cyberResilience,
  agentObservability,
  webMcp,
  agentSandboxing,
  agentTracing,
  evalDriven,
  cellArchitecture,
  llmFeatures,
  serverComponents,
  supplyChainSecurity,
  aiCodeReview,
  postgresDefault,
  durableExecution,
  inpResponsiveness,
  progressiveDelivery,
  zeroDowntimeMigrations,
  gracefulDegradation,
  scalingFrontends,
  postQuantumTls,
  viteRolldown,
  statelessMcp,
];

/** Newest first. The first post is featured on the blog index. */
export const posts: Post[] = [...sources].sort((a, b) => b.date.localeCompare(a.date));
