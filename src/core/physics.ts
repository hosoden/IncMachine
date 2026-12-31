import type { MaterialId } from "./materials.js";

export interface Vector2 {
  x: number;
  y: number;
}

export interface CircleBody {
  id: string;
  position: Vector2;
  velocity: Vector2;
  radius: number;
  restitution?: number;
  mass?: number;
  material?: MaterialId;
  state?: "solid" | "melted" | "burned";
  enabled?: boolean;
  heatExposure?: number;
}

export interface SegmentCollider {
  id: string;
  start: Vector2;
  end: Vector2;
  restitution?: number;
  launchVelocity?: Vector2;
}

export interface MotionSegment {
  start: Vector2;
  end: Vector2;
}

export interface PhysicsWorldOptions {
  width: number;
  height: number;
  gravity?: number;
}

interface SegmentContact {
  collider: SegmentCollider;
  time: number;
  normal: Vector2;
}

const COLLISION_ITERATIONS = 4;
const COLLISION_EPSILON = 1e-8;

function dot(left: Vector2, right: Vector2): number {
  return left.x * right.x + left.y * right.y;
}

function isFiniteVector(vector: Vector2): boolean {
  return Number.isFinite(vector.x) && Number.isFinite(vector.y);
}

function closestPointOnSegment(
  point: Vector2,
  segment: SegmentCollider,
): Vector2 {
  const delta = {
    x: segment.end.x - segment.start.x,
    y: segment.end.y - segment.start.y,
  };
  const lengthSquared = dot(delta, delta);
  const projection = lengthSquared === 0 ? 0 : Math.max(
    0,
    Math.min(
      1,
      dot(
        { x: point.x - segment.start.x, y: point.y - segment.start.y },
        delta,
      ) / lengthSquared,
    ),
  );
  return {
    x: segment.start.x + delta.x * projection,
    y: segment.start.y + delta.y * projection,
  };
}

function sweepPointAgainstCircle(
  origin: Vector2,
  displacement: Vector2,
  center: Vector2,
  radius: number,
): { time: number; normal: Vector2 } | undefined {
  const offset = { x: origin.x - center.x, y: origin.y - center.y };
  const a = dot(displacement, displacement);
  if (a === 0) {
    return undefined;
  }
  const b = 2 * dot(offset, displacement);
  const c = dot(offset, offset) - radius * radius;
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) {
    return undefined;
  }

  const time = (-b - Math.sqrt(discriminant)) / (2 * a);
  if (time < 0 || time > 1) {
    return undefined;
  }

  const point = {
    x: origin.x + displacement.x * time,
    y: origin.y + displacement.y * time,
  };
  const distance = Math.hypot(point.x - center.x, point.y - center.y);
  if (distance === 0) {
    return undefined;
  }

  const normal = {
    x: (point.x - center.x) / distance,
    y: (point.y - center.y) / distance,
  };
  return dot(displacement, normal) < 0 ? { time, normal } : undefined;
}

function firstSegmentContact(
  origin: Vector2,
  displacement: Vector2,
  radius: number,
  collider: SegmentCollider,
): SegmentContact | undefined {
  const segment = {
    x: collider.end.x - collider.start.x,
    y: collider.end.y - collider.start.y,
  };
  const segmentLength = Math.hypot(segment.x, segment.y);
  let first: SegmentContact | undefined;

  if (segmentLength > 0) {
    const perpendicular = {
      x: -segment.y / segmentLength,
      y: segment.x / segmentLength,
    };
    const offset = {
      x: origin.x - collider.start.x,
      y: origin.y - collider.start.y,
    };
    const signedDistance = dot(offset, perpendicular);
    const side = signedDistance >= 0 ? 1 : -1;
    const normal = { x: perpendicular.x * side, y: perpendicular.y * side };
    const distanceToLine = Math.abs(signedDistance);
    const velocityIntoLine = dot(displacement, normal);

    if (distanceToLine >= radius && velocityIntoLine < 0) {
      const time = (radius - distanceToLine) / velocityIntoLine;
      if (time >= 0 && time <= 1) {
        const contactPoint = {
          x: origin.x + displacement.x * time,
          y: origin.y + displacement.y * time,
        };
        const segmentProjection =
          (contactPoint.x - collider.start.x) * (segment.x / segmentLength) +
          (contactPoint.y - collider.start.y) * (segment.y / segmentLength);

        if (segmentProjection >= 0 && segmentProjection <= segmentLength) {
          first = { collider, time, normal };
        }
      }
    }
  }

  for (const endpoint of [collider.start, collider.end]) {
    const contact = sweepPointAgainstCircle(
      origin,
      displacement,
      endpoint,
      radius,
    );
    if (contact && (!first || contact.time < first.time)) {
      first = { collider, ...contact };
    }
  }

  return first;
}

