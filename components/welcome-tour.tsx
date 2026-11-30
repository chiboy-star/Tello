'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronRight, ChevronLeft, Check, Sparkles } from 'lucide-react';

interface WelcomeTourProps {
  initialOpen?: boolean;
  onFinish?: () => void;
}

const CARDS = [
  {
    step: 1,
    text: 'Tap an item to record a sale.',
    // UI illustration: 2x2 grid of sell tiles with 1 highlighted
    illustration: (
      <svg viewBox="0 0 240 140" className="w-full h-full max-h-36 mx-auto select-none" aria-hidden="true">
        <rect width="240" height="140" rx="12" fill="var(--surface-2, #f4f5f7)" />
        {/* Tile 1: active/tapped */}
        <rect x="20" y="20" width="95" height="48" rx="8" fill="#0E7C57" />
        <rect x="30" y="30" width="40" height="8" rx="3" fill="#FFFFFF" />
        <rect x="30" y="44" width="24" height="6" rx="2" fill="#F5B83D" />
        <circle cx="98" cy="34" r="7" fill="#FFFFFF" fillOpacity="0.2" />
        <polyline points="94,34 97,37 102,31" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {/* Tile 2 */}
        <rect x="125" y="20" width="95" height="48" rx="8" fill="var(--surface, #ffffff)" stroke="var(--border, #e5e7eb)" strokeWidth="1" />
        <rect x="135" y="30" width="45" height="8" rx="3" fill="var(--text-muted, #5B6760)" />
        <rect x="135" y="44" width="20" height="6" rx="2" fill="var(--text-muted, #5B6760)" fillOpacity="0.5" />
        {/* Tile 3 */}
        <rect x="20" y="76" width="95" height="48" rx="8" fill="var(--surface, #ffffff)" stroke="var(--border, #e5e7eb)" strokeWidth="1" />
        <rect x="30" y="86" width="50" height="8" rx="3" fill="var(--text-muted, #5B6760)" />
        <rect x="30" y="100" width="22" height="6" rx="2" fill="var(--text-muted, #5B6760)" fillOpacity="0.5" />
        {/* Tile 4 */}
        <rect x="125" y="76" width="95" height="48" rx="8" fill="var(--surface, #ffffff)" stroke="var(--border, #e5e7eb)" strokeWidth="1" />
        <rect x="135" y="86" width="38" height="8" rx="3" fill="var(--text-muted, #5B6760)" />
        <rect x="135" y="100" width="26" height="6" rx="2" fill="var(--text-muted, #5B6760)" fillOpacity="0.5" />
      </svg>
    ),
  },
  {
    step: 2,
    text: 'Say it or snap it. Tallo writes the sale for you.',
    // UI illustration: Voice mic + Camera photo receipt icons
    illustration: (
      <svg viewBox="0 0 240 140" className="w-full h-full max-h-36 mx-auto select-none" aria-hidden="true">
        <rect width="240" height="140" rx="12" fill="var(--surface-2, #f4f5f7)" />
        {/* Mic Circle */}
        <circle cx="75" cy="70" r="34" fill="#0E7C57" />
        {/* Mic icon */}
        <rect x="71" y="54" width="8" height="18" rx="4" fill="#FFFFFF" />
        <path d="M65 67 C65 77 85 77 85 67" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="75" y1="77" x2="75" y2="84" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        {/* Camera Circle */}
        <circle cx="165" cy="70" r="34" fill="var(--surface, #ffffff)" stroke="var(--border, #e5e7eb)" strokeWidth="2" />
        {/* Camera icon */}
        <rect x="151" y="58" width="28" height="22" rx="4" fill="none" stroke="#F5B83D" strokeWidth="2.5" />
        <circle cx="165" cy="69" r="6" fill="none" stroke="#F5B83D" strokeWidth="2.5" />
        <circle cx="172" cy="63" r="1.5" fill="#F5B83D" />
        <path d="M158 58 L160 54 L170 54 L172 58" fill="none" stroke="#F5B83D" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    step: 3,
    text: 'Credit? Tap a customer. We remember who owes you.',
    // UI illustration: Customer debt card with credit badge
    illustration: (
      <svg viewBox="0 0 240 140" className="w-full h-full max-h-36 mx-auto select-none" aria-hidden="true">
        <rect width="240" height="140" rx="12" fill="var(--surface-2, #f4f5f7)" />
        {/* Card */}
        <rect x="30" y="25" width="180" height="90" rx="10" fill="var(--surface, #ffffff)" stroke="var(--border, #e5e7eb)" strokeWidth="1" />
        {/* Avatar */}
        <circle cx="56" cy="55" r="14" fill="#0E7C57" fillOpacity="0.15" />
        <text x="56" y="60" textAnchor="middle" fill="#0E7C57" fontSize="12" fontWeight="bold">M</text>
        {/* Name and subtitle */}
        <rect x="78" y="46" width="70" height="8" rx="2" fill="var(--text, #111827)" />
        <rect x="78" y="58" width="40" height="6" rx="2" fill="var(--text-muted, #5B6760)" />
        {/* Debt badge */}
        <rect x="156" y="46" width="44" height="18" rx="4" fill="#FFFBEB" stroke="#F5B83D" strokeWidth="1" />
        <text x="178" y="59" textAnchor="middle" fill="#B45309" fontSize="10" fontWeight="bold">₦4,500</text>
        {/* Divider & Status */}
        <line x1="42" y1="80" x2="198" y2="80" stroke="var(--border, #f3f4f6)" strokeWidth="1" />
        <rect x="42" y="88" width="55" height="6" rx="2" fill="var(--text-muted, #5B6760)" />
        <circle cx="192" cy="91" r="4" fill="#F5B83D" />
      </svg>
    ),
  },
];

export function WelcomeTour({ initialOpen = false, onFinish }: WelcomeTourProps) {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [currentIdx, setCurrentIdx] = useState(0);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setIsOpen(initialOpen);
  }, [initialOpen]);

  const markTourSeen = useCallback(async () => {
    try {
      localStorage.setItem('tallo.tour_seen', '1');
      await fetch('/api/tour/complete', { method: 'POST' }).catch(() => {});
    } catch {}
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    markTourSeen();
    onFinish?.();
  }, [markTourSeen, onFinish]);

  const handleStartGuide = useCallback(() => {
    setIsOpen(false);
    try {
      localStorage.removeItem('tallo.tour_seen');
      localStorage.setItem('tallo.tour_step', '1');
      window.dispatchEvent(new CustomEvent('tallo-start-tour'));
    } catch {}
    onFinish?.();
  }, [onFinish]);

  const handleNext = useCallback(() => {
    if (currentIdx < CARDS.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      handleStartGuide();
    }
  }, [currentIdx, handleStartGuide]);

  const handleBack = useCallback(() => {
    if (currentIdx > 0) {
      setCurrentIdx((prev) => prev - 1);
    }
  }, [currentIdx]);

  // Keyboard navigation: Escape closes/skips, ArrowRight next, ArrowLeft back
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose, handleNext, handleBack]);

  // Touch swipe support
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX.current - touchEndX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        // swipe left -> next
        handleNext();
      } else {
        // swipe right -> back
        handleBack();
      }
    }
    touchStartX.current = null;
  };

  if (!isOpen) return null;

  const card = CARDS[currentIdx];
  const isLast = currentIdx === CARDS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome Tour"
      data-tour-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm transition-opacity"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="relative w-full max-w-sm rounded-[var(--r-lg,16px)] bg-[var(--surface,#ffffff)] border border-[var(--border,#e5e7eb)] shadow-2xl p-6 overflow-hidden flex flex-col justify-between min-h-[380px]">
        {/* Top Header: Step Dots & 48px Tap Target Skip Button */}
        <div className="flex items-center justify-between pb-3">
          {/* Step dots */}
          <div role="group" className="flex items-center gap-1.5" aria-label={`Step ${currentIdx + 1} of ${CARDS.length}`}>
            {CARDS.map((_, idx) => (
              <span
                key={idx}
                className={`h-2 rounded-full transition-all duration-200 ${
                  idx === currentIdx
                    ? 'w-6 bg-[#0E7C57]'
                    : 'w-2 bg-[var(--border,#e5e7eb)]'
                }`}
              />
            ))}
          </div>

          {/* Skip Button: strict 48px tap target */}
          <button
            type="button"
            onClick={handleClose}
            aria-label="Skip tour"
            data-testid="tour-skip-button"
            className="min-w-[48px] min-h-[48px] flex items-center justify-center text-sm font-semibold text-[var(--text-muted,#6b7280)] hover:text-[var(--text,#111827)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C57] rounded-md transition-colors"
          >
            Skip
          </button>
        </div>

        {/* Card Illustration */}
        <div className="py-2 flex items-center justify-center flex-1">
          {card.illustration}
        </div>

        {/* Card Text: 12 words or fewer */}
        <div className="py-4 text-center">
          <p className="font-display text-lg font-bold text-[var(--text,#111827)] leading-snug px-2" data-testid="tour-card-title">
            {card.text}
          </p>
        </div>

        {/* Footer Navigation */}
        <div className="flex items-center justify-between pt-2 gap-3">
          {currentIdx > 0 ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              aria-label="Back"
              className="h-11 min-h-[44px] px-4 text-sm font-semibold gap-1 text-[var(--text,#111827)]"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </Button>
          ) : (
            <div className="w-16" />
          )}

          <Button
            type="button"
            onClick={handleNext}
            aria-label={isLast ? 'Show me around' : 'Next'}
            data-testid={isLast ? 'tour-start-guide-button' : 'tour-next-button'}
            className="h-11 min-h-[44px] px-6 text-sm font-semibold bg-[#0E7C57] text-white hover:bg-[#0B6446] gap-1 flex-1 sm:flex-initial justify-center"
          >
            {isLast ? (
              <>
                <Sparkles className="w-4 h-4" />
                Show me around
              </>
            ) : (
              <>
                Next
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
