import React, { useState, useEffect, useRef } from 'react';
import {
  Gamepad2,
  Skull,
  Zap,
  Crosshair,
  ShieldCheck,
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

export const GameLesson09: React.FC = () => {
  const [activeStage, setActiveStage] = useState<StageId>('stage1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useGameToolMode();
  const [checklist, setChecklist] = useState<boolean[]>([false, false, false, false, false, false]);

  const [bossHud, setBossHud] = useState({ phase: 1, hp: 300, bullets: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef({ left: false, right: false });
  const playerRef = useRef({ x: 360, y: 360, w: 32, h: 24, speed: 5 });
  const bossRef = useRef({ x: 340, y: 46, w: 72, h: 48, vx: 2.2, hp: 300, maxHp: 300, phase: 1, timer: 0 });
  const bossBulletsRef = useRef<{ x: number; y: number; vx: number; vy: number; r: number }[]>([]);
  const playerBulletsRef = useRef<{ x: number; y: number; w: number; h: number; vy: number }[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem('game_lesson_09_checklist');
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

  const firePlayerBullet = () => {
    if (bossRef.current.hp <= 0) return;
    const p = playerRef.current;
    playerBulletsRef.current.push({ x: p.x + p.w / 2 - 3, y: p.y - 10, w: 6, h: 12, vy: -8 });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeStage !== 'stage2' && activeStage !== 'all') return;
      if (e.key === 'ArrowLeft') keysRef.current.left = true;
      if (e.key === 'ArrowRight') keysRef.current.right = true;
      if (e.code === 'Space') {
        e.preventDefault();
        firePlayerBullet();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') keysRef.current.left = false;
      if (e.key === 'ArrowRight') keysRef.current.right = false;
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
          const b = bossRef.current;
          p.y = h - 42;

          if (keysRef.current.left) p.x -= p.speed;
          if (keysRef.current.right) p.x += p.speed;
          p.x = Math.max(10, Math.min(w - p.w - 10, p.x));

          const ratio = b.hp / b.maxHp;
          b.phase = ratio <= 0.3 ? 3 : ratio <= 0.6 ? 2 : 1;

          if (b.hp > 0) {
            const speedMult = b.phase === 3 ? 1.8 : b.phase === 2 ? 1.35 : 1.0;
            b.x += b.vx * speedMult;
            if (b.x < 20 || b.x + b.w > w - 20) b.vx *= -1;
            b.timer++;
            const interval = b.phase === 3 ? 38 : b.phase === 2 ? 48 : 60;
            if (b.timer >= interval) {
              b.timer = 0;
              const bx = b.x + b.w / 2;
              const by = b.y + b.h;
              if (b.phase === 1) bossBulletsRef.current.push({ x: bx, y: by, vx: 0, vy: 3.6, r: 6 });
              else if (b.phase === 2) [-1.5, 0, 1.5].forEach((vx) => bossBulletsRef.current.push({ x: bx, y: by, vx, vy: 3.8, r: 6 }));
              else [-2.8, -1.4, 0, 1.4, 2.8].forEach((vx) => bossBulletsRef.current.push({ x: bx, y: by, vx, vy: 4.2, r: 6 }));
            }
          }

          playerBulletsRef.current.forEach((pb) => { pb.y += pb.vy; });
          playerBulletsRef.current = playerBulletsRef.current.filter((pb) => {
            if (b.hp > 0 && pb.x < b.x + b.w && pb.x + pb.w > b.x && pb.y < b.y + b.h && pb.y + pb.h > b.y) {
              b.hp = Math.max(0, b.hp - 15);
              return false;
            }
            return pb.y + pb.h > 0;
          });

          bossBulletsRef.current.forEach((bb) => { bb.x += bb.vx; bb.y += bb.vy; });
          bossBulletsRef.current = bossBulletsRef.current.filter((bb) => bb.y - bb.r < h && bb.x > -20 && bb.x < w + 20);

          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(40, 14, w - 80, 10);
          const barColor = b.phase === 3 ? '#f43f5e' : b.phase === 2 ? '#f59e0b' : '#a855f7';
          ctx.fillStyle = barColor;
          ctx.fillRect(40, 14, (w - 80) * (b.hp / b.maxHp), 10);

          if (b.hp > 0) {
            ctx.fillStyle = barColor;
            ctx.beginPath();
            ctx.roundRect(b.x, b.y, b.w, b.h, 10);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 13px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`👾 PHASE ${b.phase}`, b.x + b.w / 2, b.y + 28);
          } else {
            ctx.fillStyle = '#10b981';
            ctx.font = 'bold 22px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('🎉 BOSS DEFEATED!', w / 2, h / 2);
          }

          ctx.fillStyle = '#06b6d4';
          ctx.beginPath();
          ctx.roundRect(p.x, p.y, p.w, p.h, 6);
          ctx.fill();

          ctx.fillStyle = '#fb7185';
          bossBulletsRef.current.forEach((bb) => {
            ctx.beginPath();
            ctx.arc(bb.x, bb.y, bb.r, 0, Math.PI * 2);
            ctx.fill();
          });

          ctx.fillStyle = '#22d3ee';
          playerBulletsRef.current.forEach((pb) => ctx.fillRect(pb.x, pb.y, pb.w, pb.h));

          setBossHud({ phase: b.phase, hp: b.hp, bullets: bossBulletsRef.current.length });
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
    localStorage.setItem('game_lesson_09_checklist', JSON.stringify(obj));
    if (next.every(Boolean)) {
      localStorage.setItem('game_lesson_09_completed', 'true');
    } else {
      localStorage.removeItem('game_lesson_09_completed');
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
      title: 'QUEST 01. js/boss.js 3단계 페이즈 보스 모듈 만들기',
      sub: 'HP 비율별 Phase 1/2/3 탄막 패턴',
      text: `[Mode: Code]\n\n[Goal]:\njs/boss.js 파일을 새로 만들어서 3단계 패턴으로 공격하는 Boss 클래스를 export 해줘.\n\n[Condition]:\n1. hp(300), maxHp(300), phase(1~3), bullets 배열을 포함해 줘.\n2. HP 60% 이하일 때 Phase 2(부채꼴 3발), HP 30% 이하일 때 Phase 3(5발 광폭화 탄막 + 빠른 이동)으로 전환해 줘.\n3. 화면 밖으로 나간 탄막은 filter로 제거해 메모리를 청소하고, .kilorules 에 따라 한국어 주석을 달아줘.`
    },
    {
      id: 'q2',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 02. 플레이어 미사일 발사 & 보스 HP 바 연결하기',
      sub: '@js/main.js 보스 레이드 전투',
      text: `[Mode: Code]\n\n[Goal]:\n@js/main.js 에서 @js/boss.js 를 import 해서 점수가 50점 이상일 때 보스가 등장하도록 연결해 줘.\n\n[Condition]:\n1. 플레이어가 Z키(또는 공격 키)를 누르면 위쪽으로 날아가는 미사일을 발사해 줘.\n2. @js/collision.js 의 checkAABB로 미사일이 보스에 맞으면 보스 HP가 깎이고 상단 보스 HP 게이지가 줄어들게 해줘.\n3. 기존 점프(Space)와 코인 기능은 절대 깨지면 안 돼!`
    },
    {
      id: 'q3',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 03. 보스 격파 팬파레 & 대형 파티클 연출',
      sub: '@js/sound.js 승리 사운드 연동',
      text: `[Mode: Code]\n\n[Goal]:\n@js/main.js 와 @js/sound.js 를 수정해서, 보스 HP가 0이 되면 보스 격파 연출(큰 파티클 폭발 + 승리 효과음 + 보너스 100점)이 나오게 해줘.`
    },
    {
      id: 'q4',
      badge: '회귀 테스트',
      badgeClass: 'bg-rose-100 text-rose-700',
      title: 'QUEST 04. Ask 모드로 도미노 방지 회귀 테스트 점검받기',
      sub: '기존 기능 손상 여부 확인',
      text: `[Mode: Ask]\n\n[Goal]:\n@js/main.js 와 @js/boss.js 를 읽고, 보스전을 추가하면서 기존 기능(점프, 코인, 사운드, 일반 몬스터) 중 충돌하거나 누락된 부분이 없는지 회귀 테스트 관점에서 점검해 줘!`
    },
    {
      id: 'q5',
      badge: '문서 동기화',
      badgeClass: 'bg-violet-100 text-violet-700',
      title: 'QUEST 05. @SPEC.md 에 9강 완료 및 boss.js 기록하기',
      sub: '설계도 업데이트',
      text: `[Mode: Code]\n\n[Goal]:\n@SPEC.md 에 9강(3단계 보스 레이드 & 회귀 테스트 완료)과 @js/boss.js 모듈을 기록해 줘.`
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
              <span className="text-sm font-bold text-slate-900 truncate">9강: 거대 보스 레이드: 3단계 패턴 &amp; 회귀 테스트</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200" role="tablist">
            {[
              { id: 'stage1' as const, num: 1, label: '미션 & 원리' },
              { id: 'stage2' as const, num: 2, label: '보스 레이드 실습' },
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
            <article className="bg-gradient-to-br from-rose-950 via-slate-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl space-y-6 border border-rose-500/20">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-bold bg-rose-500/30 text-rose-200 border border-rose-400/30">
                    <Skull className="w-4 h-4 text-rose-300" />
                    시즌 2 · 9강 · 보스전과 회귀 테스트
                  </span>
                  <span className="text-sm font-semibold text-slate-300">Boss Phase Engine + Projectiles + Regression Test</span>
                </div>
                <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight leading-snug">
                  거대 보스 레이드! 3단계 패턴 진화 &amp; 도미노 방지 테스트 👾
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                  체력이 깎일수록 패턴이 거세지는 3단계 거대 보스(<span className="font-mono text-cyan-300">js/boss.js</span>)를 소환하고, 기존 기능이 망가지지 않았는지 검증하는 회귀 테스트를 훈련합니다!
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Zap className="w-5 h-5 text-amber-300" />
                  <h4 className="text-base font-bold text-white">3단계 보스 페이즈</h4>
                  <p className="text-sm text-slate-300">HP 100% 단발 → HP 60% 3연발 확산탄 → HP 30% 광폭화 5발 탄막</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Crosshair className="w-5 h-5 text-cyan-300" />
                  <h4 className="text-base font-bold text-white">투사체 메모리 청소</h4>
                  <p className="text-sm text-slate-300">화면 밖으로 나간 탄막을 배열에서 제거해 60FPS 쾌적하게 유지하기</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <ShieldCheck className="w-5 h-5 text-emerald-300" />
                  <h4 className="text-base font-bold text-white">도미노 방지 테스트</h4>
                  <p className="text-sm text-slate-300">보스 추가 후에도 1~8강 핵심 기능이 모두 살아있는지 검증하기</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-6">
              <div className="flex items-center gap-2 text-indigo-600">
                <Layers className="w-5 h-5" />
                <h3 className="text-base sm:text-lg font-bold text-slate-900">🔥 보스전과 안전 업데이트의 3가지 핵심 원리</h3>
              </div>
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex items-start gap-3 text-indigo-900">
                <Lightbulb className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-sm leading-relaxed">
                  <strong className="font-bold">주니어 개발자 제9원칙:</strong> "보스전처럼 복잡한 기능을 추가할 때는 반드시 <strong>js/boss.js</strong>로 모듈을 분리하고, 기존 점프·코인·사운드가 살아있는지 바로 테스트하세요!"
                </div>
              </div>
            </article>

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={() => switchStage('stage2')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <span>다음: 2단계 보스 레이드 실습</span>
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
                    <Skull className="w-5 h-5 text-rose-400" />
                    <h3 className="text-base sm:text-lg font-bold text-white">3단계 광폭화 보스 레이드 시뮬레이터</h3>
                  </div>
                  <p className="text-sm text-slate-400">좌우 방향키로 탄막을 피하고 미사일을 쏘아 보스를 공략해 보세요!</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    bossRef.current.hp = 300;
                    bossRef.current.phase = 1;
                    bossBulletsRef.current = [];
                    playerBulletsRef.current = [];
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>보스 부활</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">현재 보스 페이즈</span>
                  <span className="font-mono font-extrabold text-amber-400">
                    {bossHud.hp <= 0 ? '처치 완료! 🎉' : `PHASE ${bossHud.phase}`}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">보스 체력 (HP)</span>
                  <span className="font-mono font-extrabold text-rose-400">{bossHud.hp} / 300</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">활성 탄막 개수</span>
                  <span className="font-mono font-extrabold text-cyan-400">{bossHud.bullets}개</span>
                </div>
              </div>

              <div className="relative w-full aspect-[16/9] bg-slate-950 rounded-2xl border-2 border-slate-700 overflow-hidden shadow-2xl">
                <canvas ref={canvasRef} width={760} height={428} className="w-full h-full block" />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onMouseDown={() => { keysRef.current.left = true; }} onMouseUp={() => { keysRef.current.left = false; }} onMouseLeave={() => { keysRef.current.left = false; }} className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 cursor-pointer">← 왼쪽</button>
                  <button type="button" onClick={firePlayerBullet} className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-sm cursor-pointer">🚀 미사일 (Space)</button>
                  <button type="button" onMouseDown={() => { keysRef.current.right = true; }} onMouseUp={() => { keysRef.current.right = false; }} onMouseLeave={() => { keysRef.current.right = false; }} className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 cursor-pointer">오른쪽 →</button>
                </div>

                <button
                  type="button"
                  onClick={() => { bossRef.current.hp = Math.max(0, bossRef.current.hp - 110); }}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>⚡ 보스 HP 110 깎기</span>
                </button>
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
                js/boss.js를 추가하고, 회귀 테스트로 기존 게임을 지켜내세요!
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
                <span>이전: 2단계 보스 레이드 실습</span>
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
                  <h4 className="text-base font-bold text-white">👾 멀티 페이즈 AI</h4>
                  <span className="text-sm font-mono text-slate-400 block">Multi-Phase Boss AI</span>
                  <p className="text-sm text-slate-300">보스의 HP 비율에 따라 행동 패턴과 난이도를 단계별로 전환하는 설계 방식.</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-800/90 border border-slate-700/80 space-y-2">
                  <h4 className="text-base font-bold text-white">🛡️ 회귀 테스트</h4>
                  <span className="text-sm font-mono text-slate-400 block">Regression Test</span>
                  <p className="text-sm text-slate-300">신규 기능 추가 후 기존 기능의 정상 작동 여부를 재검증하는 품질 보증 절차.</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <CheckSquare className="w-5 h-5 text-emerald-600" />
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">자가 점검 체크리스트</h3>
                    <p className="text-sm text-slate-500">오늘 배운 6가지 보스 레이드·회귀 테스트 실습을 모두 완료했는지 점검해 보세요.</p>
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
                  '1. Stage 2 시뮬레이터에서 보스 HP를 깎으며 Phase 1 → Phase 2 → Phase 3 탄막 변화를 모두 체험했나요?',
                  '2. js/boss.js 모듈을 만들어 3단계 보스 패턴을 구현했나요?',
                  '3. 화면 밖으로 나간 탄막과 미사일이 배열에서 깔끔하게 제거되는지 확인했나요?',
                  '4. 보스 격파 시 파티클 폭발과 승리 사운드가 정상 재생되는지 확인했나요?',
                  '5. 보스전 추가 후에도 기존 점프·코인·사운드·몬스터가 깨지지 않았는지 회귀 테스트를 마쳤나요?',
                  '6. @SPEC.md에 9강 완료 및 js/boss.js를 기록했나요?'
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
                    <h4 className="text-base font-bold text-emerald-300">9강 완주! 거대 보스 레이드 &amp; 회귀 테스트 통과 🎉</h4>
                    <p className="text-sm text-slate-300">이제 10강에서 타이틀 화면, 콤보 시스템, LocalStorage 최고 점수 랭킹 보드를 붙여 오락실 완성도를 200%로 끌어올려 봅시다!</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-sm text-emerald-300 font-semibold block">다음 학습 코스 잠금 해제</span>
                    <p className="text-sm text-white font-bold">10강: 오락실 완성도 200%: UI/UX, 콤보 &amp; 최고 점수 랭킹</p>
                  </div>
                  <a href="/materials/game-ai/lessons/10-arcade-ranking/index.html" className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer">
                    <span>10강 시작하기</span>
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
          <span>9강 · 거대 보스 레이드 &amp; 회귀 테스트</span>
        </div>
      </footer>
    </div>
  );
};

export default GameLesson09;
