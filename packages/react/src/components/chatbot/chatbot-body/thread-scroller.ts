/**
 * Where the thread scrolls (F-042 / BUG-017, spec `conversation-scroll`). One of three states at any time:
 *
 * - **following** — on entering a conversation, after "jump to latest", or once the user has scrolled down to the
 *   end of a reply that outgrew the view. The view stays at the end of the content.
 * - **pinned** — after a send. The sent message stays near the top while the reply grows below it.
 * - **free** — the user has moved the view, and it stays where they put it. The spec counts this as pinned too: the
 *   only difference is that nothing here holds the position.
 *
 * Plain DOM code without React, because every decision depends on measured positions and on event order. In one
 * frame the browser runs scroll events, then animation frames, then layout, then `ResizeObserver`, then paint:
 *
 * - Correcting the position in `ResizeObserver` therefore happens before the user sees the new height.
 * - A position that layout itself moved (clamped because the content shrank, or scroll anchoring) is recorded
 *   there too, so a scroll event that still finds a new position means that someone scrolled.
 */

/** At most this far from the end of the content counts as "at the end". */
const END_THRESHOLD = 50;
/** Distance between the top of the view and a pinned message, or a tall block that just appeared. */
const TOP_GAP = 24;
/** A sent message that does not fit below {@link TOP_GAP} shows only this much of its end, so the reply is visible. */
const LONG_MESSAGE_TAIL = 96;
const SCROLL_DURATION_MS = 300;

/** Controls that expand or collapse a block in the thread. A popup menu does not change the content height. */
const TOGGLE_SELECTOR = '[aria-expanded]:not([aria-haspopup]), [data-thread-toggle]';

export interface ThreadScrollerElements {
  /** The scroll container. */
  view: HTMLElement;
  /** The layer that holds the messages; the end of the content is its bottom edge. */
  content: HTMLElement;
  /** An absolutely positioned element that only extends the scroll range — see `placeFloor`. */
  floor: HTMLElement;
}

export interface ThreadScrollerCallbacks {
  onFollowingChange: (following: boolean) => void;
  /** Whether the end of the content is out of view, so "jump to latest" belongs on screen. */
  onAwayChange: (away: boolean) => void;
}

interface SentMessage {
  first: Element;
  last: Element;
}

interface PinnedMessage extends SentMessage {
  /** Whether it fits below {@link TOP_GAP}. Settled once, so a view that shrinks later (a keyboard) moves nothing. */
  fits?: boolean;
}

type ScrollState = 'following' | 'pinned' | 'free';

/** Whether a scroll box inside a message still has room in that direction: then it takes the wheel, not the thread. */
function scrollsInside(view: HTMLElement, target: EventTarget | null, down: boolean): boolean {
  for (let element = target; element instanceof Element && element !== view; element = element.parentElement) {
    const room = down ? element.scrollHeight - element.clientHeight - element.scrollTop : element.scrollTop;

    if (room >= 1 && /auto|scroll/.test(getComputedStyle(element).overflowY)) return true;
  }

  return false;
}

export class ThreadScroller {
  private state: ScrollState = 'following';
  private away = false;
  private pinned: PinnedMessage | null = null;
  // The last input was a sideways wheel, which may still move the view a little (see `onScroll`).
  private drifting = false;
  private animation: { frame: number; target: () => number } | null = null;
  // As of the last layout or scroll that this class has seen.
  private lastTop: number;
  private lastHeight: number;
  private lastViewHeight: number;
  // Messages that were already there on entering; `null` while the history may still be arriving.
  private history: WeakSet<Element> | null = null;
  private added: HTMLElement[] = [];
  private readonly listeners = new AbortController();
  private readonly resizes: ResizeObserver;
  private readonly mutations: MutationObserver;

