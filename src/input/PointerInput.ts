import type { AppIntent } from "../app/ports.ts";
import type { Point } from "../content/schema.ts";
import type { BuildPadView } from "../simulation/public.ts";
import type { Viewport } from "../rendering/viewport.ts";
import { mapClientPointerToSelectionIntent } from "./InputMapper.ts";

export interface PointerInputEvent {
  readonly clientX: number;
  readonly clientY: number;
}

export interface PointerInputElement {
  addEventListener(type: "pointerdown", listener: (event: PointerInputEvent) => void): void;
  removeEventListener(type: "pointerdown", listener: (event: PointerInputEvent) => void): void;
  getBoundingClientRect(): {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  };
}

export interface PointerInputOptions {
  readonly element: PointerInputElement;
  readonly getViewport: () => Viewport;
  readonly getBuildPads: () => readonly BuildPadView[];
  readonly dispatch: (intent: AppIntent) => void;
}

export class PointerInput {
  private readonly onPointerDown = (event: PointerInputEvent): void => {
    const bounds = this.options.element.getBoundingClientRect();
    const clientPoint: Point = { xPixels: event.clientX, yPixels: event.clientY };
    const intent = mapClientPointerToSelectionIntent(
      clientPoint,
      bounds,
      this.options.getViewport(),
      this.options.getBuildPads(),
    );

    if (intent !== null) {
      this.options.dispatch(intent);
    }
  };

  public constructor(private readonly options: PointerInputOptions) {}

  public connect(): void {
    this.options.element.addEventListener("pointerdown", this.onPointerDown);
  }

  public disconnect(): void {
    this.options.element.removeEventListener("pointerdown", this.onPointerDown);
  }
}
