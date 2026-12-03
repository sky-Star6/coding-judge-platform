import React, { useState, useEffect, useRef } from 'react';
import {
  Gamepad2,
  Wand2,
  Target,
  Sparkles,
  Brush,
  Palette,
  Smartphone,
  ShieldCheck,
  Zap,
  AlertTriangle,
  Copy,
  Check,
  Search,
  Wrench,
  Hash,
  Sliders,
  CheckSquare,
  Award,
  ArrowRight,
  ArrowLeft,
  ArrowUp
} from 'lucide-react';
import { useGameToolMode, ToolModeSwitcher, toCodexBadge, toCodexPrompt } from '../ToolModeSwitcher';

type StageId = 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'all';
type ThemeKey = 'cyber' | 'forest' | 'lava';
type WeaponMode = 'single' | 'triple';

const THEMES: Record<
  ThemeKey,
  { label: string; bg: string; grid: string; ground: string; player: string; bullet: string }
> = {
  cyber: {
    label: '네온 사이버',
    bg: '#090d16',
    grid: 'rgba(99, 102, 241, 0.16)',
    ground: '#1e1b4b',
    player: '#38bdf8',
    bullet: '#fbbf24'
  },
  forest: {
    label: '마법 숲',
    bg: '#052e16',
    grid: 'rgba(52, 211, 153, 0.15)',
    ground: '#14532d',
    player: '#a3e635',
    bullet: '#67e8f9'
  },
  lava: {
    label: '용암 던전',
    bg: '#2a0a0a',
    grid: 'rgba(251, 113, 133, 0.16)',
    ground: '#7f1d1d',
    player: '#fb923c',
    bullet: '#fde047'
  }
};

