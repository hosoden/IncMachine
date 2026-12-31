import { describe, expect, it } from "vitest";
import { MachineSystems } from "./machines.js";
import { BALL_PROFILES } from "./materials.js";
import { PhysicsWorld } from "./physics.js";

function createBall(
  material: "iron" | "wood" | "ice" | "rubber" | "wax" | "composite",
  mass = 1,
) {
  const world = new PhysicsWorld({ width: 400, height: 300, gravity: 0 });
  world.addBody({
    id: "ball",
    position: { x: 50, y: 50 },
    velocity: { x: 0, y: 0 },
    radius: 10,
    material,
    mass,
  });
  return world;
}

describe("ball profiles and material interactions", () => {
  it("defines the requested ball variety with distinct physical profiles", () => {
    expect(Object.keys(BALL_PROFILES)).toEqual([
      "bowling",
      "basketball",
      "baseball",
      "tennis",
      "shot-put",
    ]);
    expect(BALL_PROFILES["shot-put"].material).toBe("iron");
    expect(BALL_PROFILES.tennis.mass).toBeLessThan(BALL_PROFILES.bowling.mass);
    expect(BALL_PROFILES.basketball.restitution).toBeGreaterThan(
      BALL_PROFILES.baseball.restitution,
    );
  });

  it("lets a fan move light wood more than a heavy composite ball", () => {
    const fan = {
      id: "fan",
      type: "fan" as const,
      center: { x: 50, y: 50 },
      direction: { x: 1, y: 0 },
      radius: 200,
      strength: 100,
    };
    const lightWorld = createBall("wood", 0.2);
    const heavyWorld = createBall("composite", 7);
    const lightMachines = new MachineSystems();
    const heavyMachines = new MachineSystems();
    lightMachines.add(fan);
    heavyMachines.add(fan);

    lightMachines.step(lightWorld, 0.1);
    heavyMachines.step(heavyWorld, 0.1);

    expect(lightWorld.bodies[0].velocity.x).toBeGreaterThan(
      heavyWorld.bodies[0].velocity.x,
    );
  });

  it("attracts iron with magnets but leaves wood unaffected", () => {
    const magnet = {
      id: "magnet",
      type: "magnet" as const,
      center: { x: 100, y: 50 },
      radius: 200,
      strength: 800,
    };
    const ironWorld = createBall("iron");
    const woodWorld = createBall("wood");
    const ironMachines = new MachineSystems();
    const woodMachines = new MachineSystems();
    ironMachines.add(magnet);
    woodMachines.add(magnet);

    ironMachines.step(ironWorld, 0.1);
    woodMachines.step(woodWorld, 0.1);

    expect(ironWorld.bodies[0].velocity.x).toBeGreaterThan(0);
    expect(woodWorld.bodies[0].velocity.x).toBe(0);
  });

  it("melts ice and burns wood when they remain in candle heat", () => {
    const candle = {
      id: "candle",
      type: "candle" as const,
      center: { x: 50, y: 50 },
      radius: 100,
      heat: 1,
    };
    const iceWorld = createBall("ice");
    const woodWorld = createBall("wood");
    const iceMachines = new MachineSystems();
    const woodMachines = new MachineSystems();
    iceMachines.add(candle);
    woodMachines.add(candle);

    iceMachines.step(iceWorld, 1.5);
    for (let second = 0; second < 3; second += 1) {
      woodMachines.step(woodWorld, 1);
    }

    expect(iceWorld.bodies[0].state).toBe("melted");
    expect(iceWorld.bodies[0].radius).toBeCloseTo(7.2);
    expect(woodWorld.bodies[0].state).toBe("burned");
    expect(woodWorld.bodies[0].enabled).toBe(false);
  });

  it("uses balloon lift and rope tension on attached bodies", () => {
    const world = createBall("rubber");
    world.bodies[0].position.x = 80;
    const machines = new MachineSystems();
    machines.add({
      id: "balloon",
      type: "balloon",
      bodyId: "ball",
      center: { x: 50, y: 30 },
      lift: 300,
    });
    machines.add({
      id: "rope",
      type: "rope",
      bodyId: "ball",
      anchor: { x: 50, y: 50 },
      length: 10,
    });

    machines.step(world, 0.1);

    expect(world.bodies[0].velocity.y).toBeLessThan(0);
    expect(world.bodies[0].velocity.x).toBeLessThan(0);
  });
});

describe("conveyor and gear interaction", () => {
  it("drives a conveyor from paired gears with the correct ratio", () => {
    const world = createBall("rubber");
    const machines = new MachineSystems();
    machines.add({
      id: "gear-a",
      type: "gear",
      center: { x: 100, y: 100 },
      radius: 20,
      teeth: 12,
      angularVelocity: 4,
      meshesWith: "gear-b",
    });
    machines.add({
      id: "gear-b",
      type: "gear",
      center: { x: 140, y: 100 },
      radius: 10,
      teeth: 6,
      angularVelocity: 0,
    });
    machines.add({
      id: "belt",
      type: "conveyor",
      start: { x: 0, y: 50 },
      end: { x: 100, y: 50 },
      speed: 0,
      traction: 100,
      gearId: "gear-b",
    });

    machines.step(world, 0.1);

    expect(world.bodies[0].velocity.x).toBe(-80);
  });

  it("uses springs and trampolines as launch colliders", () => {
    const world = createBall("rubber");
    const machines = new MachineSystems();
    machines.add({
      id: "trampoline",
      type: "trampoline",
      start: { x: 0, y: 70 },
      end: { x: 100, y: 70 },
      launchVelocity: { x: 120, y: -300 },
    });
    machines.addPhysicalColliders(world);
    world.bodies[0].position = { x: 50, y: 30 };
    world.bodies[0].velocity.y = 500;

    world.step(0.1);

    expect(world.bodies[0].velocity).toEqual({ x: 120, y: -300 });
  });

  it("rejects incompatible closed gear loops instead of silently choosing a ratio", () => {
    const machines = new MachineSystems();
    machines.add({
      id: "a",
      type: "gear",
      center: { x: 0, y: 0 },
      radius: 20,
      teeth: 12,
      angularVelocity: 1,
      meshesWith: "b",
    });
    machines.add({
      id: "b",
      type: "gear",
      center: { x: 20, y: 0 },
      radius: 20,
      teeth: 12,
      angularVelocity: 0,
      meshesWith: "c",
    });
    machines.add({
      id: "c",
      type: "gear",
      center: { x: 40, y: 0 },
      radius: 20,
      teeth: 12,
      angularVelocity: 0,
      meshesWith: "a",
    });

    expect(() => machines.step(createBall("iron"), 1 / 60)).toThrow(
      /incompatible rotation ratios/,
    );
  });
});
