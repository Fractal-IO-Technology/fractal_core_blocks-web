/**
 * Characterization of the shared style kernel, ported from the Fractal composer
 * (`src/lib/ios-blocks/render/style.ts`). Every expected value was produced by the composer's own
 * implementation, and is compared both deeply and as JSON, so the CSS key order (which the snapshot
 * gate compares byte for byte) is pinned as well.
 */
import { describe, expect, it } from "vitest";
import * as style from "../src/domain/style.ts";
import {
  FONT_WEIGHTS,
  PRIMARY_COLOR,
  SECONDARY_COLOR,
  SYSTEM_FONT,
  alignmentOf,
  backgroundCss,
  blurSigma,
  borderCss,
  boxPaintCss,
  cssBlendMode,
  cssColor,
  cssGradient,
  flexAlign,
  gradientStops,
  iosLines,
  isAlignment,
  joinShadows,
  lineLimitCss,
  originCss,
  paddingCss,
  resolveEdges,
  shadowCss,
  textRunCss,
  textStyleCss,
} from "../src/domain/style.ts";

/** Equal values with the same JSON, key order included. */
function expectExactly(actual: unknown, expected: unknown): void {
  expect(actual).toEqual(expected);
  expect(JSON.stringify(actual)).toBe(JSON.stringify(expected));
}

describe("the style module", () => {
  it("exports the composer's functions and constants", () => {
    expect(Object.keys(style).sort()).toEqual(
      ["FONT_WEIGHTS","PRIMARY_COLOR","SECONDARY_COLOR","SYSTEM_FONT","alignmentOf","backgroundCss","blurSigma","borderCss","boxPaintCss","cssBlendMode","cssColor","cssGradient","flexAlign","gradientStops","iosLines","isAlignment","joinShadows","lineLimitCss","originCss","paddingCss","resolveEdges","shadowCss","textRunCss","textStyleCss"],
    );
  });

  it("keeps the composer's constants", () => {
    expect(PRIMARY_COLOR).toBe("#000000");
    expect(SECONDARY_COLOR).toBe("rgba(60, 60, 67, 0.6)");
    expect(SYSTEM_FONT).toBe('-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif');
    expectExactly(FONT_WEIGHTS, { ultra_light: 100, thin: 200, light: 300, regular: 400, medium: 500, semi_bold: 600, bold: 700, heavy: 800, black: 900 });
  });
});

describe("cssColor", () => {
  it("an opaque color as rgb", () => {
    expectExactly(cssColor({ color: "#FF8800" }), "rgb(255, 136, 0)");
  });
  it("a hex without the hash", () => {
    expectExactly(cssColor({ color: "ff8800" }), "rgb(255, 136, 0)");
  });
  it("a color with alpha as rgba", () => {
    expectExactly(cssColor({ color: "#336699", alpha: 0.5 }), "rgba(51, 102, 153, 0.5)");
  });
  it("alpha rounded to three decimals", () => {
    expectExactly(cssColor({ color: "#336699", alpha: 1 / 3 }), "rgba(51, 102, 153, 0.333)");
  });
  it("alpha clamped above 1", () => {
    expectExactly(cssColor({ color: "#336699", alpha: 2 }), "rgb(51, 102, 153)");
  });
  it("alpha clamped below 0", () => {
    expectExactly(cssColor({ color: "#336699", alpha: -1 }), "rgba(51, 102, 153, 0)");
  });
  it("a non-number alpha counts as opaque", () => {
    expectExactly(cssColor({ color: "#336699", alpha: "half" }), "rgb(51, 102, 153)");
  });
  it("alphaFactor multiplies the alpha", () => {
    expectExactly(cssColor({ color: "#336699", alpha: 0.5 }, 0.5), "rgba(51, 102, 153, 0.25)");
  });
  it("a short hex is absent", () => {
    expectExactly(cssColor({ color: "#FFF" }), undefined);
  });
  it("a color name is absent", () => {
    expectExactly(cssColor({ color: "red" }), undefined);
  });
  it("a bare string is absent", () => {
    expectExactly(cssColor("#FF8800"), undefined);
  });
  it("nothing is absent", () => {
    expectExactly(cssColor(undefined), undefined);
  });
});

