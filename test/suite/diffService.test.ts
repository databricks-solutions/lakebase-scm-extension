import { strict as assert } from 'assert';
import * as sinon from 'sinon';
import * as vscode from 'vscode';
import { DiffService } from '../../src/services/diffService';
import { GitService } from '../../src/services/gitService';
import { SchemaMigrationService } from '../../src/services/schemaMigrationService';

const uriStr = (u: vscode.Uri | undefined) => (u ? u.toString() : undefined);

describe('DiffService', () => {
  let git: sinon.SinonStubbedInstance<GitService>;
  let migration: sinon.SinonStubbedInstance<SchemaMigrationService>;
  let svc: DiffService;

  beforeEach(() => {
    (vscode.workspace as any).workspaceFolders = [{ uri: { fsPath: '/fake/root' } }];
    git = sinon.createStubInstance(GitService);
    migration = sinon.createStubInstance(SchemaMigrationService);
    svc = new DiffService(git as unknown as GitService, migration as unknown as SchemaMigrationService);
  });

  afterEach(() => sinon.restore());

  describe('reviewBranch', () => {
    it('returns undefined when there is no workspace root', async () => {
      (vscode.workspace as any).workspaceFolders = undefined;
      assert.equal(await svc.reviewBranch(), undefined);
    });

    it('returns undefined when the branch has no changed files', async () => {
      git.getCurrentBranch.resolves('feature-x');
      git.getChangedFiles.resolves([]);
      assert.equal(await svc.reviewBranch(), undefined);
    });

    it('builds single-pane tuples titled by the current branch', async () => {
      git.getCurrentBranch.resolves('feature-x');
      git.getChangedFiles.resolves([
        { status: 'added', path: 'src/new.ts' },
        { status: 'deleted', path: 'src/gone.ts' },
        { status: 'modified', path: 'src/edit.ts' },
        { status: 'renamed', path: 'src/new-name.ts', oldPath: 'src/old-name.ts' },
      ] as any);

      const res = await svc.reviewBranch();
      assert.ok(res);
      assert.equal(res!.title, 'Branch Review: feature-x');
      const [added, deleted, modified, renamed] = res!.changes;
      // added -> new file view (no original side)
      assert.equal(added[1], undefined);
      assert.equal(uriStr(added[2]), 'file:///fake/root/src/new.ts');
      // deleted -> removed file view (no modified side)
      assert.equal(deleted[2], undefined);
      assert.ok(uriStr(deleted[1])!.includes('merge-base/src/gone.ts'));
      // modified -> both sides
      assert.ok(uriStr(modified[1])!.includes('merge-base/src/edit.ts'));
      assert.equal(uriStr(modified[2]), 'file:///fake/root/src/edit.ts');
      // renamed -> base side uses oldPath
      assert.ok(uriStr(renamed[1])!.includes('merge-base/src/old-name.ts'));
    });
  });

  describe('reviewCommitSinglePane / reviewCommitTwoPane', () => {
    it('returns undefined when the commit touched no files', async () => {
      git.getCommitFiles.resolves([]);
      assert.equal(await svc.reviewCommitSinglePane('abc1234'), undefined);
      assert.equal(await svc.reviewCommitTwoPane('abc1234'), undefined);
    });

    it('single-pane uses commit URIs and a short-sha title', async () => {
      git.getCommitFiles.resolves([{ status: 'modified', path: 'src/a.ts' }] as any);
      const res = await svc.reviewCommitSinglePane('abcdef1234567');
      assert.ok(res);
      assert.equal(res!.title, 'abcdef1');
      const [, orig, mod] = res!.changes[0];
      assert.ok(uriStr(orig)!.startsWith('lakebase-commit://abcdef1234567~1/'));
      assert.ok(uriStr(mod)!.startsWith('lakebase-commit://abcdef1234567/'));
    });

    it('two-pane always provides both sides and titles with the commit message', async () => {
      git.getCommitFiles.resolves([{ status: 'added', path: 'src/a.ts' }] as any);
      git.getFileAtRef.resolves('Add feature A\n');
      const res = await svc.reviewCommitTwoPane('abcdef1234567');
      assert.ok(res);
      assert.ok(res!.title.startsWith('abcdef1: Add feature A'));
      const [, orig, mod] = res!.changes[0];
      // two-pane: added still shows both sides (unlike single-pane)
      assert.ok(orig !== undefined && mod !== undefined);
    });

    it('two-pane sorts migration files to the end and appends schema-content diffs', async () => {
      git.getCommitFiles.resolves([
        { status: 'added', path: 'db/migrations/V1__init.sql' },
        { status: 'modified', path: 'src/a.ts' },
      ] as any);
      git.getFileAtRef.callsFake(async (_sha: string, p: string) => {
        if (p.endsWith('COMMIT_EDITMSG')) { return 'msg'; }
        if (p.endsWith('V1__init.sql')) { return 'CREATE TABLE widgets (id int);'; }
        return '';
      });
      const res = await svc.reviewCommitTwoPane('abcdef1234567');
      assert.ok(res);
      const paths = res!.changes.map(c => uriStr(c[0])!);
      // code file precedes the migration file
      const codeIdx = paths.findIndex(p => p.includes('src/a.ts'));
      const migIdx = paths.findIndex(p => p.includes('V1__init.sql'));
      assert.ok(codeIdx >= 0 && migIdx >= 0 && codeIdx < migIdx);
      // a schema-content diff for the created table is appended
      assert.ok(paths.some(p => p.startsWith('lakebase-schema-content://branch/widgets')));
    });
  });

  describe('compareRefs', () => {
    it('returns [] when there is no workspace root', async () => {
      (vscode.workspace as any).workspaceFolders = undefined;
      assert.deepEqual(await svc.compareRefs('a1', 'b2'), []);
    });

    it('builds tuples with commit URIs for both refs', async () => {
      git.getDiffFiles.resolves([{ status: 'modified', path: 'src/a.ts' }] as any);
      const tuples = await svc.compareRefs('from123', 'to456');
      assert.equal(tuples.length, 1);
      const [, orig, mod] = tuples[0];
      assert.ok(uriStr(orig)!.startsWith('lakebase-commit://from123/'));
      assert.ok(uriStr(mod)!.startsWith('lakebase-commit://to456/'));
    });

    it('with a null toRef uses the working-tree file for the modified side', async () => {
      git.getDiffFiles.resolves([{ status: 'modified', path: 'src/a.ts' }] as any);
      const tuples = await svc.compareRefs('from123', null);
      const [, , mod] = tuples[0];
      assert.equal(uriStr(mod), 'file:///fake/root/src/a.ts');
    });
  });
});
