# AGENTS.md

Asgard JS SDK is a TypeScript monorepo that provides React components and core services for integrating AI chatbots with the Asgard AI platform:

- `@asgard-js/core` — Core client library for SSE communication with Asgard AI services.
- `@asgard-js/react` — React components providing ready-to-use chat interfaces.

## Commands

```bash
# Build (build core before react)
npm run build:core        # Build @asgard-js/core
npm run build:react       # Build @asgard-js/react

# Type check — the ONLY commands that fail on a type error (see "Type checking" below)
npm run typecheck           # core + react + react-demo (this is what pre-push runs)
npm run typecheck:packages  # core + react only
npm run typecheck:demo      # react-demo only

# Test
npm run test:packages     # Vitest for both core and react
npm run test:core         # Core only
npm run test:react        # React only

# Lint & format
npm run lint:packages     # Lint both core and react packages
npm run lint:core         # Lint core only
npm run lint:react        # Lint react only
npm run format            # Prettier --write
npm run format:check      # Prettier check only

# Watch mode
npm run watch:core        # Watch core package
npm run watch:react       # Watch react package

# Demo
npm run serve:react-demo  # react-demo dev server at http://localhost:4200

# Release (manual; see CLAUDE.local.md)
npm run release:core      # Publish @asgard-js/core to npm
npm run release:react     # Publish @asgard-js/react to npm
```

### Type checking

**`build:core` / `build:react` do not fail on type errors.** They are vite builds, and `vite-plugin-dts`
reports type errors on stdout while still exiting `0`. CI does not catch them either: the GitHub Actions
workflow (`.github/workflows/ci.yml`) is disabled (`if: false`), and it runs only `lint test build`, with no
`typecheck` target. Ten type errors once sat on `main` undetected for exactly this reason.

`npm run typecheck` (`tsc --build` over `packages/core`, `packages/react` and `apps/react-demo`) is the
command that actually fails, and a husky `pre-push` hook runs it so a type error cannot reach the remote.
Use `git push --no-verify` only to share a knowingly broken WIP branch.

**Coverage is all three projects and all of their `src/`, `*.spec.*` included.** `apps/react-demo` is the
only real consumer of the public API inside this repo, so it doubles as the early warning that a type
change breaks downstream. `npm run typecheck:packages` (core + react) and `npm run typecheck:demo` are
narrower shortcuts for when you only touched one side.

> Two coverage holes used to sit here and are worth knowing about, because both looked like passing runs.
> **Spec files**: `tsc` always compiled them, but the Nx `typecheck` target inherited the `production`
> named input, which excludes `**/*.spec.*` — so editing a spec never invalidated the cache and Nx
> replayed a stale ✅. `nx.json` now pins `targetDefaults.typecheck.inputs` to `default` / `^default`.
> **The demo**: it was simply never in the `--projects` list, and had accumulated five type errors.
> If you ever need to confirm the gate is live, drop `const CANARY: number = 'x';` into any file it
> claims to cover and check that `npm run typecheck` fails **without** `--skip-nx-cache`.

Run it alongside lint and format before calling a task done:

```bash
npm run lint:packages && npm run format:check && npm run typecheck
npm run build:core && npm run build:react
npm run test:packages
```

`npm run typecheck` emits `.js` files into `packages/core/out-tsc/`, and `.prettierignore` does not exclude
that directory (prettier 2 does not read `.gitignore`). Running `format:check` after a typecheck in the same
working tree therefore fails on those build outputs, not on your code — delete `packages/core/out-tsc/` first.

`npm run typecheck` can also put an old `packages/core/dist` back. The core `typecheck` target inherits the
default Nx `outputs` of `@nx/js/typescript`, which match `{projectRoot}/**/*.js` and `*.d.ts`. That includes
`dist/index.js`, which only `build` writes. On a cache hit, Nx restores the old bundle there, and the Vitest
run of `@asgard-js/react` resolves `@asgard-js/core` to that `dist`. So after a change in core, run `build:core`
after `typecheck` (the order above) before you trust the react tests. The real fix, an `outputs` override for `typecheck`
in `nx.json`, has not been made yet.