describe("alignmentOf", () => {
  it("absent is the center", () => {
    expectExactly(alignmentOf(undefined), {"h":"center","v":"center"});
  });
  it("absent takes the fallback", () => {
    expectExactly(alignmentOf(undefined, "top_start"), {"h":"start","v":"top"});
  });
  it("center", () => {
    expectExactly(alignmentOf("center"), {"h":"center","v":"center"});
  });
  it("top_start", () => {
    expectExactly(alignmentOf("top_start"), {"h":"start","v":"top"});
  });
  it("bottom_end", () => {
    expectExactly(alignmentOf("bottom_end"), {"h":"end","v":"bottom"});
  });
  it("center_start", () => {
    expectExactly(alignmentOf("center_start"), {"h":"start","v":"center"});
  });
  it("top_center", () => {
    expectExactly(alignmentOf("top_center"), {"h":"center","v":"top"});
  });
  it("an unknown value is the center on both axes", () => {
    expectExactly(alignmentOf("upper_left"), {"h":"center","v":"center"});
  });
});

describe("flexAlign", () => {
  it("start", () => {
    expectExactly(flexAlign("start"), "flex-start");
  });
  it("top", () => {
    expectExactly(flexAlign("top"), "flex-start");
  });
  it("end", () => {
    expectExactly(flexAlign("end"), "flex-end");
  });
  it("bottom", () => {
    expectExactly(flexAlign("bottom"), "flex-end");
  });
  it("center", () => {
    expectExactly(flexAlign("center"), "center");
  });
});

describe("isAlignment", () => {
  it("one of the 9 values", () => {
    expectExactly(isAlignment("bottom_center"), true);
  });
  it("an unknown value", () => {
    expectExactly(isAlignment("middle"), false);
  });
  it("an inherited property name", () => {
    expectExactly(isAlignment("toString"), false);
  });
  it("a non-string", () => {
    expectExactly(isAlignment(3), false);
  });
});

describe("originCss", () => {
  it("absent is the top left corner", () => {
    expectExactly(originCss(undefined), "0% 0%");
  });
  it("bottom_end", () => {
    expectExactly(originCss("bottom_end"), "100% 100%");
  });
  it("center", () => {
    expectExactly(originCss("center"), "50% 50%");
  });
  it("an unknown value is top_start", () => {
    expectExactly(originCss("bogus"), "0% 0%");
  });
  it("null is top_start", () => {
    expectExactly(originCss(null), "0% 0%");
  });
});