  constructor(private readonly elements: ThreadScrollerElements, private readonly callbacks: ThreadScrollerCallbacks) {
    this.lastTop = elements.view.scrollTop;
    this.lastHeight = this.contentHeight();
    this.lastViewHeight = elements.view.clientHeight;
    this.setAnchoring(false);

    this.resizes = new ResizeObserver(() => this.onLayout());
    this.resizes.observe(elements.view);
    this.resizes.observe(elements.content);

    this.mutations = new MutationObserver(records => this.onMutations(records));
    this.mutations.observe(elements.content, { childList: true, subtree: true });

    this.listen();
  }

  destroy(): void {
    this.cancelAnimation();
    this.listeners.abort();
    this.resizes.disconnect();
    this.mutations.disconnect();
  }

  /** The conversation is empty: back to the state on entering one. */
  reset(): void {
    this.cancelAnimation();
    this.pinned = null;
    this.history = null;
    this.placeFloor();
    this.setFollowing(true);
  }

  /** Everything on screen now is history; what comes after this is new. Only the first call counts. */
  endHistory(): void {
    this.history ??= new WeakSet(Array.from(this.elements.content.children));
  }

  /** The user sent a message, which is on screen as the elements from `first` to `last`. */
  pin(message: SentMessage, isFirstOfConversation: boolean): void {
    const { view } = this.elements;
    const inView = this.bottomOf(message.last) <= view.scrollTop + view.clientHeight;

    this.pinned = isFirstOfConversation && inView ? null : { ...message };
    this.placeFloor();
    this.setState(this.pinned ? 'pinned' : 'free');

    const { pinned } = this;
    if (pinned) this.scrollTo(() => this.pinnedTop(pinned));
  }

  /** "Jump to latest": go to the end, wherever it is by the time the scroll gets there, and follow. */
  jumpToLatest(behavior: ScrollBehavior = 'smooth'): void {
    this.setFollowing(true);
    this.scrollTo(() => this.endTop(), behavior);
  }

  setFollowing(following: boolean): void {
    if (following !== (this.state === 'following')) this.setState(following ? 'following' : 'free');
  }

  private setState(state: ScrollState): void {
    const wasFollowing = this.state === 'following';
    const isFollowing = state === 'following';

    this.state = state;
    this.cancelAnimation();
    this.setAnchoring(state === 'free');

    if (isFollowing !== wasFollowing) this.callbacks.onFollowingChange(isFollowing);
  }

  /**
   * The browser may only correct the position for content that changes above the view while nothing here holds it.
   * Chrome also anchors to a control that was just clicked: after the answers of a question card were sent, that
   * dragged the view down with the growing reply.
   */
  private setAnchoring(enabled: boolean): void {
    this.elements.view.style.overflowAnchor = enabled ? '' : 'none';
  }

  // ---- measuring, in the scroll coordinates of the view ----

  private topOf(element: Element): number {
    const { view } = this.elements;

    return element.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop;
  }

  private bottomOf(element: Element): number {
    return this.topOf(element) + element.getBoundingClientRect().height;
  }

  private contentHeight(): number {
    return this.elements.content.getBoundingClientRect().height;
  }

  /** The `scrollTop` that shows the end of the content. */
  private endTop(): number {
    return Math.max(0, this.bottomOf(this.elements.content) - this.elements.view.clientHeight);
  }

  private pinnedTop(message: PinnedMessage): number {
    const top = this.topOf(message.first);
    const bottom = this.bottomOf(message.last);

    if (!this.isHidden()) message.fits ??= bottom - top <= this.elements.view.clientHeight - TOP_GAP;

    return Math.max(0, message.fits === false ? bottom - LONG_MESSAGE_TAIL : top - TOP_GAP);
  }

  /** The reply has grown past the bottom of the view that the pinned message set up. */
  private hasOutgrownView(): boolean {
    return !this.pinned || this.endTop() >= this.pinnedTop(this.pinned);
  }

  /** `display: none` on the view or a parent: every size is 0 and the browser has dropped the scroll position. */
  private isHidden(): boolean {
    return this.elements.view.clientHeight === 0;
  }

  // ---- moving the view ----

