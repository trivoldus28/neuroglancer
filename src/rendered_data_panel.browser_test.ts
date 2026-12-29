/**
 * @license
 * Copyright 2026 Google Inc.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import { makeCoordinateSpace } from "#src/coordinate_transform.js";
import { setDefaultInputEventBindings } from "#src/ui/default_input_event_bindings.js";
import { makeMinimalViewer } from "#src/ui/minimal_viewer.js";

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

async function makeViewer(state: object) {
  const target = document.createElement("div");
  target.style.width = "400px";
  target.style.height = "400px";
  document.body.appendChild(target);
  const viewer = makeMinimalViewer({ target });
  cleanups.push(() => {
    viewer.dispose();
    viewer.display.dispose();
    target.remove();
  });
  setDefaultInputEventBindings(viewer.inputEventBindings);
  viewer.state.restoreState({
    dimensions: { x: [1e-9, "m"], y: [1e-9, "m"], z: [1e-9, "m"] },
    position: [100.5, 100.5, 100.5],
    layout: "xy",
    ...state,
  });
  // Dimensions restored from JSON are not valid until a data source is loaded.
  viewer.coordinateSpace.value = makeCoordinateSpace({
    ...viewer.coordinateSpace.value,
    valid: true,
  });
  let panel: Element | null = null;
  await vi.waitFor(() => {
    panel = viewer.element.querySelector(".neuroglancer-panel");
    expect(panel).not.toBeNull();
    expect(viewer.navigationState.valid).toBe(true);
  });
  // Returns the change in z caused by a single wheel click.
  const wheel = (init: WheelEventInit) => {
    const before = viewer.position.value[2];
    panel!.dispatchEvent(
      new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init }),
    );
    return viewer.position.value[2] - before;
  };
  return { viewer, wheel };
}

describe("wheelSliceStep", () => {
  it("moves by 1 slice, or 10 with shift, by default", async () => {
    const { viewer, wheel } = await makeViewer({});
    expect(wheel({ deltaY: -100 })).toBe(1);
    expect(wheel({ deltaY: 100 })).toBe(-1);
    expect(wheel({ deltaY: -100, shiftKey: true })).toBe(10);
    expect(viewer.state.toJSON().wheelSliceStep).toBeUndefined();
  });

  it("scales wheel movement by the step in the JSON state", async () => {
    const { viewer, wheel } = await makeViewer({ wheelSliceStep: 5 });
    expect(wheel({ deltaY: -100 })).toBe(5);
    expect(wheel({ deltaY: 100 })).toBe(-5);
    expect(wheel({ deltaY: -100, shiftKey: true })).toBe(50);
    expect(viewer.state.toJSON().wheelSliceStep).toBe(5);

    viewer.wheelSliceStep.value = 2;
    expect(wheel({ deltaY: -100 })).toBe(2);
  });
});
