import { useMemo } from 'react';
import type { SystemInfo } from '../types/telemetry';

export type UiTarget = 'windows' | 'android';

/**
 * Determines which native UI system to render:
 * - 'windows': Full WinUI 3 / Fluent 2 Desktop UI
 * - 'android': Latest Material 3 Expressive UI
 */
export function usePlatform(systemInfo: SystemInfo | null): UiTarget {
  return useMemo(() => {
    if (systemInfo?.platform === 'android' || systemInfo?.is_mobile) {
      return 'android';
    }
    if (systemInfo?.platform === 'windows' || systemInfo?.platform === 'macos' || systemInfo?.platform === 'linux') {
      return 'windows';
    }
    if (typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
      return 'android';
    }
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'android';
    }
    return 'windows';
  }, [systemInfo]);
}
