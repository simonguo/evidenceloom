import type { EffectiveRequestIdentity, IdentityValidation } from "@/features/source-identity/types";
import type { NumericReview, NumericValidation, ReportTextSnapshot } from "@/features/numeric-review/types";
import type { OutputQuality } from "@/features/output-quality/types";
import type { EvidenceBundle, EvidenceValidation } from "@/features/evidence/types";
import type { MemoryBundle, MemoryValidation, ReviewAttachment } from "@/features/memory/types";
import type { ResearchReadiness, ReadinessValidation } from "@/features/research-readiness/types";

export type AnalystKey = "market" | "social" | "news" | "fundamentals";
export type AssetType = "stock" | "crypto";
export type AgentStatus = "pending" | "in_progress" | "completed" | "error";
export type EventType = "started" | "progress" | "message" | "report" | "stats" | "completed" | "error";
export type TaskStatus = "idle" | "queued" | "running" | "completed" | "error" | "stopped";
export type SystemLanguage = "zh" | "en";
export type TaskOrigin = "analysis" | "demo";

export type PublicSettings = {
  llmProvider: string;
  backendUrl: string;
  quickThinkLlm: string;
  deepThinkLlm: string;
  temperature: string;
  openaiReasoningEffort: string;
  googleThinkingLevel: string;
  anthropicEffort: string;
  coreStockApis: string;
  technicalIndicators: string;
  fundamentalData: string;
  newsData: string;
  newsArticleLimit: number;
  globalNewsArticleLimit: number;
  globalNewsLookbackDays: number;
  maxDebateRounds: number;
  maxRiskRounds: number;
  analystConcurrencyLimit: number;
  benchmarkTicker: string;
  checkpointEnabled: boolean;
  pythonPath: string;
  projectRoot: string;
  systemLanguage: SystemLanguage;
  providerConfigured: boolean;
  alphaVantageConfigured: boolean;
};

export type SessionSecrets = {
  apiKey: string;
  alphaVantageApiKey: string;
};

export type GlobalSettings = PublicSettings & SessionSecrets;

export type AnalysisForm = GlobalSettings & {
  ticker: string;
  analysisDate: string;
  assetType: AssetType;
  researchDepth: number;
  analysts: AnalystKey[];
  outputLanguage: string;
  refreshData?: true;
};