export const GameLesson11: React.FC = () => {
  const [activeStage, setActiveStage] = useState<StageId>('stage1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useGameToolMode();
  const [checklist, setChecklist] = useState<boolean[]>([false, false, false, false, false, false]);

  const [themeKey, setThemeKey] = useState<ThemeKey>('cyber');
  const [weaponMode, setWeaponMode] = useState<WeaponMode>('single');
  const [touchVisible, setTouchVisible] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    themeKey: 'cyber' as ThemeKey,
    weaponMode: 'single' as WeaponMode,
    vKeys: { left: false, right: false },
    player: { x: 140, y: 310, w: 36, h: 42, vy: 0, onGround: true },
    bullets: [] as { x: number; y: number; vx: number; vy: number }[]
  });

  useEffect(() => {
    stateRef.current.themeKey = themeKey;
  }, [themeKey]);

  useEffect(() => {
    stateRef.current.weaponMode = weaponMode;
  }, [weaponMode]);

  useEffect(() => {
    const saved = localStorage.getItem('game_lesson_11_checklist');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 6) {
          setChecklist(parsed);
        }
      } catch {
        // ignore parse error
      }
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') stateRef.current.vKeys.left = true;
      if (e.key === 'ArrowRight') stateRef.current.vKeys.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') stateRef.current.vKeys.left = false;
      if (e.key === 'ArrowRight') stateRef.current.vKeys.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const s = stateRef.current;
      const t = THEMES[s.themeKey];
      const groundY = 352;

      if (s.vKeys.left) s.player.x = Math.max(20, s.player.x - 240 * dt);
      if (s.vKeys.right) s.player.x = Math.min(canvas.width - s.player.w - 20, s.player.x + 240 * dt);

      s.player.vy += 1200 * dt;
      s.player.y += s.player.vy * dt;
      if (s.player.y >= groundY - s.player.h) {
        s.player.y = groundY - s.player.h;
        s.player.vy = 0;
        s.player.onGround = true;
      }

      s.bullets.forEach((b) => {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      });
      s.bullets = s.bullets.filter((b) => b.x < canvas.width + 20 && b.y > 0 && b.y < canvas.height);

      ctx.fillStyle = t.bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = t.grid;
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
      }

      ctx.fillStyle = t.ground;
      ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);

      ctx.fillStyle = t.player;
      ctx.fillRect(s.player.x, s.player.y, s.player.w, s.player.h);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(s.player.x + 22, s.player.y + 10, 8, 8);

      ctx.fillStyle = t.bullet;
      s.bullets.forEach((b) => {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 15px JetBrains Mono, monospace';
      ctx.fillText(`THEME: ${t.label} | WEAPON: ${s.weaponMode.toUpperCase()}`, 20, 32);

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  const setVirtualKey = (dir: 'left' | 'right', pressed: boolean) => {
    stateRef.current.vKeys[dir] = pressed;
  };

  const triggerJump = () => {
    if (stateRef.current.player.onGround) {
      stateRef.current.player.vy = -480;
      stateRef.current.player.onGround = false;
    }
  };

  const triggerFire = () => {
    const p = stateRef.current.player;
    const startX = p.x + p.w;
    const startY = p.y + p.h / 2;
    if (stateRef.current.weaponMode === 'triple') {
      stateRef.current.bullets.push({ x: startX, y: startY, vx: 460, vy: -90 });
      stateRef.current.bullets.push({ x: startX, y: startY, vx: 460, vy: 0 });
      stateRef.current.bullets.push({ x: startX, y: startY, vx: 460, vy: 90 });
    } else {
      stateRef.current.bullets.push({ x: startX, y: startY, vx: 460, vy: 0 });
    }
  };

  const switchStage = (target: StageId) => {
    setActiveStage(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const copyPrompt = (id: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    });
  };

  const toggleCheck = (index: number) => {
    const next = [...checklist];
    next[index] = !next[index];
    setChecklist(next);
    localStorage.setItem('game_lesson_11_checklist', JSON.stringify(next));
    if (next.every(Boolean)) {
      localStorage.setItem('game_lesson_11_completed', 'true');
    } else {
      localStorage.removeItem('game_lesson_11_completed');
    }
  };

  const checkedCount = checklist.filter(Boolean).length;
  const progressPct = Math.round((checkedCount / 6) * 100);

  const quests = [
    {
      id: 'q1',
      badge: 'QUEST 01',
      badgeCls: 'bg-indigo-100 text-indigo-700',
      title: 'js/config.js 분리 리팩토링 (매직 넘버 제거)',
      prompt: `@SPEC.md 와 현재 js 폴더 파일들을 분석해서 리팩토링을 진행해줘.

[Goal]
코드 여기저기에 흩어진 매직 넘버(중력, 이동 속도, 점프력, 색상)를 js/config.js 파일 하나로 통합하기

[Condition]
1. 게임의 동작과 화면 결과는 리팩토링 전과 100% 똑같아야 해.
2. js/config.js 안에 GAME_CONFIG 객체를 만들어 PHYSICS, PLAYER, COLORS 설정을 정리해줘.
3. 중복되는 사각형 그리기나 충돌 체크 유틸 코드가 보이면 깔끔한 헬퍼 함수로 합쳐줘.`
    },
    {
      id: 'q2',
      badge: 'QUEST 02',
      badgeCls: 'bg-cyan-100 text-cyan-700',
      title: '나만의 세계관 테마 스킨 장착하기',
      prompt: `@SPEC.md @js/config.js 를 참고해서 나만의 세계관 테마 스킨 시스템을 추가해줘.

[Goal]
GAME_CONFIG 안에 3가지 테마(예: 네온 사이버, 마법 숲, 용암 던전)를 정의하고 TITLE 화면에서 고를 수 있게 만들기

[Condition]
1. 선택한 테마에 따라 배경 그라데이션, 바닥 색, 플레이어 색, 탄환 색이 자동으로 바뀌어야 해.
2. 내가 직접 정한 게임 제목과 부제목도 타이틀 화면에 멋지게 표시해줘.
3. 기존 AABB 충돌 판정이나 물리 속도는 테마가 바뀌어도 망가지지 않게 유지해줘.`
    },
    {
      id: 'q3',
      badge: 'QUEST 03',
      badgeCls: 'bg-amber-100 text-amber-700',
      title: '특수 무기 · 3단 부채꼴 샷 업그레이드',
      prompt: `@SPEC.md @js/config.js 를 참고해서 나만의 특수 무기(3단 부채꼴 샷)를 추가해줘.

[Goal]
5콤보 이상 달성하거나 파워업 아이템을 먹었을 때 10초 동안 3방향으로 탄환이 나가는 특수 무기 구현

[Condition]
1. 3단 샷 발사 시 위·가운데·아래 각도로 총 3발이 동시에 발사되어야 해.
2. 8비트 사운드 엔진에도 파워업 획득 효과음을 1개 추가해줘.
3. 화면 밖으로 나간 탄환은 메모리 누수가 없도록 배열에서 깔끔하게 제거해줘.`
    },
    {
      id: 'q4',
      badge: 'QUEST 04',
      badgeCls: 'bg-emerald-100 text-emerald-700',
      title: '모바일 터치 컨트롤 패드 연결',
      prompt: `@SPEC.md @js/ui.js 를 참고해서 스마트폰·태블릿용 가상 터치 버튼을 추가해줘.

[Goal]
키보드가 없는 모바일 환경에서도 좌/우 이동, 점프, 공격 버튼을 터치해 게임을 즐길 수 있게 만들기

[Condition]
1. 화면 하단에 반투명한 ◀, ▶, JUMP, FIRE 버튼을 배치해줘.
2. touchstart / touchend(또는 pointerdown / pointerup) 이벤트를 기존 키보드 입력 상태 객체(keys)와 연결해줘.
3. 모바일에서 버튼을 길게 눌러도 텍스트가 선택되거나 화면이 확대되지 않도록 touch-action: none 을 적용해줘.`
    },
    {
      id: 'q5',
      badge: 'QUEST 05',
      badgeCls: 'bg-rose-100 text-rose-700',
      title: '11강 개조 회귀 테스트 & @SPEC.md 기록',
      prompt: `@SPEC.md 와 전체 파일을 점검해서 11강 리팩토링·개조 회귀 테스트를 진행해줘.

[Checklist]
1. js/config.js 분리 후 기존 1~10강 기능(점프, 충돌, 사운드, 몬스터, 보스, 랭킹)이 모두 정상인지 확인
2. 3가지 테마 변경 및 3단 부채꼴 샷이 콘솔 에러 없이 작동하는지 확인
3. 모바일 터치 버튼과 PC 키보드가 충돌 없이 동시에 잘 동작하는지 확인
4. 모두 통과하면 @SPEC.md 에 11강 완료(js/config.js, 테마 스킨, 3단 샷, 모바일 터치)를 기록해줘.`
    }
  ];

  const checklistItems = [
    '1. js/config.js로 숫자 설정들을 분리한 뒤에도 기존 게임이 정상 작동하나요?',
    '2. 나만의 세계관 테마(배경·캐릭터·탄환 색상)가 정상적으로 적용되었나요?',
    '3. 3단 부채꼴 샷 또는 나만의 특수 무기가 시원하게 발사되고 적에게 맞나요?',
    '4. 화면 하단 가상 터치 버튼(◀, ▶, JUMP, FIRE)을 눌렀을 때 이동·점프·공격이 되나요?',
    '5. 개조 후에도 보스전·콤보·Top 5 랭킹 저장 기능이 깨지지 않았는지 확인했나요?',
    '6. @SPEC.md에 11강 완료 및 js/config.js를 기록했나요?'
  ];

  const isVisible = (st: Exclude<StageId, 'all'>) => activeStage === 'all' || activeStage === st;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800 antialiased">
      {/* 풀 너비 GNB 헤더 */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 h-16 flex-none">
        <div className="w-full px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="/materials/game-ai/index.html"
              className="w-9 h-9 rounded-xl bg-gradient-to-tr from-violet-600 to-cyan-500 text-white flex items-center justify-center shrink-0 shadow-sm hover:opacity-90 transition-opacity"
            >
              <Gamepad2 className="w-5 h-5" />
            </a>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm text-slate-500 font-medium truncate">VS Code + Kilo 12강</span>
              <span className="text-slate-300">/</span>
              <span className="text-sm font-bold text-slate-900 truncate">11강: 나만의 게임으로 개조하기: 테마 커스터마이징 &amp; 리팩토링</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200" role="tablist">
            {[
              { id: 'stage1', num: 1, label: '미션 & 원리' },
              { id: 'stage2', num: 2, label: '테마·터치 실습' },
              { id: 'stage3', num: 3, label: '실전 Kilo 퀘스트' },
              { id: 'stage4', num: 4, label: '자가 점검' }
            ].map((tab) => {
              const active = activeStage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchStage(tab.id as StageId)}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    active ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-sm font-bold ${
                      active ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.num}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => switchStage('all')}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-all cursor-pointer ml-1 ${
                activeStage === 'all' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              전체 보기
            </button>
          </nav>
        </div>
      </header>

      {/* 모바일 탭 바 */}
      <nav className="md:hidden flex items-center justify-around gap-1 px-3 py-2 bg-white border-b border-slate-200 sticky top-16 z-30 overflow-x-auto">
        <button type="button" onClick={() => switchStage('stage1')} className={`px-2.5 py-1 rounded-lg text-sm font-bold whitespace-nowrap ${activeStage === 'stage1' ? 'text-indigo-700 bg-indigo-50' : 'text-slate-600'}`}>1. 원리</button>
        <button type="button" onClick={() => switchStage('stage2')} className={`px-2.5 py-1 rounded-lg text-sm font-bold whitespace-nowrap ${activeStage === 'stage2' ? 'text-indigo-700 bg-indigo-50' : 'text-slate-600'}`}>2. 실습</button>
        <button type="button" onClick={() => switchStage('stage3')} className={`px-2.5 py-1 rounded-lg text-sm font-bold whitespace-nowrap ${activeStage === 'stage3' ? 'text-indigo-700 bg-indigo-50' : 'text-slate-600'}`}>3. 퀘스트</button>
        <button type="button" onClick={() => switchStage('stage4')} className={`px-2.5 py-1 rounded-lg text-sm font-bold whitespace-nowrap ${activeStage === 'stage4' ? 'text-indigo-700 bg-indigo-50' : 'text-slate-600'}`}>4. 점검</button>
        <button type="button" onClick={() => switchStage('all')} className={`px-2 py-1 rounded-lg text-sm font-bold whitespace-nowrap ${activeStage === 'all' ? 'text-indigo-700 bg-indigo-50' : 'text-slate-500'}`}>전체</button>
      </nav>

      {/* 단일 컨테이너 본문 */}
      <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-10 flex-1">
        {/* STAGE 1 */}
        {isVisible('stage1') && (
          <section className="space-y-6">
            <article className="rounded-3xl bg-gradient-to-br from-slate-900 via-violet-950 to-slate-900 text-white p-6 sm:p-8 shadow-xl relative overflow-hidden">
              <div className="relative z-10 space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 text-sm font-bold">
                  <Wand2 className="w-4 h-4" />
                  <span>11강 · Kilo 코드 리팩토링 &amp; 나만의 세계관 스킨</span>
                </div>
                <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold leading-tight">
                  나만의 게임으로 개조하기:<br />
                  <span className="text-cyan-300">테마 커스터마이징 &amp; 리팩토링</span>
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                  지금까지 만든 기능은 완벽하지만, 친구들에게 자랑하려면 내 취향이 듬뿍 담긴 <strong className="text-white">세상에서 단 하나뿐인 게임</strong>이어야겠죠?
                  이번 시간에는 Kilo에게 <strong className="text-cyan-300">중복 코드 정리(리팩토링)</strong>를 맡기고, 나만의 세계관 스킨·특수 무기·모바일 터치 버튼을 장착합니다!
                </p>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                  <Target className="w-5 h-5" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">오늘의 도전 목표 3가지</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-sm font-bold">목표 01</span>
                  <h4 className="text-base font-bold text-slate-900">중복 코드 정리 (리팩토링)</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">흩어진 숫자와 반복 코드를 <span className="font-mono font-bold">js/config.js</span> 하나로 모아 유지보수하기 쉽게 정리합니다.</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-100 text-cyan-700 text-sm font-bold">목표 02</span>
                  <h4 className="text-base font-bold text-slate-900">세계관 스킨 &amp; 3단 샷</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">네온 사이버, 마법 숲 등 테마를 자유롭게 바꾸고, 시원한 3단 부채꼴 무기를 추가합니다.</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-sm font-bold">목표 03</span>
                  <h4 className="text-base font-bold text-slate-900">모바일 터치 컨트롤 지원</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">스마트폰에서도 친구들이 바로 즐길 수 있도록 화면 하단 가상 터치 패드를 연결합니다.</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">개조 &amp; 리팩토링 핵심 원리 3가지</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                  <div className="flex items-center gap-2 text-indigo-800 font-bold text-base">
                    <Brush className="w-5 h-5 shrink-0" />
                    <span>방 청소하기 (리팩토링)</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">게임의 재미와 기능은 똑같이 유지하면서, 엉켜있던 전선과 중복 코드를 깔끔하게 정리해 버그가 안 나게 만드는 작업이에요.</p>
                </div>
                <div className="p-4 rounded-xl bg-cyan-50/70 border border-cyan-200 space-y-2">
                  <div className="flex items-center gap-2 text-cyan-800 font-bold text-base">
                    <Palette className="w-5 h-5 shrink-0" />
                    <span>설정표로 옷 갈아입기</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">배경색, 캐릭터 색, 중력 숫자를 <span className="font-mono font-bold">CONFIG</span> 표 하나에 모아두면, 설정 이름만 바꿔도 우주 게임이 마법 숲 게임으로 변신합니다!</p>
                </div>
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-base">
                    <Smartphone className="w-5 h-5 shrink-0" />
                    <span>손가락 가상 조이스틱</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">키보드가 없는 스마트폰에서는 <span className="font-mono font-bold">touchstart</span>와 <span className="font-mono font-bold">touchend</span>로 화면 버튼을 누를 때 키보드와 같은 신호를 보냅니다.</p>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-900 text-slate-200 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                <p className="text-sm leading-relaxed">
                  <strong className="text-white">개발자 원칙:</strong> 리팩토링(정리)과 기능 추가(개조)는 절대 한꺼번에 하지 마세요! 먼저 코드 정리만 끝내고 게임이 정상 작동하는지 확인한 뒤, 그다음에 스킨과 무기를 추가해야 안전합니다.
                </p>
              </div>
            </article>

            <div className="flex items-center justify-end pt-2">
              <button type="button" onClick={() => switchStage('stage2')} className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer">
                <span>다음: 2단계 테마·터치 실습</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* STAGE 2 */}
        {isVisible('stage2') && (
          <section className="space-y-6">
            <article className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
                    <Palette className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">실시간 테마 개조 &amp; 모바일 터치 시뮬레이터</h3>
                    <p className="text-sm text-slate-500">테마와 무기를 바꾸고, 가상 터치 버튼(또는 키보드 화살표)으로 직접 움직이고 발사해 보세요.</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 text-sm font-bold">테마: {THEMES[themeKey].label}</span>
                  <span className="px-3 py-1 rounded-full bg-cyan-100 text-cyan-700 text-sm font-bold">무기: {weaponMode === 'triple' ? '3단 부채꼴 샷' : '단발 레이저'}</span>
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden border-2 border-slate-800 bg-slate-950 shadow-inner relative">
                <canvas ref={canvasRef} width={782} height={440} className="w-full h-auto block" />
                {touchVisible && (
                  <div className="absolute inset-x-0 bottom-3 px-4 flex items-center justify-between pointer-events-none">
                    <div className="flex items-center gap-2 pointer-events-auto">
                      <button type="button" onPointerDown={() => setVirtualKey('left', true)} onPointerUp={() => setVirtualKey('left', false)} onPointerLeave={() => setVirtualKey('left', false)} className="w-12 h-12 rounded-xl bg-white/15 hover:bg-white/25 active:bg-white/40 border border-white/30 text-white text-base font-extrabold backdrop-blur-sm cursor-pointer select-none">◀</button>
                      <button type="button" onPointerDown={() => setVirtualKey('right', true)} onPointerUp={() => setVirtualKey('right', false)} onPointerLeave={() => setVirtualKey('right', false)} className="w-12 h-12 rounded-xl bg-white/15 hover:bg-white/25 active:bg-white/40 border border-white/30 text-white text-base font-extrabold backdrop-blur-sm cursor-pointer select-none">▶</button>
                    </div>
                    <div className="flex items-center gap-2 pointer-events-auto">
                      <button type="button" onClick={triggerJump} className="px-4 h-12 rounded-xl bg-emerald-500/80 hover:bg-emerald-500 active:scale-95 border border-emerald-300/50 text-slate-950 text-sm font-extrabold backdrop-blur-sm cursor-pointer select-none">JUMP</button>
                      <button type="button" onClick={triggerFire} className="px-4 h-12 rounded-xl bg-amber-400/90 hover:bg-amber-400 active:scale-95 border border-amber-200/60 text-slate-950 text-sm font-extrabold backdrop-blur-sm cursor-pointer select-none">FIRE</button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-violet-600" />
                    <span>세계관 테마 스킨 선택 (CONFIG 교체)</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setThemeKey('cyber')} className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer">네온 사이버</button>
                    <button type="button" onClick={() => setThemeKey('forest')} className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer">마법 숲</button>
                    <button type="button" onClick={() => setThemeKey('lava')} className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold cursor-pointer">용암 던전</button>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-600" />
                    <span>무기 개조 &amp; 모바일 터치 패드</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setWeaponMode('single')} className="px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-sm font-bold cursor-pointer">단발 레이저</button>
                    <button type="button" onClick={() => setWeaponMode('triple')} className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold cursor-pointer">3단 부채꼴 샷</button>
                    <button type="button" onClick={() => setTouchVisible((v) => !v)} className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-bold cursor-pointer">{touchVisible ? '터치 패드 ON' : '터치 패드 OFF'}</button>
                  </div>
                </div>
              </div>
            </article>

            <div className="flex items-center justify-between pt-2">
              <button type="button" onClick={() => switchStage('stage1')} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-all flex items-center gap-1.5 cursor-pointer">
                <ArrowLeft className="w-4 h-4" />
                <span>이전: 1단계 미션 &amp; 원리</span>
              </button>
              <button type="button" onClick={() => switchStage('stage3')} className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer">
                <span>다음: 3단계 실전 Kilo 퀘스트</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* STAGE 3 */}
        {isVisible('stage3') && (
          <section className="space-y-6">
            <ToolModeSwitcher mode={toolMode} onChange={setToolMode} />
            <article className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-base font-bold text-amber-900">Step 0 · 리팩토링(정리) 후 커스터마이징(개조) 원칙</h4>
                <p className="text-sm text-amber-800 leading-relaxed">
                  먼저 <span className="font-mono font-bold">QUEST 01</span>로 코드 정리만 진행하고 게임이 똑같이 잘 돌아가는지 확인하세요.
                  그다음 <span className="font-mono font-bold">QUEST 02 ~ 04</span>로 스킨, 특수 무기, 모바일 터치 버튼을 하나씩 추가해야 버그가 생기지 않습니다!
                </p>
              </div>
            </article>

            {quests.map((q) => (
              <article key={q.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className={`px-2.5 py-1 rounded-lg text-sm font-extrabold font-mono ${q.badgeCls}`}>{toCodexBadge(q.badge, toolMode)}</span>
                    <h4 className="text-base font-bold text-slate-900">{q.title}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyPrompt(q.id, toCodexPrompt(q.prompt, toolMode, q.badge))}
                    className={`px-3.5 py-1.5 rounded-xl text-white text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      copiedId === q.id ? 'bg-emerald-600' : 'bg-slate-900 hover:bg-slate-800'
                    }`}
                  >
                    {copiedId === q.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedId === q.id ? '복사됨! ✨' : '프롬프트 복사'}</span>
                  </button>
                </div>
                <pre className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 font-mono text-sm text-slate-800 leading-relaxed select-all whitespace-pre-wrap">{toCodexPrompt(q.prompt, toolMode, q.badge)}</pre>
              </article>
            ))}

            <div className="flex items-center justify-between pt-2">
              <button type="button" onClick={() => switchStage('stage2')} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-all flex items-center gap-1.5 cursor-pointer">
                <ArrowLeft className="w-4 h-4" />
                <span>이전: 2단계 테마·터치 실습</span>
              </button>
              <button type="button" onClick={() => switchStage('stage4')} className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer">
                <span>다음: 4단계 자가 점검</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* STAGE 4 */}
        {isVisible('stage4') && (
          <section className="space-y-6">
            <article className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
                  <Search className="w-5 h-5" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">주니어 개발자를 위한 전문 용어 돋보기</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-indigo-600 shrink-0" />
                      <h4 className="text-base font-bold text-slate-900">코드 리팩토링</h4>
                    </div>
                    <span className="text-sm font-mono text-slate-400 block pl-6">Code Refactoring</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">🧸 <strong>어린이 비유:</strong> 장난감 기능은 똑같이 두면서 어지러운 방만 깔끔하게 정리 정돈하는 거예요.</p>
                  <p className="text-sm text-slate-600 leading-relaxed">🎓 <strong>공식 정의:</strong> 외부 동작(결과)은 바꾸지 않고 내부 코드 구조의 가독성과 유지보수성을 개선하는 작업입니다.</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Hash className="w-4 h-4 text-amber-600 shrink-0" />
                      <h4 className="text-base font-bold text-slate-900">매직 넘버</h4>
                    </div>
                    <span className="text-sm font-mono text-slate-400 block pl-6">Magic Number</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">🧸 <strong>어린이 비유:</strong> 이름표 없이 코드 중간에 덩그러니 적혀 있어서 무슨 뜻인지 헷갈리는 숫자예요.</p>
                  <p className="text-sm text-slate-600 leading-relaxed">🎓 <strong>공식 정의:</strong> 의미가 불분명한 하드코딩된 상수로, <span className="font-mono">GRAVITY = 0.6</span>처럼 이름 있는 상수로 분리하는 것이 좋습니다.</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-cyan-600 shrink-0" />
                      <h4 className="text-base font-bold text-slate-900">설정 분리 패턴</h4>
                    </div>
                    <span className="text-sm font-mono text-slate-400 block pl-6">Configuration Driven Design</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">🧸 <strong>어린이 비유:</strong> 요리 레시피(숫자·색깔)를 따로 적어두고, 요리사(엔진)는 그 표만 보고 요리하게 하는 방법이에요.</p>
                  <p className="text-sm text-slate-600 leading-relaxed">🎓 <strong>공식 정의:</strong> 로직과 설정 데이터를 분리해 코드 수정 없이 설정 파일 변경만으로 테마나 밸런스를 조정하는 설계 기법입니다.</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                      <h4 className="text-base font-bold text-slate-900">터치 이벤트</h4>
                    </div>
                    <span className="text-sm font-mono text-slate-400 block pl-6">Touch Events (touchstart / touchend)</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">🧸 <strong>어린이 비유:</strong> 손가락이 화면에 닿는 순간과 떼는 순간을 알아채는 센서예요.</p>
                  <p className="text-sm text-slate-600 leading-relaxed">🎓 <strong>공식 정의:</strong> 모바일 터치스크린 입력을 감지해 가상 조이스틱이나 버튼 조작을 처리하는 브라우저 DOM 이벤트입니다.</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckSquare className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">11강 마스터 자가 점검 체크리스트</h3>
                    <p className="text-sm text-slate-500">6가지 항목을 모두 완료하면 대망의 최종 12강이 자동으로 잠금 해제됩니다.</p>
                  </div>
                </div>
                <span className="px-3.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-sm font-extrabold">{checkedCount} / 6 완료</span>
              </div>

              <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-emerald-500 to-indigo-600 transition-all duration-300" style={{ width: `${progressPct}%` }} />
              </div>

              <div className="space-y-2.5">
                {checklistItems.map((txt, idx) => (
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
                    <h4 className="text-base font-bold text-emerald-300">11강 완주! 나만의 아케이드 게임 개조 완료 🎉</h4>
                    <p className="text-sm text-slate-300">이제 마지막 12강에서 README.md를 작성하고 GitHub Pages로 전 세계 친구들에게 내 게임을 출시해 봅시다!</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-sm text-emerald-300 font-semibold block">최종 학습 코스 잠금 해제</span>
                    <p className="text-sm text-white font-bold">12강: 세상에 내 게임 출시하기: 배포 &amp; 데모데이</p>
                  </div>
                  <a href="/materials/game-ai/lessons/12-deploy-demoday/index.html" className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer">
                    <span>12강 시작하기</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </div>
              </article>
            )}

            <div className="flex items-center justify-between pt-2">
              <button type="button" onClick={() => switchStage('stage3')} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-all flex items-center gap-1.5 cursor-pointer">
                <ArrowLeft className="w-4 h-4" />
                <span>이전: 3단계 실전 Kilo 퀘스트</span>
              </button>
              <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-all flex items-center gap-1.5 cursor-pointer">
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
          <span>11강 · 테마 커스터마이징 &amp; 리팩토링</span>
        </div>
      </footer>
    </div>
  );
};

export default GameLesson11;
