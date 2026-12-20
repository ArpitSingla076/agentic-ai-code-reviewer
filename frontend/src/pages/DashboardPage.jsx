import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  FolderGit2,
  GitPullRequest,
  ShieldAlert,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { StatCard } from '../components/common/StatCard.jsx';
import { Card, CardBody, CardHeader } from '../components/common/Card.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { StatusBadge } from '../components/common/Badge.jsx';
import { StatCardSkeleton } from '../components/common/Skeleton.jsx';
import { SeverityBarChart } from '../components/charts/SeverityBarChart.jsx';
import { ActivityAreaChart } from '../components/charts/ActivityAreaChart.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  fetchActivityAnalytics,
  fetchAnalyticsOverview,
  fetchSeverityAnalytics,
} from '../services/analyticsService.js';

export function DashboardPage() {
  const { isAuthenticated } = useAuth();
  const [overview, setOverview] = useState(null);
  const [severity, setSeverity] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError('');
    try {
      const [ov, sev, act] = await Promise.all([
        fetchAnalyticsOverview(),
        fetchSeverityAnalytics(),
        fetchActivityAnalytics(),
      ]);
      setOverview(ov);
      setSeverity(sev);
      setActivity(act);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Real-time summary of your connected repositories, pull request reviews, and validated findings."
        action={
          <Link
            to="/repositories"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-emerald-500 px-4 text-sm font-medium text-zinc-950 transition-colors hover:bg-emerald-400"
          >
            Start Review
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        }
      />

      {error && (
        <ErrorState
          title="Could not load dashboard metrics"
          message={error}
          onRetry={loadDashboard}
        />
      )}

      {loading ? (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatCardSkeleton key={i} />
          ))}
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Reviews"
            value={isAuthenticated && overview ? overview.totalReviews : 0}
            hint={
              isAuthenticated && overview
                ? `${overview.completedReviews} completed · ${overview.failedReviews} failed`
                : 'Sign in to view your metrics'
            }
            icon={GitPullRequest}
            accent="emerald"
          />
          <StatCard
            label="Repositories Connected"
            value={isAuthenticated && overview ? overview.repositoriesConnected : 0}
            hint={
              isAuthenticated ? 'Synced from GitHub' : 'Connect GitHub in Settings'
            }
            icon={FolderGit2}
            accent="zinc"
          />
          <StatCard
            label="Total Findings"
            value={isAuthenticated && overview ? overview.totalFindings : 0}
            hint="Across completed reviews"
            icon={AlertTriangle}
            accent="amber"
          />
          <StatCard
            label="Critical / High"
            value={isAuthenticated && overview ? overview.criticalHighFindings : 0}
            hint="Potential severe issues"
            icon={ShieldAlert}
            accent="red"
          />
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Recent Reviews"
            description="Latest pull request analyses saved in MongoDB."
            action={
              isAuthenticated && overview?.recentReviews?.length > 0 ? (
                <Link
                  to="/reviews"
                  className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
                >
                  View all
                </Link>
              ) : null
            }
          />
          <CardBody>
            {!isAuthenticated ? (
              <EmptyState
                icon={GitPullRequest}
                title="Sign in to view your reviews"
                description="Review reports and metrics are scoped to your developer account."
                action={
                  <Link
                    to="/login"
                    className="inline-flex h-8 items-center rounded-md border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                  >
                    Sign in
                  </Link>
                }
              />
            ) : !overview?.recentReviews?.length ? (
              <EmptyState
                icon={GitPullRequest}
                title="No pull request reviews yet"
                description="Open a repository and analyze a pull request to generate your first structured review report."
              />
            ) : (
              <div className="divide-y divide-zinc-800/80">
                {overview.recentReviews.map((review) => {
                  const statusLabel =
                    review.status === 'failed'
                      ? 'Failed'
                      : review.status === 'running'
                        ? 'Running'
                        : review.overallStatus || 'Pending';
                  return (
                    <Link
                      key={review.id}
                      to={`/reviews/${review.id}`}
                      className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-zinc-900/40 px-2 -mx-2 rounded-lg"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-zinc-100">
                          {review.pullRequestNumber !== null
                            ? `#${review.pullRequestNumber} ${review.pullRequestTitle}`
                            : 'Pull Request Review'}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          <span className="font-mono">{review.repositoryName || '—'}</span>
                          {' · '}
                          {review.findingsCount} finding(s)
                        </p>
                      </div>
                      <StatusBadge status={statusLabel} />
                    </Link>
                  );
                })}
              </div>
            )}
          </CardBody>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Severity Distribution"
            description="Breakdown from completed reviews."
          />
          <CardBody>
            {isAuthenticated && severity?.totalFindings > 0 ? (
              <SeverityBarChart data={severity.bySeverity} />
            ) : (
              <EmptyState
                icon={ShieldAlert}
                title="No findings data yet"
                description="Charts render strictly from real MongoDB review data."
              />
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Review Activity"
          description="Daily review runs and findings volume calculated from saved records."
        />
        <CardBody>
          {isAuthenticated && activity.length > 0 ? (
            <ActivityAreaChart data={activity} />
          ) : (
            <EmptyState
              icon={GitPullRequest}
              title="No activity recorded yet"
              description="Once reviews are executed, daily activity trends will appear here."
            />
          )}
        </CardBody>
      </Card>
    </div>
  );
}
