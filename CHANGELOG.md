# Changelog

## 0.7.6 (2026-12-22)

Repoint to `@databricks-solutions/lakebase-scm-utils` **0.3.22** (from 0.3.8), and a branch-switch `.env` fix:
no database token is written to disk.

- **scm-utils 0.3.8 -> 0.3.22.** The extension scaffolds projects from the scm-utils it bundles
  (`scaffoldAll`, `deployWorkflows`, `deployScripts`, `installHooks`, `createProject`), so projects it creates
  now get the current templates: `run-tests.sh` with feature-scoped runs (`SFTDD_SCOPE_FILES`) and a CI-faithful
  schema reset; an absolute `core.hooksPath` so the post-checkout hook fires in a linked worktree; clearer
  `flyway-migrate.sh` failures (a deleted branch is named as the cause); the CI workflows' npm-proxy probe as a
  ranged GET; the scaffolded app's `/health` `serve_id`, capture/conftest fixes and the "Made with Consort"
  footer. Runtime calls pick up the 0.3.9-0.3.22 fixes too: `createLongRunningBranch` retries transient git
  network failures; the Databricks CLI wrapper masks DSN passwords, allows 120 s for a paired-branch checkout,
  honours the project database on promote, and tags Consort traffic in the SDK user-agent; promote and
  migration helpers carry the parent-sync and resumable-promotion fixes. See the scm-utils CHANGELOG for the
  full list.
- **Smaller package.** scm-utils no longer depends on the unused `@databricks/appkit`, so the `.vsix` drops from
  ~64 MB to ~23 MB (about 21,000 fewer files) with nothing the extension uses removed.

- **Switching branches writes only the connection metadata to `.env`, never a token.** The extension's `.env` update now mirrors `post-checkout.sh`: it writes `LAKEBASE_HOST`, `LAKEBASE_BRANCH_ID`, `LAKEBASE_ENDPOINT`, `DB_USERNAME`, and the database name, and strips any `DATABASE_URL` / `DB_PASSWORD`. A baked-in `DATABASE_URL` carried a Lakebase token that expires within the hour, and because the scaffolded app loads `.env` with override, it shadowed the app's runtime credential minting and the ephemeral verify database, so tests and the served app hit the wrong branch or failed auth after the token expired. The Java `application-local.properties` likewise carries no password (the app mints one at runtime).
- **The "already synced" check keys on the branch metadata.** The skip-a-redundant-rewrite check now matches `LAKEBASE_BRANCH_ID` + `LAKEBASE_HOST` instead of requiring a `postgresql://` `DATABASE_URL`, which the hook never writes; it was always false, so every switch re-wrote `.env`.
- **Packaging:** the `.vsix` excludes `coverage/` and dev artifacts.
- **Repository:** replay capture runs (`examples/replay/captures/`) are git-ignored, so a release never commits one.

## 0.7.5 (2026-12-10)

Repository and CI readiness; no change to the extension's runtime behavior.

- **Labs-readiness tooling:** Biome lint (lint-only) plus a lint CI step; a Node-safe c8 coverage config with a Codecov basis; Dependabot, CodeQL, and a gitleaks deep-history secret scan (`.gitleaks.toml` allowlists the synthetic CI-secret test fixtures and built-artifact history); a generated `THIRD-PARTY-NOTICES.md`; OSS meta (CONTRIBUTING / SECURITY / CODE_OF_CONDUCT / issue + PR templates); and a CD workflow that attaches the `.vsix` to the GitHub release on a `v*` tag.
- **README:** a short section on how the extension (the SCM / schema-diff / PR surface) relates to the Consort dashboard (run state).

## 0.7.4 (2026-11-30)

Scale-to-zero / branch-isolation fix for the schema diff.

- **The SCM view's background schema diff no longer re-wakes Lakebase compute for an unchanged schema.** A schema diff runs `pg_dump`, which opens a Postgres connection and resumes the compute for the branch AND its comparison tier. The always-visible Schema Changes view auto-ran that dump on a cache miss, and branch/env switches (`clearCache`) plus the 10-minute cache TTL made it re-fire with no user action — keeping feature/staging/production compute warm, which conflicts with scale-to-zero and branch isolation. The background auto-compare now runs **only when migration files have actually advanced** (or the branch was never dumped); a sticky last-dump record survives `clearCache` so an unchanged schema is never re-dumped, and the view still renders the last known diff. Explicit user refreshes are unchanged. (Control-plane tree / graph / status refreshes never opened a database connection and never woke compute.)

## 0.7.3 (2026-10-23)

- **chore(deps): bump `@databricks-solutions/lakebase-scm-utils` `0.3.2` -> `0.3.8`.**

## 0.7.2 (2026-10-16)

- **chore(deps): bump `@databricks-solutions/lakebase-scm-utils` `0.3.1` -> `0.3.2`** — Alembic `uv run` fallback for a never-synced uv project; Playwright self-allocates a free port.

## 0.7.1 (2026-10-13)

- **chore(deps): bump `@databricks-solutions/lakebase-scm-utils` `0.3.0` -> `0.3.1`** — the scaffold commits a registry-normalized `client/package-lock.json`.

## 0.7.0 (2026-10-13)

.NET (ASP.NET Core) projects, with EF Core or Flyway migrations. Repoints bundled `@databricks-solutions/lakebase-scm-utils` `0.2.51` -> `0.3.0`, which adds the .NET substrate.

- **Create New Project / Set Up Existing Project offer ".NET / ASP.NET Core".** Picking it asks a second question, "EF Core migrations" or "Flyway (SQL)", which is passed to the substrate scaffold as `migrationTool`. An existing .NET repo is detected from its `*.sln` / `*.csproj` and is not re-scaffolded.
- **Migrations tree and parsing handle both .NET layouts:** EF Core `Migrations/<timestamp>_<Name>.cs` (skipping `.Designer.cs` and the model snapshot) and Flyway `db/migrations/V{N}__*.sql`. `__EFMigrationsHistory` is treated as migration metadata, not user schema.
- **Run Migrations for .NET** goes through `scripts/flyway-migrate.sh` (wrapped in `refresh-token.sh`), which routes to the kit's `lakebase-schema-migrate` so the tool, credential, and tier guard match CI.
- `lakebaseSync.language` accepts `dotnet`.
- **chore(deps): bump `@databricks-solutions/lakebase-scm-utils` `0.2.51` -> `0.3.0`.**

## 0.6.28 (2026-10-11)

Repoint bundled scm-utils `0.2.50` -> `0.2.51`.

- **chore(deps): bump `@databricks-solutions/lakebase-scm-utils` `0.2.50` -> `0.2.51`** — drops timing/ETA provisioning narration; gitignores `.consort/drive.pid` and `.playwright-mcp/` scaffold transients.

## 0.6.27 (2026-10-11)

Repoint bundled scm-utils `0.2.49` -> `0.2.50`.

- **chore(deps): bump `@databricks-solutions/lakebase-scm-utils` `0.2.49` -> `0.2.50`** — teardown uses `--purge` hard delete (frees the project name for reuse).

## 0.6.26 (2026-10-09)

Repoint bundled scm-utils `0.2.46` -> `0.2.49` for the canonical CI token.

- **CI secrets sync mints the durable token.** The extension's `syncCiSecrets` now mints the 90-day `GitHub Actions (<repo>)` PAT via the substrate, replacing the old 24h token.
- **chore(deps): bump `@databricks-solutions/lakebase-scm-utils` `0.2.46` -> `0.2.49`.**

## 0.6.25 (2026-10-08)

- **The extension self-checks for a newer release on activation and offers to update.**

## 0.6.24 (2026-10-08)

Connection branding, plus scm-utils `0.2.45` -> `0.2.46`.

- **Substrate connections from the extension brand as `scm-extension/<v>`** via the generic `LAKEBASE_SCM_CLIENT` env (set at activation), landing in the owner's `pg_stat_activity`.
- **chore(deps): bump `@databricks-solutions/lakebase-scm-utils` `0.2.45` -> `0.2.46`** (generic `LAKEBASE_SCM_CLIENT` support + Node `/docs` scaffold).

## 0.6.23 (2026-09-26)

Repoint bundled scm-utils to `0.2.45`, plus schema-diff click + merge fixes.

- **Fix: clicking a table in the branch tree no longer fails with `command 'lakebaseSync.showTableDiff' not found` while the tree is refreshing.** Two causes: (1) the command was registered late in activation, after the tree view was already clickable — it now registers EARLY, before the tree views are created; (2) `branchTreeProvider.refresh()` fired a full-tree change on every trigger, keeping the tree in a "refreshing" state where the click failed to dispatch — it is now debounced (150ms trailing) so a burst of watcher events collapses into one refresh.
- **Merge button self-heals a stale scaffolded `merge.yml` before merging.** "Merge Pull Request" now refreshes a drifted promote workflow (`apply` → `apply-tier`) via the substrate before the merge, so the promote's CI migrate passes instead of failing on the tier guard. Best-effort; never blocks the merge.
- **Substrate worker resilience.** A concurrent call crashing the single shared worker no longer collateral-rejects unrelated in-flight calls — a worker-lifecycle failure retries once on a fresh worker (genuine substrate errors surface immediately, unretried).
- **chore(deps): bump `@databricks-solutions/lakebase-scm-utils` `0.2.44` -> `0.2.45`.**

## 0.6.18 (2026-09-17)

Repoint bundled scm-utils to v0.2.40 — completes the local-E2E free-port fix for the upgrade/append path.

- **chore(deps): bump `@databricks-solutions/lakebase-scm-utils` `v0.2.39` -> `v0.2.40`.** The E2E block the scaffolder/upgrade appends to `run-tests.sh` now self-allocates free ports (sources `port-utils.sh`, exports `E2E_BACKEND_PORT` / `E2E_CLIENT_PORT` / `VITE_PROXY_TARGET`), so a stale `:8000` / `:5173` can't hard-fail Playwright's webServer on the append path either (v0.2.39 covered the inline `run-tests.sh`; v0.2.40 covers the appended block).

## 0.6.17 (2026-09-17)

Repoint bundled scm-utils to v0.2.39 — scaffolded scripts resolve the substrate via `./scripts/lk` (no more `node_modules/.bin` trap).

- **chore(deps): bump `@databricks-solutions/lakebase-scm-utils` `v0.2.38` -> `v0.2.39`.** The extension's scaffolder now emits the fixed scripts: `refresh-token.sh`, `connect-main-branch.sh`, `delete-lakebase-branches.sh`, `set-production-db-secrets.sh`, and `sanitize-branch-name.sh` resolve the substrate through `./scripts/lk` (which auto-installs the shared cache) instead of a root `node_modules/.bin` path a scaffolded project never has, and no longer misdirect to `npm install`.

## 0.6.16 (2026-09-17)

Fix: "set up Lakebase" now adopts an already-existing project instead of hard-failing.

