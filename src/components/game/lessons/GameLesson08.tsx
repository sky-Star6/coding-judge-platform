import React, { useState, useEffect, useRef } from 'react';
import {
  Gamepad2,
  Eye,
  Route,
  ScanLine,
  Layers,
  Lightbulb,
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  RotateCcw,
  Terminal,
  Copy,
  Check,
  Search,
  CheckSquare,
  Award
} from 'lucide-react';
import { useGameToolMode, ToolModeSwitcher, toCodexBadge, toCodexPrompt } from '../ToolModeSwitcher';

type StageId = 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'all';

const COLS = 16;
const ROWS = 9;

export const GameLesson08: React.FC = () => {
  const [activeStage, setActiveStage] = useState<StageId>('stage1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useGameToolMode();
  const [checklist, setChecklist] = useState<boolean[]>([false, false, false, false, false, false]);

  const [showRay, setShowRay] = useState(true);
  const [showPath, setShowPath] = useState(true);
  const [losVisible, setLosVisible] = useState(false);
  const [pathLen, setPathLen] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridRef = useRef<number[][]>([]);
  const playerRef = useRef({ c: 2, r: 4 });
  const monsterRef = useRef({ c: 13, r: 4 });

  const initGrid = () => {
    const g = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    for (let r = 2; r <= 6; r++) g[r][7] = 1;
    g[1][4] = 1; g[2][4] = 1;
    g[6][10] = 1; g[7][10] = 1;
    gridRef.current = g;
    playerRef.current = { c: 2, r: 4 };
  };

  useEffect(() => {
    initGrid();
    const saved = localStorage.getItem('game_lesson_08_checklist');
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

  const drawMaze = () => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cw = w / COLS;
    const ch = h / ROWS;
    const g = gridRef.current;
    const p = playerRef.current;
    const m = monsterRef.current;

    ctx.clearRect(0, 0, w, h);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (g[r]?.[c] === 1) {
          ctx.fillStyle = '#334155';
          ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
        } else {
          ctx.strokeStyle = '#1e293b';
          ctx.strokeRect(c * cw, r * ch, cw, ch);
        }
      }
    }

    // BFS Path
    const q: [number, number][] = [[m.c, m.r]];
    const prev: ([number, number] | null)[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    const vis: boolean[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    vis[m.r][m.c] = true;
    let path: [number, number][] = [];
    while (q.length > 0) {
      const [c, r] = q.shift()!;
      if (c === p.c && r === p.r) {
        let cur: [number, number] | null = [c, r];
        while (cur) {
          path.push(cur);
          cur = prev[cur[1]][cur[0]];
        }
        path = path.reverse();
        break;
      }
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS && !vis[nr][nc] && g[nr]?.[nc] === 0) {
          vis[nr][nc] = true;
          prev[nr][nc] = [c, r];
          q.push([nc, nr]);
        }
      }
    }
    setPathLen(path.length > 0 ? path.length - 1 : 0);

    if (showPath && path.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      path.forEach(([c, r], idx) => {
        const x = (c + 0.5) * cw;
        const y = (r + 0.5) * ch;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }

    let los = true;
    for (let i = 1; i < 40; i++) {
      const t = i / 40;
      const c = Math.floor(m.c + 0.5 + (p.c - m.c) * t);
      const r = Math.floor(m.r + 0.5 + (p.r - m.r) * t);
      if (g[r]?.[c] === 1) {
        los = false;
        break;
      }
    }
    setLosVisible(los);

    if (showRay) {
      ctx.strokeStyle = los ? '#f43f5e' : '#10b981';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo((m.c + 0.5) * cw, (m.r + 0.5) * ch);
      ctx.lineTo((p.c + 0.5) * cw, (p.r + 0.5) * ch);
      ctx.stroke();
    }

    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.arc((p.c + 0.5) * cw, (p.r + 0.5) * ch, Math.min(cw, ch) * 0.34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = los ? '#f43f5e' : '#10b981';
    ctx.beginPath();
    ctx.arc((m.c + 0.5) * cw, (m.r + 0.5) * ch, Math.min(cw, ch) * 0.36, 0, Math.PI * 2);
    ctx.fill();
  };

  useEffect(() => {
    if (activeStage === 'stage2' || activeStage === 'all') {
      drawMaze();
    }
  }, [activeStage, showRay, showPath]);

  const movePlayer = (dc: number, dr: number) => {
    const nc = playerRef.current.c + dc;
    const nr = playerRef.current.r + dr;
    if (nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS && gridRef.current[nr]?.[nc] === 0) {
      playerRef.current = { c: nc, r: nr };
      drawMaze();
    }
  };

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
    localStorage.setItem('game_lesson_08_checklist', JSON.stringify(obj));
    if (next.every(Boolean)) {
      localStorage.setItem('game_lesson_08_completed', 'true');
    } else {
      localStorage.removeItem('game_lesson_08_completed');
    }
  };

  const checkedCount = checklist.filter(Boolean).length;
  const progressPct = Math.round((checkedCount / 6) * 100);
  const showStage = (s: Exclude<StageId, 'all'>) => activeStage === 'all' || activeStage === s;

  const prompts = [
    {
      id: 'q1',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 01. js/vision.js 투시 방지 시야 센서 만들기',
      sub: 'hasLineOfSight(a, b, walls) 구현',
      text: `[Mode: Code]\n\n[Goal]:\njs/vision.js 파일을 새로 만들어서, 두 점(a, b)을 잇는 선분이 벽(walls 배열)에 가로막히지 않았는지 검사하는 hasLineOfSight(a, b, walls) 함수를 export 해줘.\n\n[Condition]:\n1. 선분을 20단계로 잘게 쪼개어 각 점이 벽 사각형(x, y, w, h) 안에 들어가는지 검사하는 직관적인 레이캐스팅 방식을 사용해 줘.\n2. 중간에 벽이 하나라도 있으면 false, 막힌 벽이 없으면 true를 반환하게 해줘.\n3. .kilorules 규칙에 따라 한국어 주석을 달아줘.`
    },
    {
      id: 'q2',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 02. @js/enemy.js 에 시야 판정 연결하기',
      sub: '벽 뒤에 숨으면 추격 중지!',
      text: `[Mode: Code]\n\n[Goal]:\n@js/enemy.js 에서 @js/vision.js 의 hasLineOfSight를 import 해서, 몬스터가 벽 너머의 플레이어를 투시하지 못하게 고쳐줘.\n\n[Condition]:\n1. 거리가 detectRadius 이내이면서 동시에 hasLineOfSight가 true일 때만 CHASE 상태로 전환되게 해줘.\n2. 벽 뒤에 숨으면 다시 PATROL 상태로 돌아가도록 작성해 줘.`
    },
    {
      id: 'q3',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 03. js/pathfinding.js 미로 길찾기(BFS/A*) 추가하기',
      sub: '장애물을 우회하는 최단 경로 탐색',
      text: `[Mode: Code]\n\n[Goal]:\njs/pathfinding.js 파일을 새로 만들어서, 2차원 격자(grid) 위에서 출발지(start)부터 목표지(goal)까지의 최단 경로를 찾는 findPath(grid, start, goal) 함수를 export 해줘.\n\n[Condition]:\n1. 벽(1)을 피해 빈 칸(0)으로만 상하좌우 이동하는 BFS(또는 A*) 알고리즘으로 작성해 줘.\n2. 경로 배열([{x, y}, ...])을 반환하도록 하고, .kilorules 에 따라 한국어 주석을 달아줘.`
    },
    {
      id: 'q4',
      badge: '시각화 검증',
      badgeClass: 'bg-amber-100 text-amber-800',
      title: 'QUEST 04. V키 디버그 선 시각화 모드 붙이기',
      sub: '시야 광선 & 최단 경로 점선 그리기',
      text: `[Mode: Code]\n\n[Goal]:\n@js/main.js 에 키보드 V키를 누를 때마다 켜고 끌 수 있는 debugMode를 추가해 줘.\n\n[Condition]:\n1. debugMode가 true일 때 몬스터와 플레이어 사이의 시야 광선(보이면 빨강, 벽에 막히면 초록)을 그려줘.\n2. findPath로 찾은 최단 경로가 있다면 노란색 점선으로 함께 표시해 줘.`
    },
    {
      id: 'q5',
      badge: '문서 동기화',
      badgeClass: 'bg-violet-100 text-violet-700',
      title: 'QUEST 05. @SPEC.md 에 8강 완료 및 새 모듈 기록하기',
      sub: '설계도 동기화',
      text: `[Mode: Code]\n\n[Goal]:\n@SPEC.md 에 8강(레이캐스팅 시야 & 길찾기 AI 완료)과 새 모듈 @js/vision.js @js/pathfinding.js 를 기록해 줘.`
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
              <span className="text-sm font-bold text-slate-900 truncate">8강: 벽 뒤는 안 보여! 시야 판정 &amp; A* 길찾기 AI</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200" role="tablist">
            {[
              { id: 'stage1' as const, num: 1, label: '미션 & 원리' },
              { id: 'stage2' as const, num: 2, label: '시야 & 길찾기' },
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
                    <Eye className="w-4 h-4 text-cyan-300" />
                    시즌 2 · 8강 · 지능형 시야와 경로 탐색
                  </span>
                  <span className="text-sm font-semibold text-slate-300">Raycasting + A* Pathfinding + Debug Draw</span>
                </div>
                <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight leading-snug">
                  벽 뒤는 안 보여! 레이캐스팅 시야 &amp; A* 미로 길찾기 AI 🧭
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                  광선 시야 센서(Raycasting)와 장애물을 우회하는 최단 경로 길찾기(A* / BFS)를 Kilo로 구현해 봅니다!
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Eye className="w-5 h-5 text-cyan-300" />
                  <h4 className="text-base font-bold text-white">시야 판정 (Ray)</h4>
                  <p className="text-sm text-slate-300">광선이 벽에 막히면 플레이어가 안 보이도록 투시 능력 차단하기</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Route className="w-5 h-5 text-amber-300" />
                  <h4 className="text-base font-bold text-white">미로 길찾기 (A*)</h4>
                  <p className="text-sm text-slate-300">바둑판 격자 위에서 벽을 피해 최단 거리로 돌아오는 경로 찾기</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <ScanLine className="w-5 h-5 text-emerald-300" />
                  <h4 className="text-base font-bold text-white">디버그 시각화</h4>
                  <p className="text-sm text-slate-300">보이지 않는 시야선과 탐색 경로를 V키로 화면에 그려 검증하기</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-6">
              <div className="flex items-center gap-2 text-indigo-600">
                <Layers className="w-5 h-5" />
                <h3 className="text-base sm:text-lg font-bold text-slate-900">🧭 천재 몬스터 AI의 3가지 감각 원리</h3>
              </div>
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex items-start gap-3 text-indigo-900">
                <Lightbulb className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-sm leading-relaxed">
                  <strong className="font-bold">주니어 개발자 제8원칙:</strong> "길찾기나 시야 같은 복잡한 수학 코드를 Kilo에게 시킬 때는 반드시 '화면에 선으로 그려서 눈으로 확인할 수 있는 디버그 모드'를 함께 만들게 하세요!"
                </div>
              </div>
            </article>

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={() => switchStage('stage2')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <span>다음: 2단계 시야 &amp; 길찾기 실습</span>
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
                    <Eye className="w-5 h-5 text-cyan-400" />
                    <h3 className="text-base sm:text-lg font-bold text-white">시야 광선(Ray) &amp; 미로 최단경로 시뮬레이터</h3>
                  </div>
                  <p className="text-sm text-slate-400">플레이어를 이동하거나 캔버스 칸을 클릭해 벽을 세우고 지워보세요!</p>
                </div>
                <button
                  type="button"
                  onClick={() => { initGrid(); drawMaze(); }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>미로 초기화</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">시야 판정 (Ray)</span>
                  <span className={`font-mono font-extrabold ${losVisible ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {losVisible ? '발견됨! (VISIBLE)' : '벽에 가림 (HIDDEN)'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">최단 경로 길이</span>
                  <span className="font-mono font-extrabold text-amber-400">{pathLen} 칸</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">몬스터 이동 모드</span>
                  <span className="font-mono font-extrabold text-cyan-400">우회 길찾기 ON</span>
                </div>
              </div>

              <div className="relative w-full aspect-[16/9] bg-slate-950 rounded-2xl border-2 border-slate-700 overflow-hidden shadow-2xl">
                <canvas ref={canvasRef} width={760} height={428} className="w-full h-full block" />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => movePlayer(-1, 0)} className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 cursor-pointer">←</button>
                  <button type="button" onClick={() => movePlayer(0, -1)} className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 cursor-pointer">↑</button>
                  <button type="button" onClick={() => movePlayer(0, 1)} className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 cursor-pointer">↓</button>
                  <button type="button" onClick={() => movePlayer(1, 0)} className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 cursor-pointer">→</button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => setShowRay((r) => !r)} className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold cursor-pointer">
                    {showRay ? '시야 광선 보기: ON' : '시야 광선 보기: OFF'}
                  </button>
                  <button type="button" onClick={() => setShowPath((p) => !p)} className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-extrabold cursor-pointer">
                    {showPath ? '최단경로 보기: ON' : '최단경로 보기: OFF'}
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
                Kilo에게 시야 센서(vision.js)와 길찾기(pathfinding.js)를 차례로 맡겨보세요!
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
                <span>이전: 2단계 시야 &amp; 길찾기</span>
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
                  <h4 className="text-base font-bold text-white">🔦 레이캐스팅</h4>
                  <span className="text-sm font-mono text-slate-400 block">Raycasting</span>
                  <p className="text-sm text-slate-300">시작점에서 광선(Ray)을 투사하여 장애물과의 교차점을 판별하는 기법.</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-800/90 border border-slate-700/80 space-y-2">
                  <h4 className="text-base font-bold text-white">🗺️ A* 길찾기</h4>
                  <span className="text-sm font-mono text-slate-400 block">A* (A-Star) Pathfinding</span>
                  <p className="text-sm text-slate-300">격자 맵에서 출발지부터 목표지까지의 최단 경로를 찾는 탐색 알고리즘.</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <CheckSquare className="w-5 h-5 text-emerald-600" />
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">자가 점검 체크리스트</h3>
                    <p className="text-sm text-slate-500">오늘 배운 6가지 시야 판정·길찾기 AI 실습을 모두 완료했는지 점검해 보세요.</p>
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
                  '1. Stage 2 시뮬레이터에서 벽을 세우고, 벽 뒤로 숨었을 때 시야가 차단(HIDDEN)되는 것을 확인했나요?',
                  '2. js/vision.js를 만들어 선분 레이캐스팅 시야 판정을 구현했나요?',
                  '3. @js/enemy.js에 시야 판정을 연결해 벽 너머 투시 버그를 막았나요?',
                  '4. js/pathfinding.js로 장애물을 우회하는 최단 경로 탐색을 구현했나요?',
                  '5. V키 디버그 모드로 시야 광선과 최단 경로 점선을 눈으로 검증했나요?',
                  '6. @SPEC.md에 8강 완료와 새 모듈 2개를 기록했나요?'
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
                    <h4 className="text-base font-bold text-emerald-300">8강 완주! 시야 센서 &amp; 길찾기 천재 AI 완성 🎉</h4>
                    <p className="text-sm text-slate-300">이제 9강에서 체력에 따라 3단계로 변신하는 거대 보스 레이드와 회귀 테스트에 도전해 봅시다!</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-sm text-emerald-300 font-semibold block">다음 학습 코스 잠금 해제</span>
                    <p className="text-sm text-white font-bold">9강: 거대 보스 레이드: 3단계 패턴 &amp; 회귀 테스트</p>
                  </div>
                  <a href="/materials/game-ai/lessons/09-boss-regression/index.html" className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer">
                    <span>9강 시작하기</span>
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
          <span>8강 · 시야 판정 &amp; A* 길찾기 AI</span>
        </div>
      </footer>
    </div>
  );
};

export default GameLesson08;
