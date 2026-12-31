import type { MachinePart } from "../core/machines.js";
import type { BallKind } from "../core/materials.js";
import type { CircleBody } from "../core/physics.js";
import type { StageEntity } from "../core/stage.js";

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function drawShine(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
): void {
  context.beginPath();
  context.ellipse(
    x - radius * 0.3,
    y - radius * 0.42,
    radius * 0.28,
    radius * 0.12,
    -0.6,
    0,
    Math.PI * 2,
  );
  context.fillStyle = "#ffffffa8";
  context.fill();
}

function drawSpring(
  context: CanvasRenderingContext2D,
  part: Extract<MachinePart, { type: "spring" | "trampoline" }>,
): void {
  const dx = part.end.x - part.start.x;
  const dy = part.end.y - part.start.y;
  const length = Math.hypot(dx, dy);
  const tangent = { x: dx / length, y: dy / length };
  const normal = { x: -tangent.y, y: tangent.x };
  const midX = (part.start.x + part.end.x) / 2;
  const midY = (part.start.y + part.end.y) / 2;

  if (part.type === "trampoline") {
    context.lineCap = "round";
    context.lineWidth = 7;
    context.strokeStyle = "#345d60";
    context.beginPath();
    context.moveTo(part.start.x + normal.x * 17, part.start.y + normal.y * 17);
    context.lineTo(part.end.x + normal.x * 17, part.end.y + normal.y * 17);
    context.stroke();
    for (const end of [part.start, part.end]) {
      context.beginPath();
      context.moveTo(end.x + normal.x * 9, end.y + normal.y * 9);
      context.lineTo(end.x + normal.x * 26, end.y + normal.y * 26);
      context.strokeStyle = "#92a9ad";
      context.lineWidth = 5;
      context.stroke();
    }
    context.beginPath();
    context.moveTo(part.start.x, part.start.y);
    context.quadraticCurveTo(
      midX,
      midY + normal.y * 8,
      part.end.x,
      part.end.y,
    );
    context.strokeStyle = "#88e0c5";
    context.lineWidth = 11;
    context.stroke();
    context.beginPath();
    context.moveTo(part.start.x, part.start.y - normal.y * 3);
    context.quadraticCurveTo(
      midX,
      midY + normal.y * 4,
      part.end.x,
      part.end.y - normal.y * 3,
    );
    context.strokeStyle = "#d4fff0";
    context.lineWidth = 2;
    context.stroke();
    return;
  }

  context.lineCap = "round";
  context.lineWidth = 11;
  context.strokeStyle = "#354653";
  context.beginPath();
  context.moveTo(part.start.x, part.start.y + normal.y * 15);
  context.lineTo(part.end.x, part.end.y + normal.y * 15);
  context.stroke();

  context.beginPath();
  const coils = Math.max(8, Math.floor(length / 11));
  for (let index = 0; index <= coils * 2; index += 1) {
    const along = index / (coils * 2);
    const offset = index === 0 || index === coils * 2
      ? 0
      : (index % 2 === 0 ? 1 : -1) * 7;
    const x = part.start.x + dx * along + normal.x * offset;
    const y = part.start.y + dy * along + normal.y * offset;
    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  }
  const springGradient = context.createLinearGradient(
    part.start.x,
    part.start.y,
    part.end.x,
    part.end.y,
  );
  springGradient.addColorStop(0, "#ffe18b");
  springGradient.addColorStop(0.5, "#ff9867");
  springGradient.addColorStop(1, "#ed6f79");
  context.strokeStyle = springGradient;
  context.lineWidth = 5;
  context.stroke();

  for (const end of [part.start, part.end]) {
    context.beginPath();
    context.arc(end.x, end.y, 6, 0, Math.PI * 2);
    context.fillStyle = "#fff0bc";
    context.fill();
    context.strokeStyle = "#b95e58";
    context.lineWidth = 2;
    context.stroke();
  }
}

