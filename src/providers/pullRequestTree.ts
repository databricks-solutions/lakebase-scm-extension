import * as vscode from 'vscode';
import type { SchemaScmProvider } from './schemaScmProvider';
import { type GitService, type PullRequestInfo, PullRequestCheck, PullRequestReview, PullRequestFile } from '../services/gitService';
import type { GitHubService } from '../services/githubService';
import { STATUS_ICONS, STATUS_COLORS } from '../utils/theme';
import { CI_STATUS, CHECK_CONCLUSION, REVIEW_DECISION, REVIEW_STATE, resolveStatusStyle } from '../utils/statusPresentation';
import { buildFileDiffCommand } from '../utils/fileRow';

type PrItemType = 'status' | 'checks' | 'check' | 'files' | 'file' | 'reviews' | 'review' | 'ciBranch';

class PrTreeItem extends vscode.TreeItem {
  constructor(
    label: string,
    collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly prItemType?: PrItemType
  ) {
    super(label, collapsibleState);
  }
}

export class PullRequestTreeProvider implements vscode.TreeDataProvider<PrTreeItem> {
  private _onDidChangeTreeData = new vscode.EventEmitter<PrTreeItem | undefined>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
  private cachedPr: PullRequestInfo | undefined;

  constructor(
    private scmProvider: SchemaScmProvider,
    private gitService?: GitService,
    private githubService?: GitHubService,
  ) {
    scmProvider.onDidRefresh(() => {
      this.cachedPr = undefined;
      this._onDidChangeTreeData.fire(undefined);
    });
  }

  /** Force refresh – clears cache and re-fetches PR data immediately */
  async forceRefresh(): Promise<void> {
    this.cachedPr = undefined;
    const pr = await this.fetchPullRequest();
    if (pr !== undefined) {
      this.cachedPr = pr;
      vscode.commands.executeCommand('setContext', 'lakebaseSync.hasPR', !!this.cachedPr);
    }
    this._onDidChangeTreeData.fire(undefined);
  }

  getTreeItem(element: PrTreeItem): vscode.TreeItem {
    return element;
  }

  async getChildren(element?: PrTreeItem): Promise<PrTreeItem[]> {
    if (!element) {
      return this.getRootItems();
    }
    if (element.prItemType === 'checks') {
      return this.getCheckItems();
    }
    if (element.prItemType === 'files') {
      return this.getFileItems();
    }
    if (element.prItemType === 'reviews') {
      return this.getReviewItems();
    }
    return [];
  }

  private async fetchPullRequest(): Promise<PullRequestInfo | undefined> {
    if (!this.gitService || !this.githubService) { return undefined; }
    const ownerRepo = await this.gitService.getOwnerRepo();
    const branch = await this.gitService.getCurrentBranch();
    if (!ownerRepo || !branch) { return undefined; }
    return this.githubService.getPullRequest(ownerRepo, branch);
  }

  private async getPr(): Promise<PullRequestInfo | undefined> {
    if (this.cachedPr) { return this.cachedPr; }
    this.cachedPr = await this.fetchPullRequest();
    vscode.commands.executeCommand('setContext', 'lakebaseSync.hasPR', !!this.cachedPr);
    return this.cachedPr;
  }

