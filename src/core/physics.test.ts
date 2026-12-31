import { describe, expect, it } from "vitest";
import { FixedStepRunner, PhysicsWorld } from "./physics.js";

function createWorld(): PhysicsWorld {
  const world = new PhysicsWorld({ width: 320, height: 240 });
  world.addBody({
    id: "ball",
    position: { x: 40, y: 20 },
    velocity: { x: 30, y: 0 },
    radius: 10,
  });
  return world;
}

function runSimulation(): PhysicsWorld {
  const world = createWorld();
  const runner = new FixedStepRunner(1 / 120, (deltaSeconds) => {
    world.step(deltaSeconds);
  });

  for (let frame = 0; frame < 60; frame += 1) {
    runner.advance(1 / 60);
  }
  return world;
}

describe("deterministic fixed-step physics", () => {
  it("runs the same fixed number of updates for a regular frame cadence", () => {
    let updateCount = 0;
    const runner = new FixedStepRunner(1 / 120, () => {
      updateCount += 1;
    });

    for (let frame = 0; frame < 60; frame += 1) {
      runner.advance(1 / 60);
    }

    expect(updateCount).toBe(120);
    expect(runner.interpolationAlpha).toBeLessThan(1);
  });

  it("replays the same elapsed-time sequence identically", () => {
    const first = runSimulation().bodies[0];
    const second = runSimulation().bodies[0];

    expect(first).toEqual(second);
  });

  it("keeps a resting body on the floor during a long simulation", () => {
    const world = new PhysicsWorld({ width: 200, height: 120 });
    world.addBody({
      id: "ball",
      position: { x: 100, y: 10 },
      velocity: { x: 0, y: 0 },
      radius: 8,
    });

    for (let step = 0; step < 120 * 60; step += 1) {
      world.step(1 / 120);
    }

    const body = world.bodies[0];
    expect(body.position.y).toBe(112);
    expect(body.velocity.y).toBe(0);
    expect(Number.isFinite(body.position.y)).toBe(true);
  });

  it("prevents a fast ball from tunneling through a sloped segment", () => {
    const world = new PhysicsWorld({ width: 240, height: 200, gravity: 0 });
    world.addSegment({
      id: "slope",
      start: { x: 20, y: 120 },
      end: { x: 220, y: 80 },
    });
    world.addBody({
      id: "ball",
      position: { x: 120, y: 40 },
      velocity: { x: 0, y: 1200 },
      radius: 8,
    });

    world.step(0.1);

    const body = world.bodies[0];
    expect(body.position.y).toBeLessThan(100);
    expect(body.velocity.y).toBeLessThan(1200);
    expect(Number.isFinite(body.position.x)).toBe(true);
    expect(Number.isFinite(body.position.y)).toBe(true);
  });

  it("replays slope contacts deterministically", () => {
    const simulate = () => {
      const world = new PhysicsWorld({ width: 400, height: 300 });
      world.addSegment({
        id: "slope",
        start: { x: 40, y: 180 },
        end: { x: 360, y: 240 },
      });
      world.addBody({
        id: "ball",
        position: { x: 200, y: 30 },
        velocity: { x: 10, y: 0 },
        radius: 10,
      });
      for (let step = 0; step < 120; step += 1) {
        world.step(1 / 120);
      }
      return world.bodies[0];
    };

    expect(simulate()).toEqual(simulate());
  });

  it("resolves a collision that starts exactly at the contact boundary", () => {
    const world = new PhysicsWorld({ width: 240, height: 200, gravity: 0 });
    world.addSegment({
      id: "platform",
      start: { x: 20, y: 100 },
      end: { x: 220, y: 100 },
    });
    world.addBody({
      id: "ball",
      position: { x: 120, y: 92 },
      velocity: { x: 0, y: 100 },
      radius: 8,
    });

    world.step(0.1);

    expect(world.bodies[0].position.y).toBe(92);
    expect(world.bodies[0].velocity.y).toBe(0);
  });

  it("uses a rounded endpoint when a fast ball reaches a segment end", () => {
    const world = new PhysicsWorld({ width: 240, height: 200, gravity: 0 });
    world.addSegment({
      id: "short-platform",
      start: { x: 100, y: 100 },
      end: { x: 180, y: 100 },
    });
    world.addBody({
      id: "ball",
      position: { x: 0, y: 100 },
      velocity: { x: 1000, y: 0 },
      radius: 10,
    });

    world.step(0.1);

    expect(world.bodies[0].position.x).toBeLessThan(100);
    expect(world.bodies[0].velocity.x).toBe(0);
  });

  it("launches the ball using a spring's configured velocity", () => {
    const world = new PhysicsWorld({ width: 240, height: 200, gravity: 0 });
    world.addSegment({
      id: "spring",
      start: { x: 20, y: 100 },
      end: { x: 220, y: 100 },
      launchVelocity: { x: 0, y: -300 },
    });
    world.addBody({
      id: "ball",
      position: { x: 120, y: 20 },
      velocity: { x: 0, y: 1200 },
      radius: 8,
    });

    world.step(0.1);

    expect(world.bodies[0].velocity).toEqual({ x: 0, y: -300 });
    expect(world.bodies[0].position.y).toBeLessThan(100);
  });

  it("rejects invalid time steps and duplicate body ids", () => {
    const world = createWorld();
    expect(() => world.step(0)).toThrow(RangeError);
    expect(() =>
      world.addBody({
        id: "ball",
        position: { x: 0, y: 0 },
        velocity: { x: 0, y: 0 },
        radius: 1,
      })
    ).toThrow(/already exists/);
    expect(() =>
      world.addSegment({
        id: "zero-length",
        start: { x: 1, y: 1 },
        end: { x: 1, y: 1 },
      })
    ).toThrow(RangeError);
    expect(
      () =>
        new PhysicsWorld({
          width: Number.NaN,
          height: 100,
        }),
    ).toThrow(RangeError);
  });
});