function drawConveyor(
  context: CanvasRenderingContext2D,
  part: Extract<MachinePart, { type: "conveyor" }>,
  time: number,
): void {
  const dx = part.end.x - part.start.x;
  const dy = part.end.y - part.start.y;
  const length = Math.hypot(dx, dy);
  const tangent = { x: dx / length, y: dy / length };
  const normal = { x: -tangent.y, y: tangent.x };
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(
    part.start.x + normal.x * 7,
    part.start.y + normal.y * 7,
  );
  context.lineTo(part.end.x + normal.x * 7, part.end.y + normal.y * 7);
  context.strokeStyle = "#283744";
  context.lineWidth = 23;
  context.stroke();

  context.beginPath();
  context.moveTo(part.start.x, part.start.y);
  context.lineTo(part.end.x, part.end.y);
  const beltGradient = context.createLinearGradient(
    part.start.x,
    part.start.y - 7,
    part.end.x,
    part.end.y + 7,
  );
  beltGradient.addColorStop(0, "#ffe093");
  beltGradient.addColorStop(0.45, "#d99b47");
  beltGradient.addColorStop(1, "#f5c565");
  context.strokeStyle = beltGradient;
  context.lineWidth = 15;
  context.stroke();

  const offset = ((time * Math.sign(part.speed || 1) * 34) % 42 + 42) % 42;
  context.fillStyle = "#704c2d";
  for (let distance = 14 + offset; distance < length - 8; distance += 42) {
    const x = part.start.x + tangent.x * distance;
    const y = part.start.y + tangent.y * distance;
    context.beginPath();
    context.ellipse(x, y, 3, 5, Math.atan2(dy, dx), 0, Math.PI * 2);
    context.fill();
  }

  for (const end of [part.start, part.end]) {
    context.beginPath();
    context.arc(end.x, end.y, 9, 0, Math.PI * 2);
    context.fillStyle = "#9cabb2";
    context.fill();
    context.beginPath();
    context.arc(end.x, end.y, 4, 0, Math.PI * 2);
    context.fillStyle = "#42515b";
    context.fill();
  }
}

function drawFan(
  context: CanvasRenderingContext2D,
  part: Extract<MachinePart, { type: "fan" }>,
  time: number,
): void {
  const { x, y } = part.center;
  const radius = 30;
  context.save();
  context.translate(x, y);
  context.rotate(time * 4);
  for (let blade = 0; blade < 3; blade += 1) {
    context.rotate((Math.PI * 2) / 3);
    context.beginPath();
    context.moveTo(0, -5);
    context.bezierCurveTo(8, -16, 11, -32, 2, -37);
    context.bezierCurveTo(-8, -40, -8, -20, -5, -4);
    context.closePath();
    const bladeGradient = context.createLinearGradient(0, -5, 0, -37);
    bladeGradient.addColorStop(0, "#a9f3f5");
    bladeGradient.addColorStop(1, "#48a9c5");
    context.fillStyle = bladeGradient;
    context.fill();
    context.strokeStyle = "#d8ffff";
    context.lineWidth = 1.5;
    context.stroke();
  }
  context.restore();

  context.beginPath();
  context.arc(x, y, radius + 3, 0, Math.PI * 2);
  context.strokeStyle = "#d2e8e8";
  context.lineWidth = 6;
  context.stroke();
  context.beginPath();
  context.arc(x, y, radius - 1, 0, Math.PI * 2);
  context.strokeStyle = "#567c88";
  context.lineWidth = 2;
  context.stroke();

  const housing = context.createRadialGradient(x - 4, y - 5, 1, x, y, 11);
  housing.addColorStop(0, "#fff5ca");
  housing.addColorStop(1, "#e29c5c");
  context.beginPath();
  context.arc(x, y, 10, 0, Math.PI * 2);
  context.fillStyle = housing;
  context.fill();
  context.beginPath();
  context.arc(x - 3, y - 1, 1.4, 0, Math.PI * 2);
  context.arc(x + 3, y - 1, 1.4, 0, Math.PI * 2);
  context.fillStyle = "#415361";
  context.fill();
  context.beginPath();
  context.arc(x, y + 1, 3, 0.2, Math.PI - 0.2);
  context.strokeStyle = "#415361";
  context.lineWidth = 1.4;
  context.stroke();

  context.beginPath();
  context.moveTo(x - 20, y + 36);
  context.lineTo(x + 20, y + 36);
  context.lineTo(x + 10, y + 27);
  context.lineTo(x - 10, y + 27);
  context.closePath();
  context.fillStyle = "#65808c";
  context.fill();
  context.beginPath();
  context.moveTo(x, y + 28);
  context.lineTo(x, y + 50);
  context.strokeStyle = "#a9bdc2";
  context.lineWidth = 7;
  context.stroke();
  roundedRect(context, x - 24, y + 47, 48, 9, 4);
  context.fillStyle = "#58727e";
  context.fill();

  const wind = {
    x: part.direction.x / Math.hypot(part.direction.x, part.direction.y),
    y: part.direction.y / Math.hypot(part.direction.x, part.direction.y),
  };
  context.strokeStyle = "#95e6eea0";
  context.lineWidth = 2.5;
  context.lineCap = "round";
  for (let index = 0; index < 3; index += 1) {
    const startX = x + wind.x * (43 + index * 6) - wind.y * (index - 1) * 10;
    const startY = y + wind.y * (43 + index * 6) + wind.x * (index - 1) * 10;
    context.beginPath();
    context.moveTo(startX, startY);
    context.quadraticCurveTo(
      startX + wind.x * 18 - wind.y * 6,
      startY + wind.y * 18 + wind.x * 6,
      startX + wind.x * 34,
      startY + wind.y * 34,
    );
    context.stroke();
  }
}