  private async getRootItems(): Promise<PrTreeItem[]> {
    const pr = await this.getPr();
    if (!pr) { return []; }

    // Also get SCM resource states for the CI branch item
    const states = this.scmProvider.getPr();
    const items: PrTreeItem[] = [];

    // PR status item
    if (pr) {
      const draftPrefix = pr.isDraft ? 'Draft: ' : '';
      const label = `${draftPrefix}PR #${pr.number} – ${pr.title}`;
      const statusItem = new PrTreeItem(label, vscode.TreeItemCollapsibleState.None, 'status');

      const ci = resolveStatusStyle(CI_STATUS, pr.ciStatus, CI_STATUS.unknown);
      statusItem.iconPath = new vscode.ThemeIcon(
        pr.isDraft ? 'git-pull-request-draft' : ci.icon,
        new vscode.ThemeColor(pr.isDraft ? 'disabledForeground' : (ci.color || 'foreground'))
      );

      const reviewLabel = pr.reviewDecision === 'APPROVED' ? '✓ Approved'
        : pr.reviewDecision === 'CHANGES_REQUESTED' ? '✗ Changes requested'
        : pr.reviewDecision === 'REVIEW_REQUIRED' ? '⧖ Review required'
        : '';

      const statsLabel = (pr.additions !== undefined || pr.deletions !== undefined)
        ? `+${pr.additions || 0} −${pr.deletions || 0} (${pr.changedFiles || 0} files)`
        : '';

      statusItem.description = [reviewLabel, statsLabel].filter(Boolean).join(' · ');
      statusItem.tooltip = `${label}\n${reviewLabel}\n${statsLabel}\nClick to open on GitHub`;
      statusItem.command = { command: 'vscode.open', title: 'Open PR', arguments: [vscode.Uri.parse(pr.url)] };
      items.push(statusItem);
    }

    // CI Checks – collapsible
    if (pr && pr.checks.length > 0) {
      const passed = pr.checks.filter(c => c.conclusion === 'SUCCESS' || c.conclusion === 'NEUTRAL' || c.conclusion === 'SKIPPED').length;
      const failed = pr.checks.filter(c => c.conclusion === 'FAILURE' || c.conclusion === 'ERROR').length;
      const pending = pr.checks.length - passed - failed;

      let checksLabel = `Checks: ${passed}/${pr.checks.length} passed`;
      if (failed > 0) { checksLabel += `, ${failed} failed`; }
      if (pending > 0) { checksLabel += `, ${pending} pending`; }

      const checksItem = new PrTreeItem(checksLabel, vscode.TreeItemCollapsibleState.Collapsed, 'checks');
      if (failed > 0) {
        checksItem.iconPath = new vscode.ThemeIcon('error', new vscode.ThemeColor('charts.red'));
      } else if (pending > 0) {
        checksItem.iconPath = new vscode.ThemeIcon('loading~spin', new vscode.ThemeColor('charts.yellow'));
      } else {
        checksItem.iconPath = new vscode.ThemeIcon('pass-filled', new vscode.ThemeColor('charts.green'));
      }
      items.push(checksItem);
    }

    // Changed Files – collapsible
    if (pr && pr.changedFiles && pr.changedFiles > 0) {
      const filesItem = new PrTreeItem(
        `Files changed: ${pr.changedFiles}`,
        vscode.TreeItemCollapsibleState.Collapsed,
        'files'
      );
      filesItem.iconPath = new vscode.ThemeIcon('files');
      filesItem.description = `+${pr.additions || 0} −${pr.deletions || 0}`;
      items.push(filesItem);
    }

    // Reviews – collapsible
    if (pr) {
      const reviewsItem = new PrTreeItem(
        'Reviews',
        vscode.TreeItemCollapsibleState.Collapsed,
        'reviews'
      );
      const rd = pr.reviewDecision ? resolveStatusStyle(REVIEW_DECISION, pr.reviewDecision, { icon: 'comment-discussion' }) : undefined;
      reviewsItem.iconPath = new vscode.ThemeIcon(
        rd?.icon || 'comment-discussion',
        rd?.color ? new vscode.ThemeColor(rd.color) : undefined
      );
      reviewsItem.description = pr.reviewDecision
        ? pr.reviewDecision.replace(/_/g, ' ').toLowerCase()
        : '';
      items.push(reviewsItem);
    }

    // Lakebase CI branch – from SCM state (second item)
    if (states.length > 1) {
      const ciState = states[1];
      const name = decodeURIComponent(ciState.resourceUri.path.split('/').pop() || '');
      const ciItem = new PrTreeItem(name, vscode.TreeItemCollapsibleState.None, 'ciBranch');
      ciItem.iconPath = ciState.decorations?.iconPath;
      ciItem.tooltip = ciState.decorations?.tooltip;
      ciItem.command = ciState.command;
      items.push(ciItem);
    }

    return items;
  }

