import type { MotionSegment, Vector2 } from "./physics.js";

export interface CircleSensor {
  id: string;
  center: Vector2;
  radius: number;
  signalNodeId: string;
}

export interface SensorBody {
  id: string;
  previousPosition: Vector2;
  position: Vector2;
  radius: number;
  motionSegments?: readonly MotionSegment[];
}

export interface SensorEvent {
  sensorId: string;
  bodyId: string;
  signalNodeId: string;
}

function squaredDistanceToSegment(
  point: Vector2,
  start: Vector2,
  end: Vector2,
): number {
  const delta = { x: end.x - start.x, y: end.y - start.y };
  const lengthSquared = delta.x * delta.x + delta.y * delta.y;
  const projection = lengthSquared === 0 ? 0 : Math.max(
    0,
    Math.min(
      1,
      ((point.x - start.x) * delta.x + (point.y - start.y) * delta.y) /
        lengthSquared,
    ),
  );
  const closest = {
    x: start.x + delta.x * projection,
    y: start.y + delta.y * projection,
  };
  return (point.x - closest.x) ** 2 + (point.y - closest.y) ** 2;
}

export class CircleSensorBank {
  private readonly sensors: CircleSensor[] = [];
  private readonly activePairs = new Set<string>();

  add(sensor: CircleSensor): void {
    if (this.sensors.some((existing) => existing.id === sensor.id)) {
      throw new Error(`A sensor with id "${sensor.id}" already exists.`);
    }
    if (
      !sensor.id ||
      !sensor.signalNodeId ||
      !Number.isFinite(sensor.center.x) ||
      !Number.isFinite(sensor.center.y) ||
      !Number.isFinite(sensor.radius) ||
      sensor.radius <= 0
    ) {
      throw new RangeError("Sensor id, position, and radius must be valid.");
    }
    this.sensors.push({
      ...sensor,
      center: { ...sensor.center },
    });
  }

  update(bodies: readonly SensorBody[]): SensorEvent[] {
    const currentPairs = new Set<string>();
    const entered: SensorEvent[] = [];

    for (const body of bodies) {
      for (const sensor of this.sensors) {
        const combinedRadius = body.radius + sensor.radius;
        const pair = `${body.id}\u0000${sensor.id}`;
        const endpointDistanceSquared =
          (body.position.x - sensor.center.x) ** 2 +
          (body.position.y - sensor.center.y) ** 2;
        const endpointOverlaps =
          endpointDistanceSquared <= combinedRadius * combinedRadius;
        const motionSegments = body.motionSegments ?? [
          { start: body.previousPosition, end: body.position },
        ];
        const crossed = motionSegments.some(
          (segment) =>
            squaredDistanceToSegment(
              sensor.center,
              segment.start,
              segment.end,
            ) <=
              combinedRadius * combinedRadius,
        );

        if (endpointOverlaps) {
          currentPairs.add(pair);
        }
        if ((endpointOverlaps || crossed) && !this.activePairs.has(pair)) {
          entered.push({
            sensorId: sensor.id,
            bodyId: body.id,
            signalNodeId: sensor.signalNodeId,
          });
        }
      }
    }

    this.activePairs.clear();
    for (const pair of currentPairs) {
      this.activePairs.add(pair);
    }
    return entered;
  }
}

export class SignalGraph {
  private readonly edges = new Map<string, Set<string>>();
  private readonly inputs = new Map<string, boolean>();
  private activeNodes = new Set<string>();

  addNode(id: string): void {
    if (!id) {
      throw new Error("Signal node id must not be empty.");
    }
    if (this.edges.has(id)) {
      throw new Error(`A signal node with id "${id}" already exists.`);
    }
    this.edges.set(id, new Set());
    this.inputs.set(id, false);
  }

  connect(from: string, to: string): void {
    const outgoing = this.edges.get(from);
    if (!outgoing || !this.edges.has(to)) {
      throw new Error(
        `Cannot connect unknown signal nodes "${from}" -> "${to}".`,
      );
    }
    outgoing.add(to);
  }

  setInput(id: string, active: boolean): void {
    if (!this.edges.has(id)) {
      throw new Error(`Unknown signal node "${id}".`);
    }
    this.inputs.set(id, active);
  }

  evaluate(): ReadonlySet<string> {
    const pending = [...this.inputs]
      .filter(([, active]) => active)
      .map(([id]) => id);
    const active = new Set<string>();

    while (pending.length > 0) {
      const id = pending.pop();
      if (id === undefined || active.has(id)) {
        continue;
      }
      active.add(id);
      for (const target of this.edges.get(id) ?? []) {
        if (!active.has(target)) {
          pending.push(target);
        }
      }
    }

    this.activeNodes = active;
    return new Set(active);
  }

  isActive(id: string): boolean {
    return this.activeNodes.has(id);
  }
}