## Tech Stack

- **Language**: TypeScript 5 (strict mode; no `any`, explicit return types, explicit type exports at module boundaries)
- **Monorepo**: Nx
- **Bundler**: Vite (core outputs ESM + CJS + UMD; react outputs ESM and externalizes react/react-dom)
- **Reactive**: RxJS (SSE streaming, event handling)
- **React package**: React 18 / 19 (peerDependencies), Streamdown (streaming markdown), Vega ecosystem (charts), browser speech recognition (voice input)
- **Lint/Format**: ESLint + Prettier
- **Test**: Vitest

## Project Structure

```
packages/
├── core/    @asgard-js/core — AsgardServiceClient (SSE), types, RxJS event handlers, auth
│   └── src/  lib/ (client) · types/ (sse-response.ts, contracts) · constants/ (enum.ts)
└── react/   @asgard-js/react — Chatbot component, message templates, context/theme providers
    └── src/  components/ (templates/, ...) · context/ (service + theme context)
apps/
└── react-demo/   Interactive demo (Vite), dev server on port 4200
docs/     spec-driven-development.md (SDD rules)
requirements/  SDD source of truth (see Development Workflow below)
references/    git submodules — background only (see References below)
```

- **Package dependencies**: react depends on core. Core is framework-agnostic and must not import react/react-dom/DOM.
- Component files and message templates follow the existing patterns under `packages/react/src/components/templates/`.

## Conventions

### Endpoint configuration

Always use `botProviderEndpoint` instead of the deprecated `endpoint`:

```typescript
// Correct
config: {
  botProviderEndpoint: 'https://api.asgard-ai.com/ns/{namespace}/bot-provider/{botProviderId}';
}
// Deprecated (avoid)
config: {
  endpoint: 'https://api.asgard-ai.com/ns/{namespace}/bot-provider/{botProviderId}/message/sse';
}
```

### Type safety

- All TypeScript strict rules enforced; no `any` — use proper type definitions.
- Explicit return types for all exported functions; module boundaries have explicit type exports.

### Theme priority (highest to lowest)

1. Props theme configuration
2. Bot provider metadata annotations
3. Default theme values

All theme properties support CSS variables. React/ReactDOM are externalized in the react build.

### Versioning

`@asgard-js/core` and `@asgard-js/react` always share the same version number (see `CLAUDE.local.md` for the manual release flow).

## Development Workflow (SDD)

This project uses lightweight Spec-Driven Development:

- **`requirements/` is the single source of truth for implementation**; `references/` is background material only, **do not implement directly from `references/`**.
- Each unit of work is a **BUILD/REVIEW pair** in `requirements/tasks/` (`BUILD-NNN-<slug>.md` from `_build_template.md`, `REVIEW-NNN-<slug>.md` from `_review_template.md`), driven by the `feature-workflow` and `review` skills; acceptance criteria are tagged with EARS `R#` identifiers and map to implementation tasks and verification cases. `_template.md` (single-file `TASK-*.md`) is the older format; do not create new ones.
- **What the code doesn't explain** lives in `requirements/spec/` (current-state spec, one chapter per feature area): design decisions, gaps with the PM spec, known limits. Product rules come from the PM spec, actual behavior from the code. Once every PM issue a BUILD cites is accepted (board **Done**) and the BUILD/REVIEW pair is `done`, the pair is folded into a chapter and deleted; see `requirements/spec/README.md`.
  - `requirements/spec/converged-tasks.md` lists every task file that was converged and deleted. Each row gives the chapter it went into and a link to its last version. When a code comment or a commit cites a task number that has no file in `requirements/tasks/`, look it up there.
