import type { ProfilerOnRenderCallback } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

import './smooth-ui.css';

type PerformanceTier = 'standard' | 'constrained';
type PerfEntry = {
  name: string;
  duration: number;
  startTime: number;
  timestamp: number;
};

type PerfDiagnostics = {
  enabled: boolean;
  tier: PerformanceTier;
  platform: string;
  longTasks: PerfEntry[];
  reactCommits: Array<{ id: string; phase: string; actualDuration: number; baseDuration: number; timestamp: number }>;
  lastResumeAt: number | null;
};

declare global {
  interface Window {
    __SULLY_PERFORMANCE__?: PerfDiagnostics;
  }
}

const DIAGNOSTICS_LIMIT = 40;
let installed = false;
let longTaskObserver: PerformanceObserver | undefined;

const isAndroid = (): boolean =>
  Capacitor.getPlatform() === 'android' ||
  (typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent));

export const detectPerformanceTier = (
  hardwareConcurrency = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 0 : 0,
  deviceMemory = typeof navigator !== 'undefined'
    ? Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 0)
    : 0,
  saveData = typeof navigator !== 'undefined'
    ? Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)
    : false,
): PerformanceTier => {
  if (saveData || (hardwareConcurrency > 0 && hardwareConcurrency <= 4) ||
      (deviceMemory > 0 && deviceMemory <= 4)) return 'constrained';
  return 'standard';
};

const setAppState = (active: boolean): void => {
  const root = document.documentElement;
  root.dataset.sullyAppState = active ? 'active' : 'background';

  if (!active) {
    root.removeAttribute('data-sully-resumed');
    return;
  }

  root.setAttribute('data-sully-resumed', '');
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => root.removeAttribute('data-sully-resumed'));
  });
};

const installLongTaskDiagnostics = (diagnostics: PerfDiagnostics): void => {
  if (!diagnostics.enabled || typeof PerformanceObserver === 'undefined') return;

  try {
    if (!PerformanceObserver.supportedEntryTypes?.includes('longtask')) return;
    longTaskObserver = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        diagnostics.longTasks.push({
          name: entry.name,
          duration: Math.round(entry.duration * 10) / 10,
          startTime: Math.round(entry.startTime),
          timestamp: Date.now(),
        });
      }
      if (diagnostics.longTasks.length > DIAGNOSTICS_LIMIT) {
        diagnostics.longTasks.splice(0, diagnostics.longTasks.length - DIAGNOSTICS_LIMIT);
      }
    });
    longTaskObserver.observe({ type: 'longtask', buffered: true });
  } catch {
    // Long Task API is optional; diagnostics must never block startup.
  }
};

/**
 * Lightweight Android performance layer.
 * Keyboard geometry and native Back remain owned by the existing Capacitor/PhoneShell
 * implementation to avoid duplicate listeners and competing viewport calculations.
 */
export const installSmoothUI = (): (() => void) => {
  if (installed || typeof window === 'undefined' || typeof document === 'undefined') return () => {};
  installed = true;

  const android = isAndroid();
  const tier = android ? detectPerformanceTier() : 'standard';
  const diagnosticsEnabled = new URLSearchParams(window.location.search).has('sully-perf');
  const diagnostics: PerfDiagnostics = {
    enabled: diagnosticsEnabled,
    tier,
    platform: Capacitor.getPlatform(),
    longTasks: [],
    reactCommits: [],
    lastResumeAt: null,
  };

  window.__SULLY_PERFORMANCE__ = diagnostics;
  document.documentElement.dataset.sullyPerformance = tier;
  document.documentElement.dataset.sullyPlatform = android ? 'android' : Capacitor.getPlatform();

  const handleVisibility = (): void => {
    const active = document.visibilityState === 'visible';
    setAppState(active);
    if (active) diagnostics.lastResumeAt = Date.now();
  };

  document.addEventListener('visibilitychange', handleVisibility);
  handleVisibility();
  installLongTaskDiagnostics(diagnostics);

  let disposed = false;
  const stateRegistration = Capacitor.isNativePlatform()
    ? App.addListener('appStateChange', ({ isActive }) => {
        if (disposed) return;
        setAppState(isActive);
        if (isActive) diagnostics.lastResumeAt = Date.now();
      }).catch(() => undefined)
    : Promise.resolve(undefined);

  return () => {
    disposed = true;
    document.removeEventListener('visibilitychange', handleVisibility);
    longTaskObserver?.disconnect();
    longTaskObserver = undefined;
    void stateRegistration.then(listener => listener?.remove()).catch(() => {});
    delete document.documentElement.dataset.sullyPerformance;
    delete document.documentElement.dataset.sullyPlatform;
    delete document.documentElement.dataset.sullyAppState;
    delete document.documentElement.dataset.sullyResumed;
    delete window.__SULLY_PERFORMANCE__;
    installed = false;
  };
};

export const recordSmoothUIReactCommit: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration) => {
  if (!import.meta.env.DEV) return;
  const diagnostics = getSmoothUIDiagnostics();
  if (!diagnostics?.enabled) return;
  diagnostics.reactCommits.push({
    id,
    phase,
    actualDuration: Math.round(actualDuration * 10) / 10,
    baseDuration: Math.round(baseDuration * 10) / 10,
    timestamp: Date.now(),
  });
  if (diagnostics.reactCommits.length > DIAGNOSTICS_LIMIT) {
    diagnostics.reactCommits.splice(0, diagnostics.reactCommits.length - DIAGNOSTICS_LIMIT);
  }
};

export const getSmoothUIDiagnostics = (): PerfDiagnostics | null =>
  typeof window !== 'undefined' ? window.__SULLY_PERFORMANCE__ ?? null : null;
