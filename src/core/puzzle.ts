import { CircleSensorBank, SignalGraph } from "./devices.js";
import { type MachinePart, MachineSystems } from "./machines.js";
import { BALL_PROFILES, type BallKind, type MaterialId } from "./materials.js";
import { type CircleBody, PhysicsWorld } from "./physics.js";
import { parseStageDefinition, type StageDefinition } from "./stage.js";

export type PartInventory = Partial<Record<MachinePart["type"], number>>;

export interface PuzzleLevel {
  id: string;
  title: string;
  board: StageDefinition;
  inventory: PartInventory;
  solution: MachinePart[];
}

export class PuzzleSimulation {
  readonly world: PhysicsWorld;
  readonly machines = new MachineSystems();
  readonly sensors = new CircleSensorBank();
  readonly signals = new SignalGraph();
  readonly board: StageDefinition;
  readonly ball: CircleBody;
  isCleared = false;
  private readonly machineColliderIds = new Set<string>();

  constructor(
    readonly level: PuzzleLevel,
    parts: readonly MachinePart[] = [],
    ballKindOverride?: BallKind,
    materialOverride?: MaterialId,
  ) {
    this.board = parseStageDefinition(level.board);
    this.world = new PhysicsWorld({
      width: this.board.world.width,
      height: this.board.world.height,
    });

    const ballEntity = this.board.entities.find(
      (entity) => entity.type === "ball",
    );
    if (!ballEntity || ballEntity.type !== "ball") {
      throw new Error(`Stage "${level.id}" must contain a ball.`);
    }

    const ballKind = ballKindOverride ?? ballEntity.ballKind ?? "tennis";
    const profile = BALL_PROFILES[ballKind];
    const body: CircleBody = {
      id: ballEntity.id,
      position: { x: ballEntity.x, y: ballEntity.y },
      velocity: { x: 0, y: 0 },
      radius: profile.radius,
      mass: profile.mass,
      restitution: profile.restitution,
      material: materialOverride ?? ballEntity.material ?? profile.material,
    };
    this.world.addBody(body);
    this.ball = this.world.bodies[0];

    const switches: string[] = [];
    const goals: string[] = [];
    for (const entity of this.board.entities) {
      if (entity.type === "platform") {
        this.world.addSegment({
          id: entity.id,
          start: { x: entity.x, y: entity.y },
          end: { x: entity.x + entity.width, y: entity.y },
        });
      } else if (entity.type === "slope") {
        this.world.addSegment({
          id: entity.id,
          start: { x: entity.x1, y: entity.y1 },
          end: { x: entity.x2, y: entity.y2 },
        });
      } else if (entity.type === "spring") {
        this.world.addSegment({
          id: entity.id,
          start: { x: entity.x1, y: entity.y1 },
          end: { x: entity.x2, y: entity.y2 },
          launchVelocity: { x: entity.launchX, y: entity.launchY },
        });
      } else if (entity.type === "switch" || entity.type === "goal") {
        this.sensors.add({
          id: entity.id,
          center: { x: entity.x, y: entity.y },
          radius: entity.radius,
          signalNodeId: entity.signalNodeId,
        });
        this.signals.addNode(entity.signalNodeId);
        if (entity.type === "switch") {
          switches.push(entity.signalNodeId);
        } else {
          goals.push(entity.signalNodeId);
        }
      }
    }

    for (const switchId of switches) {
      for (const goalId of goals) {
        this.signals.connect(switchId, goalId);
      }
    }

    this.setParts(parts);
  }

  private setParts(parts: readonly MachinePart[]): void {
    const counts = new Map<string, number>();
    for (const part of parts) {
      const count = (counts.get(part.type) ?? 0) + 1;
      if (count > (this.level.inventory[part.type] ?? 0)) {
        throw new Error(`Inventory limit exceeded for "${part.type}".`);
      }
      counts.set(part.type, count);
    }

    const machines = new MachineSystems();
    for (const part of parts) {
      machines.add(part);
    }
    this.machines.parts.splice(
      0,
      this.machines.parts.length,
      ...machines.parts,
    );
    this.world.colliders.splice(
      0,
      this.world.colliders.length,
      ...this.world.colliders.filter(
        (collider) => !this.machineColliderIds.has(collider.id),
      ),
    );
    this.machineColliderIds.clear();
    this.machines.addPhysicalColliders(this.world);
    for (const part of parts) {
      if (part.type === "spring" || part.type === "trampoline") {
        this.machineColliderIds.add(part.id);
      }
    }
  }

