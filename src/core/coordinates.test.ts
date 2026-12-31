import { describe, expect, it } from "vitest";
import { screenToWorld, worldToScreen } from "./coordinates.js";

describe("coordinate transforms", () => {
  it("round-trips points with a scaled and translated viewport", () => {
    const point = { x: 125, y: 80 };
    const viewport = { scale: 1.5, offsetX: 24, offsetY: -10 };

    expect(screenToWorld(worldToScreen(point, viewport), viewport)).toEqual(
      point,
    );
  });
});
