import { describe, expect, it } from "vitest";
import { portraitFraming, portraitKey } from "./framing";

describe("how a portrait sits on the stage", () => {
  it("names a photo by its author and version, and a stage portrait by its file", () => {
    expect(portraitKey("/a/aksenova/photo?v=1&s=l")).toBe("aksenova@1");
    expect(portraitKey("/l/abcDEF123/f/komarov-stage.jpg")).toBe("komarov-stage");
    expect(portraitKey("data:image/jpeg;base64,AAAA")).toBeNull();
    expect(portraitKey(null)).toBeNull();
  });

  it("frames the picture it was set for, and leaves a new photo to the standard frame", () => {
    expect(portraitFraming("/a/aksenova/photo?v=1&s=l")).toEqual({ "--face-x": "48.5%", "--face-y": "41%", "--photo-scale": 0.96, "--photo-scale-tall": 0.92 });
    expect(portraitFraming("/a/aksenova/photo?v=2&s=l")).toEqual({});
    expect(portraitFraming("/a/constructor/photo?v=1")).toEqual({});
  });
});
