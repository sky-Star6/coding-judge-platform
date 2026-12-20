/**
 * AI·코딩 12강 초압축 공통 런타임 (lesson12.js)
 * - 3단계 스위처 (stage1 / stage2 / stage3)
 * - Stage 2 탭형 실전 AI 미션 스위처 (한 번에 카드 1개만 표시)
 * - 원클릭 프롬프트 복사 피드백
 * - Stage 3 OX/2지선다 3문제 스피드 퀴즈 + 완주 축하 & localStorage 잠금 해제
 */
(function () {
  function initIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  window.switchStage = function (stageId) {
    ['stage1', 'stage2', 'stage3'].forEach(function (id) {
      var panel = document.getElementById('stage-content-' + id);
      var btn = document.getElementById('step-btn-' + id);
      var mBtn = document.getElementById('m-step-btn-' + id);
      var active = id === stageId;

      if (panel) panel.classList.toggle('hidden', !active);
      if (btn) {
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        btn.className = active
          ? 'px-3 py-1.5 rounded-lg text-sm font-bold flex items-center gap-1.5 transition-all bg-white text-indigo-700 shadow-sm cursor-pointer'
          : 'px-3 py-1.5 rounded-lg text-sm font-bold flex items-center gap-1.5 transition-all text-slate-600 hover:text-slate-900 hover:bg-white/80 cursor-pointer';
        var badge = btn.querySelector('.step-num-badge');
        if (badge) {
          badge.className = active
            ? 'step-num-badge w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-sm font-bold shrink-0'
            : 'step-num-badge w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-sm font-bold shrink-0';
        }
      }
      if (mBtn) {
        mBtn.className = active
          ? 'flex-1 py-2 rounded-lg text-center text-sm font-bold bg-indigo-50 text-indigo-700 cursor-pointer'
          : 'flex-1 py-2 rounded-lg text-center text-sm font-bold text-slate-600 cursor-pointer';
      }
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.switchMission = function (index) {
    var tabs = document.querySelectorAll('[data-mission-tab]');
    var cards = document.querySelectorAll('[data-mission-card]');
    tabs.forEach(function (tab) {
      var active = Number(tab.getAttribute('data-mission-tab')) === index;
      tab.className = active
        ? 'px-4 py-2 rounded-xl text-sm font-bold bg-indigo-600 text-white shadow-sm transition-all cursor-pointer'
        : 'px-4 py-2 rounded-xl text-sm font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all cursor-pointer';
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    cards.forEach(function (card) {
      var active = Number(card.getAttribute('data-mission-card')) === index;
      card.classList.toggle('hidden', !active);
    });
    initIcons();
  };

  window.copyPromptText = function (btnEl, targetId) {
    var el = document.getElementById(targetId);
    if (!el || !btnEl) return;
    var text = (el.textContent || '').trim();
    if (!text) return;

    function showCopied() {
      var orig = btnEl.innerHTML;
      btnEl.innerHTML = '<i data-lucide="check" class="w-4 h-4 text-emerald-600"></i><span class="text-emerald-700">복사됨!</span>';
      initIcons();
      setTimeout(function () {
        btnEl.innerHTML = orig;
        initIcons();
      }, 1600);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(showCopied).catch(function () {
        fallbackCopy(text, showCopied);
      });
    } else {
      fallbackCopy(text, showCopied);
    }
  };

  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.className = 'fixed -top-96 opacity-0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    done();
  }

  window.initSpeedQuiz = function (config) {
    var lessonKey = config.lessonKey;
    var questions = config.questions || [];
    var container = document.getElementById('speed-quiz-container');
    if (!container || !questions.length) return;

    var solved = {};
    try {
      var saved = JSON.parse(localStorage.getItem(lessonKey + '_quiz') || '{}');
      if (saved && typeof saved === 'object') solved = saved;
    } catch (e) {}

    function updateProgress() {
      var count = questions.filter(function (_, i) { return solved[i]; }).length;
      var counter = document.getElementById('quiz-counter');
      var bar = document.getElementById('quiz-progress-bar');
      var card = document.getElementById('completion-card');

      if (counter) counter.textContent = count + ' / ' + questions.length + ' 정답';
      if (bar) {
        bar.className = 'h-full bg-gradient-to-r from-emerald-500 to-indigo-600 rounded-full transition-all duration-300 ' +
          (count === 0 ? 'w-0' : count === 1 ? 'w-1/3' : count === 2 ? 'w-2/3' : 'w-full');
      }
      if (count === questions.length) {
        localStorage.setItem(lessonKey + '_completed', 'true');
        if (card) card.classList.remove('hidden');
        var serverLessonId = lessonKey.replace(/^ai_/, '');
        if (!window._aiCompleteSent && /^lesson_\d{2}$/.test(serverLessonId)) {
          window._aiCompleteSent = true;
          fetch('/api/ai/complete-lesson', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ lesson_id: serverLessonId })
          }).catch(function () {});
        }
      } else {
        localStorage.removeItem(lessonKey + '_completed');
        if (card) card.classList.add('hidden');
      }
    }

    function render() {
      container.innerHTML = '';
      questions.forEach(function (item, qIdx) {
        var wrap = document.createElement('div');
        wrap.className = 'p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3';

        var title = document.createElement('p');
        title.className = 'text-base font-bold text-slate-900 leading-snug';
        title.textContent = 'Q' + (qIdx + 1) + '. ' + item.q;
        wrap.appendChild(title);

        var grid = document.createElement('div');
        grid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-2.5';

        var feedback = document.createElement('p');
        feedback.className = solved[qIdx]
          ? 'text-sm font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2'
          : 'text-sm font-semibold hidden';
        if (solved[qIdx]) {
          feedback.textContent = '정답! ' + item.explain;
        }

        item.options.forEach(function (optText, optIdx) {
          var btn = document.createElement('button');
          btn.type = 'button';
          var isCorrectChoice = optIdx === item.answer;
          btn.className = solved[qIdx] && isCorrectChoice
            ? 'px-4 py-2.5 rounded-xl text-sm font-bold border-2 border-emerald-500 bg-emerald-50 text-emerald-800 text-left transition-all cursor-pointer'
            : 'px-4 py-2.5 rounded-xl text-sm font-bold border border-slate-200 bg-white text-slate-700 hover:border-indigo-400 hover:bg-indigo-50/40 text-left transition-all cursor-pointer';
          btn.textContent = optText;
          btn.addEventListener('click', function () {
            if (isCorrectChoice) {
              solved[qIdx] = true;
              localStorage.setItem(lessonKey + '_quiz', JSON.stringify(solved));
              feedback.className = 'text-sm font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2';
              feedback.textContent = '정답! ' + item.explain;
              Array.prototype.forEach.call(grid.children, function (c, ci) {
                c.className = ci === item.answer
                  ? 'px-4 py-2.5 rounded-xl text-sm font-bold border-2 border-emerald-500 bg-emerald-50 text-emerald-800 text-left transition-all cursor-pointer'
                  : 'px-4 py-2.5 rounded-xl text-sm font-bold border border-slate-200 bg-white text-slate-400 text-left transition-all cursor-pointer';
              });
            } else {
              btn.className = 'px-4 py-2.5 rounded-xl text-sm font-bold border-2 border-rose-400 bg-rose-50 text-rose-700 text-left transition-all cursor-pointer';
              feedback.className = 'text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2';
              feedback.textContent = '아쉬워요! 다시 골라보세요.';
            }
            updateProgress();
          });
          grid.appendChild(btn);
        });

        wrap.appendChild(grid);
        wrap.appendChild(feedback);
        container.appendChild(wrap);
      });
      updateProgress();
      initIcons();
    }

    render();
  };

  document.addEventListener('DOMContentLoaded', function () {
    initIcons();
  });
})();
