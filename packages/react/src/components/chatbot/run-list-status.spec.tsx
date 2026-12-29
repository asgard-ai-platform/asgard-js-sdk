// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { reduceSubagents, reduceTaskEvents, SubagentEvent, TaskToolEvent } from '@asgard-js/core';
import type { Locale } from '../../i18n';
import { SubagentList } from './subagent-list';
import { TaskList } from './task-list';

/**
 * BUG-018 (sdk-pm#161) — the backend sends `deleted` for a task and `stopped` for a subagent. Neither was a
 * known state, so a deleted task looked like one to do, a stopped subagent looked finished, and both icons
 * announced a raw i18n key. These render the lists from the reducers' output, which is where it is fixed.
 */

const create = (id: string): TaskToolEvent => ({
  toolName: 'TaskCreate',
  parameter: { subject: `task ${id}` },
  sidecar: { task: { id } },
});

const update = (id: string, to: string): TaskToolEvent => ({
  toolName: 'TaskUpdate',
  parameter: { taskId: id },
  sidecar: { statusChange: { to } },
});

const TWO_DONE_ONE_LEFT = [create('1'), create('2'), create('3'), update('1', 'completed'), update('2', 'completed')];

const subagent = (status: Extract<SubagentEvent, { kind: 'subagentComplete' }>['status']): SubagentEvent[] => [
  { kind: 'agentStart', toolUseId: 'X', description: 'wait' },
  { kind: 'subagentComplete', parentToolUseId: 'X', status },
];

afterEach(cleanup);

describe('sdk-pm#161 — task list', () => {
  it('R2: leaves out a deleted task and shows the all-done style', () => {
    const { container } = render(<TaskList tasks={reduceTaskEvents([...TWO_DONE_ONE_LEFT, update('3', 'deleted')])} />);

    expect(screen.queryByText('task 3')).toBeNull();
    expect(screen.getByText('2/2')).toBeTruthy();
    expect(container.querySelector('[class*="header__icon--done"]')).toBeTruthy();
  });

  it('R2: does not render once every task is deleted', () => {
    const tasks = reduceTaskEvents([...TWO_DONE_ONE_LEFT, ...['1', '2', '3'].map(id => update(id, 'deleted'))]);
    const { container } = render(<TaskList tasks={tasks} />);

    expect(container.innerHTML).toBe('');
  });

  it('R3: keeps a task in any other unknown state, drawn neutrally', () => {
    const { container } = render(
      <TaskList tasks={reduceTaskEvents([...TWO_DONE_ONE_LEFT, update('3', 'cancelled')])} />,
    );

    expect(screen.getByText('task 3')).toBeTruthy();
    expect(screen.getByText('2/3')).toBeTruthy();
    expect(container.querySelectorAll('[class*="glyph--pending"]')).toHaveLength(1);
  });
});

describe('sdk-pm#161 — subagent list', () => {
  it.each<[Locale, string]>([
    ['zh-TW', '已取消'],
    ['en-US', 'Cancelled'],
    ['ja-JP', 'キャンセル'],
  ])('R5: a stopped subagent reads as cancelled and counts as finished (%s)', (locale, name) => {
    const { container } = render(<SubagentList subagents={reduceSubagents(subagent('stopped'))} locale={locale} />);

    expect(screen.getByText('1/1')).toBeTruthy();

    // The list folds itself up once nothing is running.
    fireEvent.click(container.querySelector('button') as HTMLButtonElement);

    expect(screen.getByRole('img', { name })).toBeTruthy();
    expect(container.querySelector('[class*="glyph--cancelled"]')).toBeTruthy();
    expect(container.querySelector('[class*="glyph--completed"]')).toBeNull();
  });
});
