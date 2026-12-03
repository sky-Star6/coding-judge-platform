import React, { useState, useEffect, useRef } from 'react';
import {
  Gamepad2,
  Trophy,
  Target,
  Sparkles,
  Tv,
  Flame,
  Vault,
  ShieldCheck,
  SlidersHorizontal,
  Award,
  AlertTriangle,
  Copy,
  Check,
  Search,
  Braces,
  CheckSquare,
  ArrowRight,
  ArrowLeft,
  ArrowUp
} from 'lucide-react';
import { useGameToolMode, ToolModeSwitcher, toCodexBadge, toCodexPrompt } from '../ToolModeSwitcher';

type StageId = 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'all';
type ArcadeState = 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface RankItem {
  name: string;
  score: number;
}

const SIM_RANK_KEY = 'game_sim_10_ranking';
const COMBO_MAX_TIME = 2.5;

export const GameLesson10: React.FC = () => {
  const [activeStage, setActiveStage] = useState<StageId>('stage1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useGameToolMode();
  const [checklist, setChecklist] = useState<boolean[]>([false, false, false, false, false, false]);

  const [arcadeState, setArcadeState] = useState<ArcadeState>('TITLE');
  const [simScore, setSimScore] = useState<number>(0);
  const [simCombo, setSimCombo] = useState<number>(0);
  const [playerName, setPlayerName] = useState<string>('JUNIOR');
  const [rankings, setRankings] = useState<RankItem[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef({
    state: 'TITLE' as ArcadeState,
    score: 0,
    combo: 0,
    comboTimer: 0,
    orb: { x: 391, y: 240, r: 26, vx: 170, vy: 120 },
    popups: [] as { x: number; y: number; text: string; life: number }[]
  });

  const loadRankings = () => {
    try {
      const raw = localStorage.getItem(SIM_RANK_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      setRankings(Array.isArray(parsed) ? parsed : []);
    } catch {
      setRankings([]);
    }
  };

  useEffect(() => {
    loadRankings();
    const saved = localStorage.getItem('game_lesson_10_checklist');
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

  const syncBadges = () => {
    setArcadeState(simRef.current.state);
    setSimScore(simRef.current.score);
    setSimCombo(simRef.current.combo);
  };

  const handleSetState = (next: ArcadeState) => {
    if (next === 'PLAYING' && (simRef.current.state === 'TITLE' || simRef.current.state === 'GAME_OVER')) {
      simRef.current.score = 0;
      simRef.current.combo = 0;
      simRef.current.comboTimer = 0;
    }
    simRef.current.state = next;
    syncBadges();
  };

  const handleTriggerGameOver = () => {
    simRef.current.state = 'GAME_OVER';
    simRef.current.comboTimer = 0;
    syncBadges();
  };

  const handleHitTarget = () => {
    if (simRef.current.state !== 'PLAYING') {
      handleSetState('PLAYING');
    }
    simRef.current.combo += 1;
    simRef.current.comboTimer = COMBO_MAX_TIME;
    const mult = Math.min(5, 1 + Math.floor(simRef.current.combo / 3));
    const gained = 100 * mult;
    simRef.current.score += gained;
    simRef.current.popups.push({
      x: simRef.current.orb.x,
      y: simRef.current.orb.y - 20,
      text: `+${gained} (x${mult})`,
      life: 0.9
    });
    syncBadges();
  };

  const handleResetCombo = () => {
    simRef.current.combo = 0;
    simRef.current.comboTimer = 0;
    syncBadges();
  };

  const handleSaveRanking = () => {
    const cleanName = playerName.trim() || 'PLAYER';
    let current: RankItem[] = [];
    try {
      const raw = localStorage.getItem(SIM_RANK_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) current = parsed;
    } catch {
      current = [];
    }
    current.push({ name: cleanName, score: simRef.current.score });
    current.sort((a, b) => b.score - a.score);
    const top5 = current.slice(0, 5);
    localStorage.setItem(SIM_RANK_KEY, JSON.stringify(top5));
    setRankings(top5);
  };

  const handleClearRanking = () => {
    localStorage.removeItem(SIM_RANK_KEY);
    setRankings([]);
  };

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
      const s = simRef.current;

      if (s.state === 'PLAYING') {
        s.orb.x += s.orb.vx * dt;
        s.orb.y += s.orb.vy * dt;
        if (s.orb.x < 50 || s.orb.x > canvas.width - 50) s.orb.vx *= -1;
        if (s.orb.y < 85 || s.orb.y > canvas.height - 50) s.orb.vy *= -1;

        if (s.comboTimer > 0) {
          s.comboTimer = Math.max(0, s.comboTimer - dt);
          if (s.comboTimer === 0 && s.combo > 0) {
            s.combo = 0;
            syncBadges();
          }
        }
        s.popups.forEach((p) => {
          p.y -= 38 * dt;
          p.life -= dt;
        });
        s.popups = s.popups.filter((p) => p.life > 0);
      }

      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = 'rgba(99, 102, 241, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
      }

      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(0, 0, canvas.width, 54);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 16px JetBrains Mono, monospace';
      ctx.fillText(`SCORE: ${s.score}`, 20, 33);

      const mult = Math.min(5, 1 + Math.floor(s.combo / 3));
      ctx.fillStyle = s.combo > 0 ? '#fbbf24' : '#94a3b8';
      ctx.fillText(`COMBO: ${s.combo} (x${mult})`, 210, 33);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(420, 20, 200, 14);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(420, 20, 200 * (s.comboTimer / COMBO_MAX_TIME), 14);

      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`STATE: ${s.state}`, 640, 33);

      ctx.beginPath();
      ctx.arc(s.orb.x, s.orb.y, s.orb.r, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#fef3c7';
      ctx.stroke();
      ctx.fillStyle = '#090d16';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CLICK!', s.orb.x, s.orb.y + 5);
      ctx.textAlign = 'left';

      s.popups.forEach((p) => {
        ctx.fillStyle = `rgba(251, 191, 36, ${Math.max(0, p.life)})`;
        ctx.font = 'bold 16px JetBrains Mono, monospace';
        ctx.fillText(p.text, p.x - 36, p.y);
      });

      if (s.state === 'TITLE') {
        ctx.fillStyle = 'rgba(9, 13, 22, 0.8)';
        ctx.fillRect(0, 54, canvas.width, canvas.height - 54);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 34px Pretendard, sans-serif';
        ctx.fillText('NEON ARCADE QUEST', canvas.width / 2, 200);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 18px Pretendard, sans-serif';
        ctx.fillText('화면을 클릭하거나 [게임 시작] 버튼을 누르세요', canvas.width / 2, 250);
        ctx.textAlign = 'left';
      } else if (s.state === 'PAUSED') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(0, 54, canvas.width, canvas.height - 54);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 34px Pretendard, sans-serif';
        ctx.fillText('PAUSED · 일시정지', canvas.width / 2, 225);
        ctx.textAlign = 'left';
      } else if (s.state === 'GAME_OVER') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
        ctx.fillRect(0, 54, canvas.width, canvas.height - 54);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fb7185';
        ctx.font = 'bold 34px Pretendard, sans-serif';
        ctx.fillText('GAME OVER', canvas.width / 2, 185);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px JetBrains Mono, monospace';
        ctx.fillText(`FINAL SCORE: ${s.score} PTS`, canvas.width / 2, 230);
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 15px Pretendard, sans-serif';
        ctx.fillText('우측에서 닉네임을 입력해 명예의 전당에 등록해 보세요!', canvas.width / 2, 275);
        ctx.textAlign = 'left';
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (s.state === 'TITLE' || s.state === 'GAME_OVER') {
      handleSetState('PLAYING');
      return;
    }
    if (s.state !== 'PLAYING' || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const cx = (e.clientX - rect.left) * (canvasRef.current.width / rect.width);
    const cy = (e.clientY - rect.top) * (canvasRef.current.height / rect.height);
    if (Math.hypot(cx - s.orb.x, cy - s.orb.y) <= s.orb.r + 18) {
      handleHitTarget();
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
    localStorage.setItem('game_lesson_10_checklist', JSON.stringify(next));
    if (next.every(Boolean)) {
      localStorage.setItem('game_lesson_10_completed', 'true');
    } else {
      localStorage.removeItem('game_lesson_10_completed');
    }
  };

  const checkedCount = checklist.filter(Boolean).length;
  const progressPct = Math.round((checkedCount / 6) * 100);
  const multDisplay = Math.min(5, 1 + Math.floor(simCombo / 3));

  const quests = [
    {
      id: 'q1',
      badge: 'QUEST 01',
      badgeCls: 'bg-violet-100 text-violet-700',
      title: '명예의 전당 금고 만들기 (js/ranking.js)',
      prompt: `@SPEC.md 를 참고해서 js/ranking.js 파일을 새로 만들어줘.

[Goal]
브라우저의 LocalStorage를 이용해 최고 점수 Top 5 명예의 전당을 저장하고 불러오는 모듈 구현

[Condition]
1. 저장 키(key)는 'arcade_game_top5'로 고정해줘.
2. getRankings() 함수는 JSON.parse 오류 시 빈 배열([])을 반환하는 안전한 예외 처리를 넣어줘.
3. saveRanking(name, score) 함수는 새 기록을 추가한 뒤 점수 내림차순으로 정렬하고 상위 5개만 남겨서 저장해줘.
4. index.html에서 js/ranking.js를 로드하도록 연결하되, 기존 게임 루프는 아직 수정하지 마.`
    },
    {
      id: 'q2',
      badge: 'QUEST 02',
      badgeCls: 'bg-indigo-100 text-indigo-700',
      title: '4단계 게임 상태 UI 엔진 구현 (js/ui.js)',
      prompt: `@SPEC.md @js/ranking.js 를 참고해서 js/ui.js 파일을 만들어줘.

[Goal]
게임 상태를 'TITLE', 'PLAYING', 'PAUSED', 'GAME_OVER' 4단계로 관리하고 각 화면을 그리는 UI 모듈 구현

[Condition]
1. TITLE 상태에서는 게임 제목, 조작법 안내, 'Enter 또는 클릭으로 시작' 버튼을 보여줘.
2. PAUSED 상태에서는 'P' 키로 언제든 게임 멈춤/재개를 전환하고 반투명 일시정지 오버레이를 그려줘.
3. GAME_OVER 상태에서는 최종 점수, 닉네임 입력창(또는 등록 버튼), Top 5 명예의 전당 표, 'R키로 다시 시작' 안내를 보여줘.
4. 기존 플레이어 이동·몬스터·보스전 로직은 PLAYING 상태일 때만 update()가 돌도록 깔끔하게 분기해줘.`
    },
    {
      id: 'q3',
      badge: 'QUEST 03',
      badgeCls: 'bg-amber-100 text-amber-700',
      title: '2.5초 콤보 타이머 & 배수 시스템 추가',
      prompt: `@SPEC.md @js/ui.js 를 참고해서 연속 득점 콤보 시스템을 추가해줘.

[Goal]
코인 획득 또는 몬스터/보스 타격 시 콤보 배수가 올라가고 화면에 화려한 콤보 게이지가 표시되도록 구현

[Condition]
1. comboCount와 comboTimer(최대 2.5초)를 추가해줘.
2. 2.5초 안에 다시 점수를 얻으면 comboCount가 1 증가하고 comboTimer가 2.5초로 초기화돼.
3. 점수 배수는 Math.min(5, 1 + Math.floor(comboCount / 3)) 공식으로 최대 5배까지 적용해줘.
4. 화면 상단 HUD에 남은 콤보 시간 게이지 바를 그려주고, 시간이 0이 되면 comboCount를 0으로 되돌려줘.`
    },
    {
      id: 'q4',
      badge: 'QUEST 04',
      badgeCls: 'bg-emerald-100 text-emerald-700',
      title: '즉시 재시작(R) & 랭킹 자동 반영',
      prompt: `@SPEC.md @js/ui.js @js/ranking.js 를 연결해 게임오버 후 재시작 루프를 완성해줘.

[Goal]
플레이어 체력이 0이 되거나 보스를 클리어했을 때 점수를 랭킹에 등록하고 깔끔하게 새 게임을 시작할 수 있게 만들기

[Condition]
1. GAME_OVER 화면에서 닉네임을 입력해 저장하면 즉시 Top 5 목록이 갱신되도록 해줘.
2. 'R' 키 또는 재시작 버튼을 누르면 플레이어 위치, 체력, 점수, 콤보, 몬스터, 보스 상태가 모두 100% 초기값으로 리셋되어야 해.
3. 기존에 재생 중이던 8비트 사운드나 타이머가 겹치지 않도록 resetGame() 함수를 하나로 통합해줘.`
    },
    {
      id: 'q5',
      badge: 'QUEST 05',
      badgeCls: 'bg-rose-100 text-rose-700',
      title: '10강 통합 회귀 테스트 & @SPEC.md 기록',
      prompt: `@SPEC.md 와 전체 js 폴더를 점검해서 10강 통합 회귀 테스트를 진행해줘.

[Checklist]
1. TITLE -> PLAYING -> PAUSED(P키) -> GAME_OVER -> 재시작(R키) 루프가 콘솔 에러 없이 도는지 확인
2. 새로고침(F5) 후에도 LocalStorage의 Top 5 명예의 전당 기록이 그대로 유지되는지 확인
3. 재시작 후에도 점프, AABB 충돌, 사운드, 몬스터 FSM, 보스 3단계 페이즈가 정상 동작하는지 확인
4. 모두 확인되면 @SPEC.md 에 10강 완료(js/ui.js, js/ranking.js, 콤보 시스템)를 기록해줘.`
    }
  ];

  const checklistItems = [
    '1. 타이틀(TITLE) 화면에서 시작 버튼을 눌러야 게임이 시작되나요?',
    '2. 플레이 중 P 키를 눌러 일시정지(PAUSED)와 재개가 깔끔하게 동작하나요?',
    '3. 2.5초 안에 연속으로 코인/적을 잡으면 콤보 배수가 올라가고 게이지가 줄어드나요?',
    '4. 브라우저를 새로고침(F5)해도 LocalStorage Top 5 랭킹이 그대로 남아있나요?',
    '5. 게임오버 후 R 키 또는 버튼으로 재시작 시 점수·체력·보스가 깔끔히 초기화되나요?',
    '6. @SPEC.md에 10강 완료 및 js/ui.js, js/ranking.js를 기록했나요?'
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
              <span className="text-sm font-bold text-slate-900 truncate">10강: 오락실 완성도 200%: UI/UX, 콤보 &amp; 최고 점수 랭킹</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200" role="tablist">
            {[
              { id: 'stage1', num: 1, label: '미션 & 원리' },
              { id: 'stage2', num: 2, label: '콤보·랭킹 실습' },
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
            <article className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 shadow-xl relative overflow-hidden">
              <div className="relative z-10 space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-200 text-sm font-bold">
                  <Trophy className="w-4 h-4" />
                  <span>10강 · Game State UI &amp; LocalStorage 명예의 전당</span>
                </div>
                <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold leading-tight">
                  오락실 완성도 200%:<br />
                  <span className="text-amber-300">UI/UX, 콤보 &amp; 최고 점수 랭킹</span>
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                  보스전까지 구현했지만, 새로고침하면 바로 게임이 시작되고 점수도 날아간다면 진짜 오락실 게임 같지 않죠!
                  이번 시간에는 <strong className="text-white">타이틀·일시정지·게임오버 화면</strong>과 <strong className="text-amber-300">콤보 배수</strong>, 그리고 브라우저를 꺼도 기록이 남는 <strong className="text-cyan-300">명예의 전당</strong>을 완성합니다.
                </p>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Target className="w-5 h-5" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">오늘의 도전 목표 3가지</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-sm font-bold">목표 01</span>
                  <h4 className="text-base font-bold text-slate-900">4단계 오락실 화면 전환</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">타이틀, 플레이, 일시정지(P), 게임오버 화면을 매끄럽게 오가는 게임 상태 UI를 만듭니다.</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-sm font-bold">목표 02</span>
                  <h4 className="text-base font-bold text-slate-900">연속 타격 콤보 시스템</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">2.5초 안에 연속으로 코인이나 적을 잡으면 배수(x2, x3...)가 오르는 콤보 게이지를 붙입니다.</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-sm font-bold">목표 03</span>
                  <h4 className="text-base font-bold text-slate-900">LocalStorage 명예의 전당</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">브라우저를 껐다 켜도 최고 점수 Top 5 랭킹과 내 이름이 안전하게 저장되도록 만듭니다.</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">오락실 완성도 200% 핵심 원리 3가지</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                  <div className="flex items-center gap-2 text-indigo-800 font-bold text-base">
                    <Tv className="w-5 h-5 shrink-0" />
                    <span>오락실 간판 상태 머신</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">오락실 기계는 <strong>동전 넣기 전(TITLE)</strong>, <strong>플레이 중(PLAYING)</strong>, <strong>잠깐 멈춤(PAUSED)</strong>, <strong>결과 화면(GAME_OVER)</strong> 중 딱 하나의 간판만 켜둡니다.</p>
                </div>
                <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                  <div className="flex items-center gap-2 text-amber-800 font-bold text-base">
                    <Flame className="w-5 h-5 shrink-0" />
                    <span>식지 않는 콤보 모래시계</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">2.5초짜리 모래시계가 다 떨어지기 전에 다시 코인을 먹거나 몬스터를 잡으면, 콤보 불꽃이 꺼지지 않고 점수가 2배, 3배로 폭발합니다!</p>
                </div>
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-base">
                    <Vault className="w-5 h-5 shrink-0" />
                    <span>사라지지 않는 철제 금고</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">일반 변수(공책)는 새로고침하면 지워지지만, 브라우저의 <strong>영구 금고(LocalStorage)</strong>에 글자로 바꿔 넣어두면 내일 다시 켜도 기록이 남습니다.</p>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-900 text-slate-200 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                <p className="text-sm leading-relaxed">
                  <strong className="text-white">개발자 원칙:</strong> 랭킹 데이터를 파일 하나(<span className="font-mono text-cyan-300">js/ranking.js</span>)로, 화면 UI를 파일 하나(<span className="font-mono text-cyan-300">js/ui.js</span>)로 분리하면 나중에 디자인만 바꾸거나 점수를 초기화할 때도 기존 게임 로직을 건드릴 필요가 없습니다!
                </p>
              </div>
            </article>

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={() => switchStage('stage2')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer"
              >
                <span>다음: 2단계 콤보·랭킹 실습</span>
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
                  <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <Flame className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">오락실 상태 UI &amp; 콤보·랭킹 시뮬레이터</h3>
                    <p className="text-sm text-slate-500">상태 버튼을 누르고 화면의 빛나는 코인/타겟을 빠르게 클릭해 콤보 배수와 Top 5 랭킹을 테스트하세요.</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 text-sm font-bold">상태: {arcadeState}</span>
                  <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-700 text-sm font-bold">{simCombo} COMBO (x{multDisplay})</span>
                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-sm font-bold">{simScore} PTS</span>
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden border-2 border-slate-800 bg-slate-950 shadow-inner">
                <canvas ref={canvasRef} width={782} height={440} onClick={handleCanvasClick} className="w-full h-auto block cursor-crosshair" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
                    <span>게임 상태 전환 &amp; 콤보 테스트</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => handleSetState('TITLE')} className="px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-sm font-bold cursor-pointer">타이틀 (TITLE)</button>
                    <button type="button" onClick={() => handleSetState('PLAYING')} className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer">게임 시작 (PLAY)</button>
                    <button type="button" onClick={() => handleSetState('PAUSED')} className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold cursor-pointer">일시정지 (PAUSE)</button>
                    <button type="button" onClick={handleTriggerGameOver} className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold cursor-pointer">게임오버 (OVER)</button>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button type="button" onClick={handleHitTarget} className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer">+100 연속 타격 (콤보!)</button>
                    <button type="button" onClick={handleResetCombo} className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-sm font-bold cursor-pointer">콤보 끊기</button>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <Award className="w-4 h-4 text-amber-600" />
                      <span>LocalStorage 명예의 전당 (Top 5)</span>
                    </span>
                    <button type="button" onClick={handleClearRanking} className="text-sm font-bold text-rose-600 hover:underline cursor-pointer">초기화</button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={10}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="닉네임"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button type="button" onClick={handleSaveRanking} className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold cursor-pointer whitespace-nowrap">점수 등록</button>
                  </div>
                  <ul className="space-y-1.5 text-sm font-mono text-slate-700">
                    {rankings.length === 0 ? (
                      <li className="text-slate-400">아직 등록된 기록이 없습니다.</li>
                    ) : (
                      rankings.map((item, idx) => (
                        <li key={`${item.name}-${idx}`} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-white border border-slate-200">
                          <span className="font-bold text-slate-800">{idx + 1}위 · {item.name}</span>
                          <span className="font-extrabold text-indigo-600">{item.score} PTS</span>
                        </li>
                      ))
                    )}
                  </ul>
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
                <h4 className="text-base font-bold text-amber-900">Step 0 · 시작 전 @SPEC.md 확인 &amp; 회귀 보호</h4>
                <p className="text-sm text-amber-800 leading-relaxed">
                  10강에서는 <span className="font-mono font-bold">js/ranking.js</span>와 <span className="font-mono font-bold">js/ui.js</span>를 새로 추가합니다.
                  Kilo에게 프롬프트를 줄 때 항상 <span className="font-mono font-bold">@SPEC.md</span>를 함께 태그해 기존 점프·사운드·몬스터·보스전 코드가 깨지지 않도록 지시하세요.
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
                <span>이전: 2단계 콤보·랭킹 실습</span>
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
                      <Tv className="w-4 h-4 text-indigo-600 shrink-0" />
                      <h4 className="text-base font-bold text-slate-900">게임 상태 머신</h4>
                    </div>
                    <span className="text-sm font-mono text-slate-400 block pl-6">Game State Machine</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">🧸 <strong>어린이 비유:</strong> 오락실 기계의 지금 장면(시작 전, 플레이, 멈춤, 끝)을 딱 정해주는 간판이에요.</p>
                  <p className="text-sm text-slate-600 leading-relaxed">🎓 <strong>공식 정의:</strong> <span className="font-mono">TITLE</span>, <span className="font-mono">PLAYING</span> 등 현재 상태에 따라 입력 처리와 화면 렌더링을 분리하는 제어 구조입니다.</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Flame className="w-4 h-4 text-amber-600 shrink-0" />
                      <h4 className="text-base font-bold text-slate-900">콤보 타이머</h4>
                    </div>
                    <span className="text-sm font-mono text-slate-400 block pl-6">Combo Decay Timer</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">🧸 <strong>어린이 비유:</strong> 다 떨어지기 전에 계속 뒤집어야 불꽃이 꺼지지 않는 모래시계예요.</p>
                  <p className="text-sm text-slate-600 leading-relaxed">🎓 <strong>공식 정의:</strong> 매 프레임 <span className="font-mono">dt</span>만큼 감소하다가 특정 이벤트 발생 시 초기화되어 연속 득점 배수를 유지하는 타이머입니다.</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Vault className="w-4 h-4 text-emerald-600 shrink-0" />
                      <h4 className="text-base font-bold text-slate-900">로컬 스토리지</h4>
                    </div>
                    <span className="text-sm font-mono text-slate-400 block pl-6">Web LocalStorage</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">🧸 <strong>어린이 비유:</strong> 브라우저를 껐다가 내일 다시 켜도 기록이 지워지지 않는 개인용 철제 금고예요.</p>
                  <p className="text-sm text-slate-600 leading-relaxed">🎓 <strong>공식 정의:</strong> 별도 서버 없이 사용자의 웹 브라우저 내부에 키-값(Key-Value) 문자열 데이터를 영구 저장하는 Web API입니다.</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Braces className="w-4 h-4 text-violet-600 shrink-0" />
                      <h4 className="text-base font-bold text-slate-900">JSON 직렬화</h4>
                    </div>
                    <span className="text-sm font-mono text-slate-400 block pl-6">JSON Serialization (stringify / parse)</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">🧸 <strong>어린이 비유:</strong> 장난감 배열을 상자에 담기 위해 납작한 글자 줄로 접었다가, 꺼낼 때 다시 조립하는 마법이에요.</p>
                  <p className="text-sm text-slate-600 leading-relaxed">🎓 <strong>공식 정의:</strong> 자바스크립트 객체·배열을 저장 가능한 문자열(<span className="font-mono">JSON.stringify</span>)로 바꾸고 다시 객체(<span className="font-mono">JSON.parse</span>)로 복원하는 과정입니다.</p>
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
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">10강 마스터 자가 점검 체크리스트</h3>
                    <p className="text-sm text-slate-500">6가지 항목을 모두 완료하면 11강 코스가 자동으로 잠금 해제됩니다.</p>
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
                    <h4 className="text-base font-bold text-emerald-300">10강 완주! 오락실 완성도 200% 달성 🎉</h4>
                    <p className="text-sm text-slate-300">이제 11강에서 Kilo 코드 리팩토링으로 중복 코드를 정리하고, 나만의 세계관 스킨과 무기로 개조해 봅시다!</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-sm text-emerald-300 font-semibold block">다음 학습 코스 잠금 해제</span>
                    <p className="text-sm text-white font-bold">11강: 나만의 게임으로 개조하기: 테마 커스터마이징 &amp; 리팩토링</p>
                  </div>
                  <a href="/materials/game-ai/lessons/11-custom-refactor/index.html" className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer">
                    <span>11강 시작하기</span>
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
          <span>10강 · UI/UX, 콤보 &amp; 최고 점수 랭킹</span>
        </div>
      </footer>
    </div>
  );
};

export default GameLesson10;
