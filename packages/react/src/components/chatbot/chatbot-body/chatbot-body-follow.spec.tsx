// @vitest-environment jsdom
import { ReactNode, RefObject, createRef } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AsgardServiceContext, useAsgardContext } from '../../../context/asgard-service-context';
import { ChatbotBody } from './chatbot-body';

// jsdom has no layout: the scroll box gets a fixed client height and a scroll height the test controls, and
// each test sets `scrollTop` itself before it fires the scroll event the browser would send.
const CLIENT_HEIGHT = 500;

interface Harness {
  setFollowingLatest: ReturnType<typeof vi.fn>;
  scrollTo: (scrollTop: number, scrollHeight?: number) => void;
}

function Provide(props: {
  spy: (value: boolean) => void;
  scrollRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}): ReactNode {
  const value = useAsgardContext();

  return (
    <AsgardServiceContext.Provider
      value={{ ...value, setFollowingLatest: props.spy, scrollContainerRef: props.scrollRef }}
    >
      {props.children}
    </AsgardServiceContext.Provider>
  );
}

function mountBody(start: { scrollTop: number; scrollHeight: number }): Harness {
  let scrollHeight = start.scrollHeight;
  const setFollowingLatest = vi.fn();
  const scrollRef = createRef<HTMLDivElement>();

  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => scrollHeight);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => CLIENT_HEIGHT);

  render(
    <Provide spy={setFollowingLatest} scrollRef={scrollRef}>
      <ChatbotBody />
    </Provide>,
  );

  const scroller = scrollRef.current as HTMLDivElement;

  return {
    setFollowingLatest,
    scrollTo: (scrollTop, nextScrollHeight): void => {
      if (nextScrollHeight !== undefined) scrollHeight = nextScrollHeight;

      scroller.scrollTop = scrollTop;
      fireEvent.scroll(scroller);
    },
  };
}

describe('ChatbotBody — when the thread follows the latest message (asgard-sdk-pm#145)', () => {
  // ChatbotBody watches its content to follow new lines; jsdom has no ResizeObserver.
  beforeAll(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {
          return undefined;
        }
        unobserve(): void {
          return undefined;
        }
        disconnect(): void {
          return undefined;
        }
      },
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('stops following when the view is more than 50px from the bottom', () => {
    const body = mountBody({ scrollTop: 0, scrollHeight: 2000 });

    body.scrollTo(1000);

    expect(body.setFollowingLatest).toHaveBeenLastCalledWith(false);
  });

  it('follows again when the user scrolls down to the bottom', () => {
    const body = mountBody({ scrollTop: 0, scrollHeight: 2000 });

    body.scrollTo(1000);
    body.scrollTo(1480);

    expect(body.setFollowingLatest).toHaveBeenLastCalledWith(true);
  });

  it('does not follow again when the content shrinks and the browser clamps the view to the bottom', () => {
    const body = mountBody({ scrollTop: 0, scrollHeight: 2000 });

    body.scrollTo(1500);
    body.setFollowingLatest.mockClear();
    // "Show more" removes its button before the new lines are painted: 22px shorter, scrollTop clamped up.
    body.scrollTo(1478, 1978);

    expect(body.setFollowingLatest).not.toHaveBeenCalledWith(true);
  });
});
