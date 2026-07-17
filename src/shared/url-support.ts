import type { SiteType } from "./types";

export interface UrlSupport {
  supported: boolean;
  siteType: SiteType;
  reason?: string;
}

const UNSUPPORTED_HOST_PATTERNS = [
  "accounts.google.com",
  "bank",
  "checkout",
  "login",
  "mail.google.com",
  "paypal.com",
  "stripe.com"
];

export function classifyUrl(rawUrl: string): UrlSupport {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { supported: false, siteType: "article", reason: "Invalid URL" };
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    return { supported: false, siteType: "article", reason: "Unsupported protocol" };
  }

  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  const path = url.pathname.toLowerCase();

  if (UNSUPPORTED_HOST_PATTERNS.some((pattern) => host.includes(pattern) || path.includes(pattern))) {
    return { supported: false, siteType: "article", reason: "Sensitive or private page" };
  }

  if (host === "reddit.com" || host.endsWith(".reddit.com")) {
    return { supported: true, siteType: "reddit" };
  }

  if (host === "x.com" || host.endsWith(".x.com") || host === "twitter.com" || host.endsWith(".twitter.com")) {
    return { supported: true, siteType: "x" };
  }

  if (host === "threads.net" || host.endsWith(".threads.net")) {
    return { supported: true, siteType: "threads" };
  }

  if (host === "truthsocial.com" || host.endsWith(".truthsocial.com")) {
    return { supported: true, siteType: "truthsocial" };
  }

  return { supported: true, siteType: "article" };
}

export function isEnabledSite(siteType: SiteType, enabledDomains: SiteType[]): boolean {
  return enabledDomains.includes(siteType);
}
