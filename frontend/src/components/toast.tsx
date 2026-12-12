"use client";

import { useEffect } from "react";
import { Icon } from "./icon";

export function Toast({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, 3200);
    return () => window.clearTimeout(timer);
  }, [onClose]);
  return (
    <div className="toast">
      <span className="toast-check">
        <Icon name="check" size={14} />
      </span>
      {message}
      <button onClick={onClose} aria-label="Dismiss">
        <Icon name="close" size={15} />
      </button>
    </div>
  );
}
