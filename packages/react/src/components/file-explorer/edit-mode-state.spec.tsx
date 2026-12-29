// @vitest-environment jsdom
import { ReactNode, useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LaunchedSandbox } from '@asgard-js/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FileExplorerController, useFileExplorerController } from '../../hooks/use-file-explorer-controller';
import { t } from '../../i18n';
import { FsListResult } from './types';

/** TASK-009 — `controller.isEditing` says whether the open file is in edit mode, saved or not. */

// jsdom cannot type into CodeMirror; the real editor is checked in a browser.
vi.mock('./code-editor', () => ({
  CodeEditor: ({ value, onChange }: { value: string; onChange: (value: string) => void }): ReactNode => (
    <textarea aria-label="editor" value={value} onChange={e => onChange(e.target.value)} />
  ),
}));

const { FileExplorerPanel } = await import('./file-explorer-panel');

const SANDBOXES: LaunchedSandbox[] = [
  {
    sandboxName: 'sb-1',
    sandboxBlueprintName: 'bp',
    workingDirectory: '/work',
    editorServerEnabled: false,
    browserEnabled: false,
  },
];
const FILES = ['a.md', 'b.ts', 'pic.png'];

let controller: FileExplorerController;
const saveFile = vi.fn(async (): Promise<void> => undefined);
// Stable, as a real host keeps them: a new `readFile` makes the view read the file again.
const readFile = async (_: string, path: string): Promise<string> => `content of ${path}`;
const listDir = async (): Promise<FsListResult> => ({
  entries: FILES.map(name => ({ name, isDir: false, sizeBytes: 1, mtimeUnix: 0, mode: 420 })),
  truncated: false,
});

function Harness({ readOnly = false }: { readOnly?: boolean }): ReactNode {
  controller = useFileExplorerController();
  const [shown, setShown] = useState(true);

  return (
    <>
      <button onClick={() => setShown(false)}>unmount panel</button>
      {shown && (
        <FileExplorerPanel
          sandboxes={SANDBOXES}
          controller={controller}
          listDir={listDir}
          readFile={readFile}
          saveFile={readOnly ? undefined : saveFile}
        />
      )}
    </>
  );
}

const toEdit = t('en-US', 'fileExplorer.switchToEdit');
const toPreview = t('en-US', 'fileExplorer.switchToPreview');

/** Open a file the way a card does, and wait until its view is on screen. */
async function open(name: string): Promise<void> {
  act(() => controller.requestFile('sb-1', `/work/${name}`));
  await waitFor(() => expect(screen.getByTitle(t('en-US', 'fileExplorer.backToTree')).textContent).toBe(name));
}

async function edit(name: string): Promise<void> {
  await open(name);
  fireEvent.click(await screen.findByLabelText(toEdit));
}

afterEach(() => {
  cleanup();
  saveFile.mockClear();
});

describe('controller.isEditing', () => {
  it('is false in preview, and true in edit mode before anything is typed', async () => {
    render(<Harness />);
    await open('b.ts');
    expect(controller.isEditing).toBe(false);

    fireEvent.click(screen.getByLabelText(toEdit));

    expect(controller.isEditing).toBe(true);
    expect(controller.isEditingDirty).toBe(false);
  });

  it('stays true after an autosave, while isEditingDirty goes back to false', async () => {
    render(<Harness />);
    await edit('b.ts');

    fireEvent.change(await screen.findByLabelText('editor'), { target: { value: 'changed' } });
    expect(controller.isEditingDirty).toBe(true);

    await waitFor(() => expect(controller.isEditingDirty).toBe(false), { timeout: 2000 });
    expect(saveFile).toHaveBeenCalledTimes(1);
    expect(controller.isEditing).toBe(true);
  });

  it.each([
    ['switching to preview', (): boolean => fireEvent.click(screen.getByLabelText(toPreview))],
    ['closing the file', (): boolean => fireEvent.click(screen.getByTitle(t('en-US', 'fileExplorer.backToTree')))],
    ['unmounting the panel', (): boolean => fireEvent.click(screen.getByText('unmount panel'))],
  ])('goes back to false on %s', async (_, leave) => {
    render(<Harness />);
    await edit('b.ts');

    leave();

    expect(controller.isEditing).toBe(false);
  });

  it('matches the mode on screen when another file opens during an edit', async () => {
    render(<Harness />);
    await edit('b.ts');

    await open('pic.png');
    expect(screen.queryByLabelText(toPreview)).toBeNull();
    expect(controller.isEditing).toBe(false);

    await open('a.md');
    expect(controller.isEditing).toBe(screen.queryByLabelText(toPreview) !== null);
  });

  it('is false for a read-only source', async () => {
    render(<Harness readOnly />);
    await open('b.ts');

    expect(screen.queryByLabelText(toEdit)).toBeNull();
    expect(controller.isEditing).toBe(false);
  });
});
