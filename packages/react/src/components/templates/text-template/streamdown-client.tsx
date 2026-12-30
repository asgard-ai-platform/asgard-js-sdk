'use client';

import { ReactNode, useEffect, useSyncExternalStore } from 'react';
import remarkBreaks from 'remark-breaks';
import { withFileLinks } from './rehype-file-links';
import { streamdownComponents } from './streamdown-components';

// Load KaTeX CSS from CDN for math rendering
const KATEX_CSS_URL = 'https://cdn.jsdelivr.net/npm/katex@0.16.22/dist/katex.min.css';

function loadKatexCss(): void {
  if (typeof document === 'undefined') return;

  if (document.querySelector(`link[href="${KATEX_CSS_URL}"]`)) return;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = KATEX_CSS_URL;
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
}

interface StreamdownProps {
  children: string;
  components?: Record<string, unknown>;
  remarkPlugins?: unknown[];
  rehypePlugins?: unknown[];
}

interface StreamdownClientProps {
  children: string;
}

interface LoadedStreamdown {
  Component: React.ComponentType<StreamdownProps>;
  remarkPlugins: unknown[];
  rehypePlugins: unknown[];
}

type RendererState = LoadedStreamdown | 'loading' | 'failed';

// One renderer for every message. When each message loaded its own, a newly mounted one always had to show
// something else first (BUG-015).
let rendererState: RendererState = 'loading';
let pendingLoad: Promise<void> | null = null;
const listeners = new Set<() => void>();

function setRendererState(next: RendererState): void {
  rendererState = next;
  listeners.forEach(listener => listener());
}

/**
 * Starts loading the markdown renderer, so it is usually ready before the first reply arrives. Safe to call
 * repeatedly: it does nothing once loaded or while loading, and tries again after a failure.
 */
export function preloadStreamdown(): void {
  if (pendingLoad || typeof rendererState === 'object') return;

  pendingLoad = import('streamdown')
    .then(({ Streamdown, defaultRemarkPlugins, defaultRehypePlugins }) => {
      // Streamdown 的 remarkPlugins prop 會整組覆蓋掉預設外掛，所以必須把預設
      // 外掛（remark-gfm 表格、remark-math、remark-cjk-friendly…）spread 回來，
      // 再把 remark-breaks 接在最後。
      setRendererState({
        Component: Streamdown as unknown as React.ComponentType<StreamdownProps>,
        remarkPlugins: [...Object.values(defaultRemarkPlugins), remarkBreaks],
        // rehypePlugins 同樣整組覆蓋預設；withFileLinks 保留全部預設外掛，只讓 file:// 連結不被擋成 [blocked]。
        rehypePlugins: withFileLinks(defaultRehypePlugins),
      });
    })
    .catch(() => setRendererState('failed'))
    .finally(() => {
      pendingLoad = null;
    });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return (): void => {
    listeners.delete(listener);
  };
}

const getRendererState = (): RendererState => rendererState;
// Server markup cannot wait for the renderer, so it carries the plain text.
const getServerRendererState = (): RendererState => 'failed';

/**
 * Renders markdown. While the renderer loads it draws nothing, because raw markdown on screen reads as a
 * glitch. Plain text is only the fallback for a renderer that failed to load.
 */
export function StreamdownClient({ children }: StreamdownClientProps): ReactNode {
  const renderer = useSyncExternalStore(subscribe, getRendererState, getServerRendererState);

  useEffect(() => {
    loadKatexCss();
    preloadStreamdown();
  }, []);

  if (renderer === 'loading') return null;

  if (renderer === 'failed') return children;

  const { Component: StreamdownComponent, remarkPlugins, rehypePlugins } = renderer;

  return (
    <StreamdownComponent components={streamdownComponents} remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins}>
      {children}
    </StreamdownComponent>
  );
}
