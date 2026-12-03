import React, { useState, useEffect, useRef } from 'react';
import {
  Gamepad2,
  Activity,
  Wind,
  ArrowUpCircle,
  Crosshair,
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

export const GameLesson03: React.FC = () => {
  const [activeStage, setActiveStage] = useState<StageId>('stage1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useGameToolMode();
  const [checklist, setChecklist] = useState<boolean[]>([false, false, false, false, false, false]);

  const [accel, setAccel] = useState(0.9);
  const [friction, setFriction] = useState(0.86);
  const [gravity, setGravity] = useState(0.6);
  const [jumpPower, setJumpPower] = useState(12);
  const [hud, setHud] = useState({ vx: 0, vy: 0, grounded: true });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef({ left: false, right: false });
  const playerRef = useRef({ x: 180, y: 120, w: 36, h: 36, vx: 0, vy: 0, isGrounded: false });
  const paramsRef = useRef({ accel: 0.9, friction: 0.86, gravity: 0.6, jumpPower: -12 });

  useEffect(() => {
    paramsRef.current = { accel, friction, gravity, jumpPower: -jumpPower };
  }, [accel, friction, gravity, jumpPower]);

  useEffect(() => {
    const saved = localStorage.getItem('game_lesson_03_checklist');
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

  const triggerJump = () => {
    const p = playerRef.current;
    if (p.isGrounded) {
      p.vy = paramsRef.current.jumpPower;
      p.isGrounded = false;
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
      if (e.code === 'Space' && (activeStage === 'stage2' || activeStage === 'all')) {
        e.preventDefault();
        triggerJump();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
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
          const floorY = canvas.height - 42;
          const p = playerRef.current;
          const prm = paramsRef.current;

          if (keysRef.current.left) p.vx -= prm.accel;
          if (keysRef.current.right) p.vx += prm.accel;
          p.vx *= prm.friction;
          if (Math.abs(p.vx) < 0.05) p.vx = 0;

          p.vy += prm.gravity;
          p.x += p.vx;
          p.y += p.vy;

          if (p.x < 0) {
            p.x = 0;
            p.vx = 0;
          } else if (p.x + p.w > canvas.width) {
            p.x = canvas.width - p.w;
            p.vx = 0;
          }

          if (p.y + p.h >= floorY) {
            p.y = floorY - p.h;
            p.vy = 0;
            p.isGrounded = true;
          } else {
            p.isGrounded = false;
          }

          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(0, floorY, canvas.width, canvas.height - floorY);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(0, floorY, canvas.width, 3);

          ctx.save();
          ctx.fillStyle = '#06b6d4';
          ctx.shadowColor = 'rgba(6, 182, 212, 0.75)';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.roundRect(p.x, p.y, p.w, p.h, 8);
          ctx.fill();
          ctx.restore();

          ctx.fillStyle = '#0f172a';
          const eyeOffset = p.vx >= 0 ? 18 : 8;
          ctx.fillRect(p.x + eyeOffset, p.y + 10, 5, 6);
          ctx.fillRect(p.x + eyeOffset + 8, p.y + 10, 5, 6);

          setHud({ vx: p.vx, vy: p.vy, grounded: p.isGrounded });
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
    localStorage.setItem('game_lesson_03_checklist', JSON.stringify(obj));
    if (next.every(Boolean)) {
      localStorage.setItem('game_lesson_03_completed', 'true');
    } else {
      localStorage.removeItem('game_lesson_03_completed');
    }
  };

  const applyPreset = (name: 'arcade' | 'moon' | 'ice') => {
    if (name === 'arcade') {
      setAccel(0.9);
      setFriction(0.86);
      setGravity(0.6);
      setJumpPower(12);
    } else if (name === 'moon') {
      setAccel(0.6);
      setFriction(0.92);
      setGravity(0.2);
      setJumpPower(10);
    } else {
      setAccel(0.4);
      setFriction(0.98);
      setGravity(0.6);
      setJumpPower(12);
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
      title: 'QUEST 01. 가속도 & 마찰력 좌우 이동 구현하기',
      sub: '@js/player.js 속도(vx)와 마찰력(friction)',
      text: `[Mode: Code]\n\n[Goal]:\n@js/player.js 와 @js/main.js 를 수정해서, 키보드 좌우 방향키(ArrowLeft, ArrowRight)로 부드럽게 미끄러지듯 이동하는 플레이어를 구현해 줘.\n\n[Condition]:\n1. Player 클래스에 x, y, vx, accel(0.9), friction(0.86) 속성을 추가해 줘.\n2. keydown/keyup 이벤트로 눌린 키를 기록하고, update()에서 가속도를 더한 뒤 friction을 곱해 자연스럽게 감속시켜 줘.\n3. .kilorules 규칙에 따라 각 계산 단계마다 한국어 주석을 달아줘.`
    },
    {
      id: 'q2',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 02. 중력과 스페이스바 점프 추가하기',
      sub: 'gravity, jumpPower & 바닥 착지(isGrounded)',
      text: `[Mode: Code]\n\n[Goal]:\n@js/player.js 에 중력과 스페이스바 점프 물리를 추가해 줘.\n\n[Condition]:\n1. vy(세로 속도), gravity(0.6), jumpPower(-12), isGrounded 불리언 변수를 추가해 줘.\n2. isGrounded가 true일 때만 스페이스바(Space)로 점프할 수 있게 막아 공중 무한 점프 버그를 방지해 줘.\n3. 캔버스 바닥(canvas.height - 40)에 닿으면 y 위치를 고정하고 vy = 0, isGrounded = true로 만들어 줘.`
    },
    {
      id: 'q3',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 03. 화면 밖 탈출 방지 경계 제한(Clamp) 걸기',
      sub: '벽 경계 체크 및 네온 캐릭터 연출',
      text: `[Mode: Code]\n\n[Goal]:\n@js/player.js 에서 플레이어가 캔버스 왼쪽/오른쪽 벽 밖으로 사라지지 않게 경계 제한을 걸고, 디자인을 멋지게 다듬어 줘.\n\n[Condition]:\n1. x 좌표가 0보다 작아지거나 canvas.width - width보다 커지지 않게 막고, 벽에 닿으면 vx = 0으로 멈추게 해줘.\n2. 플레이어를 네온 시안(#06b6d4) 색상의 둥근 사각형과 눈동자로 그려줘.`
    },
    {
      id: 'q4',
      badge: 'Ask 모드',
      badgeClass: 'bg-cyan-100 text-cyan-800',
      title: 'QUEST 04. 내 물리 수치 튜닝 리뷰받기',
      sub: 'Stage 2에서 찾은 수치로 밸런스 점검',
      text: `[Mode: Ask]\n\n[Goal]:\n@js/player.js 의 accel, friction, gravity, jumpPower 값을 내가 원하는 컨셉(예: 빠른 닌자 액션 / 우주 저중력)으로 바꾸고 싶어.\n지금 코드에서 이 4개 숫자를 어떻게 조절하면 좋을지 추천 조합 2가지를 알려줘!`
    },
    {
      id: 'q5',
      badge: '문서 동기화',
      badgeClass: 'bg-amber-100 text-amber-800',
      title: 'QUEST 05. @SPEC.md 에 3강 완료 기록하기',
      sub: '설계도 체크리스트 업데이트',
      text: `[Mode: Code]\n\n[Goal]:\n@SPEC.md 에서 3강(플레이어 가속도 이동 & 중력 점프) 항목을 [x] 완료로 바꾸고, 내가 최종 선택한 물리 수치(accel, friction, gravity, jumpPower)를 메모로 남겨줘.`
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
              <span className="text-sm font-bold text-slate-900 truncate">3강: 손끝에 감기는 조작감: 가속도·마찰력 &amp; 중력 점프</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200" role="tablist">
            {[
              { id: 'stage1' as const, num: 1, label: '미션 & 원리' },
              { id: 'stage2' as const, num: 2, label: '물리 엔진 실습' },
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
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-bold bg-violet-500/30 text-violet-200 border border-violet-400/30">
                    <Activity className="w-4 h-4 text-cyan-300" />
                    시즌 1 · 3강 · 플레이어 물리 엔진
                  </span>
                  <span className="text-sm font-semibold text-slate-300">@js/player.js + 가속도·마찰력 + 중력 점프</span>
                </div>
                <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight leading-snug">
                  손끝에 감기는 조작감! 가속도·마찰력 &amp; 중력 점프 구현하기 🚀
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                  오늘은 2강에서 분리한 <span className="font-mono text-cyan-300">@js/player.js</span> 파일만 콕 집어서, 얼음판을 미끄러지듯 부드러운 가속도 이동과 포물선 중력 점프 물리를 불어넣습니다!
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Wind className="w-5 h-5 text-violet-300" />
                  <h4 className="text-base font-bold text-white">가속도 &amp; 마찰력</h4>
                  <p className="text-sm text-slate-300">속도(vx)와 마찰력(friction)으로 부드럽게 출발하고 서서히 멈추기</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <ArrowUpCircle className="w-5 h-5 text-cyan-300" />
                  <h4 className="text-base font-bold text-white">중력 &amp; 점프 물리</h4>
                  <p className="text-sm text-slate-300">중력(gravity)과 바닥 착지(isGrounded) 판정으로 포물선 점프 만들기</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Crosshair className="w-5 h-5 text-emerald-300" />
                  <h4 className="text-base font-bold text-white">@player.js 핀포인트</h4>
                  <p className="text-sm text-slate-300">Kilo에게 필요한 파일만 지정해 안전하게 수정하고 수치 튜닝하기</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-6">
              <div className="flex items-center gap-2 text-indigo-600">
                <Layers className="w-5 h-5" />
                <h3 className="text-base sm:text-lg font-bold text-slate-900">⚡ 게임 조작감을 살리는 3가지 물리 비밀</h3>
              </div>
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex items-start gap-3 text-indigo-900">
                <Lightbulb className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-sm leading-relaxed">
                  <strong className="font-bold">주니어 개발자 제3원칙:</strong> "좋은 조작감은 코드 한 번 짜고 끝나는 게 아니라, 마찰력과 중력 숫자를 바꿔가며 직접 뛰어보는 튜닝 과정에서 탄생합니다!"
                </div>
              </div>
            </article>

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={() => switchStage('stage2')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <span>다음: 2단계 물리 엔진 실습 콘솔</span>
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
                    <Activity className="w-5 h-5 text-cyan-400" />
                    <h3 className="text-base sm:text-lg font-bold text-white">2D 물리 엔진 &amp; 조작감 튜닝 스튜디오</h3>
                  </div>
                  <p className="text-sm text-slate-400">키보드 ← / → / Space 또는 아래 버튼을 눌러 캐릭터를 움직여 보세요!</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playerRef.current = { x: 180, y: 80, w: 36, h: 36, vx: 0, vy: 0, isGrounded: false };
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold border border-slate-700 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>위치 초기화</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">가로 속도 (vx)</span>
                  <span className="font-mono font-extrabold text-cyan-400">{hud.vx.toFixed(1)}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">세로 속도 (vy)</span>
                  <span className="font-mono font-extrabold text-amber-400">{hud.vy.toFixed(1)}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">바닥 착지 상태</span>
                  <span className="font-mono font-extrabold text-emerald-400">{hud.grounded ? 'ON GROUND' : 'IN AIR'}</span>
                </div>
              </div>

              <div className="relative w-full aspect-[16/9] bg-slate-950 rounded-2xl border-2 border-slate-700 overflow-hidden shadow-2xl">
                <canvas ref={canvasRef} width={760} height={428} className="w-full h-full block" />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onMouseDown={() => { keysRef.current.left = true; }}
                  onMouseUp={() => { keysRef.current.left = false; }}
                  onMouseLeave={() => { keysRef.current.left = false; }}
                  className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>왼쪽 (←)</span>
                </button>
                <button
                  type="button"
                  onClick={triggerJump}
                  className="px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer shadow-lg"
                >
                  <ArrowUp className="w-4 h-4" />
                  <span>점프! (Space)</span>
                </button>
                <button
                  type="button"
                  onMouseDown={() => { keysRef.current.right = true; }}
                  onMouseUp={() => { keysRef.current.right = false; }}
                  onMouseLeave={() => { keysRef.current.right = false; }}
                  className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 flex items-center gap-2 cursor-pointer"
                >
                  <span>오른쪽 (→)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 rounded-2xl bg-slate-800/60 border border-slate-700/80 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">🎛️ 물리 환경 프리셋 체험:</span>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => applyPreset('arcade')} className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold cursor-pointer">기본 아케이드</button>
                    <button type="button" onClick={() => applyPreset('moon')} className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-sm font-bold cursor-pointer">🌙 달나라 저중력</button>
                    <button type="button" onClick={() => applyPreset('ice')} className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-sm font-bold cursor-pointer">🧊 얼음판 미끄럼</button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="text-slate-300">가속도 (accel)</span>
                      <span className="font-mono text-cyan-400">{accel.toFixed(1)}</span>
                    </div>
                    <input type="range" min="0.3" max="2.0" step="0.1" value={accel} onChange={(e) => setAccel(parseFloat(e.target.value))} className="w-full accent-cyan-400 cursor-pointer" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="text-slate-300">마찰력 (friction)</span>
                      <span className="font-mono text-cyan-400">{friction.toFixed(2)}</span>
                    </div>
                    <input type="range" min="0.70" max="0.98" step="0.02" value={friction} onChange={(e) => setFriction(parseFloat(e.target.value))} className="w-full accent-cyan-400 cursor-pointer" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="text-slate-300">중력 (gravity)</span>
                      <span className="font-mono text-amber-400">{gravity.toFixed(2)}</span>
                    </div>
                    <input type="range" min="0.15" max="1.20" step="0.05" value={gravity} onChange={(e) => setGravity(parseFloat(e.target.value))} className="w-full accent-amber-400 cursor-pointer" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="text-slate-300">점프력 (jumpPower)</span>
                      <span className="font-mono text-amber-400">-{jumpPower}</span>
                    </div>
                    <input type="range" min="6" max="18" step="1" value={jumpPower} onChange={(e) => setJumpPower(parseInt(e.target.value, 10))} className="w-full accent-amber-400 cursor-pointer" />
                  </div>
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
                VS Code에서 @js/player.js를 콕 집어 물리 엔진을 완성해 보세요!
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
                <span>이전: 2단계 물리 엔진 실습</span>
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
                  <h4 className="text-base font-bold text-white">💨 속도 벡터</h4>
                  <span className="text-sm font-mono text-slate-400 block">Velocity (vx, vy)</span>
                  <p className="text-sm text-slate-300">물체의 속력과 방향을 함께 표현하는 물리량으로, 매 프레임 위치 좌표에 더해집니다.</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-800/90 border border-slate-700/80 space-y-2">
                  <h4 className="text-base font-bold text-white">🧊 마찰력 계수</h4>
                  <span className="text-sm font-mono text-slate-400 block">Friction Coefficient</span>
                  <p className="text-sm text-slate-300">매 프레임 현재 속도에 1보다 작은 소수를 곱해 관성 이동을 감속시키는 수치.</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <CheckSquare className="w-5 h-5 text-emerald-600" />
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">자가 점검 체크리스트</h3>
                    <p className="text-sm text-slate-500">오늘 배운 6가지 물리 엔진 실습을 모두 완료했는지 점검해 보세요.</p>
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
                  '1. Stage 2 시뮬레이터에서 기본 아케이드 · 달나라 저중력 · 얼음판 프리셋을 모두 조종해 보았나요?',
                  '2. Kilo 채팅창에서 @js/player.js를 지정해 가속도·마찰력 이동을 구현했나요?',
                  '3. 스페이스바 점프 시 isGrounded 조건으로 공중 무한 점프가 막히는지 확인했나요?',
                  '4. 캐릭터가 캔버스 좌우 벽 밖으로 나가지 않도록 경계 제한(Clamp)을 적용했나요?',
                  '5. 내가 직접 accel, friction, gravity, jumpPower 수치를 조절해 원하는 조작감을 튜닝했나요?',
                  '6. @SPEC.md에 3강 완료 체크와 내 물리 수치를 기록했나요?'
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
                    <h4 className="text-base font-bold text-emerald-300">3강 완주! 살아 움직이는 2D 물리 캐릭터 완성 🎉</h4>
                    <p className="text-sm text-slate-300">이제 4강에서 공중에 떠 있는 발판을 밟고 코인을 먹는 AABB 충돌 판정을 추가할 준비가 되었습니다!</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-sm text-emerald-300 font-semibold block">다음 학습 코스 잠금 해제</span>
                    <p className="text-sm text-white font-bold">4강: 벽 뚫기 금지 &amp; 타격감: AABB 충돌과 파티클</p>
                  </div>
                  <a href="/materials/game-ai/lessons/04-aabb-particles/index.html" className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer">
                    <span>4강 시작하기</span>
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
          <span>3강 · 가속도·마찰력 &amp; 중력 점프</span>
        </div>
      </footer>
    </div>
  );
};

export default GameLesson03;
