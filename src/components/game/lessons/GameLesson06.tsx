import React, { useState, useEffect } from 'react';
import {
  Gamepad2,
  Trophy,
  Bug,
  History,
  Flag,
  Layers,
  Lightbulb,
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  Terminal,
  GitCompare,
  Wrench,
  Copy,
  Check,
  Search,
  CheckSquare,
  Award
} from 'lucide-react';
import { useGameToolMode, ToolModeSwitcher, toCodexBadge, toCodexPrompt } from '../ToolModeSwitcher';

type StageId = 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'all';

const BUGS = [
  {
    symptom: 'Given: 공중에 떠 있는 상태에서 / When: 스페이스바를 연타하면 / Then: 바닥에 닿지 않았는데도 하늘 끝까지 무한 점프합니다.',
    console: '[논리 버그] 콘솔 에러는 없지만, isGrounded 검사 누락으로 공중 점프가 허용됨.',
    brokenCode: 'if (e.code === "Space") {\n  player.vy = -12;\n}',
    fixedCode: 'if (e.code === "Space" && player.isGrounded) {\n  player.vy = -12;\n  player.isGrounded = false;\n}',
    explain: '💡 Debug 처방: 점프 조건에 player.isGrounded === true 검사를 추가해 바닥/발판 위에서만 점프하게 막았습니다.'
  },
  {
    symptom: 'Given: 발판 바로 아래에서 / When: 위쪽 발판을 향해 점프하면 / Then: 발판 아래쪽을 뚫고 올라가다가 갑자기 발판 위로 순간이동합니다.',
    console: '[충돌 버그] 상승 중(vy < 0)일 때도 착지 판정이 실행되어 위쪽으로 빨려 올라감.',
    brokenCode: 'if (checkAABB(player, plat)) {\n  player.y = plat.y - player.h;\n  player.vy = 0;\n}',
    fixedCode: 'if (player.vy >= 0 && prevBottom <= plat.y + 8 && checkAABB(player, plat)) {\n  player.y = plat.y - player.h;\n  player.vy = 0;\n  player.isGrounded = true;\n}',
    explain: '💡 Debug 처방: 떨어지는 중(vy >= 0)이면서 직전 프레임 발바닥이 발판 위에 있었을 때만 착지시킵니다.'
  },
  {
    symptom: 'Given: 게임을 실행하자마자 / When: 아무것도 안 했는데 / Then: 화면이 하얗게 멈추고 움직이지 않습니다.',
    console: 'Uncaught TypeError: Cannot read properties of undefined (reading "playJump")\n    at main.js:42:11',
    brokenCode: '// sound 변수를 import 하지 않고 바로 호출함\nplayer.onJump = () => sound.playJump();',
    fixedCode: 'import { SoundEngine } from "./sound.js";\nconst sound = new SoundEngine();\nplayer.onJump = () => sound.playJump();',
    explain: '💡 Debug 처방: main.js 42번째 줄에서 undefined 객체의 메서드를 불렀습니다. sound.js import와 인스턴스 생성을 추가해 해결했습니다.'
  }
];

