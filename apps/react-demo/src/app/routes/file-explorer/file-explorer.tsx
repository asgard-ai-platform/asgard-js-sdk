import { ReactNode, useMemo, useState } from 'react';
// Aliased: this route's own component is also called `FileExplorer`.
import {
  AsgardTemplateContextProvider,
  Chatbot,
  FileExplorer as FileExplorerParts,
  FileExplorerPanel,
  FsProviders,
  FsSource,
  createSandboxFsProviders,
  useFileExplorerController,
  type Locale,
} from '@asgard-js/react';
import '@asgard-js/react/style';
import { AsgardServiceClient, HttpError, LaunchedSandbox, SandboxFsListResult } from '@asgard-js/core';
import { DemoWrapper } from '../../components/demo-wrapper';

const MOCK_ENDPOINT = `${typeof window !== 'undefined' ? window.location.origin : ''}/mock-asgard`;

/**
 * Verification route for the F-021 File Explorer side panel.
 *
 * Cycle 1: the live-sandbox dropdown, the lazy tree (workingDirectory root), FileView markdown preview ↔
 * textarea edit + save (dirty dot), and the open-file intent. Cycle 2: the mutation toolbar + right-click
 * context menu + copy/cut/paste clipboard (standalone panel over a mutable in-memory fs), and the empty-state
 * Nudge (built-in Chatbot on an empty-sandbox channel; clicking Nudge fills the dropdown via the mock).
 */
const SANDBOXES: LaunchedSandbox[] = [
  {
    sandboxName: 'sbx-demo',
    sandboxBlueprintName: 'demo-workspace',
    workingDirectory: '/home/user/project',
    editorServerEnabled: true,
    browserEnabled: false,
  },
];

// The chatbot theme defaults to a 375px-wide mobile shell, which leaves the built-in aside (flex 0 0 20rem,
// max-width 60%) too cramped to inspect. Widen it the same way the all-features-wide route does.
const WIDE_CHATBOT_THEME = { chatbot: { width: '100%', height: '100%' } };

/**
 * A source that is not a sandbox: one fixed root, always present, nothing to pick between. Stands in for a
 * host like Sindri's directory file page, which has no conversation and no sandbox at all.
 */
const FIXED_SOURCE: FsSource = {
  id: 'sbx-demo',
  label: 'fixed-source',
  rootPath: '/home/user/project',
};

/**
 * Issue #476 — one writable and one read-only source over the same in-memory fs, the shape of Heimdall's
 * ed-chat asset panel (a writable workspace next to a `readOnly: true` mount).
 */
const WRITABLE_SOURCE: FsSource = { id: 'rw-demo', label: 'workspace（可寫）', rootPath: '/home/user/project' };
const READ_ONLY_SOURCE: FsSource = { id: 'ro-demo', label: 'content（唯讀）', rootPath: '/home/user/project/out' };

/**
 * The host side of a read-only source: hand the explorer a provider set without the writes while that source
 * is active. Nothing else is configured — the explorer reads "read-only" off the missing providers.
 */
function ReadOnlySourcePanel({
  controller,
  providers,
  sources = [WRITABLE_SOURCE, READ_ONLY_SOURCE],
}: {
  controller: ReturnType<typeof useFileExplorerController>;
  providers: FsProviders;
  sources?: FsSource[];
}): ReactNode {
  const readOnlyProviders = useMemo<FsProviders>(
    () => ({ listDir: providers.listDir, readFile: providers.readFile, download: providers.download }),
    [providers],
  );
  // The explorer falls back to the first source when the selected one is not listed, so pick the providers for
  // the source it actually shows — not the id the controller still remembers.
  const shown = sources.find(s => s.id === controller.activeSourceId) ?? sources[0];
  const active = shown?.id === READ_ONLY_SOURCE.id ? readOnlyProviders : providers;

  return (
    <FileExplorerParts.Provider sources={sources} controller={controller} providers={active}>
      <FileExplorerParts.Root>
        <FileExplorerParts.Header>
          <FileExplorerParts.HeaderRow>
            <FileExplorerParts.SourceSelect />
          </FileExplorerParts.HeaderRow>
          <FileExplorerParts.Cwd />
        </FileExplorerParts.Header>
        <FileExplorerParts.Workspace />
      </FileExplorerParts.Root>
    </FileExplorerParts.Provider>
  );
}

interface MemEntry {
  name: string;
  isDir: boolean;
  sizeBytes: number;
}

const DIRS: Record<string, MemEntry[]> = {
  '/home/user/project': [
    { name: 'out', isDir: true, sizeBytes: 0 },
    { name: 'src', isDir: true, sizeBytes: 0 },
    { name: 'README.md', isDir: false, sizeBytes: 92 },
    { name: 'article.md', isDir: false, sizeBytes: 96 },
    { name: 'SKILL.md', isDir: false, sizeBytes: 220 },
    { name: 'notes.txt', isDir: false, sizeBytes: 34 },
  ],
  '/home/user/project/src': [
    { name: 'index.ts', isDir: false, sizeBytes: 48 },
    { name: 'app.tsx', isDir: false, sizeBytes: 60 },
  ],
  // F-034 — two levels below the root, so a folder reveal has an ancestor to unfold as well as the target.
  '/home/user/project/out': [
    { name: 'archive', isDir: true, sizeBytes: 0 },
    { name: 'manifest.json', isDir: false, sizeBytes: 51 },
  ],
  '/home/user/project/out/archive': [
    { name: 'chapter-1.md', isDir: false, sizeBytes: 28 },
    { name: 'chapter-2.md', isDir: false, sizeBytes: 28 },
  ],
};

