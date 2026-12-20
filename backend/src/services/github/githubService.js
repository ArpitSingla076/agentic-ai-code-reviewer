import { Octokit } from '@octokit/rest';
import { AppError } from '../../utils/AppError.js';

const MAX_FILES_PER_PR = 50;
const MAX_PATCH_CHARS_PER_FILE = 12000;

const mapGitHubError = (error, fallbackMessage) => {
  const status = error?.status;
  if (status === 401) {
    return new AppError(
      'GitHub access token is invalid or expired. Please reconnect your GitHub account.',
      401,
      'GITHUB_UNAUTHORIZED'
    );
  }
  if (status === 403) {
    const remaining = error?.response?.headers?.['x-ratelimit-remaining'];
    if (remaining === '0') {
      return new AppError(
        'GitHub API rate limit reached. Please wait a few minutes and try again.',
        429,
        'GITHUB_RATE_LIMITED'
      );
    }
    return new AppError(
      'GitHub denied access to this resource. Check repository permissions.',
      403,
      'GITHUB_FORBIDDEN'
    );
  }
  if (status === 404) {
    return new AppError(
      'Requested GitHub resource was not found or is not accessible.',
      404,
      'GITHUB_NOT_FOUND'
    );
  }
  return new AppError(
    error?.message || fallbackMessage,
    502,
    'GITHUB_API_ERROR'
  );
};

export const createOctokitClient = (accessToken) =>
  new Octokit({
    auth: accessToken,
    userAgent: 'agentic-ai-code-reviewer/0.4.0',
    request: {
      timeout: 15000,
    },
  });

export const splitFullName = (fullName) => {
  const [owner, repo] = String(fullName || '').split('/');
  if (!owner || !repo) {
    throw new AppError('Invalid repository full name.', 400, 'INVALID_REPOSITORY');
  }
  return { owner, repo };
};

export const getAuthenticatedGitHubUser = async (accessToken) => {
  try {
    const octokit = createOctokitClient(accessToken);
    const { data } = await octokit.users.getAuthenticated();
    return {
      githubId: String(data.id),
      githubUsername: data.login,
    };
  } catch (error) {
    throw mapGitHubError(error, 'Failed to fetch GitHub user profile.');
  }
};

export const fetchUserRepositories = async (accessToken) => {
  try {
    const octokit = createOctokitClient(accessToken);
    const { data } = await octokit.repos.listForAuthenticatedUser({
      sort: 'updated',
      direction: 'desc',
      per_page: 100,
      affiliation: 'owner,collaborator,organization_member',
    });

    return data.map((repo) => ({
      githubRepositoryId: String(repo.id),
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description || '',
      defaultBranch: repo.default_branch || 'main',
      language: repo.language || null,
      private: Boolean(repo.private),
      htmlUrl: repo.html_url,
    }));
  } catch (error) {
    throw mapGitHubError(error, 'Failed to fetch GitHub repositories.');
  }
};

export const fetchRepositoryPullRequests = async (accessToken, fullName) => {
  const { owner, repo } = splitFullName(fullName);
  try {
    const octokit = createOctokitClient(accessToken);
    const { data } = await octokit.pulls.list({
      owner,
      repo,
      state: 'open',
      sort: 'updated',
      direction: 'desc',
      per_page: 50,
    });

    return data.map((pr) => ({
      githubPullRequestId: String(pr.id),
      number: pr.number,
      title: pr.title,
      description: pr.body || '',
      author: pr.user?.login || 'unknown',
      state: pr.merged_at ? 'merged' : pr.state,
      sourceBranch: pr.head?.ref || 'unknown',
      targetBranch: pr.base?.ref || 'unknown',
      htmlUrl: pr.html_url,
    }));
  } catch (error) {
    throw mapGitHubError(error, 'Failed to fetch pull requests from GitHub.');
  }
};

export const fetchPullRequestDetailsAndDiffs = async (
  accessToken,
  fullName,
  pullNumber
) => {
  const { owner, repo } = splitFullName(fullName);
  try {
    const octokit = createOctokitClient(accessToken);

    const [{ data: pr }, { data: files }] = await Promise.all([
      octokit.pulls.get({ owner, repo, pull_number: pullNumber }),
      octokit.pulls.listFiles({
        owner,
        repo,
        pull_number: pullNumber,
        per_page: MAX_FILES_PER_PR,
      }),
    ]);

    const limitations = [];
    const skippedFiles = [];

    if (pr.changed_files > files.length) {
      limitations.push(
        `Pull request touches ${pr.changed_files} files; only the first ${files.length} files were fetched.`
      );
    }

    const normalizedFiles = files.map((file) => {
      const hasPatch = typeof file.patch === 'string' && file.patch.length > 0;
      let patch = file.patch || '';
      let truncated = false;

      if (!hasPatch) {
        skippedFiles.push({
          filePath: file.filename,
          reason: 'No text diff provided by GitHub (binary file or diff too large).',
        });
      } else if (patch.length > MAX_PATCH_CHARS_PER_FILE) {
        patch = `${patch.slice(0, MAX_PATCH_CHARS_PER_FILE)}\n... [truncated]`;
        truncated = true;
        limitations.push(
          `Diff for ${file.filename} exceeded ${MAX_PATCH_CHARS_PER_FILE} characters and was truncated.`
        );
      }

      return {
        filename: file.filename,
        status: file.status,
        additions: file.additions,
        deletions: file.deletions,
        changes: file.changes,
        hasPatch,
        truncated,
        patch,
      };
    });

    return {
      metadata: {
        githubPullRequestId: String(pr.id),
        number: pr.number,
        title: pr.title,
        description: pr.body || '',
        author: pr.user?.login || 'unknown',
        state: pr.merged_at ? 'merged' : pr.state,
        sourceBranch: pr.head?.ref || 'unknown',
        targetBranch: pr.base?.ref || 'unknown',
        changedFilesCount: pr.changed_files,
        additions: pr.additions,
        deletions: pr.deletions,
        htmlUrl: pr.html_url,
      },
      files: normalizedFiles,
      skippedFiles,
      limitations,
    };
  } catch (error) {
    throw mapGitHubError(error, 'Failed to fetch pull request details and diffs.');
  }
};
