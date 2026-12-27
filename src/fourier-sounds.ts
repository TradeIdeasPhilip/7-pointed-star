/**
 * Sounds for Star Circuits:  a box of crayons.  A prototype, quick and dirty on purpose.
 *
 * Sound is added after the fact, by a script, never by the components.  The usual way, in `quick-and-dirty.ts`:
 * ```ts
 * async function scratch35Sounds(scene: Showable, force: boolean) {
 *   const [top] = dump({ from: scene, name: "Top Fourier", className: StarCircuit, assertMin: 1, assertMax: 1 });
 *   return [await fourierSounds(top, onTurns(arpeggio(SAMPLES.marimba)), { chapter: scene, force })];
 * }
 * soundButtons({ video: "shorts", chapter: "Scratch 35" }, scratch35Sounds);
 * ```
 * On the console, with a Star Circuit selected:  `philDebug.qd_sounds.events()`, `philDebug.qd_sounds.play(philDebug.qd_sounds.kit.bells)`,
 * `philDebug.qd_sounds.clear()`.
 *
 * **When.**  Each term a step adds turns `|f|` times during that step.
 * A front sweeps along the curve's `t`, from `-r` to `1 + r` as the step goes from 0 to 1, with `r = 0.2 / |f|` for the step's first term (`getFrameRules()` in `colored-fourier.ts`).
 * Turn `k` ends when the front reaches `t = k / |f|`.  That's when a hit plays:  the end of each turn, "the end of the slot".
 * The times come from Step itself, so the sounds speed up and slow down with its easing, as the picture does.  Phase is ignored.  Frequency 0 is skipped.
 *
 * **Which way.**  f > 0 turns clockwise on screen, the same way as 0 → 1 (y points down).
 * {@link settings}`.downWhen` picks the terms that get a voice's "down" version.  The author's choice:  f > 0 goes down.
 *
 * **Files.**  Each sound is a WAV file in the folder the voice-overs go to, named for the video, maybe the chapter, and the sound:
 * `7-pointed-star-shorts Scratch 36 Top Fourier.wav` ({@link soundFileName}).  It loads after a reload like a voiceover:  ⚠ until 🔓.
 * {@link soundFile} makes a file only if it's missing, or when forced.  So a script runs only when you want a new sound:  from a button ({@link soundButtons}).
 * Writing asks for permission once per session, and that needs a click.
 *
 * **Clips.**  Making a file and placing its clip are separate.  {@link placeSound} places a clip only if the chapter has none for that file yet.
 * After that the clip is yours, like a voiceover:  move it, trim it, copy it, delete it.  Remaking the file keeps the clips.
 * Until 2026-12-12 the sounds lived only in memory, under `generated:` URLs (library-issues item 48).  {@link placeSound} moves such a clip to its file, keeping its timing.
 *
 * **Mono.**  Everything in the library is mono, live and saved (library-issues item 47), so there's no panning yet.
 *
 * **Samples** are in `public/sounds/`, CC0, from VCSL.  See `public/sounds/README.md` for each one's source, pitch and on-screen credit.
 *
 * **Later crayons,** not built:
 * - The star as a timbre:  a `PeriodicWave` made from the circuit's own terms.
 * - For the lowest frequencies, follow the term itself, phase included:  pan by x and filter by y.  Waits on stereo, item 47.
 * @module
 */

import {
  displayName,
  type NumberScheduleInfo,
  orderTerms,
  parseTermGroups,
  type Showable,
  type SoundClip,
} from "canvas-recorder-lib";
import {
  SAMPLE_RATE,
  type Soundtrack,
} from "canvas-recorder-lib/dev/soundtrack";
import {
  canWrite,
  rememberedFolder,
} from "canvas-recorder-lib/dev/voice/folder";
import { addLocalFile } from "canvas-recorder-lib/src/local-files";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { initializedArray, sum } from "phil-lib/misc";
import { type CapOptions, planCapped } from "./capped-terms";
import {
  type MotionNote,
  type MotionOptions,
  motionCurve,
  planMotion,
} from "./motion-curve";
import { root, saveOutsideChanges } from "./console-support";
import { addButtons, type Target, videoKey } from "./quick-and-dirty-support";
import { StarCircuit } from "./star-circuit";

// MARK: Settings

/**
 * Change these freely.  `philDebug.qd_sounds.settings` on the console is this same object.
 */
export const settings = {
  /**
   * A term with all of the amplitude would play at this volume.  Each term gets this × √share.
   * The mixer adds every clip, the voiceover included, and clips at ±1.
   */
  masterGain: 0.5,
  /** Terms with less of the total amplitude than this make no sound.  0.001 is 0.1%. */
  minShare: 0.001,
  /** {@link auto} hums instead of hitting when a term turns faster than this, in turns per second. */
  humFromTurnsPerSecond: 15,
  /** The hum is the turn rate, this many octaves up.  Phones play almost nothing below about 150 Hz. */
  humOctaves: 2,
  /**
   * A hit dies away with a time constant of this share of the time to the next hit, so fast hits don't smear.
   * ⅓ leaves 5% when the next one starts.  The last hit of each term rings out.
   */
  decayShare: 1 / 3,
  /** How long a render runs past the end of the last step, so the long sounds can ring. */
  tailMs: 4000,
  /** Which terms get the "down" version of a voice with a direction. */
  downWhen: (frequency: number) => frequency > 0,
};

/** The samples in `public/sounds/`.  Pitches are what they sound, measured.  See `public/sounds/README.md`. */
export const SAMPLES = {
  bassDrum: "./sounds/bass-drum.flac",
  crashCymbal: "./sounds/crash-cymbal.flac",
  fingerCymbals: "./sounds/finger-cymbals.flac",
  /** C6, 1046.5 Hz. */
  glockenspiel: "./sounds/glockenspiel-c6.flac",
  gong: "./sounds/gong.flac",
  /** C5, 523.25 Hz. */
  marimba: "./sounds/marimba-c5.flac",
  triangle: "./sounds/triangle.flac",
  /** A5, 880 Hz. */
  tubularBell: "./sounds/tubular-bell-a5.flac",
  woodblock: "./sounds/woodblock.flac",
} as const;

// MARK: When the terms turn

/** One term that one step adds, and when it turns. */
export type TermEvent = {
  /** Which step adds it.  0 is the step from a dot to the first group. */
  readonly step: number;
  /** Its number in Term Groups:  0 is the largest. */
  readonly rank: number;
  readonly frequency: number;
  /** Its share of the total amplitude, 0 to 1, as in the step panel. */
  readonly share: number;
  readonly phase: number;
  /** `|frequency|`:  how many times it turns in its step. */
  readonly turns: number;
  /** Play the "down" version of a voice with a direction.  See {@link settings}`.downWhen`. */
  readonly down: boolean;
  /** When the step starts and ends, in the circuit's own ms.  The turns are a little inside that. */
  readonly stepStartMs: number;
  readonly stepEndMs: number;
  /**
   * When the term is `x` turns in, in the circuit's own ms.
   * 0 is the start of its first turn, and {@link turns} is the end of its last.  Fractions work.
   */
  msAtTurn(x: number): number;
  /**
   * `getFrameRules()`'s r, the same for every term of a step:  how much of `t` changes at once, on each side of the center of the change.
   * The center goes from -r to 1 + r.  It's at `t` = `x / turns` when the term is `x` turns in.
   */
  readonly sweepHalfWidth: number;
};

/**
 * When Step first passes `value` on its way up:  the first rising stretch between two keyframes that crosses it.
 * Bisection, so any easing works, as long as it doesn't go back on itself.
 * @param leaving At a value Step holds for a while, the moment it leaves, not the moment it arrives.  For the start of a step.
 * @returns undefined if Step never gets there going up.
 */
function whenStepReaches(
  schedule: NumberScheduleInfo,
  value: number,
  leaving = false,
): number | undefined {
  const keyframes = [...schedule.schedule].sort((a, b) => a.time - b.time);
  for (let i = 0; i + 1 < keyframes.length; i++) {
    const from = keyframes[i]!;
    const to = keyframes[i + 1]!;
    if (!(to.time > from.time && to.value > from.value)) {
      continue;
    }
    const inside = leaving
      ? from.value <= value && value < to.value
      : from.value < value && value <= to.value;
    if (!inside) {
      continue;
    }
    if (from.value == value) {
      return from.time;
    }
    if (to.value == value) {
      return to.time;
    }
    let low = from.time;
    let high = to.time;
    for (let j = 0; j < 50; j++) {
      const middle = (low + high) / 2;
      if (schedule.at(middle) >= value) {
        high = middle;
      } else {
        low = middle;
      }
    }
    return high;
  }
  return undefined;
}