const FILES: Record<string, string> = {
  '/home/user/project/out/manifest.json': '{ "generated": 2, "format": "markdown" }\n',
  '/home/user/project/out/archive/chapter-1.md': '# 第一章\n\n解壓縮出來的內容。\n',
  '/home/user/project/out/archive/chapter-2.md': '# 第二章\n\n解壓縮出來的內容。\n',
  '/home/user/project/README.md':
    '# Demo Workspace\n\n這是 **File Explorer** 展示用的 in-memory 檔案。\n\n- 點資料夾展開\n- 點檔案預覽\n- 切到編輯打字（右上角出現未存圓點）\n- 工具列 / 右鍵選單：新增、重新命名、刪除、複製貼上',
  // asgard-heimdall-pm#375 — its only field, `title`, repeats the `# ` heading, so the preview shows just the body;
  // edit mode shows the frontmatter as written.
  '/home/user/project/article.md':
    '---\ntitle: "台北捷運新路線通車"\n---\n\n# 台北捷運新路線通車\n\n台北捷運最新路線於本週正式通車。\n\n---\n\n正文中的分隔線照常顯示。\n',
  // Sindri-style skill file: a folded multi-line value, a list and a number-looking string, all shown as fields.
  '/home/user/project/SKILL.md':
    '---\nname: open-pr\ndescription: >-\n  在 repo 底下開 GitHub PR，分兩階段：先開 draft 佔位，\n  本地驗收通過後才補完描述並轉 ready。\ntags:\n  - git\n  - pr\nversion: 1.0\n---\n\n# Open PR\n\n照這份流程開 PR。\n',
  '/home/user/project/notes.txt': 'plain text note — 切到編輯試打字。',
  '/home/user/project/src/index.ts': 'export const greet = (n: string) => `hi ${n}`;\n',
  '/home/user/project/src/app.tsx': 'export function App() {\n  return <div>hello</div>;\n}\n',
};

function parentOf(path: string): string {
  const norm = path.replace(/\/+$/, '');
  const i = norm.lastIndexOf('/');

  return i > 0 ? norm.slice(0, i) : '/';
}

function baseOf(path: string): string {
  return path.replace(/\/+$/, '').split('/').pop() ?? path;
}

function addEntry(dir: string, name: string, isDir: boolean, sizeBytes: number): void {
  const list = DIRS[dir] ?? (DIRS[dir] = []);
  if (!list.some(e => e.name === name)) list.push({ name, isDir, sizeBytes });
}

function removeEntry(dir: string, name: string): void {
  if (DIRS[dir]) DIRS[dir] = DIRS[dir].filter(e => e.name !== name);
}

function copyTree(src: string, dst: string): void {
  if (src in FILES) {
    FILES[dst] = FILES[src];
    addEntry(parentOf(dst), baseOf(dst), false, FILES[dst].length);

    return;
  }

  for (const key of Object.keys(DIRS)) {
    if (key === src || key.startsWith(`${src}/`)) DIRS[dst + key.slice(src.length)] = DIRS[key].map(e => ({ ...e }));
  }

  for (const key of Object.keys(FILES)) {
    if (key.startsWith(`${src}/`)) FILES[dst + key.slice(src.length)] = FILES[key];
  }

  addEntry(parentOf(dst), baseOf(dst), true, 0);
}

function removeTree(path: string): void {
  delete FILES[path];
  for (const key of Object.keys(FILES)) if (key.startsWith(`${path}/`)) delete FILES[key];
  for (const key of Object.keys(DIRS)) if (key === path || key.startsWith(`${path}/`)) delete DIRS[key];
  removeEntry(parentOf(path), baseOf(path));
}

/**
 * The sandbox's own upload limit (F-031 / EXT-003). The demo uses the **target** 64MB so the pre-flight
 * check is exercisable; production is still 8MB until asgard-core#230 raises it, which is why the cap is
 * injected rather than hardcoded in the SDK.
 */
const MAX_UPLOAD_BYTES = 64 * 1024 * 1024;

/** Attempts per destination, so "fails the first time" is expressible. */
const UPLOAD_ATTEMPTS = new Map<string, number>();
/** Destinations that drop the connection on every attempt — see (4). */
const UPLOAD_NETWORK_FAILS = new Set<string>();
let uploadFilesSeen = 0;