- **fix(setup): match the current "already exists" error so the adopt recovery path fires.** When the Lakebase project already exists in the workspace (a prior setup attempt created it), `create-project` errors "A project with this resource name already exists in the workspace." The adopt flow's recovery (resolve the default branch + wire `.env` locally) was gated on a stale regex (`project with such id already exists`) that no longer matches the CLI's wording, so setup hard-failed instead of adopting. Broadened the match to `/project.*already exists/i`; re-running "set up Lakebase" on an existing project now wires `.env` to it.

## 0.6.15 (2026-09-17)

Repoint bundled scm-utils to v0.2.38 — fixes "set up Lakebase" failing with "did not reach READY (state: unknown)".

- **chore(deps): bump `@databricks-solutions/lakebase-scm-utils` `v0.2.37` -> `v0.2.38`.** v0.2.37's post-create provisioning check required a project-level `current_state === "READY"` that the Lakebase API never returns, so "set up Lakebase" failed every time with `did not reach READY (state: unknown)`. v0.2.38 keys the check on project PRESENCE instead (still fail-closed on a genuinely absent project).

## 0.6.14 (2026-09-17)

Fix: "set up Lakebase" no longer prompts for a language (or re-scaffolds) on an already-scaffolded project.

- **fix(setup): detect the language for an existing project instead of prompting + re-scaffolding.** The adopt / "set up Lakebase" flow asked for the programming language and then ran `scaffoldAll`, which for an already-scaffolded project both prompted needlessly AND clobbered hand-written source (e.g. `main.py`'s `include_router` wiring, models, `scripts/*`, workflows). It now detects the language from marker files (`pom.xml` / `pyproject.toml` / `package.json`); when the project is already scaffolded it skips the language + runner pickers and the language-tree scaffold, wiring only `.env` + Lakebase. The picker + scaffold remain for a truly empty (greenfield) adopt.

## 0.6.13 (2026-09-17)

Repoint the bundled substrate to scm-utils v0.2.37 (fail-closed Lakebase provisioning + scaffold hardening).

- **chore(deps): bump `@databricks-solutions/lakebase-scm-utils` `v0.2.23` -> `v0.2.37`.** Picks up the fail-closed `createLakebaseProject` (verifies the project reached `READY` via `get-project` instead of fabricating success on an exit-0-but-not-provisioned create), the scaffolded `pyproject.toml` Starlette `<1.0` cap (unbreaks `include_router` on a fresh clone), the local-E2E free-port allocation, and every substrate fix between v0.2.23 and v0.2.37.

## 0.6.9 (2026-08-23)

Fixes the tree views showing "no data provider registered" / "no Lakebase project
configured" on a paired project – the root cause 0.6.8's startup-resilience work
didn't reach.

- **Guard project detection against a substrate throw.** `getConfig()` called the
  kit's `resolveMigrationLayout` unguarded; the ancient bundled substrate (beta.9)
  could throw on a newer Consort project's structure, and because `getConfig()`
  drives project detection (`hasProjectId`), that throw left the views empty even
  when `LAKEBASE_PROJECT_ID` was present. Migration-layout resolution is now wrapped
  – detection depends ONLY on `LAKEBASE_PROJECT_ID`, so a layout hiccup can never
  blank the trees again.
- **Bump `@databricks-solutions/lakebase-scm-utils` `v0.1.0-beta.9` -> `v0.2.6`.**
  The current substrate understands today's project structure and carries the
  central workspace-host resolution + de-sftdd fixes.

## 0.6.8 (2026-07-29)

Startup resilience + the `@databricks-solutions/lakebase-scm-utils` bump to
`v0.1.0-beta.9`. A paired project could open to the first-time-setup panel with
the tree views reporting "no data provider registered": the extension either
failed to load its substrate dependency or parked activation on a startup auth
prompt, so the views never registered. Activation is now non-blocking and the
welcome-view state re-derives itself.

### Fixed

- **A paired workspace no longer opens stuck on "first-time setup" / "no data
  provider registered."** Two independent startup faults, both fixed:
  - **Activation parked on the startup auth check.** The CLI-availability + auth
    warm-up ran with `await` before the tree data providers were registered, and
    its not-connected path shows a notification with a `Connect` button. A
    non-modal notification with an action does not auto-resolve, so `activate()`
    blocked until the user clicked and the branch/changes providers below it never
    registered. The whole warm-up is now fire-and-forget: the views always
    register, and auth resolves afterward.
  - **The welcome-view context was computed once, late in activation.** If `.env`
    gained `LAKEBASE_PROJECT_ID` after activation (a scaffold, a `connect`, a
    branch resync), the first-time-setup panel stuck until a manual window reload.
    `hasProjectId` is now set immediately from the config in hand at activation
    start, and recomputed by the `.env` watcher, so the panel clears on its own.

### Changed

- **Bumped `@databricks-solutions/lakebase-scm-utils` to `v0.1.0-beta.9`** (from
  `beta.3`), picking up the substrate's client-scaffold `.gitignore` fix and the
  apply-tier + lk-routing changes. The dependency ships inside the vsix
  (`node_modules` is packaged), so `vsce package` must run without
  `--no-dependencies`, packaging without it strips the substrate and the
  extension fails to load with `Cannot find module`.

Hermetic suite: 479 passing, zero failing.

## 0.6.7 (2026-06-30)

Auth-propagation fixes for spawned subprocesses. A GUI editor's extension host
does not inherit the user's shell env, so an exported `DATABRICKS_CONFIG_PROFILE`
or `GITHUB_TOKEN` never reaches the processes the extension spawns. The extension
now reads these pins from a source it can see (the project `.env`, or a setting).

### Fixed

- **Schema Changes no longer errors with profile ambiguity** when several
  `~/.databrickscfg` profiles point at the same workspace host. The profile is
  now resolved from an explicit pin (`lakebaseSync.databricksProfile` setting, or
  `.env` `DATABRICKS_CONFIG_PROFILE`), validated to name a real profile for that
  host, before host-matching. Previously the schema-diff worker spawned
  `databricks auth token` with no profile and the CLI could not disambiguate.
- **Create PR and self-hosted runner setup no longer fail with "Not Found" on a
  private (EMU) repo.** Two root causes, both fixed:
  - The editor's GitHub session can be a different identity than the one with
    repo access. The kit-delegated GitHub ops now use an explicit token pin
    (`lakebaseSync.githubToken` setting, or `.env` `GITHUB_TOKEN`) when present,
    so an EMU PAT is honored instead of the wrong editor session.
    `getConfiguredGitHubToken` also reads the project `.env`.
  - When the git remote uses an SSH host alias (common for EMU, e.g.
    `org-140212977@github-emu:databricks-field-eng/partner-asset-tracker.git`),
    owner/repo derivation only normalized a literal `git@github.com:` remote and
    mis-parsed the alias into a garbage owner, 404ing every owner/repo API call.
    The remote normalizer now extracts owner/repo after any host (SCP, `ssh://`,
    or `https://`, with or without a user) and re-homes it on github.com.

### Added

- **`lakebaseSync.databricksProfile` setting**: the `~/.databrickscfg` profile to
  pin for CLI auth (falls back to `.env` `DATABRICKS_CONFIG_PROFILE`). Set it when
  several profiles match the same workspace host.
- **Health Check now reports whether GitHub Actions is enabled.** When Actions is
  disabled for the repo (commonly an org policy on EMU repos that a repo admin
  cannot override), `pr.yml` / `merge.yml` silently never run: no migrations,
  tests, or schema-diff comment. Health Check now shows this explicitly with the
  remediation, turning a silent "CI never happened" into a visible, actionable
  finding.

## 0.6.6 (2026-06-29)

Greenfield hardening. Repins the substrate to `lakebase-app-dev-kit` v0.3.0-beta.5
(the matching kit fixes: Flyway baseline, pre-push warn-not-block, commit-time
schema-diff timeout, multi-schema diff, and create-project auth precondition +
warm-verify + slug rollback) and wires the create-flow surfacing on the
extension side. All fixes validated live on a real workspace.

### Fixed

- **Truthful SCM panels.** A commit that lands (even with a noisy
  `prepare-commit-msg` hook) reports success and clears the staged list instead
  of a false "Commit failed"; a push with nothing new reads as in-sync, not a
  failure; a real non-fast-forward is classified as "rejected" with a
  pull-first message instead of a generic error.
- **Per-table schema diff no longer crashes** on a branch whose parent is
  recorded only as a Lakebase resource path (the branch-name normalize is now
  null-safe). Confirmed live against a forked feature branch.

### Changed

- **Create-project surfaces substrate warnings.** The result now carries the
  substrate's non-fatal warnings (e.g. a failed kit warm), shown as a warning
  toast, so a create-time problem is visible instead of silently swallowed.
- **Create-project routes a Databricks auth failure to "Connect Workspace."**
  The substrate's up-front auth precondition fails before anything is created,
  so the command offers sign-in (not a misleading "Clean Up"). Auth-error
  detection is unified through the shared classifier.

## 0.6.4 (2026-06-15)

Schema-diff cache invalidation for non-Flyway migration tools.

### Fixed

- **Schema Changes panel no longer shows a stale "In Sync" for knex / Alembic / Rails projects.** The per-branch diff cache only invalidated when a new Flyway `V*.sql` file appeared (a hardcoded glob), so for projects using other migration tools the "a migration was applied" fast-path never fired and the panel served the pre-migration diff until the 10-minute age TTL or a manual refresh. It now invalidates against the project's detected migration filename pattern (Flyway `V*.sql`, knex/Node `<timestamp>_*.js|ts`, Alembic `versions/*.py`, ...), and falls back to the newest file in the migration directory when none match.

## 0.6.3 (2026-06-15)

Branch Diff + connection-resilience fixes.

### Fixed

- **`.env` stays source-able when a branch endpoint is not ready.** On a checkout/re-sync that raced a not-ready Lakebase endpoint, the connection writer emitted `DATABASE_URL=# ENDPOINT_NOT_READY ...` – a `#...` string on the right-hand side of the assignment, which is NOT a comment to a shell that sources `.env`. Any `set -e; source .env` consumer (shells, git hooks, tooling) aborted with `ENDPOINT_NOT_READY: command not found`. The not-ready path now writes empty, source-able values (`DATABASE_URL=`), keeping the human breadcrumb in a real comment line; same fix for the JDBC `application-local.properties` url.
- **Branch Diff Summary names the actual comparison base, not a hardcoded "main".** The empty code-changes message always read "No code changes vs main" regardless of the resolved base (while the Schema panel correctly showed e.g. "vs release"), which masked base-resolution failures. It now names the resolved base, and when the base cannot be resolved it says so instead of implying a clean diff.

## 0.6.2 (2026-06-14)

Branch + database resolution fixes for the schema diff and on checkout; moves the substrate to kit `v0.3.0-beta.3`.

### Fixed

- **Branch diff + table views target the project's database, not the Lakebase default.** The schema-diff call omitted the database, so it queried `databricks_postgres` (the Lakebase default) instead of the project's app database, returning an empty / in-sync diff for any project whose data lives in a non-default database. It now passes the resolved project database (`DB_NAME` / `PGDATABASE` / parsed `DATABASE_URL`).
- **`.env` re-syncs to the checked-out branch on every external checkout, tiers included.** The branch-change handler returned early for trunk/tier branches and only synced feature branches, so switching to (or through) a tier left `.env` – and therefore the running dev server and tests – pinned to the previous branch's database. It now re-points `.env` at whatever branch is checked out (trunk maps to the default branch; tier/feature by name); auto-create stays feature-only.

### Substrate

- Bumped to `@databricks-solutions/lakebase-app-dev-kit` `v0.3.0-beta.3`: `scm-prepare-pr` surfaces wrong-account guidance on a push 404; layering-clean gains a declaration-independent duplicate-class invariant + stale-flat-module-shadow detection; navigator->driver regression-diagnosis handoff; context-budget guard on warm-resume.

## 0.6.1 (2026-06-11)

Connect-flow reliability + named-tier protection.

### Changed

- **Protected tier = named AND long-running.** A long-running (no-expiry) Lakebase branch is now treated as a protected tier only when its name is in the protected set: the substrate default (`main`/`master`/`staging`/`dev`) UNION this project's overrides (configured trunk/staging/base + the new `lakebaseSync.tierNames` / `LAKEBASE_TIER_NAMES`). A long-running branch with an off-convention name (e.g. a `scratch` spike) is now an ordinary branch (deletable/renamable/auto-paired), as before tiers existed. The default set + matching logic live in the kit (source of truth); the extension only supplies the per-project overrides. Adds the `lakebaseSync.tierNames` setting.

### Fixed

- **Connect no longer aborts with "workspace selection cancelled/failed" on focus loss.** The workspace QuickPick is shown after a slow "Discovering Lakebase workspaces..." step; without `ignoreFocusOut` it auto-dismissed the moment window focus shifted (alt-tab, a browser/notification stealing focus during discovery), returning no selection. The picker and the "new workspace" host input now set `ignoreFocusOut: true`.
- **Stale profile cache self-heals after an external re-login.** `resolveProfileForHost` cached the host->valid-profile map once and only the extension's own login invalidated it. When a profile's OAuth refresh token expired and was fixed via an external `databricks auth login` in a terminal, the extension kept the stale "no valid profile" entry until a full window reload. It now rebuilds the map once on a miss (a cheap, no-auth config read), so the next call after any re-auth recovers.
- **Login no longer mints a duplicate host-mangled profile.** When connect couldn't resolve a profile (e.g. the valid one's token was momentarily expired), the login fallback created a brand-new profile named after the host (`host_with_underscores`), leaving two `~/.databrickscfg` entries for one host – which then confused host-based resolution. The fallback now reuses any existing profile for the host (valid or not, re-authenticating it in place via `anyProfileNameForHost`) and only mints a new name for a genuinely new workspace.

