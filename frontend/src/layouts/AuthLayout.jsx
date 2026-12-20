import { Outlet } from 'react-router-dom';
import { Logo } from '../components/common/Logo.jsx';

export function AuthLayout() {
  return (
    <div className="min-h-screen bg-[#0a0a0c] text-zinc-100 flex flex-col">
      <header className="border-b border-zinc-800/80 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Logo to="/" />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </main>

      <footer className="border-t border-zinc-800/60 px-6 py-4 text-center text-xs text-zinc-500">
        Agentic AI Code Reviewer &middot; Read-only GitHub Pull Request Analysis
      </footer>
    </div>
  );
}
