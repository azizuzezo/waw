import { Skeleton } from '@/components/ui/skeleton';

/** Shown the moment a page change starts, until the page itself renders. */
export default function WorkspaceLoading() {
  return (
    <div role="status" aria-label="Loading">
      <Skeleton className="h-8 w-52" />
      <div className="mt-8 space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
    </div>
  );
}