/**
 * Batch upload against the mock, reproducing the **four** backend behaviors that the component would
 * otherwise be written wrongly against. Without them the queue looks correct in the source and is never
 * actually exercised:
 *
 * 1. A write creates its parent directories, so a nested relative path just works (`os.MkdirAll` in
 *    `file_write.go`). Nothing pre-creates the levels.
 * 2. `create_only` on an existing path answers `409` — which is what makes the conflict dialog reachable.
 * 3. Every 9th file fails its first attempt with `503`. This one is here on purpose: without it neither
 *    the exponential back-off nor the AIMD slow-down ever runs in the demo.
 * 4. Every 5th file drops the connection on every attempt. `fetch` reports that as a `TypeError` with
 *    **no response to read a status from**, which is the one failure the `network` reason exists for —
 *    and the shape a server that dies mid-upload actually produces (its error page carries no CORS
 *    headers, so the browser hands the page a bare `Failed to fetch`).
 */
async function uploadManyMock(
  _sandbox: string,
  dirPath: string,
  relPath: string,
  file: File,
  options: { createOnly: boolean; signal: AbortSignal; lastAttempt: boolean },
): Promise<void> {
  const dst = `${dirPath.replace(/\/$/, '')}/${relPath}`;
  const attempt = (UPLOAD_ATTEMPTS.get(dst) ?? 0) + 1;

  UPLOAD_ATTEMPTS.set(dst, attempt);

  if (attempt === 1) {
    uploadFilesSeen += 1;

    if (uploadFilesSeen % 9 === 0) throw new HttpError(503, 'Service Unavailable');

    if (uploadFilesSeen % 5 === 0) UPLOAD_NETWORK_FAILS.add(dst);
  }

  // (4) No response at all — not a status the renderer can branch on.
  if (UPLOAD_NETWORK_FAILS.has(dst)) throw new TypeError('Failed to fetch');

  if (options.signal.aborted) throw new DOMException('Aborted', 'AbortError');

  if (options.createOnly && dst in FILES) throw new HttpError(409, 'Conflict');

  // (1) The backend creates the parent directories itself.
  const parts = relPath.split('/');
  let cursor = dirPath.replace(/\/$/, '');

  for (const segment of parts.slice(0, -1)) {
    const child = `${cursor}/${segment}`;
    if (!(child in DIRS)) DIRS[child] = [];

    addEntry(cursor, segment, true, 0);
    cursor = child;
  }

  FILES[dst] = `（上傳的檔案：${file.name}，${file.size} bytes）`;
  addEntry(cursor, baseOf(dst), false, file.size);
}

/**
 * Write to the mock sandbox fs from *outside* the panel, the way an agent would. Deliberately a raw
 * `PUT fs/file` rather than the panel's own save, so the reload we observe can only have come from
 * `fs/watch` (F-021 AC3).
 */
async function writeExternally(path: string): Promise<void> {
  const form = new FormData();
  form.append('file', new Blob([`agent 在 ${new Date().toLocaleTimeString()} 改寫了這個檔案。`]));

  await fetch(`${MOCK_ENDPOINT}/sandbox/sbx-demo/fs/file?path=${encodeURIComponent(path)}`, {
    method: 'PUT',
    body: form,
  });
}

/** The real sandbox providers over the mock endpoints, so these panels get `fs/watch` like the built-in aside. */
const WATCHED_PROVIDERS = createSandboxFsProviders(new AsgardServiceClient({ botProviderEndpoint: MOCK_ENDPOINT }));

/** F-034 paths, named once: the two reveal targets and the one that is deliberately off the tree. */
const FOLDER_TARGET = '/home/user/project/out/archive';
const FILE_TARGET = '/home/user/project/out/manifest.json';
/** Outside the tree root — the shape of the 2026-09-09 incident, where the card pointed next to the attachment. */
const OUT_OF_ROOT_TARGET = '/work/生活市集';
/** A FILE outside the tree root — the 2026-10-29 Agent Hub incident; the notice offers to download it instead. */
const OUT_OF_ROOT_FILE_TARGET = '/work/output/報價單_IELTS成績驗證Agent_20261029.docx';

/**
 * Locale picker for the standalone panels. They sit outside any Chatbot, so nothing supplies a locale and
 * they would render en-US only — and a missing key is invisible in English, because the code's own fallback
 * *is* the English string. Both sections below share one state so they are never in different languages.
 */
