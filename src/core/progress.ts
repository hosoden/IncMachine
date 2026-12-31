export interface ProgressStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const STORAGE_KEY = "incmachine.progress.v1";

export function loadCompletedStages(storage: ProgressStorage): Set<string> {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) {
    return new Set();
  }

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    throw new SyntaxError(
      `Saved stage progress is not valid JSON: ${
        error instanceof Error ? error.message : "unknown parse error"
      }`,
    );
  }

  if (
    typeof value !== "object" ||
    value === null ||
    !("completed" in value) ||
    !Array.isArray(value.completed) ||
    !value.completed.every((id) => typeof id === "string")
  ) {
    throw new TypeError("Saved stage progress has an invalid shape.");
  }

  return new Set(value.completed);
}

export function markStageCompleted(
  storage: ProgressStorage,
  stageId: string,
): Set<string> {
  if (!stageId) {
    throw new Error("Stage id must not be empty.");
  }
  const completed = loadCompletedStages(storage);
  completed.add(stageId);
  storage.setItem(
    STORAGE_KEY,
    JSON.stringify({ completed: [...completed].sort() }),
  );
  return completed;
}
