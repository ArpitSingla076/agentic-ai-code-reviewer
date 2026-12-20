import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, History, RefreshCw, Search } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { Card, CardBody } from '../components/common/Card.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { Badge, StatusBadge } from '../components/common/Badge.jsx';
import { Button } from '../components/common/Button.jsx';
import { Skeleton } from '../components/common/Skeleton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { fetchReviews } from '../services/reviewService.js';

const getStatusLabel = (review) =>
  review.status === 'failed'
    ? 'Failed'
    : review.status === 'running' || review.status === 'pending'
      ? 'Running'
      : review.overallStatus || 'Pending';

export function ReviewsHistoryPage() {
  const { isAuthenticated } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const loadReviews = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchReviews();
      setReviews(data.reviews || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const filteredReviews = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reviews.filter((review) => {
      const label = getStatusLabel(review);
      if (statusFilter !== 'all' && label !== statusFilter) return false;
      if (!q) return true;
      const repoName = (review.repositoryId?.fullName || '').toLowerCase();
      const prTitle = (review.pullRequestId?.title || '').toLowerCase();
      const prNumber = String(review.pullRequestId?.number || '');
      return repoName.includes(q) || prTitle.includes(q) || prNumber.includes(q);
    });
  }, [reviews, query, statusFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Review History"
        description="Browse completed, running, and failed pull request analyses saved in MongoDB."
        action={
          isAuthenticated ? (
            <Button variant="secondary" size="sm" loading={loading} onClick={loadReviews}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
          ) : null
        }
      />

      {!isAuthenticated ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={History}
              title="Sign in to view review history"
              description="Your analyzed pull request reports are stored per account in MongoDB."
              action={
                <Link to="/login">
                  <Button size="sm">Sign in</Button>
                </Link>
              }
            />
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardBody className="space-y-4">
            {reviews.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter by repo, PR title, or #..."
                    aria-label="Filter reviews"
                    className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 pl-9 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
                  />
                </div>
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
                >
                  <option value="all">All statuses</option>
                  <option value="Issues Found">Issues Found</option>
                  <option value="Needs Attention">Needs Attention</option>
                  <option value="Looks Good">Looks Good</option>
                  <option value="Running">Running</option>
                  <option value="Failed">Failed</option>
                </select>
              </div>
            )}

            {error && (
              <ErrorState
                title="Could not load review history"
                message={error}
                onRetry={loadReviews}
              />
            )}

            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-2"
                  >
                    <Skeleton className="h-4 w-72" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                ))}
              </div>
            ) : reviews.length === 0 ? (
              <EmptyState
                icon={History}
                title="No review history found"
                description="Select a pull request inside Repositories and click Analyze Pull Request to generate your first review report."
                action={
                  <Link
                    to="/repositories"
                    className="inline-flex h-8 items-center rounded-md border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800"
                  >
                    Go to Repositories
                  </Link>
                }
              />
            ) : filteredReviews.length === 0 ? (
              <EmptyState
                icon={History}
                title="No reviews match your filter"
                description="Clear the search text or choose a different status."
              />
            ) : (
              <div className="divide-y divide-zinc-800/80 rounded-xl border border-zinc-800/90 bg-zinc-950/50">
                {filteredReviews.map((review) => {
                  const statusLabel = getStatusLabel(review);
                  return (
                    <Link
                      key={review.id}
                      to={`/reviews/${review.id}`}
                      className="group flex flex-col gap-3 p-4 transition-colors hover:bg-zinc-900/70 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-zinc-100 group-hover:text-white">
                            {review.pullRequestId
                              ? `#${review.pullRequestId.number} ${review.pullRequestId.title}`
                              : 'Pull Request Review'}
                          </span>
                          <StatusBadge status={statusLabel} />
                          <Badge className="font-mono text-[10px]">
                            {review.reviewMode === 'baseline' ? 'baseline' : 'multi-stage'}
                          </Badge>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
                          <span className="font-mono">
                            {review.repositoryId?.fullName || '—'}
                          </span>
                          <span>{review.findings?.length || 0} finding(s)</span>
                          <span>{new Date(review.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-400">
                        View Report
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