/**
 * Every term the circuit's steps add, with when it turns.  In the order Step adds them.
 * Uses Circuit and Term Groups at 0 ms.  Skips frequency 0, and steps Step never takes.
 * @param termGroups Which terms each step adds, by rank, in place of the circuit's Term Groups.
 * Step still comes from the circuit.  A term listed in two steps plays in both.
 * @throws If the circuit doesn't parse.
 */
export function termEvents(
  circuit: StarCircuit,
  termGroups?: readonly (readonly number[])[],
): TermEvent[] {
  const terms = circuit.fourierTermsAt(0);
  if (typeof terms == "string") {
    throw new Error(`${displayName(circuit)}:  ${terms}`);
  }
  const total = sum(terms.map((term) => term.amplitude));
  const { terms: ordered, keyframes } = orderTerms(
    terms,
    parseTermGroups(circuit.termGroupsSchedule.at(0), terms.length).groups,
  );
  /** The terms each step adds.  As drawn:  `orderTerms()` removed any term an earlier step added. */
  let steps = keyframes
    .slice(1)
    .map((end, step) => ordered.slice(keyframes[step], end));
  if (termGroups) {
    // One group at a time, so a term can be in more than one step.
    steps = termGroups.map((group) => orderTerms(terms, [group]).terms);
  }
  const stepSchedule = circuit.stepSchedule;
  const result: TermEvent[] = [];
  for (let step = 0; step < steps.length; step++) {
    const added = steps[step];
    if (added.length == 0) {
      continue;
    }
    const stepStartMs = whenStepReaches(stepSchedule, step, true);
    const stepEndMs = whenStepReaches(stepSchedule, step + 1);
    if (stepStartMs === undefined || stepEndMs === undefined) {
      continue;
    }
    // As in getFrameRules():  the step's first term sets how wide the front is.
    const r = 0.2 / (Math.abs(added[0].frequency) || 1);
    for (const term of added) {
      const turns = Math.abs(term.frequency);
      if (turns == 0) {
        continue;
      }
      result.push({
        step,
        // orderTerms() returns the same objects, only reordered.
        rank: terms.indexOf(term),
        frequency: term.frequency,
        share: term.amplitude / total,
        phase: term.phase,
        turns,
        down: settings.downWhen(term.frequency),
        stepStartMs,
        stepEndMs,
        msAtTurn(x) {
          // Always strictly between step and step + 1, so a hold at either end can't confuse it.
          const progress = (x / turns + r) / (1 + 2 * r);
          return whenStepReaches(stepSchedule, step + progress) ?? stepEndMs;
        },
        sweepHalfWidth: r,
      });
    }
  }
  return result;
}

/** One row of `philDebug.qd_sounds.events()`. */
function eventRow(event: TermEvent) {
  const start = event.msAtTurn(0);
  const end = event.msAtTurn(event.turns);
  return {
    step: event.step,
    rank: event.rank,
    frequency: event.frequency,
    share: Number(event.share.toFixed(4)),
    "start ms": Math.round(start),
    "end ms": Math.round(end),
    "turns / s": Number(((event.turns / (end - start)) * 1000).toFixed(1)),
    direction: event.down ? "down" : "up",
  };
}

// MARK: Clips

/** Every clip these scripts add starts its notes with this, so {@link clearSounds} can find it. */
const MARKER = "♪ fourier-sounds";

function noteFor(label: string) {
  return `${MARKER} ${label}`;
}

function isOurs(clip: SoundClip, label?: string) {
  return label === undefined
    ? (clip.notes?.startsWith(MARKER) ?? false)
    : clip.notes === noteFor(label);
}

/** For comparing clips, whatever order their keys were saved in. */
function clipKey(clip: SoundClip) {
  return JSON.stringify([
    clip.source,
    clip.startMsIntoScene,
    clip.startMsIntoClip,
    clip.lengthMs,
    clip.notes,
  ]);
}

/** Tell the Visual Editor:  play the new clips, and save. */
function soundsChanged() {
  philDebug.VisualEditor?.refreshGUI("sound");
  saveOutsideChanges();
}

/** `from` and everything under it. */
function allUnder(from: Showable): Showable[] {
  const result: Showable[] = [];
  const walk = (item: Showable) => {
    result.push(item);
    item.children?.forEach(({ child }) => walk(child));
  };
  walk(from);
  return result;
}

/** Where {@link placeSound} puts a new clip, and where it looks for an old one. */
export type Placement = {
  /** Shown on the timeline, after "♪ fourier-sounds".  Usually the sound's name. */
  readonly label: string;
  /** Look for a clip of this file anywhere in here, not only on the owner:  it may have been moved or copied.  Usually the chapter. */
  readonly chapter?: Showable;
  readonly startMsIntoScene?: number;
  readonly startMsIntoClip?: number;
};

/**
 * Put a clip of `url` on `owner`, the first time only.
 * If any clip in the chapter already plays this file, nothing changes:  that clip is yours to move, trim, copy or delete, like a voiceover.
 *
 * One exception, for sounds made before 2026-12-12:  a clip of ours on `owner` that plays a `generated:` URL gets this file instead, and keeps its timing.
 * @returns What it did, for the console.
 */
export function placeSound(
  owner: Showable,
  url: string,
  placement: Placement,
): "placed" | "already placed" | "moved from memory to the file" {
  const where = allUnder(placement.chapter ?? owner);
  if (
    where.some((item) => item.soundClips?.some((clip) => clip.source == url))
  ) {
    return "already placed";
  }
  const notes = noteFor(placement.label);
  const old = owner.soundClips?.find(
    (clip) => isOurs(clip) && clip.source.startsWith("generated:"),
  );
  if (old) {
    old.source = url;
    old.notes = notes;
    soundsChanged();
    return "moved from memory to the file";
  }
  const clip: SoundClip = {
    source: url,
    startMsIntoScene: placement.startMsIntoScene ?? 0,
    notes,
  };
  if (placement.startMsIntoClip) {
    clip.startMsIntoClip = placement.startMsIntoClip;
  }
  (owner.soundClips ??= []).push(clip);
  soundsChanged();
  return "placed";
}

/**
 * Replace the clips with this label on `owner`.  Other clips, the voiceover included, stay.
 * For {@link sampleClips}, whose clips play the samples in `public/sounds/`.  The script is the master of their timing.
 * When nothing changed, nothing is saved.
 * @returns true if something changed, and was saved.
 */
export function setSounds(
  owner: Showable,
  label: string,
  clips: readonly SoundClip[],
): boolean {
  const existing = owner.soundClips ?? [];
  const fresh = clips.map((clip) => ({ ...clip, notes: noteFor(label) }));
  const before = existing.filter((clip) => isOurs(clip, label)).map(clipKey);
  if (JSON.stringify(before) == JSON.stringify(fresh.map(clipKey))) {
    return false;
  }
  const kept = existing.filter((clip) => !isOurs(clip, label));
  owner.soundClips ??= [];
  // In place, as the library does:  the editor may be holding this array.
  owner.soundClips.splice(0, Infinity, ...kept, ...fresh);
  soundsChanged();
  return true;
}

/**
 * Remove every clip these scripts added, anywhere under `from`.  Hand-placed clips and the voiceover stay.
 * The files stay in the voice folder.  Delete them in the Finder.
 * @param from By default, the chapter chosen in the Edit list.
 * @returns How many clips it removed.
 */
export function clearSounds(from: Showable = root()): number {
  let count = 0;
  function walk(item: Showable) {
    const clips = item.soundClips;
    if (clips) {
      const kept = clips.filter((clip) => !isOurs(clip));
      if (kept.length != clips.length) {
        count += clips.length - kept.length;
        clips.splice(0, Infinity, ...kept);
      }
    }
    item.children?.forEach(({ child }) => walk(child));
  }
  walk(from);
  if (count > 0) {
    soundsChanged();
  }
  console.log(
    `clearSounds():  removed ${count} clips from ${displayName(from)}.`,
  );
  return count;
}

// MARK: Rendering

/** The live soundtrack, which plays the clips.  Its `provide()` hands it a file's samples, so it doesn't read the file back. */
function soundtrack(): Soundtrack {
  const result: Soundtrack | undefined = philDebug.soundtrack;
  if (!result) {
    throw new Error("No soundtrack yet:  open the Visual Editor first.");
  }
  return result;
}

/** Where an {@link Instrument} plays, and how. */
export type RenderTarget = {
  readonly context: BaseAudioContext;
  /** Connect everything here. */
  readonly out: AudioNode;
  /** Multiplies every voice's pitch.  2 is an octave up.  See {@link octave}. */
  readonly pitch: number;
  /** Multiplies every voice's volume.  See {@link louder}. */
  readonly volume: number;
  /**
   * The sound's file name.  A seed for anything random, like where {@link noiseBins} starts in its noise,
   * so two files of the same circuit, playing at the same time, don't play the same noise.
   */
  readonly name: string;
};

