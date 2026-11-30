/**
 * A picture for testing:  every point a different color, with lines that run across the whole thing.
 * Made for Puzzle Pieces, where a piece in the wrong place, or at the wrong angle, should be easy to see.
 * In the component registry as "Test Pattern".
 * @module
 */

import { ReadOnlyRect } from "phil-lib/misc";
import {
  componentRegistry,
  RectangleScheduleInfo,
  Showable,
  ShowOptions,
  TimedKeyframe,
} from "canvas-recorder-lib";

/**
 * A rainbow from left to right, white fading in toward the top and black toward the bottom.
 * Over that, a black border, the largest circle that fits, and both diagonals.
 * No text, and nothing that depends on the time.
 *
 * A plain Showable with duration 0, like Tessellating Triangles.
 */
export class TestPattern implements Showable {
  readonly registryKey = "Test Pattern";
  readonly description: string;
  readonly duration = 0;
  /** The default is the square in the middle of the landscape video, like Puzzle Pieces' Picture Rect. */
  readonly rectSchedule = new RectangleScheduleInfo("Rect", {
    x: 4,
    y: 0.5,
    width: 8,
    height: 8,
  });
  readonly schedules = [this.rectSchedule] as const;
  constructor(
    initialValues: {
      description?: string;
      rect?: ReadOnlyRect | readonly TimedKeyframe<ReadOnlyRect>[];
    } = {},
  ) {
    this.description = initialValues.description ?? "Test Pattern";
    if (initialValues.rect !== undefined)
      this.rectSchedule.set(initialValues.rect);
  }

  show({ context, timeInMs }: ShowOptions) {
    const { x, y, width, height } = this.rectSchedule.at(timeInMs);
    if (!(width > 0 && height > 0)) {
      return;
    }
    context.save();
    const rectangle = new Path2D();
    rectangle.rect(x, y, width, height);
    context.clip(rectangle);

    // MARK: Colors
    const rainbow = context.createLinearGradient(x, 0, x + width, 0);
    const stops = 7;
    for (let i = 0; i < stops; i++) {
      rainbow.addColorStop(
        i / (stops - 1),
        `hsl(${(300 * i) / (stops - 1)} 90% 50%)`,
      );
    }
    context.fillStyle = rainbow;
    context.fill(rectangle);
    const shade = context.createLinearGradient(0, y, 0, y + height);
    shade.addColorStop(0, "rgb(255 255 255 / 0.7)");
    shade.addColorStop(0.5, "rgb(128 128 128 / 0)");
    shade.addColorStop(1, "rgb(0 0 0 / 0.7)");
    context.fillStyle = shade;
    context.fill(rectangle);

    // MARK: Lines
    const size = Math.min(width, height);
    const lines = new Path2D();
    lines.moveTo(x, y);
    lines.lineTo(x + width, y + height);
    lines.moveTo(x + width, y);
    lines.lineTo(x, y + height);
    const radius = size * 0.4;
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    lines.moveTo(centerX + radius, centerY);
    lines.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    // The clip cuts off the border's outer half, so it shows half as wide as the other lines.
    lines.rect(x, y, width, height);
    context.strokeStyle = "black";
    context.lineWidth = size * 0.02;
    context.lineJoin = "round";
    context.stroke(lines);
    context.restore();
  }
}

// MARK: Registry

componentRegistry.set("Test Pattern", {
  create() {
    return new TestPattern();
  },
  description:
    "A picture for testing:  a rainbow shaded from white to black, a circle, both diagonals and a border.  " +
    "Every point is a different color, so a piece out of place is easy to see.",
  howToGenerate: { type: "class", class: TestPattern },
});
