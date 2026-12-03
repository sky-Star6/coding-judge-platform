import React, { useState, useEffect } from 'react';

export type GameToolMode = 'kilo' | 'codex';

const STORAGE_KEY = 'game_ai_tool_mode';

export function useGameToolMode(): [GameToolMode, (next: GameToolMode) => void] {
  const [mode, setModeState] = useState<GameToolMode>('kilo');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'codex') setModeState('codex');
    } catch {
      // ignore storage errors
    }
  }, []);

  const setMode = (next: GameToolMode) => {
    setModeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  return [mode, setMode];
}

const BADGE_MAP: Record<string, string> = {
  'Ask 모드': '질문/분석 (수정 금지)',
  'Architect 모드': '설계/계획 (Plan)',
  'Code 모드': '코드 구현 (Edit)',
  'Debug 모드': '디버깅 (Debug)'
};

export function toCodexBadge(kiloBadge: string, mode: GameToolMode): string {
  if (mode !== 'codex') return kiloBadge;
  return BADGE_MAP[kiloBadge] || kiloBadge;
}

export function toCodexPrompt(kiloText: string, mode: GameToolMode, modeLabel?: string): string {
  if (mode !== 'codex') return kiloText;
  let text = String(kiloText || '');
  text = text.replace(/\[Mode:\s*Ask\]/gi, '[Codex 질문/분석 - 코드는 수정하지 말고 설명만 답변해 줘]');
  text = text.replace(/\[Mode:\s*Architect\]/gi, '[Codex 설계/계획 - 아직 코드는 수정하지 말고 설계안만 작성해 줘]');
  text = text.replace(/\[Mode:\s*Code\]/gi, '[Codex 코드 구현 요청]');
  text = text.replace(/\[Mode:\s*Debug\]/gi, '[Codex 디버깅 요청]');
  text = text.replace(/@([A-Za-z0-9_.\-/]+)/g, '$1');
  text = text.replace(/Kilo Code/g, 'Codex CLI');
  text = text.replace(/Kilo에게/g, 'Codex에게');
  text = text.replace(/Kilo가/g, 'Codex가');
  text = text.replace(/Kilo/g, 'Codex');
  text = text.replace(/\.kilorules/g, 'AGENTS.md');
  text = text.replace(/Restore Checkpoint/g, 'Git 되돌리기(git checkout -- .)');

  const isReadOnly = modeLabel && (modeLabel.includes('Ask') || modeLabel.includes('Architect'));
  if (isReadOnly && !text.includes('코드는 수정하지 말고')) {
    text = '[Codex CLI 안내: 아직 코드는 수정하지 말고 설명·설계만 답변해 주세요]\n\n' + text;
  }
  return text;
}

interface ToolModeSwitcherProps {
  mode: GameToolMode;
  onChange: (mode: GameToolMode) => void;
}

export const ToolModeSwitcher: React.FC<ToolModeSwitcherProps> = ({ mode, onChange }) => {
  const isCodex = mode === 'codex';
  return (
    <div className="rounded-2xl bg-white border-2 border-indigo-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-extrabold text-indigo-700">AI 코딩 도구 선택</span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-sm font-bold ${
              isCodex ? 'bg-emerald-100 text-emerald-700' : 'bg-violet-100 text-violet-700'
            }`}
          >
            {isCodex ? 'Codex CLI' : 'Kilo Code'}
          </span>
        </div>
        <p className="text-sm text-slate-600">
          {isCodex ? (
            <>
              VS Code 터미널에서 <span className="font-mono font-bold text-emerald-700">codex</span> 를 실행해 붙여넣는 터미널 에이전트 기준 프롬프트를 보여줍니다.
            </>
          ) : (
            <>
              VS Code 확장 프로그램 <strong>Kilo Code</strong> 채팅창(@파일 태그) 기준 프롬프트를 보여줍니다.
            </>
          )}
        </p>
      </div>
      <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0" role="group" aria-label="AI 도구 선택">
        <button
          type="button"
          onClick={() => onChange('kilo')}
          className={`px-3.5 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
            !isCodex ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          🟣 Kilo Code
        </button>
        <button
          type="button"
          onClick={() => onChange('codex')}
          className={`px-3.5 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
            isCodex ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          🟢 Codex CLI
        </button>
      </div>
    </div>
  );
};
