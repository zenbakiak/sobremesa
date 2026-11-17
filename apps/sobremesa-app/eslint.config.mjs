import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import jsxA11y from "eslint-plugin-jsx-a11y";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // eslint-config-next already registers the jsx-a11y plugin with a few rules; turn on the full recommended set.
  { rules: jsxA11y.flatConfigs.recommended.rules },
  // The shadcn registry ships components importing the `cn` npm package; ours lives in lib/utils (ADR-0009).
  {
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: [{ name: "cn", message: 'Import cn from "@/lib/utils" and remove the `cn` dependency.' }] },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "next-env.d.ts",
    "public/vendor/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);
