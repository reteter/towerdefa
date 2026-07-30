import type { AppIntent } from "../app/ports.ts";
import type { BuildPadId } from "../content/schema.ts";
import type { BuildPadView } from "../simulation/public.ts";
import { mapBuildPadKeyboardToIntent } from "./InputMapper.ts";

export interface KeyboardInputEvent {
  readonly key: string;
  preventDefault(): void;
}

export interface KeyboardInputElement {
  addEventListener(type: "keydown", listener: (event: KeyboardInputEvent) => void): void;
  removeEventListener(type: "keydown", listener: (event: KeyboardInputEvent) => void): void;
}

export interface KeyboardInputOptions {
  readonly element: KeyboardInputElement;
  readonly getBuildPads: () => readonly BuildPadView[];
  readonly getSelectedBuildPadId: () => BuildPadId | null;
  readonly dispatch: (intent: AppIntent) => void;
}

export class KeyboardInput {
  private readonly onKeyDown = (event: KeyboardInputEvent): void => {
    const intent = mapBuildPadKeyboardToIntent(
      event.key,
      this.options.getBuildPads(),
      this.options.getSelectedBuildPadId(),
    );

    if (intent !== null) {
      event.preventDefault();
      this.options.dispatch(intent);
    }
  };

  public constructor(private readonly options: KeyboardInputOptions) {}

  public connect(): void {
    this.options.element.addEventListener("keydown", this.onKeyDown);
  }

  public disconnect(): void {
    this.options.element.removeEventListener("keydown", this.onKeyDown);
  }
}