- Status flow: `draft → ready → in-progress → done` (**never use the underscore form `in_progress`**).
- When a task is `ready`, **do not start work without an explicit instruction**; if implementation must deviate from an agreed spec, stop and confirm, update the spec, then continue.
- Before starting a new task, read `requirements/_index.md`; see `requirements/README.md` for the full rules and read order, and `docs/spec-driven-development.md` for the complete SDD guidelines.
- The per-issue cycle is driven by the `feature-workflow` skill (resolve a PM issue → plan a BUILD/REVIEW pair → build per `FRONTEND_RULE_COMMON.md` → run the `review` skill for §1 static + §3 functional → done only on your authorization). The `spec-workflow` skill governs larger specs before coding.

## Writing

本節的 STE100 寫作規則適用於兩類文字：

- agent 寫給使用者讀的文字，例如對話中的回覆、報告、說明、留言草稿。
- AGENTS、SKILL.md 及 skill references，以及 `requirements/` 的 BUILD、REVIEW 與現況規格各章。

SKILL.md 只包含本 repo 維護的 skill：`feature-workflow`、`spec-workflow`、`review`、`release-canary`。第三方 skill 不適用。
依 [ASD-STE100 官方說明](https://www.asd-ste100.org/STE_faq.html) 採用清晰寫作原則。
STE100 是受控英文規範。繁體中文採用其寫作原則，不宣稱通過英文詞彙合規檢查。

- 先寫結論，再寫理由。
- 使用短句。一句只表達一個重點。
- 使用主動語態。明確寫出責任方。
- 用直接指令描述操作。一句只寫一個操作指示。
- 若條件會影響操作，先寫條件。
- 按執行順序編排步驟。
- 同一概念使用同一名稱。首次出現時解釋必要術語。
- 不要用內部代號或程式欄位名稱代替說明。例如不要只寫「`errors` 為空」，要寫出它代表的意思。
- 避免含糊代名詞、同義詞輪替及過長的名詞串。
- 將說明與操作分開。不要在備註中藏必要步驟。
- 改寫後核對原意。不得因縮短句子而刪除條件或例外。

[STE100 Issue 9](https://www.asd-ste100.org/assets/files/ASD-STE100_ISSUE9.pdf) 的程序句上限是 20 個英文詞。
不要把此限制換算成中文字數或 Markdown 行長。
若撰寫英文程序，另核對該標準的詞彙與完整規則。

BUILD 從 `draft` 移到 `ready` 前，另做 `.agents/skills/spec-workflow/SKILL.md`〈Wording Checks〉的四項檢查。
現況規格的章節有容易讀錯的詞時，在該章「範圍」的「名稱」項目列出。沒有這種詞的章節不列「名稱」。寫法見 `requirements/spec/README.md`。

| 用詞     | 本 repo 的意思                                                                        |
| -------- | ------------------------------------------------------------------------------------- |
| BUILD    | `requirements/tasks/` 裡一個工作單位的規格與實作紀錄。從 `_build_template.md` 建立    |
| REVIEW   | 對應一份 BUILD 的驗證紀錄。從 `_review_template.md` 建立                              |
| `R#`     | BUILD 裡一條驗收條件的編號。條件用 EARS 句型撰寫                                      |
| PM 規格  | `references/asgard-sdk-pm` 裡的產品規則                                               |
| 現況規格 | `requirements/spec/` 的各章。只記 PM 規格和程式都讀不出來的設計決定、差異與限制       |
| 收斂     | PM 驗收通過、BUILD 與 REVIEW 都是 `done` 之後，把兩份的內容整合進現況規格，再刪除原檔 |

## References (background material, not the implementation source)

The entries under `references/` are git submodules (pinned to specific commits). **Treat them as background reference only; do not implement directly from them**; when they conflict with implementation, the actual requirements take precedence. First clone / sync: `git submodule update --init --recursive`.

| Submodule                              | Role                                                                                    | How to use                                                                                                                                                                                                                                                                 |
| -------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `references/asgard-sdk-pm`             | **PM spec repo** (source of feature requirements / use cases for the Asgard SDK family) | Spec source of truth for this repo lives under `tracking/asgard-js-sdk/` (`features/`, `use-cases/`, `tasks/`) and `docs/spec/asgard-js-sdk/`. Conventions in `CONVENTIONS.md`; entry in `AGENTS.md`. Open cross-team issues (API/spec gaps) in that repo's GitHub issues. |
| `references/asgard-chat-kit-prototype` | **Chat kit prototype** (Vite/React design & interaction prototype)                      | Visual / behavioral reference for chat UI and templates. Reference only, do not port line by line.                                                                                                                                                                         |

## Demo application

`apps/react-demo` provides interactive demonstrations. The main areas are listed below; `apps/react-demo/src/app/routes/` has the full set:

- **Templates** — preview message templates (for example Text, Button, Carousel, Image, Chart, Table) and template examples such as Math. The full type list is `MessageTemplateType` in `packages/core/src/constants/enum.ts`
- **Features** — toggle SDK features (file upload, export, document upload)
- **Theme** — customize appearance with color presets / custom colors
- **Auth** — test auth states (authenticated, needApiKey, error, ...)
- **Events** — handle EMIT actions from button clicks
- **Fullscreen** — view the chatbot in fullscreen

To run: copy `apps/react-demo/.env.example` to `apps/react-demo/.env`, set the `VITE_*_BOT_PROVIDER_ENDPOINT` variables and `VITE_API_KEY` (see `CLAUDE.local.md` for the full variable map), then `npm run serve:react-demo`.

### Verify at both widths — narrow AND wide

The default theme sizes the shell as a **375×640** mobile widget (`asgard-theme-context.tsx`), but every
first-party consumer (Mimir, Sindri, Odin) mounts it **full-bleed** with
`theme={{ chatbot: { width: '100%', height: '100%' } }}`. A demo route that does not override the theme
therefore verifies a 375px layout nobody ships, and one that only overrides it never sees the width where
things get clipped. **Walk every UI acceptance criterion at both sizes, and render them side by side** —
mount the shell twice on the route (`/prompt-suggestion` is the reference) rather than hiding one behind
a toggle: what matters is comparing the two, and a toggle makes you hold one of them in your head.
Give the second shell its own `customChannelId`, and have the mock match the channel by prefix so both
run the same scripts.

Two traps this has already cost time on:

- **A wrapper shorter than the shell does not clip it — the shell paints outside and covers whatever
  follows.** The default shell is a fixed 640px tall; a 560px wrapper leaks ~80px of composer over the
  next element. Size the wrapper to at least the shell, or use the full-bleed override and let flexbox
  size it (`flex: 1; min-height: 0` — without `min-height: 0` the shell refuses to shrink and pushes the
  composer below the fold).
- **`DemoWrapper`'s content area is a row flex.** A route that returns two top-level children gets them
  side by side, so the chatbot ends up squeezed to zero width. Wrap the route in one column stack, the
  way `all-features-wide` does.

## Common Development Tasks

### Adding a new message template

1. Define types in `packages/core/src/types/sse-response.ts`.
2. Add the new type to the `MessageTemplateType` enum in `packages/core/src/constants/enum.ts`.
3. Implement the component in `packages/react/src/components/templates/`.
4. Export it from `packages/react/src/components/templates/index.ts`.
5. Add theme configuration support.

### Updating the API client

1. Modify `packages/core/src/lib/client.ts`.
2. Update TypeScript definitions.
3. Ensure backward compatibility (deprecate with `@deprecated`, do not remove).
4. Update the react package if the interface changes.

## Local dev notes

Local verification habits, the manual release flow, `npm pack` local-install into consumer apps, and demo `.env` setup live in `CLAUDE.local.md`.