## 0.6.0 (2026-06-05)

A hotfix on top of 0.5.17 that ships the **Schema Diff command activation fix** and moves the substrate onto the **first kit beta**, `v0.3.0-beta.0`.

### Fixed

- **`lakebaseSync.showTableDiff` no longer raises "command not found".** The command was registered late in activation (after the tree views were created), so clicking Schema Diff before activation finished hit an unregistered command. It is now registered as soon as its provider is constructed, before any `await` or `createTreeView`, closing the activation race.

### Substrate

- **Kit pin bumped to `v0.3.0-beta.0`** (graduating from the alpha series). This is the first beta on the 0.3.0 line: it ships the artifact-conformance gate, structured agent logging, the per-role-agent contracts, NFRs on `architecture.json`, explicit artifact authorship (`feature-request.md` / `feature-spec.{md,json}` / `product-overview.md`), and canonical SCM feature-branch naming.

## 0.5.17 (2026-06-05)

The headline theme is **Databricks auth is reliable on multi-workspace machines**: the extension and the substrate now resolve and pin the right CLI profile for a project's host, so branch switches and credential mints stop failing with "Unable to load OAuth Config" when a developer has several `~/.databrickscfg` profiles. Plus the Tier-3 leg of the DRY consolidation and a kit bump to `v0.3.0-alpha.57`. 442/442 mocha tests pass; tsc clean.

### Fixed: multi-workspace auth

- **`resolveProfileForHost` requires a unique VALID match.** It was last-write-wins over all profiles and ignored the `valid` flag, so a host served by several profiles (or a stale/invalid entry) could be cached and passed to the CLI. It now builds the host map from valid profiles only and returns a name only when exactly one valid profile matches the host; ambiguous or none falls back to the CLI's own resolution.
- **Schema-diff and migration CLI calls now attach the resolved profile.** Both went through a host-only env wrapper; because `withDatabricksHostEnv` mutates the global `process.env` and clears `DATABRICKS_CONFIG_PROFILE` in its `finally`, a host-only call racing the credential mint could strip the mint's profile and leave a bare host ("Unable to load OAuth Config"). Both now route through `LakebaseService.withHostEnv` (host + profile).
- **`withDatabricksHostEnv` is ref-counted.** Concurrent calls wanting the same host + profile share one `process.env` mutation (save on first enter, restore on last exit); a conflicting different-host call waits for full unwind. This closes the residual race where one call's restore stripped the profile mid-flight of another's child process.
- **Branch switch skips the redundant credential mint.** The git checkout fires the project's post-checkout hook, which already syncs `.env`. The extension now detects that (`envReflectsBranch`) and skips its own `syncConnection`, removing the duplicate mint and the concurrent host-scoped call that widened the race; it falls back to `syncConnection` only when the hook was absent or did not run.

### Changed: DRY / service-layer consolidation (Tier 3)

- **One source for status presentation, by domain** (`utils/statusPresentation.ts`, vscode-free): `CI_STATUS`, `CHECK_CONCLUSION`, `REVIEW_DECISION`, `REVIEW_STATE`, `SYNC_STATE`, plus `workflowRunStyle` + `resolveStatusStyle`. Adopted by pullRequestTree, schemaScmProvider, runnerTreeProvider, statusBarProvider, and branchTreeProvider (which also dropped its dead local status maps for `theme.ts`).
- **One placeholder-tree base** (`providers/scmStateTree.ts`): `ScmStateTreeProvider` + `scmStateToTreeItem`; the merges / migrations / lakebase-schema trees collapse to thin subclasses.
- **One open/diff dispatch** (`utils/fileRow.ts` `buildFileDiffCommand`): added opens the file, deleted opens the merge-base (or nothing), otherwise diffs against the merge-base (honoring renamed paths). Adopted by pullRequestTree, schemaScmProvider, branchTreeProvider. New hermetic coverage written first for each util.

### Substrate

- **Kit pin bumped to `v0.3.0-alpha.57`.** Adds profile auto-pin so a project's `.env` survives the auth preflight on multi-workspace machines: a `lakebase-resolve-profile` CLI + `ensureProfilePinned` heal wired into the post-checkout hook (self-heals before its preflight), the `sync-env` branch ops, and a `lakebase-doctor --fix` remediation. Names the workspace host's unique valid profile and pins `DATABRICKS_CONFIG_PROFILE` next to `DATABRICKS_HOST`.

## 0.5.16 (2026-06-04)

The headline theme is **the new-project / set-up wizard and Databricks auth now work end to end**, plus a large DRY / service-layer consolidation. First changelog entry since 0.5.11; the intervening 0.5.12 to 0.5.15 tags shipped the day-zero defect fixes, the shell-thinning kit pin, the full-`node_modules` VSIX bundling fix, and the git-init prompt. 372/372 mocha tests pass; tsc clean. Kit pin unchanged at `v0.3.0-alpha.55`.

### Fixed: setup + auth wizard

- **`databricks auth login` runs in the background, no terminal pane.** All three auth entry points (connect-workspace, the create + adopt wizards, and the refresh-token recovery) spawn the CLI as a hidden child process; the user just sees a progress notification and the browser tab. A pre-check skips login entirely when the target profile is already authenticated.
- **`localhost:8020` callback survives the browser redirect.** The previous flow polled `current-user me` and killed the login process the instant a (cached) token check passed, tearing down the OAuth callback server before the browser redirected back ("localhost:8020 cannot be reached"). The process now runs to its own exit; cancel and a 5-minute deadline are the only early-termination paths.
- **CLI calls receive `DATABRICKS_CONFIG_PROFILE`.** Project create/adopt/scaffold shelled out with only `DATABRICKS_HOST` set, so the CLI could not resolve OAuth config ("Unable to load OAuth Config") even though the wizard's own auth check passed. A public `LakebaseService.withHostEnv` now wraps the kit primitives with the resolved host + profile.
- **`templates/project` resolves at runtime.** Webpack was inlining the kit, so its `import.meta.url`-based template locator pointed at the extension's `dist` instead of `node_modules/.../templates/project` ("Could not locate templates/project tree"). The kit is now a webpack external, loaded from the vsix-shipped `node_modules`, where its `__filename` is correct. VSIX drops ~0.65 MB (no duplicated kit code).
- **No-folder setup routes forward.** Running setup with no folder open offers **Create New Project** (picks a name + location) or **Open Folder**, instead of a dead-end "Open a project folder first" error.
- **Adopt path is idempotent + GitHub-aware.** If the Lakebase project already exists server-side (a prior partial run), the adopt path recovers (resolves the default branch, writes `.env`, scaffolds) instead of failing on "project with such id already exists". It now also scaffolds the language tree and runs a GitHub step.
- **Connect-to-workspace no longer dead-ends on an unbound folder.** After connecting, if the folder has no `LAKEBASE_PROJECT_ID` it offers to set one up rather than silently showing nothing.
- **Same-version VSIX reinstalls prompt to reload.** The install watcher now fires on a same-version rebuild (mtime + size fingerprint), not only on a higher version.

### Fixed: GitHub flow

- **Unified GitHub selection.** The adopt setup and a new tree affordance share one `setUpGitHubRemoteForFolder` helper (Create repo / Connect existing / Skip); no more split "popup early, wizard-level prompt later".
- **Connect requires a real repository.** A bare account URL (`github.com/owner`) is rejected; the repo's existence is verified before `origin` is wired, and a missing repo offers to create one (so the folder is never left with a dangling remote and "no project").
- **Tree-view "Attach GitHub Repository".** Shown in the Lakebase Branches title bar when the folder has no remote, so a skipped/interrupted GitHub step can be completed any time.
- **URL inputs tolerate pasted invisible characters** (NBSP, zero-width space, BOM).

### Changed: create wizard

