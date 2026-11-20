import "server-only";
import * as cheerio from "cheerio";
import { AppError } from "@/lib/errors";
import { assertSafePublicUrl, type LookupFn } from "./ssrf-guard";

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 10_000;
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export interface FetchedPage {
  url: string;
  title: string;
  text: string;
  links: string[];
}

export type FetchImpl = (input: string | URL, init?: RequestInit) => Promise<Response>;

export async function safeFetchHtml(
  rawUrl: string,
  opts?: { fetchImpl?: FetchImpl; lookup?: LookupFn },
): Promise<FetchedPage> {
  const fetchFn = opts?.fetchImpl ?? fetch;
  let currentUrl = await assertSafePublicUrl(rawUrl, opts?.lookup);

  let response: Response | null = null;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetchFn(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "DealPilotBot/1.0 (+https://dealpilot.local)",
          Accept: "text/html,application/xhtml+xml",
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) throw new AppError("VALIDATION_ERROR", "Redirect response missing Location header.");
        if (hop === MAX_REDIRECTS) {
          throw new AppError("VALIDATION_ERROR", "Too many redirects.");
        }
        const nextUrl = new URL(loc, currentUrl).toString();
        currentUrl = await assertSafePublicUrl(nextUrl, opts?.lookup);
        continue;
      }

      response = res;
      break;
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError("INTERNAL_ERROR", "Failed to fetch target URL safely.");
    } finally {
      clearTimeout(timer);
    }
  }

  if (!response || !response.ok) {
    throw new AppError("VALIDATION_ERROR", `Target URL returned HTTP ${response?.status ?? "error"}`);
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
    throw new AppError("VALIDATION_ERROR", "Only HTML pages can be analyzed.");
  }

  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > MAX_BYTES) {
    throw new AppError("VALIDATION_ERROR", "Target page exceeds 2 MB limit.");
  }

  const html = new TextDecoder("utf-8").decode(buffer);
  const $ = cheerio.load(html);
  $("script, style, noscript, iframe, svg").remove();

  const title = $("title").first().text().trim().slice(0, 255) || currentUrl.hostname;
  const text = $("body")
    .text()
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 12_000);

  const links: string[] = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;
    try {
      const resolved = new URL(href, currentUrl);
      if (
        (resolved.protocol === "http:" || resolved.protocol === "https:") &&
        resolved.hostname === currentUrl.hostname
      ) {
        links.push(resolved.toString());
      }
    } catch {
      // ignore invalid hrefs
    }
  });

  return {
    url: currentUrl.toString(),
    title,
    text,
    links: Array.from(new Set(links)).slice(0, 20),
  };
}
