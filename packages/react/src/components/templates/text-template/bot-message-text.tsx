import { CSSProperties, ReactNode, useId, useMemo, useState } from 'react';
import clsx from 'clsx';
import classes from './text-template.module.scss';
import { useAsgardThemeContext } from '../../../context/asgard-theme-context';
import { useAsgardTemplateContext } from '../../../context/asgard-template-context';
import { useAsgardContext } from '../../../context/asgard-service-context';
import { t } from '../../../i18n';
import { LINE_BATCH, limitLines } from './line-limit';
import { StreamdownClient } from './streamdown-client';
import { holdBackPendingMarker, splitNeedsInput, type NeedsInputSegment } from './needs-input';
import { NeedsInputCallout } from './needs-input-callout';

export interface BotMessageTextProps {
  children: string;
  /** Appended to the built-in classes — use it to add layout (width, margin) without losing the theming. */
  className?: string;
  /**
   * The text is still streaming. A last line that could still turn into a `[NEEDS_INPUT]:` marker is held
   * back until it settles, so the raw marker never flashes on screen before it becomes a callout.
   */
  streaming?: boolean;
  /**
   * A user message already follows this bot message, so a `[NEEDS_INPUT]:` callout shows its "replied"
   * state. Omitted means not replied yet.
   */
  answered?: boolean;
}

/**
 * Keeps the first `LINE_BATCH` lines of callout text. Callouts below the cut are drawn before their lines are
 * revealed, so without a limit a broken message that repeats the marker thousands of times would block the main
 * thread again. The rest stays hidden and appears as "show more" moves the cut down.
 */
function limitCallouts(callouts: NeedsInputSegment[]): NeedsInputSegment[] {
  const kept: NeedsInputSegment[] = [];
  let linesLeft = LINE_BATCH;

  for (const callout of callouts) {
    if (linesLeft <= 0) break;

    const { text } = limitLines(callout.text, linesLeft);

    kept.push({ ...callout, text });
    linesLeft -= text.split('\n').length;
  }

  return kept;
}

/**
 * The bot message text content — the chrome-free `.text--bot` wrapper around the streaming/markdown renderer,
 * without the surrounding `TemplateBox`, `Avatar`, or `Time`. Exported so a consumer can compose a custom
 * bot message row (e.g. via `renderMessageContent` + `TemplateBox` / `TemplateBoxContent`) without
 * re-implementing the markdown styling.
 *
 * It fills its container and intentionally has no bubble background, padding, or rounded corners.
 *
 * A `[NEEDS_INPUT]:` line (F-041) is drawn as a callout in place of the raw line. Splitting happens here
 * rather than in `TextTemplate` so a consumer-composed row gets the callout too.
 *
 * A finished message longer than `LINE_BATCH` lines renders that many lines plus a "show more" button that adds
 * the next batch (asgard-sdk-pm#145): drawing tens of thousands of sibling paragraphs at once blocks the main
 * thread for seconds. A streaming message is never cut. A `[NEEDS_INPUT]:` line in the hidden part is
 * drawn as a callout below the button until it is revealed (asgard-sdk-pm#148), so the reader knows the agent is
 * waiting without having to expand the message. "Show more" first stops the thread from following the latest message:
 * otherwise, with the thread at the bottom, the growth would scroll the newly shown lines out of view.
 */
export function BotMessageText({
  children,
  className,
  streaming = false,
  answered = false,
}: BotMessageTextProps): ReactNode {
  const theme = useAsgardThemeContext();
  const { locale = 'en-US' } = useAsgardTemplateContext();
  const { setFollowingLatest } = useAsgardContext();
  const [visibleLines, setVisibleLines] = useState<number>(LINE_BATCH);
  const textId = useId();

  const style: CSSProperties = {
    color: theme?.botMessage?.color,
  };

  const { text, hiddenLines } = useMemo(
    () => (streaming ? { text: children, hiddenLines: 0 } : limitLines(children, visibleLines)),
    [children, streaming, visibleLines],
  );
  const segments = useMemo(() => splitNeedsInput(text, { streaming }), [text, streaming]);
  // Read from the whole message, not from the hidden part alone: a code block that opened in the shown lines
  // still covers a marker below the cut.
  const hiddenCallouts = useMemo(
    () =>
      hiddenLines > 0
        ? limitCallouts(
            splitNeedsInput(children, { fromLine: visibleLines }).filter(segment => segment.kind === 'needs-input'),
          )
        : [],
    [children, hiddenLines, visibleLines],
  );
  const hasCallout = segments.some(segment => segment.kind === 'needs-input');

  // Both branches render a keyed array: when a callout first appears mid-stream, the leading markdown keeps
  // key 0 and its already-loaded `StreamdownClient` is not remounted (which would flash unrendered text).
  const content = hasCallout
    ? segments.map((segment, index) =>
        segment.kind === 'markdown' ? (
          <StreamdownClient key={index}>{segment.text}</StreamdownClient>
        ) : (
          <NeedsInputCallout key={index} text={segment.text} answered={answered} />
        ),
      )
    : [<StreamdownClient key={0}>{streaming ? holdBackPendingMarker(text) : text}</StreamdownClient>];

  return (
    <div
      // Only a cut message gets an id, so a message that fits keeps its exact previous markup.
      id={hiddenLines > 0 ? textId : undefined}
      className={clsx(
        classes.text,
        classes['text--bot'],
        (hasCallout || hiddenCallouts.length > 0) && classes['text--segmented'],
        className,
      )}
      style={style}
    >
      {content}
      {hiddenLines > 0 && (
        <button
          type="button"
          className={classes.text__more}
          onClick={() => {
            setFollowingLatest(false);
            setVisibleLines(prev => prev + LINE_BATCH);
          }}
          aria-expanded={false}
          aria-controls={textId}
        >
          {t(locale, 'message.showMore', { n: hiddenLines.toLocaleString(locale) })}
        </button>
      )}
      {hiddenCallouts.map((segment, index) => (
        <NeedsInputCallout key={`hidden-${index}`} text={segment.text} answered={answered} />
      ))}
    </div>
  );
}
