import { describe, expect, it } from "vitest";
import { baselineOf, describeVerdict, formatBaseline, judge, parseBaseline } from "../gate.ts";
import type { ScreenScore } from "../gate.ts";

const score = (screen: string, differences: number, blocks = 10): ScreenScore => ({ screen, blocks, differences });

describe("judge", () => {
  it("passes when every screen scores exactly its baseline", () => {
    const verdict = judge({ "a.json": 2, "b.json": 0 }, [score("a.json", 2), score("b.json", 0)]);

    expect(verdict).toEqual({ passed: true, worse: [], better: [], unbaselined: [], stale: [] });
  });

  it("fails when a screen has more differing blocks than its baseline", () => {
    const verdict = judge({ "a.json": 2, "b.json": 0 }, [score("a.json", 2), score("b.json", 1)]);

    expect(verdict.passed).toBe(false);
    expect(verdict.worse).toEqual([{ screen: "b.json", baseline: 0, current: 1 }]);
  });

  it("passes when a screen gets better, and lists it so the baseline can be lowered", () => {
    const verdict = judge({ "a.json": 5 }, [score("a.json", 3)]);

    expect(verdict.passed).toBe(true);
    expect(verdict.better).toEqual([{ screen: "a.json", baseline: 5, current: 3 }]);
  });

  it("fails when a measured screen has no baseline, even one that matches", () => {
    const verdict = judge({}, [score("new.json", 0, 7)]);

    expect(verdict.passed).toBe(false);
    expect(verdict.unbaselined).toEqual([score("new.json", 0, 7)]);
  });

  it("passes with baseline screens that were not measured, and lists them as stale", () => {
    const verdict = judge({ "a.json": 0, "gone.json": 4 }, [score("a.json", 0)]);

    expect(verdict.passed).toBe(true);
    expect(verdict.stale).toEqual(["gone.json"]);
  });
});

describe("baselineOf", () => {
  it("accepts exactly the scores, screens in name order", () => {
    const baseline = baselineOf([score("b.json", 1), score("a.json", 4)]);

    expect(Object.entries(baseline)).toEqual([["a.json", 4], ["b.json", 1]]);
    expect(judge(baseline, [score("a.json", 4), score("b.json", 1)]).passed).toBe(true);
  });
});

describe("parseBaseline", () => {
  it("reads screen names mapped to whole counts of 0 or more", () => {
    expect(parseBaseline({ "a.json": 0, "b.json": 12 })).toEqual({ "a.json": 0, "b.json": 12 });
  });

  it.each([
    ["an array", []],
    ["null", null],
    ["a number", 3],
  ])("rejects %s", (_, json) => {
    expect(() => parseBaseline(json)).toThrow("a layout baseline is an object of screen names to differing-block counts");
  });

  it.each([
    ["a negative count", -1],
    ["a fraction", 1.5],
    ["a string", "2"],
  ])("rejects %s", (_, count) => {
    expect(() => parseBaseline({ "a.json": count })).toThrow(`the layout baseline of a.json must be a whole number of 0 or more, got ${JSON.stringify(count)}`);
  });
});

describe("formatBaseline", () => {
  it("writes one screen per line, ending with a newline, and reads back the same baseline", () => {
    const text = formatBaseline({ "a.json": 1, "b.json": 0 });

    expect(text).toBe('{\n  "a.json": 1,\n  "b.json": 0\n}\n');
    expect(parseBaseline(JSON.parse(text))).toEqual({ "a.json": 1, "b.json": 0 });
  });
});

describe("describeVerdict", () => {
  it("names every worse and new screen, and how to accept an intended change", () => {
    const verdict = judge({ "a.json": 1 }, [score("a.json", 3), score("new.json", 2, 9)]);

    expect(describeVerdict(verdict, "layout-gate/baseline/linux.json")).toEqual([
      "WORSE   a.json: 3 differing blocks, baseline 1",
      "NEW     new.json: 2 differing blocks of 9, no baseline",
      "Layout is worse than layout-gate/baseline/linux.json, or a screen has no baseline.",
      "Fix the layout; if the change is intended, run with --update-baseline and commit the file.",
    ]);
  });

  it("says a passing run with gains can ratchet the baseline", () => {
    const verdict = judge({ "a.json": 3, "gone.json": 1 }, [score("a.json", 1)]);

    expect(describeVerdict(verdict, "layout-gate/baseline/darwin.json")).toEqual([
      "better  a.json: 1 differing blocks, baseline 3",
      "stale   gone.json: in the baseline, not measured",
      "Layout is not worse than layout-gate/baseline/darwin.json.",
      "Run with --update-baseline and commit the file to keep the gain.",
    ]);
  });

  it("says only that the layout is not worse when nothing changed", () => {
    expect(describeVerdict(judge({ "a.json": 0 }, [score("a.json", 0)]), "b.json")).toEqual(["Layout is not worse than b.json."]);
  });
});
