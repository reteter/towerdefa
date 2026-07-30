Exit code: 0
Wall time: 0.8 seconds
Output:
export const PLAYFIELD_WIDTH = 960;
export const PLAYFIELD_HEIGHT = 540;
export const CONTROL_PANEL_WIDTH = 304;
export const SHELL_GAP = 16;
export const MINIMUM_VIEWPORT = Object.freeze({ width: 1280, height: 720 });

export const APP_SHELL_CLASS = "td-app-shell";
export const PLAYFIELD_CLASS = "td-playfield";
export const CONTROL_PANEL_CLASS = "td-ui";
export const LAYOUT_CUSTOM_PROPERTIES = Object.freeze({
  playfieldWidth: "--td-playfield-width",
  playfieldHeight: "--td-playfield-height",
  controlPanelWidth: "--td-control-panel-width",
  shellGap: "--td-shell-gap",
  minimumViewportWidth: "--td-minimum-viewport-width",
  minimumViewportHeight: "--td-minimum-viewport-height",
});

export interface LayoutRectangle {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface AppShellLayoutMeasurement {
  readonly viewport: LayoutRectangle;
  readonly playfield: LayoutRectangle;
  readonly controlPanel: LayoutRectangle;
  readonly requiredControls: readonly LayoutRectangle[];
}

export interface AppShellLayoutMeasurementOptions {
  readonly rectangle?: (element: HTMLElement) => LayoutRectangle;
  readonly viewport?: LayoutRectangle;
}

const inside = (child: LayoutRectangle, parent: LayoutRectangle): boolean =>
  child.left >= parent.left &&
  child.top >= parent.top &&
  child.left + child.width <= parent.left + parent.width &&
  child.top + child.height <= parent.top + parent.height;

const overlaps = (left: LayoutRectangle, right: LayoutRectangle): boolean =>
  left.left < right.left + right.width &&
  left.left + left.width > right.left &&
  left.top < right.top + right.height &&
  left.top + left.height > right.top;

const hasPositiveArea = (rectangle: LayoutRectangle): boolean =>
  rectangle.width > 0 && rectangle.height > 0;

const cssPixels = (element: HTMLElement, property: string): number | null => {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  if (style === undefined) return null;
  const shorthand = property.startsWith("margin-")
    ? "margin"
    : property.startsWith("padding-")
      ? "padding"
      : property;
  const value = style.getPropertyValue(property).trim() || style.getPropertyValue(shorthand).trim();
  const direct = Number.parseFloat(value);
  if (Number.isFinite(direct)) return direct;
  const variable = /^var\((--[^,)]+)(?:,[^)]+)?\)$/.exec(value)?.[1];
  if (variable === undefined) return null;
  for (
    let current: HTMLElement | null = element;
    current !== null;
    current = current.parentElement
  ) {
    const resolvedPixels = Number.parseFloat(
      current.ownerDocument.defaultView
        ?.getComputedStyle(current)
        .getPropertyValue(variable)
        .trim() ?? "",
    );
    if (Number.isFinite(resolvedPixels)) return resolvedPixels;
  }
  return null;
};

const hasVisibleLayout = (element: HTMLElement): boolean => {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  return (
    element.isConnected &&
    !element.hidden &&
    style !== undefined &&
    style.display !== "none" &&
    style.visibility !== "hidden"
  );
};

const hasExpectedCssLayout = (
  shell: HTMLElement,
  playfield: HTMLElement,
  controlPanel: HTMLElement,
  requiredControls: readonly HTMLElement[],
): boolean => {
  const document = shell.ownerDocument;
  const shellStyle = document.defaultView?.getComputedStyle(shell);
  const panelStyle = document.defaultView?.getComputedStyle(controlPanel);
  const canvas = playfield.querySelector<HTMLCanvasElement>("canvas");
  const canvasStyle = canvas === null ? undefined : document.defaultView?.getComputedStyle(canvas);
  const firstTrack = shellStyle?.gridTemplateColumns.trim().split(/\s+/)[0] ?? "";
  const firstTrackPixels = firstTrack.startsWith("var(")
    ? cssPixels(shell, firstTrack.slice(4, -1))
    : Number.parseFloat(firstTrack);
  return (
    cssPixels(document.documentElement, "margin-top") === 0 &&
    cssPixels(document.body, "margin-top") === 0 &&
    hasVisibleLayout(shell) &&
    shellStyle?.display === "grid" &&
    firstTrackPixels === PLAYFIELD_WIDTH &&
    (cssPixels(shell, "column-gap") ?? cssPixels(shell, "gap")) === SHELL_GAP &&
    hasVisibleLayout(playfield) &&
    cssPixels(playfield, "width") === PLAYFIELD_WIDTH &&
    cssPixels(playfield, "height") === PLAYFIELD_HEIGHT &&
    hasVisibleLayout(controlPanel) &&
    panelStyle?.display === "grid" &&
    (cssPixels(controlPanel, "min-width") ?? 0) >= CONTROL_PANEL_WIDTH &&
    (cssPixels(controlPanel, "height") ?? 0) >= MINIMUM_VIEWPORT.height &&
    (cssPixels(controlPanel, "padding-left") ?? 0) > 0 &&
    canvasStyle?.display === "block" &&
    canvas !== null &&
    hasVisibleLayout(canvas) &&
    cssPixels(canvas, "width") === PLAYFIELD_WIDTH &&
    cssPixels(canvas, "height") === PLAYFIELD_HEIGHT &&
    requiredControls.every(hasVisibleLayout)
  );
};

