import React, { useState, useEffect } from 'react';
import {
  Gamepad2,
  Rocket,
  Target,
  Sparkles,
  BookOpen,
  Globe,
  Presentation,
  ShieldCheck,
  AlertTriangle,
  Copy,
  Check,
  Search,
  FileText,
  FolderTree,
  CheckSquare,
  CheckCircle2,
  CircleDashed,
  Award,
  ArrowRight,
  ArrowLeft,
  ArrowUp
} from 'lucide-react';
import { useGameToolMode, ToolModeSwitcher, toCodexBadge, toCodexPrompt } from '../ToolModeSwitcher';

type StageId = 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'all';

export const GameLesson12: React.FC = () => {
  const [activeStage, setActiveStage] = useState<StageId>('stage1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useGameToolMode();
  const [checklist, setChecklist] = useState<boolean[]>([false, false, false, false, false, false]);

  const [ghUser, setGhUser] = useState<string>('junior-dev');
  const [ghRepo, setGhRepo] = useState<string>('my-arcade-game');
  const [gameTitle, setGameTitle] = useState<string>('네온 아케이드 퀘스트');
  const [gameDesc, setGameDesc] = useState<string>('3단계 보스와 콤보 랭킹이 있는 나만의 HTML5 액션 게임!');
  const [qaPassed, setQaPassed] = useState<boolean>(false);

  useEffect(() => {
    const saved = localStorage.getItem('game_lesson_12_checklist');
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
    localStorage.setItem('game_lesson_12_checklist', JSON.stringify(next));
    if (next.every(Boolean)) {
      localStorage.setItem('game_lesson_12_completed', 'true');
    } else {
      localStorage.removeItem('game_lesson_12_completed');
    }
  };

  const deployUrl = `https://${ghUser.trim() || 'junior-dev'}.github.io/${ghRepo.trim() || 'my-arcade-game'}/`;
  const readmeText = `# ${gameTitle.trim() || '네온 아케이드 퀘스트'}

> ${gameDesc.trim() || '나만의 HTML5 액션 게임'}

## 플레이 링크
- **바로 플레이하기**: ${deployUrl}

## 조작법
| 키 / 버튼 | 동작 |
| --- | --- |
| ← / → | 좌우 이동 |
| Space / JUMP | 점프 |
| Z / FIRE | 공격 (3단 부채꼴 샷 지원) |
| P | 일시정지 |

## 주요 기능
- 60FPS RequestAnimationFrame 게임 루프 & AABB 충돌 판정
- Web Audio API 8비트 효과음 엔진
- 상태 머신(FSM) 몬스터 & 3단계 거대 보스 레이드
- 콤보 배수 시스템 & LocalStorage Top 5 명예의 전당`;

  const checkedCount = checklist.filter(Boolean).length;
  const progressPct = Math.round((checkedCount / 6) * 100);

  const quests = [
    {
      id: 'q1',
      badge: 'QUEST 01',
      badgeCls: 'bg-indigo-100 text-indigo-700',
      title: '배포 전 상대 경로 & 콘솔 에러 최종 검사',
      prompt: `@index.html @SPEC.md 와 전체 js 폴더를 점검해서 GitHub Pages 배포 준비 검사를 해줘.

[Goal]
GitHub Pages 하위 경로(https://아이디.github.io/저장소명/)에서도 모든 파일이 404 에러 없이 로드되도록 정리

[Condition]
1. index.html의 script, link, 이미지 경로가 모두 './' 상대 경로인지 확인하고, '/'로 시작하는 경로가 있으면 './'로 수정해줘.
2. 불필요한 console.log 디버그 출력이나 주석 처리된 옛날 코드가 남아있다면 깔끔히 정리해줘.
3. 수정 후에도 로컬 서버에서 게임이 100% 정상 실행되는지 확인해줘.`
    },
    {
      id: 'q2',
      badge: 'QUEST 02',
      badgeCls: 'bg-cyan-100 text-cyan-700',
      title: '멋진 게임 소개서 README.md 생성하기',
      prompt: `@SPEC.md 를 바탕으로 프로젝트 루트에 README.md 파일을 멋지게 작성해줘.

[Include]
1. 게임 제목과 한 줄 소개 (세계관 테마 설명 포함)
2. 플레이 방법 및 키보드/모바일 터치 조작법 표
3. 내가 구현한 핵심 기능 5가지 (물리 엔진, 8비트 사운드, 몬스터 FSM, 3단계 보스, 콤보 & Top 5 랭킹)
4. 프로젝트 폴더 구조 설명 (js/config.js, js/boss.js, js/ui.js 등)`
    },
    {
      id: 'q3',
      badge: 'QUEST 03',
      badgeCls: 'bg-amber-100 text-amber-700',
      title: '.gitignore 생성 & GitHub 업로드 명령 안내',
      prompt: `GitHub에 내 게임 프로젝트를 깔끔하게 올릴 수 있도록 준비해줘.

[Condition]
1. .DS_Store, Thumbs.db, .vscode/ 등 불필요한 운영체제·에디터 임시 파일을 제외하는 .gitignore 파일을 만들어줘.
2. VS Code 터미널에서 실행할 git init, git add, git commit, git push 순서와 명령어를 초보자 눈높이로 단계별 안내해줘.`
    },
    {
      id: 'q4',
      badge: 'QUEST 04',
      badgeCls: 'bg-emerald-100 text-emerald-700',
      title: 'GitHub Pages 활성화 & 실제 URL 최종 테스트',
      prompt: `GitHub 저장소의 Settings > Pages 메뉴에서 main 브랜치(root)를 선택해 웹 배포를 켠 뒤,
실제 배포된 URL(https://내아이디.github.io/저장소명/)에서 아래 항목을 최종 테스트하고 문제가 있으면 알려줘.

[QA Check]
1. PC 브라우저와 내 스마트폰 양쪽에서 게임 화면이 잘 열리는지 확인
2. 타이틀 -> 게임 시작 -> 사운드 재생 -> 보스전 -> 게임오버 랭킹 저장까지 1사이클 완주 확인
3. README.md 맨 위에 실제 플레이 URL 링크를 추가해 업데이트해줘.`
    },
    {
      id: 'q5',
      badge: 'QUEST 05',
      badgeCls: 'bg-rose-100 text-rose-700',
      title: '12강 최종 회고 & @SPEC.md 완주 기록',
      prompt: `@SPEC.md 와 @README.md 를 최종 정리해서 12강 완주 기록을 남겨줘.

[Goal]
1. @SPEC.md 맨 아래에 '12강 완료: GitHub Pages 정식 출시 및 데모데이 준비 완료' 마일스톤을 기록해줘.
2. 데모데이 1분 발표 대본(게임 소개 -> 핵심 기술 자랑 -> 앞으로 추가하고 싶은 기능)을 5줄 요약으로 만들어줘.`
    }
  ];

  const checklistItems = [
    '1. index.html의 모든 파일 경로가 ./ 상대 경로로 정리되었나요?',
    '2. 게임 제목, 조작법, 핵심 기능을 담은 README.md 파일을 완성했나요?',
    '3. 내 GitHub 저장소에 소스코드를 업로드(Push)하고 GitHub Pages를 켰나요?',
    '4. 실제 웹 주소(github.io)로 접속했을 때 PC와 모바일 모두 잘 실행되나요?',
    '5. 친구나 가족에게 내 게임 링크를 공유하고 플레이 피드백을 받아보았나요?',
    '6. @SPEC.md에 12강 최종 출시 완료를 기록하고 데모데이 발표를 마쳤나요?'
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
              <span className="text-sm font-bold text-slate-900 truncate">12강: 세상에 내 게임 출시하기: 배포 &amp; 데모데이</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200" role="tablist">
            {[
              { id: 'stage1', num: 1, label: '미션 & 원리' },
              { id: 'stage2', num: 2, label: '출시 준비 실습' },
              { id: 'stage3', num: 3, label: '실전 Kilo 퀘스트' },
              { id: 'stage4', num: 4, label: '최종 수료' }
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
        <button type="button" onClick={() => switchStage('stage4')} className={`px-2.5 py-1 rounded-lg text-sm font-bold whitespace-nowrap ${activeStage === 'stage4' ? 'text-indigo-700 bg-indigo-50' : 'text-slate-600'}`}>4. 수료</button>
        <button type="button" onClick={() => switchStage('all')} className={`px-2 py-1 rounded-lg text-sm font-bold whitespace-nowrap ${activeStage === 'all' ? 'text-indigo-700 bg-indigo-50' : 'text-slate-500'}`}>전체</button>
      </nav>

      {/* 단일 컨테이너 본문 */}
      <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-10 flex-1">
        {/* STAGE 1 */}
        {isVisible('stage1') && (
          <section className="space-y-6">
            <article className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-emerald-950 text-white p-6 sm:p-8 shadow-xl relative overflow-hidden">
              <div className="relative z-10 space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-sm font-bold">
                  <Rocket className="w-4 h-4" />
                  <span>12강 (최종강) · README.md 작성 &amp; GitHub Pages 웹 배포</span>
                </div>
                <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold leading-tight">
                  세상에 내 게임 출시하기:<br />
                  <span className="text-emerald-300">배포 &amp; 데모데이</span>
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                  드디어 대망의 마지막 시간입니다! 내 컴퓨터 안에서만 돌아가던 아케이드 게임을
                  <strong className="text-white"> GitHub Pages</strong>로 전 세계 누구나 접속할 수 있는 진짜 웹 링크로 출시하고,
                  친구들 앞에서 내 게임을 자랑하는 <strong className="text-emerald-300">데모데이</strong>를 열어 봅시다!
                </p>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <Target className="w-5 h-5" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">오늘의 도전 목표 3가지</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-sm font-bold">목표 01</span>
                  <h4 className="text-base font-bold text-slate-900">게임 소개서(README.md)</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">게임 제목, 조작법, 세계관과 내가 구현한 핵심 기능을 깔끔한 마크다운 문서로 정리합니다.</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-100 text-cyan-700 text-sm font-bold">목표 02</span>
                  <h4 className="text-base font-bold text-slate-900">GitHub Pages 웹 배포</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">상대 경로(<span className="font-mono font-bold">./</span>)를 점검하고 GitHub Pages로 무료 인터넷 주소를 발급받습니다.</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-sm font-bold">목표 03</span>
                  <h4 className="text-base font-bold text-slate-900">출시 QA &amp; 데모데이</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">실제 스마트폰·PC 링크로 접속해 동작을 검증하고, 친구들과 함께 플레이하며 수료합니다.</p>
                </div>
              </div>
            </article>

            <article className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">게임 출시 &amp; 배포 핵심 원리 3가지</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                  <div className="flex items-center gap-2 text-indigo-800 font-bold text-base">
                    <BookOpen className="w-5 h-5 shrink-0" />
                    <span>게임 상자 표지 (README)</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">마트 진열대의 게임 패키지 앞면처럼, 저장소에 들어온 사람이 가장 먼저 읽는 게임 안내서이자 자랑 페이지예요.</p>
                </div>
                <div className="p-4 rounded-xl bg-cyan-50/70 border border-cyan-200 space-y-2">
                  <div className="flex items-center gap-2 text-cyan-800 font-bold text-base">
                    <Globe className="w-5 h-5 shrink-0" />
                    <span>24시간 열린 웹 서점</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">내 컴퓨터가 꺼져도 GitHub Pages 서버가 HTML·CSS·JS 파일을 대신 보관하고 있어서, 링크만 누르면 누구나 언제든 실행할 수 있어요.</p>
                </div>
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-base">
                    <Presentation className="w-5 h-5 shrink-0" />
                    <span>인디 개발자 데모데이</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">1분 발표로 내가 만든 보스 패턴과 콤보 시스템을 소개하고, 친구들의 피드백을 받아 다음 버전을 꿈꾸는 자리예요.</p>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-900 text-slate-200 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-sm leading-relaxed">
                  <strong className="text-white">개발자 원칙:</strong> GitHub Pages 주소는 <span className="font-mono text-emerald-300">https://아이디.github.io/저장소이름/</span> 처럼 하위 폴더에서 시작합니다.
                  따라서 <span className="font-mono text-rose-300">/js/main.js</span> 대신 반드시 현재 폴더 기준인 <span className="font-mono text-emerald-300">./js/main.js</span> 상대 경로를 써야 파일이 깨지지 않습니다!
                </p>
              </div>
            </article>

            <div className="flex items-center justify-end pt-2">
              <button type="button" onClick={() => switchStage('stage2')} className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer">
                <span>다음: 2단계 출시 준비 실습</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* STAGE 2 */}
        {isVisible('stage2') && (
          <section className="space-y-6">
            <article className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <Rocket className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">출시 준비 스튜디오 (배포 URL &amp; README.md 생성기)</h3>
                    <p className="text-sm text-slate-500">내 GitHub 아이디와 게임 제목을 입력하면 배포 링크와 README.md 초안이 실시간으로 완성됩니다.</p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-sm font-bold ${qaPassed ? 'bg-emerald-100 text-emerald-800 font-extrabold' : 'bg-slate-100 text-slate-700'}`}>
                  {qaPassed ? 'QA 상태: 출시 준비 완료! 🚀' : 'QA 상태: 점검 대기'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <label className="space-y-1.5">
                  <span className="text-sm font-bold text-slate-700 block">GitHub 아이디</span>
                  <input type="text" value={ghUser} onChange={(e) => setGhUser(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </label>
                <label className="space-y-1.5">
                  <span className="text-sm font-bold text-slate-700 block">저장소 이름 (Repository)</span>
                  <input type="text" value={ghRepo} onChange={(e) => setGhRepo(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </label>
                <label className="space-y-1.5">
                  <span className="text-sm font-bold text-slate-700 block">내 게임 제목</span>
                  <input type="text" value={gameTitle} onChange={(e) => setGameTitle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </label>
                <label className="space-y-1.5">
                  <span className="text-sm font-bold text-slate-700 block">한 줄 소개</span>
                  <input type="text" value={gameDesc} onChange={(e) => setGameDesc(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </label>
              </div>

              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <span className="text-sm font-bold text-indigo-700 block">예상 GitHub Pages 플레이 주소</span>
                  <p className="text-sm sm:text-base font-mono font-extrabold text-slate-900 break-all">{deployUrl}</p>
                </div>
                <button type="button" onClick={() => setQaPassed(true)} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer">
                  출시 점검 실행
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  '1. 상대 경로(./js/, ./assets/) 검사',
                  '2. 클릭 후 Web Audio 사운드 활성화',
                  '3. 모바일 터치 & 반응형 레이아웃',
                  '4. README.md & @SPEC.md 최신화'
                ].map((label, idx) => (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-xl border text-sm flex items-center gap-2 ${
                      qaPassed ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-bold' : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    {qaPassed ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <CircleDashed className="w-4 h-4 text-slate-400 shrink-0" />}
                    <span>{qaPassed ? `${label} 통과!` : label}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-800">README.md 자동 생성 미리보기</span>
                  <button
                    type="button"
                    onClick={() => copyPrompt('readme', readmeText)}
                    className={`px-3.5 py-1.5 rounded-xl text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer ${
                      copiedId === 'readme' ? 'bg-emerald-600' : 'bg-slate-900 hover:bg-slate-800'
                    }`}
                  >
                    {copiedId === 'readme' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedId === 'readme' ? '복사됨! ✨' : 'README 복사'}</span>
                  </button>
                </div>
                <pre className="bg-slate-900 text-slate-100 p-4 rounded-xl font-mono text-sm leading-relaxed overflow-x-auto whitespace-pre-wrap">{readmeText}</pre>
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
                <h4 className="text-base font-bold text-amber-900">Step 0 · 배포 전 상대 경로(./) 확인 필수!</h4>
                <p className="text-sm text-amber-800 leading-relaxed">
                  내 컴퓨터(<span className="font-mono font-bold">localhost</span>)에서는 잘 열리던 게임이 GitHub Pages에 올리면 하얀 화면만 나올 때가 있습니다.
                  대부분 <span className="font-mono font-bold">src="/js/main.js"</span>처럼 맨 앞에 슬래시(<span className="font-mono font-bold">/</span>)가 붙어 있기 때문입니다.
                  반드시 <span className="font-mono font-bold">./js/main.js</span> 상대 경로로 고친 뒤 업로드하세요!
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
                <span>이전: 2단계 출시 준비 실습</span>
              </button>
              <button type="button" onClick={() => switchStage('stage4')} className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer">
                <span>다음: 4단계 최종 수료</span>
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
                      <Globe className="w-4 h-4 text-indigo-600 shrink-0" />
                      <h4 className="text-base font-bold text-slate-900">정적 웹 호스팅</h4>
                    </div>
                    <span className="text-sm font-mono text-slate-400 block pl-6">Static Web Hosting (GitHub Pages)</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">🧸 <strong>어린이 비유:</strong> 내 HTML·JS 파일을 24시간 열어두는 무료 인터넷 전시장에 진열하는 거예요.</p>
                  <p className="text-sm text-slate-600 leading-relaxed">🎓 <strong>공식 정의:</strong> 별도 백엔드 서버 없이 HTML·CSS·JS 정적 파일을 인터넷 URL로 즉시 서비스하는 호스팅 방식입니다.</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-cyan-600 shrink-0" />
                      <h4 className="text-base font-bold text-slate-900">리드미 문서</h4>
                    </div>
                    <span className="text-sm font-mono text-slate-400 block pl-6">README.md</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">🧸 <strong>어린이 비유:</strong> 새 장난감 상자를 열면 가장 먼저 보이는 사용 설명서이자 소개 표지예요.</p>
                  <p className="text-sm text-slate-600 leading-relaxed">🎓 <strong>공식 정의:</strong> 프로젝트의 목적, 실행 방법, 조작법, 기술 스택을 마크다운 문법으로 정리한 대표 안내 문서입니다.</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <FolderTree className="w-4 h-4 text-amber-600 shrink-0" />
                      <h4 className="text-base font-bold text-slate-900">상대 경로</h4>
                    </div>
                    <span className="text-sm font-mono text-slate-400 block pl-6">Relative Path (./)</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">🧸 <strong>어린이 비유:</strong> 지구 전체 주소 대신 &quot;지금 내가 서 있는 방 바로 옆 문&quot;으로 길을 알려주는 방법이에요.</p>
                  <p className="text-sm text-slate-600 leading-relaxed">🎓 <strong>공식 정의:</strong> 현재 문서의 위치를 기준으로 다른 파일이나 폴더를 찾아가는 경로 표기법입니다.</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Rocket className="w-4 h-4 text-emerald-600 shrink-0" />
                      <h4 className="text-base font-bold text-slate-900">프로덕션 배포</h4>
                    </div>
                    <span className="text-sm font-mono text-slate-400 block pl-6">Production Deployment &amp; QA</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">🧸 <strong>어린이 비유:</strong> 연습실에서만 만들던 작품을 실제 무대에 올리고 마지막으로 리허설하는 거예요.</p>
                  <p className="text-sm text-slate-600 leading-relaxed">🎓 <strong>공식 정의:</strong> 개발 환경의 코드를 실제 사용자가 접속하는 공개 환경에 반영하고 품질(QA)을 검증하는 최종 단계입니다.</p>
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
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">12강 최종 수료 자가 점검 체크리스트</h3>
                    <p className="text-sm text-slate-500">6가지 항목을 모두 완료하면 12강 전체 과정 최종 수료 배지가 열립니다.</p>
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
                    <h4 className="text-base font-bold text-emerald-300">12강 전체 완주! 나만의 웹 아케이드 게임 출시 축하합니다 🏆</h4>
                    <p className="text-sm text-slate-300">설계(Architect)부터 구현(Code), 디버깅(Debug), 회귀 테스트, 웹 배포까지 해낸 멋진 주니어 게임 개발자입니다!</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-sm text-emerald-300 font-semibold block">VS Code + Kilo 12강 전체 과정 수료</span>
                    <p className="text-sm text-white font-bold">나만의 웹 아케이드 게임 만들기 마스터 달성!</p>
                  </div>
                  <a href="/materials/game-ai/index.html" className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer">
                    <span>로드맵 홈으로 돌아가기</span>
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
          <span>12강 · 배포 &amp; 데모데이</span>
        </div>
      </footer>
    </div>
  );
};

export default GameLesson12;