function drawMagnet(
  context: CanvasRenderingContext2D,
  part: Extract<MachinePart, { type: "magnet" }>,
): void {
  const { x, y } = part.center;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(x - 19, y - 12);
  context.lineTo(x - 19, y + 12);
  context.quadraticCurveTo(x - 19, y + 32, x, y + 32);
  context.quadraticCurveTo(x + 19, y + 32, x + 19, y + 12);
  context.lineTo(x + 19, y - 12);
  context.strokeStyle = "#293943";
  context.lineWidth = 22;
  context.stroke();

  context.beginPath();
  context.moveTo(x - 19, y - 12);
  context.lineTo(x - 19, y + 12);
  context.quadraticCurveTo(x - 19, y + 32, x, y + 32);
  context.quadraticCurveTo(x + 19, y + 32, x + 19, y + 12);
  context.strokeStyle = "#ed6572";
  context.lineWidth = 15;
  context.stroke();

  context.beginPath();
  context.moveTo(x + 19, y - 12);
  context.lineTo(x + 19, y + 12);
  context.quadraticCurveTo(x + 19, y + 32, x, y + 32);
  context.quadraticCurveTo(x - 19, y + 32, x - 19, y + 12);
  context.strokeStyle = "#648fe0";
  context.lineWidth = 8;
  context.stroke();

  roundedRect(context, x - 28, y - 29, 18, 19, 5);
  context.fillStyle = "#ef7882";
  context.fill();
  roundedRect(context, x + 10, y - 29, 18, 19, 5);
  context.fillStyle = "#7ba5ef";
  context.fill();
  context.fillStyle = "#fff";
  context.font = "bold 12px system-ui";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("N", x - 19, y - 20);
  context.fillText("S", x + 19, y - 20);
  context.textAlign = "start";
  context.textBaseline = "alphabetic";
}

function drawBalloon(
  context: CanvasRenderingContext2D,
  part: Extract<MachinePart, { type: "balloon" }>,
  bodies: readonly CircleBody[],
  time: number,
): void {
  const body = bodies.find((item) => item.id === part.bodyId);
  const bob = Math.sin(time * 2.2 + part.center.x * 0.02) * 2;
  const x = part.center.x;
  const y = part.center.y + bob;
  if (body) {
    context.beginPath();
    context.moveTo(x, y + 24);
    context.bezierCurveTo(
      x + 9,
      y + 42,
      body.position.x - 12,
      body.position.y - body.radius - 24,
      body.position.x,
      body.position.y - body.radius,
    );
    context.strokeStyle = "#e7a2dc";
    context.lineWidth = 2;
    context.stroke();
  }

  const balloon = context.createRadialGradient(x - 8, y - 12, 2, x, y, 29);
  balloon.addColorStop(0, "#ffe1fb");
  balloon.addColorStop(0.38, "#f3a5db");
  balloon.addColorStop(1, "#c65fbb");
  context.beginPath();
  context.ellipse(x, y, 22, 29, -0.08, 0, Math.PI * 2);
  context.fillStyle = balloon;
  context.fill();
  context.strokeStyle = "#ffe6f5";
  context.lineWidth = 2;
  context.stroke();
  drawShine(context, x, y, 28);
  context.beginPath();
  context.moveTo(x - 4, y + 27);
  context.lineTo(x, y + 34);
  context.lineTo(x + 4, y + 27);
  context.fillStyle = "#cf70c5";
  context.fill();
  context.beginPath();
  context.arc(x - 5, y + 1, 1.7, 0, Math.PI * 2);
  context.arc(x + 5, y + 1, 1.7, 0, Math.PI * 2);
  context.fillStyle = "#57445e";
  context.fill();
  context.beginPath();
  context.arc(x, y + 2, 5, 0.25, Math.PI - 0.25);
  context.strokeStyle = "#7b4e79";
  context.lineWidth = 1.5;
  context.stroke();
}

