/**
 * ==============================================================================
 * Wanted Montage Game AI Core Engine & Course Manager
 * - 8-Bit Retro Web Audio Synthesizer (No external sound files, 100% Code)
 * - 12-Lecture Roadmap Sequential Gate & Checklist Synchronization
 * ==============================================================================
 */

// ------------------------------------------------------------------------------
// 1. 8-Bit 레트로 사운드 신시사이저 (Web Audio API 기반 순수 코드 음향 엔진)
// ------------------------------------------------------------------------------
const RetroAudio = {
  ctx: null,
  enabled: true,

  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  },

  playBounce(freq = 440) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const now = this.ctx.currentTime;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.8, now + 0.08);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.09);
    } catch (_) {}
  },

  playLaser() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const now = this.ctx.currentTime;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.12);
    } catch (_) {}
  },

  playCoin() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      [987.77, 1318.51].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const start = now + (idx * 0.07);

        osc.type = 'square';
        osc.frequency.setValueAtTime(f, start);

        gain.gain.setValueAtTime(0.12, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.15);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(start);
        osc.stop(start + 0.15);
      });
    } catch (_) {}
  },

  playPowerup() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const notes = [330, 392, 659, 523, 587, 784];
      notes.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const start = now + (idx * 0.05);

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, start);

        gain.gain.setValueAtTime(0.15, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.08);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(start);
        osc.stop(start + 0.08);
      });
    } catch (_) {}
  }
};

// ------------------------------------------------------------------------------
// 2. 12강 커리큘럼 메타데이터 (Game AI Metadata)
// ------------------------------------------------------------------------------
const GAME_LESSON_METADATA = {
  1: { id: 'game_01', folder: '01-game-loop', title: '1강: VS Code + Kilo 세팅 & 60FPS 게임 루프' },
  2: { id: 'game_02', folder: '02-kilo-architect', title: '2강: 코딩 전에 설계도부터! Kilo Architect & 모듈 분리' },
  3: { id: 'game_03', folder: '03-physics-movement', title: '3강: 손끝에 감기는 조작감: 가속도·마찰력 & 중력 점프' },
  4: { id: 'game_04', folder: '04-aabb-particles', title: '4강: 벽 뚫기 금지 & 타격감: AABB 충돌과 파티클' },
  5: { id: 'game_05', folder: '05-retro-audio', title: '5강: 귀가 즐거운 오락실: Web Audio 8비트 사운드 엔진' },
  6: { id: 'game_06', folder: '06-debug-mvp', title: '6강: Kilo Debug 모드 & 점프런 MVP 완성' },
  7: { id: 'game_07', folder: '07-monster-fsm', title: '7강: 생각하는 몬스터: 상태 머신(FSM) 적군 AI' },
  8: { id: 'game_08', folder: '08-vision-pathfinding', title: '8강: 벽 뒤는 안 보여! 시야 판정 & A* 길찾기 AI' },
  9: { id: 'game_09', folder: '09-boss-regression', title: '9강: 거대 보스 레이드: 3단계 패턴 & 회귀 테스트' },
  10: { id: 'game_10', folder: '10-arcade-ranking', title: '10강: 오락실 완성도 200%: UI/UX, 콤보 & 최고 점수 랭킹' },
  11: { id: 'game_11', folder: '11-custom-refactor', title: '11강: 나만의 게임으로 개조하기: 테마 커스터마이징 & 리팩토링' },
  12: { id: 'game_12', folder: '12-deploy-demoday', title: '12강: 세상에 내 게임 출시하기: 배포 & 데모데이' }
};

