import { describe, expect, it } from "vitest";
import {
  PUZZLE_LEVELS,
  PuzzleSimulation,
  STAGE_DIFFICULTIES,
} from "./puzzle.js";

describe("puzzle level catalog", () => {
  it("contains ten levels per difficulty and clears every reference solution", () => {
    expect(PUZZLE_LEVELS).toHaveLength(30);
    expect(new Set(PUZZLE_LEVELS.map((level) => level.id)).size).toBe(30);
    for (const difficulty of STAGE_DIFFICULTIES) {
      expect(
        PUZZLE_LEVELS.filter((level) => level.difficulty === difficulty),
      ).toHaveLength(10);
    }

    const uncleared: string[] = [];
    for (const level of PUZZLE_LEVELS) {
      const simulation = new PuzzleSimulation(level, level.solution);
      if (!simulation.runUntilCleared(12)) {
        uncleared.push(level.id);
      }
    }
    expect(uncleared, "every reference solution should clear").toEqual([]);
  });

  it("enforces each stage's part inventory", () => {
    const level = PUZZLE_LEVELS[0];
    expect(
      () =>
        new PuzzleSimulation(level, [
          ...level.solution,
          { ...level.solution[0], id: "extra-belt" },
        ]),
    ).toThrow(/Inventory limit exceeded/);
  });

  it("allows ball and material variants to be selected independently", () => {
    const simulation = new PuzzleSimulation(
      PUZZLE_LEVELS[0],
      [],
      "shot-put",
      "ice",
    );

    expect(simulation.world.bodies[0].mass).toBeGreaterThan(7);
    expect(simulation.world.bodies[0].material).toBe("ice");
    expect(simulation.world.bodies[0].radius).toBe(17);
  });
});