export class PhysicsWorld {
  readonly bodies: CircleBody[] = [];
  readonly colliders: SegmentCollider[] = [];
  readonly lastMotion = new Map<string, readonly MotionSegment[]>();
  readonly width: number;
  readonly height: number;
  readonly gravity: number;

  constructor(options: PhysicsWorldOptions) {
    if (
      !Number.isFinite(options.width) ||
      !Number.isFinite(options.height) ||
      options.width <= 0 ||
      options.height <= 0 ||
      (options.gravity !== undefined && !Number.isFinite(options.gravity))
    ) {
      throw new RangeError("World dimensions must be positive.");
    }

    this.width = options.width;
    this.height = options.height;
    this.gravity = options.gravity ?? 980;
  }

  addBody(body: CircleBody): void {
    if (
      !body.id ||
      !Number.isFinite(body.radius) ||
      body.radius <= 0 ||
      (body.mass !== undefined &&
        (!Number.isFinite(body.mass) || body.mass <= 0)) ||
      !isFiniteVector(body.position) ||
      !isFiniteVector(body.velocity) ||
      (body.restitution !== undefined &&
        (!Number.isFinite(body.restitution) || body.restitution < 0))
    ) {
      throw new RangeError(
        "Body id, radius, position, velocity, and restitution must be valid.",
      );
    }
    if (this.bodies.some((existing) => existing.id === body.id)) {
      throw new Error(`A body with id "${body.id}" already exists.`);
    }

    this.bodies.push({
      ...body,
      position: { ...body.position },
      velocity: { ...body.velocity },
      mass: body.mass ?? 1,
      state: body.state ?? "solid",
      enabled: body.enabled ?? true,
    });
  }

  addSegment(collider: SegmentCollider): void {
    if (
      !collider.id ||
      (collider.restitution !== undefined &&
        (!Number.isFinite(collider.restitution) || collider.restitution < 0)) ||
      (collider.launchVelocity !== undefined &&
        !isFiniteVector(collider.launchVelocity))
    ) {
      throw new RangeError(
        "Collider id, restitution, and launch velocity must be valid.",
      );
    }
    if (this.colliders.some((existing) => existing.id === collider.id)) {
      throw new Error(`A collider with id "${collider.id}" already exists.`);
    }
    if (
      !Number.isFinite(collider.start.x) ||
      !Number.isFinite(collider.start.y) ||
      !Number.isFinite(collider.end.x) ||
      !Number.isFinite(collider.end.y) ||
      (collider.start.x === collider.end.x &&
        collider.start.y === collider.end.y)
    ) {
      throw new RangeError("Segment endpoints must be finite and distinct.");
    }

    this.colliders.push({
      ...collider,
      start: { ...collider.start },
      end: { ...collider.end },
      ...(collider.launchVelocity
        ? { launchVelocity: { ...collider.launchVelocity } }
        : {}),
    });
  }

  step(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
      throw new RangeError("Time step must be a positive finite number.");
    }