function drawRope(
  context: CanvasRenderingContext2D,
  part: Extract<MachinePart, { type: "rope" | "chain" }>,
  bodies: readonly CircleBody[],
): void {
  const body = bodies.find((item) => item.id === part.bodyId);
  if (!body) {
    return;
  }
  const dx = body.position.x - part.anchor.x;
  const dy = body.position.y - part.anchor.y;
  const length = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const links = Math.max(2, Math.floor(length / 13));
  context.save();
  context.translate(part.anchor.x, part.anchor.y);
  context.rotate(angle);

  if (part.type === "chain") {
    for (let index = 0; index <= links; index += 1) {
      const progress = index / links;
      const along = length * progress;
      context.beginPath();
      context.ellipse(
        along,
        Math.sin(index * 0.8) * 1.5,
        7,
        3.5,
        index % 2 === 0 ? 0.25 : -0.25,
        0,
        Math.PI * 2,
      );
      context.fillStyle = "#788c96";
      context.fill();
      context.strokeStyle = "#d5e0e3";
      context.lineWidth = 1.5;
      context.stroke();
    }
  } else {
    context.beginPath();
    context.moveTo(0, 0);
    const segments = Math.max(8, Math.floor(length / 5));
    for (let index = 1; index <= segments; index += 1) {
      const progress = index / segments;
      const wave = Math.sin(progress * Math.PI * 2 * links) * 2;
      context.lineTo(length * progress, wave);
    }
    context.strokeStyle = "#514435";
    context.lineWidth = 5;
    context.lineCap = "round";
    context.stroke();
    context.strokeStyle = "#e7c98e";
    context.lineWidth = 2.5;
    context.stroke();
    for (const x of [0, length]) {
      context.beginPath();
      context.arc(x, 0, 4, 0, Math.PI * 2);
      context.fillStyle = "#fff0c7";
      context.fill();
    }
  }
  context.restore();
}

function drawCandle(
  context: CanvasRenderingContext2D,
  part: Extract<MachinePart, { type: "candle" }>,
  time: number,
): void {
  const { x, y } = part.center;
  const glow = context.createRadialGradient(x, y - 10, 2, x, y - 10, 40);
  glow.addColorStop(0, "#ffc66a36");
  glow.addColorStop(1, "#ffc66a00");
  context.beginPath();
  context.arc(x, y - 10, 40, 0, Math.PI * 2);
  context.fillStyle = glow;
  context.fill();

  roundedRect(context, x - 13, y, 26, 34, 7);
  const wax = context.createLinearGradient(x - 13, y, x + 13, y + 34);
  wax.addColorStop(0, "#fff0b5");
  wax.addColorStop(0.5, "#edcc7b");
  wax.addColorStop(1, "#bf9b57");
  context.fillStyle = wax;
  context.fill();
  context.strokeStyle = "#fff4d1";
  context.lineWidth = 1.5;
  context.stroke();
  context.beginPath();
  context.moveTo(x, y + 1);
  context.lineTo(x, y - 7);
  context.strokeStyle = "#56483d";
  context.lineWidth = 2;
  context.stroke();

  const flicker = 1 + Math.sin(time * 13 + x) * 0.08;
  context.save();
  context.translate(x, y - 14);
  context.scale(1, flicker);
  context.beginPath();
  context.moveTo(0, -20);
  context.bezierCurveTo(17, -5, 12, 6, 0, 8);
  context.bezierCurveTo(-13, 5, -14, -5, 0, -20);
  const flame = context.createLinearGradient(0, -19, 0, 8);
  flame.addColorStop(0, "#fff4ae");
  flame.addColorStop(0.45, "#ffb14f");
  flame.addColorStop(1, "#ed6549");
  context.fillStyle = flame;
  context.fill();
  context.beginPath();
  context.ellipse(0, 1, 4, 7, 0, 0, Math.PI * 2);
  context.fillStyle = "#fff3c1";
  context.fill();
  context.restore();
  roundedRect(context, x - 21, y + 32, 42, 6, 3);
  context.fillStyle = "#9c7650";
  context.fill();
}

