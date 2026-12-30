// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThreadScroller } from './thread-scroller';

/**
 * F-042 / BUG-017 — the rules that decide who moves the thread. jsdom has no layout, so the messages here are boxes
 * with a height the test sets, stacked with no gap, and `layout()` plays the browser: it clamps the position and
 * then notifies the `ResizeObserver`. Pixel positions in real browsers are measured on the demo route instead.
 */

const VIEW_HEIGHT = 500;

let view: HTMLElement;
let content: HTMLElement;
let floor: HTMLElement;
let scroller: ThreadScroller;
let notifyResize: () => void;
let viewHeight: number;
let scrollTop: number;
let reducedMotion: boolean;
const onFollowingChange = vi.fn();
const onAwayChange = vi.fn();

const heights = new WeakMap<Element, number>();
const heightOf = (element: Element): number =>
  element === content
    ? Array.from(content.children).reduce((sum, child) => sum + heightOf(child), 0)
    : heights.get(element) ?? 0;
const rect = (top: number, height: number): DOMRect => ({ top, height, bottom: top + height } as DOMRect);
const range = (): number => {
  const floorEnd = floor.style.display === 'block' ? parseFloat(floor.style.top) + 1 : 0;

  return Math.max(0, Math.max(heightOf(content), floorEnd) - viewHeight);
};

function message(height: number): HTMLElement {
  const element = document.createElement('div');
  heights.set(element, height);
  Object.defineProperty(element, 'offsetHeight', { get: () => heightOf(element) });
  element.getBoundingClientRect = (): DOMRect => {
    const before = Array.from(content.children).slice(0, Array.from(content.children).indexOf(element));

    return rect(before.reduce((sum, child) => sum + heightOf(child), 0) - scrollTop, heightOf(element));
  };

  content.append(element);

  return element;
}

/** Let the mutation observer run, then lay out. */
async function layout(): Promise<void> {
  await Promise.resolve();
  scrollTop = Math.min(scrollTop, range());
  notifyResize();
}

async function grow(element: Element, height: number): Promise<void> {
  heights.set(element, height);
  await layout();
}

/** The browser moves the view and reports it. */
function scrollBy(delta: number): void {
  scrollTop = Math.max(0, Math.min(range(), scrollTop + delta));
  view.dispatchEvent(new Event('scroll'));
}

const end = (): number => heightOf(content) - viewHeight;
const finishAnimation = (): void => void vi.advanceTimersByTime(400);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  viewHeight = VIEW_HEIGHT;
  scrollTop = 0;
  reducedMotion = false;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();
      disconnect = vi.fn();

      constructor(callback: () => void) {
        notifyResize = callback;
      }
    },
  );
  vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }));

  view = document.createElement('div');
  content = document.createElement('div');
  floor = document.createElement('div');
  view.append(content, floor);
  document.body.append(view);

  Object.defineProperties(view, {
    clientHeight: { get: () => viewHeight },
    scrollHeight: { get: () => range() + viewHeight },
    scrollTop: { get: () => scrollTop, set: (top: number) => (scrollTop = Math.max(0, Math.min(range(), top))) },
  });
  view.getBoundingClientRect = (): DOMRect => rect(0, viewHeight);
  content.getBoundingClientRect = (): DOMRect => rect(-scrollTop, heightOf(content));

  scroller = new ThreadScroller({ view, content, floor }, { onFollowingChange, onAwayChange });
});