- **Separate, editable Lakebase project id** collected at step 2 of 9 (defaults to the project name), so the folder name and the Lakebase project id can differ. The redundant trailing "Lakebase project name" prompt is gone; wizard steps renumbered to /9.

### Changed: DRY / service-layer consolidation

Business logic that invokes a CLI, parses output, resolves config, or mutates remote/db state was moved out of the UI layer into services, and duplicated blocks collapsed to a single source of truth. Two latent bugs fixed in passing: three divergent `github.com` owner/repo regexes (now one `GitService.getOwnerRepo`), and a migrate-command map that dropped the `refresh-token.sh` wrapper in one copy (now `SchemaMigrationService.buildMigrateCommand`, always wrapped).

- One workspace-select+auth path (`selectAndAuthenticateWorkspace`), one GitHub helper, shared `pickLakebaseLanguage` / `pickLakebaseRunner`, shared `src/utils/text.ts` (`stripInvisibles` / `validateDatabricksHostInput`).
- `LakebaseService.resolveBranchForGitBranch` (trunk vs named); intra-service helpers `parseCliJsonList`, `fetchCurrentUser`, `branchCall` (lakebase), `parseNameStatus` + `parentCandidates` reuse (git), `latestDiagLog` (runner), `parseColumnLines` (schema diff), `loadCommitFiles` (diff).
- One `src/utils/databricksEnv.ts` `withDatabricksHostEnv` util replacing three hand-rolled host-mutation copies.
- `runnerService` reads `.env` via the shared `parseEnvFile` (which now strips surrounding quotes for every reader).

### Substrate

- **Kit pin unchanged: `v0.3.0-alpha.55`.** No kit changes this release; the extension stays pinned to alpha.55.

## 0.5.11 (2026-06-02)

The headline theme is **`git checkout -b feature/x` now works on workspaces with short branch-expiration policies**, plus a structural cleanup that eliminates the extension's substrate-template duplication.

### Fixed

- **Workspace TTL auto-recovery (kit).** Workspaces enforce a maximum branch-expiration policy that the Lakebase API does not directly expose. The kit's `createFeatureBranch` defaults to a 30-day TTL; some workspaces cap below this and rejected the create with `expiration time exceeds the maximum expiration time`, leaving the user with a half-finished checkout. The kit now self-heals: on a TTL-too-long rejection it probes `databricks postgres get-project` for `history_retention_duration` (a conservative upper bound for the cap) and retries with `min(originalTtl, retention)`. Retention is cached per-instance for the rest of the session. Surfaced by the partner-asset-tracker workflow on 2026-06-02.

### Changed

- **Extension no longer ships its own `templates/project/` copy.** The substrate already bundles the templates via the kit npm package; the extension was overriding the substrate's resolver with a stale duplicate that had drifted 131+ lines from the kit's canonical copy (including the recent `SCRIPT_DIR` bug fix). The extension now lets the substrate auto-resolve via `findTemplatesDir` from the kit's `node_modules` location. The Playwright "Install Reference Config" command also reads from the kit's bundled location via `require.resolve`. VSIX shrinks from 246 files / 1.40MB to 179 files / 1.25MB.

### Substrate

- **Kit pin: `v0.3.0-alpha.38` -> `v0.3.0-alpha.39`.** alpha.39 ships the TTL auto-recovery (parse/min/cache helpers) and the prerequisite for dropping the extension's template copy (templates now ship in the kit's npm package `files` array, so consumers can resolve them via `findTemplatesDir` without overriding).

372/372 mocha tests pass; tsc clean.

## 0.5.10 (2026-06-02)

The headline theme is **First-Time Setup for existing projects actually works**, plus README discoverability. Two PRs:

### Fixed: brownfield onboarding loop

- **`Lakebase: Set Up Existing Project`** (renamed from "Create Database Project for This Workspace") now wires the whole flow through the kit's new `adoptLakebaseProject` brownfield primitive (kit v0.3.0-alpha.37). Creates the Lakebase database project, resolves the default branch, writes `.env` / `.env.example`. Pre-flights for "is this a git repo?" and ".env compatibility with the requested project name" BEFORE the auth prompt so the user lands on a precise error instead of a partial setup. On success the command persists `workspaceState.lakebaseSync.onboarding.completedAt` + `defaultBranch`, refreshes the `hasProjectId` setContext, and refreshes the tree views so the sidebar lights up without a window reload.
- **Activation prompt now has action buttons.** The bare warning on missing `LAKEBASE_PROJECT_ID` is replaced with a modal offering `Set Up Lakebase` / `Connect to Existing` / `Dismiss`. Dismissal persists in `globalState` so existing users do not re-see it every activation.
- **`viewsWelcome` contributions** for `lakebaseBranches` and `lakebaseChanges` views paint the onboarding CTA inside the sidebar when no project id is configured, instead of silently rendering an empty list. Driven by the new `lakebaseSync.hasProjectId` setContext.
- **Tree-provider defense in depth.** When `lakebaseProjectId` is empty the placeholder row offers "Set Up Lakebase for This Workspace" with a click-to-run command, instead of silently dropping the row.
- **`createUnifiedBranch` pre-check.** Refuses to `git checkout -b` when no project id is configured, so users with broken onboarding no longer land on a dangling git branch when the Lakebase side fails with a cryptic "instance not found" error. The onboarding command is one button away.
- **Typed `MissingProjectError`** in `lakebaseService.ts`. Every substrate-bound public method now calls `requireProjectInstance()` at entry so command catches route to onboarding via the new `handleMissingProjectError` helper, instead of surfacing a raw substrate error.

### Fixed: README discoverability

- **Restructured the top of the README** so install comes BEFORE Getting Started, and Getting Started branches into two parallel paths the reader picks from: `1. Create a New Project` (wizard) or `2. Adopt an Existing Project` (the `Lakebase: Set Up Existing Project` command). The brownfield path is no longer buried under "How to Install".
- **`Cmd-Shift-P` keystroke front and center**: every path now leads with the two-step Command Palette instructions so the relevant command is one keystroke away.

### Substrate