// ------------------------------------------------------------------------------
// 3. 12강 로드맵 과정 홈 관리자 (Game Course Home Manager)
// ------------------------------------------------------------------------------
const GameCourseHomeManager = {
  async init() {
    const totalLessons = 12;
    const progressMap = {};
    let completedCount = 0;

    // 1. 로컬 스토리지로부터 오프라인/비로그인 진도 우선 복원
    let prevDone = true; // 1강은 항상 오픈
    for (let i = 1; i <= totalLessons; i++) {
      const numStr = i < 10 ? `0${i}` : `${i}`;
      const isDone = localStorage.getItem(`game_lesson_${numStr}_completed`) === 'true';
      const isAccessible = (i === 1) ? true : (isDone || prevDone);
      progressMap[i] = { isDone, isAccessible };
      if (isDone) completedCount++;
      prevDone = isDone;
    }

    // 2. 홈 화면 상단 진행률 바 갱신
    const barEl = document.getElementById('game-home-progress-bar');
    const textEl = document.getElementById('game-home-progress-text');
    if (barEl && textEl) {
      const pct = Math.round((completedCount / totalLessons) * 100);
      barEl.style.width = `${pct}%`;
      textEl.textContent = `${completedCount} / ${totalLessons}강 완주 (${pct}%)`;
    }

    // 3. 카드 상태 DOM 갱신
    GameCourseHomeManager.syncCards(progressMap);
  },

  syncCards(progressMap) {
    for (let i = 1; i <= 12; i++) {
      const numStr = i < 10 ? `0${i}` : `${i}`;
      const cardEl = document.getElementById(`card-game-lesson-${numStr}`);
      const badgeEl = document.getElementById(`badge-game-lesson-${numStr}`);
      const actionEl = document.getElementById(`action-game-lesson-${numStr}`);
      const meta = GAME_LESSON_METADATA[i];
      const state = progressMap[i] || { isDone: false, isAccessible: (i === 1) };

      if (!cardEl || !meta) continue;

      if (state.isDone) {
        cardEl.className = 'rounded-2xl p-6 flex flex-col justify-between transition-all bg-white border-2 border-emerald-300 shadow-sm hover:shadow-md';
        if (badgeEl) {
          badgeEl.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200';
          badgeEl.innerHTML = `<svg class="w-3 h-3 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg><span>완료됨</span>`;
        }
        if (actionEl) {
          actionEl.innerHTML = `<a href="./lessons/${meta.folder}/index.html" class="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs transition-colors shadow-sm"><span>${i}강 복습하기</span><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg></a>`;
        }
      } else if (state.isAccessible) {
        cardEl.className = 'rounded-2xl p-6 flex flex-col justify-between transition-all bg-white border-2 border-violet-300 shadow-sm hover:shadow-md hover:border-violet-500';
        if (badgeEl) {
          badgeEl.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-violet-50 text-violet-700 border border-violet-200';
          badgeEl.innerHTML = `<svg class="w-3 h-3 text-violet-600 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg><span>도전 가능</span>`;
        }
        if (actionEl) {
          actionEl.innerHTML = `<a href="./lessons/${meta.folder}/index.html" class="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-semibold text-xs transition-colors shadow-sm shadow-violet-200"><span>${i}강 플레이하기</span><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg></a>`;
        }
      } else {
        cardEl.className = 'rounded-2xl p-6 flex flex-col justify-between transition-all bg-slate-50/70 border border-slate-200 opacity-80 shadow-none';
        if (badgeEl) {
          badgeEl.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-400 border border-slate-200';
          badgeEl.innerHTML = `<svg class="w-3 h-3 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg><span>잠김</span>`;
        }
        if (actionEl) {
          const prevNum = i - 1;
          actionEl.innerHTML = `<button type="button" disabled class="w-full py-2.5 px-4 rounded-xl bg-slate-100 text-slate-400 font-medium text-xs cursor-not-allowed border border-slate-200 flex items-center justify-center gap-1.5"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg><span>${prevNum}강을 완료하면 열립니다</span></button>`;
        }
      }
    }
  }
};

// ------------------------------------------------------------------------------
// 4. 전역 게임 강좌 완료 헬퍼
// ------------------------------------------------------------------------------
window.syncGameLessonCompletion = async function(lessonId) {
  if (!lessonId) return;
  const numMatch = String(lessonId).match(/(\d+)/);
  if (!numMatch) return;
  const num = parseInt(numMatch[1], 10);
  const numStr = num < 10 ? `0${num}` : `${num}`;
  const key = `game_lesson_${numStr}`;

  try {
    localStorage.setItem(`${key}_completed`, 'true');
  } catch (e) {}
};

