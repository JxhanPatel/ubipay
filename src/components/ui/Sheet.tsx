import { memo, useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

type SheetProps = {
  open: boolean;
  onClose: () => void;
  /** Heading text (rendered as the dialog's <h2>) or custom header content. */
  title: ReactNode;
  description?: string;
  /** Extra controls in the header row, left of Close (e.g. Refresh). */
  headerActions?: ReactNode;
  /** dialog = centred, sized-to-content panel. full = near-viewport-height panel (history lists). */
  variant?: 'dialog' | 'full';
  /** When false, Escape/backdrop do not dismiss (e.g. a send is in flight). */
  dismissible?: boolean;
  children: ReactNode;
  footer?: ReactNode;
};

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The one overlay shell for the app (UX-09). Every modal renders through here so
 * dialog semantics, focus trapping, Escape, backdrop dismissal, focus return,
 * background inertness, scroll containment and safe-area padding behave identically.
 */
export const Sheet = memo(function Sheet({
  open, onClose, title, description, headerActions, variant = 'dialog', dismissible = true, children, footer,
}: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const dismissibleRef = useRef(dismissible);
  dismissibleRef.current = dismissible;

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const rootEl = document.getElementById('root');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (rootEl) {
      (rootEl as HTMLElement & { inert?: boolean }).inert = true;
      rootEl.setAttribute('aria-hidden', 'true');
    }

    const focusables = () =>
      panel ? Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement) : [];
    const preferred = panel?.querySelector<HTMLElement>('[data-autofocus]');
    (preferred ?? focusables()[0] ?? panel)?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissibleRef.current) {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) { e.preventDefault(); panel?.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      if (rootEl) {
        (rootEl as HTMLElement & { inert?: boolean }).inert = false;
        rootEl.removeAttribute('aria-hidden');
      }
      if (previouslyFocused && document.contains(previouslyFocused)) previouslyFocused.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 px-4 backdrop-blur-md" /* taste-skill-ignore: product-requested modal backdrop blur over the dashboard */
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
      }}
      onMouseDown={(e) => { if (e.target === e.currentTarget && dismissible) onClose(); }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={`surface-with-border flex w-full max-w-md flex-col overflow-hidden outline-none ${variant === 'full' ? 'h-full rounded-[var(--radius-sheet)]' : 'rounded-[var(--radius-card)]'}`}
        style={{ maxHeight: 'calc(100dvh - 2rem)' }}
      >
        <div className="flex items-center justify-between gap-3 px-6 pt-5">
          <div className="min-w-0">
            <h2 id={titleId} className="line-clamp-2 text-xl font-semibold text-[color:var(--ink)]">{title}</h2>
            {description ? <p id={descId} className="mt-1 text-xs text-[color:var(--ink-2)]">{description}</p> : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              disabled={!dismissible}
              className="focus-ring flex h-11 w-11 items-center justify-center rounded-full text-[color:var(--ink-2)] transition-colors hover:text-[color:var(--ink)] disabled:opacity-40"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6 pt-4">{children}</div>
        {footer ? <div className="shrink-0 px-6 pb-6">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
});

export default Sheet;
