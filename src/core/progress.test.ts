import { describe, expect, it } from "vitest";
import {
  loadCompletedStages,
  markStageCompleted,
  type ProgressStorage,
} from "./progress.js";

class MemoryStorage implements ProgressStorage {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

describe("saved stage progress", () => {
  it("persists unique completions and restores them", () => {
    const storage = new MemoryStorage();

    markStageCompleted(storage, "stage-1");
    markStageCompleted(storage, "stage-1");
    markStageCompleted(storage, "stage-2");

    expect([...loadCompletedStages(storage)]).toEqual(["stage-1", "stage-2"]);
  });

  it("reports corrupt or malformed storage instead of silently resetting it", () => {
    const corrupt = {
      getItem: () => "{",
      setItem: () => undefined,
    };
    const malformed = {
      getItem: () => JSON.stringify({ completed: [1] }),
      setItem: () => undefined,
    };

    expect(() => loadCompletedStages(corrupt)).toThrow(/not valid JSON/);
    expect(() => loadCompletedStages(malformed)).toThrow(/invalid shape/);
  });
});
