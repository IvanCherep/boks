import { describe, expect, it } from "vitest";
import { linkOnlyVariantSource } from "./link-only";
import { answerHeaders, linkOnlyCacheControl, upstreamHeaders } from "./link-only-response";

describe("link-only file answers", () => {
  it("passes the browser's validators and range to the store", () => {
    const request = new Request("https://x/l/t/f/a.webp", {
      headers: { "If-None-Match": '"abc"', "If-Modified-Since": "Thu, 03 Dec 2026 10:43:37 GMT", Range: "bytes=0-1", Cookie: "s=1" },
    });
    const headers = upstreamHeaders(request);
    expect(headers.get("If-None-Match")).toBe('"abc"');
    expect(headers.get("If-Modified-Since")).toBe("Thu, 03 Dec 2026 10:43:37 GMT");
    expect(headers.get("Range")).toBe("bytes=0-1");
    expect(headers.get("Cookie")).toBeNull();
  });
  it("keeps the validators on a 304 and lets the browser reuse its copy", () => {
    const upstream = new Response(null, { status: 304, headers: { ETag: '"abc"', "Last-Modified": "Thu, 03 Dec 2026 10:43:37 GMT" } });
    const headers = answerHeaders("scene-01.webp", upstream);
    expect(headers.get("ETag")).toBe('"abc"');
    expect(headers.get("Cache-Control")).toBe(linkOnlyCacheControl);
    expect(headers.get("Content-Type")).toBe("image/webp");
  });
  it("knows a smaller copy's full picture", () => {
    expect(linkOnlyVariantSource("cover.s.webp")).toBe("cover.webp");
    expect(linkOnlyVariantSource("cover.t.webp")).toBe("cover.webp");
    expect(linkOnlyVariantSource("cover.webp")).toBeNull();
  });
});
