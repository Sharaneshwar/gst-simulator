import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export function Toast({ message, error = false, onDismiss }) {
  const [host, setHost] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  useEffect(() => {
    const update = () =>
      setHost(
        Array.from(document.querySelectorAll("dialog[open]")).at(-1) ||
          document.body,
      );
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!message || (!leaving && paused)) return;
    const timeout = leaving
      ? 180
      : Math.min(20000, Math.max(error ? 12000 : 6000, message.length * 50));
    const timer = setTimeout(
      () => (leaving ? dismiss.current() : setLeaving(true)),
      timeout,
    );
    return () => clearTimeout(timer);
  }, [message, error, paused, leaving]);
  if (!host || !message) return null;
  return createPortal(
    <div
      className={`app-toast ${error ? "app-toast--error" : "app-toast--success"} ${leaving ? "app-toast--leaving" : ""}`}
      role={error ? "alert" : "status"}
      aria-atomic="true"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        {error ? (
          <>
            <path d="M12 7v6" />
            <path d="M12 16h.01" />
          </>
        ) : (
          <path d="m8 12 3 3 5-6" />
        )}
      </svg>
      <span>{message}</span>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => setLeaving(true)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>
    </div>,
    host,
  );
}
