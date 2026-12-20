import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  FolderGit2,
  GitBranch,
  Lock,
  RefreshCw,
  Search,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { Card, CardBody } from '../components/common/Card.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { Button } from '../components/common/Button.jsx';
import { Badge } from '../components/common/Badge.jsx';
import { Skeleton } from '../components/common/Skeleton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { fetchRepositories } from '../services/githubService.js';

export function RepositoriesPage() {
  const { user, isAuthenticated } = useAuth();
  const [query, setQuery] = useState('');
  const [repositories, setRepositories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadRepositories = useCallback(
    async (searchText = '') => {
      if (!isAuthenticated || !user?.githubConnected) return;
      setLoading(true);
      setError('');
      try {
        const data = await fetchRepositories(searchText);
        setRepositories(data.repositories || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated, user?.githubConnected]
  );

  useEffect(() => {
    loadRepositories('');
  }, [loadRepositories]);

  const handleSearch = (event) => {
    event.preventDefault();
    loadRepositories(query);
  };

  const filteredLocal = query.trim()
    ? repositories.filter((repo) => {
        const q = query.toLowerCase();
        return (
          repo.name.toLowerCase().includes(q) ||
          repo.fullName.toLowerCase().includes(q) ||
          (repo.description || '').toLowerCase().includes(q)
        );
      })
    : repositories;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Repositories"
        description="Browse your accessible GitHub repositories and select one to inspect open pull requests."
        action={
          isAuthenticated && user?.githubConnected ? (
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              onClick={() => loadRepositories(query)}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Sync from GitHub
            </Button>
          ) : null
        }
      />

      {!isAuthenticated ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={FolderGit2}
              title="Sign in to view repositories"
              description="Create an account or sign in first, then connect your GitHub account in Settings to sync repositories."
              action={
                <Link to="/login">
                  <Button size="sm">Sign in</Button>
                </Link>
              }
            />
          </CardBody>
        </Card>
      ) : !user?.githubConnected ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={FolderGit2}
              title="GitHub account not connected"
              description="Connect your GitHub account with read-only OAuth in Settings to browse repositories and pull requests."
              action={
                <Link to="/settings">
                  <Button size="sm">Connect GitHub in Settings</Button>
                </Link>
              }
            />
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardBody className="space-y-5">
            <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search repositories..."
                  aria-label="Search repositories"
                  className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
              <Button type="submit" variant="secondary" size="md">
                Search
              </Button>
            </form>

            {error && (
              <ErrorState
                title="Failed to load repositories"
                message={error}
                onRetry={() => loadRepositories(query)}
              />
            )}

            {loading ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4 space-y-2.5"
                  >
                    <Skeleton className="h-4 w-44" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-28" />
                  </div>
                ))}
              </div>
            ) : filteredLocal.length === 0 ? (
              <EmptyState
                icon={FolderGit2}
                title="No matching repositories"
                description={
                  query.trim()
                    ? `No repositories matched "${query}".`
                    : 'Your GitHub account returned no accessible repositories.'
                }
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {filteredLocal.map((repo) => (
                  <Link
                    key={repo.id}
                    to={`/repositories/${repo.id}`}
                    className="group flex flex-col justify-between rounded-xl border border-zinc-800/90 bg-zinc-950/60 p-4 transition-colors hover:border-zinc-700 hover:bg-zinc-900/70"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-sm text-zinc-100 group-hover:text-white truncate">
                          {repo.fullName}
                        </span>
                        {repo.private ? (
                          <Badge className="shrink-0 text-[11px]">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Private
                          </Badge>
                        ) : (
                          <Badge className="shrink-0 text-[11px]">Public</Badge>
                        )}
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs text-zinc-400">
                        {repo.description || 'No description provided.'}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between text-xs text-zinc-500">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                          {repo.defaultBranch}
                        </span>
                        {repo.language && <span>{repo.language}</span>}
                      </div>
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-400 group-hover:translate-x-0.5 transition-transform">
                        Pull Requests
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
