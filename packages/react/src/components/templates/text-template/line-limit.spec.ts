import { describe, expect, it } from 'vitest';
import { limitLines } from './line-limit';

function lines(count: number, prefix = 'line'): string {
  return Array.from({ length: count }, (_, i) => `${prefix} ${i + 1}`).join('\n');
}

describe('limitLines (asgard-sdk-pm#145)', () => {
  it('returns the text untouched when it has no more lines than the limit', () => {
    const text = lines(3);

    expect(limitLines(text, 3)).toEqual({ text, hiddenLines: 0 });
    expect(limitLines(text, 10)).toEqual({ text, hiddenLines: 0 });
    expect(limitLines('', 3)).toEqual({ text: '', hiddenLines: 0 });
  });

  it('keeps the first lines and counts the rest', () => {
    expect(limitLines(lines(5), 2)).toEqual({ text: 'line 1\nline 2', hiddenLines: 3 });
  });

  it('cuts only at a line break, never inside a line', () => {
    const { text } = limitLines('第一行很長很長\n第二行\n第三行', 1);

    expect(text).toBe('第一行很長很長');
  });

  it('counts blank lines as lines, as the source text has them', () => {
    expect(limitLines('a\n\nb\n\nc', 3)).toEqual({ text: 'a\n\nb', hiddenLines: 2 });
  });

  it('does not report trailing line breaks as hidden lines', () => {
    const text = `${lines(3)}\n\n`;

    expect(limitLines(text, 3)).toEqual({ text, hiddenLines: 0 });
    expect(limitLines(text, 2)).toEqual({ text: 'line 1\nline 2', hiddenLines: 1 });
  });

  it('handles the issue-sized input (20,000 lines) in batches', () => {
    const text = lines(20_000, 'court。');

    expect(limitLines(text, 500).hiddenLines).toBe(19_500);
    expect(limitLines(text, 500).text.split('\n')).toHaveLength(500);
    expect(limitLines(text, 20_000)).toEqual({ text, hiddenLines: 0 });
  });
});
