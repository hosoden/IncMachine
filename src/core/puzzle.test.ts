import { describe, expect, it } from "vitest";
import { PUZZLE_LEVELS, PuzzleSimulation } from "./puzzle.js";

describe("initial puzzle solutions", () => {
  it("clears every one of the five levels through the real fixed-step simulation", () => {
    expect(PUZZLE_LEVELS).toHaveLength(5);

    for (const level of PUZZLE_LEVELS) {
      const simulation = new PuzzleSimulation(level, level.solution);
      expect(
        simulation.runUntilCleared(12),
        `${level.id} should clear with its reference solution`,
      ).toBe(true);
    }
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
