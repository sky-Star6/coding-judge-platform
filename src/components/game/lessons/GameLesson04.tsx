import React, { useState, useEffect, useRef } from 'react';
import {
  Gamepad2,
  Box,
  Sparkles,
  GitCompare,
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

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const checkAABB = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export const GameLesson04: React.FC = () => {
  const [activeStage, setActiveStage] = useState<StageId>('stage1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useGameToolMode();
  const [checklist, setChecklist] = useState<boolean[]>([false, false, false, false, false, false]);

  const [score, setScore] = useState(0);
  const [particleCount, setParticleCount] = useState(0);
  const [eventLabel, setEventLabel] = useState('대기 중');
  const [showHitbox, setShowHitbox] = useState(false);
  const [enableJuice, setEnableJuice] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef({ left: false, right: false });
  const playerRef = useRef({ x: 60, y: 120, w: 34, h: 34, vx: 0, vy: 0, isGrounded: false });
  const particlesRef = useRef<{ x: number; y: number; vx: number; vy: number; size: number; color: string; life: number }[]>([]);
  const coinsRef = useRef<{ x: number; y: number; w: number; h: number; collected: boolean }[]>([]);
  const showHitboxRef = useRef(false);
  const enableJuiceRef = useRef(true);
  const shakeRef = useRef(0);
  const spikeCdRef = useRef(0);

  useEffect(() => {
    showHitboxRef.current = showHitbox;
  }, [showHitbox]);

  useEffect(() => {
    enableJuiceRef.current = enableJuice;
  }, [enableJuice]);

  useEffect(() => {
    const saved = localStorage.getItem('game_lesson_04_checklist');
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

  const getPlatforms = (w: number, h: number): Rect[] => {
    const floorY = h - 36;
    return [
      { x: Math.round(w * 0.18), y: floorY - 85, w: 130, h: 16 },
      { x: Math.round(w * 0.44), y: floorY - 155, w: 140, h: 16 },
      { x: Math.round(w * 0.70), y: floorY - 105, w: 130, h: 16 }
    ];
  };

  const spawnCoins = (w = 760, h = 428) => {
    coinsRef.current = getPlatforms(w, h).map((p) => ({
      x: p.x + p.w / 2 - 11,
      y: p.y - 34,
      w: 22,
      h: 22,
      collected: false
    }));
  };

  const triggerJump = () => {
    const p = playerRef.current;
    if (p.isGrounded) {
      p.vy = -13;
      p.isGrounded = false;
    }
  };

  useEffect(() => {
    spawnCoins();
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
          const w = canvas.width;
          const h = canvas.height;
          const floorY = h - 36;
          const p = playerRef.current;
          const plats = getPlatforms(w, h);
          const spike: Rect = { x: Math.round(w * 0.52), y: floorY - 22, w: 32, h: 22 };

          if (keysRef.current.left) p.vx -= 0.9;
          if (keysRef.current.right) p.vx += 0.9;
          p.vx *= 0.85;
          if (Math.abs(p.vx) < 0.05) p.vx = 0;

          const prevBottom = p.y + p.h;
          p.vy += 0.6;
          p.x += p.vx;
          p.y += p.vy;

          if (p.x < 0) { p.x = 0; p.vx = 0; }
          if (p.x + p.w > w) { p.x = w - p.w; p.vx = 0; }

          p.isGrounded = false;
          if (p.y + p.h >= floorY) {
            p.y = floorY - p.h;
            p.vy = 0;
            p.isGrounded = true;
          }

          plats.forEach((plat) => {
            if (p.vy >= 0 && prevBottom <= plat.y + 8 && checkAABB(p, plat)) {
              p.y = plat.y - p.h;
              p.vy = 0;
              p.isGrounded = true;
            }
          });

          coinsRef.current.forEach((c) => {
            if (!c.collected && checkAABB(p, c)) {
              c.collected = true;
              setScore((prev) => prev + 10);
              setEventLabel('코인 획득! (+10)');
              if (enableJuiceRef.current) {
                for (let i = 0; i < 14; i++) {
                  particlesRef.current.push({
                    x: c.x + c.w / 2,
                    y: c.y + c.h / 2,
                    vx: (Math.random() - 0.5) * 8,
                    vy: (Math.random() - 0.7) * 8,
                    size: 4 + Math.random() * 4,
                    color: '#fbbf24',
                    life: 30
                  });
                }
              }
            }
          });
          if (coinsRef.current.length > 0 && coinsRef.current.every((c) => c.collected)) {
            spawnCoins(w, h);
          }

          if (spikeCdRef.current > 0) spikeCdRef.current--;
          if (spikeCdRef.current === 0 && checkAABB(p, spike)) {
            spikeCdRef.current = 40;
            p.vy = -10;
            if (enableJuiceRef.current) shakeRef.current = 14;
            setEventLabel('스파이크 피격! (Shake)');
          }

          particlesRef.current = particlesRef.current.filter((pt) => pt.life > 0);
          particlesRef.current.forEach((pt) => {
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.vy += 0.2;
            pt.life--;
          });
          setParticleCount(particlesRef.current.length);

          ctx.save();
          if (shakeRef.current > 0) {
            shakeRef.current--;
            ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
          }
          ctx.clearRect(-20, -20, w + 40, h + 40);

          ctx.fillStyle = '#1e293b';
          ctx.fillRect(0, floorY, w, h - floorY);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(0, floorY, w, 3);

          plats.forEach((pl) => {
            ctx.fillStyle = '#8b5cf6';
            ctx.beginPath();
            ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 6);
            ctx.fill();
            if (showHitboxRef.current) {
              ctx.strokeStyle = '#22d3ee';
              ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);
            }
          });

          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.moveTo(spike.x, spike.y + spike.h);
          ctx.lineTo(spike.x + spike.w / 2, spike.y);
          ctx.lineTo(spike.x + spike.w, spike.y + spike.h);
          ctx.closePath();
          ctx.fill();

          coinsRef.current.forEach((c) => {
            if (c.collected) return;
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(c.x + c.w / 2, c.y + c.h / 2, c.w / 2, 0, Math.PI * 2);
            ctx.fill();
          });

          ctx.fillStyle = '#06b6d4';
          ctx.beginPath();
          ctx.roundRect(p.x, p.y, p.w, p.h, 8);
          ctx.fill();
          if (showHitboxRef.current) {
            ctx.strokeStyle = '#34d399';
            ctx.strokeRect(p.x, p.y, p.w, p.h);
          }

          particlesRef.current.forEach((pt) => {
            ctx.fillStyle = pt.color;
            ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
          });

          ctx.restore();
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
    localStorage.setItem('game_lesson_04_checklist', JSON.stringify(obj));
    if (next.every(Boolean)) {
      localStorage.setItem('game_lesson_04_completed', 'true');
    } else {
      localStorage.removeItem('game_lesson_04_completed');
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
      title: 'QUEST 01. js/collision.js AABB 충돌 모듈 생성하기',
      sub: '사각형 4면 겹침 판정 함수 분리',
      text: `[Mode: Code]\n\n[Goal]:\njs/collision.js 파일을 새로 만들어서, 두 사각형(a, b)이 겹쳤는지 true/false로 반환하는 checkAABB(a, b) 함수를 export 해줘.\n\n[Condition]:\n1. a와 b는 각각 x, y, w, h 속성을 가진 객체라고 가정해 줘.\n2. 4면 겹침 조건(a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y)을 사용해 줘.\n3. .kilorules 규칙에 따라 중학생도 이해할 수 있는 한국어 주석을 달아줘.`
    },
    {
      id: 'q2',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 02. 공중 발판(Platforms) 밟고 서기 구현하기',
      sub: '@js/main.js · @js/player.js 발판 착지',
      text: `[Mode: Code]\n\n[Goal]:\n@js/main.js 와 @js/player.js 에서 @js/collision.js 의 checkAABB를 import 해서 공중 발판 3개를 밟고 올라갈 수 있게 만들어 줘.\n\n[Condition]:\n1. 플레이어가 아래로 떨어지는 중(vy >= 0)이고 발판 위쪽 면과 닿았을 때만 발판 위에 착지(vy = 0, isGrounded = true)하게 해줘.\n2. 발판 색상은 네온 보라(#8b5cf6)로 그려줘.\n3. 기존 3강의 좌우 이동과 바닥 착지 기능은 그대로 유지해야 해.`
    },
    {
      id: 'q3',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 03. 황금 코인 수집 + 파티클 폭발 & 화면 흔들림',
      sub: '타격감(Juice) 연출 추가하기',
      text: `[Mode: Code]\n\n[Goal]:\n@js/main.js 에 발판 위의 황금 코인 3개와 점수판(score), 그리고 코인을 먹을 때 터지는 파티클 효과를 추가해 줘.\n\n[Condition]:\n1. checkAABB로 플레이어와 코인이 닿으면 score를 +10 올리고, 코인 위치에서 작은 노란색 사각형 파티클 12개가 사방으로 튀며 서서히 사라지게 해줘.\n2. 모든 코인을 다 먹으면 2초 뒤에 코인이 다시 생성되게 해줘.`
    },
    {
      id: 'q4',
      badge: 'Ask 모드',
      badgeClass: 'bg-cyan-100 text-cyan-800',
      title: 'QUEST 04. AABB 충돌 조건 부등호 원리 점검하기',
      sub: 'Diff 검토력 기르기',
      text: `[Mode: Ask]\n\n[Goal]:\n@js/collision.js 의 checkAABB 함수에서 4가지 부등호 중 하나라도 반대로 쓰면 어떤 버그가 발생하는지,\n그리고 왜 발판 착지 시 vy >= 0 조건을 함께 체크해야 발판 아래에서 위로 점프해 올라갈 수 있는지 설명해 줘!`
    },
    {
      id: 'q5',
      badge: '문서 동기화',
      badgeClass: 'bg-amber-100 text-amber-800',
      title: 'QUEST 05. @SPEC.md 에 4강 완료 및 collision.js 기록하기',
      sub: '설계도 동기화',
      text: `[Mode: Code]\n\n[Goal]:\n@SPEC.md 에서 4강(AABB 충돌 판정 & 파티클 이펙트) 항목을 [x] 완료로 바꾸고, 새로 추가된 @js/collision.js 모듈의 역할을 폴더 구조에 추가해 줘.`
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
              <span className="text-sm font-bold text-slate-900 truncate">4강: 벽 뚫기 금지 &amp; 타격감: AABB 충돌과 파티클</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200" role="tablist">
            {[
              { id: 'stage1' as const, num: 1, label: '미션 & 원리' },
              { id: 'stage2' as const, num: 2, label: '충돌 & 파티클 실습' },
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
                    <Box className="w-4 h-4 text-cyan-300" />
                    시즌 1 · 4강 · 충돌 판정과 타격감
                  </span>
                  <span className="text-sm font-semibold text-slate-300">AABB Bounding Box + Particle + Diff Review</span>
                </div>
                <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight leading-snug">
                  발판을 밟고 코인을 터뜨려라! AABB 충돌과 파티클 이펙트 💥
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                  공중에 떠 있는 발판을 딛고 올라가 코인을 먹고 함정을 피하는 진짜 게임 규칙을 만듭니다. Kilo가 고친 코드의 Diff를 직접 읽고 승인하는 훈련도 함께 진행합니다!
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Box className="w-5 h-5 text-violet-300" />
                  <h4 className="text-base font-bold text-white">AABB 충돌 판정</h4>
                  <p className="text-sm text-slate-300">사각형 4면이 겹쳤는지 계산해 발판 착지와 코인 수집 구현하기</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Sparkles className="w-5 h-5 text-cyan-300" />
                  <h4 className="text-base font-bold text-white">파티클 &amp; 타격감</h4>
                  <p className="text-sm text-slate-300">코인 획득 시 불꽃 파티클 폭발과 피격 시 화면 흔들림 연출하기</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <GitCompare className="w-5 h-5 text-emerald-300" />
                  <h4 className="text-base font-bold text-white">Kilo Diff 검토</h4>
                  <p className="text-sm text-slate-300">AI가 수정한 초록/빨강 줄을 확인하고 부등호 실수 직접 잡아내기</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-6">
              <div className="flex items-center gap-2 text-indigo-600">
                <Layers className="w-5 h-5" />
                <h3 className="text-base sm:text-lg font-bold text-slate-900">💥 충돌과 타격감을 만드는 3가지 핵심 원리</h3>
              </div>
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex items-start gap-3 text-indigo-900">
                <Lightbulb className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-sm leading-relaxed">
                  <strong className="font-bold">주니어 개발자 제4원칙:</strong> "시각적 피드백(파티클·흔들림)이 들어가면 똑같은 충돌 코드도 플레이어가 느끼는 재미가 3배 이상 커집니다!"
                </div>
              </div>
            </article>

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={() => switchStage('stage2')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <span>다음: 2단계 충돌 &amp; 파티클 실습</span>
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
                    <Box className="w-5 h-5 text-cyan-400" />
                    <h3 className="text-base sm:text-lg font-bold text-white">AABB 발판 착지 &amp; 파티클 타격감 시뮬레이터</h3>
                  </div>
                  <p className="text-sm text-slate-400">점프해서 공중 발판을 밟고 올라가 황금 코인을 모아보세요!</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playerRef.current = { x: 60, y: 120, w: 34, h: 34, vx: 0, vy: 0, isGrounded: false };
                    particlesRef.current = [];
                    setScore(0);
                    setEventLabel('리셋 완료');
                    spawnCoins();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>스테이지 리셋</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">수집한 코인 점수</span>
                  <span className="font-mono font-extrabold text-amber-400">{score} 점</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">활성 파티클 조각</span>
                  <span className="font-mono font-extrabold text-cyan-400">{particleCount}개</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">충돌 이벤트</span>
                  <span className="font-mono font-extrabold text-emerald-400">{eventLabel}</span>
                </div>
              </div>

              <div className="relative w-full aspect-[16/9] bg-slate-950 rounded-2xl border-2 border-slate-700 overflow-hidden shadow-2xl">
                <canvas ref={canvasRef} width={760} height={428} className="w-full h-full block" />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onMouseDown={() => { keysRef.current.left = true; }}
                    onMouseUp={() => { keysRef.current.left = false; }}
                    onMouseLeave={() => { keysRef.current.left = false; }}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>왼쪽</span>
                  </button>
                  <button
                    type="button"
                    onClick={triggerJump}
                    className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                    <span>점프 (Space)</span>
                  </button>
                  <button
                    type="button"
                    onMouseDown={() => { keysRef.current.right = true; }}
                    onMouseUp={() => { keysRef.current.right = false; }}
                    onMouseLeave={() => { keysRef.current.right = false; }}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>오른쪽</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowHitbox((h) => !h)}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold border border-slate-700 cursor-pointer"
                  >
                    {showHitbox ? 'AABB 히트박스: ON' : 'AABB 히트박스: OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEnableJuice((j) => !j)}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold cursor-pointer"
                  >
                    {enableJuice ? '파티클 & 흔들림: ON' : '파티클 & 흔들림: OFF'}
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
                collision.js 모듈을 추가하고 Diff를 검토하며 충돌과 파티클을 완성하세요!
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
                <span>이전: 2단계 충돌 &amp; 파티클 실습</span>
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
                  <h4 className="text-base font-bold text-white">📦 AABB 충돌 판정</h4>
                  <span className="text-sm font-mono text-slate-400 block">Axis-Aligned Bounding Box</span>
                  <p className="text-sm text-slate-300">좌표축에 평행한 경계 상자의 4면을 비교해 교차 여부를 판별하는 알고리즘.</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-800/90 border border-slate-700/80 space-y-2">
                  <h4 className="text-base font-bold text-white">✨ 파티클 시스템</h4>
                  <span className="text-sm font-mono text-slate-400 block">Particle System</span>
                  <p className="text-sm text-slate-300">수명(life)을 가진 작은 입자 배열로 폭발·불꽃 같은 시각 이펙트를 만드는 기법.</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <CheckSquare className="w-5 h-5 text-emerald-600" />
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">자가 점검 체크리스트</h3>
                    <p className="text-sm text-slate-500">오늘 배운 6가지 충돌·파티클·Diff 검토 실습을 모두 완료했는지 점검해 보세요.</p>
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
                  '1. Stage 2 시뮬레이터에서 AABB 히트박스를 켜고 발판 착지, 코인 파티클, 화면 흔들림을 체험했나요?',
                  '2. js/collision.js 모듈을 만들고 checkAABB 함수를 분리했나요?',
                  '3. 공중 발판 아래에서 위로 점프해 올라가 밟고 설 수 있는지 확인했나요?',
                  '4. 황금 코인을 먹었을 때 점수가 오르고 파티클 조각이 터지는지 확인했나요?',
                  '5. Kilo가 코드를 수정할 때 Diff(초록/빨강 줄)를 읽고 기존 점프 기능이 유지되는지 확인했나요?',
                  '6. @SPEC.md에 4강 완료 및 js/collision.js 모듈을 기록했나요?'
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
                    <h4 className="text-base font-bold text-emerald-300">4강 완주! 발판·코인·파티클이 살아있는 아케이드 완성 🎉</h4>
                    <p className="text-sm text-slate-300">이제 5강에서 mp3 파일 없이 코드로 8비트 오락실 효과음을 합성하는 sound.js를 추가해 봅시다!</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-sm text-emerald-300 font-semibold block">다음 학습 코스 잠금 해제</span>
                    <p className="text-sm text-white font-bold">5강: 귀가 즐거운 오락실: Web Audio 8비트 사운드 엔진</p>
                  </div>
                  <a href="/materials/game-ai/lessons/05-retro-audio/index.html" className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer">
                    <span>5강 시작하기</span>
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
          <span>4강 · AABB 충돌 판정 &amp; 파티클 이펙트</span>
        </div>
      </footer>
    </div>
  );
};

export default GameLesson04;
