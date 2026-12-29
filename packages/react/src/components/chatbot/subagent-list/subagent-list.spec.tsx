// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { Subagent, SubagentStatus } from '@asgard-js/core';
import { SubagentList } from './subagent-list';

// BUG-013 — jsdom does no layout, so the geometry is simulated: every row is ROW px tall and the list
// shows `listHeight` px of them. The height split between the two panels is CSS and is checked in a browser.
const ROW = 40;
let listHeight = 60;
let resizeCallbacks: ResizeObserverCallback[] = [];

function subagent(id: string, status: SubagentStatus, withTool = false): Subagent {
  return {
    parentToolUseId: id,
    description: id,
    status,
    tools: withTool ? [{ toolsetName: '', toolName: 'Bash', parameter: {}, status: 'running' }] : [],
  };
}

function rect(top: number, height: number): DOMRect {
  return { top, bottom: top + height, height } as DOMRect;
}

function getList(container: HTMLElement): HTMLElement {
  return container.querySelector('ul[data-scrollable]') as HTMLElement;
}

function resizeList(height: number): void {
  listHeight = height;
  act(() => resizeCallbacks.forEach(callback => callback([], {} as ResizeObserver)));
}

beforeEach(() => {
  listHeight = 60;
  resizeCallbacks = [];

  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly callback: ResizeObserverCallback) {
        resizeCallbacks.push(callback);
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect(): void {
        resizeCallbacks = resizeCallbacks.filter(callback => callback !== this.callback);
      }
    },
  );

  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const list = this.closest('ul[data-scrollable]');

    if (!list || this === list) return rect(0, listHeight);

    return rect(Array.from(list.children).indexOf(this) * ROW - list.scrollTop, ROW);
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('SubagentList — keeps the running subagent in view (BUG-013)', () => {
  const done = [subagent('a', 'completed'), subagent('b', 'completed'), subagent('c', 'completed')];

  it('scrolls to a running subagent listed below the completed ones', () => {
    const { container, rerender } = render(<SubagentList subagents={[subagent('a', 'running')]} />);

    expect(getList(container).scrollTop).toBe(0);

    rerender(<SubagentList subagents={[...done, subagent('d', 'running')]} />);

    // Row 4 spans 120–160px; the 60px list shows 100–160.
    expect(getList(container).scrollTop).toBe(100);
  });

  it('scrolls back up when the subagent still running is above the visible part', () => {
    const { container, rerender } = render(
      <SubagentList subagents={[subagent('a', 'running'), ...done.slice(1), subagent('d', 'running')]} />,
    );

    expect(getList(container).scrollTop).toBe(100);

    rerender(<SubagentList subagents={[subagent('a', 'running'), ...done.slice(1), subagent('d', 'completed')]} />);

    expect(getList(container).scrollTop).toBe(0);
  });

  it('scrolls again when the list becomes shorter, but not when it becomes taller', () => {
    const { container } = render(<SubagentList subagents={[...done, subagent('d', 'running')]} />);
    const list = getList(container);

    resizeList(50);
    expect(list.scrollTop).toBe(110);

    list.scrollTop = 0;
    resizeList(80);
    expect(list.scrollTop).toBe(0);
  });

  it('scrolls again when the running subagent gets its first tool line', () => {
    const { container, rerender } = render(<SubagentList subagents={[...done, subagent('d', 'running')]} />);
    const list = getList(container);

    list.scrollTop = 0;
    rerender(<SubagentList subagents={[...done, subagent('d', 'running', true)]} />);

    expect(list.scrollTop).toBe(100);
  });

  it('leaves a list the user has scrolled alone while the same subagent keeps running', () => {
    const { container, rerender } = render(<SubagentList subagents={[...done, subagent('d', 'running', true)]} />);
    const list = getList(container);

    list.scrollTop = 0;
    rerender(<SubagentList subagents={[...done, subagent('d', 'running', true)]} />);

    expect(list.scrollTop).toBe(0);
  });
});
