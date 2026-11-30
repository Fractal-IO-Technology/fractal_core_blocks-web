// The dependency rule, enforced at lint time (test/boundaries.test.ts proves each restriction):
//
//   @fractalio/react  ->  @fractalio/renderer-core (public entry only)
//   renderer-core: adapters -> application -> domain
//
// The core never imports React or the DOM layer, the domain never imports the outer layers,
// and the React package never reaches into the core's files.
import js from "@eslint/js";
import tseslint from "typescript-eslint";

const CORE = "packages/renderer-core";

const noReact = [
  { regex: "^(react|react-dom|react/.*|react-dom/.*|lucide-react)$", message: "renderer-core is pure TypeScript: React belongs in @fractalio/react." },
  { regex: "^@fractalio/react(/.*)?$", message: "renderer-core cannot depend on @fractalio/react." },
];
const layer = (outer, message) => ({ regex: `(^|/)(${outer.join("|")})(/|$)`, message });

/** One no-restricted-imports rule per area; a later block for the same files replaces the rule, so each lists all its patterns. */
const restrict = (files, patterns) => ({ files, rules: { "no-restricted-imports": ["error", { patterns }] } });

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "**/coverage/**"] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  restrict([`${CORE}/**/*.{ts,tsx}`], noReact),
  restrict([`${CORE}/src/application/**/*.ts`], [...noReact, layer(["adapters"], "application code depends on the domain and its own ports, never on adapters.")]),
  restrict([`${CORE}/src/domain/**/*.ts`], [...noReact, layer(["application", "adapters"], "the domain depends on nothing outside itself.")]),
  restrict(["packages/react/**/*.{ts,tsx}"], [
    { regex: "^@fractalio/renderer-core/.+", message: "import the core's public entry, @fractalio/renderer-core." },
    { regex: "^(\\.{1,2}/)+(.*/)?renderer-core/(src|dist)(/|$)", message: "import the core's public entry, @fractalio/renderer-core." },
  ]),
);
