import { CircleAlert, SearchX } from "lucide-react";
import { Link } from "react-router";
import { ApiError } from "../api/client";

/** Loading and failure states for a whole page. */
export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden />
      {label}…
    </div>
  );
}

export function LoadError({ error, retry }: { error: unknown; retry?: () => void }) {
  if (error instanceof ApiError && error.status === 404) {
    return (
      <div className="panel page-error">
        <SearchX size={28} strokeWidth={1.5} aria-hidden />
        <p className="serif">{error.message}</p>
        <Link to="/" className="btn btn-secondary">
          Go to the dashboard
        </Link>
      </div>
    );
  }
  return (
    <div className="panel page-error" role="alert">
      <CircleAlert size={28} strokeWidth={1.5} aria-hidden />
      <p className="serif">Couldn't load this page. Check that Accountable is still running.</p>
      {retry && (
        <button className="btn btn-secondary" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  );
}
