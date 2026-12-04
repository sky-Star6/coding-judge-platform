/**
 * ==============================================================================
 * Wanted Montage Office AI Core Engine & Course Manager
 * - 6-Lecture Roadmap Sequential Gate & Checklist Synchronization
 * - Kilo Code <-> Codex CLI 2-Version Tool Mode Switcher
 * - Shared Stage Switcher & Prompt Copy Utilities
 * ==============================================================================
 */

// ------------------------------------------------------------------------------
// 1. 6강 오피스 AI 실무 트랙 메타데이터 & 잠금 관리
// ------------------------------------------------------------------------------
window.OfficeCourseManager = {
  TOTAL_LESSONS: 6,
  LESSON_META: [
    { id: 1, folder: '01-mcp-setup', title: '1강: 에이전트 & 오피스 MCP 첫 연결' },
    { id: 2, folder: '02-data-cleaning', title: '2강: 더러운 CSV 데이터 청소하기' },
    { id: 3, folder: '03-data-charts', title: '3강: 숫자로 말하기: 분석 & 차트 뽑기' },
    { id: 4, folder: '04-excel-mcp', title: '4강: 엑셀(.xlsx) 자동 작성 & 수정' },
    { id: 5, folder: '05-ppt-mcp', title: '5강: PPT(.pptx) 생성 & 심폐소생술' },
    { id: 6, folder: '06-report-showcase', title: '6강: 원클릭 실무 보고서 쇼케이스' }
  ],

  isLessonCompleted(num) {
    try {
      const numStr = num < 10 ? `0${num}` : `${num}`;
      return localStorage.getItem(`office_lesson_${numStr}_completed`) === 'true';
    } catch (e) {
      return false;
    }
  },

  isLessonUnlocked(num) {
    if (num <= 1) return true;
    return this.isLessonCompleted(num - 1);
  },

  getCompletedCount() {
    let count = 0;
    for (let i = 1; i <= this.TOTAL_LESSONS; i++) {
      if (this.isLessonCompleted(i)) count++;
    }
    return count;
  },

  renderHomeRoadmap() {
    const completedCount = this.getCompletedCount();
    const pct = Math.round((completedCount / this.TOTAL_LESSONS) * 100);

    const progressCountEl = document.getElementById('home-progress-count');
    const progressBarEl = document.getElementById('home-progress-bar');
    if (progressCountEl) progressCountEl.textContent = `${completedCount} / ${this.TOTAL_LESSONS}강 완료 (${pct}%)`;
    if (progressBarEl) progressBarEl.style.width = `${pct}%`;

    for (let i = 1; i <= this.TOTAL_LESSONS; i++) {
      const meta = this.LESSON_META[i - 1];
      const cardEl = document.getElementById(`lesson-card-${i}`);
      const badgeEl = document.getElementById(`lesson-badge-${i}`);
      const actionEl = document.getElementById(`lesson-action-${i}`);
      if (!cardEl) continue;

      const completed = this.isLessonCompleted(i);
      const unlocked = this.isLessonUnlocked(i);

      if (completed) {
        cardEl.className = 'rounded-2xl p-6 flex flex-col justify-between transition-all bg-white border-2 border-emerald-400 shadow-sm hover:shadow-md';
        if (badgeEl) {
          badgeEl.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-sm font-bold bg-emerald-100 text-emerald-700 border border-emerald-200';
          badgeEl.innerHTML = `<svg class="w-4 h-4 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6L9 17l-5-5"/></svg><span>완료</span>`;
        }
        if (actionEl) {
          actionEl.innerHTML = `<a href="./lessons/${meta.folder}/index.html" class="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors shadow-sm"><span>다시 학습하기</span><svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg></a>`;
        }
      } else if (unlocked) {
        cardEl.className = 'rounded-2xl p-6 flex flex-col justify-between transition-all bg-white border-2 border-indigo-400 shadow-md hover:shadow-lg';
        if (badgeEl) {
          badgeEl.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-sm font-bold bg-indigo-100 text-indigo-700 border border-indigo-200';
          badgeEl.innerHTML = `<svg class="w-4 h-4 text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="5 3 19 12 5 21 5 3"/></svg><span>도전 가능</span>`;
        }
        if (actionEl) {
          actionEl.innerHTML = `<a href="./lessons/${meta.folder}/index.html" class="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-colors shadow-sm"><span>${i}강 시작하기</span><svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg></a>`;
        }
      } else {
        cardEl.className = 'rounded-2xl p-6 flex flex-col justify-between transition-all bg-slate-50/70 border border-slate-200 opacity-85 shadow-none';
        if (badgeEl) {
          badgeEl.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-sm font-bold bg-slate-100 text-slate-500 border border-slate-200';
          badgeEl.innerHTML = `<svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg><span>잠김</span>`;
        }
        if (actionEl) {
          const prevNum = i - 1;
          actionEl.innerHTML = `<button type="button" disabled class="w-full py-2.5 px-4 rounded-xl bg-slate-100 text-slate-500 font-medium text-sm cursor-not-allowed border border-slate-200 flex items-center justify-center gap-1.5"><svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg><span>${prevNum}강을 완료하면 열립니다</span></button>`;
        }
      }
    }
  },

  unlockAllForPreview() {
    for (let i = 1; i <= this.TOTAL_LESSONS; i++) {
      const numStr = i < 10 ? `0${i}` : `${i}`;
      try {
        localStorage.setItem(`office_lesson_${numStr}_completed`, 'true');
      } catch (e) {}
    }
    this.renderHomeRoadmap();
  },

  resetProgress() {
    for (let i = 1; i <= this.TOTAL_LESSONS; i++) {
      const numStr = i < 10 ? `0${i}` : `${i}`;
      try {
        localStorage.removeItem(`office_lesson_${numStr}_completed`);
        localStorage.removeItem(`office_lesson_${numStr}_checklist`);
      } catch (e) {}
    }
    this.renderHomeRoadmap();
  }
};

