import { useEffect, useState } from 'react';
import { Clock, Lock } from 'lucide-react';
import { Badge } from './Badge';

function formatRemaining(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m ${String(secs).padStart(2, '0')}s`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export interface CountdownBadgeProps {
  closesAt?: string | null;
  onExpired?: () => void;
}

export function CountdownBadge({ closesAt, onExpired }: CountdownBadgeProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!closesAt) return;
    const target = new Date(closesAt).getTime();
    if (target <= Date.now()) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= target) {
        window.clearInterval(timer);
        onExpired?.();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [closesAt, onExpired]);

  if (!closesAt) return null;
  const remainingMs = new Date(closesAt).getTime() - now;

  if (remainingMs <= 0) {
    return (
      <Badge tone="danger" mono>
        <Lock className="w-3.5 h-3.5 inline mr-1" aria-hidden="true" />
        ROUND CLOSED
      </Badge>
    );
  }

  return (
    <Badge tone={remainingMs < 3_600_000 ? 'danger' : 'secondary'} mono>
      <Clock className="w-3.5 h-3.5 inline mr-1" aria-hidden="true" />
      <span className="tabular-nums">{formatRemaining(remainingMs)}</span>
    </Badge>
  );
}
