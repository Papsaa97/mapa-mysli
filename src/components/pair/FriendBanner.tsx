import { X } from 'lucide-react';
import type { SharedProfile } from '../../utils/share';

export interface FriendBannerProps {
  friend: SharedProfile;
  onOpen: () => void;
  onDismiss?: () => void;
  canCompare?: boolean;
}

export function FriendBanner({
  friend,
  onOpen,
  onDismiss,
  canCompare = false,
}: FriendBannerProps) {
  return (
    <div
      data-testid="friend-banner"
      className="no-print flex items-center gap-3 border-l-4 border-[var(--trail-blue)] bg-[var(--bg-surface)] py-3 pr-2 pl-4"
    >
      <p className="min-w-0 flex-1 leading-snug text-[var(--ink-primary)] [overflow-wrap:anywhere]">
        {friend.name ? (
          <>
            <strong>{friend.name}</strong> vám posílá svou mapu
          </>
        ) : (
          'Někdo vám posílá svou mapu'
        )}
      </p>
      <button
        type="button"
        data-testid="friend-open-btn"
        onClick={onOpen}
        className="inline-flex min-h-11 shrink-0 items-center rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-bold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
      >
        {canCompare ? 'Porovnat' : 'Otevřít'}
      </button>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Zavřít pozvánku"
          className="inline-flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