// ------------------------------------------------------------------------------
// 2. AI 도구 모드 관리자 (Kilo Code <-> Codex CLI 2모드 스위처)
// ------------------------------------------------------------------------------
window.OfficeToolModeManager = {
  STORAGE_KEY: 'office_ai_tool_mode',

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
    text = text.replace(/Kilo Architect/g, 'Codex 설계(Plan)');
    text = text.replace(/Kilo Ask/g, 'Codex 질문(Ask)');
    text = text.replace(/Kilo Code 모드/g, 'Codex 실행 모드');
    text = text.replace(/Kilo Debug 모드/g, 'Codex 디버깅');
    text = text.replace(/Kilo에게/g, 'Codex에게');
    text = text.replace(/Kilo가/g, 'Codex가');
    text = text.replace(/Kilo로/g, 'Codex CLI로');
    text = text.replace(/Kilo/g, 'Codex');
    text = text.replace(/\.kilorules/g, 'AGENTS.md');
    text = text.replace(/\.kilo\/kilo\.json/g, '.codex/config.toml');
    text = text.replace(/kilo\.jsonc/g, 'config.toml');
    text = text.replace(/@([A-Za-z0-9_.\-/]+)/g, '$1');
    return text;
  },

  applyTextSwap(rootEl, isCodex) {
    if (!rootEl) return;
    if (!this._textNodeMap) this._textNodeMap = new WeakMap();
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) {
      const parent = n.parentElement;
      if (!parent) continue;
      if (
        parent.closest('#office-tool-mode-switcher') ||
        parent.closest('[role="group"][aria-label="AI 도구 선택"]') ||
        parent.closest('[id^="prompt-text-"]') ||
        parent.hasAttribute('data-kilo-badge') ||
        parent.closest('[data-no-swap]')
      ) {
        continue;
      }
      if (parent.tagName === 'SCRIPT' || parent.tagName === 'STYLE') continue;
      nodes.push(n);
    }
    nodes.forEach((textNode) => {
      if (!this._textNodeMap.has(textNode)) {
        const raw = textNode.nodeValue;
        if (!raw || !/Kilo|kilorules|kilo\.json|@[A-Za-z0-9_]/i.test(raw)) return;
        this._textNodeMap.set(textNode, raw);
      }
      const orig = this._textNodeMap.get(textNode);
      textNode.nodeValue = isCodex ? this.toCodexText(orig) : orig;
    });
  },

  toCodexPrompt(kiloText, modeLabel) {
    let text = String(kiloText || '');
    text = text.replace(/\[Mode:\s*Ask\]/gi, '[Codex 질문/분석 - 파일은 수정하지 말고 분석 결과만 설명해 줘]');
    text = text.replace(/\[Mode:\s*Architect\]/gi, '[Codex 설계/계획 - 아직 파일을 생성/수정하지 말고 계획만 작성해 줘]');
    text = text.replace(/\[Mode:\s*Code\]/gi, '[Codex 실행 요청]');
    text = text.replace(/\[Mode:\s*Debug\]/gi, '[Codex 디버깅 요청]');
    text = this.toCodexText(text);

    const isReadOnly = modeLabel && (modeLabel.includes('Ask') || modeLabel.includes('Architect'));
    if (isReadOnly && !text.includes('수정하지 말고')) {
      text = '[Codex CLI 안내: 아직 파일을 수정하지 말고 분석·설계만 답변해 주세요]\n\n' + text;
    }
    return text;
  },

  ensureStage3Switcher() {
    const stage3 = document.getElementById('stage-content-3');
    if (!stage3 || document.getElementById('office-tool-mode-switcher')) return;

    const bar = document.createElement('div');
    bar.id = 'office-tool-mode-switcher';
    bar.className = 'rounded-2xl bg-white border-2 border-indigo-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4';
    bar.innerHTML = `
      <div class="space-y-1">
        <div class="flex items-center gap-2">
          <span class="text-sm font-extrabold text-indigo-700">AI 오피스 도구 선택</span>
          <span id="tool-mode-pill" class="px-2.5 py-0.5 rounded-full text-sm font-bold bg-violet-100 text-violet-700">Kilo Code</span>
        </div>
        <p id="tool-mode-desc" class="text-sm text-slate-600">VS Code 확장 프로그램 <strong>Kilo Code</strong> 채팅창(@파일 태그) 기준 프롬프트를 보여줍니다.</p>
      </div>
      <div class="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0" role="group" aria-label="AI 도구 선택">
        <button type="button" id="btn-mode-kilo" onclick="OfficeToolModeManager.setMode('kilo')" class="px-3.5 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer bg-white text-violet-700 shadow-sm">
          🟣 Kilo Code
        </button>
        <button type="button" id="btn-mode-codex" onclick="OfficeToolModeManager.setMode('codex')" class="px-3.5 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer text-slate-600 hover:text-slate-900">
          🟢 Codex CLI
        </button>
      </div>
    `;
    stage3.insertBefore(bar, stage3.firstChild);
  },

  applyLessonStages(mode) {
    const isCodex = mode === 'codex';
    const stage3 = document.getElementById('stage-content-3');
    if (stage3) {
      this.ensureStage3Switcher();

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

      this.applyTextSwap(stage3, isCodex);

      const badgeMap = {
        'Ask 모드': '질문/분석 (수정 금지)',
        'Architect 모드': '설계/계획 (Plan)',
        'Code 모드': '실행/작성 (Edit)',
        'Debug 모드': '디버깅 (Debug)'
      };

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
    }

    const stage4 = document.getElementById('stage-content-4');
    if (stage4) {
      this.applyTextSwap(stage4, isCodex);
    }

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

    const homeMain = document.getElementById('main-content');
    if (homeMain) {
      this.applyTextSwap(homeMain, isCodex);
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
    this.applyLessonStages(mode);
  }
};

