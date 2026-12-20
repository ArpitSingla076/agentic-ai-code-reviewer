import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  GitBranch,
  GitPullRequest,
  RefreshCw,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { Card, CardBody } from '../components/common/Card.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { Button } from '../components/common/Button.jsx';
import { Badge } from '../components/common/Badge.jsx';
import { Skeleton } from '../components/common/Skeleton.jsx';
import { fetchRepositoryPulls } from '../services/githubService.js';

export function PullRequestsPage() {
  const { repositoryId } = useParams();
  const [repository, setRepository] = useState(null);
  const [pullRequests, setPullRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPulls = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchRepositoryPulls(repositoryId);
      setRepository(data.repository);
      setPullRequests(data.pullRequests || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [repositoryId]);

  useEffect(() => {
    loadPulls();
  }, [loadPulls]);

  return (
    <div className="space-y-6">
      <Link
        to="/repositories"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Repositories
      </Link>

      <PageHeader
        title={repository ? repository.fullName : 'Open Pull Requests'}
        description={
          repository?.description || 'Select an open pull request to inspect changed files and diffs.'
        }
        action={
          <div className="flex items-center gap-2">
            {repository?.htmlUrl && (
              <a
                href={repository.htmlUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
              >
                GitHub
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            <Button variant="secondary" size="sm" loading={loading} onClick={loadPulls}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      />

      {error && (
        <ErrorState
          title="Could not load pull requests"
          message={error}
          onRetry={loadPulls}
        />
      )}

      <Card>
        <CardBody className="space-y-3">
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-2"
                >
                  <Skeleton className="h-4 w-64" />
                  <Skeleton className="h-3 w-48" />
                </div>
              ))}
            </div>
          ) : pullRequests.length === 0 ? (
            <EmptyState
              icon={GitPullRequest}
              title="No open pull requests"
              description="This repository currently has no open pull requests to analyze."
            />
          ) : (
            <div className="divide-y divide-zinc-800/80 rounded-xl border border-zinc-800/90 bg-zinc-950/50">
              {pullRequests.map((pr) => (
                <Link
                  key={pr.id}
                  to={`/pulls/${pr.id}`}
                  className="group flex flex-col gap-3 p-4 transition-colors hover:bg-zinc-900/70 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-zinc-500">
                        #{pr.number}
                      </span>
                      <span className="font-semibold text-sm text-zinc-100 group-hover:text-white">
                        {pr.title}
                      </span>
                      <Badge className="border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
                        {pr.state}
                      </Badge>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
                      <span>by {pr.author}</span>
                      <span className="inline-flex items-center gap-1 font-mono text-zinc-500">
                        <GitBranch className="h-3 w-3" aria-hidden="true" />
                        {pr.sourceBranch} → {pr.targetBranch}
                      </span>
                    </div>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-400">
                    Inspect PR
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