describe("gradientStops", () => {
  it("no gradient", () => {
    expectExactly(gradientStops(undefined), []);
  });
  it("stops that are not a list", () => {
    expectExactly(gradientStops({ stops: "red" }), []);
  });
  it("stops with locations", () => {
    expectExactly(gradientStops({ stops: [{ color: { color: "#FF0000" }, location: 0.2 }, { color: { color: "#0000FF", alpha: 0.5 }, location: 0.8 }] }), [{"color":{"color":"#FF0000"},"location":0.2},{"color":{"color":"#0000FF","alpha":0.5},"location":0.8}]);
  });
  it("stops without locations are spread evenly", () => {
    expectExactly(gradientStops({ stops: [{ color: { color: "#FF0000" } }, { color: { color: "#0000FF", alpha: 0.5 } }, { color: { color: "#FF0000" } }] }), [{"color":{"color":"#FF0000"},"location":0},{"color":{"color":"#0000FF","alpha":0.5},"location":0.5},{"color":{"color":"#FF0000"},"location":1}]);
  });
  it("a single stop sits at 0", () => {
    expectExactly(gradientStops({ stops: [{ color: { color: "#FF0000" } }] }), [{"color":{"color":"#FF0000"},"location":0}]);
  });
  it("a stop without a color is skipped", () => {
    expectExactly(gradientStops({ stops: [{ color: { color: "#FF0000" } }, { color: null }, { location: 0.5 }, { color: { color: "#0000FF", alpha: 0.5 } }] }), [{"color":{"color":"#FF0000"},"location":0},{"color":{"color":"#0000FF","alpha":0.5},"location":1}]);
  });
  it("a non-object stop ends the list", () => {
    expectExactly(gradientStops({ stops: [{ color: { color: "#FF0000" } }, "x", { color: { color: "#0000FF", alpha: 0.5 } }] }), [{"color":{"color":"#FF0000"},"location":0}]);
  });
  it("a color without a string hex ends the list", () => {
    expectExactly(gradientStops({ stops: [{ color: { color: "#FF0000" } }, { color: { color: 3 } }, { color: { color: "#0000FF", alpha: 0.5 } }] }), [{"color":{"color":"#FF0000"},"location":0}]);
  });
  it("a non-number alpha ends the list", () => {
    expectExactly(gradientStops({ stops: [{ color: { color: "#FF0000" } }, { color: { color: "#00FF00", alpha: "x" } }] }), [{"color":{"color":"#FF0000"},"location":0}]);
  });
  it("a non-number location ends the list", () => {
    expectExactly(gradientStops({ stops: [{ color: { color: "#FF0000" } }, { color: { color: "#0000FF", alpha: 0.5 }, location: "end" }] }), [{"color":{"color":"#FF0000"},"location":0}]);
  });
  it("a null location is spread evenly", () => {
    expectExactly(gradientStops({ stops: [{ color: { color: "#FF0000" }, location: null }, { color: { color: "#0000FF", alpha: 0.5 } }] }), [{"color":{"color":"#FF0000"},"location":0},{"color":{"color":"#0000FF","alpha":0.5},"location":1}]);
  });
});

describe("cssGradient", () => {
  it("no stops", () => {
    expectExactly(cssGradient({ stops: [] }), undefined);
  });
  it("top to bottom by default", () => {
    expectExactly(cssGradient({ stops: [{ color: { color: "#FF0000" } }, { color: { color: "#0000FF", alpha: 0.5 } }] }), "linear-gradient(180deg, rgb(255, 0, 0) 0%, rgba(0, 0, 255, 0.5) 100%)");
  });
  it("start to end", () => {
    expectExactly(cssGradient({ start: "center_start", end: "center_end", stops: [{ color: { color: "#FF0000" } }, { color: { color: "#0000FF", alpha: 0.5 } }] }), "linear-gradient(90deg, rgb(255, 0, 0) 0%, rgba(0, 0, 255, 0.5) 100%)");
  });
  it("a diagonal with locations", () => {
    expectExactly(cssGradient({ start: "top_start", end: "bottom_end", stops: [{ color: { color: "#FF0000" }, location: 0.25 }, { color: { color: "#0000FF", alpha: 0.5 }, location: 0.75 }] }), "linear-gradient(135deg, rgb(255, 0, 0) 25%, rgba(0, 0, 255, 0.5) 75%)");
  });
  it("the same start and end paint the first color", () => {
    expectExactly(cssGradient({ start: "center", end: "center", stops: [{ color: { color: "#FF0000" } }, { color: { color: "#0000FF", alpha: 0.5 } }] }), "linear-gradient(rgb(255, 0, 0), rgb(255, 0, 0))");
  });
  it("alphaFactor fades every stop", () => {
    expectExactly(cssGradient({ stops: [{ color: { color: "#FF0000" } }, { color: { color: "#0000FF", alpha: 0.5 } }] }, 0.5), "linear-gradient(180deg, rgba(255, 0, 0, 0.5) 0%, rgba(0, 0, 255, 0.25) 100%)");
  });
  it("an invalid hex is transparent", () => {
    expectExactly(cssGradient({ stops: [{ color: { color: "red" } }, { color: { color: "#0000FF", alpha: 0.5 } }] }), "linear-gradient(180deg, transparent 0%, rgba(0, 0, 255, 0.5) 100%)");
  });
  it("an unknown point is top_start", () => {
    expectExactly(cssGradient({ start: "nowhere", stops: [{ color: { color: "#FF0000" } }, { color: { color: "#0000FF", alpha: 0.5 } }] }), "linear-gradient(153.435deg, rgb(255, 0, 0) 0%, rgba(0, 0, 255, 0.5) 83.333%)");
  });
});

