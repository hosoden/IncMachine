import { describe, expect, it } from "vitest";
import { parseStageDefinition } from "./stage.js";

const validStage = {
  version: 1,
  id: "test",
  title: "Test stage",
  world: { width: 320, height: 240 },
  entities: [
    { id: "ball", type: "ball", x: 10, y: 20, radius: 8 },
    { id: "platform", type: "platform", x: 0, y: 100, width: 200, height: 8 },
  ],
};

describe("stage schema", () => {
  it("accepts a valid stage document", () => {
    expect(parseStageDefinition(validStage)).toEqual(validStage);
  });

  it("validates ball types and material identifiers", () => {
    const ball = validStage.entities[0];
    expect(
      parseStageDefinition({
        ...validStage,
        entities: [{ ...ball, ballKind: "tennis", material: "rubber" }],
      }).entities,
    ).toHaveLength(1);
    expect(() =>
      parseStageDefinition({
        ...validStage,
        entities: [{ ...ball, ballKind: "marble" }],
      })
    ).toThrow(/Invalid stage definition/);
  });

  it("rejects unknown entity types and non-positive dimensions", () => {
    expect(() =>
      parseStageDefinition({
        ...validStage,
        entities: [{ id: "bad", type: "unknown", x: 0, y: 0 }],
      })
    ).toThrow(/Invalid stage definition/);
    expect(() =>
      parseStageDefinition({
        ...validStage,
        world: { width: 0, height: 240 },
      })
    ).toThrow(/Invalid stage definition/);
  });

  it("accepts physical devices and sensors with unique signal nodes", () => {
    const stage = {
      ...validStage,
      entities: [
        ...validStage.entities,
        { id: "slope", type: "slope", x1: 20, y1: 50, x2: 100, y2: 80 },
        {
          id: "spring",
          type: "spring",
          x1: 120,
          y1: 100,
          x2: 160,
          y2: 100,
          launchX: 80,
          launchY: -120,
        },
        {
          id: "switch",
          type: "switch",
          x: 180,
          y: 60,
          radius: 8,
          signalNodeId: "switch-output",
        },
        {
          id: "goal",
          type: "goal",
          x: 250,
          y: 60,
          radius: 12,
          signalNodeId: "goal-input",
        },
      ],
    };

    expect(parseStageDefinition(stage)).toEqual(stage);
  });

  it("rejects duplicate entity ids and degenerate segments", () => {
    expect(() =>
      parseStageDefinition({
        ...validStage,
        entities: [
          ...validStage.entities,
          { id: "ball", type: "slope", x1: 0, y1: 0, x2: 10, y2: 10 },
        ],
      })
    ).toThrow(/duplicate entity id/);
    expect(() =>
      parseStageDefinition({
        ...validStage,
        entities: [
          { id: "bad-slope", type: "slope", x1: 10, y1: 10, x2: 10, y2: 10 },
        ],
      })
    ).toThrow(/zero length/);
  });
});
