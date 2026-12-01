// Equivalence tests: SchemaDiffService proxy vs substrate.getSchemaDiff.
// FEIP-7080.

import { strict as assert } from "assert";
import { LakebaseService } from "../../src/services/lakebaseService";
import { SchemaDiffService } from "../../src/services/schemaDiffService";
import {
  plantConfig,
  plantWorkspace,
  restoreSubstrate,
  stubSubstrate,
} from "./harness";

describe("equivalence: schema diff", () => {
  let lakebase: LakebaseService;
  let schemaDiff: SchemaDiffService;
  let restoreConfig: () => void;

  beforeEach(() => {
    // SchemaDiffService reads `lakebaseProjectId` from VS Code's
    // workspace config via getConfig() – plant a value so it sees
    // the test instance.
    restoreConfig = plantConfig({ lakebaseProjectId: "proj-x" });
    const ctx = plantWorkspace();
    lakebase = new LakebaseService();
    lakebase.setHostOverride(ctx.host);
    lakebase.setProjectIdOverride(ctx.projectId);
    schemaDiff = new SchemaDiffService(lakebase);
  });

  afterEach(() => {
    restoreSubstrate();
    restoreConfig();
  });

  it("compareBranchSchemas – forwards { instance, branch, database } and preserves substrate result + timestamp", async () => {
    const tracker = stubSubstrate("getSchemaDiff", {
      branchName: "br-feature",
      timestamp: "2026-05-01T00:00:00Z",
      added: [],
      removed: [],
      modified: [],
    });

    const result = await schemaDiff.compareBranchSchemas("br-feature", true);

    assert.strictEqual(tracker.callCount, 1);
    // database is now forwarded too (resolved via getProjectDatabase; with no
    // .env at the planted workspace it defaults to "databricks_postgres"). This
    // is the fix: omitting it made the diff query the default db instead of the
    // project's app database.
    assert.deepStrictEqual(tracker.firstCall!.args[0], {
      instance: "proj-x",
      branch: "br-feature",
      database: "databricks_postgres",
    });
    assert.strictEqual(result.branchName, "br-feature");
    assert.strictEqual(result.timestamp, "2026-05-01T00:00:00Z");
  });

  it("compareBranchSchemas – fills in timestamp when substrate omits it", async () => {
    stubSubstrate("getSchemaDiff", {
      branchName: "br-feature",
      timestamp: "",
      added: [],
      removed: [],
      modified: [],
    });

    const result = await schemaDiff.compareBranchSchemas("br-feature", true);
    assert.ok(result.timestamp, "timestamp must be filled when missing");
    // ISO 8601 sanity
    assert.match(result.timestamp, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  });

  // Scale-to-zero / branch isolation: a schema diff runs pg_dump, which wakes
  // the branch + comparison-tier compute. The SCM view's BACKGROUND auto path
  // must not re-wake an unchanged schema (branch/env churn, the 10-min TTL).
  it("autoCompareNeeded – a branch never dumped needs a compare", () => {
    assert.strictEqual(schemaDiff.autoCompareNeeded("br-new"), true);
  });

  it("autoCompareNeeded – false once dumped and migrations have not advanced; sticky diff survives clearCache", async () => {
    stubSubstrate("getSchemaDiff", {
      branchName: "br-feature",
      timestamp: "2026-05-01T00:00:00Z",
      added: [],
      removed: [],
      modified: [],
    });

    // The planted workspace has no migration dir, so getLatestMigrationMtime()
    // is 0 and stays 0 — modelling "migrations unchanged since the last dump".
    await schemaDiff.compareBranchSchemas("br-feature", true);

    // Already dumped, migrations unchanged → the auto path must NOT re-dump.
    assert.strictEqual(schemaDiff.autoCompareNeeded("br-feature"), false);
    assert.ok(schemaDiff.getCachedDiff("br-feature"), "diff is cached after a dump");

    // clearCache() (branch/env churn) wipes the live cache but MUST leave the
    // sticky record so the auto path still skips the re-dump and the panel can
    // render the last known diff instead of blanking.
    schemaDiff.clearCache();
    assert.strictEqual(
      schemaDiff.getCachedDiff("br-feature"),
      undefined,
      "live cache is cleared",
    );
    assert.strictEqual(
      schemaDiff.autoCompareNeeded("br-feature"),
      false,
      "sticky record survives clearCache → no re-wake",
    );
    assert.ok(
      schemaDiff.getLastKnownDiff("br-feature"),
      "last known diff survives clearCache for display",
    );
  });
});
