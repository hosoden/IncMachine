import type { MachinePart } from "../core/machines.js";

const icons: Record<MachinePart["type"], string> = {
  spring: `
    <svg viewBox="0 0 48 48" role="presentation">
      <path d="M8 37h32M15 35V14m18 21V14" class="icon-frame"/>
      <path d="M16 28h5l4-13 5 13h3" class="icon-spring"/>
      <circle cx="25" cy="12" r="3" class="icon-dot"/>
    </svg>`,
  trampoline: `
    <svg viewBox="0 0 48 48" role="presentation">
      <path d="M10 28h28M14 29l-3 10m23-10 3 10" class="icon-frame"/>
      <path d="M13 25q11 7 22 0" class="icon-trampoline"/>
      <circle cx="24" cy="12" r="5" class="icon-ball"/>
      <path d="M19 18l-2 3m12-3 2 3" class="icon-motion"/>
    </svg>`,
  conveyor: `
    <svg viewBox="0 0 48 48" role="presentation">
      <rect x="7" y="21" width="34" height="13" rx="6.5" class="icon-belt"/>
      <circle cx="14" cy="34" r="3" class="icon-wheel"/>
      <circle cx="34" cy="34" r="3" class="icon-wheel"/>
      <path d="M15 27h6m4 0h6m-15 0 2-2m-2 2 2 2" class="icon-motion"/>
    </svg>`,
  fan: `
    <svg viewBox="0 0 48 48" role="presentation">
      <path d="M24 28v12m-8 0h16" class="icon-frame"/>
      <circle cx="24" cy="20" r="14" class="icon-housing"/>
      <path d="M24 19q-2-11 3-10 5 1-1 10m-3 1q-10 5-11 0-1-5 11-2m2 2q8 7 4 10-4 3-6-9" class="icon-blade"/>
      <circle cx="24" cy="20" r="3" class="icon-hub"/>
    </svg>`,
  magnet: `
    <svg viewBox="0 0 48 48" role="presentation">
      <path d="M14 12v15a10 10 0 0 0 20 0V12" class="icon-magnet"/>
      <path d="M12 9h8v9h-8zm16 0h8v9h-8z" class="icon-pole"/>
      <circle cx="16" cy="13" r="1.2" class="icon-spark"/>
      <circle cx="32" cy="13" r="1.2" class="icon-spark"/>
    </svg>`,
  balloon: `
    <svg viewBox="0 0 48 48" role="presentation">
      <path d="M24 33v9q0 2 3 2" class="icon-string"/>
      <path d="M24 7c-8 0-13 6-13 14 0 7 5 13 13 16 8-3 13-9 13-16C37 13 32 7 24 7z" class="icon-balloon"/>
      <ellipse cx="18" cy="15" rx="3" ry="5" class="icon-shine"/>
      <path d="M22 37l2-4 2 4z" class="icon-knot"/>
    </svg>`,
  rope: `
    <svg viewBox="0 0 48 48" role="presentation">
      <path d="M9 34c8-17 13 14 20-5s9-12 11-17" class="icon-rope"/>
      <path d="M8 32l5 4m25-23 4-4" class="icon-knot"/>
      <circle cx="14" cy="27" r="2" class="icon-dot"/>
    </svg>`,
  chain: `
    <svg viewBox="0 0 48 48" role="presentation">
      <g class="icon-chain">
        <ellipse cx="13" cy="25" rx="6" ry="9" transform="rotate(35 13 25)"/>
        <ellipse cx="23" cy="20" rx="6" ry="9" transform="rotate(35 23 20)"/>
        <ellipse cx="33" cy="15" rx="6" ry="9" transform="rotate(35 33 15)"/>
      </g>
      <path d="M11 23l4 4m8-9 4 4m6-9 4 4" class="icon-chain-shine"/>
    </svg>`,
  candle: `
    <svg viewBox="0 0 48 48" role="presentation">
      <path d="M24 7c-1 6-7 8-5 14 1 4 8 5 11 1 4-5-2-10-6-15z" class="icon-flame"/>
      <path d="M24 13c-1 4-4 6-3 9 1 2 4 2 5 0 2-3-1-6-2-9z" class="icon-flame-core"/>
      <rect x="16" y="23" width="16" height="19" rx="4" class="icon-wax"/>
      <path d="M19 28h10m-9 5h8" class="icon-wax-shine"/>
      <path d="M24 23v-3" class="icon-wick"/>
    </svg>`,
  gear: `
    <svg viewBox="0 0 48 48" role="presentation">
      <path d="M21 5h6l1 5 4 2 4-2 4 5-3 4v5l3 4-4 5-5-2-3 2-1 5h-6l-1-5-4-2-4 2-4-5 3-4v-5l-3-4 4-5 5 2 3-2z" class="icon-gear"/>
      <circle cx="24" cy="22" r="8" class="icon-gear-center"/>
      <circle cx="24" cy="22" r="3" class="icon-gear-hole"/>
    </svg>`,
};

export function createPartIcon(type: MachinePart["type"]): HTMLSpanElement {
  const icon = document.createElement("span");
  icon.className = `part-icon part-icon-${type}`;
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = icons[type];
  return icon;
}