/**
 * Make a sound offline, faster than real time:  mono, at the library's sample rate.
 * @param name For a warning.
 * @param draw Sets up the nodes.  Times are seconds from the start of the sound.
 */
export async function render(
  name: string,
  lengthMs: number,
  draw: (context: BaseAudioContext, out: AudioNode) => void | Promise<void>,
): Promise<AudioBuffer> {
  const context = new OfflineAudioContext({
    numberOfChannels: 1,
    length: Math.max(1, Math.ceil((lengthMs / 1000) * SAMPLE_RATE)),
    sampleRate: SAMPLE_RATE,
  });
  const out = context.createGain();
  out.connect(context.destination);
  await draw(context, out);
  const buffer = await context.startRendering();
  const samples = buffer.getChannelData(0);
  let peak = 0;
  for (const sample of samples) {
    peak = Math.max(peak, Math.abs(sample));
  }
  if (peak > 1) {
    console.warn(
      `render("${name}"):  the peak is ${peak.toFixed(2)}, over 1, so it will clip.  Lower settings.masterGain.`,
    );
  }
  return buffer;
}

/** Decoded samples, by URL.  Kept for the life of the page. */
const decodedSamples = new Map<string, Promise<AudioBuffer>>();
let decoder: OfflineAudioContext | undefined;

/** Read and decode a sound file once, at the library's sample rate. */
export function loadSample(url: string): Promise<AudioBuffer> {
  return decodedSamples.getOrInsertComputed(url, async () => {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`${url}:  ${response.status} ${response.statusText}`);
    }
    decoder ??= new OfflineAudioContext({
      length: 1,
      sampleRate: SAMPLE_RATE,
    });
    return decoder.decodeAudioData(await response.arrayBuffer());
  });
}

