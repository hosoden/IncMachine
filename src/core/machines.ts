import { MATERIALS } from "./materials.js";
import type {
  CircleBody,
  PhysicsWorld,
  SegmentCollider,
  Vector2,
} from "./physics.js";

export interface ConveyorPart {
  id: string;
  type: "conveyor";
  start: Vector2;
  end: Vector2;
  speed: number;
  traction: number;
  gearId?: string;
}

export interface FanPart {
  id: string;
  type: "fan";
  center: Vector2;
  direction: Vector2;
  radius: number;
  strength: number;
}

export interface MagnetPart {
  id: string;
  type: "magnet";
  center: Vector2;
  radius: number;
  strength: number;
}

export interface BalloonPart {
  id: string;
  type: "balloon";
  bodyId: string;
  center: Vector2;
  lift: number;
}

export interface RopePart {
  id: string;
  type: "rope" | "chain";
  bodyId: string;
  anchor: Vector2;
  length: number;
}

export interface CandlePart {
  id: string;
  type: "candle";
  center: Vector2;
  radius: number;
  heat: number;
}

export interface GearPart {
  id: string;
  type: "gear";
  center: Vector2;
  radius: number;
  teeth: number;
  angularVelocity: number;
  angle?: number;
  meshesWith?: string;
}

export interface LauncherPart {
  id: string;
  type: "spring" | "trampoline";
  start: Vector2;
  end: Vector2;
  launchVelocity: Vector2;
}

export type MachinePart =
  | ConveyorPart
  | FanPart
  | MagnetPart
  | BalloonPart
  | RopePart
  | CandlePart
  | GearPart
  | LauncherPart;

function dot(left: Vector2, right: Vector2): number {
  return left.x * right.x + left.y * right.y;
}

function finitePoint(point: Vector2): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y);
}

function validatePart(part: MachinePart): void {
  if (!part.id) {
    throw new Error("Machine part id must not be empty.");
  }

  switch (part.type) {
    case "conveyor":
      if (
        !Number.isFinite(part.speed) ||
        !Number.isFinite(part.traction) ||
        part.traction < 0 ||
        !finitePoint(part.start) ||
        !finitePoint(part.end) ||
        Math.hypot(part.end.x - part.start.x, part.end.y - part.start.y) === 0
      ) {
        throw new RangeError(
          "Conveyor endpoints, speed, and traction must be valid.",
        );
      }
      break;
    case "fan":
      if (
        part.radius <= 0 ||
        part.strength < 0 ||
        !Number.isFinite(part.radius) ||
        !Number.isFinite(part.strength) ||
        !finitePoint(part.center) ||
        !finitePoint(part.direction) ||
        Math.hypot(part.direction.x, part.direction.y) === 0
      ) {
        throw new RangeError(
          "Fan range, direction, and strength must be valid.",
        );
      }
      break;
    case "magnet":
      if (
        part.radius <= 0 ||
        part.strength < 0 ||
        !Number.isFinite(part.radius) ||
        !Number.isFinite(part.strength) ||
        !finitePoint(part.center)
      ) {
        throw new RangeError("Magnet range and strength must be valid.");
      }
      break;
    case "balloon":
      if (
        !part.bodyId ||
        !finitePoint(part.center) ||
        !Number.isFinite(part.lift) ||
        part.lift <= 0
      ) {
        throw new RangeError("Balloon attachment and lift must be valid.");
      }
      break;
    case "rope":
    case "chain":
      if (
        !part.bodyId ||
        !Number.isFinite(part.length) ||
        part.length <= 0 ||
        !finitePoint(part.anchor)
      ) {
        throw new RangeError("Tether attachment and length must be valid.");
      }
      break;
    case "candle":
      if (
        part.radius <= 0 ||
        part.heat <= 0 ||
        !Number.isFinite(part.radius) ||
        !Number.isFinite(part.heat) ||
        !finitePoint(part.center)
      ) {
        throw new RangeError("Candle range and heat must be valid.");
      }
      break;
    case "gear":
      if (
        part.radius <= 0 ||
        !Number.isFinite(part.radius) ||
        !Number.isInteger(part.teeth) ||
        part.teeth < 4 ||
        !Number.isFinite(part.angularVelocity) ||
        (part.angle !== undefined && !Number.isFinite(part.angle))
      ) {
        throw new RangeError("Gear radius, teeth, and rotation must be valid.");
      }
      break;
    case "spring":
    case "trampoline":
      if (
        !Number.isFinite(part.start.x) ||
        !Number.isFinite(part.start.y) ||
        !Number.isFinite(part.end.x) ||
        !Number.isFinite(part.end.y) ||
        Math.hypot(part.end.x - part.start.x, part.end.y - part.start.y) ===
          0 ||
        !Number.isFinite(part.launchVelocity.x) ||
        !Number.isFinite(part.launchVelocity.y)
      ) {
        throw new RangeError("Launcher geometry and velocity must be valid.");
      }
      break;
  }
}

