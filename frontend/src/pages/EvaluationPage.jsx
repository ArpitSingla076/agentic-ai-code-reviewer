import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FlaskConical, Play, RefreshCw } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { Card, CardBody, CardHeader } from '../components/common/Card.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { StatCard } from '../components/common/StatCard.jsx';
import { Button } from '../components/common/Button.jsx';
import { Badge } from '../components/common/Badge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  fetchEvaluationDataset,
  fetchEvaluationResults,
  runEvaluationBenchmark,
} from '../services/evaluationService.js';

const formatPct = (val) => {
  if (val === null || val === undefined) return '—';
  return `${Math.round(val * 1000) / 10}%`;
};

const formatMs = (ms) => {
  if (ms === null || ms === undefined) return '—';
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`;
};

export function EvaluationPage() {
  const { isAuthenticated } = useAuth();
  const [dataset, setDataset] = useState([]);
  const [runs, setRuns] = useState([]);
  const [caseLimit, setCaseLimit] = useState(2);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError('');
    try {
      const [cases, results] = await Promise.all([
        fetchEvaluationDataset(),
        fetchEvaluationResults(),
      ]);
      setDataset(cases);
      setRuns(results);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRun = async () => {
    setRunning(true);
    setError('');
    try {
      const newRun = await runEvaluationBenchmark(caseLimit);
      setRuns((prev) => [newRun, ...prev]);
    } catch (err) {
      setError(err.message || 'Benchmark execution failed.');
    } finally {
      setRunning(false);
    }
  };

  const latest = runs[0] || null;

  const chartData = useMemo(() => {
    if (!latest) return [];
    const toPct = (v) => (v === null || v === undefined ? 0 : Math.round(v * 1000) / 10);
    return [
      {
        metric: 'Precision (%)',
        Baseline: toPct(latest.baseline?.precision),
        'Multi-Stage': toPct(latest.multiStage?.precision),
      },
      {
        metric: 'Recall (%)',
        Baseline: toPct(latest.baseline?.recall),
        'Multi-Stage': toPct(latest.multiStage?.recall),
      },
      {
        metric: 'F1 Score (%)',
        Baseline: toPct(latest.baseline?.f1Score),
        'Multi-Stage': toPct(latest.multiStage?.f1Score),
      },
    ];
  }, [latest]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evaluation & Benchmarks"
        description="Measure single-pass baseline vs. multi-stage validated review on curated defect patterns using Precision, Recall, and F1."
        action={
          isAuthenticated ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Number of benchmark cases"
                value={caseLimit}
                onChange={(e) => setCaseLimit(Number(e.target.value))}
                disabled={running}
                className="h-9 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
              >
                <option value={2}>Quick (2 cases)</option>
                <option value={4}>Balanced (4 cases)</option>
                <option value={6}>Full suite (6 cases)</option>
              </select>
              <Button size="md" loading={running} onClick={handleRun}>
                {!running && <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                {running ? 'Running Benchmark...' : 'Run Benchmark'}
              </Button>
            </div>
          ) : null
        }
      />

      {!isAuthenticated ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={FlaskConical}
              title="Sign in to run evaluations"
              description="Benchmark runs execute live against Gemini and persist measured Precision, Recall, and F1 scores to your MongoDB account."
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
          {running && (
            <div
              role="status"
              className="rounded-xl border border-sky-500/25 bg-sky-500/10 px-4 py-3 text-xs text-sky-200"
            >
              Executing {caseLimit} benchmark case(s) across both Baseline (single-pass)
              and Multi-Stage (ESLint + custom rules + 5 AI stages + Stage 6 validation).
              This uses real Gemini API calls and may take 30–120 seconds.
            </div>
          )}

          {error && (
            <ErrorState
              title="Evaluation error"
              message={error}
              onRetry={loadData}
            />
          )}

          {/* Top KPI Row — strictly real measured numbers or — */}
          <section className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Multi-Stage Precision"
              value={formatPct(latest?.multiStage?.precision)}
              hint={
                latest
                  ? `Baseline: ${formatPct(latest.baseline?.precision)} · TP / (TP + FP)`
                  : 'TP / (TP + FP)'
              }
            />
            <StatCard
              label="Multi-Stage Recall"
              value={formatPct(latest?.multiStage?.recall)}
              hint={
                latest
                  ? `Baseline: ${formatPct(latest.baseline?.recall)} · TP / (TP + FN)`
                  : 'TP / (TP + FN)'
              }
            />
            <StatCard
              label="Multi-Stage F1 Score"
              value={formatPct(latest?.multiStage?.f1Score)}
              hint={
                latest
                  ? `Baseline: ${formatPct(latest.baseline?.f1Score)} · 2×P×R / (P+R)`
                  : '2 × P × R / (P + R)'
              }
            />
          </section>

          {!latest && !loading ? (
            <Card>
              <CardHeader
                title="Benchmark Runs"
                description="No sample percentages are ever fabricated."
              />
              <CardBody>
                <EmptyState
                  icon={FlaskConical}
                  title="No benchmark runs recorded yet"
                  description="Click Run Benchmark above to execute the curated dataset against both Baseline and Multi-Stage pipelines and save measured results to MongoDB."
                />
              </CardBody>
            </Card>
          ) : latest ? (
            <>
              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-7">
                  <CardHeader
                    title="Baseline vs. Multi-Stage Comparison"
                    description={`Latest run: ${latest.casesCount} case(s) · ${latest.aiModel} · ${new Date(latest.createdAt).toLocaleString()}`}
                    action={
                      <Button variant="secondary" size="sm" onClick={loadData}>
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Refresh
                      </Button>
                    }
                  />
                  <CardBody>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={chartData}
                          margin={{ top: 8, right: 16, left: -12, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#27272a"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="metric"
                            stroke="#71717a"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis
                            domain={[0, 100]}
                            stroke="#71717a"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#09090b',
                              borderColor: '#27272a',
                              borderRadius: '8px',
                              fontSize: '12px',
                              color: '#f4f4f5',
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: '12px' }} />
                          <Bar dataKey="Baseline" fill="#71717a" radius={[6, 6, 0, 0]} />
                          <Bar
                            dataKey="Multi-Stage"
                            fill="#10b981"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardBody>
                </Card>

                <Card className="lg:col-span-5">
                  <CardHeader title="Run Telemetry Comparison" />
                  <CardBody className="p-0">
                    <table className="w-full text-xs">
                      <thead className="border-b border-zinc-800 text-zinc-400">
                        <tr>
                          <th className="px-4 py-2.5 text-left font-medium">Metric</th>
                          <th className="px-4 py-2.5 text-right font-medium">Baseline</th>
                          <th className="px-4 py-2.5 text-right font-medium text-emerald-400">
                            Multi-Stage
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/70 font-mono">
                        <tr>
                          <td className="px-4 py-2 font-sans text-zinc-300">True Positives</td>
                          <td className="px-4 py-2 text-right">{latest.baseline.truePositives}</td>
                          <td className="px-4 py-2 text-right text-emerald-300">
                            {latest.multiStage.truePositives}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 font-sans text-zinc-300">False Positives</td>
                          <td className="px-4 py-2 text-right">{latest.baseline.falsePositives}</td>
                          <td className="px-4 py-2 text-right text-emerald-300">
                            {latest.multiStage.falsePositives}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 font-sans text-zinc-300">False Negatives</td>
                          <td className="px-4 py-2 text-right">{latest.baseline.falseNegatives}</td>
                          <td className="px-4 py-2 text-right text-emerald-300">
                            {latest.multiStage.falseNegatives}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 font-sans text-zinc-300">Avg Latency</td>
                          <td className="px-4 py-2 text-right">
                            {formatMs(latest.baseline.avgLatencyMs)}
                          </td>
                          <td className="px-4 py-2 text-right">
                            {formatMs(latest.multiStage.avgLatencyMs)}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 font-sans text-zinc-300">Completion Rate</td>
                          <td className="px-4 py-2 text-right">
                            {latest.baseline.completionRate ?? '—'}%
                          </td>
                          <td className="px-4 py-2 text-right">
                            {latest.multiStage.completionRate ?? '—'}%
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 font-sans text-zinc-300">API Failures</td>
                          <td className="px-4 py-2 text-right">{latest.baseline.apiFailures}</td>
                          <td className="px-4 py-2 text-right">{latest.multiStage.apiFailures}</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 font-sans text-zinc-300">AI Requests</td>
                          <td className="px-4 py-2 text-right">{latest.baseline.totalAiRequests}</td>
                          <td className="px-4 py-2 text-right">{latest.multiStage.totalAiRequests}</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 font-sans text-zinc-300">Tokens Used</td>
                          <td className="px-4 py-2 text-right">
                            {latest.baseline.totalTokens.toLocaleString()}
                          </td>
                          <td className="px-4 py-2 text-right">
                            {latest.multiStage.totalTokens.toLocaleString()}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 font-sans text-zinc-300">Duplicates Merged</td>
                          <td className="px-4 py-2 text-right">0</td>
                          <td className="px-4 py-2 text-right text-emerald-300">
                            {latest.multiStage.duplicatesRemoved}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </CardBody>
                </Card>
              </div>

              <Card>
                <CardHeader title="Per-Case Breakdown" />
                <CardBody className="overflow-x-auto p-0">
                  <table className="w-full text-xs">
                    <thead className="border-b border-zinc-800 text-zinc-400">
                      <tr>
                        <th className="px-4 py-2.5 text-left font-medium">Case</th>
                        <th className="px-4 py-2.5 text-center font-medium">Expected</th>
                        <th className="px-4 py-2.5 text-center font-medium">
                          Baseline (TP/FP/FN)
                        </th>
                        <th className="px-4 py-2.5 text-center font-medium text-emerald-400">
                          Multi-Stage (TP/FP/FN)
                        </th>
                        <th className="px-4 py-2.5 text-right font-medium">Deduped</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/70">
                      {(latest.caseResults || []).map((row) => (
                        <tr key={row.caseId}>
                          <td className="px-4 py-2.5 text-zinc-200">{row.title}</td>
                          <td className="px-4 py-2.5 text-center font-mono text-zinc-400">
                            {row.expectedCount}
                          </td>
                          <td className="px-4 py-2.5 text-center font-mono">
                            {row.baseline.succeeded
                              ? `${row.baseline.truePositives}/${row.baseline.falsePositives}/${row.baseline.falseNegatives}`
                              : 'ERR'}
                          </td>
                          <td className="px-4 py-2.5 text-center font-mono text-emerald-300">
                            {row.multiStage.succeeded
                              ? `${row.multiStage.truePositives}/${row.multiStage.falsePositives}/${row.multiStage.falseNegatives}`
                              : 'ERR'}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-zinc-400">
                            {row.multiStage.duplicatesRemoved || 0}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardBody>
              </Card>
            </>
          ) : null}

          {dataset.length > 0 && (
            <Card>
              <CardHeader
                title={`Curated Benchmark Dataset (${dataset.length} cases)`}
                description="Modeled on real bug-fix and security defect patterns, including a clean negative-control utility."
              />
              <CardBody className="p-0">
                <ul className="divide-y divide-zinc-800/80">
                  {dataset.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"
                    >
                      <div>
                        <span className="font-medium text-zinc-200">{item.title}</span>
                        <p className="mt-0.5 text-[11px] text-zinc-500">{item.sourceRef}</p>
                      </div>
                      <Badge className="font-mono text-[10px]">
                        {item.expectedIssuesCount} expected issue(s)
                      </Badge>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
