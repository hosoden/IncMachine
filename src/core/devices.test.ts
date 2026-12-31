import { describe, expect, it } from "vitest";
import { CircleSensorBank, SignalGraph } from "./devices.js";

describe("circle sensors", () => {
  it("detects fast crossings and emits only on entry", () => {
    const sensors = new CircleSensorBank();
    sensors.add({
      id: "switch",
      center: { x: 50, y: 0 },
      radius: 4,
      signalNodeId: "switch-output",
    });

    expect(
      sensors.update([
        {
          id: "ball",
          previousPosition: { x: 0, y: 0 },
          position: { x: 100, y: 0 },
          radius: 2,
        },
      ]),
    ).toEqual([
      {
        sensorId: "switch",
        bodyId: "ball",
        signalNodeId: "switch-output",
      },
    ]);

    expect(
      sensors.update([
        {
          id: "ball",
          previousPosition: { x: 100, y: 0 },
          position: { x: 100, y: 0 },
          radius: 2,
        },
      ]),
    ).toEqual([]);
  });

  it("does not re-trigger while overlapping, but triggers after re-entry", () => {
    const sensors = new CircleSensorBank();
    sensors.add({
      id: "goal",
      center: { x: 20, y: 20 },
      radius: 10,
      signalNodeId: "goal-output",
    });
    const body = {
      id: "ball",
      previousPosition: { x: 20, y: 20 },
      position: { x: 20, y: 20 },
      radius: 2,
    };

    expect(sensors.update([body])).toHaveLength(1);
    expect(sensors.update([body])).toHaveLength(0);
    expect(sensors.update([])).toHaveLength(0);
    expect(sensors.update([body])).toHaveLength(1);
  });

  it("uses the actual collision path instead of a false straight-line chord", () => {
    const sensors = new CircleSensorBank();
    sensors.add({
      id: "switch",
      center: { x: 50, y: 0 },
      radius: 2,
      signalNodeId: "switch-output",
    });

    expect(
      sensors.update([
        {
          id: "ball",
          previousPosition: { x: 0, y: 0 },
          position: { x: 100, y: 0 },
          radius: 1,
          motionSegments: [
            { start: { x: 0, y: 0 }, end: { x: 50, y: 100 } },
            { start: { x: 50, y: 100 }, end: { x: 100, y: 0 } },
          ],
        },
      ]),
    ).toEqual([]);
  });
});

describe("signal graph", () => {
  it("propagates signals through cycles without looping and resets cleanly", () => {
    const graph = new SignalGraph();
    for (const id of ["switch", "relay", "goal"]) {
      graph.addNode(id);
    }
    graph.connect("switch", "relay");
    graph.connect("relay", "goal");
    graph.connect("goal", "relay");

    graph.setInput("switch", true);
    expect([...graph.evaluate()].sort()).toEqual(["goal", "relay", "switch"]);
    expect(graph.isActive("goal")).toBe(true);

    graph.setInput("switch", false);
    graph.evaluate();
    expect(graph.isActive("goal")).toBe(false);
  });

  it("routes a sensor entry through a connected switch-to-goal circuit", () => {
    const sensors = new CircleSensorBank();
    sensors.add({
      id: "switch",
      center: { x: 50, y: 0 },
      radius: 4,
      signalNodeId: "switch-output",
    });
    const graph = new SignalGraph();
    graph.addNode("switch-output");
    graph.addNode("goal-input");
    graph.connect("switch-output", "goal-input");

    const events = sensors.update([
      {
        id: "ball",
        previousPosition: { x: 0, y: 0 },
        position: { x: 100, y: 0 },
        radius: 2,
      },
    ]);
    for (const event of events) {
      graph.setInput(event.signalNodeId, true);
    }

    graph.evaluate();
    expect(graph.isActive("goal-input")).toBe(true);
  });

  it("rejects links to unknown nodes", () => {
    const graph = new SignalGraph();
    graph.addNode("switch");
    expect(() => graph.connect("switch", "missing")).toThrow(
      /unknown signal nodes/,
    );
  });
});