  private setTop(top: number): void {
    const { view } = this.elements;

    if (Math.abs(top - view.scrollTop) > 0.5) view.scrollTop = top;

    this.lastTop = view.scrollTop;
  }

  /** `target` is measured again in each frame, because content above or at the end can still change. */
  private scrollTo(target: () => number, behavior: ScrollBehavior = 'smooth'): void {
    this.cancelAnimation();

    if (behavior !== 'smooth' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      this.setTop(target());
      this.updateAway();

      return;
    }

    const from = this.elements.view.scrollTop;
    let start: number | null = null;

    const step = (now: number): void => {
      start ??= now;

      const progress = Math.min(1, (now - start) / SCROLL_DURATION_MS);
      const eased = 1 - (1 - progress) ** 2;

      this.setTop(from + (target() - from) * eased);
      this.animation = progress < 1 ? { frame: requestAnimationFrame(step), target } : null;
      this.updateAway();
    };

    this.animation = { frame: requestAnimationFrame(step), target };
    this.updateAway();
  }

  private cancelAnimation(): void {
    if (this.animation === null) return;

    cancelAnimationFrame(this.animation.frame);
    this.animation = null;
  }

  /**
   * Keep enough scroll range for the pinned message to sit at the top while the reply is short. A floor at a fixed
   * position rather than space that shrinks as the reply grows: when the content gets shorter (a block collapses, a
   * long reply is cut on completion) the range is already there, so the browser never clamps the view upwards.
   */
  private placeFloor(): void {
    const { view, floor } = this.elements;

    if (this.pinned && !this.pinned.first.isConnected) this.pinned = null;

    floor.style.display = this.pinned ? 'block' : 'none';
    if (this.pinned) floor.style.top = `${this.pinnedTop(this.pinned) + view.clientHeight - 1}px`;
  }

  // ---- what happens in the thread ----

  private onLayout(): void {
    if (this.isHidden()) return;

    this.placeFloor();

    const height = this.contentHeight();
    const tallBlock = this.findTallBlock(height - this.lastHeight);
    this.lastHeight = height;
    this.lastViewHeight = this.elements.view.clientHeight;
    this.added = [];

    if (tallBlock) {
      this.setFollowing(false);
      this.scrollTo(() => this.topOf(tallBlock) - TOP_GAP);
    } else if (this.animation === null) {
      if (this.state === 'following') this.setTop(this.endTop());

      if (this.state === 'pinned' && this.pinned) this.setTop(this.pinnedTop(this.pinned));
    }

    this.lastTop = this.elements.view.scrollTop;
    this.updateAway();
  }

  private onMutations(records: MutationRecord[]): void {
    if (this.state !== 'following' || !this.history) return;

    records.forEach(record =>
      record.addedNodes.forEach(node => {
        if (node instanceof HTMLElement) this.added.push(node);
      }),
    );
  }

