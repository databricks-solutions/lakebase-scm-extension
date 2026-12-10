// Generate coverage reports from raw V8 coverage (NODE_V8_COVERAGE) via c8's
// programmatic Report API. This bypasses c8's CLI, whose yargs dependency
// crashes on Node >= 26 ("require is not defined in ES module scope"); the
// library API is unaffected. Collect with:
//   NODE_V8_COVERAGE=coverage/tmp npm test && node scripts/c8-report.mjs
import { Report } from "c8";

const report = new Report({
  tempDirectory: process.env.NODE_V8_COVERAGE || "coverage/tmp",
  reportsDirectory: "coverage",
  reporter: ["lcovonly", "text-summary"],
  extension: [".ts"],
  include: ["src/**/*.ts"],
  exclude: [
    "**/*.d.ts",
    "**/*.test.ts",
    "test/**",
    "dist/**",
    "out/**",
    "node_modules/**",
    // Host-integration layer: the activation entrypoint, the tree/webview
    // providers, and the worker-thread bootstrap require the VS Code extension
    // host and are exercised by the integration tests (test/integration/),
    // not the unit suite. Unit coverage scopes to the service/helper layer.
    "src/extension.ts",
    "src/providers/**",
    "src/services/substrateWorker.ts",
  ],
  excludeNodeModules: true,
  all: true,
  src: ["src"],
  resolve: "",
  omitRelative: true,
  allowExternal: false,
  skipFull: false,
  wrapperLength: 0,
  excludeAfterRemap: false,
});

await report.run();
