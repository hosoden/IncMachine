import type { MachinePart } from "./machines.js";
import { BALL_PROFILES, type BallKind, type MaterialId } from "./materials.js";
import { parseStageDefinition, type StageDefinition } from "./stage.js";

export type StageDifficulty = "初級" | "中級" | "上級";
export type PartInventory = Partial<Record<MachinePart["type"], number>>;

export interface PuzzleLevel {
  id: string;
  title: string;
  difficulty: StageDifficulty;
  board: StageDefinition;
  inventory: PartInventory;
  solution: MachinePart[];
}

const INVENTORY: PartInventory = {
  spring: 1,
  trampoline: 1,
  conveyor: 1,
  fan: 1,
  magnet: 1,
  balloon: 1,
  rope: 1,
  chain: 1,
  candle: 1,
  gear: 2,
};

interface BallSetup {
  x: number;
  y: number;
  ballKind: BallKind;
  material?: MaterialId;
}

interface Point {
  x: number;
  y: number;
}

function makeBoard(
  id: string,
  title: string,
  ball: BallSetup,
  goal: Point,
  extraEntities: StageDefinition["entities"] = [],
): StageDefinition {
  const profile = BALL_PROFILES[ball.ballKind];
  return parseStageDefinition({
    version: 1,
    id,
    title,
    world: { width: 960, height: 540 },
    entities: [
      {
        id: "ball",
        type: "ball",
        x: ball.x,
        y: ball.y,
        radius: profile.radius,
        ballKind: ball.ballKind,
        ...(ball.material ? { material: ball.material } : {}),
      },
      { id: "floor", type: "platform", x: 0, y: 500, width: 960, height: 40 },
      {
        id: "goal",
        type: "goal",
        x: goal.x,
        y: goal.y,
        radius: 34,
        signalNodeId: "goal-input",
      },
      ...extraEntities,
    ],
  });
}

function makeLevel(
  difficulty: StageDifficulty,
  id: string,
  title: string,
  ball: BallSetup,
  goal: Point,
  solution: MachinePart[],
  extraEntities: StageDefinition["entities"] = [],
): PuzzleLevel {
  return {
    id,
    title,
    difficulty,
    board: makeBoard(id, title, ball, goal, extraEntities),
    inventory: INVENTORY,
    solution,
  };
}

function conveyor(
  id: string,
  startX: number,
  endX: number,
  y: number,
  speed: number,
  traction = 12,
  gearId?: string,
): MachinePart {
  return {
    id,
    type: "conveyor",
    start: { x: startX, y },
    end: { x: endX, y },
    speed,
    traction,
    ...(gearId ? { gearId } : {}),
  };
}

function fan(
  id: string,
  center: Point,
  radius: number,
  strength: number,
  direction: Point = { x: 1, y: 0 },
): MachinePart {
  return { id, type: "fan", center, direction, radius, strength };
}

function magnet(
  id: string,
  center: Point,
  radius: number,
  strength: number,
): MachinePart {
  return { id, type: "magnet", center, radius, strength };
}

function balloon(
  id: string,
  center: Point,
  lift: number,
): MachinePart {
  return { id, type: "balloon", bodyId: "ball", center, lift };
}

function launcher(
  id: string,
  type: "spring" | "trampoline",
  startX: number,
  endX: number,
  y: number,
  launchVelocity: Point,
): MachinePart {
  return {
    id,
    type,
    start: { x: startX, y },
    end: { x: endX, y },
    launchVelocity,
  };
}

function gear(
  id: string,
  center: Point,
  radius: number,
  angularVelocity: number,
  meshesWith?: string,
): MachinePart {
  return {
    id,
    type: "gear",
    center,
    radius,
    teeth: 12,
    angularVelocity,
    ...(meshesWith ? { meshesWith } : {}),
  };
}

function tether(
  id: string,
  type: "rope" | "chain",
  anchor: Point,
  length: number,
): MachinePart {
  return { id, type, bodyId: "ball", anchor, length };
}

