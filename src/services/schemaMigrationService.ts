import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { getConfig, getEnvConfig, getWorkspaceRoot } from '../utils/config';
import { isMigrationMetadataTable } from '../utils/migrationMetadata';
import {
  applySchemaMigrations as substrateApplyMigrations,
  listSchemaMigrations as substrateListMigrations,
  schemaMigrationStatus as substrateMigrationStatus,
  rollbackSchemaMigration as substrateRollbackMigration,
  type ApplySchemaMigrationsResult,
  type SchemaMigrationFile as SubstrateMigrationFile,
  type SchemaMigrationStatusResult,
  type RollbackSchemaMigrationResult,
} from '@databricks-solutions/lakebase-scm-utils';
import type { LakebaseService } from './lakebaseService';

export interface SchemaMigrationFile {
  version: string;
  description: string;
  filename: string;
  fullPath: string;
}

export interface MigrationSchemaChange {
  type: 'created' | 'modified' | 'removed';
  tableName: string;
  columns: Array<{ name: string; dataType: string }>;
  migration?: SchemaMigrationFile;
}

export class SchemaMigrationService {
  /** Optional. Required by the substrate-proxy methods (apply / rollback /
   *  migrationStatus) so they can resolve the effective Databricks host
   *  the same way SchemaDiffService does. The legacy file-scan paths
   *  (listMigrations, parseAlembic, parseSql, watchMigrations) do not
   *  need it. */
  private lakebaseService?: LakebaseService;

  constructor(lakebaseService?: LakebaseService) {
    this.lakebaseService = lakebaseService;
  }

  /** Resolve {instance, branch, projectDir} from VS Code config + env.
   *  Throws with a single clear message if any required input is missing,
   *  so the call sites do not have to duplicate the same checks. */
  private resolveSubstrateContext(): { instance: string; branch: string; projectDir: string } {
    const instance = getConfig().lakebaseProjectId;
    if (!instance) {
      throw new Error('lakebaseProjectId is not configured. Set it in extension settings or via LAKEBASE_PROJECT_ID.');
    }
    const branch = getEnvConfig().LAKEBASE_BRANCH_ID;
    if (!branch) {
      throw new Error('LAKEBASE_BRANCH_ID is not set in the workspace .env.');
    }
    const projectDir = getWorkspaceRoot();
    if (!projectDir) {
      throw new Error('No workspace root open. Open a folder in VS Code first.');
    }
    return { instance, branch, projectDir };
  }

  /** Run a substrate call with DATABRICKS_HOST *and the resolved
   *  DATABRICKS_CONFIG_PROFILE* set, via LakebaseService.withHostEnv. Going
   *  through the profile-attaching wrapper (rather than a host-only one) is
   *  required: withDatabricksHostEnv mutates global process.env and deletes
   *  DATABRICKS_CONFIG_PROFILE in its finally, so a host-only call racing a
   *  concurrent credential mint would strip the mint's profile and leave a
   *  bare host ("Unable to load OAuth Config"). One host+profile wrapper for
   *  every host-scoped CLI call avoids that. */
  private withEffectiveHost<T>(fn: () => Promise<T>): Promise<T> {
    return this.lakebaseService ? this.lakebaseService.withHostEnv(fn) : fn();
  }

  /** Substrate proxy: enumerate pending + applied migrations against the
   *  current branch. No DB connection required; pure file scan. Returns
   *  the substrate's SchemaMigrationFile shape (includes `tool` + `type`,
   *  omits `fullPath`). The legacy listMigrations() above stays for
   *  call sites that need fullPath. */
  listMigrationsViaSubstrate(): SubstrateMigrationFile[] {
    const projectDir = getWorkspaceRoot();
    if (!projectDir) {
      throw new Error('No workspace root open. Open a folder in VS Code first.');
    }
    return substrateListMigrations({ projectDir });
  }

  /** Substrate proxy: apply all pending migrations against the current
   *  branch. Auto-detects language (Java/Kotlin → Flyway, Python →
   *  Alembic, Node.js → Knex stub). Async so that synchronous context
   *  resolution errors surface as Promise rejections, not sync throws. */
  async applyMigrationsViaSubstrate(): Promise<ApplySchemaMigrationsResult> {
    const ctx = this.resolveSubstrateContext();
    return this.withEffectiveHost(() => substrateApplyMigrations(ctx));
  }

  /** Substrate proxy: roll back to `target`. Target syntax is
   *  tool-specific (Alembic: revision id or "-1"; Flyway Community:
   *  throws — no undo support). */
  async rollbackMigrationViaSubstrate(target: string): Promise<RollbackSchemaMigrationResult> {
    const ctx = this.resolveSubstrateContext();
    return this.withEffectiveHost(() => substrateRollbackMigration({ ...ctx, target }));
  }