function distanceToSegment(
  point: Vector2,
  start: Vector2,
  end: Vector2,
): number {
  const delta = { x: end.x - start.x, y: end.y - start.y };
  const lengthSquared = dot(delta, delta);
  const projection = Math.max(
    0,
    Math.min(
      1,
      dot({ x: point.x - start.x, y: point.y - start.y }, delta) /
        lengthSquared,
    ),
  );
  return Math.hypot(
    point.x - (start.x + delta.x * projection),
    point.y - (start.y + delta.y * projection),
  );
}

export class MachineSystems {
  readonly parts: MachinePart[] = [];

  add(part: MachinePart): void {
    validatePart(part);
    if (this.parts.some((existing) => existing.id === part.id)) {
      throw new Error(`A machine part with id "${part.id}" already exists.`);
    }
    this.parts.push(structuredClone(part));
  }

  addPhysicalColliders(world: PhysicsWorld): void {
    for (const part of this.parts) {
      if (part.type === "spring" || part.type === "trampoline") {
        const collider: SegmentCollider = {
          id: part.id,
          start: part.start,
          end: part.end,
          launchVelocity: part.launchVelocity,
        };
        world.addSegment(collider);
      }
    }
  }

  step(world: PhysicsWorld, deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
      throw new RangeError("Machine time step must be positive and finite.");
    }
    this.updateGears(deltaSeconds);
    const bodyIds = new Set(world.bodies.map((body) => body.id));
    for (const part of this.parts) {
      if (
        (part.type === "balloon" || part.type === "rope" ||
          part.type === "chain") &&
        !bodyIds.has(part.bodyId)
      ) {
        throw new Error(
          `Machine part "${part.id}" references unknown body "${part.bodyId}".`,
        );
      }
      if (
        part.type === "conveyor" &&
        part.gearId &&
        !this.parts.some(
          (candidate) =>
            candidate.type === "gear" && candidate.id === part.gearId,
        )
      ) {
        throw new Error(
          `Conveyor "${part.id}" references unknown gear "${part.gearId}".`,
        );
      }
    }
    for (const body of world.bodies) {
      if (body.enabled === false) {
        continue;
      }
      this.applyForces(body, deltaSeconds);
      this.applyTethers(body);
      this.applyHeat(body, deltaSeconds);
    }
  }

  private updateGears(deltaSeconds: number): void {
    const gears = this.parts.filter(
      (part): part is GearPart => part.type === "gear",
    );
    const byId = new Map(gears.map((gear) => [gear.id, gear]));
    const connections = new Map(
      gears.map((gear) => [gear.id, new Set<string>()]),
    );
    const visited = new Set<string>();

    for (const gear of gears) {
      if (gear.meshesWith && !byId.has(gear.meshesWith)) {
        throw new Error(`Unknown meshed gear "${gear.meshesWith}".`);
      }
      if (gear.meshesWith === gear.id) {
        throw new Error(`Gear "${gear.id}" cannot mesh with itself.`);
      }
      if (gear.meshesWith) {
        connections.get(gear.id)?.add(gear.meshesWith);
        connections.get(gear.meshesWith)?.add(gear.id);
      }
      gear.angle = (gear.angle ?? 0) + gear.angularVelocity * deltaSeconds;
    }

    for (const root of gears) {
      if (visited.has(root.id)) {
        continue;
      }
      const queue = [root];
      visited.add(root.id);
      while (queue.length > 0) {
        const gear = queue.shift();
        if (!gear) {
          continue;
        }
        for (const neighborId of connections.get(gear.id) ?? []) {
          const neighbor = byId.get(neighborId);
          if (!neighbor) {
            throw new Error(`Unknown meshed gear "${neighborId}".`);
          }
          const expectedVelocity = -gear.angularVelocity * gear.radius /
            neighbor.radius;
          if (visited.has(neighbor.id)) {
            if (
              Math.abs(neighbor.angularVelocity - expectedVelocity) > 1e-6
            ) {
              throw new Error(
                "Meshed gear loop has incompatible rotation ratios.",
              );
            }
            continue;
          }
          neighbor.angularVelocity = expectedVelocity;
          visited.add(neighbor.id);
          queue.push(neighbor);
        }
      }
    }
  }

  private applyForces(body: CircleBody, deltaSeconds: number): void {
    const material = MATERIALS[body.material ?? "composite"];
    const mass = Math.max(body.mass ?? 1, 0.05);

    for (const part of this.parts) {
      if (part.type === "fan") {
        const dx = body.position.x - part.center.x;
        const dy = body.position.y - part.center.y;
        const distance = Math.hypot(dx, dy);
        if (distance < part.radius) {
          const directionLength = Math.hypot(
            part.direction.x,
            part.direction.y,
          );
          const falloff = 1 - distance / part.radius;
          const acceleration = part.strength * falloff * material.windResponse /
            mass;
          body.velocity.x += (part.direction.x / directionLength) *
            acceleration * deltaSeconds;
          body.velocity.y += (part.direction.y / directionLength) *
            acceleration * deltaSeconds;
        }
      } else if (part.type === "magnet" && material.magnetic > 0) {
        const dx = part.center.x - body.position.x;
        const dy = part.center.y - body.position.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 0 && distance < part.radius) {
          const acceleration = part.strength * material.magnetic /
            (mass * Math.max(distance, 24));
          body.velocity.x += (dx / distance) * acceleration * deltaSeconds;
          body.velocity.y += (dy / distance) * acceleration * deltaSeconds;
        }
      } else if (part.type === "balloon" && part.bodyId === body.id) {
        body.velocity.y -= (part.lift / mass) * deltaSeconds;
      } else if (part.type === "conveyor") {
        const distance = distanceToSegment(body.position, part.start, part.end);
        if (distance <= body.radius + 5) {
          const direction = {
            x: (part.end.x - part.start.x) /
              Math.hypot(part.end.x - part.start.x, part.end.y - part.start.y),
            y: (part.end.y - part.start.y) /
              Math.hypot(part.end.x - part.start.x, part.end.y - part.start.y),
          };
          const gear = part.gearId
            ? this.parts.find(
              (candidate): candidate is GearPart =>
                candidate.type === "gear" && candidate.id === part.gearId,
            )
            : undefined;
          const speed = gear ? gear.angularVelocity * gear.radius : part.speed;
          const along = dot(body.velocity, direction);
          const blend = Math.min(1, part.traction * deltaSeconds);
          body.velocity.x += (speed - along) * blend * direction.x;
          body.velocity.y += (speed - along) * blend * direction.y;
        }
      }
    }
  }

  private applyTethers(body: CircleBody): void {
    const mass = Math.max(body.mass ?? 1, 0.05);
    for (const part of this.parts) {
      if (
        (part.type !== "rope" && part.type !== "chain") ||
        part.bodyId !== body.id
      ) {
        continue;
      }
      const dx = body.position.x - part.anchor.x;
      const dy = body.position.y - part.anchor.y;
      const distance = Math.hypot(dx, dy);
      if (distance > part.length && distance > 0) {
        const direction = { x: dx / distance, y: dy / distance };
        const outwardSpeed = dot(body.velocity, direction);
        const stiffness = part.type === "chain" ? 45 : 20;
        const tension = (distance - part.length) * stiffness +
          Math.max(0, outwardSpeed) * 8;
        body.velocity.x -= (tension / mass) * direction.x;
        body.velocity.y -= (tension / mass) * direction.y;
      }
    }
  }

  private applyHeat(body: CircleBody, deltaSeconds: number): void {
    for (const part of this.parts) {
      if (part.type !== "candle") {
        continue;
      }
      const distance = Math.hypot(
        body.position.x - part.center.x,
        body.position.y - part.center.y,
      );
      if (distance >= part.radius) {
        continue;
      }

      const material = MATERIALS[body.material ?? "composite"];
      body.heatExposure = (body.heatExposure ?? 0) +
        part.heat * (1 - distance / part.radius) * deltaSeconds;
      if (
        material.meltExposure !== undefined &&
        body.heatExposure >= material.meltExposure &&
        body.state === "solid"
      ) {
        body.state = "melted";
        body.restitution = 0;
        body.radius *= 0.72;
      } else if (
        material.burnExposure !== undefined &&
        body.heatExposure >= material.burnExposure
      ) {
        body.state = "burned";
        body.enabled = false;
      }
    }
  }
}