function switchEntity(
  id: string,
  x: number,
  y: number,
  signalNodeId = `${id}-signal`,
): StageDefinition["entities"][number] {
  return {
    id,
    type: "switch",
    x,
    y,
    radius: 22,
    signalNodeId,
  };
}

const beginner: PuzzleLevel[] = [
  makeLevel(
    "初級",
    "belt-run",
    "ベルトで運ぼう",
    { x: 100, y: 478, ballKind: "bowling" },
    { x: 720, y: 478 },
    [conveyor("solution-belt", 80, 800, 478, 160)],
  ),
  makeLevel(
    "初級",
    "spring-flight",
    "バネで大ジャンプ",
    { x: 100, y: 400, ballKind: "basketball" },
    { x: 560, y: 456 },
    [launcher("solution-spring", "spring", 60, 140, 479, { x: 250, y: -880 })],
  ),
  makeLevel(
    "初級",
    "fan-breeze",
    "風を味方に",
    { x: 100, y: 489, ballKind: "tennis" },
    { x: 700, y: 489 },
    [fan("solution-fan", { x: 100, y: 489 }, 850, 20)],
  ),
  makeLevel(
    "初級",
    "magnet-fetch",
    "鉄球を磁力で誘導",
    { x: 100, y: 483, ballKind: "shot-put" },
    { x: 760, y: 483 },
    [magnet("solution-magnet", { x: 580, y: 483 }, 720, 650000)],
    [switchEntity("switch", 320, 483, "switch-output")],
  ),
  makeLevel(
    "初級",
    "balloon-lift",
    "風船で上空へ",
    { x: 420, y: 450, ballKind: "baseball" },
    { x: 420, y: 90 },
    [balloon("solution-balloon", { x: 420, y: 430 }, 1200)],
  ),
  makeLevel(
    "初級",
    "belt-short-delivery",
    "お手軽ベルト便",
    { x: 100, y: 478, ballKind: "bowling" },
    { x: 460, y: 478 },
    [conveyor("solution-short-belt", 60, 620, 478, 120, 10)],
  ),
  makeLevel(
    "初級",
    "basketball-breeze",
    "バスケットボールを風に乗せて",
    { x: 100, y: 479, ballKind: "basketball" },
    { x: 430, y: 479 },
    [fan("solution-basketball-fan", { x: 100, y: 479 }, 600, 28)],
  ),
  makeLevel(
    "初級",
    "tennis-balloon",
    "テニスボールをふわり",
    { x: 360, y: 489, ballKind: "tennis" },
    { x: 360, y: 230 },
    [balloon("solution-tennis-balloon", { x: 360, y: 470 }, 1200)],
  ),
  makeLevel(
    "初級",
    "trampoline-run",
    "トランポリンジャンプ",
    { x: 100, y: 400, ballKind: "basketball" },
    { x: 560, y: 458 },
    [
      launcher(
        "solution-trampoline",
        "trampoline",
        60,
        140,
        479,
        { x: 250, y: -880 },
      ),
    ],
  ),
  makeLevel(
    "初級",
    "magnet-switch-run",
    "スイッチを通ってゴールへ",
    { x: 100, y: 483, ballKind: "shot-put" },
    { x: 780, y: 483 },
    [magnet("solution-switch-magnet", { x: 600, y: 483 }, 760, 650000)],
    [switchEntity("switch", 360, 483)],
  ),
];