describe("resolveEdges", () => {
  it("not a list", () => {
    expectExactly(resolveEdges({ anchor: "all", constant: 8 }), undefined);
  });
  it("no honored anchor", () => {
    expectExactly(resolveEdges([{ anchor: "diagonal", constant: 8 }, { anchor: "top" }]), undefined);
  });
  it("all", () => {
    expectExactly(resolveEdges([{ anchor: "all", constant: 8 }]), {"top":8,"bottom":8,"start":8,"end":8,"all":8});
  });
  it("a specific anchor wins over its axis, which wins over all", () => {
    expectExactly(resolveEdges([{ anchor: "all", constant: 4 }, { anchor: "vertical", constant: 10 }, { anchor: "top", constant: 2 }]), {"top":2,"bottom":10,"start":4,"end":4,"all":4});
  });
  it("horizontal with the fallback elsewhere", () => {
    expectExactly(resolveEdges([{ anchor: "horizontal", constant: 16 }], 5), {"top":5,"bottom":5,"start":16,"end":16});
  });
  it("left and right are absolute, left to right", () => {
    expectExactly(resolveEdges([{ anchor: "left", constant: 3 }, { anchor: "right", constant: 7 }]), {"top":0,"bottom":0,"start":3,"end":7});
  });
  it("left and right are absolute, right to left", () => {
    expectExactly(resolveEdges([{ anchor: "left", constant: 3 }, { anchor: "right", constant: 7 }], 0, "rtl"), {"top":0,"bottom":0,"start":7,"end":3});
  });
  it("a directional and an absolute anchor add up", () => {
    expectExactly(resolveEdges([{ anchor: "horizontal", constant: 20 }, { anchor: "start", constant: 4 }, { anchor: "left", constant: 6 }]), {"top":0,"bottom":0,"start":10,"end":20});
  });
  it("the first entry of a repeated anchor wins", () => {
    expectExactly(resolveEdges([{ anchor: "top", constant: 1 }, { anchor: "top", constant: 9 }]), {"top":1,"bottom":0,"start":0,"end":0});
  });
  it("unknown anchors and invalid entries are ignored", () => {
    expectExactly(resolveEdges(["x", null, { anchor: "middle", constant: 3 }, { anchor: "bottom", constant: "4" }, { anchor: "end", constant: 12 }]), {"top":0,"bottom":0,"start":0,"end":12});
  });
});

describe("paddingCss", () => {
  it("no edges", () => {
    expectExactly(paddingCss(), {"paddingTop":0,"paddingBottom":0,"paddingInlineStart":0,"paddingInlineEnd":0});
  });
  it("edges", () => {
    expectExactly(paddingCss({ top: 1, bottom: 2, start: 3, end: 4 }), {"paddingTop":1,"paddingBottom":2,"paddingInlineStart":3,"paddingInlineEnd":4});
  });
});

describe("blurSigma", () => {
  it("a zero radius", () => {
    expectExactly(blurSigma(0), 0);
  });
  it("a negative radius", () => {
    expectExactly(blurSigma(-3), 0);
  });
  it("a radius", () => {
    expectExactly(blurSigma(10), 6.2735);
  });
});