  /** Substrate proxy: report current head + pending list. Read-only. */
  async migrationStatusViaSubstrate(): Promise<SchemaMigrationStatusResult> {
    const ctx = this.resolveSubstrateContext();
    return this.withEffectiveHost(() => substrateMigrationStatus(ctx));
  }

  listMigrations(): SchemaMigrationFile[] {
    const root = getWorkspaceRoot();
    if (!root) {
      return [];
    }

    const config = getConfig();
    const migrationDir = path.join(root, config.migrationPath);

    if (!fs.existsSync(migrationDir)) {
      return [];
    }

    const files = fs.readdirSync(migrationDir)
      .filter(f => config.migrationPattern.test(f))
      .sort();

    return files.map(f => {
      // Parse by language: Flyway V{version}__{desc}.sql, Alembic {hash}_{desc}.py,
      // Knex {timestamp}_{desc}.js, EF Core {timestamp}_{Name}.cs
      const flywayMatch = f.match(/^V(\d+(?:\.\d+)*)__(.+)\.sql$/i);
      const alembicMatch = f.match(/^([0-9a-f][\w]*)_(.+)\.py$/i);
      const knexMatch = f.match(/^(\d+)_(.+)\.(js|ts)$/i);
      const efMatch = f.match(/^(\d{14})_(.+)\.cs$/i);
      const match = flywayMatch || alembicMatch || knexMatch || efMatch;
      const description = efMatch
        ? efMatch[2].replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        : match ? match[2].replace(/_/g, ' ') : f;
      return {
        version: match ? match[1] : '?',
        description,
        filename: f,
        fullPath: path.join(migrationDir, f),
      };
    });
  }

  getLatestVersion(): string | undefined {
    const migrations = this.listMigrations();
    if (migrations.length === 0) {
      return undefined;
    }
    return migrations[migrations.length - 1].version;
  }

  getMigrationCount(): number {
    return this.listMigrations().length;
  }

  /**
   * Build the language-aware migration command (terminal name + shell
   * command) for the configured stack. Single source of truth: the
   * command map was previously inlined in both the runMigrate command
   * and the switchBranch flow, and the two had DIVERGED. The
   * switchBranch copy omitted the `refresh-token.sh` wrapper for
   * java/kotlin/nodejs/unknown, so migrations on those stacks ran with
   * a stale (often expired) Databricks token after a branch switch.
   * This builder ALWAYS wraps in refresh-token.sh, fixing that bug.
   *
   * @param language - detected stack (java/kotlin/python/nodejs/dotnet/unknown)
   * @param opts.branchLabel - when set, the terminal name reads
   *   "<Tool>: <branch>" (switch flow); otherwise "<Tool> Migrate".
   */
  buildMigrateCommand(
    language: string,
    opts: { branchLabel?: string } = {}
  ): { name: string; cmd: string } {
    const map: Record<string, { tool: string; base: string }> = {
      java:    { tool: 'Flyway',  base: './scripts/flyway-migrate.sh' },
      kotlin:  { tool: 'Flyway',  base: './scripts/flyway-migrate.sh' },
      python:  { tool: 'Alembic', base: 'uv run alembic upgrade head' },
      nodejs:  { tool: 'Knex',    base: 'bash -c "set -a; source .env 2>/dev/null; set +a; npx knex migrate:latest"' },
      // EF Core or Flyway: flyway-migrate.sh routes .NET through the kit's
      // tool-agnostic lakebase-schema-migrate, which picks the tool.
      dotnet:  { tool: '.NET',    base: './scripts/flyway-migrate.sh' },
      unknown: { tool: 'Migrate', base: './scripts/flyway-migrate.sh' },
    };
    const entry = map[language] ?? map.unknown;
    const cmd = `./scripts/refresh-token.sh ${entry.base}`;
    const name = opts.branchLabel
      ? `${entry.tool}: ${opts.branchLabel}`
      : entry.tool === 'Migrate'
        ? 'Run Migrations'
        : `${entry.tool} Migrate`;
    return { name, cmd };
  }