const intermediate: PuzzleLevel[] = [
  makeLevel(
    "中級",
    "gear-belt",
    "歯車ベルトを動かそう",
    { x: 100, y: 478, ballKind: "bowling" },
    { x: 620, y: 478 },
    [
      gear("solution-drive-gear", { x: 180, y: 448 }, 30, 4),
      conveyor("solution-geared-belt", 60, 740, 478, 0, 12, "solution-drive-gear"),
    ],
  ),
  makeLevel(
    "中級",
    "trampoline-beacon",
    "台を越えてビーコンへ",
    { x: 100, y: 489, ballKind: "tennis" },
    { x: 315, y: 270 },
    [
      launcher(
        "solution-beacon-trampoline",
        "trampoline",
        60,
        140,
        489,
        { x: 220, y: -700 },
      ),
    ],
    [{
      id: "overlook",
      type: "platform",
      x: 200,
      y: 380,
      width: 140,
      height: 12,
    }],
  ),
  makeLevel(
    "中級",
    "conveyor-switch",
    "ベルトでスイッチを押そう",
    { x: 100, y: 479, ballKind: "basketball" },
    { x: 700, y: 479 },
    [conveyor("solution-switch-belt", 60, 820, 479, 140)],
    [switchEntity("switch", 320, 479)],
  ),
  makeLevel(
    "中級",
    "balloon-signals",
    "空中のスイッチを順に通過",
    { x: 300, y: 488, ballKind: "baseball" },
    { x: 300, y: 90 },
    [balloon("solution-signal-balloon", { x: 300, y: 470 }, 1200)],
    [switchEntity("switch", 300, 280)],
  ),
  makeLevel(
    "中級",
    "belt-and-breeze",
    "ベルトと風のリレー",
    { x: 100, y: 489, ballKind: "tennis" },
    { x: 720, y: 489 },
    [
      conveyor("solution-relay-belt", 60, 320, 489, 120, 10),
      fan("solution-relay-fan", { x: 300, y: 489 }, 800, 24),
    ],
  ),
  makeLevel(
    "中級",
    "magnetic-signal",
    "磁力で合図を届けよう",
    { x: 100, y: 483, ballKind: "shot-put" },
    { x: 760, y: 483 },
    [magnet("solution-signal-magnet", { x: 580, y: 483 }, 720, 650000)],
    [switchEntity("switch", 360, 483)],
  ),
  makeLevel(
    "中級",
    "ice-belt-signal",
    "氷のボールでスイッチへ",
    { x: 100, y: 488, ballKind: "baseball", material: "ice" },
    { x: 720, y: 488 },
    [conveyor("solution-ice-belt", 60, 840, 488, 150)],
    [switchEntity("switch", 380, 488)],
  ),
  makeLevel(
    "中級",
    "fan-switch",
    "風でスイッチを押そう",
    { x: 100, y: 479, ballKind: "basketball" },
    { x: 640, y: 479 },
    [fan("solution-switch-fan", { x: 100, y: 479 }, 800, 30)],
    [switchEntity("switch", 300, 479)],
  ),
  makeLevel(
    "中級",
    "spring-beacon",
    "バネで高いゴールへ",
    { x: 100, y: 488, ballKind: "baseball" },
    { x: 410, y: 330 },
    [
      launcher(
        "solution-high-spring",
        "spring",
        60,
        140,
        488,
        { x: 300, y: -650 },
      ),
    ],
  ),
  makeLevel(
    "中級",
    "chain-balloon",
    "鎖につないだ風船",
    { x: 500, y: 488, ballKind: "baseball" },
    { x: 500, y: 180 },
    [
      balloon("solution-chain-balloon", { x: 500, y: 468 }, 1000),
      tether("solution-chain", "chain", { x: 500, y: 100 }, 350),
    ],
  ),
];

