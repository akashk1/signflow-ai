import { Button } from "../../atoms";

interface Props {
  completed: number;
  total: number;
  error: string | null;
  locked: boolean;
  submitting: boolean;
  onNext: () => void;
  onFinish: () => void;
}

/** Sticky progress bar: jump to the next field, or finish when everything is filled. */
export function SigningFooter({ completed, total, error, locked, submitting, onNext, onFinish }: Props) {
  const allDone = completed >= total;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
        <div className="text-sm">
          <p className="font-medium">
            {completed} of {total} fields complete
          </p>
          {error && <p className="text-red-600">{error}</p>}
        </div>
        {allDone ? (
          <Button size="lg" loading={submitting} disabled={locked} onClick={onFinish}>
            Finish signing
          </Button>
        ) : (
          <Button size="lg" variant="warning" disabled={locked} onClick={onNext}>
            Next field →
          </Button>
        )}
      </div>
    </div>
  );
}