// ------------------------------------------------------------------------------
// 3. 공통 스테이지 전환, 프롬프트 복사, 6개 자가 점검 체크리스트 엔진
// ------------------------------------------------------------------------------
window.switchStage = function(stage) {
  const stageIds = ['stage1', 'stage2', 'stage3', 'stage4'];
  const contentIds = {
    stage1: 'stage-content-1',
    stage2: 'stage-content-2',
    stage3: 'stage-content-3',
    stage4: 'stage-content-4'
  };

  if (stage === 'all') {
    stageIds.forEach((id) => {
      const el = document.getElementById(contentIds[id]);
      if (el) el.classList.remove('hidden');
    });
  } else {
    stageIds.forEach((id) => {
      const el = document.getElementById(contentIds[id]);
      if (el) el.classList.toggle('hidden', id !== stage);
    });
  }

  const allTabIds = [...stageIds, 'all'];
  allTabIds.forEach((id) => {
    const btn = document.getElementById(`btn-${id}`);
    if (btn) {
      const active = id === stage;
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      if (id === 'all') {
        btn.className = active
          ? 'px-3 py-1.5 rounded-lg text-sm font-bold bg-white text-indigo-700 shadow-sm transition-all cursor-pointer ml-1'
          : 'px-3 py-1.5 rounded-lg text-sm font-bold text-slate-500 hover:text-slate-800 transition-all cursor-pointer ml-1';
      } else {
        btn.className = active
          ? 'px-3.5 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all bg-white text-indigo-700 shadow-sm cursor-pointer'
          : 'px-3.5 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all text-slate-600 hover:text-slate-900 hover:bg-white/50 cursor-pointer';
        const badge = btn.querySelector('span:first-child');
        if (badge) {
          badge.className = active
            ? 'w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-sm font-bold'
            : 'w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-sm font-bold';
        }
      }
    }

    const mBtn = document.getElementById(`m-btn-${id}`);
    if (mBtn) {
      const active = id === stage;
      mBtn.className = active
        ? 'm-step-btn px-3 py-1.5 rounded-lg text-sm font-bold bg-indigo-600 text-white shrink-0'
        : 'm-step-btn px-3 py-1.5 rounded-lg text-sm font-medium text-slate-600 bg-slate-100 shrink-0';
    }
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.copyPromptText = function(btn, targetId) {
  const target = document.getElementById(targetId);
  if (!target) return;
  const text = target.textContent || '';
  navigator.clipboard.writeText(text).then(() => {
    const origHtml = btn.innerHTML;
    btn.innerHTML = '<span>복사됨! ✨</span>';
    btn.classList.add('bg-emerald-600', 'text-white', 'border-emerald-600');
    setTimeout(() => {
      btn.innerHTML = origHtml;
      btn.classList.remove('bg-emerald-600', 'text-white', 'border-emerald-600');
    }, 1800);
  }).catch(() => {});
};

window.initOfficeChecklist = function(lessonNum) {
  const numStr = lessonNum < 10 ? `0${lessonNum}` : `${lessonNum}`;
  const storageKey = `office_lesson_${numStr}_checklist`;
  const completedKey = `office_lesson_${numStr}_completed`;

  const checkboxes = document.querySelectorAll('.office-checklist-item');
  if (!checkboxes.length) return;

  const counterEl = document.getElementById('checklist-counter');
  const progressBarEl = document.getElementById('checklist-progress-bar');
  const completionCard = document.getElementById('completion-card');

  let savedState = [];
  try {
    savedState = JSON.parse(localStorage.getItem(storageKey) || '[]');
  } catch (e) {
    savedState = [];
  }

  checkboxes.forEach((cb, idx) => {
    if (savedState[idx]) cb.checked = true;
  });

  function updateUI() {
    const total = checkboxes.length;
    let checkedCount = 0;
    const state = [];
    checkboxes.forEach((cb) => {
      state.push(cb.checked);
      if (cb.checked) checkedCount++;
    });

    const pct = Math.round((checkedCount / total) * 100);
    if (counterEl) counterEl.textContent = `${checkedCount} / ${total} (${pct}%)`;
    if (progressBarEl) progressBarEl.style.width = `${pct}%`;

    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      if (checkedCount === total) {
        localStorage.setItem(completedKey, 'true');
      } else {
        localStorage.removeItem(completedKey);
      }
    } catch (e) {}

    if (completionCard) {
      if (checkedCount === total) {
        completionCard.classList.remove('hidden');
      } else {
        completionCard.classList.add('hidden');
      }
    }
  }

  checkboxes.forEach((cb) => {
    cb.addEventListener('change', updateUI);
  });

  updateUI();
};

document.addEventListener('DOMContentLoaded', () => {
  if (window.OfficeToolModeManager) {
    window.OfficeToolModeManager.applyAll();
  }
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
});
