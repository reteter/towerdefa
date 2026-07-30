export const PLAYFIELD_WIDTH = 960;
export const PLAYFIELD_HEIGHT = 540;
export const CONTROL_PANEL_WIDTH = 304;
export const SHELL_GAP = 16;
export const MINIMUM_VIEWPORT = Object.freeze({ width: 1280, height: 720 });

export const APP_SHELL_CLASS = "td-app-shell";
export const PLAYFIELD_CLASS = "td-playfield";
export const CONTROL_PANEL_CLASS = "td-ui";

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

export const verifyAppShellLayout = (measurement: AppShellLayoutMeasurement): boolean =>
  measurement.viewport.width >= MINIMUM_VIEWPORT.width &&
  measurement.viewport.height >= MINIMUM_VIEWPORT.height &&
  measurement.playfield.width >= PLAYFIELD_WIDTH &&
  measurement.playfield.height >= PLAYFIELD_HEIGHT &&
  inside(measurement.playfield, measurement.viewport) &&
  inside(measurement.controlPanel, measurement.viewport) &&
  !overlaps(measurement.playfield, measurement.controlPanel) &&
  measurement.requiredControls.every((control) => inside(control, measurement.controlPanel));

export const measureAppShellLayout = (
  shell: HTMLElement,
  playfield: HTMLElement,
  controlPanel: HTMLElement,
  requiredControls: readonly HTMLElement[],
): boolean => {
  const rectangle = (element: HTMLElement): LayoutRectangle => element.getBoundingClientRect();
  return verifyAppShellLayout({
    viewport: rectangle(shell),
    playfield: rectangle(playfield),
    controlPanel: rectangle(controlPanel),
    requiredControls: requiredControls.map(rectangle),
  });
};