- **Kit pin: `v0.3.0-alpha.36` → `v0.3.0-alpha.37`.** alpha.37 ships the `adoptLakebaseProject` brownfield primitive (kit PR #116) plus spike → design-spec carry-forward, a per-experiment cap, a command-drift detector, the `lakebase-update-commands` bin, and the `MarkdownAdapter.pull` reader.

372/372 mocha tests pass; tsc clean.

## 0.5.9 (2026-06-02)

The headline theme is **kit alpha.36 + tier auto-discovery in the extension + auth-storage cleanup**. Three PRs:

### Added

- **`isTierBranch(name)` + module-level tier cache** in `src/utils/theme.ts`. Sync helper backed by a cache that `LakebaseService.listBranches()` refreshes on every call via the substrate's `tierBranchNames()`. Replaces `isStagingBranch(name, alias)` across the extension (statusBarProvider, branchTreeProvider, ~10 extension.ts call sites). Status bar, tree grouping, validators, and the auto-create gate all now drive off the same auto-discovered tier set: any non-default, no-expireTime Lakebase branch counts as a tier. PR #53 + PR #54.

### Fixed: substrate bugs surfaced by live smoke

- **Tier classification swept in feature branches.** Kit alpha.35's `isTier` / `tierBranchNames` filtered only on `!isDefault`, so `demo-feature`, `smoke-test`, and other feature branches showed as long-running tiers in the extension UI (purple icon, tier section, refused-to-delete). Real predicate is `!b.isDefault && !b.expireTime`: tiers are created via `createLongRunningBranch` (sets `noExpiry: true`, so `expireTime` absent on the API response); features carry a TTL. Fixed in kit alpha.36; picked up via PR #54.

### Fixed: extension surface

- **Auth-storage override no longer poisons workspace `.env`.** The 0.5.8 respin's `onAuthStorageRuntimeChange` listener persisted `DATABRICKS_AUTH_STORAGE=plaintext` into the workspace `.env` so the runtime fallback survived reload. Side effect: every shell script that sourced `.env` (post-checkout hook, `refresh-token.sh`, etc.) inherited the override. If the user's actual credentials lived in the keyring (re-authed without that env set), those scripts forced plaintext storage, looked at an empty store, and surfaced "Databricks CLI auth failed" messages – even though the interactive CLI was fine. Fix: persist to `context.globalState` instead; extension reads it at activation and calls `setAuthStorageRuntime` before any `LakebaseService` call. Shell scripts stay on the user's default storage (typically keyring). PR #55.
- **`updateEnvConnection` breadcrumb accumulation.** Every `syncConnection` call wrote a `# Connection pending at <ts>` comment to `.env`, but the same function's "keys to replace before rewriting" filter did NOT include the comment pattern. Result: hundreds of stale "Connection pending" lines piled up over weeks (one user accumulated 600+ going back ~6 weeks). Fix: filter `^#\s*Connection pending at ` in the same rewrite pass. PR #55.

### Substrate

- **Kit pin: `v0.3.0-alpha.34` → `v0.3.0-alpha.36`.** alpha.35 shipped `isTier` / `tierBranchNames` + the `paired-branch.ts` auto-discover seam plus `updateWorkflows()` (in-place YAML refresh primitive). alpha.36 hotfixed the `expireTime` filter so feature branches stop being misclassified as tiers.

372/372 hermetic tests pass.

## 0.5.8 (2026-06-01)

The headline theme is **substrate v0.3.0-alpha.34 + tidy-up + CLI auth-storage compat fix**. Picks up the schema-migration adapter pattern (Flyway / Alembic / Knex behind one contract; `lakebase-schema-migrate` bin) plus every kit-API identifier now carrying the `Schema` prefix. Folds in long-standing Phase 6 / Phase 5 cleanup that the prior 9-PR substrate-extraction sweep left behind: orphaned commands gain menu placements, the Cmd+Shift+P findability gap closes, the `theme.ts` constants finally get adopted, and one last inline `git merge-base` exec call routes through the substrate. Late addition: surfaced + fixed an auth-storage compat issue caused by recent Databricks CLI upgrades.

### Added

- **Consistent Command Palette prefix.** All 98 registered commands now carry `category: "Lakebase SCM"` in `package.json#contributes.commands`. Cmd+Shift+P typing "Lakebase" surfaces every extension command under that single prefix (vs. 96 of 98 previously rendering with no category at all).
- **Menu placements for 6 palette-only commands.** `refreshCredentials`, `runMigrate`, `showMigrationHistory`, `showBranchStatus`, `createBranch` (db-only), `showCachedBranchDiff` now appear in the `lakebaseSync.lakebaseMenu` submenu, grouped as `1_lakebase` (status / db-branch / creds / diff) + `3_migrations` (migrate + history). Closes plugin-plan Phase 6 #56.
- **`gitService.getMergeBaseFor(candidate, tip?)`.** Per-candidate merge-base routed through the substrate (`@databricks-solutions/lakebase-app-dev-kit#getMergeBase` with explicit `candidates: [candidate]`). Used by the PR base-branch picker to rank parent candidates by merge-base recency.
- **`DATABRICKS_AUTH_STORAGE` honored end-to-end.** Newly added to `LakebaseConfig` + `EnvConfig` (read from `.env`, workspace settings, or process env), and propagated by `lakebaseExec` to every spawned `databricks` CLI invocation. Lets users opt into plaintext file-cache storage on workspaces where the CLI was upgraded past the keyring-credentials break.

### Fixed: extension surface

- **CLI auth-storage compat (the loop bug).** Symptom: on Cursor / VS Code with a newly-upgraded `databricks` CLI, the extension reports "Not connected", `Connect to Workspace` re-authenticates, the in-memory hostOverride lets things work for a moment, and the next window reload puts the user back to "Not connected". Root cause: the new CLI rejects credentials saved by older versions ("stored credentials from older CLI versions are no longer used") and the extension's `handleAuthError` didn't recognize this error class, so it just reported the generic "Not connected" without the remediation hint. Fix: `lakebaseService.isAuthStorageCacheError()` matches the error substring; `handleAuthError` and the activation-time check both surface a two-action notification ("Re-authenticate" / "Use plaintext storage"). The "Use plaintext storage" action writes `DATABRICKS_AUTH_STORAGE=plaintext` into the workspace `.env` via the existing `upsertEnvKeys` helper, then offers a one-click reload. After reload, `lakebaseExec` reads the value via `getConfig()` and propagates it to every CLI call. Recovery is one click instead of a CLI archaeology session.
- **Post-install hygiene: auto-clean prior versions + restart prompt.** Symptom (surfaced during 0.5.8 smoke): after a `--force` vsix install, both the old and new version directories sit side-by-side under `~/.cursor/extensions/`. VS Code's marketplace-managed update flow handles cleanup + restart prompt automatically; manual `--install-extension` (vsix sideloading) handles neither, which is exactly the path that leaves users on stale code after "successfully installed". Fix: `handlePostInstall()` runs once per activation, gated by a `globalState`-persisted `lastActivatedVersion`. On a fresh version it does two things, matching the install contract a real package needs to honor:
  1. `autoRemoveOlderInstalls()` silently `rm -rf`s any sibling install dirs with the same id prefix (`kevin-hartman.lakebase-scm-extension-X.Y.Z`) other than the current one. No user prompt: stale install dirs are never desired.
  2. Surfaces an information notification naming the version transition + any cleaned-up dirs, with one action button: `Restart <appName>`. On click, `restartHostApp()` quits the host editor and (on macOS) schedules a detached `open -a "<appName>"` so the app re-launches automatically. Non-Mac platforms fall back to `workbench.action.reloadWindow` (best-effort without spawning untrusted shell commands).
  Errors anywhere in the handler are swallowed and logged; activation completes regardless.

### Changed

- **PR base-branch picker uses substrate-routed merge-base.** `lakebaseSync.createPullRequest` previously shelled out to `git merge-base HEAD "<candidate>"` inline via `execUtil`. Now calls `gitService.getMergeBaseFor(c)` which delegates to the substrate. Removes one of the few remaining inline `exec()` calls in `src/extension.ts`. The picker UX (ranked alternatives + nearest-parent default) is unchanged.
- **`STATUS_ICONS` / `STATUS_COLORS` from `theme.ts` adopted by 2 providers.** `schemaScmProvider.ts` (2 maps) and `pullRequestTree.ts` (1 map) now import from `src/utils/theme.ts` instead of redefining inline `Record<string, string>` literals. Closes plugin-plan Phase 5 #53 in two of three identified providers. `branchTreeProvider.ts` has scattered inline `new vscode.ThemeIcon(...)` assignments in conditional blocks; refactoring those needs more than a literal swap, so they're tracked as a smaller follow-up.

### Substrate

- **Kit pin: `v0.3.0-alpha.33` → `v0.3.0-alpha.34`.** Brings in (kit #91, #95, #96): the schema-migration adapter pattern (Alembic / Knex adapters, Knex runner promotion from stub to full implementation), the `lakebase-migrate` → `lakebase-schema-migrate` bin rename, and the `Schema`-prefix audit across every public kit identifier (`MigrationAdapter` → `SchemaMigrationAdapter`, `applyMigrations` → `applySchemaMigrations`, `MigrationFile` → `SchemaMigrationFile`, etc.).
- **Extension absorbed the renames** in `src/services/schemaMigrationService.ts` (imports + return-type aliases), `test/integration/{ecommerce,python-devloop}/helpers.ts`, `test/equivalence/migrate.equiv.test.ts` (`stubSubstrate` keys), and `docs/two-tier-e2e-promotion-plan.md`. Extension-internal class methods (e.g. `SchemaMigrationService.listMigrations()`) stay unprefixed: the class name carries `Schema` and the methods read fine in context.
- **Also picks up kit #92 / #93 / #94 / #97** from the alpha.34 release: `run-all-live-tests.sh` config collapse (no more redundant `--database` / `--feature-ttl-days` / `--github-owner` flags; everything in `.env.local.test.config`), renamed test config files + a new `.env.kit.example` for kit users, and the `waitForBranchAuthReady()` primitive that handles the transient "External authorization failed" window on freshly-provisioned Lakebase projects for non-retrying Postgres drivers (Knex).

### Respin (2026-06-02)

Same tag, regenerated `.vsix`. Five live-smoke fixes folded back in without bumping the version, because the initial 0.5.8 vsix shipped with three issues that surfaced the first time real users installed it:

- **Self-correcting auth, end to end.** `handleAuthError` now detects the OAuth `refresh token is invalid` / `access token could not be retrieved` failure class and surfaces a one-click "Re-authenticate" notification that opens a terminal pre-typed with `databricks auth login --profile <name>`. The right profile is auto-resolved by matching the project host against `~/.databrickscfg` (`LakebaseService.resolveProfileForHost`). The storage-cache auto-recovery now persists `DATABRICKS_AUTH_STORAGE=plaintext` into the workspace `.env` the first time the runtime fallback fires, via a one-shot `onAuthStorageRuntimeChange` observer, so the override survives reload instead of being rediscovered on every launch.
- **Status-bar pairing for Git branches with slashes.** `StatusBarProvider` previously showed a spurious "No DB Branch" warning when a Git branch with a slash (`feature/parallel-ab-test`) was paired with the sanitized Lakebase form (`feature-parallel-ab-test`), because `LakebaseService.getBranchByName()` passed the raw string straight to substrate's exact-string match. Fix moved into `LakebaseService` itself: every branch-name method (`getBranchByName`, `waitForBranchReady`, `deleteBranch`, `getEndpoint`, `getCredential`, `syncConnection`, `queryBranchTables`, `queryBranchSchema`, `queryBranchSchemaWithError`) now sanitizes at entry, mirroring the existing `createBranch` pattern. Sanitization is idempotent on already-sanitized inputs, UIDs, and hardcoded values like `'staging'`, so callers passing `lb.branchId` keep working unchanged.
- **Install-event detection by mtime + size, not version string.** `handlePostInstall` keys off `mtime + size` of `<extensionPath>/package.json` rather than version string, so a rebuilt same-version vsix is correctly detected as an install event and the restart prompt fires. The previous version-string check silently swallowed the prompt during hotfix iteration (every rebuild of `0.5.8` looked identical to the persisted "we already prompted for 0.5.8" value).
- **Self-announcing future upgrades.** `watchForOwnInstall` hooks `vscode.extensions.onDidChange` so the currently-running extension prompts the user to reload as soon as a newer copy of itself appears on disk. From 0.5.8 forward, users no longer have to know to run "Developer: Reload Window" by hand after `cursor --install-extension`.
- **Cold-start pg timeouts tuned for interactive use.** New `src/preload-env.ts` (first import in `extension.ts`) sets `LAKEBASE_KIT_TIMEOUT_PG_CONNECT_MS=60000` and `LAKEBASE_KIT_TIMEOUT_PG_STATEMENT_MS=30000` before the substrate evaluates its `KIT_TIMEOUTS` constant. Kit defaults of 10s / 15s were tuned for hermetic tests with already-warm endpoints; in the IDE we routinely hit cold-start Lakebase compute (idle endpoints paused, first wake takes >10s), which surfaced as "Lakebase schema query failed: timeout expired" on the smoke-test branch. User overrides via `.env` or shell still win.

372/372 hermetic tests pass. Tag `v0.5.8` force-moved to the respin commit so the published `.vsix` matches the tagged source.

### Known follow-ups (not in this release)

- **Scaffolded-project README about `core.hooksPath` pinning** (parity-followup #7). Identified during this PR's audit. Doing it requires adding `templates/project/common/README.md` to the kit (doesn't exist today) + a kit alpha.35 + another extension pin bump. Tracked.
- **`branchTreeProvider` inline-icon refactor.** Inline `new vscode.ThemeIcon('diff-added', new vscode.ThemeColor('charts.green'))` in conditional blocks. Needs restructuring to drive off a `status` variable. Tracked.
- **`lakebaseSync` → `lakebaseScm` prefix rename** (457 occurrences across 11 files). Own release cycle; breaking.

## 0.5.7 (2026-05-31)

The headline theme is **VS Code command for the long-running-tier methodology + parent-branch / branch-identifier hardening**. The kit ships the "fork from staging" PSA convention but a real VS Code user had no way to cut a `staging` (or `uat` / `perf`) tier without dropping to a terminal. Closes that UX gap. Plus a long tail of bugfixes around parent-branch resolution, branch identifier flows, and the table-diff webview.

### Added

- **`lakebaseSync.cutLongRunningTier` command.** Closes the biggest documented UX gap in the supported branching methodology. Quick-picks tier name (`staging` / `uat` / `perf` / custom) and fork-from branch (defaults to current HEAD or `main` for the first tier). One confirmation dialog explains "this creates a Lakebase branch + matching git branch that release PRs target; it's not auto-created". Calls substrate `createLongRunningBranch` with the inputs. Surfaces in the Project view title bar.
- **`isMigrationMetadataTable` helper** (PR #23). Consolidates `flyway_schema_history` / `alembic_version` / `knex_migrations` exclusion behind a single predicate consumed by every table-diff path. Previously each call site had its own filter list.
- **Auth helper hardening** (PR #19). Silent-fallback removal across `lakebaseService` auth paths. Typecheck cleanup pass. CI gate ensures typecheck stays green on every PR.

### Fixed

- **`adm-zip` activation crash** (PR #25). The `adm-zip` package was bundled into the extension's webpack output but its native runtime resources weren't included; activation crashed with a `Cannot find module` error in the published vsix. Externalize `adm-zip` from the webpack bundle and ship it under `node_modules/` so the runtime resolution succeeds.
- **README install instructions** (PR #24). Made the install commands version-agnostic so they don't drift every release.
- **Parent-branch resolution + branch identifier flows + table diff webview** (PR #26). Catch-all fix bundle for issues surfaced during the v0.5.6 release validation. See PR description for the per-bug breakdown.

### Substrate

- **`deployService` + `runnerService` routed through substrate** (PR #20). Both services now delegate to substrate primitives for their non-VS Code-specific paths. Same pattern as the earlier migrations of `gitService` and `lakebaseService`. Part of the broader substrate-extraction story.
- **Kit pin: alpha.17 → alpha.18** (PR #18). Picked up substrate fixes for the staging-tier discovery flow.

### Tooling

- **Drop broken `npm run lint`** (PR #21). The script was registered but no eslint config existed; running it produced confusing errors. Removed until eslint is genuinely set up.
- **Correct section 4 of `vs-code-parity-followups.md`** (PR #17). The self-hosted-vs-github-hosted runner write-up was out of date relative to the substrate's actual capabilities.

## 0.5.6 (2026-05-24)

The headline theme is **substrate `v0.1.0-alpha.0`** – the workflow-scripts dep is now version-tagged rather than pinned to a bare SHA, and the extension's branch-create + integration-test surfaces tighten around the lock. Two real substrate bugs found via live BDD against a freshly-created workspace and fixed: `schema-diff` was passing branch UIDs to `databricks postgres list-endpoints` (which only accepts names), and `branch-create` returned existing branches even when the requested parent differed. The integration suites stop silently defaulting the Databricks host to one maintainer's workspace – contributors must opt in to their own. End-to-end coverage at this version: **1554 tests, zero failing**.

### Added

- **`requireLakebaseLiveEnv` helper (substrate)** – `tests/bdd/credentials.ts` consolidates the live-test env contract (`DATABRICKS_TEST_HOST`, `LAKEBASE_TEST_INSTANCE/BRANCH/PARENT`, `LAKEBASE_TEST_E2E`, `LAKEBASE_TEST_INITIALIZR`, `GITHUB_TOKEN`) behind one call. Returns a typed `LakebaseLiveEnv` or prints a copy-paste-ready setup banner when fields are missing. `gh auth token` auto-fallback so contributors don't have to shell-substitute. Drafted, not yet wired into existing tests.
- **`assertIntegrationCredentials` helper (extension)** – `test/integration/lib/credentials.ts` is the extension-side equivalent. Both ecommerce and python-devloop integration `before()` hooks now call it before any cloud-resource creation; failures throw a banner-prefixed `IntegrationSetupError` naming the exact `databricks auth login` / `gh auth login` commands to run.
- **`acquireSingleRunLock(suiteName)` (extension)** – pid-file lock in `test/integration/lib/lifecycle.ts`. A second mocha launch for the same integration suite refuses to start (rather than racing into orphaned project pairs). `process.kill(pid, 0)` liveness check correctly treats EPERM-on-foreign-pid as alive so an unrelated PID reuse can't reclaim the lock. Wired into both `ecom` and `pydev`.
- **`lakebaseSync.createUnifiedBranchFrom`** – renamed from `lakebaseSync.createBranchFrom` for symmetry with `createUnifiedBranch`. Both names now describe what they do: create paired git + Lakebase branch from current (`createUnifiedBranch`) or from a picked base (`createUnifiedBranchFrom`). Lakebase-only creation remains `lakebaseSync.createBranch`. **Breaking** if you had keybindings bound to the old name.
- **Three-tier testing section in `CONTRIBUTING.md`** – hermetic unit / hermetic substrate BDD / full integration. Maps "what changed" → "minimum tier to run" and documents the env setup for Tier 3. Tier 3 is mandatory before merging branch-lifecycle or CI-template changes.
- **`branch-create` collision-vs-idempotency validation (substrate)** – when a branch with the target name exists, compare its actual source to the requested parent. Match → return existing (true retry idempotency). Mismatch → throw `LakebaseBranchError` naming both sources, so the operator picks delete-then-recreate or a different target. Previously the existing branch was returned silently regardless of lineage. Hermetic test coverage via `vi.mock` on `branch-utils` (no Lakebase needed).

### Fixed: substrate bugs surfaced by live BDD

- **`schema-diff` no longer passes UIDs to `list-endpoints`.** Two helpers in `scripts/lakebase/schema-diff.ts` were returning branch UIDs (`br-still-bar-d2ubc465`) where the Lakebase API needs the branch NAME (`staging`): `resolveComparisonBranch` returned `branchInfo.source_branch_id` verbatim, and `findDefaultBranch` preferred `def.uid` over `def.name`. Symptom on a freshly-forked branch: every `getSchemaDiff` call surfaced `error: "branch id not found"` and `inSync: false` with empty change arrays. Now `resolveComparisonBranch` resolves UID → name via a new `resolveBranchNameByUid` helper (scans `list-branches`), and `findDefaultBranch` prefers `name` over `uid`. The happy path (`inSync: true` for empty=empty fork) now fires.
- **`syncCiSecrets` takes host + projectId as direct args** (substrate). After option 3 removed the `.env` write from `createProject`, `syncCiSecrets` (which read `.env` to get HOST + PROJECT_ID) silently failed with "`.env` not found" – projects shipped without `DATABRICKS_HOST` / `LAKEBASE_PROJECT_ID` / `DATABRICKS_TOKEN` GitHub Actions secrets, so every PR's `migrate-target` and `cleanup-lakebase-branches` job hit `LAKEBASE_PROJECT_ID=` empty and failed. The user-visible symptom was "Lakebase feature branches not removed with their GitHub branches" – symptom; root cause was upstream missing secrets. Now `syncCiSecrets` requires both as args; the create-project caller passes them from the already-in-scope values.
- **`createProject` no longer writes `.env`** (substrate, "option 3"). Closes the last path by which a real Lakebase JWT could end up staged in git: previously substrate wrote `.env` (host + project-id, no JWT) and committed it; the post-checkout hook would then append a JWT to the tracked `.env`, which `git add .` would stage and Gitleaks would (correctly) reject. With `.env` never tracked in the first place, that race disappears. The post-checkout hook bootstraps `.env` from `.env.example` on first switch.
- **`merge.yml` snapshot lifecycle hardening (substrate templates).** The pre-migration snapshot's `create-branch` call was `... 2>&1 || true` followed by an unconditional `SNAPSHOT_NAME=...` export – a silent create-failure produced a misleading "may have already expired" log in the cleanup step. Now `SNAPSHOT_NAME` is only exported when create-branch succeeded; otherwise the job emits a clear `::warning::Failed to create pre-migration snapshot`. Also dropped the dead `MIGRATE_RESULT="${{ steps.snapshot.outcome }}"` line (referenced the wrong step's outcome and was never used).
- **`createProject` live E2E test no longer leaks Lakebase projects.** Vitest's 5s default timeout was way under the actual `createProject` runtime (~30-60s); the test timed out before completion, retried, and left 3 orphaned projects on the workspace per run. Bumped to a 180s timeout and added an `afterEach` that deletes whatever project the test created – so an assertion failure on the contract still cleans up the cloud resource.

### Fixed: extension surface

- **Drift detection in `lakebaseService.createBranch`.** Resolution precedence is now: `baseBranchOverride` → `getConfig().baseBranch` → **`currentGitBranch` arg** (sanitized, passed by the caller) → `LAKEBASE_BRANCH_ID` from `.env` → substrate default. When the caller passes `currentGitBranch`, the service cross-checks it against `.env`'s `LAKEBASE_BRANCH_ID`; on disagreement it warns and prefers the git side. Fixes a silent failure mode where a stale `.env` (post-checkout hook didn't fire, or the user ran `git checkout` with hooks disabled) made Lakebase fork from the wrong parent. Four call sites in `extension.ts` updated to pass the value (`createBranch` button, `createUnifiedBranch`, `createUnifiedBranchFrom`, `switchBranch` create-if-missing). Logic extracted as an exported pure helper (`resolveCreateBranchParent`) for unit-testability.
- **Dead `writeEnvFile` deleted from `projectCreationService.ts`.** The private method was orphaned when `createProject` got proxied to substrate. Removed so it can't be accidentally rewired – reintroducing a local `.env` writer would re-open the exact gitleaks path substrate option 3 closed.
- **`githubService.ts` implicit-any fixed.** Annotated `data.map(c => …)` in `listCommits` with a structural `CommitItem` type (`sha`, `author?.avatar_url`, `commit?.author?.name`). Avoids importing Octokit's full `RestEndpointMethodTypes` chain, which is what tsc was choking on. Extension typechecks completely clean now.
- **Integration tests no longer default to one maintainer's Databricks workspace.** Both `ecommerceScenarios.test.ts` and `pythonDevloop.test.ts` removed the silent `process.env.DATABRICKS_HOST || 'https://fevm-…'` fallback. Contributors must `export DATABRICKS_TEST_HOST=https://<their-workspace>...` and `databricks auth login` against it before running. Failure mode is now a banner-prefixed `IntegrationSetupError` with copy-paste setup commands, not a confusing "we're creating projects on someone else's workspace" surprise.
- **`createProject` "Step 6" comment block updated** to reflect that `.env` is intentionally not written by the create flow. Documents the rationale inline so the next person looking at the orchestration doesn't try to add it back.

### Repo / governance

- **Substrate is now version-tagged.** `databricks-solutions/lakebase-app-dev-kit#v0.1.0-alpha.0` (annotated tag at `f61af250`). The extension's `@databricks-solutions/lakebase-app-dev-kit` dep references the tag, not a bare SHA – reproducible installs, bisect-friendly, and a clear forward path for future bumps (`v0.1.0-alpha.1`, etc.).
- **Test coverage at this release:** hermetic substrate BDD 175 passing / 22 skipped; full live substrate BDD 197 / 0 (with `LAKEBASE_TEST_E2E=1` + `LAKEBASE_TEST_INITIALIZR=1`); extension unit suite 343 / 0; extension ecom integration 413 / 0; extension python-devloop integration 426 / 0. **1554 tests, zero failing.**

## 0.5.5 (2026-05-13)

The headline theme is **consistency on the "parent branch"**. Five views – code diff, schema diff (Branch Diff Summary), per-table modal, branch-tree table coloring, and the base of newly-created PRs – used to default to "main" or "production." They now resolve the actual parent (the nearest ancestor via git merge-base on the git side; the Lakebase branch's `source_branch` on the schema side). A feature forked from `staging` now diffs against `staging` everywhere, and `gh pr create` targets `staging`. Plus a long tail of branch-lifecycle and runner fixes, and the standard scaffolding for donating the repo to `databrickslabs/`.

### Added

- **`lakebaseSync.deleteBranchEverywhere`** – trash-icon and context-menu action on branch rows in the Project tree. One confirm dialog enumerates exactly what will be deleted (local git, `origin/<branch>` if pushed, Lakebase branch) and skips items that don't exist. Supports deleting the currently-checked-out branch: picks the first existing local branch among `config.trunkBranch` / `main` / `master`, refuses on a dirty tree, checks out the parent first, then deletes. Refuses trunk and staging-alias branches.
- **`lakebaseSync.installPlaywrightConfig`** – copies the reference `client-reference/playwright.config.ts` into `client/`. Prompts on overwrite, no-ops if `client/` is absent. The reference now also defaults `DEV_MODE=true` and forwards `DATABRICKS_HOST` / `DATABRICKS_TOKEN` from `process.env` so CI's Playwright-booted backend exposes test-only endpoints and uses env-based SDK auth (no more `refresh token is invalid` 30 minutes in).
- **Up-front dirty-tree prompt on branch switch** – `lakebaseSync.switchBranch` now warns before any git op when the working tree has uncommitted edits, with Stash & Switch / Commit First / Cancel. Removes the silent "git carried my edits across the checkout" surprise that masquerades as "the new branch has my changes already." Auto-stash always uses `--include-untracked` now (was a plain `git stash push`, which left new files on disk to get clobbered by checkout – a near-data-loss path on three call sites; all three fixed).
- **`databricks current-user me` preflight on runner setup** – `setupRunner` now reads `.env` for `DATABRICKS_CONFIG_PROFILE` and verifies the runner host's CLI auth before configuring the runner. On `refresh token is invalid`, surfaces an actionable message including the exact `databricks auth login --host ... --profile ...` command. Non-fatal – runner still sets up.
- **Actionable 404 on runner registration-token** – when the active `gh` user can't see the target repo (typical when a private repo's owner differs from the active EMU/personal session), the previous error was bare "Not Found (HTTP 404)." Now reads the active `gh` user via `gh auth status` and tells you exactly which user to switch to.
- **`createBranchFrom` quickpick passes the chosen base through** – both `lakebaseSync.createBranchFrom` and the create-from action inside the switch-branch picker now pre-create the Lakebase branch with the explicit base **before** running `git checkout -b`. Previously they relied on the post-checkout hook + auto-listener race, which silently forked from production whenever the `.git/hooks/post-checkout` copy was stale or the listener fired first.
- **PR base picker on `lakebaseSync.createPullRequest`** – `gh pr create` was called without `--base`, so PRs always targeted the repo's default branch (main) even for features that branched off staging. The command now quick-picks the base from local candidates (`trunk`, `master`, configured `staging`, configured `LAKEBASE_BASE_BRANCH`), defaulting to the "nearest parent" by merge-base recency, and passes `--base` through. The "No commits between main and this branch" warning now uses the selected base. The merge-flow progress message and success toast use `pr.baseBranch` instead of hardcoded "main"/"production."
- **`databricks/setup-cli@main` action in CI templates** – replaces `curl | sudo sh`, which required passwordless sudo on self-hosted runners.
- **Reference Playwright config** – `templates/project/common/client-reference/playwright.config.ts` documents the full-stack boot pattern (`webServer: []` with backend + frontend entries). Install with the new `installPlaywrightConfig` command.

### Fixed: parent-branch consistency

These all stem from one root cause: hardcoded `'main'` / `production` as the comparison target. Replaced with parent-aware resolution everywhere.

- **`gitService.getChangedFiles` – diff against nearest parent.** Resolution order: explicit `baseOverride` → `LAKEBASE_BASE_BRANCH` → nearest parent via `git merge-base` across candidates (`config.trunkBranch || 'main'`, `master`, `config.stagingBranch || 'staging'`) – pick the candidate whose merge-base commit is most recent → trunk/main/master fallback. For a feature forked from `staging`, `staging` wins automatically.
- **Schema diff (`compareBranchSchemas`) – compare against the Lakebase branch's `source_branch`**, not always production. New `LakebaseBranch.sourceBranchId` field populated from `status.source_branch` in `listBranches`. Falls back to the default branch when source is missing or unresolvable. `SchemaDiffResult` now exposes `comparisonBranchName`; renderer shows "X vs `<parent>`" instead of "X vs production" – Branch Diff Summary subtitle, sync message, per-table modal title, "Table does not exist in ..." fallback.
- **Branch-tree per-table coloring – same parent-aware target.** The expanded table list under each branch row colored tables `new` / `modified` / `removed` against production. Now queries the parent branch's schema via `sourceBranchId`. Three views (summary, per-table modal, branch-tree coloring) consistent.
- **`post-checkout.sh` – new Lakebase feature branches fork from the previous Lakebase branch by default**, matching `git checkout -b` semantics. Capture `LAKEBASE_BRANCH_ID` from `.env` before the hook rewrites it; use that as the fork source unless `LAKEBASE_BASE_BRANCH` is set (which still wins as an explicit pin). Verifies the previous branch exists; falls through to the project default if it doesn't.
- **`lakebaseService.createBranch` – same rule in TS-land.** UI flows that route through this method (switch-branch fallback, the `createBranch` command) used to default to the project's default Lakebase branch. Now mirrors the post-checkout hook precedence. Both shell and TS paths must agree because the UI vs CLI ratio is project-dependent.

### Fixed: schema diff data quality

- **SCM "Lakebase" count is now sourced from the live DB diff.** Previously this count only populated when the working tree had uncommitted migration FILES – committed migrations and direct DDL drift never surfaced. Now sourced from `schemaDiffService`'s cached diff (`created + modified + removed`); on cache miss a single background `compareBranchSchemas()` is fired (guarded against concurrent calls) and the SCM refreshes when it completes. Two removed hardcoded `'main'` lookups in `schemaScmProvider`.
- **Schema diff cache primes lazily.** Clicking a table in the branch tree used to show "No schema data available for X" when the cache hadn't been built yet (branch-tree's `queryBranchSchema` doesn't populate the schema-diff cache). The content provider now `await`s `compareBranchSchemas()` on cache miss, populating the cache and rendering DDL on both panes.
- **Branch-tree table click forces a fresh compare.** Was dispatching `vscode.diff` directly against a possibly-stale cache. A new wrapper command runs `compareBranchSchemas(undefined, true)` first so the editor's two panes read the same live snapshot the tree used to decide "modified."
- **Removed the migration-file supplement in Branch Diff Summary.** When the live diff said `inSync=true`, a fallback compared migration FILES on the current branch vs git `main` and pushed deltas into `diff.created/modified/removed` as if they were live DB diffs. Three bugs stacked: (1) `listMigrationsOnBranch` defaulted to the Flyway regex `/^V\d+.*\.sql$/i` so Alembic/Knex projects always saw an empty trunk and classified every file as "new on branch"; (2) trunk was hardcoded to `'main'`; (3) the spread-copy `diff = {...diff, inSync: false}` left array references pointing at the cached arrays, so subsequent `push` mutated the cache while the local `inSync` flip didn't propagate – every re-open of the panel doubled the entries. Trust the live DB query; pending migrations belong in the SCM Code/Staged panels, not in a schema diff.

### Fixed: runner setup

- **Aggressive state reset before reconfigure.** `config.sh` exits "Cannot configure the runner because it is already configured" when ANY leftover state file exists (not just `.runner`). New `resetRunnerConfig` wipes `.runner`, `.credentials`, `.credentials_rsaparams`, `.path`, `.service`, `svc.sh`, `.runner_migrated` (the in-place-upgrade marker – empirically blocks reconfigure even when `.runner` is absent), and the macOS launchd plist (with best-effort `launchctl unload`). Called up-front when `.runner` is missing AND when a configured runner's `.runner` JSON's URL doesn't match the target – prevents the silent `--replace`-no-op after an owner migration.
- **CI templates URL-encode `DATABASE_URL` username.** The Lakebase username is always an email containing `@`, which makes `postgresql://user@host/db` parse host as the email domain (`databricks.com`) and fail DNS. Three template scripts fixed: `scripts/ci/resolve-lakebase-branch.sh` (primary CI path; was only encoding the password), `scripts/run-tests.sh` and `scripts/flyway-migrate.sh` (backward-compat fallbacks).

### Fixed: workflow polish

- **`tsconfig.json` excludes `templates/`** so the new `client-reference/playwright.config.ts` reference template doesn't get pulled into the extension's TS program (it references `@playwright/test` which isn't an extension dep).
- **Auto-stash includes untracked files.** New / staged-but-not-committed files used to be left on disk during a switch's Stash & Switch step – a checkout could then clobber them. All three auto-stash call sites now use `stashIncludeUntracked`.
- **Build/ship discipline:** silent VSIX uploads of stale binaries (`vsce package` errored, but the chained `gh release upload --clobber` happily uploaded the old `.vsix`) caught and fixed. Save this as a session-level lesson, not a code change.

### Repo / governance

- **Apache 2.0 LICENSE** (was missing – `vsce package` warned on every build).
- **`CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `CODEOWNERS`**, plus issue/PR templates under `.github/`. Standard scaffolding so the repo is in transferable shape for the `databrickslabs/` donation conversation.
- **Genericized personal references** in user-facing text. README "Trunk Branch Alias" example and the `LAKEBASE_TRUNK_BRANCH` doc in `.env.example` / `post-checkout.sh` no longer name a specific user/sandbox. `src/extension.ts` no longer hardcodes an email for the workspace-path default – calls `databricks current-user me` (via new `LakebaseService.getCurrentUserEmail()` helper) and falls back to a generic placeholder.
- **Untracked historical `*.vsix` binaries** (`lakebase-scm-extension-0.5.1.vsix` and `-0.5.3.vsix`) from `main`. `.gitignore` already had `*.vsix` but the existing tracked files stayed in the index. New clones download ~600 KB less. Historical commits and tags retain them (no history rewrite).

## 0.5.4 (2026-04-23)

### Added
- Configurable trunk branch alias via `LAKEBASE_TRUNK_BRANCH` in `.env` or the `lakebaseSync.trunkBranch` VS Code setting. Projects that use user-prefixed or non-standard trunk branch names (e.g., `<user>/<project>` in a monorepo) can opt in. **When the alias is set, it REPLACES `main`/`master` as the project's trunk** – the shared monorepo `main` will NOT also pair with the project's default Lakebase branch. When no alias is set, `main`/`master` behave as before.
- Companion `LAKEBASE_STAGING_BRANCH` alias: pairs a named git branch (e.g. `user/project-staging` in a monorepo) with the Lakebase `staging` branch. Mirrors `LAKEBASE_TRUNK_BRANCH` semantics but targets the `staging` Lakebase branch instead of the default. Requires the Lakebase `staging` branch to already exist – the hook does NOT auto-create it.

### Fixed
- **post-checkout hook scope** – the hook now exits immediately if `.env` is missing at the work-tree root, and `unset`s all `LAKEBASE_*` / `DATABRICKS_*` env vars before sourcing `.env`. This prevents two monorepo-hostile failure modes: (1) the hook firing at a parent-submodule level and creating spurious Lakebase branches for unrelated git branches; (2) shell-inherited env vars (from sourcing a project activation script earlier in the session) leaking into checkouts in unrelated repos and triggering the "feature branch" codepath when there's no actual project context.
- **Feature branches now honor `LAKEBASE_BASE_BRANCH`** – both the post-checkout hook and `lakebaseService.createBranch()` read `LAKEBASE_BASE_BRANCH` from `.env` (or the `lakebaseSync.baseBranch` VS Code setting) and use it as the source when creating a new feature Lakebase branch. Previously the hook's `.env.example` documented `LAKEBASE_BASE_BRANCH=staging` but the value was never read – features always forked from the default branch. Now a `feature/* → staging → production` promotion flow works end-to-end.
- **Branch-tree file list is per-branch, not per-HEAD** – expanding a branch in the sidebar now shows that branch's diff vs trunk, not the current working tree's diff. Previously `getBranchFiles` ignored its `branchName` argument and always called `gitService.getChangedFiles()` for HEAD, so every branch node listed the same files. Also: `getChangedFiles()` now diffs against `config.trunkBranch` when set (falling back to `main`/`master`), which fixes a monorepo bug where branch views listed unrelated sandboxes as "added" because the diff base was the wrong trunk.
- **`LAKEBASE_GIT_BRANCH_PREFIX` scopes the branch list** – the sidebar used to list every git branch in the repo, including branches from unrelated projects/users in a monorepo. Set `LAKEBASE_GIT_BRANCH_PREFIX` (or `lakebaseSync.gitBranchPrefix`) to a string prefix (e.g. `user/project-`) and only branches starting with that prefix are shown. The currently-checked-out branch is always shown regardless, so you never "lose" the branch you're on.
- **Self-hosted runner: clear setup hint for `/Users/runner/hostedtoolcache`** – `actions/setup-python@v5`'s installer script (from `actions/python-versions`) hardcodes `/Users/runner/hostedtoolcache` as the install path on macOS. On a self-hosted runner running as a normal user, that path doesn't exist and mkdir fails with "Permission denied". `RUNNER_TOOL_CACHE` doesn't help – it redirects setup-python's cache LOOKUP but not where the installer writes, and setting it to a different path causes re-downloads every run. The only durable fix is a one-time sudo: `sudo mkdir -p /Users/runner/hostedtoolcache && sudo chown -R <user> /Users/runner`. `setupRunner` now checks that path at install time and emits the exact command if missing, so users know what to run.
- **Template workflows install Databricks CLI via `databricks/setup-cli@main`** – previous templates used `curl | sudo sh` which requires passwordless sudo on the runner host (not configured by default on self-hosted runners, and even when configured, pipes the installer through root). The official action installs to a user-writable path on the runner and is a no-op when the CLI is already on PATH.
## 0.5.3 (2026-04-21)

### Two-tier CI (fork + migrate against parent branch)
- **`templates/.github/workflows/pr.yml`** now forks `ci-pr-<N>` from the PR's **base.ref** branch (e.g. `staging`) instead of the Lakebase default. Schema diff compares CI branch vs parent, not vs production. Projects using a `feature/* → staging → main` promotion flow now test against the right baseline.
- **`templates/.github/workflows/merge.yml`** triggers on push to `main` **or** `staging`. The `migrate-target` job resolves the matching Lakebase branch from `github.ref_name` (main → default/production; staging → `staging`). Cleanup of `ci-pr-<N>` + the merged feature branch's Lakebase clone fires on **any** merged PR, not just PRs to `main`.
- **New helper `templates/scripts/ci/resolve-lakebase-branch.sh`** – single source of truth for the git→Lakebase branch mapping. Uses `scripts/sanitize-branch-name.sh` for non-main branches, the project default for `main`/`master`. Handles create-from-parent, endpoint ensure, credential mint, and emits env vars to `$GITHUB_ENV` + non-secret vars to stdout for same-step `eval`.
- **Source-mismatch verification** – if `ci-pr-<N>` already exists but was forked from the wrong parent (e.g. from a prior run when base.ref was `main` but now it's `staging`), the helper can delete + re-fork from the correct parent (`--recreate-on-source-mismatch`). Previously the extension silently reused the wrong-source branch. New `LAKEBASE_BRANCH_STATUS` output (`CREATED` / `VERIFIED` / `RECREATED` / `EXISTS` / `UNVERIFIED`) exposes the truth in CI logs + step summaries.
- **Protected-branch allowlist** – `templates/scripts/delete-lakebase-branches.sh` refuses to delete `main`/`master`/`staging`/`production` or the project's default branch, even if a PR's HEAD_REF happens to sanitize to one of them (matters when `staging → main` PRs get merged).

### Schema tree reliability
- **`pg` client fallback** – `queryBranchSchema` no longer silently returns `[]` when `psql` isn't on the user's PATH (the common macOS default). It now tries `psql` first and falls back to the bundled `pg` node client, so the schema tree populates regardless of local binary availability. Errors surface in the developer console instead of being swallowed.

### Developer-experience fixes
- `$GITHUB_ENV` writes don't apply to the same step that wrote them. The helper now ALSO emits non-secret vars to stdout so callers can `eval` them in-step – fixes an earlier regression where `JDBC_URL` was empty when writing the step output.
- Informational echoes in the helper go to stderr, so `HELPER_OUT` captures only `KEY='value'` lines (avoids `eval: syntax error near unexpected token '('`).

## 0.5.2 (2026-04-18)

### Setup helpers
- New `setupCiSecrets` command + automatic prompt after runner setup so GitHub repo secrets (`DATABRICKS_HOST`, `DATABRICKS_TOKEN`, `LAKEBASE_PROJECT_ID`) get populated without a trip to the repo UI.
- New `createLakebaseProject` command for one-shot Lakebase autoscaling project creation.
- `.vscodeignore` tightened to keep the VSIX lean.

### Database name resolution
- `getProjectDatabase()` now parses the path segment of `DATABASE_URL` before falling back to `databricks_postgres`, so projects using a custom app DB no longer have to hard-code overrides.

## 0.5.1 (2026-04-17)

### Deploy Enhancements
- **Lakebase PAT-based auth** -- New `ensureLakebaseSecretAuth()` method: creates secret scope, generates 90-day PAT, stores in secret, grants app SP READ ACL. Enables Lakebase Postgres auth on workspaces where SP-generated credentials are not accepted (e.g. partner-demo-catalog).
- **Seed data automation** -- New `runSeedData()` method: detects `scripts/seed-data/seed_demo_data.py`, runs with `--target` and `--with-partners` flags. Integrated as Step 6 of deploy flow.
- **Dynamic app.yaml generation** -- Step 2 now builds the env block programmatically from deploy target config instead of sed replacements. Includes `lakebase_secret_scope`, `lakebase_secret_key`, and `ai_model` fields. Original app.yaml restored in `finally` block.
- **AI model override** -- New `ai_model` field in deploy targets, passed as `AI_MODEL` env var in app.yaml for workspaces where default Foundation Model endpoints are rate-limited.
- **UC catalog permissions** -- Deploy Step 4 now grants `USE_CATALOG`, `USE_SCHEMA`, `READ_VOLUME`, `WRITE_VOLUME` to the app SP on the target UC catalog.

### Documentation
- **Deploy to Databricks Apps** -- New README section covering deploy targets configuration, deploy steps, Lakebase Auth (SP vs PAT), seed data, and CLI deploy script reference.

## 0.5.0 (2026-04-14)

### CI Reliability Hardening
- **Block push on token refresh failure** -- `pre-push.sh` now exits 1 when OAuth token refresh fails, preventing pushes with stale tokens that cause CI failures mid-run. Clear error message tells developers to run `databricks auth login`.
- **Auto-expire CI branches** -- CI branches (`ci-pr-*`) are now created with a 24-hour TTL instead of `no_expiry`. If merge workflow cleanup fails or a direct push skips it, branches auto-delete instead of lingering with active endpoints.
- **Pre-migration snapshot** -- `merge.yml` creates a snapshot branch from production before running migrations. Deleted on success. On failure, the snapshot is preserved with recovery instructions in the GitHub job summary. Uses 24h TTL as a safety net.

### Branch Name Sanitization
- **Centralized sanitization** -- Extracted the git-to-Lakebase branch name regex into `sanitize-branch-name.sh`. Replaces 4 inline copies across `post-checkout.sh`, `pr.yml`, and `merge.yml`. Single source of truth: lowercase, slash-to-dash, strip special chars, truncate to 63 chars, pad to 3 char minimum.

### Orphan Cleanup
- **Weekly garbage collector** -- New `cleanup-orphans.yml` GitHub Action runs every Monday at 6am UTC. Lists all `ci-pr-*` Lakebase branches, compares against open PRs, and deletes orphaned branches whose PRs are closed or merged. Also available via manual `workflow_dispatch`.

### Token Lifecycle
- **Optimized refresh interval** -- Background credential refresh changed from 20 minutes to 45 minutes. Token lifetime is ~1 hour; the previous 20-minute interval was unnecessarily aggressive. 45 minutes provides a 15-minute buffer before expiry.
- **All migrate commands wrapped** -- Java (Flyway) and Node.js (Knex) migrate commands now run through `refresh-token.sh`, matching the existing Python (Alembic) behavior. Prevents expired credentials during long dev sessions.

### Observability
- **Fork point audit trail** -- Branch creation in `post-checkout.sh` and `pr.yml` now logs `source_branch_lsn` and `source_branch_time` from the Lakebase API response. Useful for debugging "my branch has different data than expected" scenarios.
- **Connection verification** -- `post-checkout.sh` runs a `psql SELECT 1` after creating a branch to verify the endpoint is reachable and credentials work. Retries credential generation once on failure. Non-blocking: skips if `psql` is not installed.

### Resilience
- **Retry UI for failed connections** -- When `syncConnection()` cannot reach an endpoint, VS Code now shows a warning notification with a "Retry" button instead of failing silently. The `.env` file includes a timestamped comment with recovery instructions.

### Federation Support
- **Lakehouse Federation setup script** -- New `setup-federation.sh` for partners who need to query Lakebase tables from the lakehouse side. Creates a native Postgres role with SCRAM-SHA-256 auth (required because Federation only supports static credentials), grants read-only access, and creates a Databricks connection + foreign catalog. One-time setup per project. Based on Cameron Casher's Lakebase-Backstage POC.

## 0.4.9 (2026-04-06)

- Fix: exclude `.claude/hooks` symlink and `.agent-logs` from VSIX
- Add `post-merge` hook and update `install-hook` to deploy it

## 0.4.8 and earlier

See [git log](https://github.com/kevin-hartman/lakebase-scm-extension/commits/main) for full history.
