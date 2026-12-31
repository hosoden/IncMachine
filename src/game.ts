import { resizeCanvasForDisplay } from "./core/coordinates.js";
import {
  PUZZLE_LEVELS,
  STAGE_DIFFICULTIES,
  type PuzzleLevel,
  PuzzleSimulation,
} from "./core/puzzle.js";
import {
  BALL_PROFILES,
  type BallKind,
  type MaterialId,
  MATERIALS,
} from "./core/materials.js";
import { loadCompletedStages, markStageCompleted } from "./core/progress.js";
import type { MachinePart } from "./core/machines.js";
import { FixedStepRunner } from "./core/physics.js";
import {
  drawBall,
  drawBoardBackdrop,
  drawMachinePart,
  drawStageEntity,
} from "./ui/art.js";
import { AudioFeedback } from "./ui/audio.js";
import { createPartIcon } from "./ui/part-icons.js";
import "./style.css";

const PART_LABELS: Record<MachinePart["type"], string> = {
  spring: "バネ",
  trampoline: "トランポリン",
  conveyor: "ベルト",
  fan: "扇風機",
  magnet: "磁石",
  balloon: "風船",
  rope: "ロープ",
  chain: "鎖",
  candle: "ろうそく",
  gear: "歯車",
};

const MATERIAL_LABELS: Record<MaterialId, string> = {
  iron: "鉄",
  wood: "木材",
  ice: "氷",
  rubber: "ゴム",
  wax: "蝋",
  composite: "複合素材",
};

const PART_HINTS: Record<MachinePart["type"], string> = {
  spring: "触れると勢いよく発射",
  trampoline: "ボールを高く跳ね返す",
  conveyor: "ベルトの向きへ運ぶ",
  fan: "軽いボールを風で押す",
  magnet: "鉄のボールを引き寄せる",
  balloon: "ボールに浮力をあたえる",
  rope: "やわらかく引き止める",
  chain: "重みのあるテザーでつなぐ",
  candle: "近くの素材を熱する",
  gear: "となりの歯車と逆回転",
};

const MATERIAL_HINTS: Record<MaterialId, string> = {
  iron: "磁石に強く引かれ、風では動きにくい",
  wood: "軽く風に流されるが、ろうそくの火で燃える",
  ice: "風に流されやすく、熱で溶ける",
  rubber: "よく弾み、風にも反応する",
  wax: "軽く、熱ですぐ溶ける",
  composite: "重くて風に流されにくい",
};

const MATERIAL_COLORS: Record<MaterialId, string> = {
  iron: "#929ca7",
  wood: "#b58250",
  ice: "#72d3e6",
  rubber: "#a6bf4f",
  wax: "#e5c76d",
  composite: "#bd7ecf",
};

const PART_TYPES = Object.keys(PART_LABELS) as MachinePart["type"][];
const BALL_TYPES = Object.keys(BALL_PROFILES) as BallKind[];
const MATERIAL_TYPES = Object.keys(MATERIALS) as MaterialId[];
const completedStages = loadCompletedStages(window.localStorage);

function requiredElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(
      `Required game interface element "${selector}" is missing.`,
    );
  }
  return element;
}

const canvas = requiredElement<HTMLCanvasElement>("#game-canvas");
const stageSelect = requiredElement<HTMLSelectElement>("#stage-select");
const ballSelect = requiredElement<HTMLSelectElement>("#ball-select");
const materialSelect = requiredElement<HTMLSelectElement>("#material-select");
const ballInfo = requiredElement<HTMLElement>("#ball-info");
const palette = requiredElement<HTMLElement>("#part-palette");
const status = requiredElement<HTMLElement>("#simulation-status");
const runButton = requiredElement<HTMLButtonElement>("#run-button");
const resetButton = requiredElement<HTMLButtonElement>("#reset-button");
const undoButton = requiredElement<HTMLButtonElement>("#undo-button");
const solutionButton = requiredElement<HTMLButtonElement>("#solution-button");
const nextButton = requiredElement<HTMLButtonElement>("#next-button");
const speedButton = requiredElement<HTMLButtonElement>("#speed-button");
const soundButton = requiredElement<HTMLButtonElement>("#sound-button");

