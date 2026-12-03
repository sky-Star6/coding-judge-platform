import React, { useState, useEffect, useRef } from 'react';
import {
  Gamepad2,
  Volume2,
  AudioWaveform,
  Sliders,
  Plug,
  Layers,
  Lightbulb,
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  Play,
  Terminal,
  Copy,
  Check,
  Search,
  CheckSquare,
  Award
} from 'lucide-react';
import { useGameToolMode, ToolModeSwitcher, toCodexBadge, toCodexPrompt } from '../ToolModeSwitcher';

type StageId = 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'all';
type WaveType = 'square' | 'triangle' | 'sawtooth' | 'sine';

export const GameLesson05: React.FC = () => {
  const [activeStage, setActiveStage] = useState<StageId>('stage1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useGameToolMode();
  const [checklist, setChecklist] = useState<boolean[]>([false, false, false, false, false, false]);

  const [soundStatus, setSoundStatus] = useState('대기 중 🎵');
  const [waveType, setWaveType] = useState<WaveType>('square');
  const [freqStart, setFreqStart] = useState(320);
  const [freqEnd, setFreqEnd] = useState(780);
  const [duration, setDuration] = useState(0.15);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const waveStateRef = useRef({ type: 'square' as WaveType, freq: 320, amp: 0.3, phase: 0 });

  useEffect(() => {
    waveStateRef.current.type = waveType;
    waveStateRef.current.freq = freqStart;
  }, [waveType, freqStart]);

  useEffect(() => {
    const saved = localStorage.getItem('game_lesson_05_checklist');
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

  const synthTone = (type: WaveType, f1: number, f2: number, dur: number) => {
    waveStateRef.current.type = type;
    waveStateRef.current.freq = f1;
    waveStateRef.current.amp = 0.85;
    try {
      if (!audioCtxRef.current) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtxRef.current = new AC();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch (_) {}
  };

  useEffect(() => {
    let animId: number;
    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas && canvas.width > 0) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const mid = h / 2;
          const ws = waveStateRef.current;

          ctx.clearRect(0, 0, w, h);
          ctx.strokeStyle = '#1e293b';
          ctx.beginPath();
          ctx.moveTo(0, mid);
          ctx.lineTo(w, mid);
          ctx.stroke();

          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          const cycles = Math.max(2, Math.min(12, ws.freq / 100));
          const ampPx = h * 0.34 * ws.amp;
          for (let x = 0; x <= w; x += 2) {
            const t = (x / w) * cycles * Math.PI * 2 + ws.phase;
            let yNorm = 0;
            if (ws.type === 'sine') yNorm = Math.sin(t);
            else if (ws.type === 'square') yNorm = Math.sin(t) >= 0 ? 1 : -1;
            else if (ws.type === 'triangle') yNorm = (2 / Math.PI) * Math.asin(Math.sin(t));
            else yNorm = 2 * (t / (Math.PI * 2) - Math.floor(0.5 + t / (Math.PI * 2)));
            const y = mid - yNorm * ampPx;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ws.phase += 0.14;
          ws.amp = Math.max(0.2, ws.amp * 0.96);
        }
      }
      animId = requestAnimationFrame(draw);
    };
    animId = requestAnimationFrame(draw);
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
    localStorage.setItem('game_lesson_05_checklist', JSON.stringify(obj));
    if (next.every(Boolean)) {
      localStorage.setItem('game_lesson_05_completed', 'true');
    } else {
      localStorage.removeItem('game_lesson_05_completed');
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
      title: 'QUEST 01. js/sound.js 8비트 사운드 모듈 만들기',
      sub: 'playJump, playCoin, playHit 함수 export',
      text: `[Mode: Code]\n\n[Goal]:\njs/sound.js 파일을 새로 만들어서, 외부 mp3 파일 없이 Web Audio API로 8비트 효과음을 내는 SoundEngine 객체를 export 해줘.\n\n[Condition]:\n1. isMuted 불리언 상태와 toggleMute() 메서드를 포함해 줘.\n2. playJump() (주파수 상승 triangle), playCoin() (두 음 연속 square), playHit() (주파수 하강 sawtooth) 메서드를 만들어 줘.\n3. 브라우저 자동재생 차단 방지를 위해 AudioContext가 suspended 상태면 resume() 하도록 작성해 줘.\n4. .kilorules 규칙에 따라 한국어 주석을 친절하게 달아줘.`
    },
    {
      id: 'q2',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 02. @js/main.js 와 @js/player.js 에 효과음 연결하기',
      sub: '점프·코인·스파이크 이벤트 사운드',
      text: `[Mode: Code]\n\n[Goal]:\n@js/main.js 와 @js/player.js 에서 @js/sound.js 를 import 해서 게임 동작마다 효과음이 나게 연결해 줘.\n\n[Condition]:\n1. 플레이어가 점프할 때 sound.playJump()를 호출해 줘.\n2. 황금 코인을 먹을 때 sound.playCoin()을 호출해 줘.\n3. 장애물에 부딪힐 때 sound.playHit()을 호출해 줘.\n4. 기존 4강의 발판 착지와 파티클 기능은 그대로 유지해야 해.`
    },
    {
      id: 'q3',
      badge: 'Code 모드',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      title: 'QUEST 03. 화면에 사운드 ON/OFF 음소거 버튼 달기',
      sub: '@index.html · @js/main.js UI 연동',
      text: `[Mode: Code]\n\n[Goal]:\n@index.html 과 @js/main.js 를 수정해서, 플레이어가 언제든 소리를 끄고 켤 수 있는 '🔊 소리 ON / 🔇 음소거' 토글 버튼을 추가해 줘.\n\n[Condition]:\n1. 버튼을 클릭하면 sound.toggleMute()가 실행되고 버튼 글자도 함께 바뀌게 해줘.\n2. @style.css 에 버튼이 깔끔하게 보이도록 스타일을 추가해 줘.`
    },
    {
      id: 'q4',
      badge: 'Ask 모드',
      badgeClass: 'bg-cyan-100 text-cyan-800',
      title: 'QUEST 04. Web Audio 오실레이터 & 페이드 원리 물어보기',
      sub: '코드 리뷰 & 심화 이해',
      text: `[Mode: Ask]\n\n[Goal]:\n@js/sound.js 에서 gain.gain.exponentialRampToValueAtTime(0.001, ...) 를 쓰는 이유와,\n만약 0을 직접 넣으면 왜 에러가 나는지 초보 개발자 눈높이에서 설명해 줘!`
    },
    {
      id: 'q5',
      badge: '문서 동기화',
      badgeClass: 'bg-amber-100 text-amber-800',
      title: 'QUEST 05. @SPEC.md 에 5강 완료 및 sound.js 기록하기',
      sub: '설계도 업데이트',
      text: `[Mode: Code]\n\n[Goal]:\n@SPEC.md 에서 5강(8비트 사운드 엔진) 완료를 표시하고, 폴더 구조에 @js/sound.js 를 추가해 줘.`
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
              <span className="text-sm font-bold text-slate-900 truncate">5강: 귀가 즐거운 오락실: Web Audio 8비트 사운드 엔진</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200" role="tablist">
            {[
              { id: 'stage1' as const, num: 1, label: '미션 & 원리' },
              { id: 'stage2' as const, num: 2, label: '8비트 신시사이저' },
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
                    <Volume2 className="w-4 h-4 text-cyan-300" />
                    시즌 1 · 5강 · 8비트 사운드 합성
                  </span>
                  <span className="text-sm font-semibold text-slate-300">Web Audio API + js/sound.js + 음소거 토글</span>
                </div>
                <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight leading-snug">
                  mp3 파일 없이 코드로 연주하라! 8비트 사운드 신시사이저 🎵
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                  외부 음원 파일을 하나도 다운로드하지 않고 순수 자바스크립트로 소리를 합성하는 <span className="font-mono text-cyan-300">js/sound.js</span> 모듈을 만들어 봅니다!
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <AudioWaveform className="w-5 h-5 text-violet-300" />
                  <h4 className="text-base font-bold text-white">오실레이터 파형</h4>
                  <p className="text-sm text-slate-300">사각파와 삼각파로 레트로 게임기 소리 합성하기</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Sliders className="w-5 h-5 text-cyan-300" />
                  <h4 className="text-base font-bold text-white">주파수 &amp; 볼륨 페이드</h4>
                  <p className="text-sm text-slate-300">주파수 변화와 GainNode로 깔끔한 효과음 만들기</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <Plug className="w-5 h-5 text-emerald-300" />
                  <h4 className="text-base font-bold text-white">sound.js 모듈 연결</h4>
                  <p className="text-sm text-slate-300">기존 main.js·player.js 이벤트에 효과음과 음소거 버튼 연결하기</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-6">
              <div className="flex items-center gap-2 text-indigo-600">
                <Layers className="w-5 h-5" />
                <h3 className="text-base sm:text-lg font-bold text-slate-900">🔊 코드로 소리를 만드는 3가지 비밀</h3>
              </div>
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex items-start gap-3 text-indigo-900">
                <Lightbulb className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-sm leading-relaxed">
                  <strong className="font-bold">주니어 개발자 제5원칙:</strong> "게임 소리는 시끄럽지 않게, 언제든 끌 수 있는 음소거(Mute) 버튼을 함께 제공하는 것이 좋은 UX입니다!"
                </div>
              </div>
            </article>

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={() => switchStage('stage2')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <span>다음: 2단계 8비트 신시사이저 실습</span>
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
                    <Volume2 className="w-5 h-5 text-cyan-400" />
                    <h3 className="text-base sm:text-lg font-bold text-white">8비트 사운드 신시사이저 &amp; 파형 스튜디오</h3>
                  </div>
                  <p className="text-sm text-slate-400">효과음 패드를 눌러 8비트 소리와 파형 그래프를 확인해 보세요!</p>
                </div>
                <span className="px-3 py-1 rounded-full text-sm font-mono font-bold bg-slate-800 text-cyan-300 border border-slate-700">
                  {soundStatus}
                </span>
              </div>

              <div className="relative w-full h-44 bg-slate-950 rounded-2xl border-2 border-slate-700 overflow-hidden shadow-inner">
                <canvas ref={canvasRef} width={760} height={176} className="w-full h-full block" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <button type="button" onClick={() => { synthTone('triangle', 300, 620, 0.14); setSoundStatus('재생: 🚀 점프'); }} className="p-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 font-bold text-sm cursor-pointer">
                  🚀 점프 (Jump)
                </button>
                <button type="button" onClick={() => { synthTone('square', 988, 1318, 0.14); setSoundStatus('재생: 🪙 코인'); }} className="p-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold text-sm cursor-pointer">
                  🪙 코인 (Coin)
                </button>
                <button type="button" onClick={() => { synthTone('sawtooth', 880, 140, 0.14); setSoundStatus('재생: 🔫 레이저'); }} className="p-3 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-violet-200 font-bold text-sm cursor-pointer">
                  🔫 레이저 (Laser)
                </button>
                <button type="button" onClick={() => { synthTone('sawtooth', 190, 55, 0.22); setSoundStatus('재생: 💥 피격'); }} className="p-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-bold text-sm cursor-pointer">
                  💥 피격 (Hit)
                </button>
                <button type="button" onClick={() => { synthTone('triangle', 523, 1046, 0.25); setSoundStatus('재생: ⭐ 레벨업'); }} className="p-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-bold text-sm cursor-pointer col-span-2 sm:col-span-1">
                  ⭐ 레벨업
                </button>
              </div>

              <div className="p-5 rounded-2xl bg-slate-800/60 border border-slate-700/80 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-cyan-400" />
                    <span>나만의 효과음 직접 합성하기</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => { synthTone(waveType, freqStart, freqEnd, duration); setSoundStatus(`커스텀: ${waveType}`); }}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    <span>내 효과음 들어보기</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                  <div className="space-y-1">
                    <label className="text-slate-300 font-semibold block">파형 (osc.type)</label>
                    <select value={waveType} onChange={(e) => setWaveType(e.target.value as WaveType)} className="w-full p-2 rounded-xl bg-slate-900 border border-slate-700 text-cyan-300 font-mono text-sm">
                      <option value="square">square (사각파)</option>
                      <option value="triangle">triangle (삼각파)</option>
                      <option value="sawtooth">sawtooth (톱니파)</option>
                      <option value="sine">sine (사인파)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="text-slate-300">시작 주파수</span>
                      <span className="font-mono text-cyan-400">{freqStart} Hz</span>
                    </div>
                    <input type="range" min="110" max="1200" step="10" value={freqStart} onChange={(e) => setFreqStart(parseInt(e.target.value, 10))} className="w-full accent-cyan-400 cursor-pointer" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="text-slate-300">끝 주파수</span>
                      <span className="font-mono text-amber-400">{freqEnd} Hz</span>
                    </div>
                    <input type="range" min="110" max="1600" step="10" value={freqEnd} onChange={(e) => setFreqEnd(parseInt(e.target.value, 10))} className="w-full accent-amber-400 cursor-pointer" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="text-slate-300">길이 (초)</span>
                      <span className="font-mono text-emerald-400">{duration.toFixed(2)} s</span>
                    </div>
                    <input type="range" min="0.05" max="0.45" step="0.05" value={duration} onChange={(e) => setDuration(parseFloat(e.target.value))} className="w-full accent-emerald-400 cursor-pointer" />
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
                js/sound.js 모듈을 만들어 내 게임에 생생한 효과음을 달아보세요!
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
                <span>이전: 2단계 8비트 신시사이저</span>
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
                  <h4 className="text-base font-bold text-white">🎹 오실레이터</h4>
                  <span className="text-sm font-mono text-slate-400 block">OscillatorNode</span>
                  <p className="text-sm text-slate-300">지정한 파형(사각파·삼각파)과 주파수(Hz)대로 전자음을 생성하는 기본 음원 노드.</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-800/90 border border-slate-700/80 space-y-2">
                  <h4 className="text-base font-bold text-white">🎚️ 게인 노드</h4>
                  <span className="text-sm font-mono text-slate-400 block">GainNode</span>
                  <p className="text-sm text-slate-300">오디오 신호의 음량을 시간에 따라 제어하여 깔끔한 페이드아웃을 만드는 노드.</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <CheckSquare className="w-5 h-5 text-emerald-600" />
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">자가 점검 체크리스트</h3>
                    <p className="text-sm text-slate-500">오늘 배운 6가지 8비트 사운드 엔진 실습을 모두 완료했는지 점검해 보세요.</p>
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
                  '1. Stage 2 신시사이저에서 4가지 파형(square, triangle, sawtooth, sine)의 음색 차이를 들어보았나요?',
                  '2. js/sound.js 모듈을 만들고 playJump, playCoin, playHit을 구현했나요?',
                  '3. 점프할 때, 코인을 먹을 때, 장애물에 닿을 때 각각 다른 효과음이 나는지 확인했나요?',
                  '4. 화면의 사운드 ON/OFF 토글 버튼이 정상 동작하는지 테스트했나요?',
                  '5. 브라우저 자동재생 정책 때문에 첫 클릭/키입력 후 resume()이 필요한 이유를 이해했나요?',
                  '6. @SPEC.md에 5강 완료 및 js/sound.js 모듈을 기록했나요?'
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
                    <h4 className="text-base font-bold text-emerald-300">5강 완주! 귀가 즐거운 8비트 오락실 사운드 완성 🎉</h4>
                    <p className="text-sm text-slate-300">이제 6강에서 Kilo Debug 모드로 버그를 잡고 시즌 1 점프런 MVP를 완성해 봅시다!</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-sm text-emerald-300 font-semibold block">다음 학습 코스 잠금 해제</span>
                    <p className="text-sm text-white font-bold">6강: Kilo Debug 모드 &amp; 점프런 MVP 완성</p>
                  </div>
                  <a href="/materials/game-ai/lessons/06-debug-mvp/index.html" className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer">
                    <span>6강 시작하기</span>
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
          <span>5강 · Web Audio 8비트 사운드 엔진</span>
        </div>
      </footer>
    </div>
  );
};

export default GameLesson05;
