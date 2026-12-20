import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-emerald-500 text-zinc-950 hover:bg-emerald-400 border border-emerald-400/20 font-medium',
  secondary:
    'bg-zinc-900 text-zinc-100 hover:bg-zinc-800 border border-zinc-700/80 font-medium',
  ghost:
    'bg-transparent text-zinc-300 hover:text-white hover:bg-zinc-800/70 border border-transparent',
  danger:
    'bg-red-500/10 text-red-300 hover:bg-red-500/20 border border-red-500/30 font-medium',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-md',
  md: 'h-9 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-5 text-sm gap-2 rounded-lg',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