export const GameLesson06: React.FC = () => {
  const [activeStage, setActiveStage] = useState<StageId>('stage1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useGameToolMode();
  const [checklist, setChecklist] = useState<boolean[]>([false, false, false, false, false, false]);
  const [bugIdx, setBugIdx] = useState(0);
  const [isFixed, setIsFixed] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('game_lesson_06_checklist');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 6) {
          setChecklist(parsed);
        } else if (parsed && typeof parsed === 'object') {
          setChecklist([1, 2, 3, 4, 5, 6].map((i) => Boolean(parsed[i])));
        }
      } catch (_) {}
    }
  }, []);

  const switchStage = (next: StageId) => {
    setActiveStage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }).catch(() => {});
  };

  const toggleCheck = (idx: number) => {
    const next = [...checklist];
    next[idx] = !next[idx];
    setChecklist(next);
    const obj: Record<number, boolean> = {};
    next.forEach((v, i) => {
      obj[i + 1] = v;
    });
    localStorage.setItem('game_lesson_06_checklist', JSON.stringify(obj));
    if (next.every(Boolean)) {
      localStorage.setItem('game_lesson_06_completed', 'true');
    } else {
      localStorage.removeItem('game_lesson_06_completed');
    }
  };

  const checkedCount = checklist.filter(Boolean).length;
  const progressPct = Math.round((checkedCount / 6) * 100);
  const showStage = (s: Exclude<StageId, 'all'>) => activeStage === 'all' || activeStage === s;
  const currentBug = BUGS[bugIdx];

  const prompts = [
    {
      id: 'q1',
      badge: 'Debug 모드',
      badgeClass: 'bg-rose-100 text-rose-700',
      title: 'QUEST 01. Given-When-Then으로 내 게임 버그 진단받기',
      sub: '에러 추적 & 최소 수정',
      text: `[Mode: Debug]\n\n[Goal]:\n내 점프런 게임(@js/main.js @js/player.js @js/collision.js)에서 아래 버그가 발생했어. 원인을 찾아 최소한의 코드만 수정해 줘.\n\n[Given]: 게임이 실행 중이고 캐릭터가 움직이는 상태에서\n[When]: (내가 겪은 동작 또는 F12 콘솔 에러를 여기에 붙여넣기!)\n[Then]: (예상과 다르게 이상하게 동작하는 현상 적기)`
    },
    {
      id: 'q2',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 02. 목숨(HP 3) & 게임오버/재시작 루프 완성하기',
      sub: '시즌 1 완결판 점프런 MVP',
      text: `[Mode: Code]\n\n[Goal]:\n@index.html 과 @js/main.js 를 수정해서 시즌 1 점프런 MVP를 완성해 줘.\n\n[Condition]:\n1. 플레이어 목숨(hp = 3)을 상단에 하트(❤️❤️❤️)로 표시해 줘.\n2. 빨간 스파이크에 닿으면 hp가 1 줄어들고 1초간 무적(깜빡임) 상태가 되게 해줘.\n3. hp가 0이 되면 'GAME OVER' 화면과 [다시 시작] 버튼을 띄우고, 누르면 점수·목숨·위치가 초기화되게 해줘.`
    },
    {
      id: 'q3',
      badge: '복구 훈련',
      badgeClass: 'bg-amber-100 text-amber-800',
      title: 'QUEST 03. 위험한 실험 후 Checkpoint로 되돌리기',
      sub: '안전망 Restore Checkpoint 실습',
      text: `[Mode: Code -> Checkpoint 복구]\n\n[Goal]:\n@js/player.js 에서 중력을 반대로(gravity = -0.6) 뒤집어서 캐릭터가 천장으로 날아가게 바꿔 봐.\n\n[실습 미션]:\n브라우저에서 우주로 날아가는 걸 웃으며 확인한 뒤, Kilo 채팅창의 'Restore Checkpoint' 버튼을 눌러 정상 점프런 상태로 완벽히 복구하세요!`
    },
    {
      id: 'q4',
      badge: 'Ask 모드',
      badgeClass: 'bg-cyan-100 text-cyan-800',
      title: 'QUEST 04. 내 프로젝트 6개 파일 전체 건강검진 받기',
      sub: '시즌 1 코드 리뷰',
      text: `[Mode: Ask]\n\n[Goal]:\n현재 폴더의 @index.html @js/main.js @js/player.js @js/collision.js @js/sound.js 를 전체적으로 읽어보고,\n잘 작성된 점 2가지와 시즌 2(몬스터 AI 추가)로 넘어가기 전에 주의할 점 1가지를 알려줘!`
    },
    {
      id: 'q5',
      badge: '시즌 1 완주',
      badgeClass: 'bg-violet-100 text-violet-700',
      title: 'QUEST 05. @SPEC.md 에 시즌 1 MVP 완주 선언하기',
      sub: 'v1.0 마일스톤 기록',
      text: `[Mode: Code]\n\n[Goal]:\n@SPEC.md 에 '시즌 1 점프런 MVP v1.0 완성' 마일스톤을 기록하고, 다음 시즌 2에서 추가할 몬스터 AI 목표를 한 줄로 적어줘!`
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800 antialiased selection:bg-violet-500 selection:text-white">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 h-16 flex-none">
        <div className="w-full px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="/materials/game-ai/index.html"
              className="w-9 h-9 rounded-xl bg-gradient-to-tr from-violet-600 to-cyan-500 text-white flex items-center justify-center shrink-0 shadow-sm hover:opacity-90 transition-opacity"
            >
              <Gamepad2 className="w-5 h-5" />
            </a>
            <div className="min-w-0 flex items-center gap-2">
              <span className="text-sm text-slate-500 font-medium truncate">VS Code + Kilo 12강</span>
              <span className="text-slate-300">/</span>
              <span className="text-sm font-bold text-slate-900 truncate">6강: Kilo Debug 모드 &amp; 점프런 MVP 완성</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200" role="tablist">
            {[
              { id: 'stage1' as const, num: 1, label: '미션 & 원리' },
              { id: 'stage2' as const, num: 2, label: '버그 사냥 콘솔' },
              { id: 'stage3' as const, num: 3, label: '실전 Kilo 퀘스트' },
              { id: 'stage4' as const, num: 4, label: '자가 점검' }
            ].map((item) => {
              const isActive = activeStage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchStage(item.id)}
                  role="tab"
                  aria-selected={isActive}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    isActive ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-sm font-bold ${
                      isActive ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {item.num}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => switchStage('all')}
              role="tab"
              aria-selected={activeStage === 'all'}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-all cursor-pointer ml-1 ${
                activeStage === 'all' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              전체 보기
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-10 flex-1">
        {showStage('stage1') && (
          <section className="space-y-8">
            <article className="bg-gradient-to-br from-violet-950 via-slate-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl space-y-6 border border-violet-500/20">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-bold bg-amber-500/30 text-amber-200 border border-amber-400/30">
                    <Trophy className="w-4 h-4 text-amber-300" />
                    시즌 1 완주 · 6강 · Debug &amp; MVP 완성
                  </span>
                  <span className="text-sm font-semibold text-slate-300">Kilo Debug Mode + F12 Console + Checkpoint</span>
                </div>
                <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight leading-snug">
                  버그를 잡는 탐정! Kilo Debug 모드 &amp; 점프런 MVP 완성 🕵️‍♂️
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                  개발자 도구(F12)의 빨간 에러를 <strong>Kilo Debug 모드</strong>에게 정확히 전달해 버그를 체포하고, 1~5강 기능을 모두 통합한 <strong>시즌 1 점프런 MVP</strong>를 완성합니다!
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Bug className="w-5 h-5 text-rose-300" />
                  <h4 className="text-base font-bold text-white">Kilo Debug 모드</h4>
                  <p className="text-sm text-slate-300">Given-When-Then 공식으로 버그 증상과 콘솔 에러 보고하기</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <History className="w-5 h-5 text-cyan-300" />
                  <h4 className="text-base font-bold text-white">Checkpoint 복구</h4>
                  <p className="text-sm text-slate-300">코드가 꼬였을 때 클릭 한 번으로 정상 작동하던 시점으로 되돌리기</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Flag className="w-5 h-5 text-emerald-300" />
                  <h4 className="text-base font-bold text-white">시즌 1 점프런 MVP</h4>
                  <p className="text-sm text-slate-300">목숨(HP)·재시작 버튼·사운드가 결합된 첫 플레이어블 게임 완성</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-6">
              <div className="flex items-center gap-2 text-indigo-600">
                <Layers className="w-5 h-5" />
                <h3 className="text-base sm:text-lg font-bold text-slate-900">🔍 프로 개발자처럼 버그를 잡는 3단계 비법</h3>
              </div>
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex items-start gap-3 text-indigo-900">
                <Lightbulb className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-sm leading-relaxed">
                  <strong className="font-bold">주니어 개발자 제6원칙:</strong> "시즌 1의 목표는 완벽한 대작이 아니라, 처음부터 게임오버·재시작까지 한 판이 매끄럽게 돌아가는 MVP를 완성하는 것입니다!"
                </div>
              </div>
            </article>

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={() => switchStage('stage2')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <span>다음: 2단계 버그 사냥 콘솔</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {showStage('stage2') && (
          <section className="space-y-8">
            <article className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl space-y-6 border border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Bug className="w-5 h-5 text-rose-400" />
                    <h3 className="text-base sm:text-lg font-bold text-white">실전 버그 헌팅 &amp; Debug 리포트 시뮬레이터</h3>
                  </div>
                  <p className="text-sm text-slate-400">3가지 버그 사건을 선택해 원인과 Debug 수정(Diff)을 확인해 보세요!</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFixed((f) => !f)}
                  className={`px-4 py-2 rounded-xl text-sm font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
                    isFixed ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950' : 'bg-rose-600 hover:bg-rose-500 text-white'
                  }`}
                >
                  <Wrench className="w-4 h-4" />
                  <span>{isFixed ? '✅ 수정 완료 (원본 보기)' : '🛠️ Debug 모드로 수정하기'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  '🚨 사건 1: 공중 무한 점프 버그',
                  '🚨 사건 2: 발판 아래 순간이동 버그',
                  '🚨 사건 3: F12 빨간 TypeError 멈춤'
                ].map((label, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => { setBugIdx(idx); setIsFixed(false); }}
                    className={`p-3 rounded-xl text-left text-sm font-bold cursor-pointer ${
                      bugIdx === idx
                        ? 'bg-rose-500/20 border border-rose-400/50 text-rose-200'
                        : 'bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="text-sm font-bold text-rose-400 flex items-center gap-1.5">
                    <Terminal className="w-4 h-4" />
                    <span>F12 콘솔 &amp; Given-When-Then 증상</span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">{currentBug.symptom}</p>
                  <pre className="p-3 rounded-xl bg-black/70 border border-rose-500/30 font-mono text-sm text-rose-300 whitespace-pre-wrap leading-relaxed">
                    {currentBug.console}
                  </pre>
                </div>
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="text-sm font-bold text-emerald-400 flex items-center gap-1.5">
                    <GitCompare className="w-4 h-4" />
                    <span>{isFixed ? 'Debug 모드 수정 완료 (Diff +)' : '현재 버그 코드 (수정 전)'}</span>
                  </div>
                  <pre className="p-3 rounded-xl bg-slate-900 border border-slate-800 font-mono text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {isFixed ? currentBug.fixedCode : currentBug.brokenCode}
                  </pre>
                  <p className="text-sm text-cyan-300 leading-relaxed">
                    {isFixed ? currentBug.explain : '상단의 [🛠️ Debug 모드로 수정하기] 버튼을 눌러 처방전을 확인하세요.'}
                  </p>
                </div>
              </div>
            </article>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => switchStage('stage1')}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>이전: 1단계 미션 &amp; 원리</span>
              </button>
              <button
                type="button"
                onClick={() => switchStage('stage3')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <span>다음: 3단계 실전 Kilo 퀘스트</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {showStage('stage3') && (
          <section className="space-y-8">
            <ToolModeSwitcher mode={toolMode} onChange={setToolMode} />
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-indigo-600">
                <Terminal className="w-5 h-5" />
                <span className="text-sm font-extrabold uppercase tracking-wider">STAGE 03 · 실전 VS CODE + KILO 5대 퀘스트</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                Debug 모드로 버그를 잡고 시즌 1 점프런 MVP를 완성하세요!
              </h3>
            </div>

            <div className="space-y-6">
              {prompts.map((q) => (
                <article key={q.id} className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className={`px-2.5 py-1 rounded-lg font-mono text-sm font-extrabold ${q.badgeClass}`}>{toCodexBadge(q.badge, toolMode)}</span>
                      <div>
                        <h4 className="text-base font-bold text-slate-900">{q.title}</h4>
                        <span className="text-sm font-mono text-indigo-600 font-bold block">{q.sub}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(q.id, toCodexPrompt(q.text, toolMode, q.badge))}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedId === q.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedId === q.id ? '복사됨! ✨' : '프롬프트 복사'}</span>
                    </button>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 font-mono text-sm text-slate-800 leading-relaxed select-all whitespace-pre-wrap">
                    {toCodexPrompt(q.text, toolMode, q.badge)}
                  </div>
                </article>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => switchStage('stage2')}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>이전: 2단계 버그 사냥 콘솔</span>
              </button>
              <button
                type="button"
                onClick={() => switchStage('stage4')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <span>다음: 4단계 점검 &amp; 시즌 1 완주</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {showStage('stage4') && (
          <section className="space-y-6">
            <article className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl space-y-6 border border-slate-800">
              <div className="flex items-center gap-2 text-cyan-400">
                <Search className="w-4 h-4" />
                <h3 className="text-base sm:text-lg font-bold text-white">🔍 주니어 개발자를 위한 전문 용어 돋보기</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-2xl bg-slate-800/90 border border-slate-700/80 space-y-2">
                  <h4 className="text-base font-bold text-white">🕵️‍♂️ 디버그 모드</h4>
                  <span className="text-sm font-mono text-slate-400 block">Debug Mode</span>
                  <p className="text-sm text-slate-300">에러 로그와 재현 조건을 바탕으로 결함의 원인을 분석하고 최소 범위만 수정하는 모드.</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-800/90 border border-slate-700/80 space-y-2">
                  <h4 className="text-base font-bold text-white">🏆 최소 기능 제품</h4>
                  <span className="text-sm font-mono text-slate-400 block">MVP (Minimum Viable Product)</span>
                  <p className="text-sm text-slate-300">핵심 가치가 완전히 동작하는 최소한의 제품 버전.</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <CheckSquare className="w-5 h-5 text-emerald-600" />
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">자가 점검 체크리스트</h3>
                    <p className="text-sm text-slate-500">시즌 1 완주! 6가지 디버깅·MVP 통합 점검 항목을 체크해 보세요.</p>
                  </div>
                </div>
                <span className="text-sm font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                  {checkedCount} / 6 완료
                </span>
              </div>

              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-emerald-500 to-indigo-600 rounded-full transition-all duration-300" style={{ width: `${progressPct}%` }} />
              </div>

              <div className="space-y-2.5">
                {[
                  '1. Stage 2 버그 사냥 콘솔에서 3가지 버그의 원인과 수정 코드를 모두 확인했나요?',
                  '2. 브라우저에서 F12 개발자 도구 Console 탭을 열어 빨간 에러 여부를 확인해 보았나요?',
                  '3. Kilo Debug 모드에 Given-When-Then 형식으로 버그를 설명해 보았나요?',
                  '4. 목숨(HP 3), 게임오버, [다시 시작] 버튼까지 한 판이 매끄럽게 돌아가는 MVP를 완성했나요?',
                  '5. 실험 후 Restore Checkpoint로 안전하게 이전 코드로 되돌리는 훈련을 마쳤나요?',
                  '6. @SPEC.md에 시즌 1 MVP v1.0 완주 기록을 남겼나요?'
                ].map((txt, idx) => (
                  <label key={idx} className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/20 transition-all cursor-pointer">
                    <input type="checkbox" checked={checklist[idx]} onChange={() => toggleCheck(idx)} className="w-4 h-4 mt-1 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300" />
                    <span className="text-sm text-slate-700 leading-relaxed">{txt}</span>
                  </label>
                ))}
              </div>
            </article>

            {checkedCount === 6 && (
              <article className="p-6 sm:p-7 rounded-2xl bg-gradient-to-r from-emerald-900 via-slate-900 to-indigo-950 text-white border-2 border-emerald-500/50 shadow-lg space-y-4 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <Award className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-emerald-300">시즌 1 (1~6강) 완주 축하합니다! 점프런 MVP 완성 🎉</h4>
                    <p className="text-sm text-slate-300">이제 시즌 2(7~12강)에서 스스로 생각하고 추격하는 몬스터 AI와 거대 보스전을 만들어 봅시다!</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-sm text-emerald-300 font-semibold block">시즌 2 첫 강의 잠금 해제</span>
                    <p className="text-sm text-white font-bold">7강: 생각하는 몬스터: 상태 머신(FSM) 적군 AI</p>
                  </div>
                  <a href="/materials/game-ai/lessons/07-monster-fsm/index.html" className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer">
                    <span>7강 시작하기</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </div>
              </article>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => switchStage('stage3')}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>이전: 3단계 실전 Kilo 퀘스트</span>
              </button>
              <button
                type="button"
                onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" />
                <span>맨 위로</span>
              </button>
            </div>
          </section>
        )}
      </main>

      <footer className="mt-auto border-t border-slate-200 bg-white py-6">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-slate-500">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Gamepad2 className="w-4 h-4 text-violet-600" />
            <span className="font-bold text-slate-700">나만의 웹 아케이드 게임 만들기 (VS Code + Kilo 12강)</span>
          </div>
          <span>6강 · Kilo Debug 모드 &amp; 점프런 MVP 완성</span>
        </div>
      </footer>
    </div>
  );
};

export default GameLesson06;
