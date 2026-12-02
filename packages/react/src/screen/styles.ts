/**
 * The stylesheet `FractalScreen`'s state marks need (`data-fio-*`, see `state-attributes.ts`): press
 * and hover overlays, and the blueprint outline. The rest of a screen is inline styles, so a host
 * includes this once, for example `<style>{FRACTAL_STYLES}</style>` next to the screen, or the string
 * in its own CSS bundle. Without it the screen still lays out the same: overlays stay hidden and the
 * blueprint loses its outlines.
 *
 * Each rule reproduces a Tailwind class of the Fractal composer's `Wireframe` (v4 output), with the
 * same specificity against inline styles: the `!important` overlays win over the layer's inline
 * `opacity: 0`, and a frame's inline `position` wins over the blueprint's `relative`.
 */
export const FRACTAL_STYLES = `
[data-fio-press]:active [data-fio-state-layer] { opacity: 1 !important; }
[data-fio-bar]:active [data-fio-bar-layer="pressed"] { opacity: 1 !important; }
@media (hover: hover) {
  [data-fio-bar]:hover [data-fio-bar-layer="hovered"] { opacity: 1 !important; }
}
[data-fio-blueprint] { position: relative; outline-style: solid; outline-width: 1px; outline-offset: -1px; outline-color: color-mix(in oklab, #BFD9FF 35%, transparent); }
`;
