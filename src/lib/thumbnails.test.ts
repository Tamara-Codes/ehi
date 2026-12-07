import { describe, it, expect } from "vitest";
import { thumbKeyFor, thumbSize } from "./thumbnails";

describe("thumbSize", () => {
  it("shrinks a landscape photo to the maximum edge", () => {
    expect(thumbSize(4000, 3000)).toEqual({ width: 400, height: 300 });
  });

  it("shrinks a portrait photo to the maximum edge", () => {
    expect(thumbSize(3000, 4000)).toEqual({ width: 300, height: 400 });
  });

  it("never enlarges a small photo", () => {
    expect(thumbSize(120, 80)).toEqual({ width: 120, height: 80 });
  });
});

describe("thumbKeyFor", () => {
  it("stays inside the original's batch folder", () => {
    expect(thumbKeyFor("entries/batch/photo")).toBe("entries/batch/photo-thumb");
  });
});
