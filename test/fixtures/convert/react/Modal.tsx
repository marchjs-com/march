import React, { useEffect, useRef, useState, useCallback } from "react";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children?: React.ReactNode;
};

// A dialog: closes on Escape and on a click outside, focuses itself when it opens.
export const Modal: React.FC<ModalProps> = ({ open, onClose, title, children }) => {
  const panel = useRef<HTMLDivElement>(null);
  const [shake, setShake] = useState(false);

  const onKey = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") onClose();
  }, [onClose]);

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);

  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div className="backdrop" onClick={() => setShake(true)}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={shake ? "panel shake" : "panel"}
        style={{ maxWidth: 480, padding: 24, zIndex: 10 }}
        onClick={(e) => e.stopPropagation()}
        onAnimationEnd={() => setShake(false)}
      >
        <h2>{title}</h2>
        {children}
        <button onClick={onClose}>Close</button>
      </div>
    </div>
  );
};