  private async getCheckItems(): Promise<PrTreeItem[]> {
    const pr = await this.getPr();
    if (!pr) { return []; }

    return pr.checks.map(check => {
      const item = new PrTreeItem(check.name, vscode.TreeItemCollapsibleState.None, 'check');

      const conclusion = check.conclusion || check.status;
      const cc = resolveStatusStyle(CHECK_CONCLUSION, conclusion, { icon: 'loading~spin', color: 'charts.yellow' });
      item.iconPath = new vscode.ThemeIcon(cc.icon, new vscode.ThemeColor(cc.color || 'charts.yellow'));
      item.description = (conclusion || 'pending').toLowerCase();
      item.tooltip = `${check.name}: ${(conclusion || 'pending').toLowerCase()}`;

      if (check.detailsUrl) {
        item.command = { command: 'vscode.open', title: 'View Details', arguments: [vscode.Uri.parse(check.detailsUrl)] };
      }

      return item;
    });
  }

  private async getFileItems(): Promise<PrTreeItem[]> {
    const pr = await this.getPr();
    if (!this.gitService || !this.githubService || !pr) { return []; }

    try {
      const ownerRepo = await this.gitService.getOwnerRepo();
      if (!ownerRepo) { return []; }
      const files = await this.githubService.getPullRequestFiles(ownerRepo, pr.number);
      const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '';

      return files.map(file => {
        const fileName = file.path.split('/').pop() || file.path;
        const dir = file.path.includes('/') ? file.path.substring(0, file.path.lastIndexOf('/')) : '';
        const item = new PrTreeItem(fileName, vscode.TreeItemCollapsibleState.None, 'file');

        item.iconPath = new vscode.ThemeIcon(
          STATUS_ICONS[file.status] || 'file',
          new vscode.ThemeColor(STATUS_COLORS[file.status] || 'foreground')
        );
        item.description = dir;
        item.tooltip = `${file.status}: ${file.path}\n+${file.additions} −${file.deletions}`;

        // Open diff for the file (shared open/diff dispatch). Added /
        // modified need a real workspace path, so only set their command
        // when root is known; deleted opens the merge-base regardless.
        const fileUri = vscode.Uri.file(`${root}/${file.path}`);
        const cmd = buildFileDiffCommand(file, fileUri, { labelSuffix: '(base ↔ PR)', deletedTitle: 'View Deleted' });
        if (cmd && (file.status === 'deleted' || root)) { item.command = cmd; }

        return item;
      });
    } catch {
      return [new PrTreeItem('Unable to load files', vscode.TreeItemCollapsibleState.None)];
    }
  }

  private async getReviewItems(): Promise<PrTreeItem[]> {
    const pr = await this.getPr();
    if (!this.gitService || !this.githubService || !pr) { return []; }

    try {
      const ownerRepo = await this.gitService.getOwnerRepo();
      if (!ownerRepo) { return []; }
      const reviews = await this.githubService.getPullRequestReviews(ownerRepo, pr.number);
      if (reviews.length === 0) {
        const item = new PrTreeItem('No reviews yet', vscode.TreeItemCollapsibleState.None);
        item.iconPath = new vscode.ThemeIcon('comment', new vscode.ThemeColor('disabledForeground'));
        return [item];
      }

      return reviews.map(review => {
        const rs = resolveStatusStyle(REVIEW_STATE, review.state, { icon: 'comment', color: 'foreground' });
        const label = `${review.author}`;
        const item = new PrTreeItem(label, vscode.TreeItemCollapsibleState.None, 'review');
        item.iconPath = new vscode.ThemeIcon(rs.icon, new vscode.ThemeColor(rs.color || 'foreground'));
        item.description = rs.label || review.state.toLowerCase();
        if (review.body) {
          item.tooltip = `${review.author} (${item.description}):\n${review.body}`;
        } else {
          item.tooltip = `${review.author}: ${item.description}`;
        }
        return item;
      });
    } catch {
      return [new PrTreeItem('Unable to load reviews', vscode.TreeItemCollapsibleState.None)];
    }
  }
}
