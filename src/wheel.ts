import { FULL_CIRCLE } from "phil-lib/misc";
import {
  ColorScheduleInfo,
  componentRegistry,
  type ComponentOptions,
  DurationAgnosticComponent,
  NumberScheduleInfo,
  PointScheduleInfo,
  type ShowOptions,
  type TimedKeyframe,
} from "canvas-recorder-lib";
import type { Point } from "canvas-recorder-lib/src/glib/path-shape";
import {
  SingleImage,
  SlowImage,
} from "canvas-recorder-lib/src/slow-image-sources";
import type { EditorMessage, HasEditorMessages } from "./editor-messages.ts";

/** In `public/`, so this works in `npm run dev` and on GitHub Pages. */
const WOOD_URL = "./images/wood-grain.jpg";

/** Where the handle is:  its center, and its radius. */
export type Handle = {
  readonly x: number;
  readonly y: number;
  readonly r: number;
};

/** Negative, or not a number at all, is 0. */
function atLeastZero(value: number) {
  return Math.max(0, value) || 0;
}

/** 0 to 1.  Not a number at all is the middle. */
function fraction(value: number) {
  return Number.isNaN(value) ? 0.5 : Math.min(1, Math.max(0, value));
}

/**
 * A wooden wheel, spinning on its axle:  a washer cut from a picture of wood grain,
 * with an axle filling the hole, and a handle on the rim.
 *
 * Drawn in this order:  the wood, the stroke, the axle, the handle.
 * The stroke goes around both edges of the washer.  The axle covers the part of it that's inside the hole.
 *
 * The wood, the handle and nothing else turn with Rotations.  In full turns, clockwise on the screen.
 * At 0 the handle is at 3 o'clock.
 *
 * In the component registry as "Wheel".
 */