  step(deltaSeconds: number): void {
    if (this.isCleared) {
      return;
    }

    const previousPositions = new Map(
      this.world.bodies.map((body) => [body.id, { ...body.position }]),
    );
    this.machines.step(this.world, deltaSeconds);
    this.world.step(deltaSeconds);

    const events = this.sensors.update(
      this.world.bodies
        .filter((body) => body.enabled !== false)
        .map((body) => {
          const previousPosition = previousPositions.get(body.id);
          if (!previousPosition) {
            throw new Error(`Missing previous position for body "${body.id}".`);
          }
          return {
            ...body,
            previousPosition,
            motionSegments: this.world.lastMotion.get(body.id) ?? [],
          };
        }),
    );

    for (const event of events) {
      const entity = this.board.entities.find(
        (candidate) => candidate.id === event.sensorId,
      );
      if (entity?.type === "switch") {
        this.signals.setInput(event.signalNodeId, true);
        this.signals.evaluate();
      } else if (entity?.type === "goal") {
        this.signals.evaluate();
        const hasSwitch = this.board.entities.some(
          (candidate) => candidate.type === "switch",
        );
        this.isCleared = !hasSwitch ||
          this.signals.isActive(event.signalNodeId);
      }
    }
  }

  runUntilCleared(maxSeconds = 12, deltaSeconds = 1 / 120): boolean {
    const steps = Math.ceil(maxSeconds / deltaSeconds);
    for (let step = 0; step < steps && !this.isCleared; step += 1) {
      this.step(deltaSeconds);
    }
    return this.isCleared;
  }
}

const INVENTORY: PartInventory = {
  spring: 1,
  trampoline: 1,
  conveyor: 1,
  fan: 1,
  magnet: 1,
  balloon: 1,
  rope: 1,
  chain: 1,
  candle: 1,
  gear: 2,
};

function makeBoard(
  id: string,
  title: string,
  ball: {
    x: number;
    y: number;
    ballKind: BallKind;
    material?: MaterialId;
  },
  goal: { x: number; y: number },
  extraEntities: StageDefinition["entities"] = [],
): StageDefinition {
  const profile = BALL_PROFILES[ball.ballKind];
  return parseStageDefinition({
    version: 1,
    id,
    title,
    world: { width: 960, height: 540 },
    entities: [
      {
        id: "ball",
        type: "ball",
        x: ball.x,
        y: ball.y,
        radius: profile.radius,
        ballKind: ball.ballKind,
        ...(ball.material ? { material: ball.material } : {}),
      },
      { id: "floor", type: "platform", x: 0, y: 500, width: 960, height: 40 },
      {
        id: "goal",
        type: "goal",
        x: goal.x,
        y: goal.y,
        radius: 34,
        signalNodeId: "goal-input",
      },
      ...extraEntities,
    ],
  });
}

export const PUZZLE_LEVELS: PuzzleLevel[] = [
  {
    id: "belt-run",
    title: "ベルトで運ぼう",
    board: makeBoard(
      "belt-run",
      "ベルトで運ぼう",
      { x: 100, y: 478, ballKind: "bowling" },
      { x: 720, y: 478 },
    ),
    inventory: INVENTORY,
    solution: [
      {
        id: "solution-belt",
        type: "conveyor",
        start: { x: 80, y: 478 },
        end: { x: 800, y: 478 },
        speed: 160,
        traction: 12,
      },
    ],
  },
  {
    id: "spring-flight",
    title: "バネで大ジャンプ",
    board: makeBoard(
      "spring-flight",
      "バネで大ジャンプ",
      { x: 100, y: 400, ballKind: "basketball" },
      { x: 560, y: 456 },
    ),
    inventory: INVENTORY,
    solution: [
      {
        id: "solution-spring",
        type: "spring",
        start: { x: 60, y: 479 },
        end: { x: 140, y: 479 },
        launchVelocity: { x: 250, y: -880 },
      },
    ],
  },
  {
    id: "fan-breeze",
    title: "風を味方に",
    board: makeBoard(
      "fan-breeze",
      "風を味方に",
      { x: 100, y: 489, ballKind: "tennis" },
      { x: 700, y: 489 },
    ),
    inventory: INVENTORY,
    solution: [
      {
        id: "solution-fan",
        type: "fan",
        center: { x: 100, y: 489 },
        direction: { x: 1, y: 0 },
        radius: 850,
        strength: 20,
      },
    ],
  },
  {
    id: "magnet-fetch",
    title: "鉄球を磁力で誘導",
    board: makeBoard(
      "magnet-fetch",
      "鉄球を磁力で誘導",
      { x: 100, y: 483, ballKind: "shot-put" },
      { x: 760, y: 483 },
      [
        {
          id: "switch",
          type: "switch",
          x: 320,
          y: 483,
          radius: 22,
          signalNodeId: "switch-output",
        },
      ],
    ),
    inventory: INVENTORY,
    solution: [
      {
        id: "solution-magnet",
        type: "magnet",
        center: { x: 580, y: 483 },
        radius: 720,
        strength: 650000,
      },
    ],
  },
  {
    id: "balloon-lift",
    title: "風船で上空へ",
    board: makeBoard(
      "balloon-lift",
      "風船で上空へ",
      { x: 420, y: 450, ballKind: "baseball" },
      { x: 420, y: 90 },
    ),
    inventory: INVENTORY,
    solution: [
      {
        id: "solution-balloon",
        type: "balloon",
        bodyId: "ball",
        center: { x: 420, y: 430 },
        lift: 1200,
      },
    ],
  },
];
