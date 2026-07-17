export type SiteType = "article" | "reddit" | "x" | "threads" | "truthsocial";

export type AnalysisStatus =
  | "empty"
  | "unsupported"
  | "missing_key"
  | "loading"
  | "complete"
  | "error"
  | "limit_reached";

export interface Settings {
  apiKey: string;
  model: string;
  dailyLimit: number;
  cacheTtlHours: number;
  enabledDomains: SiteType[];
  autoAnalyze: boolean;
}

export interface ExtractedContent {
  url: string;
  title: string;
  siteType: SiteType;
  text: string;
  claims: string[];
  capturedAt: number;
}

export interface SourceCitation {
  title: string;
  url: string;
  snippet?: string;
}

export interface ClaimAnalysis {
  claim: string;
  assessment: string;
  confidence: "low" | "medium" | "high";
  sources: SourceCitation[];
}

export interface AnalysisResult {
  summary: string;
  nuancedTake: string;
  keyClaims: ClaimAnalysis[];
  whatIsSolid: string[];
  whatIsUncertain: string[];
  missingContext: string[];
  sources: SourceCitation[];
  confidence: "low" | "medium" | "high";
}

export interface AnalysisState {
  status: AnalysisStatus;
  url?: string;
  title?: string;
  siteType?: SiteType;
  textHash?: string;
  result?: AnalysisResult;
  error?: string;
  cacheHit?: boolean;
  updatedAt: number;
}

export interface TabAnalysisState {
  tabId: number;
  state: AnalysisState;
}

export interface CacheEntry {
  result: AnalysisResult;
  url: string;
  title: string;
  siteType: SiteType;
  textHash: string;
  createdAt: number;
}

export interface DailyUsage {
  day: string;
  count: number;
}

export type RuntimeMessage =
  | { type: "prism:pageExtracted"; payload: ExtractedContent }
  | { type: "prism:getActiveState" }
  | { type: "prism:getSettings" }
  | { type: "prism:saveSettings"; payload: Settings }
  | { type: "prism:openOptions" }
  | { type: "prism:stateUpdated"; payload: TabAnalysisState };