for (const difficulty of STAGE_DIFFICULTIES) {
  const group = document.createElement("optgroup");
  group.label = difficulty;
  const levels = PUZZLE_LEVELS.filter((level) =>
    level.difficulty === difficulty
  );
  levels.forEach((level, index) => {
    const option = document.createElement("option");
    option.value = level.id;
    option.textContent = `${String(index + 1).padStart(2, "0")} - ${level.title}`;
    group.append(option);
  });
  stageSelect.append(group);
}
for (const kind of BALL_TYPES) {
  const option = document.createElement("option");
  option.value = kind;
  option.textContent = BALL_PROFILES[kind].label;
  ballSelect.append(option);
}
for (const material of MATERIAL_TYPES) {
  const option = document.createElement("option");
  option.value = material;
  option.textContent = MATERIAL_LABELS[material];
  materialSelect.append(option);
}

const context = resizeCanvasForDisplay(canvas, 960, 540);
let level = PUZZLE_LEVELS[0];
let ballKind: BallKind = "bowling";
let material: MaterialId = "composite";
let selectedPart: MachinePart["type"] | undefined;
let materialWasSelected = false;
let placements: MachinePart[] = [];
let simulation = new PuzzleSimulation(level, placements, ballKind, material);
let isRunning = false;
let nextPartId = 1;
let visualTime = 0;
let simulationSpeed: 1 | 2 = 1;
const audio = new AudioFeedback();
const runner = new FixedStepRunner(1 / 120, (deltaSeconds) => {
  simulation.step(deltaSeconds);
  if (simulation.isCleared) {
    isRunning = false;
    audio.play("clear");
    for (const stageId of markStageCompleted(window.localStorage, level.id)) {
      completedStages.add(stageId);
    }
    status.textContent = `${level.title} クリア！`;
    updateControls();
  } else if (simulation.ball.state === "burned") {
    isRunning = false;
    audio.play("fail");
    status.textContent = "ボールが燃えてしまった。素材と配置を見直そう。";
    updateControls();
  }
});
speedButton.addEventListener("click", () => {
  simulationSpeed = simulationSpeed === 1 ? 2 : 1;
  speedButton.textContent = `速度: ${simulationSpeed}x`;
  status.textContent = `シミュレーション速度を${simulationSpeed}倍にしました。`;
});
soundButton.addEventListener("click", async () => {
  try {
    await audio.toggle();
    updateControls();
    status.textContent = audio.enabled
      ? "効果音を有効にしました。"
      : "効果音を無効にしました。";
    if (audio.enabled) {
      audio.play("start");
    }
  } catch (error) {
    status.textContent = error instanceof Error
      ? error.message
      : "効果音を有効にできませんでした。";
  }
});

function currentLevel(): PuzzleLevel {
  const selected = PUZZLE_LEVELS.find((candidate) =>
    candidate.id === stageSelect.value
  );
  if (!selected) {
    throw new Error(`Unknown stage "${stageSelect.value}".`);
  }
  return selected;
}

function nearestGear(x: number, y: number):
  | Extract<
    MachinePart,
    { type: "gear" }
  >
  | undefined {
  return placements
    .filter((part): part is Extract<MachinePart, { type: "gear" }> =>
      part.type === "gear"
    )
    .sort((left, right) =>
      Math.hypot(left.center.x - x, left.center.y - y) -
      Math.hypot(right.center.x - x, right.center.y - y)
    )[0];
}

