import { ReactNode, useState } from 'react';
import { ConversationMessage, ConversationToolCallMessage, EventType } from '@asgard-js/core';
import { Chatbot } from '@asgard-js/react';
import '@asgard-js/react/style';
import { DemoWrapper } from '../../components/demo-wrapper';
import styles from './task-list.module.scss';

// F-010 — Task Check List. TaskCreate / TaskUpdate are native tool-calls but are routed OUT of the
// tool-call group and folded into the docked list (above the seam). This route replays a mid-run
// prefix of the new-example8 sequence → #1 completed, #2 in_progress, #3 pending (all three states),
// plus one normal Read tool-call to prove it still shows in the thread group (route-out).

function taskEvent(
  seq: number,
  toolName: 'TaskCreate' | 'TaskUpdate',
  parameter: Record<string, unknown>,
  sidecar: Record<string, unknown>,
): ConversationToolCallMessage {
  return {
    type: 'tool-call',
    messageId: `task-${seq}`,
    eventType: EventType.TOOL_CALL_COMPLETE,
    processId: 'task-proc',
    callSeq: seq,
    toolName,
    reason: '',
    toolsetName: '',
    parameter,
    sidecar,
    result: { text: `${toolName} #${seq}` },
    isComplete: true,
    time: new Date(),
  };
}

function readCall(seq: number): ConversationToolCallMessage {
  return {
    type: 'tool-call',
    messageId: `read-${seq}`,
    eventType: EventType.TOOL_CALL_COMPLETE,
    processId: 'read-proc',
    callSeq: seq,
    toolName: 'Read',
    reason: '',
    toolsetName: '',
    parameter: { file_path: '/app/inventory.md' },
    result: { text: 'file contents…' },
    isComplete: true,
    time: new Date(),
  };
}

// new-example8 附錄 A, prefix through event 6 → #1 completed · #2 in_progress · #3 pending.
const TASK_CALLS: ConversationMessage[] = [
  taskEvent(
    1,
    'TaskCreate',
    { subject: '查詢 Bolzen 法蘭螺栓急單用料需求', description: '比對 BOM 與現有庫存，算出淨需求。' },
    { task: { id: '1' } },
  ),
  taskEvent(2, 'TaskUpdate', { taskId: '1' }, { statusChange: { from: 'pending', to: 'in_progress' } }),
  taskEvent(
    3,
    'TaskCreate',
    { subject: '查詢 SWRCH35K φ7.0 庫存狀態', activeForm: '查詢 SWRCH35K φ7.0 庫存狀態中' },
    { task: { id: '2' } },
  ),
  taskEvent(4, 'TaskUpdate', { taskId: '1' }, { statusChange: { from: 'in_progress', to: 'completed' } }),
  taskEvent(5, 'TaskUpdate', { taskId: '2' }, { statusChange: { from: 'pending', to: 'in_progress' } }),
  taskEvent(6, 'TaskCreate', { subject: '計算短缺量與補貨時效風險' }, { task: { id: '3' } }),
  // One normal tool-call — proves task tools route out while this stays in the thread group.
  readCall(7),
];

const NO_TASK_CALLS: ConversationMessage[] = [readCall(1)];

// sdk-pm#161 — every scenario below starts from #1 and #2 completed, then sends `to` for the given ids.
function endingWith(ids: string[], to: string): ConversationMessage[] {
  return [
    ...TASK_CALLS,
    taskEvent(8, 'TaskUpdate', { taskId: '2' }, { statusChange: { from: 'in_progress', to: 'completed' } }),
    ...ids.map((id, i) =>
      taskEvent(9 + i, 'TaskUpdate', { taskId: id, status: to }, { statusChange: { from: 'pending', to } }),
    ),
  ];
}

const SCENARIOS = [
  { id: 'running', label: '進行中（三態）', messages: TASK_CALLS },
  { id: 'deleted-one', label: '第 3 項被刪（deleted）', messages: endingWith(['3'], 'deleted') },
  { id: 'deleted-all', label: '全部被刪（deleted）', messages: endingWith(['1', '2', '3'], 'deleted') },
  { id: 'unknown', label: '第 3 項是沒見過的狀態（cancelled）', messages: endingWith(['3'], 'cancelled') },
  { id: 'none', label: '無任務', messages: NO_TASK_CALLS },
];

const config = { botProviderEndpoint: 'skip' };

const EXPECTED = [
  'docked 任務清單面板在 thread↔輸入交界上方（RunningIndicator seam 之上）',
  '#1「查詢 Bolzen…」= completed muted check（有 description、可展開）',
  '#2 = in_progress 琥珀 spinner + activeForm 亮粗字（唯一 accent）',
  '#3「計算短缺量…」= pending 空心暗字',
  'header 顯示 1/3、可收合；Read tool-call 仍出現在對話群組（task 工具已攔出）',
  '切到「無任務」→ 面板整個消失（讓出空間）',
  '切到「第 3 項被刪」→ 只剩 2 項、2/2、header 圖示變淡（全部完成）',
  '切到「全部被刪」→ 面板整個消失',
  '切到「第 3 項是沒見過的狀態」→ 仍列出、空心圈、2/3',
];

export function TaskListRoute(): ReactNode {
  const [scenario, setScenario] = useState(SCENARIOS[0]);

  return (
    <DemoWrapper
      title="Task Check List (F-010)"
      description="TaskCreate/TaskUpdate 累積成一份當前任務清單，docked 在輸入交界上方；三態（pending/in_progress/completed）、in_progress 顯示 activeForm。task 工具不進 tool-call 群組。空清單則面板隱藏。"
    >
      <div className={styles.legend}>
        <div className={styles.legend__title}>預期</div>
        <ol className={styles.legend__list}>
          {EXPECTED.map(e => (
            <li key={e}>{e}</li>
          ))}
        </ol>
        {SCENARIOS.map(s => (
          <label key={s.id} className={styles.scenario}>
            <input type="radio" name="scenario" checked={scenario.id === s.id} onChange={(): void => setScenario(s)} />
            {s.label}
          </label>
        ))}
      </div>

      <div className={styles.chatbotContainer}>
        <Chatbot
          key={scenario.id}
          title="Task List Demo"
          config={config}
          locale="zh-TW"
          customChannelId="task-list-demo"
          initMessages={scenario.messages}
        />
      </div>
    </DemoWrapper>
  );
}
