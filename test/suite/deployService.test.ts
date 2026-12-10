import { strict as assert } from 'assert';
import * as vscode from 'vscode';
import { DeployService } from '../../src/services/deployService';
import { stubSubstrate, restoreSubstrate } from '../equivalence/harness';

// DeployService's static helpers compose substrate primitives; the substrate
// mock (test/mocks/substrate.js via test/setup.js) lets us drive each path.
describe('DeployService static helpers', () => {
  beforeEach(() => {
    (vscode.workspace as any).workspaceFolders = [{ uri: { fsPath: '/fake/root' } }];
  });
  afterEach(() => restoreSubstrate());

  describe('resolveWorkspaceHost', () => {
    it('returns the substrate-resolved host', async () => {
      stubSubstrate('resolveDatabricksHost', 'https://w.example.com');
      assert.equal(await DeployService.resolveWorkspaceHost('p'), 'https://w.example.com');
    });
    it('returns undefined when resolution throws', async () => {
      stubSubstrate('resolveDatabricksHost', () => { throw new Error('no profile'); });
      assert.equal(await DeployService.resolveWorkspaceHost('p'), undefined);
    });
  });

  describe('ensureLakebaseInfrastructure', () => {
    it('creates the project when missing and forks a non-tier branch', async () => {
      stubSubstrate('resolveDatabricksHost', 'https://w');
      stubSubstrate('getProjectInfo', undefined); // project missing
      const createProject = stubSubstrate('createLakebaseProject', { name: 'projects/p' });
      stubSubstrate('listBranches', []); // branch missing
      const createBranch = stubSubstrate('createBranch', { name: 'projects/p/branches/feature-x' });

      const steps: string[] = [];
      await DeployService.ensureLakebaseInfrastructure('prof', 'p', 'feature-x', (m) => steps.push(m));

      assert.equal(createProject.callCount, 1);
      assert.equal(createBranch.callCount, 1);
      assert.deepEqual(createBranch.firstCall!.args[0], {
        instance: 'p', branch: 'feature-x', parentBranch: 'main', host: 'https://w', noExpiry: true,
      });
      assert.ok(steps.some((s) => s.includes('project created')));
      assert.ok(steps.some((s) => s.includes('branch created')));
    });

    it('skips project create when it exists and skips branch create when it exists', async () => {
      stubSubstrate('resolveDatabricksHost', 'https://w');
      stubSubstrate('getProjectInfo', { name: 'projects/p' }); // exists
      const createProject = stubSubstrate('createLakebaseProject', {});
      stubSubstrate('listBranches', [{ name: 'projects/p/branches/feature-x' }]); // exists
      const createBranch = stubSubstrate('createBranch', {});

      await DeployService.ensureLakebaseInfrastructure('prof', 'p', 'feature-x');
      assert.equal(createProject.callCount, 0);
      assert.equal(createBranch.callCount, 0);
    });

    it('does NOT auto-create the trunk/tier branch (provisioned by its own workflow)', async () => {
      stubSubstrate('resolveDatabricksHost', 'https://w');
      stubSubstrate('getProjectInfo', { name: 'projects/p' });
      stubSubstrate('listBranches', []); // branch missing
      const createBranch = stubSubstrate('createBranch', {});

      // `main` is the trunk tier (isLongRunningTier true), so no ad-hoc fork.
      await DeployService.ensureLakebaseInfrastructure('prof', 'p', 'main');
      assert.equal(createBranch.callCount, 0);
    });

    it('tolerates listBranches throwing and proceeds to create the (non-tier) branch', async () => {
      stubSubstrate('resolveDatabricksHost', 'https://w');
      stubSubstrate('getProjectInfo', { name: 'projects/p' });
      stubSubstrate('listBranches', () => { throw new Error('list failed'); });
      const createBranch = stubSubstrate('createBranch', {});
      // Does not throw; the list failure leaves the branch treated as missing.
      await DeployService.ensureLakebaseInfrastructure('prof', 'p', 'feature-x');
      assert.equal(createBranch.callCount, 1);
    });
  });

  describe('getAppSpClientId', () => {
    it('returns the SP clientId', async () => {
      stubSubstrate('getAppServicePrincipal', { clientId: 'sp-123' });
      assert.equal(await DeployService.getAppSpClientId('prof', 'app'), 'sp-123');
    });
    it('returns undefined when the lookup throws', async () => {
      stubSubstrate('getAppServicePrincipal', () => { throw new Error('nope'); });
      assert.equal(await DeployService.getAppSpClientId('prof', 'app'), undefined);
    });
  });

  describe('grantUcCatalogAccess', () => {
    it('grants when the SP resolves', async () => {
      stubSubstrate('getAppServicePrincipal', { clientId: 'sp-1' });
      const grant = stubSubstrate('grantUcCatalogPermission', {});
      await DeployService.grantUcCatalogAccess('prof', 'app', 'cat');
      assert.equal(grant.callCount, 1);
      assert.deepEqual(grant.firstCall!.args[0], { profile: 'prof', catalog: 'cat', servicePrincipalName: 'sp-1' });
    });
    it('skips (and reports) when the SP cannot be resolved', async () => {
      stubSubstrate('getAppServicePrincipal', undefined);
      const grant = stubSubstrate('grantUcCatalogPermission', {});
      const steps: string[] = [];
      await DeployService.grantUcCatalogAccess('prof', 'app', 'cat', (m) => steps.push(m));
      assert.equal(grant.callCount, 0);
      assert.ok(steps.some((s) => s.toLowerCase().includes('service principal')));
    });
  });

  describe('ensureLakebaseSecretAuth', () => {
    it('returns the scope and key from substrate', async () => {
      stubSubstrate('getAppServicePrincipal', { clientId: 'sp-1' });
      stubSubstrate('ensureLakebaseSecretAuth', { scope: 'sc', key: 'k', aclGranted: true });
      const res = await DeployService.ensureLakebaseSecretAuth('prof', 'app', 'sc', 'k');
      assert.deepEqual(res, { scope: 'sc', key: 'k' });
    });
  });

  describe('catalogExists / tryCreateCatalog', () => {
    it('catalogExists returns the substrate result', async () => {
      stubSubstrate('catalogExists', true);
      assert.equal(await DeployService.catalogExists('prof', 'cat'), true);
    });
    it('catalogExists returns false when substrate throws', async () => {
      stubSubstrate('catalogExists', () => { throw new Error('x'); });
      assert.equal(await DeployService.catalogExists('prof', 'cat'), false);
    });
    it('tryCreateCatalog maps {created} to a boolean', async () => {
      stubSubstrate('tryCreateCatalog', { created: true });
      assert.equal(await DeployService.tryCreateCatalog('prof', 'cat'), true);
      restoreSubstrate();
      stubSubstrate('tryCreateCatalog', { created: false });
      assert.equal(await DeployService.tryCreateCatalog('prof', 'cat'), false);
    });
  });

  describe('ensureSchemaAndVolume', () => {
    it('reports created schema + volume via progress', async () => {
      stubSubstrate('ensureSchemaAndVolume', { schemaCreated: true, volumeCreated: true });
      const steps: string[] = [];
      await DeployService.ensureSchemaAndVolume('prof', 'cat', 'sch', 'vol', (m) => steps.push(m));
      assert.ok(steps.some((s) => s.includes('Created UC schema')));
      assert.ok(steps.some((s) => s.includes('Created UC volume')));
      assert.ok(steps.some((s) => s.includes('UC infrastructure ready')));
    });
  });
});
