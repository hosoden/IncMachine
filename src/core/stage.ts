import Ajv from "ajv";
import type { BallKind, MaterialId } from "./materials.js";

export interface BallEntity {
  id: string;
  type: "ball";
  x: number;
  y: number;
  radius: number;
  ballKind?: BallKind;
  material?: MaterialId;
}

export interface PlatformEntity {
  id: string;
  type: "platform";
  x: number;
  y: number;
  width: number;
  height: number;
}

interface SegmentEntity {
  id: string;
  type: "slope" | "spring";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface SlopeEntity extends SegmentEntity {
  type: "slope";
}

export interface SpringEntity extends SegmentEntity {
  type: "spring";
  launchX: number;
  launchY: number;
}

export interface SensorEntity {
  id: string;
  type: "switch" | "goal";
  x: number;
  y: number;
  radius: number;
  signalNodeId: string;
}

export type StageEntity =
  | BallEntity
  | PlatformEntity
  | SlopeEntity
  | SpringEntity
  | SensorEntity;

export interface StageDefinition {
  version: 1;
  id: string;
  title: string;
  world: {
    width: number;
    height: number;
  };
  entities: StageEntity[];
}

export const stageSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  additionalProperties: false,
  required: ["version", "id", "title", "world", "entities"],
  properties: {
    version: { const: 1 },
    id: { type: "string", minLength: 1 },
    title: { type: "string", minLength: 1 },
    world: {
      type: "object",
      additionalProperties: false,
      required: ["width", "height"],
      properties: {
        width: { type: "number", exclusiveMinimum: 0 },
        height: { type: "number", exclusiveMinimum: 0 },
      },
    },
    entities: {
      type: "array",
      items: {
        oneOf: [
          {
            type: "object",
            additionalProperties: false,
            required: ["id", "type", "x", "y", "radius"],
            properties: {
              id: { type: "string", minLength: 1 },
              type: { const: "ball" },
              x: { type: "number" },
              y: { type: "number" },
              radius: { type: "number", exclusiveMinimum: 0 },
              ballKind: {
                enum: [
                  "bowling",
                  "basketball",
                  "baseball",
                  "tennis",
                  "shot-put",
                ],
              },
              material: {
                enum: ["iron", "wood", "ice", "rubber", "wax", "composite"],
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["id", "type", "x", "y", "width", "height"],
            properties: {
              id: { type: "string", minLength: 1 },
              type: { const: "platform" },
              x: { type: "number" },
              y: { type: "number" },
              width: { type: "number", exclusiveMinimum: 0 },
              height: { type: "number", exclusiveMinimum: 0 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["id", "type", "x1", "y1", "x2", "y2"],
            properties: {
              id: { type: "string", minLength: 1 },
              type: { const: "slope" },
              x1: { type: "number" },
              y1: { type: "number" },
              x2: { type: "number" },
              y2: { type: "number" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: [
              "id",
              "type",
              "x1",
              "y1",
              "x2",
              "y2",
              "launchX",
              "launchY",
            ],
            properties: {
              id: { type: "string", minLength: 1 },
              type: { const: "spring" },
              x1: { type: "number" },
              y1: { type: "number" },
              x2: { type: "number" },
              y2: { type: "number" },
              launchX: { type: "number" },
              launchY: { type: "number" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["id", "type", "x", "y", "radius", "signalNodeId"],
            properties: {
              id: { type: "string", minLength: 1 },
              type: { enum: ["switch", "goal"] },
              x: { type: "number" },
              y: { type: "number" },
              radius: { type: "number", exclusiveMinimum: 0 },
              signalNodeId: { type: "string", minLength: 1 },
            },
          },
        ],
      },
    },
  },
} as const;

const validateStage = new Ajv({ allErrors: true }).compile<StageDefinition>(
  stageSchema,
);

export function parseStageDefinition(value: unknown): StageDefinition {
  if (!validateStage(value)) {
    const details = validateStage.errors
      ?.map((error) => `${error.instancePath || "/"} ${error.message}`)
      .join("; ") ?? "Unknown schema validation error.";
    throw new TypeError(`Invalid stage definition: ${details}`);
  }

  const ids = new Set<string>();
  const signalNodeIds = new Set<string>();
  for (const entity of value.entities) {
    if (ids.has(entity.id)) {
      throw new TypeError(
        `Invalid stage definition: duplicate entity id "${entity.id}".`,
      );
    }
    ids.add(entity.id);

    if (
      (entity.type === "slope" || entity.type === "spring") &&
      entity.x1 === entity.x2 &&
      entity.y1 === entity.y2
    ) {
      throw new TypeError(
        `Invalid stage definition: segment "${entity.id}" has zero length.`,
      );
    }

    if (entity.type === "switch" || entity.type === "goal") {
      if (signalNodeIds.has(entity.signalNodeId)) {
        throw new TypeError(
          `Invalid stage definition: duplicate signal node "${entity.signalNodeId}".`,
        );
      }
      signalNodeIds.add(entity.signalNodeId);
    }
  }

  return value;
}
