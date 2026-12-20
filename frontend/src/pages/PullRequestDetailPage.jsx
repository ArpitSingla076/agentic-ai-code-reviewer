import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileCode2,
  GitBranch,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { Card, CardBody, CardHeader } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { Badge } from '../components/common/Badge.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { Skeleton } from '../components/common/Skeleton.jsx';
import { fetchPullRequestDetails } from '../services/githubService.js';
import { startReview } from '../services/reviewService.js';

function DiffViewer({ patch }) {
  const lines = String(patch || '').split('\n');
  return (
    <pre className="overflow-x-auto bg-zinc-950 p-3 font-mono text-xs leading-5">
      {lines.map((line, idx) => {
        let colorClass = 'text-zinc-300';
        if (line.startsWith('+') && !line.startsWith('+++')) {
          colorClass = 'bg-emerald-500/10 text-emerald-300';
        } else if (line.startsWith('-') && !line.startsWith('---')) {
          colorClass = 'bg-red-500/10 text-red-300';
        } else if (line.startsWith('@@')) {
          colorClass = 'bg-sky-500/10 text-sky-300';
        }
        return (
          <div key={idx} className={`px-2 whitespace-pre ${colorClass}`}>
            {line || ' '}
          </div>
        );
      })}
    </pre>
  );
}

export function PullRequestDetailPage() {
  const { pullRequestId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedFiles, setExpandedFiles] = useState({});
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchPullRequestDetails(pullRequestId);
      setData(result);
      const initialExpanded = {};
      (result.files || []).slice(0, 3).forEach((file) => {
        initialExpanded[file.filename] = true;
      });
      setExpandedFiles(initialExpanded);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [pullRequestId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const toggleFile = (filename) => {
    setExpandedFiles((prev) => ({ ...prev, [filename]: !prev[filename] }));
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setAnalyzeError('');
    try {
      const result = await startReview(pullRequestId);
      if (result.review?.id) {
        navigate(`/reviews/${result.review.id}`);
      }
    } catch (err) {
      setAnalyzeError(err.message || 'Failed to analyze pull request.');
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-8 w-96" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link
          to="/repositories"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Repositories
        </Link>
        <ErrorState
          title="Could not load pull request details"
          message={error}
          onRetry={loadDetails}
        />
      </div>
    );
  }

  const { repository, pullRequest, files = [], skippedFiles = [], limitations = [] } =
    data || {};

  return (
    <div className="space-y-6">
      <Link
        to={repository ? `/repositories/${repository.id}` : '/repositories'}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to {repository?.name || 'Repositories'}
      </Link>

      <PageHeader
        title={`#${pullRequest.number} ${pullRequest.title}`}
        description={`Opened by ${pullRequest.author} in ${repository.fullName}`}
        badge={
          <Badge className="border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
            {pullRequest.state}
          </Badge>
        }
        action={
          <div className="flex items-center gap-2">
            <a
              href={pullRequest.htmlUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
            >
              View on GitHub
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <Button size="md" loading={analyzing} onClick={handleAnalyze}>
              {!analyzing && <Sparkles className="h-4 w-4" aria-hidden="true" />}
              {analyzing ? 'Analyzing with Gemini...' : 'Analyze Pull Request'}
            </Button>
          </div>
        }
      />

      {analyzing && (
        <div
          role="status"
          className="rounded-xl border border-sky-500/25 bg-sky-500/10 px-4 py-3 text-xs text-sky-200"
        >
          Launching the multi-stage review pipeline and redirecting to live progress tracking...
        </div>
      )}

      {analyzeError && (
        <ErrorState
          title="Pull request analysis failed"
          message={analyzeError}
          onRetry={handleAnalyze}
        />
      )}

      <Card>
        <CardHeader title="Pull Request Details" />
        <CardBody className="space-y-4">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-mono text-zinc-300">
              <GitBranch className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
              {pullRequest.sourceBranch} → {pullRequest.targetBranch}
            </span>
            <span>{pullRequest.changedFilesCount} changed file(s)</span>
          </div>

          <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">
            {pullRequest.description || 'No description provided for this pull request.'}
          </p>
        </CardBody>
      </Card>

      {(limitations.length > 0 || skippedFiles.length > 0) && (
        <Card className="border-amber-500/25 bg-amber-500/5">
          <CardBody className="space-y-2 text-xs text-amber-200">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 text-amber-400" aria-hidden="true" />
              Fetch Limitations &amp; Skipped Files
            </div>
            <ul className="list-disc space-y-1 pl-5 text-amber-200/90">
              {limitations.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
              {skippedFiles.map((file, idx) => (
                <li key={`skip-${idx}`}>
                  <span className="font-mono">{file.filePath}</span>: {file.reason}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader
          title={`Changed Files (${files.length})`}
          description="Diffs fetched read-only from GitHub via Octokit."
        />
        <CardBody className="space-y-3">
          {files.map((file) => {
            const isOpen = Boolean(expandedFiles[file.filename]);
            return (
              <div
                key={file.filename}
                className="overflow-hidden rounded-lg border border-zinc-800/90"
              >
                <button
                  type="button"
                  onClick={() => toggleFile(file.filename)}
                  className="flex w-full items-center justify-between gap-3 bg-zinc-900/70 px-4 py-2.5 text-left text-xs hover:bg-zinc-900 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    )}
                    <FileCode2 className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                    <span className="truncate font-mono text-zinc-200">
                      {file.filename}
                    </span>
                    <Badge className="text-[10px]">{file.status}</Badge>
                  </div>
                  <div className="shrink-0 font-mono space-x-2">
                    <span className="text-emerald-400">+{file.additions}</span>
                    <span className="text-red-400">-{file.deletions}</span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-zinc-800/80">
                    {file.hasPatch ? (
                      <DiffViewer patch={file.patch} />
                    ) : (
                      <p className="bg-zinc-950 p-4 text-xs text-zinc-500">
                        No text diff available for this file.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </CardBody>
      </Card>
    </div>
  );
}
