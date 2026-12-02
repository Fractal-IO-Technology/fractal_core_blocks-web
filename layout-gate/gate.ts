/**
 * The layout gate's rule (odd/tasks/react-renderer.md, T7, S9): the web renderer's layout may not get
 * worse than the committed baseline. Pure: the measuring and the files live in `check-layout.ts`.
 *
 * A screen's score is how many of its blocks differ from the iOS goldens (`compareLayout` from
 * `@fractalio/spec/layout`). The baseline holds the accepted score of every screen. A run fails when a
 * screen scores above its baseline, or has no baseline yet; a screen that scores below it passes and
 * is listed, so the baseline can be lowered (ratcheted) on purpose.
 */

/** One screen's result: its block count in the golden and how many blocks differ. */
export interface ScreenScore {
  readonly screen: string;
  readonly blocks: number;
  readonly differences: number;
}

/** The accepted number of differing blocks per screen, by screen file name. */
export type Baseline = Readonly<Record<string, number>>;

export interface ScoreChange {
  readonly screen: string;
  readonly baseline: number;
  readonly current: number;
}

export interface Verdict {
  /** True when no screen got worse and every screen has a baseline. */
  readonly passed: boolean;
  /** Screens with more differing blocks than their baseline. */
  readonly worse: readonly ScoreChange[];
  /** Screens with fewer differing blocks than their baseline: lower the baseline to keep the gain. */
  readonly better: readonly ScoreChange[];
  /** Screens the baseline does not know, such as a new screen of the spec suite. */
  readonly unbaselined: readonly ScreenScore[];
  /** Baseline screens that were not measured, such as a screen the spec suite dropped. */
  readonly stale: readonly string[];
}

/** Judges the measured scores against the baseline. */
export function judge(baseline: Baseline, scores: readonly ScreenScore[]): Verdict {
  const worse: ScoreChange[] = [];
  const better: ScoreChange[] = [];
  const unbaselined: ScreenScore[] = [];
  for (const score of scores) {
    const accepted = baseline[score.screen];
    if (accepted === undefined) unbaselined.push(score);
    else if (score.differences > accepted) worse.push({ screen: score.screen, baseline: accepted, current: score.differences });
    else if (score.differences < accepted) better.push({ screen: score.screen, baseline: accepted, current: score.differences });
  }
  const measured = new Set(scores.map((score) => score.screen));
  const stale = Object.keys(baseline).filter((screen) => !measured.has(screen)).sort();
  return { passed: worse.length === 0 && unbaselined.length === 0, worse, better, unbaselined, stale };
}

/** The baseline that accepts exactly these scores, screens in name order. */
export function baselineOf(scores: readonly ScreenScore[]): Baseline {
  const sorted = [...scores].sort((a, b) => (a.screen < b.screen ? -1 : a.screen > b.screen ? 1 : 0));
  return Object.fromEntries(sorted.map((score) => [score.screen, score.differences]));
}

/** Reads a baseline file's JSON; throws on anything but screen names mapped to whole counts of 0 or more. */
export function parseBaseline(json: unknown): Baseline {
  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    throw new Error("a layout baseline is an object of screen names to differing-block counts");
  }
  for (const [screen, count] of Object.entries(json)) {
    if (typeof count !== "number" || !Number.isInteger(count) || count < 0) {
      throw new Error(`the layout baseline of ${screen} must be a whole number of 0 or more, got ${JSON.stringify(count)}`);
    }
  }
  return json as Baseline;
}

/** A baseline file's text: one screen per line, ending with a newline. */
export function formatBaseline(baseline: Baseline): string {
  return `${JSON.stringify(baseline, null, 2)}\n`;
}

/** The verdict as the lines a person reads in the CI log. */
export function describeVerdict(verdict: Verdict, baselineFile: string): string[] {
  const lines: string[] = [];
  for (const change of verdict.worse) {
    lines.push(`WORSE   ${change.screen}: ${change.current} differing blocks, baseline ${change.baseline}`);
  }
  for (const score of verdict.unbaselined) {
    lines.push(`NEW     ${score.screen}: ${score.differences} differing blocks of ${score.blocks}, no baseline`);
  }
  for (const change of verdict.better) {
    lines.push(`better  ${change.screen}: ${change.current} differing blocks, baseline ${change.baseline}`);
  }
  for (const screen of verdict.stale) lines.push(`stale   ${screen}: in the baseline, not measured`);
  if (verdict.passed) {
    lines.push(`Layout is not worse than ${baselineFile}.`);
    if (verdict.better.length > 0 || verdict.stale.length > 0) {
      lines.push("Run with --update-baseline and commit the file to keep the gain.");
    }
  } else {
    lines.push(`Layout is worse than ${baselineFile}, or a screen has no baseline.`);
    lines.push("Fix the layout; if the change is intended, run with --update-baseline and commit the file.");
  }
  return lines;
}
