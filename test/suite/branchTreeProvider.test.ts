import { strict as assert } from 'assert';
import * as sinon from 'sinon';
import { BranchTreeProvider, BranchItem } from '../../src/providers/branchTreeProvider';
import { GitService } from '../../src/services/gitService';
import { LakebaseService, type LakebaseBranch } from '../../src/services/lakebaseService';
import { SchemaMigrationService } from '../../src/services/schemaMigrationService';
import * as vscode from 'vscode';

describe('BranchTreeProvider', () => {
  let provider: BranchTreeProvider;
  let gitStub: sinon.SinonStubbedInstance<GitService>;
  let lakebaseStub: sinon.SinonStubbedInstance<LakebaseService>;
  let migrationStub: sinon.SinonStubbedInstance<SchemaMigrationService>;

  beforeEach(() => {
    gitStub = sinon.createStubInstance(GitService);
    (gitStub as any).onBranchChanged = new (vscode as any).EventEmitter().event;

    lakebaseStub = sinon.createStubInstance(LakebaseService);
    lakebaseStub.sanitizeBranchName.callsFake((name: string) =>
      name.replace(/\//g, '-').toLowerCase().replace(/[^a-z0-9-]/g, '-').substring(0, 63)
    );

    migrationStub = sinon.createStubInstance(SchemaMigrationService);
    provider = new BranchTreeProvider(gitStub as any, lakebaseStub as any, migrationStub as any);
  });

  afterEach(() => sinon.restore());

  function makeBranch(id: string, isDefault: boolean = false): LakebaseBranch {
    return {
      uid: `br-${id}`,
      name: `projects/p1/branches/${id}`,
      branchId: id,
      state: 'READY',
      isDefault,
    };
  }

  describe('getChildren (root)', () => {
    it('returns a Project root item', async () => {
      const items = await provider.getChildren();
      assert.strictEqual(items.length, 1);
      assert.strictEqual(items[0].itemType, 'project');
    });

    it('project item expands to connection + section headers', async () => {
      lakebaseStub.checkAuth.resolves({ authenticated: true, currentHost: 'ws.databricks.com', expectedHost: 'ws.databricks.com', mismatch: false });
      // getCurrentBranch is now called eagerly in getProjectDetails to
      // decide between "Current Branch" and "Current Tier" labeling.
      gitStub.getCurrentBranch.resolves('feature-x');

      const root = await provider.getChildren();
      const projectItem = root[0];
      const children = await provider.getChildren(projectItem);

      // Three branch-section headers: Current (Branch|Tier) + Tiers + Other Branches.
      assert.ok(children.length >= 3);
      // Non-tier current → "Current Branch"
      const currentHeader = children.find(c => c.label === 'Current Branch');
      assert.ok(currentHeader, 'should have Current Branch section');
      const tiersHeader = children.find(c => c.label === 'Tiers');
      assert.ok(tiersHeader, 'should have Tiers section');
      const otherHeader = children.find(c => c.label === 'Other Branches');
      assert.ok(otherHeader, 'should have Other Branches section');
    });

    it('lists current branch under Current Tier section when on a tier', async () => {
      lakebaseStub.checkAuth.resolves({ authenticated: true, currentHost: 'ws.databricks.com', expectedHost: 'ws.databricks.com', mismatch: false });
      gitStub.listLocalBranches.resolves([
        { name: 'main', isCurrent: true, isRemote: false },
        { name: 'feature-x', isCurrent: false, isRemote: false },
      ]);
      gitStub.getCurrentBranch.resolves('main');
      lakebaseStub.listBranches.resolves([
        makeBranch('main', true),
        makeBranch('feature-x'),
      ]);
      gitStub.listMigrationsOnBranch.resolves([]);

      const root = await provider.getChildren();
      const projectChildren = await provider.getChildren(root[0]);
      // `main` is a tier (trunk), so the current header reads as "Current Tier".
      const currentHeader = projectChildren.find(c => c.label === 'Current Tier')!;
      const currentBranches = await provider.getChildren(currentHeader);

      assert.strictEqual(currentBranches.length, 1);
      assert.strictEqual(currentBranches[0].itemType, 'currentBranch');
      assert.strictEqual(currentBranches[0].label, 'main');
    });

    it('lists other branches and db-only under Other Branches section', async () => {
      lakebaseStub.checkAuth.resolves({ authenticated: true, currentHost: 'ws.databricks.com', expectedHost: 'ws.databricks.com', mismatch: false });
      gitStub.listLocalBranches.resolves([
        { name: 'main', isCurrent: true, isRemote: false },
      ]);
      gitStub.getCurrentBranch.resolves('main');
      lakebaseStub.listBranches.resolves([
        makeBranch('main', true),
        makeBranch('ci-pr-42'),
      ]);
      gitStub.listMigrationsOnBranch.resolves([]);

      const root = await provider.getChildren();
      const projectChildren = await provider.getChildren(root[0]);
      const otherHeader = projectChildren.find(c => c.label === 'Other Branches')!;
      const otherBranches = await provider.getChildren(otherHeader);

      const ciItem = otherBranches.find(i => i.label?.toString().includes('ci-pr-42'));
      assert.ok(ciItem, 'db-only branch should appear');
      assert.ok(ciItem!.label?.toString().includes('db only'));
    });

    it('handles Lakebase API failure gracefully', async () => {
      lakebaseStub.checkAuth.resolves({ authenticated: true, currentHost: 'ws.databricks.com', expectedHost: 'ws.databricks.com', mismatch: false });
      gitStub.listLocalBranches.resolves([{ name: 'main', isCurrent: true, isRemote: false }]);
      gitStub.getCurrentBranch.resolves('main');
      lakebaseStub.listBranches.rejects(new Error('CLI error'));
      gitStub.listMigrationsOnBranch.resolves([]);

      const root = await provider.getChildren();
      const projectChildren = await provider.getChildren(root[0]);
      const currentHeader = projectChildren.find(c => c.label === 'Current Branch')!;
      const currentBranches = await provider.getChildren(currentHeader);

      // Should still show git branch, just without Lakebase pairing
      assert.ok(currentBranches.length >= 1);
    });
  });

  describe('getChildren (branch details)', () => {
    it('shows git tracking and db status for a branch', async () => {
      gitStub.listMigrationsOnBranch.resolves(['V1__init.sql', 'V2__table.sql']);

      const parent = new BranchItem(
        { name: 'feature-x', isCurrent: false, isRemote: false, tracking: 'origin/feature-x', ahead: 2, behind: 0 },
        makeBranch('feature-x'),
        'branch',
        'feature-x',
        1 // collapsed
      );

      const details = await provider.getChildren(parent);
      assert.ok(details.length >= 2); // At least git info + db info
    });
  });

  describe('refresh', () => {
    it('fires tree change event (debounced)', async () => {
      let fired = 0;
      provider.onDidChangeTreeData(() => { fired++; });
      // refresh() coalesces rapid triggers into one trailing fire (~150ms) so a
      // burst of watcher events doesn't keep the tree perpetually refreshing.
      provider.refresh();
      provider.refresh();
      provider.refresh();
      assert.strictEqual(fired, 0, 'does not fire synchronously');
      await new Promise((r) => setTimeout(r, 250));
      assert.strictEqual(fired, 1, 'a burst collapses into a single trailing fire');
    });

    it('suppresses refresh when flag is set', () => {
      let fired = false;
      provider.onDidChangeTreeData(() => { fired = true; });
      provider.suppressRefresh = true;
      provider.refresh();
      assert.strictEqual(fired, false);
    });
  });

  describe('dispose', () => {
    it('disposes without error', () => {
      assert.doesNotThrow(() => provider.dispose());
    });
  });

  describe('table change indicators when the parent cannot be resolved', () => {
    // Regression: a failure to resolve the parent (get-default-branch miss /
    // throw) left prodSchema undefined, and the classifier defaulted every
    // table to 'unchanged' (white symbol-class icon), so a freshly-migrated
    // table looked in-sync. The fix renders an honest indeterminate icon and
    // never a misleading 'unchanged' white when the parent is unknown.
    function tableListItem(branch: LakebaseBranch): BranchItem {
      const item = new BranchItem(undefined, branch, 'tableList', 'Tables');
      item.branchName = branch.branchId;
      return item;
    }

    it('renders an indeterminate icon (not unchanged-white) when the parent is unresolvable', async () => {
      const feature = makeBranch('feature-x'); // non-default, no sourceBranchId
      lakebaseStub.queryBranchSchemaWithError.resolves({
        tables: [{ name: 'orders', columns: [{ name: 'id', dataType: 'int' }, { name: 'note', dataType: 'text' }] }],
      });
      lakebaseStub.getDefaultBranch.resolves(undefined); // parent never resolves

      const rows = await provider.getChildren(tableListItem(feature));
      const orders = rows.find(r => r.label === 'orders');
      assert.ok(orders, 'orders table row should be present');
      const iconId = (orders!.iconPath as vscode.ThemeIcon).id;
      assert.strictEqual(iconId, 'question', `expected indeterminate 'question' icon, got '${iconId}'`);
      assert.notStrictEqual(iconId, 'symbol-class', 'must not paint a table unchanged-white when the parent is unknown');
    });

    it('classifies a table modified when the parent resolves and lacks the new column', async () => {
      const feature = makeBranch('feature-x');
      lakebaseStub.queryBranchSchemaWithError.resolves({
        tables: [{ name: 'orders', columns: [{ name: 'id', dataType: 'int' }, { name: 'note', dataType: 'text' }] }],
      });
      lakebaseStub.getDefaultBranch.resolves(makeBranch('main', true));
      lakebaseStub.queryBranchSchema.resolves([
        { name: 'orders', columns: [{ name: 'id', dataType: 'int' }] }, // parent lacks 'note'
      ]);

      const rows = await provider.getChildren(tableListItem(feature));
      const orders = rows.find(r => r.label === 'orders');
      assert.ok(orders, 'orders table row should be present');
      assert.strictEqual((orders!.iconPath as vscode.ThemeIcon).id, 'diff-modified');
    });
  });
});
