export type MaterialId =
  | "iron"
  | "wood"
  | "ice"
  | "rubber"
  | "wax"
  | "composite";

export type BallKind =
  | "bowling"
  | "basketball"
  | "baseball"
  | "tennis"
  | "shot-put";

export interface MaterialProperties {
  magnetic: number;
  windResponse: number;
  meltExposure?: number;
  burnExposure?: number;
}

export interface BallProfile {
  label: string;
  radius: number;
  mass: number;
  restitution: number;
  material: MaterialId;
  color: string;
}

export const MATERIALS: Record<MaterialId, MaterialProperties> = {
  iron: { magnetic: 1, windResponse: 0.025, meltExposure: 50 },
  wood: { magnetic: 0, windResponse: 0.32, burnExposure: 3 },
  ice: { magnetic: 0, windResponse: 0.9, meltExposure: 1.25 },
  rubber: {
    magnetic: 0,
    windResponse: 0.55,
    meltExposure: 18,
    burnExposure: 9,
  },
  wax: { magnetic: 0, windResponse: 0.8, meltExposure: 0.8, burnExposure: 2 },
  composite: { magnetic: 0, windResponse: 0.08, meltExposure: 30 },
};

export const BALL_PROFILES: Record<BallKind, BallProfile> = {
  bowling: {
    label: "ボウリングボール",
    radius: 22,
    mass: 7.2,
    restitution: 0.24,
    material: "composite",
    color: "#bc6ad7",
  },
  basketball: {
    label: "バスケットボール",
    radius: 21,
    mass: 0.62,
    restitution: 0.78,
    material: "rubber",
    color: "#f08c3e",
  },
  baseball: {
    label: "野球ボール",
    radius: 12,
    mass: 0.145,
    restitution: 0.4,
    material: "wood",
    color: "#f4eee0",
  },
  tennis: {
    label: "テニスボール",
    radius: 11,
    mass: 0.057,
    restitution: 0.82,
    material: "rubber",
    color: "#c5e85b",
  },
  "shot-put": {
    label: "砲丸",
    radius: 17,
    mass: 7.26,
    restitution: 0.18,
    material: "iron",
    color: "#929ca7",
  },
};
