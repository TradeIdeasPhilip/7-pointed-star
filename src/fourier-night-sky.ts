/**
 * Fourier Night Sky:  a {@link NightSky} whose colors follow a Fourier animation.
 *
 * A prototype, from Scratch 57 of the Shorts.  The number comes from `fourier-motion.ts`.  This file only turns it into colors.
 * The question it's here to answer:  do the moments that number picks out look like the interesting moments on the screen?
 *
 * It finds the Fourier animation by name, among its own siblings.  Good enough for a prototype, not a long term decision.
 * It reads that component's Term Groups and Step, never what was drawn.  So it can be drawn first, as a background, with no parent to coordinate.
 *
 * The constants are at the top, to tune by eye:  edit, ⌘S, look.
 * @module
 */

import { ReadOnlyRect } from "phil-lib/misc";
import {
  componentRegistry,
  displayName,
  interpolateColors,
  Showable,
  ShowableParent,
  StringScheduleInfo,
  TimedKeyframe,
} from "canvas-recorder-lib";
import type { EditorMessage } from "./editor-messages.ts";
import type { SteppedFourier } from "./fourier-panel.ts";
import { fourierMotionAt, FRAME_MS, stepMotions } from "./fourier-motion.ts";
import { NightSky } from "./night-sky.ts";

// MARK: Settings

/**
 * The sky at each size of change.  1 is normal for the step, and the neutral state.  Colors between two rows are blended.
 * In Scratch 56's last step, a typical frame is about 0.95, nothing away from a corner gets past 1.5, and the sharp corners are 3.4 to 6.6.
 *
 * The brightest row is dark on purpose.  That step has 14 corners in 3.8 s, more than 3 flashes a second over most of the screen,
 * the limit in the web's rules for photosensitive viewers (WCAG 2.3.1).
 * A change under 10% in relative luminance doesn't count as a flash.  This bottom color is 9.8%, and black is 0.
 * Avoid saturated red, which has a stricter rule.
 */
const SKY: readonly {
  readonly relative: number;
  readonly top: string;
  readonly bottom: string;
}[] = [
  { relative: 0, top: "black", bottom: "black" },
  { relative: 1, top: "black", bottom: "midnightblue" },
  { relative: 2, top: "black", bottom: "rgb(45, 30, 130)" },
  { relative: 5, top: "rgb(50, 25, 110)", bottom: "rgb(110, 50, 200)" },
];

/** A change this many times normal is a flash. */
const FLASH_FROM = 2;

/**
 * A flash fades over this long.  It always starts exactly on time.
 * A spike lasts about 9 ms, so without this a flash is one frame, and the eye sees one frame as very dim.
 * 0 to see only the frame it's in.
 */
const AFTERGLOW_MS = 150;

const TOP_COLORS: readonly TimedKeyframe<string>[] = SKY.map(
  ({ relative, top }) => ({ time: relative, value: top }),
);
const BOTTOM_COLORS: readonly TimedKeyframe<string>[] = SKY.map(
  ({ relative, bottom }) => ({ time: relative, value: bottom }),
);

// MARK: Finding the animation

/** Does this have everything `fourierMotionAt()` needs?  Star Circuit, Lazy Star Circuit and the tunneled ones do. */
function isSteppedFourier(
  component: Showable,
): component is Showable & SteppedFourier {
  const candidate = component as Partial<SteppedFourier>;
  return (
    candidate.termGroupsSchedule !== undefined &&
    candidate.stepSchedule !== undefined &&
    typeof candidate.fourierTermsAt == "function"
  );
}

// MARK: Component

/**
 * A night sky that shows how big a change a Fourier animation is making.
 *
 * Dark while the new terms mostly cancel, Night Sky's usual colors for a normal amount or when nothing is happening,
 * and a purple flash when they all agree.
 *
 * Top Color and Bottom Color are gone, since the animation decides those.  Everything else is Night Sky's.
 *
 * In the component registry as "Fourier Night Sky".
 */