function drawGear(
  context: CanvasRenderingContext2D,
  part: Extract<MachinePart, { type: "gear" }>,
  time: number,
): void {
  const { x, y } = part.center;
  context.save();
  context.translate(x, y);
  context.rotate(part.angle ?? time * part.angularVelocity);
  const toothStep = (Math.PI * 2) / part.teeth;
  context.beginPath();
  for (let tooth = 0; tooth < part.teeth; tooth += 1) {
    for (
      const [radius, fraction] of [
        [part.radius - 5, 0],
        [part.radius - 5, 0.18],
        [part.radius + 5, 0.2],
        [part.radius + 5, 0.62],
        [part.radius - 5, 0.65],
        [part.radius - 5, 0.82],
      ]
    ) {
      const angle = (tooth + fraction) * toothStep;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (tooth === 0 && fraction === 0) {
        context.moveTo(px, py);
      } else {
        context.lineTo(px, py);
      }
    }
  }
  context.closePath();
  const metal = context.createLinearGradient(
    -part.radius,
    -part.radius,
    part.radius,
    part.radius,
  );
  metal.addColorStop(0, "#fff0a4");
  metal.addColorStop(0.45, "#e8b956");
  metal.addColorStop(1, "#b97746");
  context.fillStyle = metal;
  context.fill();
  context.strokeStyle = "#fff1bd";
  context.lineWidth = 2;
  context.stroke();
  context.beginPath();
  context.arc(0, 0, part.radius * 0.63, 0, Math.PI * 2);
  context.fillStyle = "#405c6a";
  context.fill();
  context.strokeStyle = "#d7e5df";
  context.lineWidth = 3;
  context.stroke();
  context.beginPath();
  context.arc(0, 0, part.radius * 0.27, 0, Math.PI * 2);
  context.fillStyle = "#1f303b";
  context.fill();
  for (const eyeX of [-6, 6]) {
    context.beginPath();
    context.arc(eyeX, -2, 1.8, 0, Math.PI * 2);
    context.fillStyle = "#fff5d5";
    context.fill();
  }
  context.beginPath();
  context.arc(0, 0, 8, 0.25, Math.PI - 0.25);
  context.strokeStyle = "#fff5d5";
  context.lineWidth = 1.5;
  context.stroke();
  context.restore();
}

export function drawMachinePart(
  context: CanvasRenderingContext2D,
  part: MachinePart,
  bodies: readonly CircleBody[],
  time: number,
): void {
  switch (part.type) {
    case "conveyor":
      drawConveyor(context, part, time);
      break;
    case "spring":
    case "trampoline":
      drawSpring(context, part);
      break;
    case "fan":
      drawFan(context, part, time);
      break;
    case "magnet":
      drawMagnet(context, part);
      break;
    case "balloon":
      drawBalloon(context, part, bodies, time);
      break;
    case "rope":
    case "chain":
      drawRope(context, part, bodies);
      break;
    case "candle":
      drawCandle(context, part, time);
      break;
    case "gear":
      drawGear(context, part, time);
      break;
  }
}

