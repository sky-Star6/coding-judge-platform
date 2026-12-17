/**
 * AICE Associate 교육과정 공통 코어 스크립트
 * - 12단계 커리큘럼 메타데이터 & 진도율 관리 (localStorage)
 * - 원클릭 코드 복사, 단원 이동 드롭다운, 자가 점검 체크리스트, 미니 퀴즈 채점
 */
(function (window) {
  'use strict';

  const STORAGE_PREFIX = 'aice_associate_';

  // GitHub 연동 시 아래 값만 채우면 모든 "Colab에서 바로 열기" 버튼이 자동 연결됩니다.
  // 예: 'username/repo-name'
  const GITHUB_REPO = '';
  const GITHUB_BRANCH = 'main';

  const AICE_STEPS = [
    {
      num: 1,
      id: 'step01',
      part: 1,
      partName: 'Part 1. 환경 & 데이터 기초',
      title: '작업환경 세팅 & 시험 안내',
      desc: 'AICE Associate 14문항 구조, Google Colab 시작, AI 자동완성 끄기, 필수 단축키',
      file: 'step01.html',
      notebook: 'notebooks/01_setup.ipynb',
      ready: true
    },
    {
      num: 2,
      id: 'step02',
      part: 1,
      partName: 'Part 1. 환경 & 데이터 기초',
      title: '데이터 획득',
      desc: 'NumPy 배열, Pandas DataFrame 기초, CSV/Excel 불러오기 및 저장하기',
      file: 'step02.html',
      notebook: 'notebooks/02_data_load.ipynb',
      ready: false
    },
    {
      num: 3,
      id: 'step03',
      part: 1,
      partName: 'Part 1. 환경 & 데이터 기초',
      title: '데이터 구조 확인',
      desc: 'head/tail, shape, info, describe, dtypes, value_counts로 데이터 진단하기',
      file: 'step03.html',
      notebook: 'notebooks/03_data_structure.ipynb',
      ready: false
    },
    {
      num: 4,
      id: 'step04',
      part: 1,
      partName: 'Part 1. 환경 & 데이터 기초',
      title: '기초 데이터 다루기',
      desc: '컬럼 선택, loc/iloc 인덱싱, 조건 필터링, 컬럼 추가·수정·삭제 및 정렬',
      file: 'step04.html',
      notebook: 'notebooks/04_basic_handling.ipynb',
      ready: false
    },
    {
      num: 5,
      id: 'step05',
      part: 2,
      partName: 'Part 2. 데이터 분석 & 전처리',
      title: '데이터 이해 (EDA & 시각화)',
      desc: 'groupby 집계, 상관계수(corr), Matplotlib·Seaborn 핵심 그래프 6종',
      file: 'step05.html',
      notebook: 'notebooks/05_eda_viz.ipynb',
      ready: false
    },
    {
      num: 6,
      id: 'step06',
      part: 2,
      partName: 'Part 2. 데이터 분석 & 전처리',
      title: '데이터 전처리',
      desc: '결측치(dropna/fillna), 이상치(IQR), 인코딩(get_dummies), 스케일링(Scaler)',
      file: 'step06.html',
      notebook: 'notebooks/06_preprocessing.ipynb',
      ready: false
    },
    {
      num: 7,
      id: 'step07',
      part: 3,
      partName: 'Part 3. AI 모델링 핵심',
      title: 'AI 모델링 개념',
      desc: 'AI/ML/DL 구조, Feature(X)·Target(y) 분리, train_test_split, 과적합 이해',
      file: 'step07.html',
      notebook: 'notebooks/07_modeling_concept.ipynb',
      ready: false
    },
    {
      num: 8,
      id: 'step08',
      part: 3,
      partName: 'Part 3. AI 모델링 핵심',
      title: '지도학습 (분류 & 회귀)',
      desc: 'DecisionTree, RandomForest, XGBoost, LightGBM 학습과 분류·회귀 평가지표',
      file: 'step08.html',
      notebook: 'notebooks/08_supervised_ml.ipynb',
      ready: false
    },
    {
      num: 9,
      id: 'step09',
      part: 3,
      partName: 'Part 3. AI 모델링 핵심',
      title: '비지도학습',
      desc: 'K-Means 군집화, 엘보우(Elbow) 기법, PCA 차원 축소 개념과 시각화',
      file: 'step09.html',
      notebook: 'notebooks/09_unsupervised.ipynb',
      ready: false
    },
    {
      num: 10,
      id: 'step10',
      part: 3,
      partName: 'Part 3. AI 모델링 핵심',
      title: '모델 성능 향상 & 딥러닝',
      desc: 'GridSearchCV, 교차검증, Keras Sequential·Dense·Dropout·EarlyStopping',
      file: 'step10.html',
      notebook: 'notebooks/10_tuning_dl.ipynb',
      ready: false
    },
    {
      num: 11,
      id: 'step11',
      part: 4,
      partName: 'Part 4. 실전 사례 & 모의고사',
      title: 'AI 사례 실습 (End-to-End)',
      desc: '분류(고객 이탈 예측) & 회귀(가격·시간 예측) 전체 파이프라인 실전 완주',
      file: 'step11.html',
      notebook: 'notebooks/11_case_study.ipynb',
      ready: false
    },
    {
      num: 12,
      id: 'step12',
      part: 4,
      partName: 'Part 4. 실전 사례 & 모의고사',
      title: 'AICE 실전 모의고사 (14문항)',
      desc: '실제 시험과 동일한 1~14번 패턴 90분 실전 테스트 + 결과값 자가 채점',
      file: 'step12.html',
      notebook: 'notebooks/12_mock_exam.ipynb',
      ready: false
    }
  ];

  const AICE_MOCKS = [
    {
      id: 'mock01',
      badge: '이진 분류 · 14문항',
      title: '실전 모의고사 1회: 통신사 고객 이탈 예측',
      desc: '결측치 처리 + 원-핫 인코딩 + RandomForest/XGBoost + Keras 이진 분류 풀세트',
      time: '90분',
      reviewSteps: [2, 5, 6, 8, 10],
      ready: false
    },
    {
      id: 'mock02',
      badge: '회귀 예측 · 14문항',
      title: '실전 모의고사 2회: 배달 소요 시간 예측',
      desc: '이상치 제거 + StandardScaler + 회귀 모델 RMSE 비교 + Keras 회귀 모델링',
      time: '90분',
      reviewSteps: [3, 4, 6, 8, 10],
      ready: false
    },
    {
      id: 'mock03',
      badge: '다중 분류 · 14문항',
      title: '실전 모의고사 3회: 고객 등급 분류 예측',
      desc: 'LabelEncoder + Stratify 분할 + F1-Score 평가 + Softmax 딥러닝 종합 테스트',
      time: '90분',
      reviewSteps: [5, 6, 7, 8, 10],
      ready: false
    }
  ];

  function isStepCompleted(stepId) {
    return localStorage.getItem(STORAGE_PREFIX + stepId + '_completed') === 'true';
  }

  function getStepChecklistState(stepId) {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + stepId + '_checklist');
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function getOverallProgress() {
    let completed = 0;
    AICE_STEPS.forEach(function (step) {
      if (isStepCompleted(step.id)) completed++;
    });
    const total = AICE_STEPS.length;
    return {
      completed: completed,
      total: total,
      percent: Math.round((completed / total) * 100)
    };
  }

  function getColabUrl(notebookRelPath) {
    if (GITHUB_REPO) {
      return (
        'https://colab.research.google.com/github/' +
        GITHUB_REPO +
        '/blob/' +
        GITHUB_BRANCH +
        '/materials/cert/aice-associate/' +
        notebookRelPath
      );
    }
    return 'https://colab.research.google.com/';
  }

  function copyCodeText(btn, targetId) {
    const el = document.getElementById(targetId);
    if (!el) return;
    const text = el.innerText || el.textContent || '';
    const onSuccess = function () {
      const origHtml = btn.getAttribute('data-orig-html') || btn.innerHTML;
      btn.setAttribute('data-orig-html', origHtml);
      btn.innerHTML =
        '<i data-lucide="check" class="w-4 h-4 text-emerald-500"></i><span class="text-emerald-600 font-bold">복사됨!</span>';
      if (window.lucide) window.lucide.createIcons();
      setTimeout(function () {
        btn.innerHTML = origHtml;
        if (window.lucide) window.lucide.createIcons();
      }, 1800);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onSuccess).catch(function () {
        fallbackCopy(text, onSuccess);
      });
    } else {
      fallbackCopy(text, onSuccess);
    }
  }

  function fallbackCopy(text, cb) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      if (cb) cb();
    } catch (e) {}
    document.body.removeChild(ta);
  }

  function initChecklist(stepId) {
    const checkboxes = document.querySelectorAll('.aice-check-input');
    if (!checkboxes.length) return;

    const saved = getStepChecklistState(stepId);
    checkboxes.forEach(function (cb) {
      if (saved[cb.id]) cb.checked = true;
    });

    function updateUI() {
      let checkedCount = 0;
      const state = {};
      checkboxes.forEach(function (cb) {
        state[cb.id] = cb.checked;
        if (cb.checked) checkedCount++;
      });

      const total = checkboxes.length;
      const pct = Math.round((checkedCount / total) * 100);
      localStorage.setItem(STORAGE_PREFIX + stepId + '_checklist', JSON.stringify(state));

      const counterEl = document.getElementById('checklist-counter');
      if (counterEl) {
        counterEl.textContent = checkedCount + ' / ' + total + ' (' + pct + '%)';
      }
      const barEl = document.getElementById('checklist-progress-bar');
      if (barEl) {
        barEl.style.width = pct + '%';
      }

      const completionCard = document.getElementById('completion-card');
      if (checkedCount === total && total > 0) {
        localStorage.setItem(STORAGE_PREFIX + stepId + '_completed', 'true');
        if (completionCard) completionCard.classList.remove('hidden');
      } else {
        localStorage.removeItem(STORAGE_PREFIX + stepId + '_completed');
        if (completionCard) completionCard.classList.add('hidden');
      }
    }

    checkboxes.forEach(function (cb) {
      cb.addEventListener('change', updateUI);
    });
    updateUI();
  }

  function renderStepDropdown(containerId, currentStepId) {
    const menu = document.getElementById(containerId);
    if (!menu) return;

    let html = '';
    AICE_STEPS.forEach(function (step) {
      const done = isStepCompleted(step.id);
      const isCurrent = step.id === currentStepId;
      const numLabel = 'STEP ' + String(step.num).padStart(2, '0');
      if (step.ready) {
        html +=
          '<a href="' +
          step.file +
          '" class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors ' +
          (isCurrent
            ? 'bg-emerald-50 text-emerald-800 font-bold'
            : 'text-slate-700 hover:bg-slate-100 font-medium') +
          '">' +
          '<span class="truncate">' +
          numLabel +
          '. ' +
          step.title +
          '</span>' +
          (done
            ? '<span class="shrink-0 text-emerald-600 font-bold text-sm">완료</span>'
            : '') +
          '</a>';
      } else {
        html +=
          '<div class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm text-slate-400 cursor-not-allowed">' +
          '<span class="truncate">' +
          numLabel +
          '. ' +
          step.title +
          '</span>' +
          '<span class="shrink-0 text-sm">예정</span>' +
          '</div>';
      }
    });
    menu.innerHTML = html;
  }

  window.AICECore = {
    STEPS: AICE_STEPS,
    MOCKS: AICE_MOCKS,
    GITHUB_REPO: GITHUB_REPO,
    isStepCompleted: isStepCompleted,
    getOverallProgress: getOverallProgress,
    getColabUrl: getColabUrl,
    copyCodeText: copyCodeText,
    initChecklist: initChecklist,
    renderStepDropdown: renderStepDropdown
  };
})(window);
