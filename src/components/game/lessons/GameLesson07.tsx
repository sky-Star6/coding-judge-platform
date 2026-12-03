import React, { useState, useEffect, useRef } from 'react';
import {
  Gamepad2,
  Ghost,
  Footprints,
  Flame,
  Wind,
  Layers,
  Lightbulb,
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  RotateCcw,
  Zap,
  Terminal,
  Copy,
  Check,
  Search,
  CheckSquare,
  Award
} from 'lucide-react';
import { useGameToolMode, ToolModeSwitcher, toCodexBadge, toCodexPrompt } from '../ToolModeSwitcher';

type StageId = 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'all';
type FsmState = 'PATROL' | 'CHASE' | 'FLEE';

export const GameLesson07: React.FC = () => {
  const [activeStage, setActiveStage] = useState<StageId>('stage1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useGameToolMode();
  const [checklist, setChecklist] = useState<boolean[]>([false, false, false, false, false, false]);

  const [fsmHud, setFsmHud] = useState<{ state: FsmState; dist: number; hp: number }>({
    state: 'PATROL',
    dist: 420,
    hp: 100
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const moveRef = useRef({ left: false, right: false, up: false, down: false });
  const playerRef = useRef({ x: 100, y: 200, r: 16, speed: 4 });
  const enemyRef = useRef({ x: 520, y: 200, r: 20, hp: 100, maxHp: 100, state: 'PATROL' as FsmState, patrolDir: 1, detectRadius: 170 });

  useEffect(() => {
    const saved = localStorage.getItem('game_lesson_07_checklist');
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeStage !== 'stage2' && activeStage !== 'all') return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
      if (e.key === 'ArrowLeft' || e.key === 'a') moveRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') moveRef.current.right = true;
      if (e.key === 'ArrowUp' || e.key === 'w') moveRef.current.up = true;
      if (e.key === 'ArrowDown' || e.key === 's') moveRef.current.down = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') moveRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') moveRef.current.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w') moveRef.current.up = false;
      if (e.key === 'ArrowDown' || e.key === 's') moveRef.current.down = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeStage]);

  useEffect(() => {
    let animId: number;
    const loop = () => {
      const canvas = canvasRef.current;
      if (canvas && canvas.width > 0) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const p = playerRef.current;
          const e = enemyRef.current;
          const mv = moveRef.current;

          if (mv.left) p.x -= p.speed;
          if (mv.right) p.x += p.speed;
          if (mv.up) p.y -= p.speed;
          if (mv.down) p.y += p.speed;
          p.x = Math.max(p.r, Math.min(w - p.r, p.x));
          p.y = Math.max(p.r, Math.min(h - p.r, p.y));

          const dx = p.x - e.x;
          const dy = p.y - e.y;
          const dist = Math.hypot(dx, dy);

          if (e.hp <= 30) e.state = 'FLEE';
          else if (dist <= e.detectRadius) e.state = 'CHASE';
          else e.state = 'PATROL';

          if (e.state === 'PATROL') {
            e.y += e.patrolDir * 1.4;
            if (e.y < 50 || e.y > h - 50) e.patrolDir *= -1;
          } else if (e.state === 'CHASE' && dist > 1) {
            e.x += (dx / dist) * 2.4;
            e.y += (dy / dist) * 2.4;
          } else if (e.state === 'FLEE' && dist > 1) {
            e.x -= (dx / dist) * 2.8;
            e.y -= (dy / dist) * 2.8;
          }
          e.x = Math.max(e.r, Math.min(w - e.r, e.x));
          e.y = Math.max(e.r, Math.min(h - e.r, e.y));

          ctx.clearRect(0, 0, w, h);

          const color = e.state === 'CHASE' ? '#f43f5e' : e.state === 'FLEE' ? '#a855f7' : '#10b981';
          ctx.save();
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.35;
          ctx.setLineDash([6, 6]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.detectRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = '#06b6d4';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 13px sans-serif';
          ctx.textAlign = 'center';
          const emoji = e.state === 'CHASE' ? '😡 CHASE' : e.state === 'FLEE' ? '😱 FLEE' : '😴 PATROL';
          ctx.fillText(emoji, e.x, e.y - e.r - 10);

          setFsmHud({ state: e.state, dist: Math.round(dist), hp: e.hp });
        }
      }
      animId = requestAnimationFrame(loop);
    };
    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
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
    localStorage.setItem('game_lesson_07_checklist', JSON.stringify(obj));
    if (next.every(Boolean)) {
      localStorage.setItem('game_lesson_07_completed', 'true');
    } else {
      localStorage.removeItem('game_lesson_07_completed');
    }
  };

  const checkedCount = checklist.filter(Boolean).length;
  const progressPct = Math.round((checkedCount / 6) * 100);
  const showStage = (s: Exclude<StageId, 'all'>) => activeStage === 'all' || activeStage === s;

  const prompts = [
    {
      id: 'q1',
      badge: 'Architect 모드',
      badgeClass: 'bg-violet-100 text-violet-700',
      title: 'QUEST 01. js/enemy.js FSM 몬스터 설계하기',
      sub: 'PATROL / CHASE / FLEE 상태 전이 계획',
      text: `[Mode: Architect]\n\n[Goal]:\n@SPEC.md 와 @js/main.js 를 읽고, 새 파일 js/enemy.js 에 3가지 상태(PATROL, CHASE, FLEE)를 가진 Enemy 클래스를 추가하는 설계도를 작성해 줘.\n\n[Condition]:\n1. 아직 코드는 만들지 말고, 상태가 바뀌는 거리 기준(예: 180px)과 체력 기준(30% 이하)을 정리해 줘.\n2. 기존 점프런 게임의 발판·충돌과 어떻게 어울릴지 간단히 제안해 줘.`
    },
    {
      id: 'q2',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 02. js/enemy.js 생성 & 3단계 FSM 구현하기',
      sub: 'switch (this.state) 기반 상태 머신',
      text: `[Mode: Code]\n\n[Goal]:\njs/enemy.js 파일을 새로 만들어서 Enemy 클래스를 export 해줘.\n\n[Condition]:\n1. state 속성은 'PATROL', 'CHASE', 'FLEE' 중 하나를 가지며, hp(기본 100)와 maxHp 속성을 포함해 줘.\n2. update(player, canvasWidth)에서 Math.hypot로 플레이어와의 거리를 계산해 상태를 전환하고, switch (this.state)로 이동 로직을 구현해 줘.\n3. draw(ctx)에서는 상태에 따라 몬스터 색상을 다르게(초록/빨강/보라) 그리고 위에 상태 텍스트를 띄워 줘.\n4. .kilorules 규칙에 따라 친절한 한국어 주석을 달아줘.`
    },
    {
      id: 'q3',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 03. @js/main.js 에 몬스터 소환 & 반격 연동하기',
      sub: '기존 MVP와 몬스터 AI 결합',
      text: `[Mode: Code]\n\n[Goal]:\n@js/main.js 에서 @js/enemy.js 를 import 해서 게임 화면에 FSM 몬스터 1마리를 등장시켜 줘.\n\n[Condition]:\n1. 플레이어가 위에서 몬스터를 밟거나(vy > 0) 공격 키(F키)를 누르면 몬스터 hp가 40 깎이게 해줘.\n2. 몬스터 hp가 30 이하로 내려가면 FLEE 상태로 변해 도망가는지 테스트할 수 있게 해줘.\n3. 기존 시즌 1의 코인·발판·사운드 기능은 그대로 유지해야 해.`
    },
    {
      id: 'q4',
      badge: 'Ask 모드',
      badgeClass: 'bg-cyan-100 text-cyan-800',
      title: 'QUEST 04. FSM 패턴이 왜 게임 AI에 필수인지 물어보기',
      sub: 'AI 설계 원리 복습',
      text: `[Mode: Ask]\n\n[Goal]:\n@js/enemy.js 처럼 상태 머신(FSM)으로 코드를 짜면, 그냥 if/else를 마구 섞어 쓸 때보다 어떤 점이 좋은지 2가지로 설명해 줘.\n그리고 만약 '공격(ATTACK)' 상태를 4번째로 추가하려면 어디를 고치면 되는지 알려줘!`
    },
    {
      id: 'q5',
      badge: '문서 동기화',
      badgeClass: 'bg-amber-100 text-amber-800',
      title: 'QUEST 05. @SPEC.md 에 7강 완료 및 enemy.js 기록하기',
      sub: '설계도 업데이트',
      text: `[Mode: Code]\n\n[Goal]:\n@SPEC.md 에 7강(FSM 몬스터 AI 구현 완료)과 새 모듈 @js/enemy.js 를 추가해 줘.`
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
              <span className="text-sm font-bold text-slate-900 truncate">7강: 생각하는 몬스터: 상태 머신(FSM) 적군 AI</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200" role="tablist">
            {[
              { id: 'stage1' as const, num: 1, label: '미션 & 원리' },
              { id: 'stage2' as const, num: 2, label: '몬스터 FSM 실습' },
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
            <article className="bg-gradient-to-br from-cyan-950 via-slate-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl space-y-6 border border-cyan-500/20">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-bold bg-cyan-500/30 text-cyan-200 border border-cyan-400/30">
                    <Ghost className="w-4 h-4 text-cyan-300" />
                    시즌 2 시작 · 7강 · 자율 게임 AI
                  </span>
                  <span className="text-sm font-semibold text-slate-300">Finite State Machine (FSM) + @js/enemy.js</span>
                </div>
                <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight leading-snug">
                  생각하는 몬스터! 상태 머신(FSM) 적군 AI 만들기 👾
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                  플레이어를 보면 달려들고 체력이 떨어지면 도망치는 살아있는 몬스터를 <span className="font-mono text-cyan-300">js/enemy.js</span>에 구현해 봅시다!
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Footprints className="w-5 h-5 text-emerald-300" />
                  <h4 className="text-base font-bold text-white">😴 순찰 (PATROL)</h4>
                  <p className="text-sm text-slate-300">플레이어가 멀리 있을 때는 정해진 구역을 천천히 오가며 순찰하기</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Flame className="w-5 h-5 text-rose-300" />
                  <h4 className="text-base font-bold text-white">😡 추격 (CHASE)</h4>
                  <p className="text-sm text-slate-300">감지 반경 안에 플레이어가 들어오면 눈이 빨개지며 빠르게 쫓아오기</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Wind className="w-5 h-5 text-violet-300" />
                  <h4 className="text-base font-bold text-white">😱 도망 (FLEE)</h4>
                  <p className="text-sm text-slate-300">체력이 30% 이하로 떨어지면 반대 방향으로 필사적으로 도망치기</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-6">
              <div className="flex items-center gap-2 text-indigo-600">
                <Layers className="w-5 h-5" />
                <h3 className="text-base sm:text-lg font-bold text-slate-900">🧠 몬스터에게 두뇌를 심어주는 3가지 원리</h3>
              </div>
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex items-start gap-3 text-indigo-900">
                <Lightbulb className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-sm leading-relaxed">
                  <strong className="font-bold">주니어 개발자 제7원칙:</strong> "몬스터가 순찰하다가 추격하고 도망가는 모습을 플레이어가 눈으로 바로 알 수 있게 색상이나 이모지(😴/😡/😱)로 상태를 표현해 주세요!"
                </div>
              </div>
            </article>

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={() => switchStage('stage2')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <span>다음: 2단계 몬스터 FSM 실습</span>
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
                    <Ghost className="w-5 h-5 text-cyan-400" />
                    <h3 className="text-base sm:text-lg font-bold text-white">몬스터 FSM 상태 머신 시뮬레이터</h3>
                  </div>
                  <p className="text-sm text-slate-400">방향키로 플레이어를 움직이거나 몬스터 HP를 깎아 상태 변화를 확인해 보세요!</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playerRef.current = { x: 100, y: 200, r: 16, speed: 4 };
                    enemyRef.current.hp = 100;
                    enemyRef.current.state = 'PATROL';
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>초기화</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">현재 몬스터 상태</span>
                  <span className="font-mono font-extrabold text-emerald-400">{fsmHud.state}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">플레이어와의 거리</span>
                  <span className="font-mono font-extrabold text-cyan-400">{fsmHud.dist} px</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">몬스터 체력 (HP)</span>
                  <span className="font-mono font-extrabold text-amber-400">{fsmHud.hp} / 100</span>
                </div>
              </div>

              <div className="relative w-full aspect-[16/9] bg-slate-950 rounded-2xl border-2 border-slate-700 overflow-hidden shadow-2xl">
                <canvas ref={canvasRef} width={760} height={428} className="w-full h-full block" />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onMouseDown={() => { moveRef.current.left = true; }} onMouseUp={() => { moveRef.current.left = false; }} onMouseLeave={() => { moveRef.current.left = false; }} className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 cursor-pointer">←</button>
                  <button type="button" onMouseDown={() => { moveRef.current.up = true; }} onMouseUp={() => { moveRef.current.up = false; }} onMouseLeave={() => { moveRef.current.up = false; }} className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 cursor-pointer">↑</button>
                  <button type="button" onMouseDown={() => { moveRef.current.down = true; }} onMouseUp={() => { moveRef.current.down = false; }} onMouseLeave={() => { moveRef.current.down = false; }} className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 cursor-pointer">↓</button>
                  <button type="button" onMouseDown={() => { moveRef.current.right = true; }} onMouseUp={() => { moveRef.current.right = false; }} onMouseLeave={() => { moveRef.current.right = false; }} className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 cursor-pointer">→</button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => { enemyRef.current.hp = Math.max(0, enemyRef.current.hp - 40); }}
                    className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <Zap className="w-4 h-4" />
                    <span>⚡ 몬스터 HP 40 깎기</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { enemyRef.current.hp = 100; }}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer"
                  >
                    💚 HP 회복
                  </button>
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
                Architect 모드로 enemy.js를 설계하고, 지능형 몬스터를 소환하세요!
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
                <span>이전: 2단계 몬스터 FSM 실습</span>
              </button>
              <button
                type="button"
                onClick={() => switchStage('stage4')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <span>다음: 4단계 점검 &amp; 언락</span>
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
                  <h4 className="text-base font-bold text-white">🤖 유한 상태 머신</h4>
                  <span className="text-sm font-mono text-slate-400 block">FSM (Finite State Machine)</span>
                  <p className="text-sm text-slate-300">유한한 개수의 상태와 상태 간 전이 규칙으로 객체의 행동을 제어하는 모델.</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-800/90 border border-slate-700/80 space-y-2">
                  <h4 className="text-base font-bold text-white">📏 유클리드 거리</h4>
                  <span className="text-sm font-mono text-slate-400 block">Euclidean Distance (Math.hypot)</span>
                  <p className="text-sm text-slate-300">2차원 좌표 평면에서 두 점 사이의 직선 거리를 계산하는 표준 거리 측정법.</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <CheckSquare className="w-5 h-5 text-emerald-600" />
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">자가 점검 체크리스트</h3>
                    <p className="text-sm text-slate-500">오늘 배운 6가지 몬스터 FSM AI 실습을 모두 완료했는지 점검해 보세요.</p>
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
                  '1. Stage 2 시뮬레이터에서 몬스터의 상태가 PATROL → CHASE → FLEE로 변하는 것을 모두 체험했나요?',
                  '2. Kilo Architect 모드로 js/enemy.js 설계도를 먼저 확인했나요?',
                  '3. js/enemy.js에 Math.hypot 거리 계산과 상태 머신을 구현했나요?',
                  '4. @js/main.js에 몬스터를 등장시키고 HP를 깎았을 때 도망가는지 테스트했나요?',
                  '5. 기존 1~6강 기능(점프, 코인, 사운드)이 망가지지 않았는지 확인했나요?',
                  '6. @SPEC.md에 7강 완료 및 js/enemy.js를 기록했나요?'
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
                    <h4 className="text-base font-bold text-emerald-300">7강 완주! 스스로 생각하는 FSM 몬스터 AI 완성 🎉</h4>
                    <p className="text-sm text-slate-300">이제 8강에서 몬스터가 벽을 투시하지 못하게 막는 레이캐스팅 시야와 A* 길찾기를 배워 봅시다!</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-sm text-emerald-300 font-semibold block">다음 학습 코스 잠금 해제</span>
                    <p className="text-sm text-white font-bold">8강: 벽 뒤는 안 보여! 시야 판정 &amp; A* 길찾기 AI</p>
                  </div>
                  <a href="/materials/game-ai/lessons/08-vision-pathfinding/index.html" className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer">
                    <span>8강 시작하기</span>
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
          <span>7강 · 상태 머신(FSM) 적군 AI</span>
        </div>
      </footer>
    </div>
  );
};

export default GameLesson07;