export const verifyAppShellLayout = (measurement: AppShellLayoutMeasurement): boolean =>
  measurement.viewport.width >= MINIMUM_VIEWPORT.width &&
  measurement.viewport.height >= MINIMUM_VIEWPORT.height &&
  hasPositiveArea(measurement.playfield) &&
  hasPositiveArea(measurement.controlPanel) &&
  measurement.playfield.width === PLAYFIELD_WIDTH &&
  measurement.playfield.height === PLAYFIELD_HEIGHT &&
  measurement.controlPanel.width >= CONTROL_PANEL_WIDTH &&
  inside(measurement.playfield, measurement.viewport) &&
  inside(measurement.controlPanel, measurement.viewport) &&
  horizontallySeparated(measurement.playfield, measurement.controlPanel) &&
  measurement.requiredControls.every(
    (control) =>
      hasPositiveArea(control) &&
      inside(control, measurement.controlPanel) &&
      inside(control, measurement.viewport) &&
      !overlaps(control, measurement.playfield),
  ) &&
  measurement.requiredControls.every((control, index, controls) =>
    controls.slice(index + 1).every((other) => !overlaps(control, other)),
  );

const horizontallySeparated = (left: LayoutRectangle, right: LayoutRectangle): boolean =>
  left.left + left.width + SHELL_GAP <= right.left ||
  right.left + right.width + SHELL_GAP <= left.left;

export const applyAppShellLayout = (shell: HTMLElement): void => {
  shell.style.setProperty(LAYOUT_CUSTOM_PROPERTIES.playfieldWidth, `${PLAYFIELD_WIDTH}px`);
  shell.style.setProperty(LAYOUT_CUSTOM_PROPERTIES.playfieldHeight, `${PLAYFIELD_HEIGHT}px`);
  shell.style.setProperty(LAYOUT_CUSTOM_PROPERTIES.controlPanelWidth, `${CONTROL_PANEL_WIDTH}px`);
  shell.style.setProperty(LAYOUT_CUSTOM_PROPERTIES.shellGap, `${SHELL_GAP}px`);
  shell.style.setProperty(
    LAYOUT_CUSTOM_PROPERTIES.minimumViewportWidth,
    `${MINIMUM_VIEWPORT.width}px`,
  );
  shell.style.setProperty(
    LAYOUT_CUSTOM_PROPERTIES.minimumViewportHeight,
    `${MINIMUM_VIEWPORT.height}px`,
  );
};

export const measureAppShellLayout = (
  shell: HTMLElement,
  playfield: HTMLElement,
  controlPanel: HTMLElement,
  requiredControls: readonly HTMLElement[],
  options: AppShellLayoutMeasurementOptions = {},
): boolean => {
  const rectangle =
    options.rectangle ??
    ((element: HTMLElement): LayoutRectangle => element.getBoundingClientRect());
  const viewport =
    options.viewport ??
    (() => {
      const view = shell.ownerDocument.defaultView;
      return { left: 0, top: 0, width: view?.innerWidth ?? 0, height: view?.innerHeight ?? 0 };
    })();
  return (
    hasExpectedCssLayout(shell, playfield, controlPanel, requiredControls) &&
    verifyAppShellLayout({
      viewport,
      playfield: rectangle(playfield),
      controlPanel: rectangle(controlPanel),
      requiredControls: requiredControls.map(rectangle),
    })
  );
};