export type OhlcvBar = {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type AnalysisStats = {
  llmCalls: number;
  toolCalls: number;
  tokensIn: number;
  tokensOut: number;
  elapsedSeconds: number;
};

export type LogEntry = {
  id: string;
  type: string;
  message: string;
  timestamp: string;
  agent?: string;
};

export type ReportTaskSnapshot = {
  ticker: string;
  instrumentName: string;
  analysisDate: string;
  assetType: AssetType;
  researchDepth: number;
  analysts: AnalystKey[];
  outputLanguage: string;
};

export type RuntimeRunSettings = {
  version?: string;
  core_version?: string;
  upstream_revision?: string;
  trade_date?: string;
  asset_type?: string;
  llm_provider?: string;
  quick_think_llm?: string;
  deep_think_llm?: string;
  analysts?: string[];
  output_language?: string;
  holding_period_days?: number;
  benchmark_ticker?: string | null;
  max_debate_rounds?: number;
  max_risk_discuss_rounds?: number;
  max_tool_rounds?: number;
  code_sha256?: string;
  prompt_templates_sha256?: string;
  memory_input_sha256?: string;
  memory_target_binding_sha256?: string;
  research_readiness_policy_sha256?: string;
  effective_request_identity_policy_sha256?: string;
  instrument_identity_context_sha256?: string;
  model_context_sha256?: string;
  analyst_concurrency_limit?: number;
  temperature?: number | string | null;
  max_tokens?: number | null;
  data_vendors?: Record<string, string>;
  tool_vendors?: Record<string, string>;
};

export type ReportRunManifest = {
  appVersion: string;
  coreVersion?: string;
  toolVendors?: Record<string, string>;
  runtimeRunSettings?: RuntimeRunSettings;
  llmProvider: string;
  quickThinkLlm: string;
  deepThinkLlm: string;
  coreStockApis: string;
  technicalIndicators: string;
  fundamentalData: string;
  newsData: string;
  maxDebateRounds: number;
  maxRiskRounds: number;
  benchmarkTicker: string;
  holdingPeriodDays?: number;
};

export type ReportVersion = {
  id: string;
  runId: string;
  versionNumber: number;
  createdAt: string;
  legacy: boolean;
  numericReviews?: NumericReview[];
  task: ReportTaskSnapshot;
  run: ReportRunManifest | null;
  decision: string;
  stats: AnalysisStats;
  reportSections: Record<string, string | null>;
  outputQuality?: OutputQuality;
  evidenceBundle?: EvidenceBundle;
  evidenceValidation?: EvidenceValidation;
  memoryBundle?: MemoryBundle;
  memoryValidation?: MemoryValidation;
  researchReadiness?: ResearchReadiness;
  readinessValidation?: ReadinessValidation;
  reportTextSnapshot?: ReportTextSnapshot;
  numericValidation?: NumericValidation;
  effectiveRequestIdentity?: EffectiveRequestIdentity;
  identityValidation?: IdentityValidation;
  evaluationReviews: ReviewAttachment[];
};

export type RunContext = {
  runId: string;
  manifest: ReportRunManifest;
};

export type AnalysisTask = {
  id: string;
  origin: TaskOrigin;
  ticker: string;
  instrumentName: string;
  analysisDate: string;
  assetType: AssetType;
  researchDepth: number;
  analysts: AnalystKey[];
  outputLanguage: string;
  status: TaskStatus;
  queuedAt: string;
  queueOrder: number | null;
  refreshData?: true;
  createdAt: string;
  updatedAt: string;
  decision: string;
  stats: AnalysisStats;
  agentStatuses: Record<string, AgentStatus>;
  reportSections: Record<string, string | null>;
  outputQuality?: OutputQuality;
  evidenceBundle?: EvidenceBundle;
  evidenceValidation?: EvidenceValidation;
  memoryBundle?: MemoryBundle;
  memoryValidation?: MemoryValidation;
  researchReadiness?: ResearchReadiness;
  readinessValidation?: ReadinessValidation;
  reportTextSnapshot?: ReportTextSnapshot;
  numericValidation?: NumericValidation;
  effectiveRequestIdentity?: EffectiveRequestIdentity;
  identityValidation?: IdentityValidation;
  evaluationReviews: ReviewAttachment[];
  reportVersions: ReportVersion[];
  logs: LogEntry[];
  error: string;
};

export type NewTaskDraft = {
  ticker: string;
  instrumentName: string;
  analysisDate: string;
  assetType: AssetType;
  researchDepth: number;
  analysts: AnalystKey[];
  outputLanguage: string;
};

export type ResolvedInstrumentAlternative = {
  matchKind?: "exact_symbol" | "provider_search" | "known_alias" | "unverified_symbol" | "ai_suggestion";
  ticker: string;
  displayName: string;
  assetType: AssetType;
  quoteType: string;
  exchange: string;
  market: string;
  confidence: number;
  reason: string;
};

export type ResolvedInstrument = ResolvedInstrumentAlternative & {
  query: string;
  alternatives: ResolvedInstrumentAlternative[];
};

export type AnalysisEvent = {
  type: EventType;
  timestamp?: string;
  message?: string;
  messageType?: string;
  agentStatuses?: Record<string, AgentStatus>;
  reportSections?: Record<string, string | null>;
  stats?: AnalysisStats;
  decision?: string;
  finalState?: Record<string, unknown>;
  runSettings?: RuntimeRunSettings;
  outputQuality?: OutputQuality;
  evidenceBundle?: EvidenceBundle;
  memoryBundle?: MemoryBundle;
  error?: string;
  researchReadiness?: ResearchReadiness;
  reportTextSnapshot?: ReportTextSnapshot;
  effectiveRequestIdentity?: EffectiveRequestIdentity;
  agent?: string;
};

export type AnalystLabelKey = "market" | "sentiment" | "news" | "fundamentals";

export const analystOptions: Array<{ key: AnalystKey; labelKey: AnalystLabelKey; descriptionKey: `${AnalystLabelKey}Description` }> = [
  { key: "market", labelKey: "market", descriptionKey: "marketDescription" },
  { key: "social", labelKey: "sentiment", descriptionKey: "sentimentDescription" },
  { key: "news", labelKey: "news", descriptionKey: "newsDescription" },
  { key: "fundamentals", labelKey: "fundamentals", descriptionKey: "fundamentalsDescription" },
];

export const agentTeams: Array<{ team: string; agents: string[] }> = [
  { team: "Analyst Team", agents: ["Market Analyst", "Sentiment Analyst", "News Analyst", "Fundamentals Analyst"] },
  { team: "Research Team", agents: ["Bull Researcher", "Bear Researcher", "Research Manager"] },
  { team: "Trading Team", agents: ["Trader"] },
  { team: "Risk Management", agents: ["Aggressive Analyst", "Neutral Analyst", "Conservative Analyst"] },
  { team: "Portfolio", agents: ["Portfolio Manager"] },
];

export const reportTitles: Record<string, string> = {
  market_report: "Market Analysis",
  sentiment_report: "Sentiment Analysis",
  news_report: "News Analysis",
  fundamentals_report: "Fundamentals Analysis",
  investment_plan: "Research Team Decision",
  trader_investment_plan: "Trading Team Plan",
  final_trade_decision: "Portfolio Decision",
};