/** Two seconds of white noise, the same every time, so the same settings make the same samples. */
let noise: AudioBuffer | undefined;
function noiseBuffer(): AudioBuffer {
  if (!noise) {
    noise = new AudioBuffer({
      length: 2 * SAMPLE_RATE,
      sampleRate: SAMPLE_RATE,
    });
    const data = noise.getChannelData(0);
    // mulberry32
    let seed = 0x7f4a7c15;
    for (let i = 0; i < data.length; i++) {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      data[i] = (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
    }
  }
  return noise;
}

// MARK: Files

/**
 * The folder the voice-overs go to, chosen in the voice panel (🎙 Record, Change…), with permission to write.
 * Asking for permission needs a click, so call this first in a button's script, before anything slow.  Once allowed, it doesn't ask again this session.
 */
export async function soundFolder(): Promise<FileSystemDirectoryHandle> {
  const folder = await rememberedFolder();
  if (!folder) {
    throw new Error(
      "No folder for sounds yet.  Choose one in the voice panel (🎙 Record, Change…):  the sounds go with the voice-overs.",
    );
  }
  let allowed = false;
  try {
    allowed = await canWrite(folder, true);
  } catch {
    // Usually "user activation is required":  not from a click.
  }
  if (!allowed) {
    throw new Error(
      `Not allowed to write to the folder "${folder.name}".  Press a sound button, and allow it.`,
    );
  }
  return folder;
}

/** The parts of a sound file's name.  The video's name always comes first. */
export type SoundFileName = {
  /** The last part, like "Top Fourier". */
  readonly name: string;
  /**
   * Usually the chapter the script was given.  Its name goes in the file's name, so a script copied to another chapter makes its own files.
   * Leave it out for a sound that several chapters share.
   */
  readonly chapter?: Showable;
};

/** Like `7-pointed-star-shorts Scratch 36 Top Fourier.wav`.  No `\ / : * ? " < > |`, as the voice recorder does. */
export function soundFileName({ name, chapter }: SoundFileName): string {
  const parts = [videoKey(), chapter && displayName(chapter), name].filter(
    (part) => part,
  );
  return `${parts.join(" ").replace(/[\\/:*?"<>|]/g, "-")}.wav`;
}

/**
 * A sound file in the voice folder:  made by `make()` if it's missing, or if `force`.  Otherwise the file is kept, and `make()` never runs.
 * Either way it's on the library's list of local files, so a clip can play it.  A new file goes straight to the soundtrack, so it plays at once,
 * even one that replaced an older file of the same name.
 * @returns Its URL, `local:<file name>`, and whether it was made just now.
 */
export async function soundFile(
  fileName: string,
  force: boolean,
  make: () => Promise<AudioBuffer>,
): Promise<{ url: string; made: boolean }> {
  const folder = await soundFolder();
  if (!force) {
    let existing: FileSystemFileHandle | undefined;
    try {
      existing = await folder.getFileHandle(fileName);
    } catch (error) {
      if (!(error instanceof DOMException && error.name == "NotFoundError")) {
        throw error;
      }
    }
    if (existing) {
      const url = await addLocalFile(existing);
      if (soundtrack().failure(url) !== undefined) {
        // It may have been ⚠ for want of permission, which the folder has now.  The same as 🔓 does.
        soundtrack().forgetFailures();
      }
      return { url, made: false };
    }
  }
  const buffer = await make();
  const handle = await folder.getFileHandle(fileName, { create: true });
  await writeWav(handle, buffer);
  const url = await addLocalFile(handle);
  soundtrack().provide(url, buffer);
  return { url, made: true };
}

/**
 * A 32-bit float, mono WAV at the library's sample rate, like a voiceover take.
 * The browser writes to a copy, and replaces the file only at `close()`, so a failure leaves the old file.
 */
async function writeWav(handle: FileSystemFileHandle, buffer: AudioBuffer) {
  const samples = buffer.getChannelData(0);
  const stream = await handle.createWritable();
  try {
    await stream.write(wavHeader(samples.length));
    // Little-endian, as WAV wants, on every machine this runs on.
    await stream.write(samples);
    await stream.close();
  } catch (error) {
    await stream.abort().catch(() => {});
    throw error;
  }
}

/**
 * The header for a 32-bit float, mono WAV file with this many samples.  58 bytes.
 * A copy of `wavHeader()` in the library's `dev/voice/voice-recorder.ts`, which isn't exported (library-issues item 51).
 */
function wavHeader(frames: number): ArrayBuffer {
  const dataBytes = frames * 4;
  const header = new DataView(new ArrayBuffer(58));
  const text = (at: number, value: string) =>
    [...value].forEach((c, i) => header.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  header.setUint32(4, 50 + dataBytes, true);
  text(8, "WAVE");
  text(12, "fmt ");
  header.setUint32(16, 18, true);
  // 3 is IEEE float.
  header.setUint16(20, 3, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, SAMPLE_RATE, true);
  header.setUint32(28, SAMPLE_RATE * 4, true);
  header.setUint16(32, 4, true);
  header.setUint16(34, 32, true);
  header.setUint16(36, 0, true);
  text(38, "fact");
  header.setUint32(42, 4, true);
  header.setUint32(46, frames, true);
  text(50, "data");
  header.setUint32(54, dataBytes, true);
  return header.buffer;
}

// MARK: Voices

/** One sound, for one turn. */
export type Hit = {
  readonly context: BaseAudioContext;
  readonly out: AudioNode;
  /**
   * Seconds into the sound, at a fraction of this turn.  `at(0)` is where the turn starts, `at(1)` where it ends.
   * A hit plays at `at(1)`.  A sound that moves across the turn, like {@link glide}, follows `at()`, so it keeps up with Step's easing.
   */
  readonly at: (fraction: number) => number;
  /** 0 to 1. */
  readonly gain: number;
  /** Seconds, a time constant:  how fast it must die away.  `Infinity` lets it ring. */
  readonly decay: number;
  /** Multiplies the voice's own pitch.  2 is an octave up. */
  readonly pitch: number;
  /** The "down" version, for a voice with a direction. */
  readonly down: boolean;
};

/** Makes one {@link Hit}.  Voices without a direction ignore `down`. */
export type Voice = (hit: Hit) => void | Promise<void>;

/** A gain node that jumps to `gain` at `start`, then dies away with time constant `decay`.  Connected to `out`. */
function envelope(
  context: BaseAudioContext,
  out: AudioNode,
  start: number,
  gain: number,
  decay: number,
  attack = 0.002,
): GainNode {
  const node = context.createGain();
  node.gain.setValueAtTime(0, start);
  node.gain.linearRampToValueAtTime(gain, start + attack);
  if (Number.isFinite(decay)) {
    node.gain.setTargetAtTime(0, start + attack, decay);
  }
  node.connect(out);
  return node;
}

/** `count + 1` fractions of a turn, 0 to 1, and when each comes. */
function turnPoints(at: Hit["at"], count = 24) {
  return initializedArray(count + 1, (i) => {
    const fraction = i / count;
    return { fraction, time: at(fraction) };
  });
}

/** Any sound file, once per turn.  `pitch` retunes it, and changes its length too. */
export function sample(url: string): Voice {
  return async ({ context, out, at, gain, decay, pitch }) => {
    const buffer = await loadSample(url);
    const start = at(1);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    source.connect(envelope(context, out, start, gain, decay, 0.001));
    source.start(start);
  };
}

/**
 * ↕ Four notes of a sound file, one per quarter turn, the last on the turn's end.
 * Up:  1-3-5-8.  Down:  8-5-3-1.  Probably the best-sounding of the up and down voices.
 * @param semitones Above the file's own pitch, in the order "up" plays them.
 */
export function arpeggio(
  url: string,
  semitones: readonly number[] = [0, 4, 7, 12],
): Voice {
  return async ({ context, out, at, gain, decay, pitch, down }) => {
    const buffer = await loadSample(url);
    const notes = down ? [...semitones].reverse() : semitones;
    notes.forEach((step, index) => {
      const start = at((index + 1) / notes.length);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = pitch * 2 ** (step / 12);
      source.connect(envelope(context, out, start, gain, decay, 0.001));
      source.start(start);
    });
  };
}

/** The partials of a struck bell:  frequency ratio, level, how long it rings (a share of the fundamental's). */
const BELL_PARTIALS = [
  [1, 1, 1],
  [2.76, 0.5, 0.5],
  [5.4, 0.25, 0.3],
  [8.93, 0.12, 0.2],
] as const;

/** A synthesized bell:  four inharmonic partials, the higher ones dying sooner. */
export function bell(baseHz = 523.25, ringSeconds = 1.2): Voice {
  const totalLevel = sum(BELL_PARTIALS.map(([, level]) => level));
  return ({ context, out, at, gain, decay, pitch }) => {
    const start = at(1);
    for (const [ratio, level, ringShare] of BELL_PARTIALS) {
      const tau = Math.min(ringSeconds * ringShare, decay);
      const oscillator = context.createOscillator();
      oscillator.frequency.value = baseHz * pitch * ratio;
      oscillator.connect(
        envelope(context, out, start, (gain * level) / totalLevel, tau),
      );
      oscillator.start(start);
      oscillator.stop(start + tau * 8 + 0.01);
    }
  };
}

/** A synthesized drum:  a sine whose pitch drops fast. */
export function drum(baseHz = 150, ringSeconds = 0.2): Voice {
  return ({ context, out, at, gain, decay, pitch }) => {
    const start = at(1);
    const tau = Math.min(ringSeconds, decay);
    const oscillator = context.createOscillator();
    oscillator.frequency.setValueAtTime(baseHz * pitch * 2.5, start);
    oscillator.frequency.exponentialRampToValueAtTime(
      baseHz * pitch,
      start + 0.05,
    );
    oscillator.connect(envelope(context, out, start, gain, tau));
    oscillator.start(start);
    oscillator.stop(start + tau * 8 + 0.01);
  };
}

/** The 808's cymbal:  six square waves at inharmonic frequencies, only their highest parts kept. */
const CYMBAL_808_HZ = [205.3, 304.4, 369.6, 522.7, 540, 800];

/** A synthesized cymbal, the 808's recipe. */
export function cymbal808(ringSeconds = 0.8, level = 3): Voice {
  return ({ context, out, at, gain, decay, pitch }) => {
    const start = at(1);
    const tau = Math.min(ringSeconds, decay);
    const bandpass = context.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 10000;
    const highpass = context.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 7000;
    bandpass
      .connect(highpass)
      .connect(envelope(context, out, start, gain * level, tau, 0.001));
    for (const hz of CYMBAL_808_HZ) {
      const oscillator = context.createOscillator();
      oscillator.type = "square";
      oscillator.frequency.value = hz * pitch;
      const mix = context.createGain();
      mix.gain.value = 1 / CYMBAL_808_HZ.length;
      oscillator.connect(mix).connect(bandpass);
      oscillator.start(start);
      oscillator.stop(start + tau * 8 + 0.01);
    }
  };
}

/**
 * ↕ An 8-bit arpeggio at the turn's end:  four quick square-wave notes, up or down.
 * A "power up" and a "power down", the era's recipe, copied from no game.
 */
export function chip(baseHz = 1046.5, noteSeconds = 0.045): Voice {
  return ({ context, out, at, gain, pitch, down }) => {
    const start = at(1);
    const steps = down ? [12, 7, 4, 0] : [0, 4, 7, 12];
    const oscillator = context.createOscillator();
    oscillator.type = "square";
    steps.forEach((step, index) =>
      oscillator.frequency.setValueAtTime(
        baseHz * pitch * 2 ** (step / 12),
        start + index * noteSeconds,
      ),
    );
    // Square waves are loud.
    const level = gain * 0.35;
    const lastNote = start + (steps.length - 1) * noteSeconds;
    const node = context.createGain();
    node.gain.setValueAtTime(level, start);
    node.gain.setValueAtTime(level, lastNote);
    node.gain.setTargetAtTime(0, lastNote, noteSeconds);
    oscillator.connect(node).connect(out);
    oscillator.start(start);
    oscillator.stop(lastNote + noteSeconds * 8);
  };
}

/**
 * Get louder across the turn, and stop just after its end.  For the voices that move across the whole turn.
 * @returns A gain node connected to `out`.
 */
function swell({ context, out, at, gain }: Hit): GainNode {
  const node = context.createGain();
  node.gain.setValueAtTime(0, at(0));
  node.gain.linearRampToValueAtTime(gain * 0.3, at(0.15));
  node.gain.linearRampToValueAtTime(gain, at(1));
  node.gain.linearRampToValueAtTime(0, at(1) + 0.04);
  node.connect(out);
  return node;
}

/** ↕ A swoop across each turn:  an octave up or down, landing on the turn's end. */
export function glide(baseHz = 440, type: OscillatorType = "triangle"): Voice {
  return (hit) => {
    const { context, pitch, down } = hit;
    const hz = (fraction: number) =>
      baseHz * pitch * 2 ** (down ? 1 - fraction : fraction);
    const oscillator = context.createOscillator();
    oscillator.type = type;
    const [first, ...rest] = turnPoints(hit.at);
    oscillator.frequency.setValueAtTime(hz(first.fraction), first.time);
    for (const { fraction, time } of rest) {
      oscillator.frequency.exponentialRampToValueAtTime(hz(fraction), time);
    }
    oscillator.connect(swell(hit));
    oscillator.start(first.time);
    oscillator.stop(hit.at(1) + 0.05);
  };
}

/** ↕ Noise through a band-pass that sweeps up or down across the turn:  a "riser" and a "downer". */
export function whoosh(lowHz = 300, highHz = 4000, level = 2): Voice {
  return (hit) => {
    const { context, pitch, down } = hit;
    const hz = (fraction: number) =>
      lowHz * pitch * (highHz / lowHz) ** (down ? 1 - fraction : fraction);
    const source = context.createBufferSource();
    source.buffer = noiseBuffer();
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 3;
    const [first, ...rest] = turnPoints(hit.at);
    filter.frequency.setValueAtTime(hz(first.fraction), first.time);
    for (const { fraction, time } of rest) {
      filter.frequency.exponentialRampToValueAtTime(hz(fraction), time);
    }
    const makeup = context.createGain();
    makeup.gain.value = level;
    source.connect(filter).connect(makeup).connect(swell(hit));
    source.start(first.time);
    source.stop(hit.at(1) + 0.05);
  };
}

/**
 * ↕ The endless staircase:  each turn, every partial moves an octave, up or down.
 * At the end of a turn the sound is where it started, like the circle, yet the direction is never in doubt.
 * @param spread The width of the loudness bell, in octaves.
 */
export function shepard(centerHz = 500, octaves = 8, spread = 1.5): Voice {
  return ({ context, out, at, gain, pitch, down }) => {
    const lowest = centerHz * pitch * 2 ** (-octaves / 2);
    const points = turnPoints(at);
    const start = at(0);
    const end = at(1);
    for (let k = 0; k < octaves; k++) {
      const position = (fraction: number) =>
        k + (down ? 1 - fraction : fraction);
      const hz = (fraction: number) => lowest * 2 ** position(fraction);
      // About 3.8 when added up over every partial.
      const level = (fraction: number) =>
        (gain / 3.8) *
        Math.exp(-0.5 * ((position(fraction) - octaves / 2) / spread) ** 2);
      const oscillator = context.createOscillator();
      const node = context.createGain();
      oscillator.frequency.setValueAtTime(hz(0), start);
      node.gain.setValueAtTime(0, start);
      node.gain.linearRampToValueAtTime(level(0), start + 0.01);
      for (const { fraction, time } of points.slice(1)) {
        oscillator.frequency.exponentialRampToValueAtTime(hz(fraction), time);
        node.gain.linearRampToValueAtTime(level(fraction), time);
      }
      node.gain.linearRampToValueAtTime(0, end + 0.01);
      oscillator.connect(node).connect(out);
      oscillator.start(start);
      oscillator.stop(end + 0.02);
    }
  };
}

/**
 * A siren whistle:  it spins up fast to land on the turn's end, then spins down slowly until the next turn spins it up again.
 * No dead air, yet every turn is easy to count.  Synthesized, no sample.
 *
 * The spin-down fills the next turn, so it uses this turn's length as a guess for that one's.
 * It starts the spin-up where the spin-down would have left off, so a steady run sounds like one whistle blown again and again.
 * The last turn of a term spins all the way down, `lastSeconds`, within the render's tail.
 * It ignores `decay`:  its spin-down is what keeps the turns apart.
 * @param peakHz The pitch at the end of each turn, at full speed.
 * @param octaves How far it would fall if left alone.
 * @param riseSeconds The spin-up, at most.  Never more than `riseShare` of the turn.
 * @param fallShare The spin-down's time constant, a share of the turn.  1 falls about two thirds of the way by the next spin-up.
 */
export function sirenWhistle(
  peakHz = 1200,
  octaves = 2,
  riseSeconds = 0.25,
  riseShare = 0.3,
  fallShare = 1,
  lastSeconds = 2.5,
  type: OscillatorType = "triangle",
): Voice {
  /** Slowest, the quietest the tail gets, as a share of the peak's gain. */
  const floorLevel = 0.1;
  return ({ context, out, at, gain, decay, pitch }) => {
    const peak = at(1);
    const spacing = Math.max(peak - at(0), 1e-3);
    const rise = Math.min(riseSeconds, spacing * riseShare);
    const last = !Number.isFinite(decay);
    const tau = last ? lastSeconds / 3 : spacing * fallShare;
    const end = last ? peak + lastSeconds : peak + spacing - rise;
    const highHz = peakHz * pitch;
    const lowHz = highHz * 2 ** -octaves;
    /** 1 at full speed, toward 0 as it slows. */
    const speed = (secondsAfterPeak: number) =>
      Math.exp(-secondsAfterPeak / tau);
    const hz = (s: number) => lowHz + (highHz - lowHz) * speed(s);
    const level = (s: number) =>
      last
        ? gain * speed(s)
        : gain * (floorLevel + (1 - floorLevel) * speed(s));
    /** Where the last spin-down would have left off. */
    const previous = spacing * fallShare;
    const startSpeed = Math.exp(-(spacing - rise) / previous);
    const startHz = lowHz + (highHz - lowHz) * startSpeed;
    const startLevel = gain * (floorLevel + (1 - floorLevel) * startSpeed);

    const oscillator = context.createOscillator();
    oscillator.type = type;
    const node = context.createGain();
    const start = peak - rise;
    oscillator.frequency.setValueAtTime(startHz, start);
    node.gain.setValueAtTime(0, start);
    node.gain.linearRampToValueAtTime(startLevel, start + 0.01);
    oscillator.frequency.exponentialRampToValueAtTime(highHz, peak);
    node.gain.linearRampToValueAtTime(gain, peak);
    const count = 24;
    for (let i = 1; i <= count; i++) {
      const s = ((end - peak) * i) / count;
      oscillator.frequency.exponentialRampToValueAtTime(hz(s), peak + s);
      node.gain.linearRampToValueAtTime(level(s), peak + s);
    }
    node.gain.linearRampToValueAtTime(0, end + 0.015);
    oscillator.connect(node).connect(out);
    oscillator.start(start);
    oscillator.stop(end + 0.03);
  };
}

// MARK: Instruments

/** Everything one term does.  Usually {@link onTurns} with a voice, or a chooser that picks one. */
export type Instrument = (
  event: TermEvent,
  target: RenderTarget,
) => void | Promise<void>;

/** A term's volume:  {@link settings}`.masterGain` × √share × the target's volume. */
function volumeOf(event: TermEvent, target: RenderTarget) {
  return settings.masterGain * Math.sqrt(event.share) * target.volume;
}

/** The voice once per turn.  Each hit dies away before the next one, and the last one rings. */
export function onTurns(voice: Voice): Instrument {
  return async (event, target) => {
    const gain = volumeOf(event, target);
    for (let k = 1; k <= event.turns; k++) {
      const at = (fraction: number) => event.msAtTurn(k - 1 + fraction) / 1000;
      const spacing = at(1) - at(0);
      await voice({
        context: target.context,
        out: target.out,
        at,
        gain,
        decay: k == event.turns ? Infinity : spacing * settings.decayShare,
        pitch: target.pitch,
        down: event.down,
      });
    }
  };
}

/**
 * A sine at the speed the term turns, {@link settings}`.humOctaves` up, for its whole step.
 * It glides with Step's easing.  Where hits come too fast to count, this is what they'd blur into.
 */
export const hum: Instrument = (event, target) => {
  const { context, out } = target;
  const count = Math.min(64, Math.max(16, event.turns * 4));
  const times = initializedArray(
    count + 1,
    (i) => event.msAtTurn((event.turns * i) / count) / 1000,
  );
  const hzAt = (i: number) => {
    const before = times[Math.max(0, i - 1)];
    const after = times[Math.min(count, i + 1)];
    const turns =
      (event.turns * (Math.min(count, i + 1) - Math.max(0, i - 1))) / count;
    const rate = turns / Math.max(after - before, 1e-4);
    return Math.min(
      20000,
      Math.max(20, rate * 2 ** settings.humOctaves * target.pitch),
    );
  };
  const oscillator = context.createOscillator();
  oscillator.frequency.setValueAtTime(hzAt(0), times[0]);
  for (let i = 1; i <= count; i++) {
    oscillator.frequency.linearRampToValueAtTime(hzAt(i), times[i]);
  }
  const gain = volumeOf(event, target);
  const start = times[0];
  const end = times[count];
  const node = context.createGain();
  node.gain.setValueAtTime(0, start);
  node.gain.linearRampToValueAtTime(gain, Math.min(start + 0.05, end));
  node.gain.setValueAtTime(gain, Math.max(end - 0.05, start));
  node.gain.linearRampToValueAtTime(0, end);
  oscillator.connect(node).connect(out);
  oscillator.start(start);
  oscillator.stop(end + 0.01);
};

/** A sine at `baseHz × |f|`, the harmonic series, for the whole step.  Terms above 12 kHz are left out. */
export function tone(baseHz = 110): Instrument {
  return (event, target) => {
    const hz = baseHz * event.turns * target.pitch;
    if (hz > 12000) {
      return;
    }
    const { context, out } = target;
    const start = event.msAtTurn(0) / 1000;
    const end = event.msAtTurn(event.turns) / 1000;
    const gain = volumeOf(event, target);
    const oscillator = context.createOscillator();
    oscillator.frequency.value = hz;
    const node = context.createGain();
    node.gain.setValueAtTime(0, start);
    node.gain.linearRampToValueAtTime(gain, Math.min(start + 0.05, end));
    node.gain.setValueAtTime(gain, Math.max(end - 0.05, start));
    node.gain.linearRampToValueAtTime(0, end);
    oscillator.connect(node).connect(out);
    oscillator.start(start);
    oscillator.stop(end + 0.01);
  };
}

/** Nothing at all.  For a chooser's empty slots. */
export const silent: Instrument = () => {};

/**
 * Pick by the term's frequency:  the first band whose limit is at least `|f|`.
 * `byFrequency([[1, cymbal], [5, bells], [30, marimba]], hum)`.
 */
export function byFrequency(
  bands: readonly (readonly [
    maxAbsFrequency: number,
    instrument: Instrument,
  ])[],
  otherwise: Instrument = silent,
): Instrument {
  return (event, target) =>
    (bands.find(([max]) => event.turns <= max)?.[1] ?? otherwise)(
      event,
      target,
    );
}

/** Pick by step number, going around the list again after the end. */
export function byStep(instruments: readonly Instrument[]): Instrument {
  return (event, target) =>
    instruments[event.step % instruments.length](event, target);
}

/** `first` for steps 0 to n - 1, `rest` after that. */
export function firstSteps(
  n: number,
  first: Instrument,
  rest: Instrument = silent,
): Instrument {
  return (event, target) => (event.step < n ? first : rest)(event, target);
}

/** `first` for the n largest terms, whenever they come, `rest` for the others. */
export function firstRanks(
  n: number,
  first: Instrument,
  rest: Instrument = silent,
): Instrument {
  return (event, target) => (event.rank < n ? first : rest)(event, target);
}

/** `slow` for terms you could count, `fast` (a hum) for the ones that turn faster than {@link settings}`.humFromTurnsPerSecond`. */
export function auto(slow: Instrument, fast: Instrument = hum): Instrument {
  return (event, target) => {
    const seconds = (event.msAtTurn(event.turns) - event.msAtTurn(0)) / 1000;
    const rate = event.turns / Math.max(seconds, 1e-3);
    return (rate < settings.humFromTurnsPerSecond ? slow : fast)(event, target);
  };
}

/** Several instruments at once. */
export function both(...instruments: Instrument[]): Instrument {
  return async (event, target) => {
    for (const instrument of instruments) {
      await instrument(event, target);
    }
  };
}

/** `n` octaves up, or down for a negative `n`.  Fractions work:  1/12 is a semitone. */
export function octave(n: number, instrument: Instrument): Instrument {
  return (event, target) =>
    instrument(event, { ...target, pitch: target.pitch * 2 ** n });
}

/** Louder, or softer below 1. */
export function louder(factor: number, instrument: Instrument): Instrument {
  return (event, target) =>
    instrument(event, { ...target, volume: target.volume * factor });
}

// MARK: Residues

/**
 * What the small terms do, together:  every term under {@link settings}`.minShare` in one step, at least one.
 * An {@link Instrument} hears one term at a time.  A residue hears a whole step's small terms at once, so it can add them up.
 * Pass one to {@link fourierSounds} as `residue`.  See `development-plans/small-terms-sound.md`.
 * @returns Optionally, a few words about the step for the console, like "14 accents".
 */
export type Residue = (
  events: readonly TermEvent[],
  target: RenderTarget,
) => void | string | Promise<void | string>;

/** A number from 0 to 1 for a string, the same every time.  FNV-1a. */
function hashToFraction(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0) / 4294967296;
}

/**
 * Wind:  a step's small terms as noise, shaped like their spectrum.  The first try at a residue (2026-12-17).
 * To the author it sounded like static, so {@link sprinkle} came next.  Kept as a crayon.
 *
 * The terms go into bins by `|f|`, `binsPerOctave` bins to an octave, and each bin's share is the sum of its terms'.
 * Power adds, so the step is as loud as if every term had played on its own:  the loudness follows the motion.
 * Each bin is white noise through a band-pass, at the pitch {@link hum} would give the bin's middle frequency:
 * how fast it turns, `octaves` up.  So it speeds up and slows down with Step's easing, and a term that would hum at some pitch makes noise around it.
 * Clamped to `lowHz` to `highHz`:  terms beyond play at the edge.
 * Every bin is as loud as a hum of the same share would be (the same RMS).  `level` scales that.
 * Noise has no direction, so `down` is ignored.
 * @param q How narrow each band is.  By default the bins just touch:  2.9 for half octaves.  Higher is more whistle, lower more hiss.
 */
export function noiseBins({
  binsPerOctave = 2,
  q,
  octaves = settings.humOctaves,
  lowHz = 150,
  highHz = 8000,
  level = 1,
}: {
  binsPerOctave?: number;
  q?: number;
  octaves?: number;
  lowHz?: number;
  highHz?: number;
  level?: number;
} = {}): Residue {
  const width = 2 ** (1 / binsPerOctave);
  const Q = q ?? Math.sqrt(width) / (width - 1);
  return (events, target) => {
    const { context, out } = target;
    const first = events[0];
    if (!first) {
      return;
    }
    // Every term in a step shares one sweep, so any of them gives the step's clock:
    // the fraction u, from 0 where the first turn starts to 1 where the last ends.
    const count = 32;
    const times = initializedArray(
      count + 1,
      (i) => first.msAtTurn((first.turns * i) / count) / 1000,
    );
    const start = times[0];
    const end = times[count];
    if (!(end > start)) {
      return;
    }
    /** How many turns per second a term with `|f|` = 1 makes, around point i. */
    const rateAt = (i: number) => {
      const before = Math.max(0, i - 1);
      const after = Math.min(count, i + 1);
      return (
        (after - before) / count / Math.max(times[after] - times[before], 1e-4)
      );
    };
    const nyquist = context.sampleRate / 2;
    const top = Math.min(highHz, nyquist * 0.9);
    const bins = new Map<number, number>();
    for (const event of events) {
      const index = Math.round(Math.log2(event.turns) * binsPerOctave);
      bins.set(index, (bins.get(index) ?? 0) + event.share);
    }
    const seed = hashToFraction(`${target.name} ${first.step}`);
    const noise = noiseBuffer();
    for (const [index, share] of bins) {
      const turns = 2 ** (index / binsPerOctave);
      const hzAt = (i: number) =>
        Math.min(
          top,
          Math.max(lowHz, turns * rateAt(i) * 2 ** octaves * target.pitch),
        );
      const gain =
        settings.masterGain * Math.sqrt(share) * target.volume * level;
      // White noise from -1 to 1 has a power of 1/3, spread evenly up to the Nyquist frequency.
      // A band-pass keeps about (π/2)(f/Q) Hz of it.  This brings the band back to a sine's power, gain² / 2.
      const gainAt = (hz: number) =>
        gain * Math.sqrt((3 * Q * nyquist) / (Math.PI * hz));
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = Q;
      const node = context.createGain();
      filter.frequency.setValueAtTime(hzAt(0), start);
      node.gain.setValueAtTime(0, start);
      for (let i = 1; i <= count; i++) {
        const hz = hzAt(i);
        filter.frequency.linearRampToValueAtTime(hz, times[i]);
        node.gain.linearRampToValueAtTime(
          i == count ? 0 : gainAt(hz),
          times[i],
        );
      }
      source.connect(filter).connect(node).connect(out);
      // Each bin starts somewhere else in the noise, so the bins don't line up with each other, or with another file's.
      const offset = ((seed + index * 0.6180339887) % 1) * noise.duration;
      source.start(start, offset);
      source.stop(end + 0.01);
    }
  };
}

/**
 * One made-up term that stands for several from the same step:  it turns `turns` times, on the step's own clock, with their total share.
 * Every term in a step shares one sweep, so it speeds up and slows down with Step, and ends with the step, like a real term.
 * For {@link sprinkle} and {@link capped}.
 * @param down Which way it turns.  At least one of `terms` should turn that way, for the sign of its frequency.
 */
function standIn(
  terms: readonly TermEvent[],
  turns: number,
  down: boolean,
): TermEvent {
  const first = terms[0];
  const like = terms.find((event) => event.down == down) ?? first;
  return {
    step: first.step,
    rank: Math.min(...terms.map((event) => event.rank)),
    frequency: Math.sign(like.frequency) * turns,
    share: sum(terms.map((event) => event.share)),
    phase: 0,
    turns,
    down,
    stepStartMs: first.stepStartMs,
    stepEndMs: first.stepEndMs,
    msAtTurn: (x) => first.msAtTurn((first.turns * x) / turns),
    sweepHalfWidth: first.sweepHalfWidth,
  };
}

/**
 * The small terms on the same instrument, slowed down to a few voices you can follow.
 * The second try at a residue (2026-12-17), after {@link noiseBins} sounded like static.
 * The author used it in Scratch 44 (№44) and wasn't crazy about it:  the last two steps suddenly dropped to slow rhythms, "like at the beginning of the demo".
 * {@link capped} came next.  Kept as a crayon.
 *
 * A step's small terms, sorted by `|f|`, are cut into `voices` groups of about the same share.  Each group becomes one made-up term:
 * - Its share is the group's total, so the step is about as loud as its motion.
 * - It turns the way most of its share turns, so ↕ voices keep a direction.
 * - It turns only a few times.  The fastest group turns `maxTurnsPerSecond`, the others in proportion to their frequency, at least once.
 *   Each turns at least once more than the group below, so no two play the same rhythm.
 * - It follows the step's own clock, so it speeds up and slows down with Step, and ends with the step, like a real term.
 * - Slower groups play lower:  group i is `semitones[i]` from the instrument's pitch.  Octaves by default, so they can't clash.
 * @param instrument Usually the one playing the big terms, so the switch is hard to hear.
 */
export function sprinkle(
  instrument: Instrument,
  {
    voices = 3,
    maxTurnsPerSecond = 1,
    semitones = [-12, 0, 12],
  }: {
    voices?: number;
    maxTurnsPerSecond?: number;
    semitones?: readonly number[];
  } = {},
): Residue {
  return async (events, target) => {
    const first = events[0];
    if (!first) {
      return;
    }
    const sorted = [...events].sort((a, b) => a.turns - b.turns);
    const total = sum(sorted.map((event) => event.share));
    const count = Math.min(voices, sorted.length);
    const groups = initializedArray(count, (): TermEvent[] => []);
    let running = 0;
    for (const event of sorted) {
      const index = Math.min(
        count - 1,
        Math.floor(((running + event.share / 2) / total) * count),
      );
      groups[index].push(event);
      running += event.share;
    }
    const filled = groups.filter((group) => group.length > 0);
    /** Each group's frequency:  the share-weighted average of log |f|. */
    const frequencies = filled.map((group) => {
      const share = sum(group.map((event) => event.share));
      return 2 ** (sum(group.map((e) => e.share * Math.log2(e.turns))) / share);
    });
    const seconds = (first.msAtTurn(first.turns) - first.msAtTurn(0)) / 1000;
    const scale = Math.min(
      1,
      (maxTurnsPerSecond * seconds) / frequencies[frequencies.length - 1],
    );
    /** Center the semitones when there are fewer groups than voices. */
    const shift = Math.floor((voices - filled.length) / 2);
    let previousTurns = 0;
    for (const [i, group] of filled.entries()) {
      const turns = Math.max(
        1,
        Math.round(frequencies[i] * scale),
        previousTurns + 1,
      );
      previousTurns = turns;
      const share = sum(group.map((event) => event.share));
      const downShare = sum(
        group.filter((event) => event.down).map((event) => event.share),
      );
      const made = standIn(group, turns, downShare > share / 2);
      const semitone =
        semitones[Math.min(i + shift, semitones.length - 1)] ?? 0;
      await instrument(made, {
        ...target,
        pitch: target.pitch * 2 ** (semitone / 12),
      });
    }
  };
}

/**
 * The small terms as the picture moves.  The third try at a residue (2026-12-21), for Scratch 48.  The arithmetic is in `motion-curve.ts`.
 * {@link sprinkle} played made-up rhythms, at times that had nothing to do with the picture.  This follows where the path is changing, and how much.
 * - The motion is the small terms' only:  how far they move the picture, moment by moment.  The big terms are the instrument's, and so are the steps without small terms.
 * - Background:  `voice` at a steady `notesPerSecond`, on the step's own clock.
 *   Each note is as loud as one term that moves as much as the small terms do around then, the median over `neighborhoodSeconds`.
 * - Accents:  one more note wherever the motion spikes, at least `prominence` times that median.  As loud as the spike above the median.
 *   On a star, the corners, in the last step.  Offline, so each one lands on its peak.
 *   The background note nearest an accent joins it, so the two don't flam.
 * @param voice One sound per note, like `drum()` or `sample(SAMPLES.marimba)`.  A voice, not an instrument:  each note has its own volume.
 */
export function following(
  voice: Voice,
  {
    accent = voice,
    backgroundLevel = 1,
    accentLevel = 1,
    ...options
  }: MotionOptions & {
    /** The accents' sound.  By default the same voice. */
    accent?: Voice;
    /** Multiplies the background's volume.  0 for accents only. */
    backgroundLevel?: number;
    /** Multiplies the accents' volume.  0 for no accents. */
    accentLevel?: number;
  } = {},
): Residue {
  return async (events, target) => {
    const first = events[0];
    if (!first) {
      return;
    }
    const r = first.sweepHalfWidth;
    const curve = motionCurve(events, r);
    // When the center of the change gets to each point.  msAtTurn() bisects Step, so only every 64th point, and straight lines between.
    // Kept just inside -r to 1 + r, where Step is strictly between this step and the next.
    const { centers } = curve;
    const last = centers.length - 1;
    const inside = (c: number) =>
      Math.min(1 + r - 1e-9, Math.max(-r + 1e-9, c));
    const secondsAt = (i: number) =>
      first.msAtTurn(inside(centers[i]) * first.turns) / 1000;
    const seconds = new Float64Array(centers.length);
    for (let from = 0; from < last; from += 64) {
      const to = Math.min(last, from + 64);
      const a = secondsAt(from);
      const b = secondsAt(to);
      for (let i = from; i <= to; i++) {
        seconds[i] = a + ((b - a) * (i - from)) / (to - from);
      }
    }
    const { background, accents } = planMotion(curve, seconds, options);
    // ↕ voices go the way most of the share turns.
    const downShare = sum(
      events.filter((event) => event.down).map((event) => event.share),
    );
    const down = downShare > sum(events.map((event) => event.share)) / 2;
    const play = async (
      notes: readonly MotionNote[],
      sound: Voice,
      level: number,
    ) => {
      for (const [index, note] of notes.entries()) {
        const next = notes[index + 1];
        await sound({
          context: target.context,
          out: target.out,
          at: (fraction) =>
            note.fromSeconds + fraction * (note.seconds - note.fromSeconds),
          gain:
            settings.masterGain * Math.sqrt(note.share) * target.volume * level,
          decay: next
            ? (next.seconds - note.seconds) * settings.decayShare
            : Infinity,
          pitch: target.pitch,
          down,
        });
      }
    };
    if (backgroundLevel > 0) {
      await play(background, voice, backgroundLevel);
    }
    if (accentLevel > 0) {
      await play(accents, accent, accentLevel);
    }
    return `step ${first.step}:  ${background.length} notes + ${accents.length} accents`;
  };
}

// MARK: Ensembles

/**
 * Plays a whole step at once, every term, small ones included, so it can gather them.  Made by {@link capped}.
 * Pass it to {@link fourierSounds} in place of an {@link Instrument}.  It needs no residue, and {@link settings}`.minShare` doesn't apply.
 */
export type Ensemble = {
  /** @returns How many voices it played, for the console. */
  readonly playStep: (
    events: readonly TermEvent[],
    target: RenderTarget,
  ) => number | Promise<number>;
};

/**
 * Every term of a step on `instrument`, never busier than the ear can follow.  The third try at the small terms (2026-12-19), from Scratch 45.
 * - A term at or under `maxTurnsPerSecond` plays as it is, so the slow steps don't change, and a low term mixed in with high ones plays like normal.
 * - A faster term moves to a slot just under the cap:  the fastest to the top slot, the rest spread down a band and around again.
 *   So the rhythm keeps rising, then levels off, with several rhythms at once, never one.
 * - Terms on the same rhythm add their shares, the small ones too, and the smallest voices join their neighbors until there are `maxVoices`.
 * The arithmetic, and the author's rules, are in `capped-terms.ts`.  The defaults freeze each step at about Scratch 45's step 16.
 *
 * `fourierSounds(top, capped(kit.drums), { chapter: scene, force })`.
 */
export function capped(
  instrument: Instrument,
  options: CapOptions = {},
): Ensemble {
  return {
    async playStep(events, target) {
      const first = events[0];
      if (!first) {
        return 0;
      }
      const sweepSeconds =
        (first.msAtTurn(first.turns) - first.msAtTurn(0)) / 1000;
      const voices = planCapped(events, sweepSeconds, options);
      for (const voice of voices) {
        const [only] = voice.terms;
        // A term that plays as it is keeps its own rank and phase.
        const event =
          voice.terms.length == 1 && only.turns == voice.turns
            ? only
            : standIn(voice.terms, voice.turns, voice.down);
        await instrument(event, target);
      }
      return voices.length;
    },
  };
}

/** Ready-made instruments, to try first.  Also on the console:  `philDebug.qd_sounds.kit`. */
export const kit = {
  /** ↕ Marimba, four notes per turn. */
  marimbaUpDown: onTurns(arpeggio(SAMPLES.marimba)),
  /** ↕ Glockenspiel, four notes per turn. */
  glockenspielUpDown: onTurns(arpeggio(SAMPLES.glockenspiel)),
  /** ↕ */
  glide: onTurns(glide()),
  /** ↕ */
  whoosh: onTurns(whoosh()),
  /** ↕ */
  chip: onTurns(chip()),
  /** ↕ */
  shepard: onTurns(shepard()),
  marimba: auto(onTurns(sample(SAMPLES.marimba))),
  glockenspiel: auto(onTurns(sample(SAMPLES.glockenspiel))),
  tubularBell: auto(onTurns(sample(SAMPLES.tubularBell))),
  bells: auto(onTurns(bell())),
  drums: auto(onTurns(drum())),
  /** Spins up on each turn's end, then spins down until the next.  A hum where it turns too fast. */
  siren: auto(onTurns(sirenWhistle())),
  woodblock: auto(onTurns(sample(SAMPLES.woodblock))),
  /** The crash for frequency 1, a triangle up to 4, a woodblock up to 12, then a hum. */
  percussion: byFrequency(
    [
      [1, onTurns(sample(SAMPLES.crashCymbal))],
      [4, onTurns(sample(SAMPLES.triangle))],
      [12, onTurns(sample(SAMPLES.woodblock))],
    ],
    hum,
  ),
  hum,
  harmonics: tone(),
};

// MARK: The top level

/** For {@link fourierSounds}.  Everything is optional. */
export type FourierSoundsOptions = {
  /**
   * Usually the chapter the script was given.  Its name goes in the file's name ({@link SoundFileName}),
   * and a clip of the file is looked for anywhere in it, in case it was moved.
   */
  readonly chapter?: Showable;
  /** The last part of the file's name.  By default the circuit's name, like "Top Fourier". */
  readonly name?: string;
  /** Make the file again, even if it's there.  Its clips stay as they are. */
  readonly force?: boolean;
  /**
   * Where a new clip goes, the first time only.  Negative is earlier:  the clip starts that far into its sound, as Start Into Clip does.
   * Positive is later:  the clip starts that far into the scene.  After that, move the clip in the Visual Editor.
   */
  readonly offsetMs?: number;
  /**
   * What the terms under {@link settings}`.minShare` do, together, one step at a time:  {@link noiseBins}, for example.
   * By default they make no sound, as before 2026-12-17, and a step of only small terms is silent.
   * The terms at or above `minShare` play with the instrument, as always, so turning this on changes nothing that already plays.
   * Not with an {@link Ensemble}, which plays every term already.
   */
  readonly residue?: Residue;
  /**
   * Make the sound from these terms, a list of ranks for each step, in place of the circuit's Term Groups.
   * For circuits that each show only some of one list.  Step still comes from the circuit.
   * A file that exists is kept, so after changing this, use `force`.
   */
  readonly termGroups?: readonly (readonly number[])[];
};

/**
 * One circuit's sound:  a file in the voice folder ({@link soundFile}), and a clip of it on the circuit ({@link placeSound}).
 * An existing file is kept unless `force`, and an existing clip is never touched.
 * Asks for permission to write the first time in a session, so run it from a button ({@link soundButtons}).
 * @returns A line for the console.
 */
export async function fourierSounds(
  circuit: StarCircuit,
  instrument: Instrument | Ensemble,
  options: FourierSoundsOptions = {},
): Promise<string> {
  const { chapter, force = false, offsetMs = 0 } = options;
  const name = options.name ?? displayName(circuit);
  if (options.name === undefined && chapter) {
    const twins = allUnder(chapter).filter(
      (item) => displayName(item) == name,
    ).length;
    if (twins > 1) {
      throw new Error(
        `${twins} components in ${displayName(chapter)} are named "${name}", so their files would have the same name.  Pass a name.`,
      );
    }
  }
  const fileName = soundFileName({ name, chapter });
  const all = termEvents(circuit, options.termGroups);
  const ensemble = typeof instrument == "function" ? undefined : instrument;
  const perTerm = typeof instrument == "function" ? instrument : silent;
  if (ensemble && options.residue) {
    throw new Error(
      "fourierSounds():  an Ensemble plays every term already.  Leave out the residue.",
    );
  }
  /** For an ensemble, every term, by step. */
  const ensembleSteps = ensemble
    ? Map.groupBy(all, (event) => event.step)
    : new Map<number, TermEvent[]>();
  const events = ensemble
    ? []
    : all.filter((event) => event.share >= settings.minShare);
  /** The small terms, by step, if there's a residue to play them. */
  const smallBySteps = options.residue
    ? Map.groupBy(
        all.filter((event) => event.share < settings.minShare),
        (event) => event.step,
      )
    : new Map<number, TermEvent[]>();
  const smallCount = sum(
    [...smallBySteps.values()].map((small) => small.length),
  );
  const playing = ensemble
    ? all
    : [...events, ...[...smallBySteps.values()].flat()];
  if (playing.length == 0) {
    return `${fileName}:  no terms to play.`;
  }
  const lengthMs =
    Math.max(...playing.map((event) => event.stepEndMs)) + settings.tailMs;
  /** How many voices the ensemble played. */
  let voiceCount = 0;
  /** What the residue said about each step. */
  const residueNotes: string[] = [];
  const { url, made } = await soundFile(fileName, force, () =>
    render(fileName, lengthMs, async (context, out) => {
      const target: RenderTarget = {
        context,
        out,
        pitch: 1,
        volume: 1,
        name: fileName,
      };
      if (ensemble) {
        for (const stepEvents of ensembleSteps.values()) {
          voiceCount += await ensemble.playStep(stepEvents, target);
        }
        return;
      }
      for (const event of events) {
        await perTerm(event, target);
      }
      for (const small of smallBySteps.values()) {
        const said = await options.residue?.(small, target);
        if (said) {
          residueNotes.push(said);
        }
      }
    }),
  );
  const placed = placeSound(circuit, url, {
    label: name,
    chapter,
    ...(offsetMs < 0
      ? { startMsIntoClip: -offsetMs }
      : { startMsIntoScene: offsetMs }),
  });
  const residue =
    smallCount > 0
      ? ` + ${smallCount} small terms in ${smallBySteps.size} steps (${residueNotes.length > 0 ? residueNotes.join("; ") : [...smallBySteps.keys()].join(", ")})`
      : "";
  const terms = ensemble
    ? `${all.length} terms as ${voiceCount} voices in ${ensembleSteps.size} steps`
    : `${events.length} terms${residue}`;
  const file = made
    ? `made, ${terms}, ${(lengthMs / 1000).toFixed(1)} s`
    : "kept the file";
  return `${fileName}:  ${file}, ${placed}.`;
}

/**
 * Two buttons with one chapter's properties:  Make missing sounds, and Remake sounds (`force`).
 * Choose the chapter in the Edit list to see them.  Each line the script returns goes to the console and the result line.
 * @param script Usually named for its slide, like `scratch36Sounds(scene, force)`.  Returns one line per sound, as {@link fourierSounds} does.
 */
export function soundButtons(
  target: Target & { readonly chapter: string },
  script: (scene: Showable, force: boolean) => Promise<readonly string[]>,
): void {
  const run = async (scene: Showable, force: boolean) => {
    const lines = await script(scene, force);
    console.log(lines.join("\n"));
    return lines.join("\n");
  };
  addButtons(target, {
    title: "Sounds",
    buttons: [
      {
        label: "Make missing sounds",
        title:
          "Make each sound file that isn't in the voice folder yet, and place each clip that isn't in the chapter yet.",
        run: (scene) => run(scene, false),
      },
      {
        label: "Remake sounds",
        title:
          "Make every sound file again, after changing an instrument.  The clips stay where they are.",
        run: (scene) => run(scene, true),
      },
    ],
  });
}

/**
 * The plain way:  one clip per turn, straight from a file, at full volume, no pitch.  Fine for a few hits.
 * @returns A line for the console.
 */
export function sampleClips(
  circuit: StarCircuit,
  url: string,
  label: string,
): string {
  const clips = termEvents(circuit)
    .filter((event) => event.share >= settings.minShare)
    .flatMap((event) =>
      initializedArray(event.turns, (k) => ({
        source: url,
        startMsIntoScene: Math.round(event.msAtTurn(k + 1) * 1000) / 1000,
      })),
    );
  if (clips.length > 50) {
    console.warn(
      `sampleClips():  ${clips.length} clips.  For this many, fourierSounds() makes one.`,
    );
  }
  const changed = setSounds(circuit, label, clips);
  return `${displayName(circuit)}, ${label}:  ${clips.length} clips, ${changed ? "new, saved" : "the same as before"}.`;
}

// MARK: Console

/** The Star Circuit chosen in the Visual Editor, for the console. */
function selectedStarCircuit(): StarCircuit {
  const selected: Showable | null | undefined =
    philDebug.VisualEditor?.selectedComponent;
  if (selected instanceof StarCircuit) {
    return selected;
  }
  throw new Error(
    `Select a Star Circuit or a Lazy Star Circuit first.  The selection is ${selected ? displayName(selected) : "nothing"}.`,
  );
}

philDebug.qd_sounds = {
  settings,
  SAMPLES,
  kit,
  /** A table of the selected circuit's terms, and when they turn. */
  events(circuit: StarCircuit = selectedStarCircuit()) {
    console.table(termEvents(circuit).map(eventRow));
  },
  /**
   * Try an instrument on the selected circuit:  `play(kit.chip)`.  Always makes the file, named "<circuit>, console", in the chosen chapter.
   * Needs permission to write already, from any sound button this session:  the console isn't a click.
   */
  play(
    instrument: Instrument | Ensemble = kit.marimbaUpDown,
    circuit: StarCircuit = selectedStarCircuit(),
  ) {
    fourierSounds(circuit, instrument, {
      chapter: root(),
      name: `${displayName(circuit)}, console`,
      force: true,
    }).then(console.log, console.error);
  },
  /** Remove every sound these scripts added to the chapter chosen in the Edit list. */
  clear: clearSounds,
  voices: {
    sample,
    arpeggio,
    bell,
    drum,
    cymbal808,
    chip,
    glide,
    whoosh,
    shepard,
    sirenWhistle,
  },
  residues: {
    noiseBins,
    sprinkle,
    following,
  },
  ensembles: {
    capped,
  },
  instruments: {
    onTurns,
    hum,
    tone,
    silent,
    byFrequency,
    byStep,
    firstSteps,
    firstRanks,
    auto,
    both,
    octave,
    louder,
  },
};
