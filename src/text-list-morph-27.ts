import {
  componentRegistry,
  DurationAgnosticComponent,
  TimedKeyframe,
  PointScheduleInfo,
  ShowOptions,
  parseTermGroups,
} from "canvas-recorder-lib";
import { makeLineFont } from "canvas-recorder-lib/src/glib/line-font";
import { myRainbow } from "canvas-recorder-lib/src/glib/my-rainbow";
import { ParagraphLayout } from "canvas-recorder-lib/src/glib/paragraph-layout";
import { PathShape, Point } from "canvas-recorder-lib/src/glib/path-shape";
import { PathShapeSplitter } from "canvas-recorder-lib/src/glib/path-shape-splitter";
import {
  fixCorners,
  matchShapes,
} from "canvas-recorder-lib/src/morph-animation";
import { lerp, makeBoundedLinear } from "phil-lib/misc";

// This was unceremoniously cloned from text-list-morph-27.
// At some point it needs to become a configurable component.
// I'm not sure what I want, yet, so this is just another prototype.

console.log(
  parseTermGroups(
    "1000-1023,950-999,900-949, 750-899, 600-749, 300-599, 100-299, 40-99, 1, 2, 3, 4, 5-9, 10-19, 20-39, 0",
  ),
);
// let soFar =0;
// temp1.map(x => x.length).map(x => { soFar +=x; return soFar})
const termCounts = [
  24, 74, 124, 274, 424, 724, 924, 984, 985, 986, 987, 988, 993, 1003, 1023,
  1024,
];

/**
 * How long to hold a fixed image.
 * Note that this item holds its image while the main Fourier animation is moving to the next state.
 */
const pauseTime = 5000;
/**
 * How long to spend morphing to the next image.
 * Not that this item morphs while the main Fourier animation is paused.
 */
const actionTime = 500;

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
const shapes = termCounts.map((termCount) => {
  return ParagraphLayout.singlePathShape({
    font,
    text: termCount.toString(),
    // Default left justified so I can write "Number of term = " followed by this.
  });
});

/**
 * Each of these will morph from one shape to the next.
 * "progress" means a value from 0 to 1, as it always does.
 *
 * There is an implicit empty shape that gets converted into the first shape.
 * `actions[n](1)` will create `shapes[n+1]`.
 * `actions[n](0)` will create `shapes[n]`.
 * `actions[n](0.5)` will create something between `shapes[n]` and `shapes[n+1]`.
 */
const actions: ((progress: number) => PathShape)[] = shapes.map(
  (startValue, index) => {
    const endValue  = shapes[index + 1];
    if (endValue === undefined) {
      // This could be done better
      return (progress: number) => startValue;
    } else {
      return matchShapes(fixCorners(startValue), fixCorners(endValue));
    }
  },
);

/**
 * What to display at a given time.
 * @param index This is an index into {@link actions}.
 * 0 means the transition from the first shape to the second shape.
 * @param progress How far into the transition we are.
 * 0 means to display shapes[index] unmodified.
 * @returns What do display at the requested time.
 */
function makePathShape(index: number, progress: number): PathShape {
  if (
    index < 0 ||
    index > actions.length ||
    (index == actions.length && progress > 0)
  ) {
    return PathShape.EMPTY;
  } else if (index == actions.length) {
    return shapes.at(-1)!;
  } else {
    return actions[index](progress);
  }
}

const period = actionTime + pauseTime;
/**
 * The input is the position within the period, 0 for the beginning, `period` for the end.
 * The output is how much the shape should morph, 0 to 1.
 * We add a long pase at the beginning of each period where we hold the morphing progress at 0.
 * Then it quickly and linearly advances at the end.
 */
const progressWithinPeriod = makeBoundedLinear(pauseTime, 0, period, 1);
function fromTimeInMs(timeInMs: number) {
  const index = Math.floor(timeInMs / period);
  const progress = progressWithinPeriod(timeInMs % period);
  return { index, progress };
}

/**
 * A local component that displays the current state of the symmetry on the screen.
 * The display morphs between different values to highlight changes in progress.
 */
export class TextListMorph27 extends DurationAgnosticComponent {
  // Typed as a string, not the literal, so a subclass can have its own key.  The value is the same.
  readonly registryKey: string = "Text List Morph 27";
  readonly positionSchedule = new PointScheduleInfo("Position", { x: 0, y: 0 });
  override show(options: ShowOptions): void {
    const { timeInMs, context } = options;
    const position = this.positionSchedule.at(timeInMs);
    const { index, progress } = fromTimeInMs(options.timeInMs);
    const pathShape = makePathShape(index, progress).translate(
      position.x,
      position.y,
    );
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = font.strokeWidth;
    context.strokeStyle = myRainbow.green;
    context.stroke(pathShape.canvasPath);
  }
  constructor(
    initialValues: {
      description?: string;
      position?: Point | readonly TimedKeyframe<Point>[];
    } = {},
  ) {
    super(initialValues.description ?? "Text List Morph 27");
    if (initialValues.position !== undefined)
      this.positionSchedule.set(initialValues.position);
    this.schedules.push(this.positionSchedule);
  }
}

// MARK: Registry

componentRegistry.set("Text List Morph 27", {
  create() {
    return new TextListMorph27();
  },
  description:
    "A quick and dirty way to morph between different strings.  " +
    "A lot is currently hard coded.  " +
    "This is currently aimed at scratch 27 in the shorts project.",
  howToGenerate: { type: "class", class: TextListMorph27 },
});
