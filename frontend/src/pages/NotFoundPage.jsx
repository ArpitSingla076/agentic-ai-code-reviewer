import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '../components/common/Button.jsx';

export function NotFoundPage() {
  return (
    <main className="min-h-screen bg-[#0a0a0c] text-zinc-100 flex flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-400">
        404
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">
        Page not found
      </h1>
      <p className="mt-2 max-w-sm text-sm text-zinc-400">
        The route you requested does not exist or may have moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Landing Page
          </Button>
        </Link>
        <Link to="/dashboard">
          <Button size="sm">Open Dashboard</Button>
        </Link>
      </div>
    </main>
  );
}
