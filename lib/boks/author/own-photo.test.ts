import { describe, expect, it } from "vitest";
import { ownPhotoUrl } from "./own-photo";

// A tiny JPEG start, enough for a Blob: the module never decodes the picture.
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]).toString("base64");

describe("ownPhotoUrl", () => {
  it("gives no address without a photo", () => {
    expect(ownPhotoUrl(null, 1)).toBeNull();
    expect(ownPhotoUrl("", 1)).toBeNull();
    expect(ownPhotoUrl(undefined)).toBeNull();
  });

  it("makes one object URL per photo and reuses it", async () => {
    const first = ownPhotoUrl(jpeg, 1);
    expect(first).toMatch(/^blob:/);
    expect(ownPhotoUrl(jpeg, 1)).toBe(first);
    const { resolveObjectURL } = await import("node:buffer");
    const blob = resolveObjectURL(first!);
    expect(blob?.type).toBe("image/jpeg");
    expect(Buffer.from(await blob!.arrayBuffer()).toString("base64")).toBe(jpeg);
  });

  it("makes a new address for a new photo and lets the old one go", async () => {
    const first = ownPhotoUrl(jpeg, 1)!;
    const second = ownPhotoUrl(jpeg, 2)!;
    expect(second).not.toBe(first);
    const { resolveObjectURL } = await import("node:buffer");
    expect(resolveObjectURL(first)).toBeUndefined();
    expect(resolveObjectURL(second)).toBeDefined();
  });

  it("gives no address for text that is not base64", () => {
    expect(ownPhotoUrl("not base64 at all!", 3)).toBeNull();
  });
});
