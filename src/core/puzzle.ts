import { CircleSensorBank, SignalGraph } from "./devices.js";
import { type MachinePart, MachineSystems } from "./machines.js";
import { BALL_PROFILES, type BallKind, type MaterialId } from "./materials.js";
import { type CircleBody, PhysicsWorld } from "./physics.js";
import { parseStageDefinition, type StageDefinition } from "./stage.js";
import type { PuzzleLevel } from "./levels.js";

export { PUZZLE_LEVELS, STAGE_DIFFICULTIES } from "./levels.js";
export type { PartInventory, PuzzleLevel, StageDifficulty } from "./levels.js";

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
