import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  Cpu,
  ExternalLink,
  FileCode2,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { Card, CardBody, CardHeader } from '../components/common/Card.jsx';
import { Badge, SeverityBadge, StatusBadge } from '../components/common/Badge.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { Skeleton } from '../components/common/Skeleton.jsx';
import { ReviewProgressTracker } from '../components/reviews/ReviewProgressTracker.jsx';
import { fetchReviewById, fetchReviewStatus } from '../services/reviewService.js';

const formatDuration = (ms) => {
  if (!ms || ms < 1000) return `${ms || 0}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
};

const formatCategory = (value) =>
  String(value || 'quality')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

const VALIDATION_META = {
  verified_in_diff: {
    label: 'Verified in diff',
    className: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
  },
  uncertain: {
    label: 'Uncertain line/file',
    className: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
  },
  needs_manual_check: {
    label: 'Manual check',
    className: 'border-zinc-700 bg-zinc-800/80 text-zinc-400',
  },
};

function FindingCard({ finding }) {
  const [expanded, setExpanded] = useState(
    finding.severity === 'critical' || finding.severity === 'high'
  );

  const lineLabel = finding.lineNumber
    ? finding.endLineNumber && finding.endLineNumber > finding.lineNumber
      ? `L${finding.lineNumber}-${finding.endLineNumber}`
      : `L${finding.lineNumber}`
    : null;

  const valMeta =
    VALIDATION_META[finding.validationStatus] || VALIDATION_META.needs_manual_check;

  return (
    <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-start justify-between gap-4 p-4 text-left hover:bg-zinc-900/60 transition-colors cursor-pointer"
      >
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={finding.severity} />
            <Badge className="text-[11px]">{formatCategory(finding.category)}</Badge>
            <Badge className="text-[11px] font-mono text-zinc-300">
              {finding.source || 'ai'}
            </Badge>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${valMeta.className}`}
            >
              {valMeta.label}
            </span>
            {typeof finding.confidence === 'number' && (
              <span className="text-[11px] font-mono text-zinc-500">
                {Math.round(finding.confidence * 100)}% conf.
              </span>
            )}
          </div>
          <h3 className="text-sm font-semibold text-zinc-100">{finding.title}</h3>
          <p className="inline-flex items-center gap-1.5 font-mono text-xs text-zinc-400">
            <FileCode2 className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
            <span>{finding.filePath}</span>
            {lineLabel && <span className="text-zinc-500">:{lineLabel}</span>}
          </p>
        </div>

        <span className="mt-1 shrink-0 text-zinc-500">
          {expanded ? (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-zinc-800/80 p-4 space-y-4 text-xs leading-relaxed">
          <div>
            <h4 className="font-semibold text-zinc-300">Explanation</h4>
            <p className="mt-1 text-zinc-400">{finding.description}</p>
          </div>

          {finding.evidence && (
            <div>
              <h4 className="font-semibold text-zinc-300">Evidence</h4>
              <pre className="mt-1 overflow-x-auto rounded-lg border border-zinc-800 bg-[#0a0a0c] p-3 font-mono text-[11px] text-zinc-300">
                {finding.evidence}
              </pre>
            </div>
          )}

          {finding.impact && (
            <div>
              <h4 className="font-semibold text-zinc-300">Why It Matters</h4>
              <p className="mt-1 text-zinc-400">{finding.impact}</p>
            </div>
          )}

          {finding.suggestedFix && (
            <div>
              <h4 className="font-semibold text-zinc-300">Suggested Fix</h4>
              <p className="mt-1 text-zinc-400">{finding.suggestedFix}</p>
            </div>
          )}

          {finding.exampleCode && (
            <div>
              <h4 className="font-semibold text-zinc-300">Example Corrected Code</h4>
              <pre className="mt-1 overflow-x-auto rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 font-mono text-[11px] text-emerald-200">
                {finding.exampleCode}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ReviewDetailPage() {
  const { reviewId } = useParams();
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [fileFilter, setFileFilter] = useState('all');
  const [sortBy, setSortBy] = useState('severity');

  const loadReview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchReviewById(reviewId);
      setReview(data.review);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [reviewId]);

  useEffect(() => {
    loadReview();
  }, [loadReview]);

  // Real progress polling while the backend multi-stage pipeline is executing.
  useEffect(() => {
    if (!review || !['pending', 'running'].includes(review.status)) return undefined;

    const timer = setInterval(async () => {
      try {
        const { review: statusSnapshot } = await fetchReviewStatus(reviewId);
        if (!statusSnapshot) return;

        if (statusSnapshot.status === 'completed' || statusSnapshot.status === 'failed') {
          clearInterval(timer);
          await loadReview();
        } else {
          setReview((prev) =>
            prev
              ? {
                  ...prev,
                  status: statusSnapshot.status,
                  pipelineProgress: statusSnapshot.pipelineProgress,
                }
              : prev
          );
        }
      } catch {
        // Keep polling gracefully on transient hiccups
      }
    }, 2000);

    return () => clearInterval(timer);
  }, [review?.status, reviewId, loadReview]);

  const severityCounts = useMemo(() => {
    const counts = { critical: 0, high: 0, medium: 0, low: 0 };
    (review?.findings || []).forEach((item) => {
      const key = String(item.severity || '').toLowerCase();
      if (key in counts) counts[key] += 1;
    });
    return counts;
  }, [review]);

  const uniqueFiles = useMemo(
    () => Array.from(new Set((review?.findings || []).map((f) => f.filePath))).sort(),
    [review]
  );

  const uniqueCategories = useMemo(
    () => Array.from(new Set((review?.findings || []).map((f) => f.category))).sort(),
    [review]
  );

  const filteredFindings = useMemo(() => {
    const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
    const list = (review?.findings || []).filter((item) => {
      if (severityFilter !== 'all' && item.severity !== severityFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (fileFilter !== 'all' && item.filePath !== fileFilter) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'confidence') return (b.confidence || 0) - (a.confidence || 0);
      if (sortBy === 'file') return a.filePath.localeCompare(b.filePath);
      if (sortBy === 'line') return (a.lineNumber || 0) - (b.lineNumber || 0);
      const sevDiff =
        (severityOrder[b.severity] || 0) - (severityOrder[a.severity] || 0);
      if (sevDiff !== 0) return sevDiff;
      return (b.confidence || 0) - (a.confidence || 0);
    });
  }, [review, severityFilter, categoryFilter, fileFilter, sortBy]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !review) {
    return (
      <div className="space-y-4">
        <Link
          to="/reviews"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Review History
        </Link>
        <ErrorState
          title="Could not load review report"
          message={error || 'Review not found.'}
          onRetry={loadReview}
        />
      </div>
    );
  }

  const repo = review.repositoryId;
  const pr = review.pullRequestId;
  const isActive = review.status === 'pending' || review.status === 'running';
  const statusLabel =
    review.status === 'failed'
      ? 'Failed'
      : isActive
        ? 'Running'
        : review.overallStatus || 'Pending';

  const stats = review.validationStats;
  const hasUnderstanding = Boolean(
    review.prUnderstanding?.purpose || review.prUnderstanding?.summary
  );

  return (
    <div className="space-y-6">
      <Link
        to="/reviews"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Review History
      </Link>

      <PageHeader
        title={pr ? `PR #${pr.number}: ${pr.title}` : 'Review Report'}
        description={repo ? repo.fullName : ''}
        badge={
          <div className="flex items-center gap-2">
            <StatusBadge status={statusLabel} />
            <Badge className="font-mono text-[10px]">
              {review.reviewMode === 'baseline' ? 'baseline' : 'multi-stage'}
            </Badge>
          </div>
        }
        action={
          pr?.htmlUrl ? (
            <a
              href={pr.htmlUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
            >
              View PR on GitHub
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : null
        }
      />

      {review.status === 'failed' && (
        <ErrorState
          title="Review execution failed"
          message={review.errorMessage || 'An unexpected error occurred during analysis.'}
        />
      )}

      {review.pipelineProgress?.length > 0 && isActive && (
        <ReviewProgressTracker
          steps={review.pipelineProgress}
          reviewMode={review.reviewMode}
        />
      )}

      {!isActive && (
        <>
          <div className="flex items-start gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 text-xs text-zinc-400">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
            <span>
              AI findings represent <strong className="text-zinc-200">potential issues</strong>{' '}
              based on diff context—not confirmed vulnerabilities. Always verify findings
              against your full codebase and test suite.
            </span>
          </div>

          <Card>
            <CardHeader title="Review Summary" />
            <CardBody className="space-y-5">
              <p className="text-sm leading-relaxed text-zinc-300">
                {review.reviewSummary || 'No summary generated.'}
              </p>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-3">
                  <span className="text-red-300/80 block">Critical</span>
                  <span className="mt-1 block text-xl font-semibold text-red-200 tabular-nums">
                    {severityCounts.critical}
                  </span>
                </div>
                <div className="rounded-lg border border-orange-500/20 bg-orange-500/5 p-3">
                  <span className="text-orange-300/80 block">High</span>
                  <span className="mt-1 block text-xl font-semibold text-orange-200 tabular-nums">
                    {severityCounts.high}
                  </span>
                </div>
                <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                  <span className="text-amber-300/80 block">Medium</span>
                  <span className="mt-1 block text-xl font-semibold text-amber-200 tabular-nums">
                    {severityCounts.medium}
                  </span>
                </div>
                <div className="rounded-lg border border-sky-500/20 bg-sky-500/5 p-3">
                  <span className="text-sky-300/80 block">Low</span>
                  <span className="mt-1 block text-xl font-semibold text-sky-200 tabular-nums">
                    {severityCounts.low}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-zinc-800/80 pt-4 text-xs text-zinc-400">
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <Cpu className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                  {review.aiModel || '—'}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <Clock className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                  {formatDuration(review.duration)}
                </span>
                <span>{review.filesAnalyzed} file(s) analyzed</span>
                <span>{review.totalAiRequests} AI request(s)</span>
                {review.tokenUsage?.totalTokens > 0 && (
                  <span className="font-mono">
                    {review.tokenUsage.totalTokens.toLocaleString()} tokens
                  </span>
                )}
              </div>
            </CardBody>
          </Card>

          {hasUnderstanding && (
            <Card>
              <CardHeader
                title="Stage 1: Pull Request Understanding"
                description="Structured intent extracted before running specialized review stages."
              />
              <CardBody className="space-y-3 text-xs">
                <p className="text-zinc-200">{review.prUnderstanding.purpose}</p>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-zinc-400">
                  <span>
                    Scope:{' '}
                    <strong className="font-mono text-zinc-200">
                      {review.prUnderstanding.changeScope || 'unknown'}
                    </strong>
                  </span>
                  {review.prUnderstanding.affectedModules?.length > 0 && (
                    <span>
                      Modules:{' '}
                      <span className="font-mono text-zinc-300">
                        {review.prUnderstanding.affectedModules.join(', ')}
                      </span>
                    </span>
                  )}
                </div>
              </CardBody>
            </Card>
          )}

          {stats && stats.rawFindingsCount > 0 && (
            <Card>
              <CardHeader
                title="Stage 6: Validation & Deduplication Telemetry"
                description="Deterministic verification performed after all analysis stages."
              />
              <CardBody className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs">
                <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                  <span className="text-zinc-500 block">Raw Candidates</span>
                  <span className="mt-1 block font-mono text-base text-zinc-200">
                    {stats.rawFindingsCount}
                  </span>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                  <span className="text-zinc-500 block">Static Rules</span>
                  <span className="mt-1 block font-mono text-base text-zinc-200">
                    {stats.staticFindingsCount}
                  </span>
                </div>
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
                  <span className="text-emerald-300/80 block">Verified in Diff</span>
                  <span className="mt-1 inline-flex items-center gap-1 font-mono text-base text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {stats.verifiedInDiff}
                  </span>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                  <span className="text-zinc-500 block">Duplicates Merged</span>
                  <span className="mt-1 block font-mono text-base text-zinc-200">
                    {stats.duplicatesRemoved}
                  </span>
                </div>
                <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                  <span className="text-amber-300/80 block">Malformed Dropped</span>
                  <span className="mt-1 block font-mono text-base text-amber-300">
                    {stats.rejectedMalformed}
                  </span>
                </div>
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader
              title={`Findings (${filteredFindings.length} of ${review.findings?.length || 0})`}
              description="Filter, sort, and expand findings to inspect evidence and suggested remediation."
              action={
                (severityFilter !== 'all' ||
                  categoryFilter !== 'all' ||
                  fileFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSeverityFilter('all');
                      setCategoryFilter('all');
                      setFileFilter('all');
                    }}
                    className="text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    Reset filters
                  </button>
                )
              }
            />
            <CardBody className="space-y-4">
              {review.findings?.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  <select
                    aria-label="Filter by severity"
                    value={severityFilter}
                    onChange={(e) => setSeverityFilter(e.target.value)}
                    className="h-9 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
                  >
                    <option value="all">All severities</option>
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>

                  <select
                    aria-label="Filter by category"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="h-9 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
                  >
                    <option value="all">All categories</option>
                    {uniqueCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {formatCategory(cat)}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by file"
                    value={fileFilter}
                    onChange={(e) => setFileFilter(e.target.value)}
                    className="h-9 rounded-lg border border-zinc-800 bg-zinc-950 px-3 font-mono text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
                  >
                    <option value="all">All files</option>
                    {uniqueFiles.map((file) => (
                      <option key={file} value={file}>
                        {file}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Sort findings"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="h-9 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
                  >
                    <option value="severity">Sort: Severity</option>
                    <option value="confidence">Sort: Confidence</option>
                    <option value="file">Sort: File path</option>
                    <option value="line">Sort: Line number</option>
                  </select>
                </div>
              )}

              {!review.findings || review.findings.length === 0 ? (
                <EmptyState
                  icon={CheckSquare}
                  title="No potential issues identified"
                  description="No significant potential issues were flagged in the analyzed diff. Review the limitations section below—this does not guarantee the PR is completely safe."
                />
              ) : filteredFindings.length === 0 ? (
                <EmptyState
                  icon={CheckSquare}
                  title="No findings match your filters"
                  description="Try clearing or adjusting the severity, category, or file filters."
                />
              ) : (
                <div className="space-y-3">
                  {filteredFindings.map((finding, idx) => (
                    <FindingCard key={finding._id || idx} finding={finding} />
                  ))}
                </div>
              )}
            </CardBody>
          </Card>

          {review.recommendedTests?.length > 0 && (
            <Card>
              <CardHeader title="Recommended Tests" />
              <CardBody>
                <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-zinc-300">
                  {review.recommendedTests.map((test, idx) => (
                    <li key={idx}>{test}</li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          )}

          {(review.limitations?.length > 0 || review.skippedFiles?.length > 0) && (
            <Card className="border-amber-500/25 bg-amber-500/5">
              <CardHeader title="Analysis Limitations & Skipped Files" />
              <CardBody className="space-y-2 text-xs text-amber-200">
                <div className="flex items-center gap-2 font-medium">
                  <AlertTriangle className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  What could not be verified
                </div>
                <ul className="list-disc space-y-1 pl-5 text-amber-200/90">
                  {(review.limitations || []).map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                  {(review.skippedFiles || []).map((file, idx) => (
                    <li key={`skip-${idx}`}>
                      <span className="font-mono">{file.filePath}</span>: {file.reason}
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          )}

          {review.pipelineProgress?.length > 0 && (
            <ReviewProgressTracker
              steps={review.pipelineProgress}
              reviewMode={review.reviewMode}
            />
          )}
        </>
      )}
    </div>
  );
}
