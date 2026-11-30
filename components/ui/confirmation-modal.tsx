'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './button';
import { TriangleAlert } from 'lucide-react';

interface ConfirmationModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmationModal({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isDestructive = true,
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmationModalProps) {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      // Safe action has default focus
      setTimeout(() => cancelBtnRef.current?.focus(), 50);

      // Lock body scroll
      const origOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      // Predictive back / history handling (DESIGN.md 7.1 #12)
      const handlePopState = () => {
        onCancel();
      };
      window.history.pushState({ modalOpen: true }, '');
      window.addEventListener('popstate', handlePopState);

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && !isLoading) {
          onCancel();
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = origOverflow;
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('popstate', handlePopState);
      };
    }
  }, [isOpen, onCancel, isLoading]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      data-tallo-modal="true"
      onClick={() => {
        if (!isLoading) onCancel();
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overscroll-none animate-in fade-in duration-150"
    >
      <div
        className="w-[92%] sm:w-full max-w-[420px] sm:max-w-[480px] max-h-[calc(100dvh-32px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex flex-col rounded-[var(--r-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 shadow-xl space-y-4 overflow-y-auto animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          {isDestructive && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[var(--danger-soft)] text-[var(--danger)]">
              <TriangleAlert className="h-5 w-5" />
            </div>
          )}
          <div className="space-y-1 min-w-0 flex-1">
            <h2 id="modal-title" className="text-lg font-bold text-[var(--text)]">
              {title}
            </h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border)]">
          <Button
            ref={cancelBtnRef}
            variant="outline"
            onClick={onCancel}
            disabled={isLoading}
            className="text-xs h-10 px-4"
          >
            {cancelLabel}
          </Button>
          <Button
            variant={isDestructive ? 'destructive' : 'default'}
            onClick={onConfirm}
            disabled={isLoading}
            className="text-xs h-10 px-4 font-semibold"
          >
            {isLoading ? 'Processing...' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
