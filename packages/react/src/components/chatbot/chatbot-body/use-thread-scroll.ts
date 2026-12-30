import { RefObject, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { ConversationMessage, RunKind } from '@asgard-js/core';
import { useAsgardContext } from '../../../context/asgard-service-context';
import { hasUserContent } from '../../../utils/has-user-content';
import { ThreadScroller } from './thread-scroller';

/** Only a run that is happening now leaves a message unfinished; the history holds finished ones. */
function isUnfinished(message: ConversationMessage): boolean {
  switch (message.type) {
    case 'bot':
      return message.isTyping;
    case 'tool-call':
      return !message.isComplete;
    case 'thinking':
      return message.isThinking;
    case 'canvas':
      return message.isDrawing;
    default:
      return false;
  }
}

/** Whether what arrives now is new. A rejoin of a running turn sends the history first, on the same connection. */
function isReceivingNew(kind: RunKind | null, messages: ConversationMessage[]): boolean {
  if (kind === null || kind === 'replay') return false;

  return kind !== 'restore' || messages.some(isUnfinished);
}

export interface UseThreadScrollReturn {
  contentRef: RefObject<HTMLDivElement | null>;
  floorRef: RefObject<HTMLDivElement | null>;
  /** Whether "jump to latest" belongs on screen. */
  showJumpToLatest: boolean;
  jumpToLatest: () => void;
}

/** Binds {@link ThreadScroller} to the conversation: which message was just sent, and what counts as history. */
export function useThreadScroll(): UseThreadScrollReturn {
  const {
    messages,
    runStatus,
    scrollContainerRef,
    userSendRef,
    jumpToLatestRef,
    isFollowingLatest,
    setFollowingLatest,
  } = useAsgardContext();
  const contentRef = useRef<HTMLDivElement>(null);
  const floorRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<ThreadScroller | null>(null);
  const lastElementRef = useRef<Element | null>(null);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);

  // Layout effects throughout: the position has to be right in the first frame that shows the new content.
  useLayoutEffect(() => {
    const view = scrollContainerRef.current;
    const content = contentRef.current;
    const floor = floorRef.current;
    if (!view || !content || !floor) return;

    const scroller = new ThreadScroller(
      { view, content, floor },
      { onFollowingChange: setFollowingLatest, onAwayChange: setShowJumpToLatest },
    );
    scrollerRef.current = scroller;
    jumpToLatestRef.current = (behavior): void => scroller.jumpToLatest(behavior);

    return (): void => {
      scroller.destroy();
      scrollerRef.current = null;
      jumpToLatestRef.current = null;
      // The context can outlive the thread (`authState` goes through `loading`). The next thread enters the
      // conversation anew, so it must not take over where this one stood.
      setFollowingLatest(true);
    };
  }, [scrollContainerRef, jumpToLatestRef, setFollowingLatest]);

  // The context setters are public, so a host (or "show more") can change this from outside.
  useLayoutEffect(() => {
    scrollerRef.current?.setFollowing(isFollowingLatest);
  }, [isFollowingLatest]);

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const content = contentRef.current;
    if (!scroller || !content) return;

    const previousLast = lastElementRef.current;
    lastElementRef.current = content.lastElementChild;

    const list = Array.from(messages?.values() ?? []);

    if (list.length === 0) {
      scroller.reset();

      return;
    }

    if (isReceivingNew(runStatus.kind, list)) scroller.endHistory();

    const newest = list[list.length - 1];

    if (userSendRef.current !== null && newest.type === 'user') {
      userSendRef.current = null;

      // Nothing on screen to pin (BUG-020).
      if (!hasUserContent(newest)) return;

      // One message can be several elements (images above the text): everything after the previous last one.
      const first = (previousLast?.isConnected && previousLast.nextElementSibling) || content.lastElementChild;
      const last = content.lastElementChild;

      if (first && last) scroller.pin({ first, last }, list.filter(hasUserContent).length === 1);
    }
  }, [messages, runStatus.kind, userSendRef]);

  const jumpToLatest = useCallback((): void => {
    // The button goes away; without this the focus would fall to the page and the arrow keys would do nothing here.
    scrollContainerRef.current?.focus({ preventScroll: true });
    scrollerRef.current?.jumpToLatest();
  }, [scrollContainerRef]);

  return { contentRef, floorRef, showJumpToLatest, jumpToLatest };
}
