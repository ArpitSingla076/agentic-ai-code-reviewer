import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, FileCode2, RefreshCw } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { Card, CardBody, CardHeader } from '../components/common/Card.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { StatCard } from '../components/common/StatCard.jsx';
import { Button } from '../components/common/Button.jsx';
import { StatCardSkeleton } from '../components/common/Skeleton.jsx';
import { SeverityBarChart } from '../components/charts/SeverityBarChart.jsx';
import { CategoryBarChart } from '../components/charts/CategoryBarChart.jsx';
import { ActivityAreaChart } from '../components/charts/ActivityAreaChart.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  fetchActivityAnalytics,
  fetchAnalyticsOverview,
  fetchSeverityAnalytics,
} from '../services/analyticsService.js';

const formatDuration = (ms) => {
  if (ms === null || ms === undefined) return '—';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
};

export function AnalyticsPage() {
  const { isAuthenticated } = useAuth();
  const [overview, setOverview] = useState(null);
  const [severity, setSeverity] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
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
    loadAnalytics();
  }, [loadAnalytics]);

  const topFile = overview?.mostAffectedFiles?.[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Measured metrics calculated strictly from your completed reviews in MongoDB."
        action={
          isAuthenticated ? (
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              onClick={loadAnalytics}
            >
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
              icon={BarChart3}
              title="Sign in to view analytics"
              description="Metrics are aggregated per user account from real review records."
              action={
                <Link to="/login">
                  <Button size="sm">Sign in</Button>
                </Link>
              }
            />
          </CardBody>
        </Card>
      ) : (
        <>
          {error && (
            <ErrorState
              title="Could not load analytics"
              message={error}
              onRetry={loadAnalytics}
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
                label="Avg Review Duration"
                value={formatDuration(overview?.avgDurationMs)}
                hint="Completed reviews only"
              />
              <StatCard
                label="Success Rate"
                value={
                  overview?.successRate !== null && overview?.successRate !== undefined
                    ? `${overview.successRate}%`
                    : '—'
                }
                hint={
                  overview
                    ? `${overview.completedReviews} completed / ${overview.failedReviews} failed`
                    : 'Requires finished runs'
                }
              />
              <StatCard
                label="Total AI Requests"
                value={overview?.totalAiRequests ?? 0}
                hint={
                  overview?.totalTokens > 0
                    ? `${overview.totalTokens.toLocaleString()} total tokens`
                    : 'No tokens consumed yet'
                }
              />
              <StatCard
                label="Top Affected File"
                value={topFile ? topFile.count : '—'}
                hint={topFile ? topFile.filePath : 'No findings recorded yet'}
              />
            </section>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Reviews Over Time" />
              <CardBody>
                {activity.length > 0 ? (
                  <ActivityAreaChart data={activity} />
                ) : (
                  <EmptyState
                    icon={BarChart3}
                    title="No activity data yet"
                    description="Run pull request reviews to populate daily trends."
                  />
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Findings by Severity" />
              <CardBody>
                {severity?.totalFindings > 0 ? (
                  <SeverityBarChart data={severity.bySeverity} />
                ) : (
                  <EmptyState
                    icon={BarChart3}
                    title="No severity data yet"
                    description="Severity distribution renders from completed review findings."
                  />
                )}
              </CardBody>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Findings by Category" />
              <CardBody>
                {severity?.byCategory?.length > 0 ? (
                  <CategoryBarChart data={severity.byCategory} />
                ) : (
                  <EmptyState
                    icon={BarChart3}
                    title="No category data yet"
                    description="Category totals are computed strictly from real validated outputs."
                  />
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Most Frequently Affected Files"
                description="Top files ranked by total finding count across completed reviews."
              />
              <CardBody>
                {overview?.mostAffectedFiles?.length > 0 ? (
                  <ul className="divide-y divide-zinc-800/80">
                    {overview.mostAffectedFiles.map((item) => (
                      <li
                        key={item.filePath}
                        className="flex items-center justify-between gap-3 py-2.5 text-xs"
                      >
                        <span className="inline-flex min-w-0 items-center gap-2 font-mono text-zinc-300">
                          <FileCode2
                            className="h-3.5 w-3.5 shrink-0 text-zinc-500"
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.filePath}</span>
                        </span>
                        <span className="shrink-0 rounded-full border border-zinc-700 bg-zinc-800/80 px-2.5 py-0.5 font-mono text-zinc-200">
                          {item.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    icon={FileCode2}
                    title="No affected files yet"
                    description="Once findings are recorded, the most frequently flagged files will appear here."
                  />
                )}
              </CardBody>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