function drawSwitch(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
): void {
  const base = context.createRadialGradient(x - 4, y - 5, 1, x, y, radius);
  base.addColorStop(0, "#c8ffb4");
  base.addColorStop(0.48, "#62cc8a");
  base.addColorStop(1, "#278b73");
  context.beginPath();
  context.arc(x, y + 4, radius, 0, Math.PI * 2);
  context.fillStyle = "#263b3b";
  context.fill();
  context.beginPath();
  context.arc(x, y, radius - 3, 0, Math.PI * 2);
  context.fillStyle = base;
  context.fill();
  context.strokeStyle = "#d0ffd0";
  context.lineWidth = 2;
  context.stroke();
  context.beginPath();
  context.moveTo(x - radius * 0.45, y + radius * 0.1);
  context.lineTo(x - radius * 0.05, y - radius * 0.28);
  context.lineTo(x + radius * 0.43, y + radius * 0.22);
  context.strokeStyle = "#fff6cb";
  context.lineWidth = 4;
  context.lineCap = "round";
  context.stroke();
}

function drawGoal(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
): void {
  const glow = context.createRadialGradient(
    x,
    y,
    radius * 0.2,
    x,
    y,
    radius * 1.8,
  );
  glow.addColorStop(0, "#6be9d26c");
  glow.addColorStop(1, "#6be9d200");
  context.beginPath();
  context.arc(x, y, radius * 1.8, 0, Math.PI * 2);
  context.fillStyle = glow;
  context.fill();
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = "#255667";
  context.fill();
  context.strokeStyle = "#a8f3e7";
  context.lineWidth = 5;
  context.stroke();
  context.beginPath();
  context.arc(x, y, radius * 0.72, 0, Math.PI * 2);
  context.strokeStyle = "#4cbed0";
  context.lineWidth = 3;
  context.stroke();
  context.beginPath();
  context.arc(x, y, radius * 0.42, 0, Math.PI * 2);
  context.fillStyle = "#c8fff0";
  context.fill();
  context.beginPath();
  context.arc(x, y, radius * 0.22, 0, Math.PI * 2);
  context.fillStyle = "#f4ffe0";
  context.fill();
  context.fillStyle = "#fff4c4";
  context.font = "bold 16px system-ui";
  context.textAlign = "center";
  context.fillText("★", x, y - radius - 7);
  context.textAlign = "start";
}

export function drawStageEntity(
  context: CanvasRenderingContext2D,
  entity: StageEntity,
): void {
  if (entity.type === "platform") {
    const platform = context.createLinearGradient(
      0,
      entity.y,
      0,
      entity.y + entity.height,
    );
    platform.addColorStop(0, "#b9d1c5");
    platform.addColorStop(0.18, "#78988f");
    platform.addColorStop(1, "#435b62");
    roundedRect(
      context,
      entity.x,
      entity.y,
      entity.width,
      entity.height,
      Math.min(8, entity.height / 2),
    );
    context.fillStyle = platform;
    context.fill();
    context.beginPath();
    context.moveTo(entity.x + 5, entity.y + 3);
    context.lineTo(entity.x + entity.width - 5, entity.y + 3);
    context.strokeStyle = "#e2f5d477";
    context.lineWidth = 2;
    context.stroke();
  } else if (entity.type === "slope" || entity.type === "spring") {
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(entity.x1, entity.y1 + 6);
    context.lineTo(entity.x2, entity.y2 + 6);
    context.strokeStyle = "#283845";
    context.lineWidth = 13;
    context.stroke();
    context.beginPath();
    context.moveTo(entity.x1, entity.y1);
    context.lineTo(entity.x2, entity.y2);
    const ramp = context.createLinearGradient(
      entity.x1,
      entity.y1,
      entity.x2,
      entity.y2,
    );
    ramp.addColorStop(0, "#c4d5cc");
    ramp.addColorStop(1, "#829dac");
    context.strokeStyle = ramp;
    context.lineWidth = 8;
    context.stroke();
    for (
      const point of [
        { x: entity.x1, y: entity.y1 },
        { x: entity.x2, y: entity.y2 },
      ]
    ) {
      context.beginPath();
      context.arc(point.x, point.y, 5, 0, Math.PI * 2);
      context.fillStyle = "#e9f2d4";
      context.fill();
    }
  } else if (entity.type === "switch") {
    drawSwitch(context, entity.x, entity.y, entity.radius);
  } else if (entity.type === "goal") {
    drawGoal(context, entity.x, entity.y, entity.radius);
  }
}