// ------------------------------------------------------------------------------
// 5. AI 도구 모드 관리자 (Kilo Code <-> Codex CLI 2모드 스위처)
// ------------------------------------------------------------------------------
window.GameToolModeManager = {
  STORAGE_KEY: 'game_ai_tool_mode',

  getMode() {
    try {
      const saved = localStorage.getItem(this.STORAGE_KEY);
      return saved === 'codex' ? 'codex' : 'kilo';
    } catch (e) {
      return 'kilo';
    }
  },

  setMode(mode) {
    const next = mode === 'codex' ? 'codex' : 'kilo';
    try {
      localStorage.setItem(this.STORAGE_KEY, next);
    } catch (e) {}
    this.applyAll();
  },

  toCodexText(kiloText) {
    let text = String(kiloText || '');
    text = text.replace(/VS CODE \+ KILO/g, 'VS CODE + CODEX CLI');
    text = text.replace(/VS Code \+ Kilo Code/g, 'VS Code + Codex CLI');
    text = text.replace(/VS Code \+ Kilo/g, 'VS Code + Codex CLI');
    text = text.replace(/VS Code와 Kilo Code를/g, 'VS Code와 Codex CLI를');
    text = text.replace(/Kilo Code 채팅창/g, 'Codex CLI 터미널');
    text = text.replace(/Kilo Code/g, 'Codex CLI');
    text = text.replace(/Kilo AI/g, 'Codex CLI');
    text = text.replace(/Kilo 4대 모드 지휘/g, 'Codex CLI 터미널 지휘');
    text = text.replace(/Kilo Ask·Code 모드/g, 'Codex 질문·구현 지시');
    text = text.replace(/Kilo Architect/g, 'Codex 설계(Plan)');
    text = text.replace(/Kilo Debug 모드/g, 'Codex 디버깅');
    text = text.replace(/Kilo의 Architect·Code·Debug 모드를/g, 'Codex CLI의 분석·설계·구현·디버깅 지시를');
    text = text.replace(/Kilo 모드를 Architect로 바꾸고/g, 'Codex에게 "수정 없이 설계만 작성" 조건을 붙여');
    text = text.replace(/Kilo에게/g, 'Codex에게');
    text = text.replace(/Kilo가/g, 'Codex가');
    text = text.replace(/Kilo로/g, 'Codex CLI로');
    text = text.replace(/Kilo/g, 'Codex');
    text = text.replace(/#KiloCode/g, '#CodexCLI');
    text = text.replace(/#Architect모드/g, '#설계모드');
    text = text.replace(/\.kilorules/g, 'AGENTS.md');
    text = text.replace(/Restore Checkpoint/g, 'Git 되돌리기(git checkout -- .)');
    text = text.replace(/@([A-Za-z0-9_.\-/]+)/g, '$1');
    return text;
  },

  applyTextSwap(rootEl, selector, isCodex) {
    if (!rootEl) return;
    if (!this._textNodeMap) this._textNodeMap = new WeakMap();
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) {
      const parent = n.parentElement;
      if (!parent) continue;
      if (parent.closest('#game-tool-mode-switcher') || parent.closest('[role="group"][aria-label="AI 도구 선택"]') || parent.closest('[id^="prompt-text-"]') || parent.hasAttribute('data-kilo-badge')) continue;
      if (parent.tagName === 'SCRIPT' || parent.tagName === 'STYLE') continue;
      nodes.push(n);
    }
    nodes.forEach((textNode) => {
      if (!this._textNodeMap.has(textNode)) {
        const raw = textNode.nodeValue;
        if (!raw || !/Kilo|kilorules|@[A-Za-z0-9_]|Architect모드|Restore Checkpoint/i.test(raw)) return;
        this._textNodeMap.set(textNode, raw);
      }
      const orig = this._textNodeMap.get(textNode);
      textNode.nodeValue = isCodex ? this.toCodexText(orig) : orig;
    });
  },

  toCodexPrompt(kiloText, modeLabel) {
    let text = String(kiloText || '');
    text = text.replace(/\[Mode:\s*Ask\]/gi, '[Codex 질문/분석 - 코드는 수정하지 말고 설명만 답변해 줘]');
    text = text.replace(/\[Mode:\s*Architect\]/gi, '[Codex 설계/계획 - 아직 코드는 수정하지 말고 설계안만 작성해 줘]');
    text = text.replace(/\[Mode:\s*Code\]/gi, '[Codex 코드 구현 요청]');
    text = text.replace(/\[Mode:\s*Debug\]/gi, '[Codex 디버깅 요청]');
    text = this.toCodexText(text);

    const isReadOnly = modeLabel && (modeLabel.includes('Ask') || modeLabel.includes('Architect'));
    if (isReadOnly && !text.includes('코드는 수정하지 말고')) {
      text = '[Codex CLI 안내: 아직 코드는 수정하지 말고 설명·설계만 답변해 주세요]\n\n' + text;
    }
    return text;
  },

  ensureStage3Switcher() {
    const stage3 = document.getElementById('stage-content-3');
    if (!stage3 || document.getElementById('game-tool-mode-switcher')) return;

    const bar = document.createElement('div');
    bar.id = 'game-tool-mode-switcher';
    bar.className = 'rounded-2xl bg-white border-2 border-indigo-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4';
    bar.innerHTML = `
      <div class="space-y-1">
        <div class="flex items-center gap-2">
          <span class="text-sm font-extrabold text-indigo-700">AI 코딩 도구 선택</span>
          <span id="tool-mode-pill" class="px-2.5 py-0.5 rounded-full text-sm font-bold bg-violet-100 text-violet-700">Kilo Code</span>
        </div>
        <p id="tool-mode-desc" class="text-sm text-slate-600">VS Code 확장 프로그램 <strong>Kilo Code</strong> 채팅창(@파일 태그) 기준 프롬프트를 보여줍니다.</p>
      </div>
      <div class="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0" role="group" aria-label="AI 도구 선택">
        <button type="button" id="btn-mode-kilo" onclick="GameToolModeManager.setMode('kilo')" class="px-3.5 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer bg-white text-violet-700 shadow-sm">
          🟣 Kilo Code
        </button>
        <button type="button" id="btn-mode-codex" onclick="GameToolModeManager.setMode('codex')" class="px-3.5 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer text-slate-600 hover:text-slate-900">
          🟢 Codex CLI
        </button>
      </div>
    `;
    stage3.insertBefore(bar, stage3.firstChild);
  },

  applyLessonStage3(mode) {
    const stage3 = document.getElementById('stage-content-3');
    if (!stage3) return;
    this.ensureStage3Switcher();

    const isCodex = mode === 'codex';
    const kiloBtn = document.getElementById('btn-mode-kilo');
    const codexBtn = document.getElementById('btn-mode-codex');
    const pill = document.getElementById('tool-mode-pill');
    const desc = document.getElementById('tool-mode-desc');

    if (kiloBtn) {
      kiloBtn.className = !isCodex
        ? 'px-3.5 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer bg-white text-violet-700 shadow-sm'
        : 'px-3.5 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer text-slate-600 hover:text-slate-900';
    }
    if (codexBtn) {
      codexBtn.className = isCodex
        ? 'px-3.5 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer bg-white text-emerald-700 shadow-sm'
        : 'px-3.5 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer text-slate-600 hover:text-slate-900';
    }
    if (pill) {
      pill.textContent = isCodex ? 'Codex CLI' : 'Kilo Code';
      pill.className = isCodex
        ? 'px-2.5 py-0.5 rounded-full text-sm font-bold bg-emerald-100 text-emerald-700'
        : 'px-2.5 py-0.5 rounded-full text-sm font-bold bg-violet-100 text-violet-700';
    }
    if (desc) {
      desc.innerHTML = isCodex
        ? 'VS Code 터미널에서 <span class="font-mono font-bold text-emerald-700">codex</span> 를 실행해 붙여넣는 터미널 에이전트 기준 프롬프트를 보여줍니다.'
        : 'VS Code 확장 프로그램 <strong>Kilo Code</strong> 채팅창(@파일 태그) 기준 프롬프트를 보여줍니다.';
    }

    // 전용 블록 토글 (data-kilo-only / data-codex-only)
    document.querySelectorAll('[data-kilo-only]').forEach((el) => {
      el.classList.toggle('hidden', isCodex);
    });
    document.querySelectorAll('[data-codex-only]').forEach((el) => {
      el.classList.toggle('hidden', !isCodex);
    });

    // 퀘스트 카드 내 모드 배지, 제목, 프롬프트 본문 전환
    const badgeMap = {
      'Ask 모드': '질문/분석 (수정 금지)',
      'Architect 모드': '설계/계획 (Plan)',
      'Code 모드': '코드 구현 (Edit)',
      'Debug 모드': '디버깅 (Debug)',
      '복구 훈련': 'Git 되돌리기'
    };

    // Stage 3 상단 안내, STEP 0, 퀘스트 제목 등 텍스트 일괄 동기화
    this.applyTextSwap(stage3, 'h3, h4, p, span:not([data-kilo-badge])', isCodex);

    stage3.querySelectorAll('article').forEach((card) => {
      let cardModeLabel = '';
      card.querySelectorAll('span').forEach((sp) => {
        if (!sp.dataset.kiloBadge) {
          const txt = sp.textContent.trim();
          if (badgeMap[txt]) sp.dataset.kiloBadge = txt;
        }
        if (sp.dataset.kiloBadge) {
          cardModeLabel = sp.dataset.kiloBadge;
          sp.textContent = isCodex ? badgeMap[sp.dataset.kiloBadge] : sp.dataset.kiloBadge;
        }
      });

      card.querySelectorAll('[id^="prompt-text-"]').forEach((pre) => {
        if (!pre.dataset.kiloText) {
          pre.dataset.kiloText = pre.textContent;
        }
        pre.textContent = isCodex
          ? this.toCodexPrompt(pre.dataset.kiloText, cardModeLabel)
          : pre.dataset.kiloText;
      });
    });

    // Stage 4 체크리스트 내 도구명도 동기화
    const stage4 = document.getElementById('stage-content-4');
    if (stage4) {
      this.applyTextSwap(stage4, 'label span, label span span', isCodex);
    }

    // 상단 GNB 탭 라벨 업데이트
    const stage3TabText = document.querySelector('#btn-stage3 span:last-child');
    if (stage3TabText) {
      stage3TabText.textContent = isCodex ? '실전 Codex 퀘스트' : '실전 Kilo 퀘스트';
    }
  },

  applyHome(mode) {
    const isCodex = mode === 'codex';
    const kiloBtn = document.getElementById('home-btn-mode-kilo');
    const codexBtn = document.getElementById('home-btn-mode-codex');
    const badge = document.getElementById('home-tool-badge');
    if (kiloBtn) {
      kiloBtn.className = !isCodex
        ? 'px-3.5 py-1.5 rounded-lg text-sm font-bold bg-white text-violet-700 shadow-sm cursor-pointer transition-all'
        : 'px-3.5 py-1.5 rounded-lg text-sm font-bold text-slate-600 hover:text-slate-900 cursor-pointer transition-all';
    }
    if (codexBtn) {
      codexBtn.className = isCodex
        ? 'px-3.5 py-1.5 rounded-lg text-sm font-bold bg-white text-emerald-700 shadow-sm cursor-pointer transition-all'
        : 'px-3.5 py-1.5 rounded-lg text-sm font-bold text-slate-600 hover:text-slate-900 cursor-pointer transition-all';
    }
    if (badge) {
      badge.textContent = isCodex ? 'VS CODE + CODEX CLI' : 'VS CODE + KILO';
      badge.className = isCodex
        ? 'text-sm font-mono uppercase font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200'
        : 'text-sm font-mono uppercase font-bold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-700 border border-violet-200';
    }
    // 홈 페이지 히어로 & 12강 카드 내 텍스트도 선택한 도구에 맞게 전환
    const homeMain = document.getElementById('main-content');
    if (homeMain) {
      this.applyTextSwap(homeMain, 'h1 span, h3, h4, p, span', isCodex);
    }
    document.querySelectorAll('[data-kilo-only]').forEach((el) => {
      el.classList.toggle('hidden', isCodex);
    });
    document.querySelectorAll('[data-codex-only]').forEach((el) => {
      el.classList.toggle('hidden', !isCodex);
    });
  },

  applyAll() {
    const mode = this.getMode();
    this.applyHome(mode);
    this.applyLessonStage3(mode);
  }
};

document.addEventListener('DOMContentLoaded', () => {
  if (window.GameToolModeManager) {
    window.GameToolModeManager.applyAll();
  }
});
