import type { ReactNode } from "react";

export const Skeleton = ({ className = "h-4 w-full" }: { className?: string }) => <div aria-hidden className={`skeleton ${className}`} />;

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (<div role="status" aria-label="Loading" className="space-y-3">{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>);
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[10px] border border-dashed border-line px-6 py-10 text-center">
      {icon && <div className="text-sage" aria-hidden>{icon}</div>}
      <p className="font-serif text-[20px]">{title}</p>
      {body && <p className="max-w-md text-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="tone-danger flex flex-wrap items-center justify-between gap-3 rounded-[10px] px-4 py-3">
      <span>{message}</span>
      {onRetry && <button className="btn btn-sm" onClick={onRetry}>Try again</button>}
    </div>
  );
}