  /**
   * Parse raw SQL to extract schema changes (CREATE TABLE, ALTER TABLE, DROP TABLE).
   * Accepts a SQL string directly – no file I/O needed.
   */
  static parseSql(sql: string): MigrationSchemaChange[] {
    const changes: MigrationSchemaChange[] = [];

    const createRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?(\w+)\s*\(([\s\S]*?)\);/gi;
    let match: RegExpExecArray | null;
    while ((match = createRegex.exec(sql)) !== null) {
      const tableName = match[1];
      if (isMigrationMetadataTable(tableName)) { continue; }
      const columns: Array<{ name: string; dataType: string }> = [];
      for (const line of match[2].split('\n')) {
        const colMatch = line.trim().match(/^(\w+)\s+(.+?)(?:,?\s*$)/);
        if (colMatch && !colMatch[2].match(/^(CONSTRAINT|PRIMARY|FOREIGN|UNIQUE|CHECK)\b/i)) {
          columns.push({ name: colMatch[1], dataType: colMatch[2].replace(/,\s*$/, '') });
        }
      }
      changes.push({ type: 'created', tableName, columns });
    }

    const alterAddRegex = /ALTER\s+TABLE\s+(?:public\.)?(\w+)\s+ADD\s+(?:COLUMN\s+)?(\w+)\s+(.+?);/gi;
    while ((match = alterAddRegex.exec(sql)) !== null) {
      changes.push({
        type: 'modified', tableName: match[1],
        columns: [{ name: match[2], dataType: match[3] }],
      });
    }

    const dropRegex = /DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:public\.)?(\w+)/gi;
    while ((match = dropRegex.exec(sql)) !== null) {
      changes.push({ type: 'removed', tableName: match[1], columns: [] });
    }

    return changes;
  }

  /**
   * Parse migration files to extract schema changes.
   * Supports SQL (Flyway/Knex), Python (Alembic op.create_table/drop_table/add_column).
   */
  parseMigrationSchemaChanges(migrations: SchemaMigrationFile[]): MigrationSchemaChange[] {
    const changes: MigrationSchemaChange[] = [];
    for (const mig of migrations) {
      if (!fs.existsSync(mig.fullPath)) { continue; }
      const content = fs.readFileSync(mig.fullPath, 'utf-8');
      const parser = mig.filename.endsWith('.py') ? SchemaMigrationService.parseAlembic : SchemaMigrationService.parseSql;
      for (const change of parser(content)) {
        changes.push({ ...change, migration: mig });
      }
    }
    return changes;
  }

  /** Parse Alembic Python migration files for op.create_table, op.drop_table, op.add_column */
  static parseAlembic(py: string): MigrationSchemaChange[] {
    const changes: MigrationSchemaChange[] = [];
    let match: RegExpExecArray | null;

    // op.create_table('name', ...)
    const createRegex = /op\.create_table\(\s*['"](\w+)['"]/g;
    while ((match = createRegex.exec(py)) !== null) {
      const tableName = match[1];
      // Extract sa.Column('name', sa.Type) from the create_table block
      const columns: Array<{ name: string; dataType: string }> = [];
      const blockStart = match.index;
      const blockEnd = py.indexOf(')', blockStart + match[0].length);
      if (blockEnd > blockStart) {
        const block = py.substring(blockStart, blockEnd);
        const colRegex = /sa\.Column\(\s*['"](\w+)['"]\s*,\s*sa\.(\w+)/g;
        let colMatch: RegExpExecArray | null;
        while ((colMatch = colRegex.exec(block)) !== null) {
          columns.push({ name: colMatch[1], dataType: colMatch[2] });
        }
      }
      changes.push({ type: 'created', tableName, columns });
    }

    // op.drop_table('name')
    const dropRegex = /op\.drop_table\(\s*['"](\w+)['"]/g;
    while ((match = dropRegex.exec(py)) !== null) {
      changes.push({ type: 'removed', tableName: match[1], columns: [] });
    }

    // op.add_column('table', sa.Column('name', sa.Type))
    const addColRegex = /op\.add_column\(\s*['"](\w+)['"]\s*,\s*sa\.Column\(\s*['"](\w+)['"]\s*,\s*sa\.(\w+)/g;
    while ((match = addColRegex.exec(py)) !== null) {
      changes.push({
        type: 'modified', tableName: match[1],
        columns: [{ name: match[2], dataType: match[3] }],
      });
    }

    return changes;
  }

  watchMigrations(callback: () => void): vscode.Disposable {
    const root = getWorkspaceRoot();
    if (!root) {
      return { dispose: () => {} };
    }

    const config = getConfig();
    const pattern = new vscode.RelativePattern(root, `${config.migrationPath}/${config.migrationGlob}`);
    const watcher = vscode.workspace.createFileSystemWatcher(pattern);

    watcher.onDidCreate(callback);
    watcher.onDidChange(callback);
    watcher.onDidDelete(callback);

    return watcher;
  }
}
