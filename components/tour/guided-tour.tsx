'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTour, TOUR_STEPS } from '@/lib/tour/tour-context';
import { Button } from '@/components/ui/button';
import { ChevronRight, ChevronLeft, Check, Sparkles, X } from 'lucide-react';

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
  bottom: number;
  right: number;
}

export function GuidedTour() {
  const {
    tourStep,
    isActive,
    currentStepConfig,
    nextStep,
    prevStep,
    skipTour,
    finishTour,
  } = useTour();

  const [targetRect, setTargetRect] = useState<Rect | null>(null);
  const [targetFound, setTargetFound] = useState(false);
  const retryCountRef = useRef(0);

  // Measure target bounding client rect
  const updateTargetRect = useCallback(() => {
    if (!currentStepConfig) {
      setTargetRect(null);
      setTargetFound(false);
      return;
    }

    const targetElements = Array.from(document.querySelectorAll(`[data-tour="${currentStepConfig.targetId}"]`));
    const targetEl = targetElements.find((el) => {
      const r = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      return r.width > 0 && r.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
    }) || targetElements[0];
    if (targetEl) {
      const rect = targetEl.getBoundingClientRect();
      // Scroll element into view if partly offscreen
      if (
        rect.top < 60 ||
        rect.bottom > window.innerHeight - 60 ||
        rect.left < 10 ||
        rect.right > window.innerWidth - 10
      ) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      setTargetRect({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        bottom: rect.bottom,
        right: rect.right,
      });
      setTargetFound(true);
      retryCountRef.current = 0;
    } else {
      setTargetRect(null);
      setTargetFound(false);
      if (retryCountRef.current < 10) {
        retryCountRef.current += 1;
        setTimeout(updateTargetRect, 250);
      }
    }
  }, [currentStepConfig]);

  useEffect(() => {
    if (!isActive) return;
    updateTargetRect();

    const handleResize = () => updateTargetRect();
    const handleScroll = () => updateTargetRect();

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });

    const interval = setInterval(updateTargetRect, 600);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll);
      clearInterval(interval);
    };
  }, [isActive, tourStep, updateTargetRect]);

  // Keyboard navigation
  useEffect(() => {
    if (!isActive) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        skipTour();
      } else if (e.key === 'ArrowRight' && !currentStepConfig?.isActionStep) {
        e.preventDefault();
        nextStep();
      } else if (e.key === 'ArrowLeft' && tourStep > 1) {
        e.preventDefault();
        prevStep();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, tourStep, currentStepConfig, nextStep, prevStep, skipTour]);

  if (!isActive) return null;

  // Final Step 8: Completion summary modal card
  if (tourStep === 8) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-complete-title"
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      >
        <div className="relative w-full max-w-sm rounded-[var(--r-lg,16px)] bg-[var(--surface,#ffffff)] border border-[var(--border,#e5e7eb)] shadow-2xl p-6 flex flex-col justify-between min-h-[340px]">
          <div className="flex flex-col items-center text-center pt-2">
            <div className="w-12 h-12 rounded-full bg-[#0E7C57]/10 text-[#0E7C57] flex items-center justify-center mb-4">
              <Sparkles className="w-6 h-6 stroke-[2.5]" />
            </div>
            <h2 id="tour-complete-title" className="font-display text-xl font-bold text-[var(--text,#111827)] mb-1">
              You&apos;re all set!
            </h2>
            <p className="text-xs text-[var(--text-muted,#6b7280)] mb-4">
              Everything is ready for your shop. Here is what you explored:
            </p>

            <ul className="w-full text-left space-y-2.5 mb-6">
              {[
                "Today's revenue and credit overview",
                'How to log sales and try items',
                'Undo button for quick corrections',
                'Stock alerts and who owes you money',
              ].map((item, idx) => (
                <li key={idx} className="flex items-center gap-2.5 text-xs text-[var(--text,#111827)] font-medium">
                  <div className="w-4 h-4 rounded-full bg-[#0E7C57] text-white flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <Button
            type="button"
            onClick={finishTour}
            data-testid="tour-finish-button"
            className="w-full h-11 min-h-[48px] bg-[#0E7C57] hover:bg-[#0B6446] text-white text-sm font-semibold rounded-md shadow-sm"
          >
            Start using Tallo
          </Button>
        </div>
      </div>
    );
  }

  // Active steps 1-7
  const pad = 4;
  const rect = targetRect;

  // Tooltip positioning
  let tooltipStyle: React.CSSProperties = {
    position: 'fixed',
    zIndex: 96,
    maxWidth: '340px',
    width: 'calc(100vw - 32px)',
  };

  if (rect) {
    const tooltipHeight = 150;
    const preferAbove = rect.top > tooltipHeight + 80;
    if (preferAbove) {
      tooltipStyle.bottom = `${Math.max(16, window.innerHeight - rect.top + 12)}px`;
    } else {
      tooltipStyle.top = `${Math.min(window.innerHeight - tooltipHeight - 16, rect.bottom + 12)}px`;
    }
    // Horizontal alignment clamped within margins
    const centerLeft = rect.left + rect.width / 2 - 170;
    const clampedLeft = Math.max(16, Math.min(window.innerWidth - 356, centerLeft));
    tooltipStyle.left = `${clampedLeft}px`;
  } else {
    // If target element is not found on page yet, center tooltip
    tooltipStyle.top = '50%';
    tooltipStyle.left = '50%';
    tooltipStyle.transform = 'translate(-50%, -50%)';
  }

  return (
    <div
      aria-label="Interactive Tour"
      className="fixed inset-0 z-[90] pointer-events-none"
      data-tour-active="true"
    >
      {/* 4 Dimmed Boxes surrounding target hole (leaving target hole 100% interactive) */}
      {rect && (
        <>
          {/* Top dim box */}
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              height: `${Math.max(0, rect.top - pad)}px`,
            }}
            className="bg-black/60 pointer-events-auto"
            onClick={(e) => e.stopPropagation()}
          />
          {/* Bottom dim box */}
          <div
            style={{
              position: 'fixed',
              top: `${rect.bottom + pad}px`,
              left: 0,
              right: 0,
              bottom: 0,
            }}
            className="bg-black/60 pointer-events-auto"
            onClick={(e) => e.stopPropagation()}
          />
          {/* Left dim box */}
          <div
            style={{
              position: 'fixed',
              top: `${Math.max(0, rect.top - pad)}px`,
              height: `${rect.height + pad * 2}px`,
              left: 0,
              width: `${Math.max(0, rect.left - pad)}px`,
            }}
            className="bg-black/60 pointer-events-auto"
            onClick={(e) => e.stopPropagation()}
          />
          {/* Right dim box */}
          <div
            style={{
              position: 'fixed',
              top: `${Math.max(0, rect.top - pad)}px`,
              height: `${rect.height + pad * 2}px`,
              left: `${rect.right + pad}px`,
              right: 0,
            }}
            className="bg-black/60 pointer-events-auto"
            onClick={(e) => e.stopPropagation()}
          />

          {/* Spotlight Highlight Ring around hole */}
          <div
            data-testid="tour-spotlight-ring"
            style={{
              position: 'fixed',
              top: `${rect.top - pad}px`,
              left: `${rect.left - pad}px`,
              width: `${rect.width + pad * 2}px`,
              height: `${rect.height + pad * 2}px`,
            }}
            className="rounded-[10px] border-2 border-[#0E7C57] ring-4 ring-[#0E7C57]/30 pointer-events-none z-[92] transition-all duration-200"
          />
        </>
      )}

      {/* Fallback full backdrop if target element not found */}
      {!rect && (
        <div
          className="fixed inset-0 bg-black/60 pointer-events-auto"
          onClick={(e) => e.stopPropagation()}
        />
      )}

      {/* Tooltip Card */}
      <div
        style={tooltipStyle}
        data-testid="tour-tooltip"
        className="pointer-events-auto rounded-[var(--r-md,12px)] bg-[var(--surface,#ffffff)] border border-[var(--border,#e5e7eb)] shadow-2xl p-4 flex flex-col justify-between"
      >
        {/* Tooltip Header: Step indicator + strict 48px tap target Skip */}
        <div className="flex items-center justify-between pb-2 border-b border-[var(--border,#e5e7eb)]">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0E7C57]">
              Step {tourStep} of 7
            </span>
          </div>
          <button
            type="button"
            onClick={skipTour}
            aria-label="Skip guide"
            data-testid="tour-skip-guide-button"
            className="min-w-[48px] min-h-[48px] -mr-2 -my-2 flex items-center justify-center text-xs font-semibold text-[var(--text-muted,#6b7280)] hover:text-[var(--text,#111827)] rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C57]"
          >
            Skip guide
          </button>
        </div>

        {/* Instruction (Strictly <= 12 words) */}
        <div className="py-3">
          <p className="font-display text-sm font-bold text-[var(--text,#111827)] leading-snug">
            {currentStepConfig?.instruction || "Tap to continue"}
          </p>
        </div>

        {/* Tooltip Footer: Navigation Buttons */}
        <div className="flex items-center justify-between pt-2 border-t border-[var(--border,#e5e7eb)] gap-2">
          {tourStep > 1 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={prevStep}
              aria-label="Back"
              data-testid="tour-back-button"
              className="h-10 min-h-[40px] px-3 text-xs font-semibold gap-1 text-[var(--text,#111827)]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Back
            </Button>
          ) : (
            <div className="w-12" />
          )}

          <Button
            type="button"
            size="sm"
            onClick={nextStep}
            aria-label="Next"
            data-testid="tour-next-step-button"
            className="h-10 min-h-[40px] px-4 text-xs font-semibold bg-[#0E7C57] text-white hover:bg-[#0B6446] gap-1"
          >
            {tourStep === 7 ? 'Done' : 'Next'}
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
