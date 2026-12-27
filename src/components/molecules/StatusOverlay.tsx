import { IconAlert } from "@/components/atoms/Icons";

export interface StatusOverlayProps {
  status: "loading" | "error";
  errorMessage?: string;
  onRetry?: () => void;
}

export function StatusOverlay({ status, errorMessage, onRetry }: StatusOverlayProps) {
  if (status === "loading") {
    return (
      <div className="status-overlay" aria-live="polite">
        <div className="status-card">
          <div className="loader-ring" aria-hidden="true" />
          <h2 className="status-title">Preparing specimen</h2>
          <p className="status-desc">
            Compiling glass Fresnel shaders, procedural rose chalice, and directional ASCII atlas.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="status-overlay" role="alertdialog" aria-labelledby="error-title">
      <div className="status-card">
        <div className="status-icon-error">
          <IconAlert />
        </div>
        <h2 className="status-title" id="error-title">
          Renderer unavailable
        </h2>
        <p className="status-desc">
          {errorMessage ?? "WebGL could not be initialized on this device. Enable hardware acceleration and retry."}
        </p>
        {onRetry ? (
          <button type="button" className="status-action" onClick={onRetry}>
            Retry render
          </button>
        ) : null}
      </div>
    </div>
  );
}
