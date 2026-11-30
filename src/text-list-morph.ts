import {
  componentRegistry,
  DurationAgnosticComponent,
  TimedKeyframe,
  NumberScheduleInfo,
  PointScheduleInfo,
  ShowOptions,
} from "canvas-recorder-lib";
import { makeLineFont } from "canvas-recorder-lib/src/glib/line-font";
import { ParagraphLayout } from "canvas-recorder-lib/src/glib/paragraph-layout";
import { PathShape, Point } from "canvas-recorder-lib/src/glib/path-shape";
import { PathShapeSplitter } from "canvas-recorder-lib/src/glib/path-shape-splitter";
import {
  fixCorners,
  matchShapes,
} from "canvas-recorder-lib/src/morph-animation";
// import { DurationAgnosticComponent } from "canvas-recorder-lib";
// What is the difference between 👆 and 👇?
// import { DurationAgnosticComponent } from "canvas-recorder-lib/src/slide-components/duration-agnostic";

// I shouldn't have to keep rewriting this.
// Elsewhere I discussed a general morph operation that would take two components as inputs.
// It would be smart enough to handle two multi text components, among other inputs.
// That's the most general approach.
// Maybe it's simpler.
// In this example I'm trying to keep most of the settings the same.
// If I drag the component, it should drag all of the stages to the new position.
// They should be locked together; I shouldn't have to drag each one separately.
// What if the multi text and the text spans were smarter about interpolation?
// If I ask it to interpolate between one string and another, it should do the morph that I'm doing here.
// If I want any other changes, like the color or the position, I can just create schedules for those properties, too.
// That doesn't cover everything, but it might make a common case very simple.
// TODO find the new markdown file that describes generic morphing in canvas-recorder-lib and add a reference to this comment.
// It is currently called https://github.com/TradeIdeasPhilip/canvas-recorder-lib/blob/2243303324a461437c227426d1fa31e99a69b5ff/development-plans/bridges.md#L4
// with plans to rename it.

/**
 * The symmetries shown on screen.
 */
const text = ["∞", "8", "4", "1", "7"];
/**
 * I hand tweaked this to fit on the screen.
 */
const font = makeLineFont(1);
/**
 * Convert each into a PathShape once.
 *
 * I chose the width off the top of my head to make sure all of the items were
 * centered relative to each other.
 * By default the width will grow to meet the size of each item,
 * centering lines within the item,
 * but in this case each item is only one line long so that would be a noop.
 */
const shapes = text.map((value) => {
  return ParagraphLayout.singlePathShape({
    font,
    text: value,
    alignment: "center",
    width: 2,
  });
});

/**
 * Each of these will morph from one shape to the next.
 * "progress" means a value from 0 to 1, as it always does.
 *
 * There is an implicit empty shape that gets converted into the first shape.
 * `actions[n](1)` will create `shapes[n]`.
 * `actions[n](0)` will create `shapes[n-1]`.
 * `actions[n](0.5)` will create something between `shapes[n-1]` and `shapes[n]`.
 */
const actions: ((progress: number) => PathShape)[] = shapes.map(
  (endValue, index) => {
    const startValue = shapes[index - 1];
    if (startValue === undefined) {
      const splitter = PathShapeSplitter.create(endValue);
      return (progress: number) => splitter.trim(0, progress * splitter.length);
    } else {
      return matchShapes(fixCorners(startValue), fixCorners(endValue));
    }
  },
);

/**
 * What to display at a given time.
 * @param globalProgress A number n.p means to select the nth action as pass 0.p as the *local* "progress".
 * This is a common way to group multiple actions.
 * A schedule property will map milliseconds into these values.
 * @returns What do display at the requested time.
 */
function makePathShape(globalProgress: number): PathShape {
  if (globalProgress < 0 || globalProgress > actions.length) {
    return PathShape.EMPTY;
  } else if (globalProgress == actions.length) {
    return shapes.at(-1)!;
  } else {
    const index = Math.floor(globalProgress);
    const progress = globalProgress - index;
    return actions[index](progress);
  }
}

/**
 * A local component that displays the current state of the symmetry on the screen.
 * The display morphs between different values to highlight changes in progress.
 */
export class TextListMorph extends DurationAgnosticComponent {
  // Typed as a string, not the literal, so a subclass can have its own key.  The value is the same.
  readonly registryKey: string = "Text List Morph";
  readonly progressSchedule = new NumberScheduleInfo("Progress", [
    { time: 0, value: 0 },
    { time: 10000, value: 1 },
    { time: 20000, value: 2 },
  ]);
  readonly positionSchedule = new PointScheduleInfo("Position", { x: 0, y: 0 });
  override show(options: ShowOptions): void {
    const { timeInMs, context } = options;
    const globalProgress = this.progressSchedule.at(timeInMs);
    const position = this.positionSchedule.at(timeInMs);
    const pathShape = makePathShape(globalProgress).translate(
      position.x,
      position.y,
    );
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = font.strokeWidth;
    context.strokeStyle = "white";
    context.stroke(pathShape.canvasPath);
  }
  constructor(
    initialValues: {
      description?: string;
      progress?: number | readonly TimedKeyframe<number>[];
      position?: Point | readonly TimedKeyframe<Point>[];
    } = {},
  ) {
    super(initialValues.description ?? "Text List Morph");
    if (initialValues.progress !== undefined)
      this.progressSchedule.set(initialValues.progress);
    if (initialValues.position !== undefined)
      this.positionSchedule.set(initialValues.position);
    this.schedules.push(this.progressSchedule, this.positionSchedule);
  }
}

// MARK: Registry

componentRegistry.set("Text List Morph", {
  create() {
    return new TextListMorph();
  },
  description:
    "A quick and dirty way to morph between different strings.  " +
    "A lot is currently hard coded.",
  howToGenerate: { type: "class", class: TextListMorph },
});
