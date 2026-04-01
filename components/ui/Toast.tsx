"use client";

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "ko" | "submission" | "rank";
  title: string;
  description?: string;
  duration?: number;
}

// Simple global toast state
let toastListeners: Array<(toasts: ToastMessage[]) => void> = [];
let toasts: ToastMessage[] = [];

function notify() {
  toastListeners.forEach((l) => l([...toasts]));
}

export function showToast(
  msg: Omit<ToastMessage, "id"> & { id?: string }
) {
  const id = msg.id ?? Math.random().toString(36).slice(2);
  const toast: ToastMessage = { ...msg, id };
  toasts = [...toasts, toast];
  notify();

  const duration = msg.duration ?? 4000;
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    notify();
  }, duration);
}

const typeStyles: Record<ToastMessage["type"], string> = {
  success: "border-green-500/50 bg-green-500/10",
  error: "border-red-500/50 bg-red-500/10",
  ko: "border-accent-amber/50 bg-accent-amber/10",
  submission: "border-purple-500/50 bg-purple-500/10",
  rank: "border-accent-blue/50 bg-accent-blue/10",
};

const typeLabels: Record<ToastMessage["type"], string> = {
  success: "SUCCESS",
  error: "ERROR",
  ko: "KO!",
  submission: "SUBMISSION!",
  rank: "RANK CHANGE",
};

export function Toast() {
  const [items, setItems] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const handler = (t: ToastMessage[]) => setItems(t);
    toastListeners.push(handler);
    return () => {
      toastListeners = toastListeners.filter((l) => l !== handler);
    };
  }, []);

  const dismiss = useCallback((id: string) => {
    toasts = toasts.filter((t) => t.id !== id);
    notify();
  }, []);

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none max-w-sm w-full">
      <AnimatePresence>
        {items.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className={`pointer-events-auto border rounded-xl p-4 shadow-lg backdrop-blur-md ${typeStyles[toast.type]}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-arena-muted">
                  {typeLabels[toast.type]}
                </span>
                <p className="font-bold text-white text-sm mt-0.5">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="text-xs text-arena-muted mt-1">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                onClick={() => dismiss(toast.id)}
                className="text-arena-muted hover:text-white transition-colors"
                aria-label="Dismiss"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