const advanced: PuzzleLevel[] = [
  makeLevel(
    "上級",
    "reverse-gear-run",
    "歯車をつないで逆走",
    { x: 800, y: 483, ballKind: "shot-put" },
    { x: 300, y: 483 },
    [
      gear("solution-gear-a", { x: 400, y: 453 }, 30, 3),
      gear("solution-gear-b", { x: 460, y: 453 }, 20, -4.5, "solution-gear-a"),
      conveyor("solution-reverse-belt", 100, 900, 483, 0, 12, "solution-gear-b"),
    ],
    [switchEntity("switch", 600, 483)],
  ),
  makeLevel(
    "上級",
    "fan-belt-finale",
    "ベルトと扇風機の共同作業",
    { x: 100, y: 489, ballKind: "tennis" },
    { x: 780, y: 489 },
    [
      conveyor("solution-finale-belt", 60, 320, 489, 120),
      fan("solution-finale-fan", { x: 300, y: 489 }, 850, 26),
    ],
    [switchEntity("switch", 520, 489)],
  ),
  makeLevel(
    "上級",
    "spring-target",
    "放物線のゴールをねらえ",
    { x: 100, y: 479, ballKind: "basketball" },
    { x: 410, y: 280 },
    [
      launcher(
        "solution-target-spring",
        "spring",
        60,
        140,
        479,
        { x: 300, y: -700 },
      ),
    ],
  ),
  makeLevel(
    "上級",
    "rope-balloon",
    "ロープをたどる風船",
    { x: 500, y: 488, ballKind: "baseball" },
    { x: 500, y: 180 },
    [
      balloon("solution-rope-balloon", { x: 500, y: 468 }, 1000),
      tether("solution-rope", "rope", { x: 500, y: 100 }, 350),
    ],
  ),
  makeLevel(
    "上級",
    "magnet-belt-relay",
    "磁石とベルトの連携",
    { x: 100, y: 483, ballKind: "shot-put" },
    { x: 760, y: 483 },
    [
      conveyor("solution-magnetic-belt", 60, 900, 483, 90),
      magnet("solution-belt-magnet", { x: 900, y: 483 }, 900, 650000),
    ],
    [switchEntity("switch", 360, 483)],
  ),
  makeLevel(
    "上級",
    "reverse-wind",
    "向かい風を味方に",
    { x: 800, y: 489, ballKind: "tennis" },
    { x: 200, y: 489 },
    [fan("solution-reverse-fan", { x: 800, y: 489 }, 850, 24, { x: -1, y: 0 })],
  ),
  makeLevel(
    "上級",
    "high-speed-gear-belt",
    "高速歯車ベルト",
    { x: 100, y: 479, ballKind: "basketball" },
    { x: 820, y: 479 },
    [
      gear("solution-fast-gear", { x: 180, y: 449 }, 35, 5),
      conveyor("solution-fast-belt", 60, 900, 479, 0, 14, "solution-fast-gear"),
    ],
  ),
  makeLevel(
    "上級",
    "switch-jump",
    "ジャンプ中にスイッチを押せ",
    { x: 100, y: 489, ballKind: "tennis" },
    { x: 315, y: 270 },
    [
      launcher(
        "solution-switch-jump",
        "trampoline",
        60,
        140,
        489,
        { x: 220, y: -700 },
      ),
    ],
    [switchEntity("switch", 220, 270)],
  ),
  makeLevel(
    "上級",
    "magnetic-belt-signal",
    "鉄球リレーの合図",
    { x: 100, y: 483, ballKind: "shot-put" },
    { x: 800, y: 483 },
    [
      conveyor("solution-iron-belt", 60, 920, 483, 95),
      magnet("solution-iron-magnet", { x: 920, y: 483 }, 920, 650000),
    ],
    [switchEntity("switch", 420, 483)],
  ),
  makeLevel(
    "上級",
    "grand-finale",
    "からくり装置の総仕上げ",
    { x: 100, y: 479, ballKind: "basketball" },
    { x: 760, y: 479 },
    [
      conveyor("solution-finale-conveyor", 60, 360, 479, 130),
      fan("solution-finale-wind", { x: 340, y: 479 }, 900, 30),
    ],
    [switchEntity("switch", 520, 479)],
  ),
];

export const STAGE_DIFFICULTIES: readonly StageDifficulty[] = [
  "初級",
  "中級",
  "上級",
];

export const PUZZLE_LEVELS: PuzzleLevel[] = [
  ...beginner,
  ...intermediate,
  ...advanced,
];
