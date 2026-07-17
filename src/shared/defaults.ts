import type { Settings, SiteType } from "./types";

export const SUPPORTED_SITE_TYPES: SiteType[] = [
  "article",
  "reddit",
  "x",
  "threads",
  "truthsocial"
];

export const DEFAULT_SETTINGS: Settings = {
  apiKey: "",
  model: "gpt-5.5",
  dailyLimit: 25,
  cacheTtlHours: 72,
  enabledDomains: SUPPORTED_SITE_TYPES,
  autoAnalyze: true
};

export const MIN_EXTRACTED_TEXT_LENGTH = 280;
