import { useEffect } from 'react';

interface PaviorChatProps {
  enabled: boolean;
  teamId: string;
}

declare global {
  interface Window {
    MomentCRM?: (action: string, config: Record<string, unknown>) => void;
  }
}

/**
 * Loads Artisan's existing Pavior (formerly MomentCRM) live-chat widget only when
 * explicitly enabled and configured with verified team credentials.
 */
export function PaviorChat({ enabled, teamId }: PaviorChatProps) {
  useEffect(() => {
    if (!enabled || !teamId.trim()) return;

    const timer = window.setTimeout(() => {
      if (document.querySelector('script[data-pavior-embed="true"]')) return;
      const script = document.createElement('script');
      script.src = 'https://www.momentcrm.com/embed';
      script.async = true;
      script.setAttribute('data-pavior-embed', 'true');
      script.onload = () => {
        if (typeof window.MomentCRM === 'function') {
          window.MomentCRM('init', {
            teamId: teamId.trim(),
            doChat: true,
            doTracking: true,
          });
        }
      };
      document.body.appendChild(script);
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [enabled, teamId]);

  return null;
}