function makePart(
  type: MachinePart["type"],
  x: number,
  y: number,
): MachinePart {
  const id = `placed-${type}-${nextPartId}`;
  nextPartId += 1;
  switch (type) {
    case "spring":
      return {
        id,
        type,
        start: { x: x - 60, y },
        end: { x: x + 60, y },
        launchVelocity: { x: 180, y: -450 },
      };
    case "trampoline":
      return {
        id,
        type,
        start: { x: x - 70, y },
        end: { x: x + 70, y },
        launchVelocity: { x: 200, y: -520 },
      };
    case "conveyor": {
      const gear = nearestGear(x, y);
      return {
        id,
        type,
        start: { x: x - 90, y },
        end: { x: x + 90, y },
        speed: 120,
        traction: 14,
        ...(gear ? { gearId: gear.id } : {}),
      };
    }
    case "fan":
      return {
        id,
        type,
        center: { x, y },
        direction: { x: 1, y: 0 },
        radius: 220,
        strength: 20,
      };
    case "magnet":
      return {
        id,
        type,
        center: { x, y },
        radius: 200,
        strength: 500000,
      };
    case "balloon":
      return {
        id,
        type,
        bodyId: "ball",
        center: { x, y },
        lift: 1250,
      };
    case "rope":
    case "chain":
      return {
        id,
        type,
        bodyId: "ball",
        anchor: { x, y },
        length: 150,
      };
    case "candle":
      return {
        id,
        type,
        center: { x, y },
        radius: 100,
        heat: 1,
      };
    case "gear": {
      const gear = nearestGear(x, y);
      return {
        id,
        type,
        center: { x, y },
        radius: 25,
        teeth: 12,
        angularVelocity: 2,
        ...(gear ? { meshesWith: gear.id } : {}),
      };
    }
  }
}

function rebuildSimulation(message: string): void {
  simulation = new PuzzleSimulation(level, placements, ballKind, material);
  runner.reset();
  isRunning = false;
  status.textContent = message;
  updateControls();
  render();
}

function updateControls(): void {
  const used = new Map<string, number>();
  for (const part of placements) {
    used.set(part.type, (used.get(part.type) ?? 0) + 1);
  }

  palette.replaceChildren();
  for (const type of PART_TYPES) {
    const limit = level.inventory[type] ?? 0;
    if (limit === 0) {
      continue;
    }
    const button = document.createElement("button");
    const count = used.get(type) ?? 0;
    button.type = "button";
    button.className = "part-button";
    button.dataset.part = type;
    button.title = PART_HINTS[type];
    button.append(createPartIcon(type));
    const label = document.createElement("span");
    label.className = "part-label";
    const name = document.createElement("span");
    name.className = "part-name";
    name.textContent = PART_LABELS[type];
    const stock = document.createElement("small");
    stock.className = "part-stock";
    stock.textContent = `${count}/${limit}`;
    label.append(name, stock);
    button.append(label);
    button.setAttribute(
      "aria-pressed",
      String(selectedPart === type),
    );
    button.disabled = isRunning || count >= limit;
    button.addEventListener("click", () => {
      selectedPart = selectedPart === type ? undefined : type;
      updateControls();
      status.textContent = selectedPart
        ? `${PART_LABELS[selectedPart]}を選択中。盤面をクリックして配置。`
        : "パーツを選び、盤面をクリックして配置してください。";
    });
    palette.append(button);
  }

  stageSelect.disabled = isRunning;
  ballSelect.disabled = isRunning;
  materialSelect.disabled = isRunning;
  resetButton.disabled = isRunning;
  undoButton.disabled = isRunning || placements.length === 0;
  solutionButton.disabled = isRunning;
  nextButton.disabled = isRunning || !simulation.isCleared ||
    PUZZLE_LEVELS.indexOf(level) === PUZZLE_LEVELS.length - 1;
  runButton.textContent = isRunning ? "一時停止" : "スタート";
  runButton.disabled = simulation.isCleared ||
    simulation.ball.enabled === false;
  speedButton.textContent = `速度: ${simulationSpeed}x`;
  soundButton.textContent = audio.enabled ? "効果音: ON" : "効果音: OFF";
  soundButton.setAttribute("aria-pressed", String(audio.enabled));
}

function updateBallInfo(): void {
  ballInfo.textContent = `${BALL_PROFILES[ballKind].label}・${
    MATERIAL_LABELS[material]
  }：${MATERIAL_HINTS[material]}`;
}

function loadLevel(nextLevel: PuzzleLevel): void {
  level = nextLevel;
  placements = [];
  selectedPart = undefined;
  materialWasSelected = false;
  const ball = level.board.entities.find((entity) => entity.type === "ball");
  if (!ball || ball.type !== "ball") {
    throw new Error(`Stage "${level.id}" must contain a ball.`);
  }
  ballKind = ball.ballKind ?? "tennis";
  material = ball.material ?? BALL_PROFILES[ballKind].material;
  ballSelect.value = ballKind;
  materialSelect.value = material;
  updateBallInfo();
  rebuildSimulation(
    completedStages.has(level.id)
      ? "このステージはクリア済み。再挑戦もできます。"
      : "パーツを選び、盤面をクリックして配置してください。",
  );
}