export class FourierNightSky extends NightSky {
  override readonly registryKey = "Fourier Night Sky";
  /** What this is in, set by the parent. */
  parent?: ShowableParent;
  /** The Name of the Fourier animation to follow, as the component list shows it.  It has to be in the same place as this, a sibling. */
  readonly followSchedule = new StringScheduleInfo("Follow", "Full");
  override readonly schedules = [
    this.followSchedule,
    this.rectSchedule,
    this.starCountSchedule,
    this.starSizeSchedule,
    this.seedSchedule,
  ];
  constructor(
    initialValues: {
      description?: string;
      follow?: string | readonly TimedKeyframe<string>[];
      rect?: ReadOnlyRect | readonly TimedKeyframe<ReadOnlyRect>[];
      starCount?: number | readonly TimedKeyframe<number>[];
      starSize?: number | readonly TimedKeyframe<number>[];
      seed?: string | readonly TimedKeyframe<string>[];
    } = {},
  ) {
    super({
      ...initialValues,
      description: initialValues.description ?? "Fourier Night Sky",
    });
    if (initialValues.follow !== undefined)
      this.followSchedule.set(initialValues.follow);
  }

  /** Every Fourier animation beside this one. */
  #candidates() {
    // A parent is always a component, but the library's type for it doesn't say so.
    const siblings = (this.parent as Showable | undefined)?.children ?? [];
    return siblings.map(({ child }) => child).filter(isSteppedFourier);
  }

  /** The animation to follow.  Looked up every time, since a load or an undo makes new components. */
  #followed(timeInMs: number) {
    const name = this.followSchedule.at(timeInMs);
    return this.#candidates().find(
      (candidate) => displayName(candidate) == name,
    );
  }

  /**
   * The number to show:  1 is normal, and neutral.  See {@link FourierMotion.relative}.
   * This is where the afterglow is added.
   */
  relativeAt(timeInMs: number): number {
    const followed = this.#followed(timeInMs);
    if (!followed) {
      return 1;
    }
    let result = fourierMotionAt(followed, timeInMs)?.relative ?? 1;
    for (let age = FRAME_MS; age < AFTERGLOW_MS; age += FRAME_MS) {
      const earlier = fourierMotionAt(followed, timeInMs - age)?.relative ?? 1;
      if (earlier >= FLASH_FROM) {
        result = Math.max(result, earlier * (1 - age / AFTERGLOW_MS));
      }
    }
    return result;
  }

  protected override colorsAt(timeInMs: number) {
    const relative = this.relativeAt(timeInMs);
    // These interpolate between keyframes.  Here a keyframe's "time" is the size of the change.
    return {
      topColor: interpolateColors(relative, TOP_COLORS),
      bottomColor: interpolateColors(relative, BOTTOM_COLORS),
    };
  }

  /** Is it following something?  And for each step with a change to show, how big its biggest change is. */
  editorMessages(): EditorMessage[] {
    const candidates = this.#candidates();
    const messages: EditorMessage[] = [];
    for (const { time, value: name } of this.followSchedule.schedule) {
      const matches = candidates.filter(
        (candidate) => displayName(candidate) == name,
      );
      if (matches.length == 0) {
        const names = candidates.map(
          (candidate) => `"${displayName(candidate)}"`,
        );
        messages.push({
          level: "error",
          text:
            `Follow:  no Fourier animation named "${name}" beside this.  ` +
            (names.length == 0
              ? "There aren't any."
              : `Try ${names.join(" or ")}.`),
        });
        continue;
      }
      messages.push(
        matches.length == 1
          ? { level: "ok", text: `Following "${name}"` }
          : {
              level: "warning",
              text: `${matches.length} are named "${name}".  Following the first.`,
            },
      );
      const [followed] = matches;
      const terms = followed.fourierTermsAt(time);
      const termGroups = followed.termGroupsSchedule.schedule;
      // With several keyframes, like Scratch 56's Diffs, each is a step or two, and the list would be too long to read.
      if (typeof terms != "string" && termGroups.length == 1) {
        stepMotions(terms, termGroups[0].value).forEach((step, index) => {
          if (!step.isNeutral) {
            const biggest = step.largest(0, 1)! / step.normal;
            messages.push({
              level: "note",
              text: `Step ${index} → ${index + 1}:  ${step.terms.length} terms, up to ${biggest.toFixed(1)} × normal`,
            });
          }
        });
      }
    }
    return messages;
  }
}

// MARK: Registry

componentRegistry.set("Fourier Night Sky", {
  create() {
    return new FourierNightSky();
  },
  description:
    "A Night Sky whose colors follow a Fourier animation beside it:  dark when the new terms cancel, a flash when they all agree.",
  howToGenerate: { type: "class", class: FourierNightSky },
});