describe("textStyleCss", () => {
  it("no style takes the defaults", () => {
    expectExactly(textStyleCss(undefined, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif","lineHeight":"20.288px"});
  });
  it("the default color and the scale", () => {
    expectExactly(textStyleCss({}, { fontSize: 15, color: "#123456", scale: 2 }), {"fontSize":30,"fontWeight":400,"fontFamily":"-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif","color":"#123456","lineHeight":"35.802px"});
  });
  it("every field", () => {
    expectExactly(textStyleCss({ font_size: 20, font_weight: "semi_bold", foreground_color: { color: "#FF0000" }, italic: true, letter_spacing: 0.5, word_spacing: 2, height: 1.5 }, { fontSize: 17, color: "#000000" }), {"fontSize":20,"fontWeight":600,"fontFamily":"-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif","color":"rgb(255, 0, 0)","fontStyle":"italic","letterSpacing":0.5,"wordSpacing":2,"lineHeight":1.5});
  });
  it("an unknown weight is regular", () => {
    expectExactly(textStyleCss({ font_weight: "extra" }, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif","lineHeight":"20.288px"});
  });
  it("iOS lines with the deprecated line_height", () => {
    expectExactly(textStyleCss({ font_size: 17, line_height: 24 }, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif","lineHeight":"27.288px"});
  });
  it("a zero height falls back to iOS lines", () => {
    expectExactly(textStyleCss({ height: 0 }, { fontSize: 16 }), {"fontSize":16,"fontWeight":400,"fontFamily":"-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif","lineHeight":"19.094px"});
  });
  it("a custom font keeps line_height as extra spacing", () => {
    expectExactly(textStyleCss({ font_family: "Inter", line_height: 24 }, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"\"Inter\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif","lineHeight":"27.4px"});
  });
  it("the monospaced design without line_height", () => {
    expectExactly(textStyleCss({ font_design: "monospaced" }, { fontSize: 13 }), {"fontSize":13,"fontWeight":400,"fontFamily":"ui-monospace, \"SF Mono\", Menlo, monospace"});
  });
  it("a decoration with its style, color and thickness", () => {
    expectExactly(textStyleCss({ decoration: "line_through", decoration_style: "wavy", decoration_color: { color: "#00FF00" }, decoration_thickness: 2 }, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif","lineHeight":"20.288px","textDecorationLine":"line-through","textDecorationStyle":"wavy","textDecorationColor":"rgb(0, 255, 0)","textDecorationThickness":"0.133em"});
  });
  it("an unknown decoration style is left out", () => {
    expectExactly(textStyleCss({ decoration: "underline", decoration_style: "zigzag", decoration_thickness: -1 }, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif","lineHeight":"20.288px","textDecorationLine":"underline"});
  });
  it("an unknown decoration is left out", () => {
    expectExactly(textStyleCss({ decoration: "strike", decoration_style: "solid" }, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif","lineHeight":"20.288px"});
  });
  it("shadows default to Flutter's Shadow", () => {
    expectExactly(textStyleCss({ shadows: [{}, { color: { color: "#FF0000", alpha: 0.5 }, offset_x: 1, offset_y: 2, blur_radius: 4 }, "x", { blur_radius: -2 }] }, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif","lineHeight":"20.288px","textShadow":"0px 0px 0px rgb(0, 0, 0), 1px 2px 5.619px rgba(255, 0, 0, 0.5), 0px 0px 0px rgb(0, 0, 0)"});
  });
  it("fallbacks after the default font", () => {
    expectExactly(textStyleCss({ font_family_fallback: ["Noto Sans", "", 3, "Emoji\"Font"] }, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif, \"Noto Sans\", \"EmojiFont\"","lineHeight":"20.288px"});
  });
  it("a family with its fallbacks", () => {
    expectExactly(textStyleCss({ font_family: "My \"Font\"", font_family_fallback: ["Noto Sans"] }, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"\"My Font\", \"Noto Sans\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif"});
  });
  it("a rounded family is the rounded stack", () => {
    expectExactly(textStyleCss({ font_family: "SF Pro Rounded" }, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"ui-rounded, \"SF Pro Rounded\", -apple-system, system-ui, sans-serif"});
  });
  it("the serif design wins over a family", () => {
    expectExactly(textStyleCss({ font_design: "serif", font_family: "Inter" }, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"ui-serif, \"New York\", Georgia, serif","lineHeight":"20.288px"});
  });
  it("the default design wins over a family", () => {
    expectExactly(textStyleCss({ font_design: "default", font_family: "Inter", line_height: 20 }, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif","lineHeight":"23.288px"});
  });
  it("the rounded design", () => {
    expectExactly(textStyleCss({ font_design: "rounded" }, { fontSize: 17 }), {"fontSize":17,"fontWeight":400,"fontFamily":"ui-rounded, \"SF Pro Rounded\", -apple-system, system-ui, sans-serif","lineHeight":"20.288px"});
  });
});

describe("iosLines", () => {
  it("a height multiplier", () => {
    expectExactly(iosLines({ height: 1.2 }, 17), undefined);
  });
  it("the monospaced design", () => {
    expectExactly(iosLines({ font_design: "monospaced" }, 17), undefined);
  });
  it("a custom family", () => {
    expectExactly(iosLines({ font_family: "Inter" }, 17), undefined);
  });
  it("a custom family with a system design", () => {
    expectExactly(iosLines({ font_family: "Inter", font_design: "serif" }, 17), {"natural":20.2878,"extra":0});
  });
  it("no style", () => {
    expectExactly(iosLines(undefined, 17), {"natural":20.2878,"extra":0});
  });
  it("line_height adds extra spacing", () => {
    expectExactly(iosLines({ line_height: 24 }, 17), {"natural":20.2878,"extra":7});
  });
  it("a line_height below the font size adds none", () => {
    expectExactly(iosLines({ line_height: 10 }, 17), {"natural":20.2878,"extra":0});
  });
});

describe("textRunCss", () => {
  it("no background", () => {
    expectExactly(textRunCss({}), undefined);
  });
  it("a background color", () => {
    expectExactly(textRunCss({ background_color: { color: "#FFFF00", alpha: 0.4 } }), {"backgroundColor":"rgba(255, 255, 0, 0.4)"});
  });
});

describe("lineLimitCss", () => {
  it("no limit", () => {
    expectExactly(lineLimitCss(undefined), {});
  });
  it("zero lines", () => {
    expectExactly(lineLimitCss(0), {});
  });
  it("one line", () => {
    expectExactly(lineLimitCss(1), {"whiteSpace":"nowrap","overflow":"hidden","textOverflow":"ellipsis"});
  });
  it("three lines", () => {
    expectExactly(lineLimitCss(3), {"display":"-webkit-box","WebkitBoxOrient":"vertical","WebkitLineClamp":3,"overflow":"hidden"});
  });
});

describe("shadowCss", () => {
  it("no shadow", () => {
    expectExactly(shadowCss(undefined), undefined);
  });
  it("an empty shadow", () => {
    expectExactly(shadowCss({}), undefined);
  });
  it("a full shadow", () => {
    expectExactly(shadowCss({ radius: 4, x: 1, y: 2, color: { color: "#000000", alpha: 0.2 } }), "1px 2px 8px rgba(0, 0, 0, 0.2)");
  });
  it("radius only ignores the offset and color", () => {
    expectExactly(shadowCss({ radius: 4, x: 1, y: 2, color: { color: "#FF0000" } }, true), "0px 0px 8px rgba(0, 0, 0, 0.33)");
  });
  it("an offset only", () => {
    expectExactly(shadowCss({ x: 0, y: 3 }), "0px 3px 0px rgba(0, 0, 0, 0.33)");
  });
  it("an invalid color takes the default", () => {
    expectExactly(shadowCss({ radius: 2, color: "black" }, false, "rgb(0, 0, 0)"), "0px 0px 4px rgb(0, 0, 0)");
  });
});

describe("borderCss", () => {
  it("no color", () => {
    expectExactly(borderCss({ width: 2 }), undefined);
  });
  it("the default width", () => {
    expectExactly(borderCss({ color: { color: "#FF0000" } }), "inset 0 0 0 1px rgb(255, 0, 0)");
  });
  it("a width", () => {
    expectExactly(borderCss({ color: { color: "#FF0000", alpha: 0.5 }, width: 2 }), "inset 0 0 0 2px rgba(255, 0, 0, 0.5)");
  });
  it("a zero width", () => {
    expectExactly(borderCss({ color: { color: "#FF0000" }, width: 0 }), undefined);
  });
});

describe("joinShadows", () => {
  it("none", () => {
    expectExactly(joinShadows(undefined, undefined), {});
  });
  it("the defined ones, in order", () => {
    expectExactly(joinShadows("0px 1px 2px red", undefined, "inset 0 0 0 1px blue"), {"boxShadow":"0px 1px 2px red, inset 0 0 0 1px blue"});
  });
});

describe("cssBlendMode", () => {
  it("multiply", () => {
    expectExactly(cssBlendMode("multiply"), "multiply");
  });
  it("color_dodge", () => {
    expectExactly(cssBlendMode("color_dodge"), "color-dodge");
  });
  it("normal", () => {
    expectExactly(cssBlendMode("normal"), undefined);
  });
  it("an unknown value", () => {
    expectExactly(cssBlendMode("bogus"), undefined);
  });
});

describe("boxPaintCss", () => {
  it("no paint", () => {
    expectExactly(boxPaintCss({}), {});
  });
  it("a color", () => {
    expectExactly(boxPaintCss({ color: { color: "#FF0000" } }), {"backgroundColor":"rgb(255, 0, 0)"});
  });
  it("a gradient hides the color", () => {
    expectExactly(boxPaintCss({ color: { color: "#FF0000" }, gradient: { stops: [{ color: { color: "#FF0000" } }, { color: { color: "#0000FF", alpha: 0.5 } }] } }), {"backgroundImage":"linear-gradient(180deg, rgb(255, 0, 0) 0%, rgba(0, 0, 255, 0.5) 100%)","backgroundSize":"100% 100%","backgroundPosition":"0% 0%","backgroundRepeat":"no-repeat"});
  });
  it("a gradient without stops keeps the color", () => {
    expectExactly(boxPaintCss({ color: { color: "#FF0000" }, gradient: { stops: [] } }), {"backgroundColor":"rgb(255, 0, 0)"});
  });
  it("an image that fills", () => {
    expectExactly(boxPaintCss({ image: { image_url: "https://x.test/a.png", content_mode: "fill", anchor: "center" } }), {"backgroundImage":"url(\"https://x.test/a.png\")","backgroundSize":"cover","backgroundPosition":"50% 50%","backgroundRepeat":"no-repeat"});
  });
  it("an image that fits", () => {
    expectExactly(boxPaintCss({ image: { image_url: "https://x.test/a.png", content_mode: "fit" } }), {"backgroundImage":"url(\"https://x.test/a.png\")","backgroundSize":"contain","backgroundPosition":"0% 0%","backgroundRepeat":"no-repeat"});
  });
  it("an image scaled", () => {
    expectExactly(boxPaintCss({ image: { image_url: "https://x.test/a.png", scale: { x: 0.5, y: 2 }, anchor: "bottom_end" } }), {"backgroundImage":"url(\"https://x.test/a.png\")","backgroundSize":"50% 200%","backgroundPosition":"100% 100%","backgroundRepeat":"no-repeat"});
  });
  it("an image without a url", () => {
    expectExactly(boxPaintCss({ image: { content_mode: "fill" } }), {});
  });
  it("overlays with blend modes, back to front", () => {
    expectExactly(boxPaintCss({ color: { color: "#0000FF", alpha: 0.5 }, image: { image_url: "a.png" }, overlays: [{ color: { color: "#FF0000" }, opacity: 0.5, blend_mode: "multiply" }, { gradient: { stops: [{ color: { color: "#FF0000" } }, { color: { color: "#0000FF", alpha: 0.5 } }] }, opacity: 2 }, { color: "x" }] }), {"backgroundColor":"rgba(0, 0, 255, 0.5)","backgroundImage":"linear-gradient(180deg, rgb(255, 0, 0) 0%, rgba(0, 0, 255, 0.5) 100%), linear-gradient(rgba(255, 0, 0, 0.5), rgba(255, 0, 0, 0.5)), url(\"a.png\")","backgroundSize":"100% 100%, 100% 100%, 100% 100%","backgroundPosition":"0% 0%, 0% 0%, 0% 0%","backgroundRepeat":"no-repeat","backgroundBlendMode":"normal, multiply, normal","isolation":"isolate"});
  });
  it("overlays without blend modes", () => {
    expectExactly(boxPaintCss({ overlays: [{ color: { color: "#FF0000" } }, { color: { color: "#0000FF", alpha: 0.5 }, blend_mode: "normal" }] }), {"backgroundImage":"linear-gradient(rgba(0, 0, 255, 0.5), rgba(0, 0, 255, 0.5)), linear-gradient(rgb(255, 0, 0), rgb(255, 0, 0))","backgroundSize":"100% 100%, 100% 100%","backgroundPosition":"0% 0%, 0% 0%","backgroundRepeat":"no-repeat"});
  });
});

describe("backgroundCss", () => {
  it("the default corner radius", () => {
    expectExactly(backgroundCss({}, { cornerRadius: 12, image: false }), {"borderRadius":12,"overflow":"hidden"});
  });
  it("a color with its own corner radius", () => {
    expectExactly(backgroundCss({ background_color: { color: "#FF0000" }, corner_radius: 4 }, { cornerRadius: 12, image: false }), {"backgroundColor":"rgb(255, 0, 0)","borderRadius":4,"overflow":"hidden"});
  });
  it("a capsule", () => {
    expectExactly(backgroundCss({ shape: "capsule", corner_radius: 4 }, { cornerRadius: 12, image: false }), {"borderRadius":9999,"overflow":"hidden"});
  });
  it("the default capsule shape", () => {
    expectExactly(backgroundCss({}, { cornerRadius: 12, image: false, defaultShape: "capsule" }), {"borderRadius":9999,"overflow":"hidden"});
  });
  it("a shape overrides the default capsule", () => {
    expectExactly(backgroundCss({ shape: "rounded_rectangle" }, { cornerRadius: 12, image: false, defaultShape: "capsule" }), {"borderRadius":12,"overflow":"hidden"});
  });
  it("the image and overlays are ignored without options.image", () => {
    expectExactly(backgroundCss({ gradient: { stops: [{ color: { color: "#FF0000" } }, { color: { color: "#0000FF", alpha: 0.5 } }] }, background_image: { image_url: "a.png" }, background_overlays: [{ color: { color: "#FF0000" } }] }, { cornerRadius: 0, image: false }), {"backgroundImage":"linear-gradient(180deg, rgb(255, 0, 0) 0%, rgba(0, 0, 255, 0.5) 100%)","backgroundSize":"100% 100%","backgroundPosition":"0% 0%","backgroundRepeat":"no-repeat","borderRadius":0,"overflow":"hidden"});
  });
  it("gradient, image and overlays with options.image", () => {
    expectExactly(backgroundCss({ background_color: { color: "#0000FF", alpha: 0.5 }, gradient: { stops: [{ color: { color: "#FF0000" } }, { color: { color: "#0000FF", alpha: 0.5 } }] }, background_image: { image_url: "a.png", content_mode: "fit" }, background_overlays: [{ color: { color: "#FF0000" }, blend_mode: "screen" }] }, { cornerRadius: 8, image: true }), {"backgroundColor":"rgba(0, 0, 255, 0.5)","backgroundImage":"linear-gradient(rgb(255, 0, 0), rgb(255, 0, 0)), url(\"a.png\"), linear-gradient(180deg, rgb(255, 0, 0) 0%, rgba(0, 0, 255, 0.5) 100%)","backgroundSize":"100% 100%, contain, 100% 100%","backgroundPosition":"0% 0%, 0% 0%, 0% 0%","backgroundRepeat":"no-repeat","backgroundBlendMode":"screen, normal, normal","isolation":"isolate","borderRadius":8,"overflow":"hidden"});
  });
});