function placeSelectedPart(event: PointerEvent): void {
  if (!selectedPart || isRunning) {
    return;
  }
  const bounds = canvas.getBoundingClientRect();
  const x = Math.round(
    ((event.clientX - bounds.left) / bounds.width * level.board.world.width) /
      20,
  ) * 20;
  const y = Math.round(
    ((event.clientY - bounds.top) / bounds.height * level.board.world.height) /
      20,
  ) * 20;
  const part = makePart(selectedPart, x, y);

  try {
    const updated = [...placements, part];
    new PuzzleSimulation(level, updated, ballKind, material);
    placements = updated;
    selectedPart = undefined;
    audio.play("place");
    rebuildSimulation(`${PART_LABELS[part.type]}を配置しました。`);
  } catch (error) {
    status.textContent = error instanceof Error
      ? error.message
      : "パーツを配置できませんでした。";
  }
}

function drawPart(part: MachinePart): void {
  drawMachinePart(context, part, simulation.world.bodies, visualTime);
}

function render(): void {
  drawBoardBackdrop(
    context,
    level.board.world.width,
    level.board.world.height,
  );
  for (const entity of level.board.entities) {
    drawStageEntity(context, entity);
  }

  for (const part of placements) {
    drawPart(part);
  }

  const body = simulation.world.bodies[0];
  if (body.enabled !== false) {
    const color = body.material === BALL_PROFILES[ballKind].material
      ? BALL_PROFILES[ballKind].color
      : MATERIAL_COLORS[body.material ?? material];
    drawBall(context, body, ballKind, color);
  }
}

stageSelect.addEventListener("change", () => loadLevel(currentLevel()));
ballSelect.addEventListener("change", () => {
  ballKind = ballSelect.value as BallKind;
  if (!materialWasSelected) {
    material = BALL_PROFILES[ballKind].material;
    materialSelect.value = material;
  }
  updateBallInfo();
  rebuildSimulation(`${BALL_PROFILES[ballKind].label}を選択しました。`);
});
materialSelect.addEventListener("change", () => {
  material = materialSelect.value as MaterialId;
  materialWasSelected = true;
  updateBallInfo();
  rebuildSimulation(`${MATERIAL_LABELS[material]}素材を選択しました。`);
});
canvas.addEventListener("pointerdown", placeSelectedPart);
runButton.addEventListener("click", () => {
  isRunning = !isRunning;
  audio.play(isRunning ? "start" : "pause");
  status.textContent = isRunning ? "装置稼働中…" : "一時停止中。";
  updateControls();
});
resetButton.addEventListener("click", () => {
  rebuildSimulation("配置したパーツを残してリセットしました。");
});
undoButton.addEventListener("click", () => {
  placements.pop();
  rebuildSimulation("最後に配置したパーツを取り消しました。");
});
solutionButton.addEventListener("click", () => {
  placements = structuredClone(level.solution);
  selectedPart = undefined;
  rebuildSimulation("模範解答を配置しました。スタートを押して検証できます。");
});
nextButton.addEventListener("click", () => {
  const nextIndex = PUZZLE_LEVELS.indexOf(level) + 1;
  const nextLevel = PUZZLE_LEVELS[nextIndex];
  if (nextLevel) {
    stageSelect.value = nextLevel.id;
    loadLevel(nextLevel);
  }
});

ballSelect.value = ballKind;
materialSelect.value = material;
stageSelect.value = level.id;
updateBallInfo();
updateControls();
render();

let previousTime: number | undefined;
function frame(timeMilliseconds: number): void {
  visualTime = timeMilliseconds / 1000;
  if (previousTime !== undefined && isRunning) {
    runner.advance(
      Math.min((timeMilliseconds - previousTime) / 1000, 0.1) *
        simulationSpeed,
    );
  }
  previousTime = timeMilliseconds;
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