  /**
   * A new block that is taller than the view and appeared in one go. Following it to its end would show its last
   * lines first (a question card would open on its last question). The content has to have grown by more than the
   * view as well: a reply that is redrawn at the same height is not a new block.
   */
  private findTallBlock(growth: number): HTMLElement | undefined {
    const { view, content } = this.elements;

    if (this.state !== 'following' || !this.history || growth <= view.clientHeight) return undefined;

    const isNew = (element: HTMLElement): boolean => {
      let message: Element = element;
      while (message.parentElement && message.parentElement !== content) message = message.parentElement;

      return message.parentElement === content && !this.history?.has(message);
    };

    // In document order, so the first match is the outermost and topmost one.
    return this.added
      .filter(element => element.offsetHeight > view.clientHeight && isNew(element))
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0];
  }

  private updateAway(): void {
    // While the view is on its way, what counts is where it will be: the button must not flash in between.
    const top = this.animation?.target() ?? this.elements.view.scrollTop;
    const away = this.endTop() - top > END_THRESHOLD;
    if (away === this.away) return;

    this.away = away;
    this.callbacks.onAwayChange(away);
  }

  // ---- what the user does ----

  /** The user looks back: whatever held the view lets go of it. */
  private lookBack(): void {
    this.setState('free');
  }

  /** The user scrolls down: that ends a pin, but not following. */
  private lookAhead(): void {
    if (this.state === 'pinned') this.setState('free');
    else this.cancelAnimation();
  }

  private onScroll(): void {
    if (this.isHidden()) return;

    const { view } = this.elements;
    // Safari reports positions past the end while it bounces; coming back from there is not looking back.
    const top = Math.min(view.scrollTop, view.scrollHeight - view.clientHeight);
    const moved = top - this.lastTop;

    if (moved < -1) {
      // A height that `onLayout` has not seen yet: content that shrank, or a view that got taller, pulls the view up.
      if (this.contentHeight() !== this.lastHeight || view.clientHeight !== this.lastViewHeight) return;

      const isDrift = this.drifting && this.state === 'following' && this.endTop() - top <= END_THRESHOLD;

      // Also covers what no other listener sees: the scrollbar, and the wheel over a canvas (its iframe gets it).
      if (!isDrift) this.lookBack();
    } else if (moved > 1 && this.animation === null) {
      this.lookAhead();
      if (this.hasOutgrownView() && this.endTop() - top <= END_THRESHOLD) this.setFollowing(true);
    }

    this.lastTop = top;
    this.updateAway();
  }

  private listen(): void {
    const { view, content } = this.elements;
    const { signal } = this.listeners;
    const passive = { passive: true, signal };

    view.addEventListener('scroll', () => this.onScroll(), passive);

    view.addEventListener(
      'wheel',
      event => {
        // Ctrl + wheel is a pinch zoom. A sideways swipe on a trackpad always drifts a little up or down.
        if (event.ctrlKey) return;

        this.drifting = Math.abs(event.deltaY) <= Math.abs(event.deltaX);
        if (this.drifting) return;

        const down = event.deltaY > 0;
        if (scrollsInside(view, event.target, down)) return;

        if (down) this.lookAhead();
        else this.lookBack();
      },
      passive,
    );

    // Also a mouse on the scrollbar.
    view.addEventListener('pointerdown', () => (this.drifting = false), passive);

    let start = { x: 0, y: 0 };
    let touchY = 0;
    view.addEventListener(
      'touchstart',
      event => {
        const { clientX, clientY } = event.touches[0];
        start = { x: clientX, y: clientY };
        touchY = clientY;
      },
      passive,
    );
    view.addEventListener(
      'touchmove',
      event => {
        const { clientX, clientY } = event.touches[0];
        // A finger that moves down brings earlier content into view.
        const moved = clientY - touchY;
        touchY = clientY;

        const sideways = Math.abs(clientX - start.x) > Math.abs(clientY - start.y);
        if (moved === 0 || sideways || scrollsInside(view, event.target, moved < 0)) return;

        if (moved > 0) this.lookBack();
        else this.lookAhead();
      },
      passive,
    );

    view.addEventListener(
      'keydown',
      event => {
        this.drifting = false;

        if (event.target instanceof HTMLElement && event.target.closest('input, textarea, [contenteditable]')) return;

        if (['ArrowUp', 'PageUp', 'Home'].includes(event.key)) this.lookBack();
        else if (['ArrowDown', 'PageDown', 'End'].includes(event.key)) this.lookAhead();
      },
      { signal },
    );

    // Capture: a control may stop the event, and it has to stop following before the block changes its height.
    content.addEventListener(
      'click',
      event => {
        if (event.target instanceof Element && event.target.closest(TOGGLE_SELECTOR)) this.lookBack();
      },
      { capture: true, signal },
    );

    document.addEventListener(
      'selectionchange',
      () => {
        const selection = document.getSelection();

        if (selection && !selection.isCollapsed && content.contains(selection.anchorNode)) this.lookBack();
      },
      { signal },
    );
  }
}