function LocaleSwitch({ value, onChange }: { value: Locale; onChange: (locale: Locale) => void }): ReactNode {
  return (
    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', marginBottom: '0.6rem' }}>
      <span style={{ fontSize: '0.8rem', color: '#666' }}>locale：</span>
      {(['zh-TW', 'en-US', 'ja-JP'] as Locale[]).map(l => (
        <button
          key={l}
          type="button"
          onClick={() => onChange(l)}
          style={{
            padding: '0.15rem 0.5rem',
            fontSize: '0.78rem',
            cursor: 'pointer',
            fontWeight: l === value ? 700 : 400,
          }}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

/** The simulated cards, rendered under each panel of the F-034 pair. */
function FolderCardButtons({
  controller,
  idPrefix,
}: {
  controller: ReturnType<typeof useFileExplorerController>;
  idPrefix: string;
}): ReactNode {
  const style = { padding: '0.3rem 0.6rem', fontSize: '0.78rem', cursor: 'pointer' };

  return (
    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
      <button
        type="button"
        data-testid={`${idPrefix}-open-folder`}
        onClick={() => controller.requestFolder(FIXED_SOURCE.id, FOLDER_TARGET)}
        style={style}
      >
        開啟資料夾 → out/archive
      </button>
      <button
        type="button"
        data-testid={`${idPrefix}-open-file`}
        onClick={() => controller.requestFile(FIXED_SOURCE.id, FILE_TARGET)}
        style={style}
      >
        開啟檔案 → out/manifest.json
      </button>
      <button
        type="button"
        data-testid={`${idPrefix}-out-of-root`}
        onClick={() => controller.requestFolder(FIXED_SOURCE.id, OUT_OF_ROOT_TARGET)}
        style={style}
      >
        樹根外 → /work/生活市集
      </button>
      <button
        type="button"
        data-testid={`${idPrefix}-out-of-root-file`}
        onClick={() => controller.requestFile(FIXED_SOURCE.id, OUT_OF_ROOT_FILE_TARGET)}
        style={style}
      >
        樹根外檔案 → /work/output/報價單….docx
      </button>
    </div>
  );
}

export function FileExplorer(): ReactNode {
  const controller = useFileExplorerController({ open: true });
  // A second, independent controller so the composed panel below does not fight the one above.
  const composedController = useFileExplorerController({ activeSourceId: FIXED_SOURCE.id });
  // Two more so the batch-upload pair below does not fight each other or the panels above.
  const batchWideController = useFileExplorerController({ activeSourceId: FIXED_SOURCE.id });
  const batchNarrowController = useFileExplorerController({ activeSourceId: FIXED_SOURCE.id });
  // And two for the F-034 pair, for the same reason: one shared controller would make both panels react to
  // every click and there would be nothing to compare.
  const folderWideController = useFileExplorerController({ activeSourceId: FIXED_SOURCE.id });
  const folderNarrowController = useFileExplorerController({ activeSourceId: FIXED_SOURCE.id });
  // The standalone panels sit outside any Chatbot, so nothing supplies a locale and they would render
  // en-US only. Acceptance happens in zh-TW, and a missing key is invisible in English (the code's own
  // fallback *is* the English string), so the switch has to exist here.
  const [batchLocale, setBatchLocale] = useState<Locale>('zh-TW');
  // Issue #476 pair — one controller each so the two widths can be compared side by side.
  const readOnlyWideController = useFileExplorerController({ activeSourceId: WRITABLE_SOURCE.id });
  const readOnlyNarrowController = useFileExplorerController({ activeSourceId: WRITABLE_SOURCE.id });
  // Issue #482 item 1 pair — the host drops the writable source and later lists it again.
  const scopeWideController = useFileExplorerController({ activeSourceId: WRITABLE_SOURCE.id });
  const scopeNarrowController = useFileExplorerController({ activeSourceId: WRITABLE_SOURCE.id });
  const [writableListed, setWritableListed] = useState(true);
  // BUG-010 pair — an agent write during an unsaved edit.
  const conflictWideController = useFileExplorerController({ activeSourceId: FIXED_SOURCE.id });
  const conflictNarrowController = useFileExplorerController({ activeSourceId: FIXED_SOURCE.id });
  const scopeSources = writableListed ? [WRITABLE_SOURCE, READ_ONLY_SOURCE] : [READ_ONLY_SOURCE];

  const providers = useMemo(
    () => ({
      listDir: async (_sandbox: string, path: string): Promise<SandboxFsListResult> => ({
        entries: (DIRS[path] ?? []).map(e => ({ ...e, mtimeUnix: 1_700_000_000, mode: e.isDir ? 493 : 420 })),
        truncated: false,
      }),
      readFile: async (_sandbox: string, path: string): Promise<string> => FILES[path] ?? '',
      saveFile: async (_sandbox: string, path: string, text: string): Promise<void> => {
        FILES[path] = text;
        addEntry(parentOf(path), baseOf(path), false, text.length);
      },
      mkdir: async (_sandbox: string, path: string): Promise<void> => {
        if (!(path in DIRS)) DIRS[path] = [];

        addEntry(parentOf(path), baseOf(path), true, 0);
      },
      remove: async (_sandbox: string, path: string): Promise<void> => removeTree(path),
      copy: async (_sandbox: string, src: string, dst: string): Promise<void> => copyTree(src, dst),
      move: async (_sandbox: string, src: string, dst: string): Promise<void> => {
        copyTree(src, dst);
        removeTree(src);
      },
      upload: async (_sandbox: string, dir: string, file: File): Promise<void> => {
        const dst = `${dir.replace(/\/$/, '')}/${file.name}`;
        FILES[dst] = `（上傳的檔案：${file.name}）`;
        addEntry(dir, file.name, false, FILES[dst].length);
      },
      uploadMany: uploadManyMock,
      // A real download rather than a no-op: the toolbar and the file viewer both route here, and the only
      // way to see that either produced the *original* file name is to let the browser save one.
      download: async (_sandbox: string, path: string, name: string): Promise<void> => {
        const url = URL.createObjectURL(new Blob([FILES[path] ?? ''], { type: 'application/octet-stream' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.click();
        URL.revokeObjectURL(url);
      },
    }),
    [],
  );

  return (
    <DemoWrapper
      title="File Explorer Side Panel (F-021)"
      description="Cycle 1：dropdown + lazy tree（workingDirectory root）、FileView 預覽↔編輯/存檔、open-file intent。Cycle 2：工具列 + 右鍵選單 + 複製/剪下/貼上（獨立面板走可變 in-memory fs），以及空狀態 Nudge（builtin Chatbot 空 sandbox 頻道，按下喚醒後透過 mock 補回 dropdown）。"
    >
      {/* DemoWrapper's `.content` is a flex *row* — without this single block wrapper every child below
          becomes a row item and the panel gets squeezed to ~1px. */}
      <div style={{ width: '100%', minWidth: 0 }}>
        <div
          style={{
            width: '100%',
            maxWidth: '32rem',
            height: '660px',
          }}
        >
          <FileExplorerPanel
            sandboxes={SANDBOXES}
            controller={controller}
            listDir={providers.listDir}
            readFile={providers.readFile}
            saveFile={providers.saveFile}
            mkdir={providers.mkdir}
            remove={providers.remove}
            copy={providers.copy}
            move={providers.move}
            upload={providers.upload}
            uploadMany={providers.uploadMany}
            download={providers.download}
            maxUploadBytes={MAX_UPLOAD_BYTES}
          />
        </div>
        <div style={{ marginTop: '1rem', maxWidth: '48rem' }}>
          <h4>Cycle 2：工具列 / 右鍵選單</h4>
          <p style={{ fontSize: '0.85rem', color: '#666' }}>
            上方工具列（左起）：新增檔案 / 新增資料夾 / 上傳 / 下載 ｜ 複製 / 剪下 / 貼上 / 重新命名 / 刪除 ……
            最右：重新整理 —— 與右鍵選單<strong>同一組動作</strong>。樹上<strong>右鍵</strong>叫出情境選單（依檔案 /
            資料夾 / 空白處給不同項目）；複製或剪下後貼到目標資料夾（剪下＋貼上＝搬移）。
          </p>
          <h4>open-file intent</h4>
          <p style={{ fontSize: '0.85rem', color: '#666' }}>
            模擬 agent 推來的 <code>sandbox://…/open-file</code> 卡片：點下去呼叫 <code>controller.requestFile</code>
            ，面板會在預覽區開啟該檔（與卡片抵達走同一條路）。
          </p>
          <button
            type="button"
            data-testid="simulate-open-file"
            onClick={() => controller.requestFile('sbx-demo', '/home/user/project/README.md')}
            style={{ padding: '0.4rem 0.75rem', cursor: 'pointer' }}
          >
            模擬 open-file 卡片 → README.md
          </button>
        </div>

        <h3 style={{ marginTop: '1.5rem' }}>批次上傳（F-031）——寬窄並排</h3>
        <p style={{ fontSize: '0.85rem', color: '#666' }}>
          上傳鈕會先問<strong>檔案還是資料夾</strong>（兩者能力不同：挑資料夾拿不到空資料夾，挑檔案拿不到資料夾）；
          從桌面<strong>拖進樹裡</strong>則走 <code>webkitGetAsEntry()</code> 遞迴，連空資料夾都保留。 並排兩個 shell
          是刻意的：預設 theme 是 375px 行動版寬度，而實裝的消費端都是 full-bleed， 只驗一種等於沒驗到另一種會壞的版面。
        </p>
        <p style={{ fontSize: '0.85rem', color: '#666' }}>
          mock 複製了後端三個真實行為，否則限流與衝突在 demo 上永遠走不到：<strong>write 自動遞迴建父目錄</strong>、
          <strong>
            <code>create_only</code> 撞名回 409
          </strong>
          （於是會跳出衝突對話框）、<strong>每第 9 個檔的第一次嘗試回 503</strong>
          （於是指數退避與 AIMD 降速真的會跑，面板會顯示「伺服器忙碌，已降到同時 N 個」）。 單檔上限填的是
          <strong>目標值 64MB</strong>；上線值仍是 8MB，所以大檔那一條要等 asgard-core#230。
        </p>
        <LocaleSwitch value={batchLocale} onChange={setBatchLocale} />
        <AsgardTemplateContextProvider locale={batchLocale}>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 28rem', minWidth: 0, height: '560px' }}>
              <div style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.25rem' }}>
                寬（full-bleed，實裝形態）
              </div>
              <div style={{ height: '520px' }}>
                <FileExplorerPanel
                  sandboxes={SANDBOXES}
                  controller={batchWideController}
                  listDir={providers.listDir}
                  readFile={providers.readFile}
                  saveFile={providers.saveFile}
                  mkdir={providers.mkdir}
                  remove={providers.remove}
                  copy={providers.copy}
                  move={providers.move}
                  upload={providers.upload}
                  uploadMany={providers.uploadMany}
                  download={providers.download}
                  maxUploadBytes={MAX_UPLOAD_BYTES}
                  uploadConcurrency={3}
                />
              </div>
            </div>
            <div style={{ flex: '0 0 343px', height: '560px' }}>
              <div style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.25rem' }}>
                窄（343px，預設 theme 寬度）
              </div>
              <div style={{ width: '343px', height: '520px' }}>
                <FileExplorerPanel
                  sandboxes={SANDBOXES}
                  controller={batchNarrowController}
                  listDir={providers.listDir}
                  readFile={providers.readFile}
                  saveFile={providers.saveFile}
                  mkdir={providers.mkdir}
                  remove={providers.remove}
                  copy={providers.copy}
                  move={providers.move}
                  upload={providers.upload}
                  uploadMany={providers.uploadMany}
                  download={providers.download}
                  maxUploadBytes={MAX_UPLOAD_BYTES}
                  uploadConcurrency={3}
                />
              </div>
            </div>
          </div>
        </AsgardTemplateContextProvider>

        <h3 style={{ marginTop: '1.5rem' }}>資料夾卡與樹根外提示（F-034）——寬窄並排</h3>
        <p style={{ fontSize: '0.85rem', color: '#666' }}>
          四顆按鈕模擬 agent 推來的卡片。<strong>開啟資料夾</strong>走 <code>controller.requestFolder</code>：沿路
          祖先（<code>out</code>）<strong>與該目錄自己</strong>（<code>archive</code>）都展開、選取它、停在樹上——
          全程不呼叫 <code>fs/file</code>、不掛 <code>fs/watch</code>（DevTools Network 可核對）。
          <strong>開啟檔案</strong>維持舊行為、進檔案檢視器；先開檔再按資料夾卡，檢視器會關掉，否則展開的樹被蓋住、
          看起來像沒反應。<strong>樹根外</strong>那顆指向 <code>/work/生活市集</code>（樹根是{' '}
          <code>/home/user/project</code>）：不展開、不選取、不發任何 fs 請求，改在面板頂端說明並附上那條路徑。
          <strong>樹根外檔案</strong>是 2026-10-29 Agent Hub 的形狀（Word 檔落在 Channel
          Home）：提示多一個「改為下載這個檔案」， 走面板自己的 <code>download</code>——樹打不開，但 sandbox
          讀得到。資料夾沒有這個連結，<code>fs/file</code> 不收目錄。
        </p>
        <LocaleSwitch value={batchLocale} onChange={setBatchLocale} />
        <AsgardTemplateContextProvider locale={batchLocale}>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 28rem', minWidth: 0 }}>
              <div style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.25rem' }}>
                寬（full-bleed，實裝形態）
              </div>
              <div style={{ height: '420px' }}>
                <FileExplorerPanel
                  sandboxes={SANDBOXES}
                  controller={folderWideController}
                  listDir={providers.listDir}
                  readFile={providers.readFile}
                  saveFile={providers.saveFile}
                  mkdir={providers.mkdir}
                  remove={providers.remove}
                  copy={providers.copy}
                  move={providers.move}
                  upload={providers.upload}
                  uploadMany={providers.uploadMany}
                  download={providers.download}
                  maxUploadBytes={MAX_UPLOAD_BYTES}
                />
              </div>
              <FolderCardButtons controller={folderWideController} idPrefix="wide" />
            </div>
            <div style={{ flex: '0 0 343px' }}>
              <div style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.25rem' }}>
                窄（343px，預設 theme 寬度）
              </div>
              <div style={{ width: '343px', height: '420px' }}>
                <FileExplorerPanel
                  sandboxes={SANDBOXES}
                  controller={folderNarrowController}
                  listDir={providers.listDir}
                  readFile={providers.readFile}
                  saveFile={providers.saveFile}
                  mkdir={providers.mkdir}
                  remove={providers.remove}
                  copy={providers.copy}
                  move={providers.move}
                  upload={providers.upload}
                  uploadMany={providers.uploadMany}
                  download={providers.download}
                  maxUploadBytes={MAX_UPLOAD_BYTES}
                />
              </div>
              <FolderCardButtons controller={folderNarrowController} idPrefix="narrow" />
            </div>
          </div>
        </AsgardTemplateContextProvider>

        <h3 style={{ marginTop: '1.5rem' }}>唯讀來源（#476）——寬窄並排</h3>
        <p style={{ fontSize: '0.85rem', color: '#666' }}>
          兩個來源共用同一份 in-memory fs：<code>workspace（可寫）</code>給完整 providers，
          <code>content（唯讀）</code>只給 <code>listDir</code> / <code>readFile</code> / <code>download</code>
          ——host 不需要任何 <code>readOnly</code> 設定。切到唯讀來源：<strong>複製、剪下、貼上</strong>
          在工具列與右鍵選單都停用，開檔<strong>沒有</strong>預覽／原始碼切換鈕。在可寫來源剪下或複製後切到唯讀來源，
          貼上停用、樹上不會有變淡的項目；切回可寫來源，剪貼簿還在、可以貼上。
        </p>
        <AsgardTemplateContextProvider locale={batchLocale}>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 28rem', minWidth: 0 }}>
              <div style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.25rem' }}>
                寬（full-bleed，實裝形態）
              </div>
              <div style={{ height: '420px' }} data-testid="read-only-wide">
                <ReadOnlySourcePanel controller={readOnlyWideController} providers={providers} />
              </div>
            </div>
            <div style={{ flex: '0 0 343px' }}>
              <div style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.25rem' }}>
                窄（343px，預設 theme 寬度）
              </div>
              <div style={{ width: '343px', height: '420px' }} data-testid="read-only-narrow">
                <ReadOnlySourcePanel controller={readOnlyNarrowController} providers={providers} />
              </div>
            </div>
          </div>
        </AsgardTemplateContextProvider>

        <h3 style={{ marginTop: '1.5rem' }}>來源消失時清空剪貼簿（#482）——寬窄並排</h3>
        <p style={{ fontSize: '0.85rem', color: '#666' }}>
          同上兩個來源。在可寫來源剪下一個檔案，貼上可按；按<strong>拿掉可寫來源</strong>
          ：面板退回唯讀來源、剪貼簿清空。 再按一次把它加回來（同一個
          id）：貼上仍停用、檔案不再變淡——剪貼簿不會等著同名的來源回來。
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <button
            type="button"
            data-testid="toggle-writable-source"
            onClick={() => setWritableListed(v => !v)}
            style={{ padding: '0.4rem 0.75rem', cursor: 'pointer' }}
          >
            {writableListed ? '拿掉可寫來源' : '加回可寫來源'}
          </button>
        </div>
        <AsgardTemplateContextProvider locale={batchLocale}>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 28rem', minWidth: 0 }}>
              <div style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.25rem' }}>
                寬（full-bleed，實裝形態）
              </div>
              <div style={{ height: '420px' }} data-testid="scope-wide">
                <ReadOnlySourcePanel controller={scopeWideController} providers={providers} sources={scopeSources} />
              </div>
            </div>
            <div style={{ flex: '0 0 343px' }}>
              <div style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.25rem' }}>
                窄（343px，預設 theme 寬度）
              </div>
              <div style={{ width: '343px', height: '420px' }} data-testid="scope-narrow">
                <ReadOnlySourcePanel controller={scopeNarrowController} providers={providers} sources={scopeSources} />
              </div>
            </div>
          </div>
        </AsgardTemplateContextProvider>

        <h3 style={{ marginTop: '1.5rem' }}>自行組裝零件（單一固定來源，沒有選台）</h3>
        <p style={{ fontSize: '0.85rem', color: '#666' }}>
          同一組零件、換一個標頭：<code>FileExplorer.Provider</code> 收下一個非 sandbox 的來源，標頭只放名稱、
          <strong>不組 </strong>
          <code>SourceSelect</code>——「沒有選台」是這個組裝根本沒有那顆零件，不是把 UI 藏起來。標頭以下整個
          <code>FileExplorer.Workspace</code> 與上方預設組合<strong>共用同一份實作</strong>，所以工具列、樹、
          右鍵選單、預覽編輯的行為兩邊一致。
        </p>
        <div style={{ width: '100%', maxWidth: '32rem', height: '520px' }}>
          <FileExplorerParts.Provider sources={[FIXED_SOURCE]} controller={composedController} providers={providers}>
            <FileExplorerParts.Root>
              <FileExplorerParts.Header>
                <FileExplorerParts.HeaderRow>
                  <strong style={{ fontSize: '0.85rem' }}>{FIXED_SOURCE.label}</strong>
                </FileExplorerParts.HeaderRow>
                <FileExplorerParts.Cwd />
              </FileExplorerParts.Header>
              <FileExplorerParts.Workspace />
            </FileExplorerParts.Root>
          </FileExplorerParts.Provider>
        </div>

        <h3 style={{ marginTop: '1.5rem' }}>Built-in aside（fileExplorer=&quot;builtin&quot;）</h3>
        <p style={{ fontSize: '0.85rem', color: '#666' }}>
          真實 <code>&lt;Chatbot fileExplorer=&quot;builtin&quot;&gt;</code>：標題列右側的資料夾鈕 toggle 出右側
          aside（切進 chat 殼內、不 fixed），dropdown 由 <code>launchedSandboxes$</code>（metadata mock）驅動；工具列 /
          右鍵選單透過真實 fs mock 端點（mkdir / item / all / copy / move）操作。
        </p>
        <p style={{ fontSize: '0.85rem', color: '#666' }}>
          帶 <code>enableUpload</code> + <code>enableDocumentUpload</code>（Odin 就是這樣掛的），所以 chat 殼本身也是個
          drop target：檔案拖進聊天區會變成 composer 附件。兩個都要開，否則 <code>.txt</code> 先被 MIME
          檢查擋掉，就走不到附件那一步。issue #446 的檢查點是拖進 aside
          <strong>不會兩件事都發生</strong>——面板任何位置（工具列、header、上傳進度面板都算）放下只會上傳，chatbot 的
          全域「拖曳檔案到此」浮層不會跟面板自己的「上傳到 …」高亮同時亮。
        </p>
        <p style={{ fontSize: '0.85rem', color: '#666' }}>
          <strong>F-034：</strong>這個頻道的 transcript 還會重播兩張 <code>open-folder</code> 卡。這裡是
          整條路徑唯一一次走完的地方——卡片抵達就觸發一次、把 aside 拉出來並在樹上展開 <code>out/archive</code>
          ；第二張指向 <code>/work/生活市集</code>，面板改為顯示越界提示。 mock 的 fs 是真的 HTTP 端點，所以 DevTools
          Network 可以核對：資料夾卡只會打 <code>fs/list</code>， 不會出現 <code>fs/file</code> 或 <code>fs/watch</code>
          。
        </p>
        <div style={{ height: '560px' }}>
          <Chatbot
            title="File Explorer（builtin）"
            config={{ botProviderEndpoint: MOCK_ENDPOINT }}
            customChannelId="file-explorer-demo"
            fileExplorer="builtin"
            enableUpload
            enableDocumentUpload
            locale="zh-TW"
            theme={WIDE_CHATBOT_THEME}
          />
        </div>

        <h4 style={{ marginTop: '1rem' }}>watch-and-reload（F-021 AC3）</h4>
        <p style={{ fontSize: '0.85rem', color: '#666' }}>
          在上面的 builtin aside 裡開啟 <code>notes.txt</code> 的預覽，然後按這顆鈕：它繞過面板、直接對 mock 端點
          <code>PUT fs/file</code>（等同 agent 在 sandbox 裡改檔）。mock 的 <code>fs/watch</code> SSE 推一則
          <code>change</code>，FileView 隨即重讀、內容就地換掉——不必按重新整理。編輯中（檔名旁有未存圓點）時
          <strong>不會</strong>重載，也不會自動存檔，而是顯示提示列讓使用者選。
        </p>
        <button
          type="button"
          data-testid="simulate-agent-write"
          onClick={() => void writeExternally('/home/user/project/notes.txt')}
          style={{ padding: '0.4rem 0.75rem', cursor: 'pointer' }}
        >
          模擬 agent 寫入 notes.txt
        </button>

        <h4 style={{ marginTop: '1rem' }}>編輯中 agent 改了同一個檔（BUG-010）——寬窄並排</h4>
        <p style={{ fontSize: '0.85rem', color: '#666' }}>
          先按下面的鈕，再開啟 <code>notes.txt</code>、切換為編輯，並持續打字到 agent 寫入。提示列出現後，
          自動存檔暫停：選<strong>重載</strong>換成 agent 的版本，選<strong>保留我的</strong>存入自己的內容。
          兩個面板與上面的 aside 讀寫同一份檔案，所以在其中一個存檔，對另一個來說就是別人改了檔案。
        </p>
        <LocaleSwitch value={batchLocale} onChange={setBatchLocale} />
        <button
          type="button"
          data-testid="simulate-agent-write-delayed"
          onClick={() => window.setTimeout(() => void writeExternally('/home/user/project/notes.txt'), 3000)}
          style={{ padding: '0.4rem 0.75rem', marginBottom: '0.5rem', cursor: 'pointer' }}
        >
          3 秒後模擬 agent 寫入 notes.txt
        </button>
        <AsgardTemplateContextProvider locale={batchLocale}>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 28rem', minWidth: 0 }}>
              <div style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.25rem' }}>
                寬（full-bleed，實裝形態）
              </div>
              <div style={{ height: '420px' }} data-testid="conflict-wide">
                <FileExplorerPanel sandboxes={SANDBOXES} controller={conflictWideController} {...WATCHED_PROVIDERS} />
              </div>
            </div>
            <div style={{ flex: '0 0 343px' }}>
              <div style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.25rem' }}>
                窄（343px，預設 theme 寬度）
              </div>
              <div style={{ width: '343px', height: '420px' }} data-testid="conflict-narrow">
                <FileExplorerPanel sandboxes={SANDBOXES} controller={conflictNarrowController} {...WATCHED_PROVIDERS} />
              </div>
            </div>
          </div>
        </AsgardTemplateContextProvider>

        <h3 style={{ marginTop: '1.5rem' }}>空狀態 Nudge（F-021 AC4）</h3>
        <p style={{ fontSize: '0.85rem', color: '#666' }}>
          這個頻道的 metadata 一開始<strong>沒有</strong>執行中的 sandbox：開啟 aside 會看到「目前沒有執行中的
          sandbox」＋
          <strong>喚醒 sandbox</strong> 按鈕。按下去送出 <code>action=NUDGE</code>
          （空白、不可見的一輪、聊天室不顯示回覆）， mock 回 <code>sandbox.launch → ready</code>，SDK 自動 refetch
          metadata，dropdown 隨即補回。
        </p>
        <div style={{ height: '480px' }}>
          <Chatbot
            title="File Explorer（Nudge 空狀態）"
            config={{ botProviderEndpoint: MOCK_ENDPOINT }}
            customChannelId="file-explorer-empty-demo"
            fileExplorer="builtin"
            theme={WIDE_CHATBOT_THEME}
          />
        </div>
      </div>
    </DemoWrapper>
  );
}
