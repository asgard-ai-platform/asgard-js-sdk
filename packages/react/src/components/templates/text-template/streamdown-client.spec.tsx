// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** BUILD-105 / BUG-015 — raw markdown is a fallback for a renderer that cannot load, not a loading state. */

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  cleanup();
  vi.doUnmock('streamdown');
});

describe('StreamdownClient', () => {
  it('R1: shows nothing while the renderer loads, then the formatted text', async () => {
    const { StreamdownClient } = await import('./streamdown-client');
    const { container } = render(<StreamdownClient>{'# 標題'}</StreamdownClient>);

    expect(container.textContent).toBe('');
    expect((await screen.findByRole('heading')).textContent).toBe('標題');
  });

  it('R1: a later instance uses the loaded renderer in its first render', async () => {
    const { StreamdownClient } = await import('./streamdown-client');

    render(<StreamdownClient>{'# 一'}</StreamdownClient>);
    await screen.findByRole('heading', { name: '一' });

    const { container } = render(<StreamdownClient>{'# 二'}</StreamdownClient>);

    expect(container.firstElementChild).not.toBeNull();
    expect(container.textContent).not.toContain('#');
  });

  it('R2: shows the plain text when the renderer fails to load', async () => {
    vi.doMock('streamdown', () => {
      throw new Error('chunk failed');
    });

    const { StreamdownClient } = await import('./streamdown-client');

    render(<StreamdownClient>{'# 標題'}</StreamdownClient>);

    expect(await screen.findByText('# 標題')).toBeTruthy();
  });
});