    for (const body of this.bodies) {
      if (!body.enabled) {
        this.lastMotion.set(body.id, []);
        continue;
      }
      body.velocity.y += this.gravity * deltaSeconds;
      this.lastMotion.set(body.id, this.moveAndCollide(body, deltaSeconds));

      const restitution = body.restitution ?? 0;
      const left = body.radius;
      const right = this.width - body.radius;
      const floor = this.height - body.radius;

      if (body.position.x < left) {
        body.position.x = left;
        body.velocity.x = restitution === 0
          ? 0
          : Math.abs(body.velocity.x) * restitution;
      } else if (body.position.x > right) {
        body.position.x = right;
        body.velocity.x = restitution === 0
          ? 0
          : -Math.abs(body.velocity.x) * restitution;
      }

      if (body.position.y > floor) {
        body.position.y = floor;
        body.velocity.y = restitution === 0
          ? 0
          : -Math.abs(body.velocity.y) * restitution;
      }
    }
  }

  private moveAndCollide(
    body: CircleBody,
    deltaSeconds: number,
  ): MotionSegment[] {
    const motion: MotionSegment[] = [];
    let remainingSeconds = deltaSeconds;

    for (let iteration = 0; iteration < COLLISION_ITERATIONS; iteration += 1) {
      const displacement = {
        x: body.velocity.x * remainingSeconds,
        y: body.velocity.y * remainingSeconds,
      };
      let first: SegmentContact | undefined;

      for (const collider of this.colliders) {
        const closest = closestPointOnSegment(body.position, collider);
        const offset = {
          x: body.position.x - closest.x,
          y: body.position.y - closest.y,
        };
        const distance = Math.hypot(offset.x, offset.y);

        if (distance < body.radius) {
          let normal: Vector2;
          if (distance > COLLISION_EPSILON) {
            normal = { x: offset.x / distance, y: offset.y / distance };
          } else {
            const segmentX = collider.end.x - collider.start.x;
            const segmentY = collider.end.y - collider.start.y;
            const segmentLength = Math.hypot(segmentX, segmentY);
            normal = {
              x: segmentY / segmentLength,
              y: -segmentX / segmentLength,
            };
            if (dot(body.velocity, normal) > 0) {
              normal = { x: -normal.x, y: -normal.y };
            }
          }

          body.position.x += normal.x * (body.radius - distance);
          body.position.y += normal.y * (body.radius - distance);
          this.respondToContact(body, collider, normal);
          remainingSeconds = 0;
          break;
        }

        const contact = firstSegmentContact(
          body.position,
          displacement,
          body.radius,
          collider,
        );
        if (contact && (!first || contact.time < first.time)) {
          first = contact;
        }
      }

      if (remainingSeconds === 0) {
        return motion;
      }
      if (!first) {
        const start = { ...body.position };
        body.position.x += displacement.x;
        body.position.y += displacement.y;
        motion.push({ start, end: { ...body.position } });
        return motion;
      }

      const start = { ...body.position };
      body.position.x += displacement.x * first.time;
      body.position.y += displacement.y * first.time;
      if (first.time > 0) {
        motion.push({ start, end: { ...body.position } });
      }
      this.respondToContact(body, first.collider, first.normal);
      remainingSeconds *= 1 - first.time;
      if (remainingSeconds <= COLLISION_EPSILON) {
        return motion;
      }
    }

    const start = { ...body.position };
    body.position.x += body.velocity.x * remainingSeconds;
    body.position.y += body.velocity.y * remainingSeconds;
    if (remainingSeconds > 0) {
      motion.push({ start, end: { ...body.position } });
    }
    return motion;
  }

  private respondToContact(
    body: CircleBody,
    collider: SegmentCollider,
    normal: Vector2,
  ): void {
    if (collider.launchVelocity) {
      body.velocity.x = collider.launchVelocity.x;
      body.velocity.y = collider.launchVelocity.y;
      return;
    }

    const velocityAlongNormal = dot(body.velocity, normal);
    if (velocityAlongNormal >= 0) {
      return;
    }

    const restitution = collider.restitution ?? body.restitution ?? 0;
    const impulse = (1 + restitution) * velocityAlongNormal;
    body.velocity.x -= impulse * normal.x;
    body.velocity.y -= impulse * normal.y;
  }
}

export class FixedStepRunner {
  private accumulator = 0;

  constructor(
    readonly fixedDeltaSeconds: number,
    private readonly update: (deltaSeconds: number) => void,
  ) {
    if (!Number.isFinite(fixedDeltaSeconds) || fixedDeltaSeconds <= 0) {
      throw new RangeError("Fixed time step must be a positive finite number.");
    }
  }

  advance(elapsedSeconds: number): number {
    if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
      throw new RangeError(
        "Elapsed time must be a non-negative finite number.",
      );
    }

    this.accumulator += elapsedSeconds;
    let steps = 0;
    while (this.accumulator >= this.fixedDeltaSeconds) {
      this.update(this.fixedDeltaSeconds);
      this.accumulator -= this.fixedDeltaSeconds;
      steps += 1;
    }
    return steps;
  }

  get interpolationAlpha(): number {
    return this.accumulator / this.fixedDeltaSeconds;
  }

  reset(): void {
    this.accumulator = 0;
  }
}
