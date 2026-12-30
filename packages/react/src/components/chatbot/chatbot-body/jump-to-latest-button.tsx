import { ReactNode } from 'react';
import clsx from 'clsx';
import { useAsgardTemplateContext } from '../../../context/asgard-template-context';
import { t } from '../../../i18n';
import styles from './jump-to-latest-button.module.scss';

interface JumpToLatestButtonProps {
  /** A run is in progress, so there is more to come below. */
  isReplying: boolean;
  onClick: () => void;
}

/** "Jump to latest" (F-042): sits over the end of the thread, above the docked lists and the composer. */
export function JumpToLatestButton({ isReplying, onClick }: JumpToLatestButtonProps): ReactNode {
  const { locale = 'en-US' } = useAsgardTemplateContext();
  const label = t(locale, 'conversation.jumpToLatest');

  return (
    <div className={styles.anchor}>
      <button
        type="button"
        className={clsx(styles.button, isReplying && styles['button--replying'])}
        onClick={onClick}
        aria-label={label}
        title={label}
        data-replying={isReplying || undefined}
      >
        {isReplying && (
          <span className={styles.dots} aria-hidden>
            <span />
            <span />
            <span />
          </span>
        )}
        {/* lucide `arrow-down`, inlined like the other glyphs */}
        <svg
          width={16}
          height={16}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M12 5v14" />
          <path d="m19 12-7 7-7-7" />
        </svg>
      </button>
    </div>
  );
}
