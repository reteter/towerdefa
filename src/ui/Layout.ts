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
): boolean => {
  const rectangle = (element: HTMLElement): LayoutRectangle => element.getBoundingClientRect();
  return verifyAppShellLayout({
    viewport: rectangle(shell),
    playfield: rectangle(playfield),
    controlPanel: rectangle(controlPanel),
    requiredControls: requiredControls.map(rectangle),
  });
};
