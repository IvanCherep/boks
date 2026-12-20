import { describe, expect, it, vi } from "vitest";
import { filesOfPage, warmAuthorPage } from "./warm-author-page";

const html = `<html><head>
<link rel="preload" as="image" href="/a/gofman/photo?v=1&amp;s=l" fetchPriority="high"/>
<link rel="stylesheet" href="/_next/static/css/index.css" data-precedence="x"/>
<link rel="modulepreload" href="/_next/static/chunks/boks-client.js" crossorigin=""/>
<script src="/_next/static/chunks/framework.js" type="module" async=""></script>
<script>inline()</script>
<script src="https://static.cloudflareinsights.com/beacon.js"></script>
<link rel="preload" as="image" href="//elsewhere.example/a.webp"/>
<link rel="canonical" href="https://tryboks.com/@gofman"/><link rel="icon" href="/icon.png"/>
</head></html>`;
const named = ["/a/gofman/photo?v=1&s=l", "/_next/static/css/index.css", "/_next/static/chunks/boks-client.js", "/_next/static/chunks/framework.js"];
const stage = async () => ({ stageArt: ["/share/curtain/stage/velvet.webp"] }) as never;

describe("reading the author's page ahead from the shelf", () => {
  it("takes the page's own styles, scripts and photo, and nothing from elsewhere", () => {
    expect(filesOfPage(html)).toEqual(named);
  });

  it("asks once per author: the page, its files and the curtain", async () => {
    const ask = vi.fn(async (address: string) => new Response(address.startsWith("/@") ? html : "file"));
    await warmAuthorPage("Gofman", ask, stage);
    await warmAuthorPage("gofman", ask, stage);
    expect(ask.mock.calls.map(([address]) => address)).toEqual(["/@gofman", ...named, "/share/curtain/stage/velvet.webp"]);
  });

  it("tries again after a failure, and a missing file spoils nothing", async () => {
    let working = false;
    const ask = vi.fn(async (address: string) => {
      if (!working) return new Response("", { status: 502 });
      if (address.endsWith(".css")) throw new Error("offline");
      return new Response(address.startsWith("/@") ? html : "file");
    });
    await warmAuthorPage("sorokin", ask, stage);
    expect(ask).toHaveBeenCalledTimes(1);
    working = true;
    await expect(warmAuthorPage("sorokin", ask, stage)).resolves.toBeUndefined();
    expect(ask).toHaveBeenCalledTimes(1 + 1 + named.length + 1);
  });
});
