'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';

export interface TourStepConfig {
  step: number;
  route: string;
  targetId: string;
  instruction: string;
  checklistKey?: string;
  isActionStep?: boolean;
}

export const TOUR_STEPS: TourStepConfig[] = [
  {
    step: 1,
    route: '/home',
    targetId: 'home-revenue',
    instruction: "This is today's money and credit.",
    isActionStep: false,
  },
  {
    step: 2,
    route: '/home',
    targetId: 'nav-sell',
    instruction: 'Tap Sell to record anything.',
    isActionStep: true,
  },
  {
    step: 3,
    route: '/sell',
    targetId: 'sell-first-item',
    instruction: 'Tap any item to sell.',
    isActionStep: true,
  },
  {
    step: 4,
    route: '/sell',
    targetId: 'sell-save-button',
    instruction: 'Tap Save to finish the sale.',
    checklistKey: 'logSale',
    isActionStep: true,
  },
  {
    step: 5,
    route: '/sell',
    targetId: 'undo-toast',
    instruction: 'Made a mistake? Tap Undo.',
    isActionStep: false,
  },
  {
    step: 6,
    route: '/stock',
    targetId: 'stock-days-left',
    instruction: 'See what runs out soon.',
    isActionStep: false,
  },
  {
    step: 7,
    route: '/debts',
    targetId: 'debts-add-customer',
    instruction: 'Track who owes you money.',
    checklistKey: 'addCustomer',
    isActionStep: false,
  },
];

interface TourContextValue {
  tourStep: number;
  isActive: boolean;
  currentStepConfig: TourStepConfig | null;
  startTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
  finishTour: () => void;
  goToStep: (step: number) => void;
}

const TourContext = createContext<TourContextValue | null>(null);

const STORAGE_KEY = 'tallo.tour_step';
const COMPLETED_FLAG = 'tallo.tour_seen';

export function TourProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  // 0: inactive/unstarted, 1-7: active steps, 8: final completion card, -1: completed/skipped
  const [tourStep, setTourStep] = useState<number>(0);
  const [initialized, setInitialized] = useState(false);

  // Initialize tour step from localStorage cache and optionally verify with server
  useEffect(() => {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      const tourSeen = localStorage.getItem(COMPLETED_FLAG);
      if (tourSeen === '1' && (!cached || cached === '0')) {
        setTourStep(-1);
      } else if (cached !== null) {
        setTourStep(parseInt(cached, 10) || 0);
      }

      // Sync with server profile asynchronously
      fetch('/api/tour/step')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && typeof data.tourStep === 'number') {
            if (data.tourStep === -1) {
              setTourStep(-1);
              localStorage.setItem(STORAGE_KEY, '-1');
              localStorage.setItem(COMPLETED_FLAG, '1');
            } else if (data.tourStep > 0) {
              setTourStep((prev) => (prev > 0 ? prev : data.tourStep));
            }
          }
        })
        .catch(() => {});
    } catch {}
    setInitialized(true);
  }, []);

  const persistStep = useCallback(async (step: number) => {
    try {
      localStorage.setItem(STORAGE_KEY, String(step));
      if (step === -1 || step === 8) {
        localStorage.setItem(COMPLETED_FLAG, '1');
      }
      await fetch('/api/tour/step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step }),
      }).catch(() => {});
    } catch {}
  }, []);

  const goToStep = useCallback(
    (step: number) => {
      setTourStep(step);
      persistStep(step);
      const config = TOUR_STEPS.find((s) => s.step === step);
      if (config && pathname !== config.route) {
        router.push(config.route);
      }
    },
    [pathname, persistStep, router]
  );

  const startTour = useCallback(() => {
    setTourStep(1);
    persistStep(1);
    if (pathname !== '/home') {
      router.push('/home');
    }
  }, [pathname, persistStep, router]);

  const nextStep = useCallback(() => {
    setTourStep((prev) => {
      const next = prev + 1;
      persistStep(next);
      if (next <= 7) {
        const config = TOUR_STEPS.find((s) => s.step === next);
        if (config && pathname !== config.route) {
          router.push(config.route);
        }
      }
      return next;
    });
  }, [pathname, persistStep, router]);

  const prevStep = useCallback(() => {
    setTourStep((prev) => {
      if (prev <= 1) return prev;
      const next = prev - 1;
      persistStep(next);
      const config = TOUR_STEPS.find((s) => s.step === next);
      if (config && pathname !== config.route) {
        router.push(config.route);
      }
      return next;
    });
  }, [pathname, persistStep, router]);

  const skipTour = useCallback(() => {
    setTourStep(-1);
    persistStep(-1);
    try {
      fetch('/api/tour/complete', { method: 'POST' }).catch(() => {});
    } catch {}
  }, [persistStep]);

  const finishTour = useCallback(() => {
    setTourStep(-1);
    persistStep(-1);
    try {
      fetch('/api/tour/complete', { method: 'POST' }).catch(() => {});
    } catch {}
  }, [persistStep]);

  // Route change tracking: if user navigates to the step's expected route, advance if step 2
  useEffect(() => {
    if (tourStep === 2 && pathname === '/sell') {
      setTourStep(3);
      persistStep(3);
    }
  }, [pathname, tourStep, persistStep]);

  // Global listener for tour trigger from other components
  useEffect(() => {
    const handleStart = () => startTour();
    const handleStepEvent = (e: CustomEvent<{ step: number }>) => {
      if (e.detail?.step) {
        goToStep(e.detail.step);
      }
    };
    window.addEventListener('tallo-start-tour', handleStart);
    window.addEventListener('tallo-tour-step' as any, handleStepEvent);
    return () => {
      window.removeEventListener('tallo-start-tour', handleStart);
      window.removeEventListener('tallo-tour-step' as any, handleStepEvent);
    };
  }, [startTour, goToStep]);

  const currentStepConfig = TOUR_STEPS.find((s) => s.step === tourStep) || null;
  const isActive = tourStep >= 1 && tourStep <= 8;

  return (
    <TourContext.Provider
      value={{
        tourStep,
        isActive,
        currentStepConfig,
        startTour,
        nextStep,
        prevStep,
        skipTour,
        finishTour,
        goToStep,
      }}
    >
      {children}
    </TourContext.Provider>
  );
}

export function useTour() {
  const context = useContext(TourContext);
  if (!context) {
    throw new Error('useTour must be used within a TourProvider');
  }
  return context;
}
