/**
 * The migration gate (odd/tasks/react-renderer.md, S3 and S5): the render model moves here from the
 * Fractal composer block by block, and each block's output must stay byte for byte what the composer
 * recorded.
 *
 * `render-snapshots/<screen>.json.gz` holds, for every screen and layout probe of the conformance
 * suite, the composer's full render tree: each block node is `{ key, type, part }`, and each `slot`
 * part carries the node of the block it holds as `child`. A block's context is the `context` of the
 * slot that holds it (`ROOT_CONTEXT` for the root). The gate walks that tree next to the screen JSON
 * and, for every node whose type the registry renders, compares the core's output with the recorded
 * part, slot children left out.
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { ROOT_CONTEXT } from "../packages/renderer-core/src/index.ts";
import type { RenderContext } from "../packages/renderer-core/src/index.ts";

/** One recorded block: its editor path (`key`, empty for the root), its type and its part tree. */
interface RecordedNode {
  readonly key: string;
  readonly type: string;
  readonly part: RecordedPart;
}

type RecordedPart = Readonly<Record<string, unknown>> & { readonly kind: string };

export interface GateResult {
  /** Every recorded node the walk reached. */
  readonly nodes: number;
  /** How many nodes of each rendered type were compared. */
  readonly checked: Readonly<Record<string, number>>;
  /** One line per node whose output differs: the screen, the block key and the first difference. */
  readonly mismatches: readonly string[];
  /** Slots whose block is missing from the screen JSON: a walk bug, never expected. */
  readonly unresolved: readonly string[];
}

export interface Renderer {
  has(type: string): boolean;
  render(block: unknown, context: RenderContext): unknown;
}

/** The recorded render tree of a snapshot file in one appearance: `render` (default) or `blueprint`. */
export function recordedTree(file: string, appearance: "render" | "blueprint" = "render"): RecordedNode {
  const appearances = JSON.parse(gunzipSync(readFileSync(file)).toString("utf8")) as Readonly<Record<"render" | "blueprint", RecordedNode>>;
  return appearances[appearance];
}

/** Compares `renderer` with the recorded tree of `screen` (the screen's root block). */
export function checkScreen(name: string, screen: unknown, recorded: RecordedNode, renderer: Renderer): GateResult {
  let nodes = 0;
  const checked: Record<string, number> = {};
  const mismatches: string[] = [];
  const unresolved: string[] = [];

  const visit = (block: unknown, node: RecordedNode, context: RenderContext): void => {
    nodes += 1;
    if (renderer.has(node.type)) {
      checked[node.type] = (checked[node.type] ?? 0) + 1;
      const expected = withoutChildren(node.part);
      const actual = renderer.render(block, context);
      if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        mismatches.push(`${name} block ${node.key || "root"} (${node.type}): ${firstDifference(expected, actual) ?? "key order differs"}`);
      }
    }
    for (const slot of slotsOf(node.part)) {
      const child = slot.child as RecordedNode | null;
      if (child === null) continue;
      const value = (dataOf(block) ?? {})[slot.key as string];
      const childBlock = slot.index === undefined ? value : Array.isArray(value) ? value[slot.index as number] : undefined;
      if (childBlock === undefined) unresolved.push(`${name} block ${child.key}`);
      else visit(childBlock, child, slot.context as RenderContext);
    }
  };

  visit(screen, recorded, ROOT_CONTEXT);
  return { nodes, checked, mismatches, unresolved };
}

/** How many block nodes a recorded tree holds. */
export function countNodes(node: RecordedNode): number {
  return 1 + slotsOf(node.part).reduce((total, slot) => total + (slot.child === null ? 0 : countNodes(slot.child as RecordedNode)), 0);
}

function dataOf(block: unknown): Record<string, unknown> | undefined {
  const data = (block as { data?: unknown } | null)?.data;
  return typeof data === "object" && data !== null ? (data as Record<string, unknown>) : undefined;
}

/** The slot parts of a part tree, in order, reached through boxes the way the composer's walk expands them. */
function slotsOf(part: RecordedPart): RecordedPart[] {
  if (part.kind === "slot") return [part];
  if (part.kind === "box") return (part.children as RecordedPart[]).flatMap(slotsOf);
  return [];
}

/** `part` as the renderer returns it: each slot part without the recorded `child`. */
function withoutChildren(part: RecordedPart): unknown {
  if (part.kind === "slot") {
    const { child: _child, ...slot } = part;
    void _child;
    return slot;
  }
  if (part.kind === "box") return { ...part, children: (part.children as RecordedPart[]).map(withoutChildren) };
  return part;
}

/** The path and values of the first difference between two part trees. */
function firstDifference(expected: unknown, actual: unknown, path = ""): string | null {
  if (Object.is(expected, actual)) return null;
  if (typeof expected !== "object" || typeof actual !== "object" || expected === null || actual === null) {
    return `${path.slice(1) || "(part)"}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`;
  }
  const keys = new Set([...Object.keys(expected), ...Object.keys(actual)]);
  for (const key of keys) {
    const step = Array.isArray(expected) ? `${path}[${key}]` : `${path}.${key}`;
    const found = firstDifference((expected as Record<string, unknown>)[key], (actual as Record<string, unknown>)[key], step);
    if (found !== null) return found;
  }
  return null;
}