export class Wheel
  extends DurationAgnosticComponent
  implements HasEditorMessages
{
  /** Set by the base class, from the constructor's options.  `declare`, because a real field would overwrite it. */
  declare readonly registryKey: string;
  /** The center of the wheel. */
  readonly centerSchedule = new PointScheduleInfo("Center", { x: 2, y: 2 });
  /** The outer radius of the wooden washer. */
  readonly wheelRadiusSchedule = new NumberScheduleInfo("Wheel Radius", 1);
  /** The radius of the hole in the washer, and of the axle that fills it. */
  readonly axleRadiusSchedule = new NumberScheduleInfo("Axle Radius", 0.05);
  /** The radius of the handle, whose center is on the rim. */
  readonly handleRadiusSchedule = new NumberScheduleInfo("Handle Radius", 0.05);
  /** In full turns.  0.5 is half way around. */
  readonly rotationsSchedule = new NumberScheduleInfo("Rotations", 0);
  /**
   * How far to zoom into the wood.  1 is the smallest picture that covers the wheel.
   * 2 is twice as big:  less of the picture, in more detail.  Less than 1 is treated as 1.
   */
  readonly scaleSchedule = new NumberScheduleInfo("Scale", 1);
  /** Which part of the wood:  0 is the left edge of the picture, 1 is the right edge. */
  readonly xOffsetSchedule = new NumberScheduleInfo("X Offset", 0.5);
  /** Which part of the wood:  0 is the top edge of the picture, 1 is the bottom edge. */
  readonly yOffsetSchedule = new NumberScheduleInfo("Y Offset", 0.5);
  /** "transparent" leaves a hole. */
  readonly axleColorSchedule = new ColorScheduleInfo("Axle Color", "dimgray");
  readonly handleColorSchedule = new ColorScheduleInfo(
    "Handle Color",
    "silver",
  );
  /** Around the edges of the washer. */
  readonly strokeColorSchedule = new ColorScheduleInfo(
    "Stroke Color",
    "#3b2314",
  );
  /** 0 for no stroke. */
  readonly strokeWidthSchedule = new NumberScheduleInfo("Stroke Width", 0);

  constructor(
    initialValues: ComponentOptions & {
      center?: Point | readonly TimedKeyframe<Point>[];
      wheelRadius?: number | readonly TimedKeyframe<number>[];
      axleRadius?: number | readonly TimedKeyframe<number>[];
      handleRadius?: number | readonly TimedKeyframe<number>[];
      rotations?: number | readonly TimedKeyframe<number>[];
      scale?: number | readonly TimedKeyframe<number>[];
      xOffset?: number | readonly TimedKeyframe<number>[];
      yOffset?: number | readonly TimedKeyframe<number>[];
      axleColor?: string | readonly TimedKeyframe<string>[];
      handleColor?: string | readonly TimedKeyframe<string>[];
      strokeColor?: string | readonly TimedKeyframe<string>[];
      strokeWidth?: number | readonly TimedKeyframe<number>[];
      /** How long to ask the parent for.  0 by default:  nothing on the timeline, and the parent sets the length. */
      minDuration?: number;
    } = {},
  ) {
    // A subclass with its own registry entry passes its own key.
    const registryKey = initialValues.registryKey ?? "Wheel";
    super({
      registryKey,
      description: initialValues.description ?? registryKey,
    });
    if (initialValues.center !== undefined)
      this.centerSchedule.set(initialValues.center);
    if (initialValues.wheelRadius !== undefined)
      this.wheelRadiusSchedule.set(initialValues.wheelRadius);
    if (initialValues.axleRadius !== undefined)
      this.axleRadiusSchedule.set(initialValues.axleRadius);
    if (initialValues.handleRadius !== undefined)
      this.handleRadiusSchedule.set(initialValues.handleRadius);
    if (initialValues.rotations !== undefined)
      this.rotationsSchedule.set(initialValues.rotations);
    if (initialValues.scale !== undefined)
      this.scaleSchedule.set(initialValues.scale);
    if (initialValues.xOffset !== undefined)
      this.xOffsetSchedule.set(initialValues.xOffset);
    if (initialValues.yOffset !== undefined)
      this.yOffsetSchedule.set(initialValues.yOffset);
    if (initialValues.axleColor !== undefined)
      this.axleColorSchedule.set(initialValues.axleColor);
    if (initialValues.handleColor !== undefined)
      this.handleColorSchedule.set(initialValues.handleColor);
    if (initialValues.strokeColor !== undefined)
      this.strokeColorSchedule.set(initialValues.strokeColor);
    if (initialValues.strokeWidth !== undefined)
      this.strokeWidthSchedule.set(initialValues.strokeWidth);
    this.minDurationScalar.value = initialValues.minDuration ?? 0;
    this.schedules.push(
      this.centerSchedule,
      this.wheelRadiusSchedule,
      this.axleRadiusSchedule,
      this.handleRadiusSchedule,
      this.rotationsSchedule,
      this.scaleSchedule,
      this.xOffsetSchedule,
      this.yOffsetSchedule,
      this.axleColorSchedule,
      this.handleColorSchedule,
      this.strokeColorSchedule,
      this.strokeWidthSchedule,
    );
  }

  // MARK: Geometry

  /** The angle of the wheel, in radians. */
  #angleAt(timeInMs: number) {
    return this.rotationsSchedule.at(timeInMs) * FULL_CIRCLE;
  }

  /**
   * Where the handle is, for anything that wants to attach itself to it.
   * @param timeInMs The wheel's own time, as in `ShowOptions.timeInMs`.
   * @returns In the same coordinates as Center.
   */
  handleAt(timeInMs: number): Handle {
    const center = this.centerSchedule.at(timeInMs);
    const radius = atLeastZero(this.wheelRadiusSchedule.at(timeInMs));
    const angle = this.#angleAt(timeInMs);
    return {
      x: center.x + radius * Math.cos(angle),
      y: center.y + radius * Math.sin(angle),
      r: atLeastZero(this.handleRadiusSchedule.at(timeInMs)),
    };
  }

  // MARK: The picture

  #image: SingleImage | undefined;

  /** Made the first time it's needed, so this file loads without a browser. */
  #getImage() {
    return (this.#image ??= new SingleImage(WOOD_URL));
  }

  override getFramePromises(
    timeInMs: number,
    set: Pick<Set<Promise<unknown>>, "add">,
  ) {
    set.add(this.#getImage().getPromise());
    super.getFramePromises(timeInMs, set);
  }

  /**
   * The wood, clipped to the washer, turned to `timeInMs`.
   * While the picture is loading, or if it can't be loaded, a red ✕, as for a Static Image.
   */
  #drawWood(
    context: CanvasRenderingContext2D,
    timeInMs: number,
    center: Point,
    radius: number,
    holeRadius: number,
  ) {
    const image = this.#getImage();
    const diameter = 2 * radius;
    if (!image.somethingIsAvailable) {
      SlowImage.showError(
        context,
        center.x - radius,
        center.y - radius,
        diameter,
        diameter,
      );
      return;
    }
    context.save();

    // Two circles, with "evenodd", leave a hole:  a point inside both is outside the clip.
    const washer = new Path2D();
    washer.arc(center.x, center.y, radius, 0, FULL_CIRCLE);
    // Without this, a line joins the two circles.
    washer.moveTo(center.x + holeRadius, center.y);
    washer.arc(center.x, center.y, holeRadius, 0, FULL_CIRCLE);
    context.clip(washer, "evenodd");

    // Turn everything that follows about the center of the wheel.  From here on, the center is 0, 0.
    context.translate(center.x, center.y);
    context.rotate(this.#angleAt(timeInMs));

    const scale = Math.max(1, this.scaleSchedule.at(timeInMs) || 1);
    /** Canvas units per pixel of the picture:  just covering the wheel in both directions, then zoomed. */
    const unitsPerPixel =
      scale *
      Math.max(diameter / image.naturalWidth, diameter / image.naturalHeight);
    const width = image.naturalWidth * unitsPerPixel;
    const height = image.naturalHeight * unitsPerPixel;
    // At offset 0 the picture's left edge is at the wheel's left edge.  At 1, the right edges meet.
    context.drawImage(
      image.data as CanvasImageSource,
      -radius -
        fraction(this.xOffsetSchedule.at(timeInMs)) * (width - diameter),
      -radius -
        fraction(this.yOffsetSchedule.at(timeInMs)) * (height - diameter),
      width,
      height,
    );

    context.restore();
  }

  // MARK: Drawing

  override show(options: ShowOptions): void {
    const { context, timeInMs } = options;
    const center = this.centerSchedule.at(timeInMs);
    const radius = atLeastZero(this.wheelRadiusSchedule.at(timeInMs));
    const holeRadius = Math.min(
      radius,
      atLeastZero(this.axleRadiusSchedule.at(timeInMs)),
    );

    function circle(x: number, y: number, r: number) {
      context.beginPath();
      context.arc(x, y, r, 0, FULL_CIRCLE);
    }

    if (radius > 0) {
      this.#drawWood(context, timeInMs, center, radius, holeRadius);

      const strokeWidth = this.strokeWidthSchedule.at(timeInMs);
      if (strokeWidth > 0) {
        context.lineWidth = strokeWidth;
        context.strokeStyle = this.strokeColorSchedule.at(timeInMs);
        circle(center.x, center.y, radius);
        context.stroke();
        if (holeRadius > 0) {
          circle(center.x, center.y, holeRadius);
          context.stroke();
        }
      }
    }

    // The axle.
    context.fillStyle = this.axleColorSchedule.at(timeInMs);
    circle(center.x, center.y, holeRadius);
    context.fill();

    const handle = this.handleAt(timeInMs);
    context.fillStyle = this.handleColorSchedule.at(timeInMs);
    circle(handle.x, handle.y, handle.r);
    context.fill();

    // The children, on top.
    super.show(options);
  }

  // MARK: Checks

  editorMessages(): EditorMessage[] {
    const messages: EditorMessage[] = [];
    const radii = [
      this.wheelRadiusSchedule,
      this.axleRadiusSchedule,
      this.handleRadiusSchedule,
    ];
    for (const schedule of radii) {
      if (schedule.schedule.some(({ value }) => !(value >= 0))) {
        messages.push({
          level: "warning",
          text: `${schedule.description}:  less than 0 is treated as 0.`,
        });
      }
    }
    const times = [
      ...this.wheelRadiusSchedule.schedule,
      ...this.axleRadiusSchedule.schedule,
    ].map(({ time }) => time);
    if (
      times.some(
        (time) =>
          this.axleRadiusSchedule.at(time) > this.wheelRadiusSchedule.at(time),
      )
    ) {
      messages.push({
        level: "warning",
        text: "Axle Radius is bigger than Wheel Radius, so there's no wood.",
      });
    }
    return messages;
  }
}

// MARK: Registry

componentRegistry.set("Wheel", {
  create() {
    return new Wheel();
  },
  description: "A wooden wheel with an axle and a handle, which can spin.",
  howToGenerate: { type: "class", class: Wheel },
});
