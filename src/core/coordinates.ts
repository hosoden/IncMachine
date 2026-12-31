export interface CanvasViewport {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface Point {
  x: number;
  y: number;
}

export function resizeCanvasForDisplay(
  canvas: HTMLCanvasElement,
  logicalWidth: number,
  logicalHeight: number,
  devicePixelRatio = window.devicePixelRatio || 1,
): CanvasRenderingContext2D {
  if (logicalWidth <= 0 || logicalHeight <= 0 || devicePixelRatio <= 0) {
    throw new RangeError("Canvas dimensions and pixel ratio must be positive.");
  }

  canvas.width = Math.round(logicalWidth * devicePixelRatio);
  canvas.height = Math.round(logicalHeight * devicePixelRatio);

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Unable to create a 2D canvas context.");
  }
  context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  return context;
}

export function screenToWorld(
  point: Point,
  viewport: CanvasViewport,
): Point {
  return {
    x: (point.x - viewport.offsetX) / viewport.scale,
    y: (point.y - viewport.offsetY) / viewport.scale,
  };
}

export function worldToScreen(
  point: Point,
  viewport: CanvasViewport,
): Point {
  return {
    x: point.x * viewport.scale + viewport.offsetX,
    y: point.y * viewport.scale + viewport.offsetY,
  };
}

export function pointerToWorld(
  event: Pick<PointerEvent, "clientX" | "clientY">,
  canvas: HTMLCanvasElement,
  viewport: CanvasViewport,
): Point {
  const bounds = canvas.getBoundingClientRect();
  return screenToWorld(
    { x: event.clientX - bounds.left, y: event.clientY - bounds.top },
    viewport,
  );
}