afterEach(() => {
  scroller.destroy();
  view.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

/** A conversation with one turn, and a message that was just sent. */
async function sendSecond(height = 40): Promise<{ sent: HTMLElement; reply: HTMLElement }> {
  message(2000);
  await layout();
  scroller.endHistory();
  const sent = message(height);
  scroller.pin({ first: sent, last: sent }, false);
  await layout();
  finishAnimation();

  return { sent, reply: message(0) };
}

describe('entering a conversation', () => {
  it('stays at the end while the history arrives, shrinks and grows', async () => {
    const card = message(900);
    await layout();
    expect(scrollTop).toBe(end());

    message(1900);
    await grow(card, 60);
    expect(scrollTop).toBe(end());

    const canvas = message(120);
    await grow(canvas, 520);
    expect(scrollTop).toBe(end());
    expect(onFollowingChange).not.toHaveBeenCalled();
    expect(onAwayChange).not.toHaveBeenCalled();
  });

  it('does not pull the view back once the user looked back', async () => {
    const last = message(2000);
    await layout();

    scrollBy(-300);
    await grow(last, 2600);

    expect(scrollTop).toBe(1200);
    expect(onFollowingChange.mock.calls).toEqual([[false]]);
    expect(onAwayChange).toHaveBeenLastCalledWith(true);
  });

  it('does not take a position the browser clamped for the user looking back', async () => {
    const last = message(2000);
    await layout();

    // A script measured the thread before the frame, so the clamp and its scroll event come before the observer.
    heights.set(last, 1700);
    scrollBy(-300);
    await layout();
    await grow(last, 1900);

    expect(scrollTop).toBe(end());
    expect(onFollowingChange).not.toHaveBeenCalled();
  });

  it('does not take a view that got taller for the user looking back', async () => {
    message(2000);
    await layout();

    // Safari, when a hidden thread is shown again: the input is not at its full height yet, so the view is taller for
    // a moment. That pulls the view up, and the scroll event comes before the `ResizeObserver`.
    viewHeight += 4;
    scrollBy(0);
    viewHeight -= 4;
    await layout();

    expect(scrollTop).toBe(end());
    expect(onFollowingChange).not.toHaveBeenCalled();
  });

  it('survives being hidden and shown again', async () => {
    message(2000);
    await layout();

    viewHeight = 0;
    scrollTop = 0;
    view.dispatchEvent(new Event('scroll'));
    notifyResize();
    viewHeight = VIEW_HEIGHT;
    await layout();

    expect(scrollTop).toBe(end());
    expect(onFollowingChange).not.toHaveBeenCalled();
  });
});

describe('after a send', () => {
  it('leaves the first message of a conversation where it is', async () => {
    message(60);
    const sent = message(40);
    scroller.pin({ first: sent, last: sent }, true);
    const reply = message(0);

    await grow(reply, 1500);
    finishAnimation();

    expect(scrollTop).toBe(0);
    expect(onFollowingChange.mock.calls).toEqual([[false]]);
  });

  it('pins the first message when a long welcome pushed it out of view', async () => {
    message(900);
    await layout();
    const sent = message(40);
    scroller.pin({ first: sent, last: sent }, true);
    finishAnimation();

    expect(scrollTop).toBe(900 - 24);
  });

  it('puts a later message 24px below the top and keeps it there', async () => {
    const { reply } = await sendSecond();
    expect(scrollTop).toBe(2000 - 24);

    await grow(reply, 1500);
    await grow(reply, 100);

    expect(scrollTop).toBe(2000 - 24);
  });

  it('shows only the end of a message that does not fit', async () => {
    await sendSecond(700);

    expect(scrollTop).toBe(2000 + 700 - 96);
  });

  it('does not move when the view gets shorter, as when a phone shows its keyboard', async () => {
    await sendSecond(300);
    expect(scrollTop).toBe(2000 - 24);

    viewHeight = 200;
    await layout();

    expect(scrollTop).toBe(2000 - 24);
  });

  it('pins a message that was sent while the thread was hidden once it is shown', async () => {
    message(2000);
    await layout();
    viewHeight = 0;
    const sent = message(40);
    scroller.pin({ first: sent, last: sent }, false);
    finishAnimation();
    viewHeight = VIEW_HEIGHT;
    await layout();

    expect(sent.getBoundingClientRect().top).toBe(24);
  });

  it('goes there at once with reduced motion', async () => {
    reducedMotion = true;
    message(2000);
    await layout();
    const sent = message(40);
    scroller.pin({ first: sent, last: sent }, false);

    expect(scrollTop).toBe(2000 - 24);
  });

  it('keeps the message in place when something above it collapses', async () => {
    const card = message(900);
    await layout();
    const sent = message(40);
    scroller.pin({ first: sent, last: sent }, false);
    finishAnimation();

    await grow(card, 60);

    expect(sent.getBoundingClientRect().top).toBe(24);
  });

  it('asks for the button only once the reply outgrows the view, not on the way up', async () => {
    const { reply } = await sendSecond();
    expect(onAwayChange).not.toHaveBeenCalled();

    await grow(reply, 480);
    expect(onAwayChange).not.toHaveBeenCalled();

    await grow(reply, 700);
    expect(onAwayChange.mock.calls).toEqual([[true]]);
  });

  it('does not follow when the user reaches the bottom of a reply that still fits', async () => {
    const { reply } = await sendSecond();
    await grow(reply, 100);

    scrollBy(-50);
    scrollBy(50);
    await grow(reply, 1500);

    expect(scrollTop).toBe(2000 - 24);
    expect(onFollowingChange).not.toHaveBeenCalledWith(true);
  });

  it('follows once the user scrolls to the end of a reply that outgrew the view', async () => {
    const { reply } = await sendSecond();
    await grow(reply, 900);

    scrollBy(end() - scrollTop - 40);
    await grow(reply, 1500);

    expect(scrollTop).toBe(end());
    expect(onFollowingChange).toHaveBeenLastCalledWith(true);
  });
});

describe('following after "jump to latest"', () => {
  async function jump(): Promise<{ sent: HTMLElement; reply: HTMLElement }> {
    const turn = await sendSecond();
    await grow(turn.reply, 900);
    scroller.jumpToLatest();
    await grow(turn.reply, 1000);
    finishAnimation();

    return turn;
  }

  it('reaches the end as it is by then, and hides the button right away', async () => {
    const { reply } = await sendSecond();
    await grow(reply, 900);
    scroller.jumpToLatest();
    expect(onAwayChange).toHaveBeenLastCalledWith(false);

    await grow(reply, 1000);
    finishAnimation();
    expect(scrollTop).toBe(end());

    await grow(reply, 1400);
    expect(scrollTop).toBe(end());
    expect(onAwayChange).toHaveBeenLastCalledWith(false);
  });

  it.each<[string, () => void]>([
    ['the wheel goes up', (): void => void view.dispatchEvent(new WheelEvent('wheel', { deltaY: -10 }))],
    ['ArrowUp', (): void => void view.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }))],
    ['PageUp', (): void => void view.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp' }))],
    ['Home', (): void => void view.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }))],
    ['the scrollbar moves up', (): void => scrollBy(-20)],
  ])('stops when %s', async (_, act) => {
    const { reply } = await jump();
    const before = scrollTop;

    act();
    const after = scrollTop;
    await grow(reply, 2000);

    expect(after).toBeLessThanOrEqual(before);
    expect(scrollTop).toBe(after);
    expect(onFollowingChange).toHaveBeenLastCalledWith(false);
  });

  it('stops when a finger drags the content down, not up', async () => {
    await jump();
    const touch = (type: string, clientY: number): void => {
      view.dispatchEvent(Object.assign(new Event(type), { touches: [{ clientY }] }));
    };

    touch('touchstart', 300);
    touch('touchmove', 280);
    expect(onFollowingChange).toHaveBeenLastCalledWith(true);

    touch('touchmove', 290);
    expect(onFollowingChange).toHaveBeenLastCalledWith(false);
  });

  it('keeps following when the wheel or a finger moves sideways, with a little drift upwards', async () => {
    const { reply } = await jump();
    const touch = (type: string, clientX: number, clientY: number): void => {
      view.dispatchEvent(Object.assign(new Event(type), { touches: [{ clientX, clientY }] }));
    };

    view.dispatchEvent(new WheelEvent('wheel', { deltaX: 40, deltaY: -3 }));
    // The browser applies the drift too.
    scrollBy(-3);
    touch('touchstart', 200, 300);
    touch('touchmove', 160, 303);
    await grow(reply, 2000);

    expect(onFollowingChange).toHaveBeenLastCalledWith(true);
    expect(scrollTop).toBe(end());
  });

  it('stops when a sideways wheel has drifted well away from the end, or something else moves the view next', async () => {
    const sideways = (): void => void view.dispatchEvent(new WheelEvent('wheel', { deltaX: 40, deltaY: -30 }));
    await jump();
    sideways();
    scrollBy(-30);
    expect(onFollowingChange).toHaveBeenLastCalledWith(true);
    sideways();
    scrollBy(-30);
    expect(onFollowingChange).toHaveBeenLastCalledWith(false);

    scroller.jumpToLatest('instant');
    sideways();
    view.dispatchEvent(new Event('pointerdown'));
    scrollBy(-20);
    expect(onFollowingChange).toHaveBeenLastCalledWith(false);
  });

  it('keeps following while a scroll box inside a message takes the wheel, and stops once that box is at its top', async () => {
    const { reply } = await jump();
    const box = document.createElement('pre');
    const code = document.createElement('code');
    box.style.overflowY = 'auto';
    Object.defineProperties(box, { clientHeight: { value: 200 }, scrollHeight: { value: 800 } });
    box.scrollTop = 300;
    box.append(code);
    reply.append(box);
    const wheelUp = (): void => void code.dispatchEvent(new WheelEvent('wheel', { deltaY: -10, bubbles: true }));

    wheelUp();
    expect(onFollowingChange).toHaveBeenLastCalledWith(true);

    box.scrollTop = 0;
    wheelUp();
    expect(onFollowingChange).toHaveBeenLastCalledWith(false);
  });

  it.each([
    ['a block that expands', { 'aria-expanded': 'false' }, false],
    ['a tool step', { 'data-thread-toggle': '' }, false],
    ['a popup menu', { 'aria-expanded': 'false', 'aria-haspopup': 'menu' }, true],
  ])('on a click on %s', async (_, attributes, stillFollowing) => {
    const { reply } = await jump();
    const button = document.createElement('button');
    Object.entries(attributes).forEach(([name, value]) => button.setAttribute(name, value));
    reply.append(button);

    button.click();

    expect(onFollowingChange).toHaveBeenLastCalledWith(stillFollowing);
  });

  it('stops when the user selects text in the thread', async () => {
    const { sent } = await jump();
    sent.textContent = 'some text';

    document.getSelection()?.selectAllChildren(sent);
    document.dispatchEvent(new Event('selectionchange'));

    expect(onFollowingChange).toHaveBeenLastCalledWith(false);
  });

  it('goes up to the end of a short reply, at once if asked, and still follows', async () => {
    const { reply } = await sendSecond();
    await grow(reply, 60);
    expect(scrollTop).toBeGreaterThan(end());

    scroller.jumpToLatest('instant');
    expect(scrollTop).toBe(end());
    view.dispatchEvent(new Event('scroll'));

    await grow(reply, 900);
    expect(scrollTop).toBe(end());
    expect(onFollowingChange).toHaveBeenLastCalledWith(true);
  });

  it('ends with the next send', async () => {
    await jump();
    const next = message(40);
    scroller.pin({ first: next, last: next }, false);
    finishAnimation();

    expect(next.getBoundingClientRect().top).toBe(24);
    expect(onFollowingChange).toHaveBeenLastCalledWith(false);
  });

  it('goes to the top of a block that is taller than the view, and stops', async () => {
    await jump();

    const card = message(900);
    await layout();
    finishAnimation();
    message(60);
    await layout();

    expect(card.getBoundingClientRect().top).toBe(24);
    expect(onFollowingChange).toHaveBeenLastCalledWith(false);
    expect(onAwayChange).toHaveBeenLastCalledWith(true);
  });

  it('follows a block that fits', async () => {
    await jump();

    message(400);
    await layout();

    expect(scrollTop).toBe(end());
  });

  it('does not take a reply that is redrawn at the same height for a new block', async () => {
    const { reply } = await jump();
    const height = heightOf(reply);

    reply.remove();
    message(height + 10);
    await layout();

    expect(scrollTop).toBe(end());
    expect(onFollowingChange).toHaveBeenLastCalledWith(true);
  });
});

describe('blocks in the history', () => {
  it('are not gone to, even when they are drawn after the history has ended', async () => {
    message(300);
    const old = message(20);
    await layout();
    scroller.endHistory();

    const table = document.createElement('div');
    Object.defineProperty(table, 'offsetHeight', { value: 1500 });
    old.append(table);
    await grow(old, 1520);

    expect(scrollTop).toBe(end());
    expect(onFollowingChange).not.toHaveBeenCalled();
  });
});

describe('an emptied conversation', () => {
  it('starts over: following, with no range left below', async () => {
    await sendSecond();

    content.replaceChildren();
    scroller.reset();
    await layout();
    message(1200);
    await layout();

    expect(floor.style.display).toBe('none');
    expect(scrollTop).toBe(end());
    expect(onFollowingChange).toHaveBeenLastCalledWith(true);
  });
});