export function drawBall(
  context: CanvasRenderingContext2D,
  body: CircleBody,
  kind: BallKind,
  color: string,
): void {
  const { x, y } = body.position;
  const radius = body.radius;
  const gradient = context.createRadialGradient(
    x - radius * 0.35,
    y - radius * 0.42,
    radius * 0.05,
    x,
    y,
    radius * 1.1,
  );
  const dark = body.state === "burned" ? "#383838" : color;
  gradient.addColorStop(0, body.state === "melted" ? "#d9ffff" : "#ffffff");
  gradient.addColorStop(0.22, body.state === "melted" ? "#8de7f0" : color);
  gradient.addColorStop(1, dark);
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = gradient;
  context.fill();
  context.strokeStyle = "#fff5d7";
  context.lineWidth = 1.8;
  context.stroke();
  context.save();
  context.beginPath();
  context.arc(x, y, radius - 1, 0, Math.PI * 2);
  context.clip();

  if (kind === "bowling") {
    context.fillStyle = "#293342c9";
    for (
      const [holeX, holeY] of [
        [-0.28, -0.02],
        [0.02, -0.24],
        [0.3, 0.08],
      ]
    ) {
      context.beginPath();
      context.arc(
        x + radius * holeX,
        y + radius * holeY,
        radius * 0.11,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  } else if (kind === "basketball") {
    context.beginPath();
    context.moveTo(x - radius, y);
    context.bezierCurveTo(
      x - radius * 0.15,
      y - radius * 0.55,
      x - radius * 0.15,
      y + radius * 0.55,
      x + radius,
      y,
    );
    context.moveTo(x, y - radius);
    context.bezierCurveTo(
      x - radius * 0.55,
      y - radius * 0.15,
      x + radius * 0.55,
      y - radius * 0.15,
      x,
      y + radius,
    );
    context.strokeStyle = "#813d2c";
    context.lineWidth = Math.max(1.5, radius * 0.1);
    context.stroke();
  } else if (kind === "baseball") {
    for (const side of [-1, 1]) {
      context.beginPath();
      context.ellipse(
        x + side * radius * 0.56,
        y,
        radius * 0.42,
        radius * 0.78,
        side * 0.35,
        -1.05,
        1.05,
      );
      context.strokeStyle = "#cf6460";
      context.lineWidth = Math.max(1, radius * 0.08);
      context.stroke();
      for (let stitch = 0; stitch < 5; stitch += 1) {
        const stitchY = y - radius * 0.52 + stitch * radius * 0.25;
        context.beginPath();
        context.moveTo(x + side * radius * 0.52, stitchY);
        context.lineTo(x + side * radius * 0.7, stitchY + radius * 0.08);
        context.stroke();
      }
    }
  } else if (kind === "tennis") {
    context.beginPath();
    context.ellipse(
      x - radius * 0.62,
      y,
      radius * 0.46,
      radius * 0.95,
      0.48,
      -1.25,
      1.25,
    );
    context.ellipse(
      x + radius * 0.62,
      y,
      radius * 0.46,
      radius * 0.95,
      0.48,
      Math.PI - 1.25,
      Math.PI + 1.25,
    );
    context.strokeStyle = "#f5ffd8";
    context.lineWidth = Math.max(1.3, radius * 0.14);
    context.stroke();
  } else if (kind === "shot-put") {
    context.beginPath();
    context.arc(
      x + radius * 0.24,
      y + radius * 0.26,
      radius * 0.18,
      0,
      Math.PI * 2,
    );
    context.fillStyle = "#51606d";
    context.fill();
    context.beginPath();
    context.arc(
      x - radius * 0.35,
      y - radius * 0.4,
      radius * 0.09,
      0,
      Math.PI * 2,
    );
    context.fillStyle = "#ffffffa8";
    context.fill();
  }

  drawShine(context, x, y, radius);
  context.restore();
}

export function drawBoardBackdrop(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#203342");
  background.addColorStop(0.55, "#182a36");
  background.addColorStop(1, "#233a45");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);
  context.beginPath();
  for (let x = 20; x < width; x += 40) {
    context.moveTo(x, 0);
    context.lineTo(x, height);
  }
  for (let y = 20; y < height; y += 40) {
    context.moveTo(0, y);
    context.lineTo(width, y);
  }
  context.strokeStyle = "#d5f1ee0a";
  context.lineWidth = 1;
  context.stroke();
}
