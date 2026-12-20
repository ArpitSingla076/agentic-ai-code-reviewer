import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Database,
  Github,
  RefreshCw,
  Server,
  Unlink,
  User,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { Card, CardBody, CardHeader } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { useApiHealth } from '../hooks/useApiHealth.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  disconnectGitHub,
  getGitHubConnectUrl,
  getGitHubStatus,
} from '../services/githubService.js';
import { INTEGRATION_LABELS } from '../utils/constants.js';

export function SettingsPage() {
  const { health, status, error, refresh } = useApiHealth();
  const { user, isAuthenticated, logout, refreshUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [ghStatus, setGhStatus] = useState(null);
  const [ghLoading, setGhLoading] = useState(false);
  const [ghActionLoading, setGhActionLoading] = useState(false);
  const [ghError, setGhError] = useState('');
  const [ghNotice, setGhNotice] = useState('');

  const loadGitHubStatus = useCallback(async () => {
    if (!isAuthenticated) {
      setGhStatus(null);
      return;
    }
    setGhLoading(true);
    setGhError('');
    try {
      const data = await getGitHubStatus();
      setGhStatus(data);
    } catch (err) {
      setGhError(err.message);
    } finally {
      setGhLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadGitHubStatus();
  }, [loadGitHubStatus]);

  useEffect(() => {
    const githubParam = searchParams.get('github');
    const reasonParam = searchParams.get('reason');
    if (!githubParam) return;

    if (githubParam === 'connected') {
      setGhNotice('GitHub account connected successfully (read-only access).');
      setGhError('');
      refreshUser().catch(() => {});
      loadGitHubStatus();
    } else if (githubParam === 'error') {
      setGhError(reasonParam || 'Failed to connect GitHub account.');
      setGhNotice('');
    }

    const next = new URLSearchParams(searchParams);
    next.delete('github');
    next.delete('reason');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, refreshUser, loadGitHubStatus]);

  const handleConnectGitHub = async () => {
    setGhActionLoading(true);
    setGhError('');
    setGhNotice('');
    try {
      const data = await getGitHubConnectUrl();
      window.location.assign(data.authorizeUrl);
    } catch (err) {
      setGhError(err.message);
      setGhActionLoading(false);
    }
  };

  const handleDisconnectGitHub = async () => {
    setGhActionLoading(true);
    setGhError('');
    setGhNotice('');
    try {
      await disconnectGitHub();
      setGhNotice('GitHub account disconnected and stored credentials removed.');
      await Promise.all([loadGitHubStatus(), refreshUser().catch(() => {})]);
    } catch (err) {
      setGhError(err.message);
    } finally {
      setGhActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Account profile, GitHub OAuth connection, live backend health, and integration readiness."
      />

      <Card>
        <CardHeader
          title="Account Profile"
          description="JWT-authenticated developer account stored in MongoDB."
          action={
            isAuthenticated ? (
              <Button variant="secondary" size="sm" onClick={logout}>
                Sign out
              </Button>
            ) : (
              <Link to="/login">
                <Button size="sm">Sign in</Button>
              </Link>
            )
          }
        />
        <CardBody>
          {isAuthenticated && user ? (
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
                <span className="text-zinc-500 block">Name</span>
                <span className="mt-1 inline-flex items-center gap-1.5 font-medium text-zinc-100">
                  <User className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  {user.name}
                </span>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
                <span className="text-zinc-500 block">Email</span>
                <span className="mt-1 block font-mono text-zinc-200">{user.email}</span>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
                <span className="text-zinc-500 block">GitHub Account</span>
                <span className="mt-1 block text-zinc-200">
                  {user.githubConnected ? `@${user.githubUsername}` : 'Not connected'}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-zinc-400">
              Sign in or create an account to connect GitHub and manage repositories.
            </p>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="GitHub Integration (Read-Only)"
          description="OAuth access tokens are encrypted with AES-256-GCM on the backend and never exposed to the browser."
          action={
            isAuthenticated && ghStatus?.connected ? (
              <Button
                variant="danger"
                size="sm"
                loading={ghActionLoading}
                onClick={handleDisconnectGitHub}
              >
                <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                Disconnect
              </Button>
            ) : isAuthenticated ? (
              <Button
                size="sm"
                loading={ghActionLoading}
                onClick={handleConnectGitHub}
              >
                <Github className="h-3.5 w-3.5" aria-hidden="true" />
                Connect GitHub
              </Button>
            ) : null
          }
        />
        <CardBody className="space-y-4">
          {ghNotice && (
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{ghNotice}</span>
            </div>
          )}

          {ghError && (
            <ErrorState
              title="GitHub connection issue"
              message={ghError}
              onRetry={isAuthenticated ? loadGitHubStatus : undefined}
            />
          )}

          {!isAuthenticated ? (
            <p className="text-xs text-zinc-400">
              Sign in first to link your GitHub account.
            </p>
          ) : ghLoading ? (
            <p className="text-xs text-zinc-400">Checking GitHub connection status...</p>
          ) : ghStatus ? (
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
                <span className="text-zinc-500 block">Connection Status</span>
                <span
                  className={`mt-1 block font-medium ${
                    ghStatus.connected ? 'text-emerald-400' : 'text-zinc-300'
                  }`}
                >
                  {ghStatus.connected ? 'Connected' : 'Not connected'}
                </span>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
                <span className="text-zinc-500 block">GitHub Username</span>
                <span className="mt-1 block font-mono text-zinc-200">
                  {ghStatus.githubUsername ? `@${ghStatus.githubUsername}` : '—'}
                </span>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
                <span className="text-zinc-500 block">OAuth App Config</span>
                <span
                  className={`mt-1 block font-medium ${
                    ghStatus.oauthConfigured ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {ghStatus.oauthConfigured ? 'Ready' : 'Env keys needed'}
                </span>
              </div>
            </div>
          ) : null}

          <p className="text-[11px] leading-relaxed text-zinc-500">
            This platform strictly performs read-only GitHub API requests. It never
            commits code, modifies files, merges PRs, creates issues, or posts review
            comments.
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Backend API Health"
          description="Live status queried from GET /api/health."
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={status === 'checking'}
              onClick={refresh}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
          }
        />
        <CardBody className="space-y-4">
          {status === 'error' && (
            <ErrorState
              title="Backend API unreachable"
              message={`${error}. Ensure the Express server is running on port 5000.`}
              onRetry={refresh}
            />
          )}

          {status === 'connected' && health && (
            <div className="grid gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
                <span className="text-zinc-500 block">API Status</span>
                <span className="mt-1 inline-flex items-center gap-1.5 font-mono text-emerald-400">
                  <Server className="h-3.5 w-3.5" aria-hidden="true" />
                  {health.status}
                </span>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
                <span className="text-zinc-500 block">Database</span>
                <span
                  className={`mt-1 inline-flex items-center gap-1.5 font-mono ${
                    health.database === 'connected'
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                  }`}
                >
                  <Database className="h-3.5 w-3.5" aria-hidden="true" />
                  {health.database || 'unknown'}
                </span>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
                <span className="text-zinc-500 block">Environment</span>
                <span className="mt-1 block font-mono text-zinc-200">
                  {health.environment}
                </span>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
                <span className="text-zinc-500 block">Uptime</span>
                <span className="mt-1 block font-mono text-zinc-200">
                  {health.uptimeSeconds}s
                </span>
              </div>
            </div>
          )}

          {status === 'checking' && (
            <p className="text-xs text-zinc-400">Checking backend health endpoint...</p>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="External Integrations Readiness"
          description="Configured securely via backend environment variables. Secret values are never exposed."
        />
        <CardBody className="p-0">
          <ul className="divide-y divide-zinc-800/80">
            {INTEGRATION_LABELS.map(({ key, label, phase }) => {
              const configured = Boolean(health?.integrations?.[key]);
              return (
                <li
                  key={key}
                  className="flex items-center justify-between px-5 py-3.5 text-sm"
                >
                  <div>
                    <span className="font-medium text-zinc-100">{label}</span>
                    <span className="ml-2 text-xs text-zinc-500">{phase}</span>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      configured
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-zinc-700 bg-zinc-800/70 text-zinc-400'
                    }`}
                  >
                    {configured ? 'Configured' : 'Pending'}
                  </span>
                </li>
              );
            })}
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
