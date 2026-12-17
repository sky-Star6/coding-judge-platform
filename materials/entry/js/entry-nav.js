/**
 * 엔트리 학습관 공통 GNB 네비게이션 & UI 보정 스크립트 (entry-nav.js)
 * 1. 단원 선택 드롭다운 토글, ESC/외부 클릭 닫기 및 마우스휠 스크롤 지원
 * 2. 좌측 지문 패널-우측 워크스페이스 분할 리사이저 (#drag-splitter)
 * 3. 엔트리 스테이지(실행 화면)-블록 코딩 분할선 고도화 패치 (applyEntryStageSplitterPatch)
 */

(function() {
    /**
     * 1. 단원 선택 드롭다운 초기화
     */
    function initChapterDropdown() {
        var dropdown = document.getElementById('chapter-dropdown');
        var btn = document.getElementById('chapter-dropdown-btn');

        if (dropdown && btn && !dropdown._navInitialized) {
            dropdown._navInitialized = true;
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var isOpen = dropdown.classList.toggle('is-open');
                btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            });

            // 드롭다운 외부 클릭 시 닫기
            document.addEventListener('click', function (e) {
                if (!dropdown.contains(e.target)) {
                    dropdown.classList.remove('is-open');
                    btn.setAttribute('aria-expanded', 'false');
                }
            });

            // ESC 키 입력 시 닫기
            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' || e.key === 'Esc') {
                    dropdown.classList.remove('is-open');
                    btn.setAttribute('aria-expanded', 'false');
                }
            });
        }
    }

    /**
     * 2. 좌측 지문 패널 드래그 리사이저 (#drag-splitter)
     */
    function initLeftPaneSplitter() {
        var splitter = document.getElementById('drag-splitter');
        var leftPane = document.getElementById('left-pane');
        var layout = document.getElementById('main-layout') || document.querySelector('.edu-main-layout');
        var rightPane = document.getElementById('right-pane') || document.querySelector('.edu-right-pane');

        if (!splitter || !leftPane || splitter._splitterInitialized) return;
        splitter._splitterInitialized = true;

        var isDragging = false;

        function startDrag(e) {
            isDragging = true;
            splitter.classList.add('dragging', 'active');
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';
            if (rightPane) {
                rightPane.style.pointerEvents = 'none';
            }
        }

        function doDrag(clientX) {
            if (!isDragging) return;
            var layoutRect = layout ? layout.getBoundingClientRect() : { left: 0, width: window.innerWidth };
            var newWidth = clientX - layoutRect.left;
            var minWidth = 240;
            var maxWidth = Math.min(layoutRect.width - 320, Math.floor(window.innerWidth * 0.75));

            if (newWidth >= minWidth && newWidth <= maxWidth) {
                leftPane.style.width = newWidth + 'px';
                if (window.Entry && Entry.stage && Entry.stage.update) {
                    Entry.stage.update();
                }
            }
        }

        function stopDrag() {
            if (isDragging) {
                isDragging = false;
                splitter.classList.remove('dragging', 'active');
                document.body.style.cursor = '';
                document.body.style.userSelect = '';
                if (rightPane) {
                    rightPane.style.pointerEvents = '';
                }
                window.dispatchEvent(new Event('resize'));
                if (window.Entry && Entry.stage && Entry.stage.update) {
                    Entry.stage.update();
                }
            }
        }

        // 마우스 드래그 이벤트
        splitter.addEventListener('mousedown', startDrag);
        document.addEventListener('mousemove', function(e) {
            if (isDragging) doDrag(e.clientX);
        });
        document.addEventListener('mouseup', stopDrag);

        // 터치 드래그 이벤트 (태블릿/2-in-1 노트북 지원)
        splitter.addEventListener('touchstart', function(e) {
            if (e.touches && e.touches.length === 1) startDrag(e);
        }, { passive: true });
        document.addEventListener('touchmove', function(e) {
            if (isDragging && e.touches && e.touches.length === 1) {
                doDrag(e.touches[0].clientX);
            }
        }, { passive: true });
        document.addEventListener('touchend', stopDrag);
    }

    /**
     * 3. 엔트리 스테이지(실행 화면)와 블록 코딩 영역 사이 분할선 고도화 패치
     */
    function patchEntryStageSplitter() {
        if (!window.Entry) return;

        // 스테이지 기본 크기 설정
        Entry.CANVAS_MIN_WIDTH = 162;
        Entry.CANVAS_DEFAULT_WIDTH = 324;
        Entry.CANVAS_MAX_WIDTH = Math.max(850, Math.floor(window.innerWidth * 0.65));

        // 3-1. PropertyPanel splitter 바인딩 패치
        if (Entry.PropertyPanel && Entry.PropertyPanel.prototype && !Entry.PropertyPanel.prototype._patchedSplitter) {
            Entry.PropertyPanel.prototype._patchedSplitter = true;
            Entry.PropertyPanel.prototype._initializeSplitter = function(splitter) {
                var _this = this;
                splitter.bind('mousedown touchstart', function(e) {
                    e.preventDefault();
                    if (Entry.disposeEvent) {
                        Entry.disposeEvent.notify();
                    }
                    var container = Entry.container;
                    splitter.addClass('enabled');
                    _this._cover.removeClass('entryRemove');
                    _this._cover._isVisible = true;
                    container.splitterEnable = true;
                    document.body.style.userSelect = 'none';

                    var targetContainer = document.getElementById('entry-workspace-target') || document.querySelector('.entryContainer');
                    var rightPane = document.getElementById('right-pane') || document.querySelector('.edu-right-pane');

                    function getClientX(evt) {
                        if (evt.touches && evt.touches.length > 0) {
                            return evt.touches[0].clientX;
                        }
                        if (evt.originalEvent && evt.originalEvent.touches && evt.originalEvent.touches.length > 0) {
                            return evt.originalEvent.touches[0].clientX;
                        }
                        return (evt.clientX !== undefined) ? evt.clientX : (evt.x !== undefined ? evt.x : 0);
                    }

                    function onMove(evt) {
                        if (!container.splitterEnable) return;
                        var containerLeft = targetContainer ? targetContainer.getBoundingClientRect().left : 0;
                        var clientX = getClientX(evt);
                        var relX = clientX - containerLeft;

                        var maxW = Math.min(Entry.CANVAS_MAX_WIDTH, targetContainer ? targetContainer.offsetWidth - 200 : 640);
                        var targetWidth = Math.min(Math.max(relX, 180), maxW);

                        Entry.resizeElement({
                            canvasWidth: targetWidth
                        });
                    }

                    function onUp() {
                        container.splitterEnable = false;
                        splitter.removeClass('enabled');
                        if (_this._cover && _this._cover._isVisible) {
                            _this._cover._isVisible = false;
                            _this._cover.addClass('entryRemove');
                        }
                        document.body.style.userSelect = '';
                        document.removeEventListener('mousemove', onMove);
                        document.removeEventListener('mouseup', onUp);
                        document.removeEventListener('touchmove', onMove);
                        document.removeEventListener('touchend', onUp);
                        $(document).unbind('.container:splitter');
                        window.dispatchEvent(new Event('resize'));
                        if (Entry.stage && Entry.stage.update) {
                            Entry.stage.update();
                        }
                    }

                    document.addEventListener('mousemove', onMove);
                    document.addEventListener('mouseup', onUp);
                    document.addEventListener('touchmove', onMove, { passive: false });
                    document.addEventListener('touchend', onUp);
                });

                // 더블 클릭 시 스테이지 크기 토글 (컴팩트 324px <-> 넓은 모드 560px)
                splitter.bind('dblclick', function() {
                    var curWidth = Entry.engineContainer ? parseInt(Entry.engineContainer.style.width) || 324 : 324;
                    if (curWidth <= 380) {
                        Entry.resizeElement({ canvasWidth: 560 });
                    } else {
                        Entry.resizeElement({ canvasWidth: 324 });
                    }
                    window.dispatchEvent(new Event('resize'));
                    if (Entry.stage && Entry.stage.update) {
                        Entry.stage.update();
                    }
                });

                splitter.attr('title', '드래그하여 실행 화면 크기 조절 (더블 클릭 시 크기 토글)');
            };
        }

        // 3-2. Entry.resizeElement 부드러운 폭 조절 패치
        if (Entry.resizeElement && !Entry._origResizeElement) {
            Entry._origResizeElement = Entry.resizeElement;
            Entry.resizeElement = function(interfaceModel) {
                var mainWorkspace = Entry.getMainWS();
                if (!mainWorkspace) return;
                if (!interfaceModel) interfaceModel = this.interfaceState || {};
                if (Entry.type === 'workspace') {
                    var canvasSize = interfaceModel.canvasWidth;
                    if (!canvasSize) {
                        canvasSize = Entry.CANVAS_DEFAULT_WIDTH || 324;
                    } else if (canvasSize < 160) {
                        canvasSize = 160;
                    } else if (canvasSize > (Entry.CANVAS_MAX_WIDTH || 850)) {
                        canvasSize = Entry.CANVAS_MAX_WIDTH || 850;
                    }
                    interfaceModel.canvasWidth = canvasSize;

                    if (Entry.engine && Entry.engine.view_ && Entry.engine.view_.parentElement) {
                        var engineContainer = Entry.engine.view_.parentElement;
                        engineContainer.style.width = canvasSize + "px";
                        Entry.engine.view_.style.width = (canvasSize - 24) + "px";
                        if (Entry.stage && Entry.stage.canvas && Entry.stage.canvas.canvas) {
                            Entry.stage.canvas.canvas.style.width = (canvasSize - 26) + "px";
                        }
                    }
                    this.interfaceState = interfaceModel;
                    if (Entry.windowResized && Entry.windowResized.notify) {
                        Entry.windowResized.notify();
                    }
                }
            };
        }
    }

    /**
     * 4. 텍스트 드래그 선택(파란 하이라이트) 잔류 방지 패치
     *    - EntryJS의 onMouseDown(preventDefault/stopPropagation) 및 user-select: none 영역 클릭 시
     *      지문이나 블록 입력칸에서 드래그한 파란 선택 영역이 사라지지 않는 브라우저 현상 해결
     */
    function initSelectionClearFix() {
        if (window.__entrySelectionClearBound) return;
        window.__entrySelectionClearBound = true;

        // SVG 블록 내부 라벨 텍스트가 실수로 브라우저 텍스트 선택되지 않도록 방지
        if (!document.getElementById('entry-selection-clear-style')) {
            var st = document.createElement('style');
            st.id = 'entry-selection-clear-style';
            st.textContent = 'svg.entryBoard text, .entryWorkspace svg text, .entryBlockMenu svg text { user-select: none !important; -webkit-user-select: none !important; }';
            (document.head || document.documentElement).appendChild(st);
        }

        document.addEventListener('mousedown', function(e) {
            if (e.button === 2) return; // 우클릭 복사 메뉴는 유지
            var target = e.target;
            var active = document.activeElement;
            if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
                if (target !== active && (!active.contains || !active.contains(target))) {
                    try { active.blur(); } catch (_) {}
                }
            }
            var sel = window.getSelection ? window.getSelection() : null;
            if (sel && !sel.isCollapsed) {
                var isSameInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') && target === active;
                if (!isSameInput) {
                    try { sel.removeAllRanges(); } catch (_) {}
                }
            }
        }, true);
    }

    /**
     * 5. 엔트리 실습(practice*.html) 계정 기반 서버 DB 저장/불러오기 통합 업그레이드
     *    - 기존 localStorage 전용 saveWorkToStorage / loadWorkFromStorage를 서버 계정 DB 연동으로 확장
     *    - 다른 PC/브라우저에서도 로그인 후 [불러오기]로 이어서 작업 가능 + 기존 localStorage 백업 호환 유지
     */
    function initAccountPracticeStorage() {
        if (typeof window.saveWorkToStorage !== 'function' && typeof window.loadWorkFromStorage !== 'function') {
            return;
        }
        if (window.__entryAccountPracticeStorageBound) return;
        window.__entryAccountPracticeStorageBound = true;

        function getPracticeStorageKey() {
            if (typeof window.STORAGE_KEY_PRACTICE === 'string' && window.STORAGE_KEY_PRACTICE) {
                return window.STORAGE_KEY_PRACTICE;
            }
            var m = (window.location.pathname || '').match(/practice(\d+)\.html/i);
            if (m) return 'entry_practice_' + m[1] + '_saved_work';
            var slug = (window.location.pathname || 'entry').replace(/[^a-zA-Z0-9_]/g, '_');
            return 'entry_material_' + slug + '_saved_work';
        }

        function notifyBox(ok, html) {
            if (typeof window.showResult === 'function') {
                window.showResult(ok, html);
            } else {
                alert(html.replace(/<[^>]+>/g, ' '));
            }
        }

        function formatKstTime(utcStr) {
            try {
                if (!utcStr) return new Date().toLocaleString('ko-KR');
                // SQLite CURRENT_TIMESTAMP는 UTC ('YYYY-MM-DD HH:MM:SS')
                var iso = utcStr.indexOf('T') === -1 ? (utcStr.replace(' ', 'T') + 'Z') : utcStr;
                var d = new Date(iso);
                if (!isNaN(d.getTime())) return d.toLocaleString('ko-KR');
            } catch (_) {}
            return utcStr;
        }

        window.saveWorkToStorage = function() {
            try {
                if (typeof Entry === 'undefined' || !Entry.exportProject) {
                    alert('엔트리 워크스페이스가 아직 준비되지 않았습니다.');
                    return;
                }
                if (Entry.engine && Entry.engine.isState && Entry.engine.isState('run')) {
                    Entry.engine.toggleStop();
                }
                var exported = Entry.exportProject();
                if (!exported) {
                    alert('현재 작업 중인 프로젝트 데이터를 내보낼 수 없습니다.');
                    return;
                }
                var key = getPracticeStorageKey();
                var nowStr = new Date().toLocaleString('ko-KR');

                // 1) 로컬 브라우저 백업 (보조)
                try {
                    localStorage.setItem(key, JSON.stringify({ savedAt: nowStr, project: exported }));
                } catch (_) {}

                // 2) 로그인 계정 서버 DB 저장
                var uid = localStorage.getItem('user_id');
                notifyBox(true, '⏳ <strong>계정 서버에 저장하는 중...</strong>');

                fetch('/api/entry/material-practice/save', {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        practice_key: key,
                        user_id: uid ? Number(uid) : null,
                        project_data: JSON.stringify(exported)
                    })
                })
                .then(function(res) { return res.json().then(function(d) { return { status: res.status, data: d }; }); })
                .then(function(resp) {
                    if (resp.data && resp.data.success) {
                        var who = resp.data.nickname ? (' (' + resp.data.nickname + ' 계정)') : '';
                        notifyBox(true, '💾 <strong>계정에 안전하게 저장되었습니다!' + who + '</strong> (저장 시각: ' + nowStr + ')<br>다른 PC에서도 로그인 후 <strong>[불러오기]</strong>를 누르면 이어서 작업할 수 있습니다.');
                        // 창의 실습 최초 저장 시 포인트 지급 (예시 코드 불러오기 미사용 + 블록 2개 이상 조립 시)
                        if (typeof window._awardCreativePracticePoint === 'function') {
                            window._awardCreativePracticePoint(exported);
                        }
                    } else if (resp.status === 401 || (resp.data && resp.data.need_login)) {
                        notifyBox(false, '⚠️ <strong>현재 로그인되어 있지 않아 이 PC 브라우저에만 임시 저장되었습니다.</strong><br>다른 PC에서도 불러오려면 먼저 <a href="/home.html" style="color:#1d4ed8;text-decoration:underline;">로그인</a> 후 다시 <strong>[저장하기]</strong>를 눌러주세요.');
                    } else {
                        notifyBox(false, '⚠️ 서버 저장 중 오류가 발생하여 이 PC에만 임시 저장되었습니다: ' + ((resp.data && resp.data.message) || '알 수 없는 오류'));
                    }
                })
                .catch(function(err) {
                    console.error('계정 저장 통신 오류:', err);
                    notifyBox(false, '⚠️ 서버 연결에 실패하여 이 PC 브라우저에만 임시 저장되었습니다. 잠시 후 다시 시도해 주세요.');
                });
            } catch (e) {
                console.error('작업 저장 실패:', e);
                alert('작업을 저장하는 중 오류가 발생했습니다: ' + e.message);
            }
        };

        window.loadWorkFromStorage = function() {
            var key = getPracticeStorageKey();
            var uid = localStorage.getItem('user_id');
            var qs = '?key=' + encodeURIComponent(key) + (uid ? ('&user_id=' + encodeURIComponent(uid)) : '');

            function applyLoadedProject(projectObj, timeLabel, sourceLabel) {
                if (confirm('이전에 저장한 작업 (' + sourceLabel + timeLabel + ')을 불러오시겠습니까?\n현재 화면의 작업 내용은 저장본으로 교체됩니다.')) {
                    if (Entry.engine && Entry.engine.isState && Entry.engine.isState('run')) {
                        Entry.engine.toggleStop();
                    }
                    if (Entry.clearProject) {
                        Entry.clearProject();
                    }
                    Entry.loadProject(projectObj);
                    notifyBox(true, '📂 <strong>' + sourceLabel + ' 저장본을 성공적으로 불러왔습니다!</strong>' + timeLabel + '<br>이어서 자유롭게 코딩을 완성해 보세요!');
                }
            }

            function tryLocalFallback(extraHint) {
                try {
                    var raw = localStorage.getItem(key);
                    if (raw) {
                        var parsed = JSON.parse(raw);
                        if (parsed && parsed.project) {
                            var t = parsed.savedAt ? (' / 저장 시각: ' + parsed.savedAt) : '';
                            applyLoadedProject(parsed.project, t, '이 PC 브라우저');
                            return;
                        }
                    }
                } catch (_) {}
                notifyBox(false, 'ℹ️ <strong>저장된 작업 내역이 없습니다.</strong><br>코드를 블록으로 조립한 후 상단의 <strong>[저장하기]</strong> 버튼을 먼저 눌러주세요.' + (extraHint || ''));
            }

            fetch('/api/entry/material-practice/load' + qs, { credentials: 'same-origin' })
                .then(function(res) { return res.json().then(function(d) { return { status: res.status, data: d }; }); })
                .then(function(resp) {
                    if (resp.data && resp.data.success && resp.data.found && resp.data.project_data) {
                        var proj = typeof resp.data.project_data === 'string' ? JSON.parse(resp.data.project_data) : resp.data.project_data;
                        var who = resp.data.nickname ? (resp.data.nickname + ' 계정') : '계정 서버';
                        var t = resp.data.updated_at ? (' / 저장 시각: ' + formatKstTime(resp.data.updated_at)) : '';
                        applyLoadedProject(proj, t, who);
                    } else if (resp.status === 401 || (resp.data && resp.data.need_login)) {
                        tryLocalFallback('<br><small>(로그인하면 계정에 저장된 작품을 어느 PC에서나 불러올 수 있습니다.)</small>');
                    } else {
                        tryLocalFallback('');
                    }
                })
                .catch(function(err) {
                    console.error('계정 불러오기 통신 오류:', err);
                    tryLocalFallback('');
                });
        };
    }

    /**
     * 5. 엔트리 기초 학습관 / 창의 실습 포인트 자동 지급 연동
     *    - 기초 학습관(checkMissionBlocks): 채점 통과 시 문제당 최초 1회 1점
     *    - 창의 실습(practice*.html): 직접 조립 후 계정 저장 시 문제당 최초 1회 1점
     *    - [정답 불러오기] 사용 시 포인트 지급 제외 ([처음 상태로] 클릭 시 해제)
     */
    function initEntryPointsIntegration() {
        if (window._entryPointsHooked) return;
        window._entryPointsHooked = true;
        window._entryUsedSolution = false;

        function getCurrentPageInfo() {
            var m = (window.location.pathname || '').match(/\/([^\/?#]+\.html)$/);
            var fileName = m ? m[1] : (window.location.pathname || 'entry_page');
            var rawTitle = (document.title || fileName).replace(/\s*[-|·]\s*마이AI코딩.*$/i, '').trim();
            return { fileName: fileName, title: rawTitle || fileName };
        }

        function appendPointBanner(html) {
            var box = document.getElementById('grade-result-box');
            if (!box) return;
            var old = box.querySelector('.entry-point-banner');
            if (old) old.remove();
            var div = document.createElement('div');
            div.className = 'entry-point-banner';
            div.style.marginTop = '8px';
            div.innerHTML = html;
            box.appendChild(div);
        }

        function requestMaterialPoint(sourceType) {
            var info = getCurrentPageInfo();
            var uid = localStorage.getItem('user_id');
            fetch('/api/entry/points/award', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    source_type: sourceType,
                    target_id: info.fileName,
                    target_title: info.title,
                    user_id: uid ? Number(uid) : undefined
                })
            })
            .then(function(res) { return res.json(); })
            .then(function(data) {
                if (data && data.success && data.points_awarded > 0) {
                    appendPointBanner('<span style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:999px;background:#fef3c7;color:#b45309;font-size:0.84rem;font-weight:700;border:1px solid #fcd34d;">⭐ ' + data.point_message + '</span>');
                }
            })
            .catch(function() {});
        }

        // [정답 불러오기] 감지 (confirm 취소 시에는 미사용 유지)
        if (typeof window.loadSolutionCode === 'function' && !window.loadSolutionCode._ptWrapped) {
            var origLoadSol = window.loadSolutionCode;
            var wrappedLoadSol = function() {
                var origConfirm = window.confirm;
                var confirmed = true;
                window.confirm = function() {
                    confirmed = origConfirm.apply(window, arguments);
                    return confirmed;
                };
                try {
                    var res = origLoadSol.apply(this, arguments);
                    if (confirmed) window._entryUsedSolution = true;
                    return res;
                } finally {
                    window.confirm = origConfirm;
                }
            };
            wrappedLoadSol._ptWrapped = true;
            window.loadSolutionCode = wrappedLoadSol;
        }

        // [처음 상태로] 감지 -> 직접 도전 시 다시 포인트 획득 가능
        if (typeof window.resetInitialCode === 'function' && !window.resetInitialCode._ptWrapped) {
            var origReset = window.resetInitialCode;
            var wrappedReset = function() {
                window._entryUsedSolution = false;
                return origReset.apply(this, arguments);
            };
            wrappedReset._ptWrapped = true;
            window.resetInitialCode = wrappedReset;
        }

        // 기초 학습관 자동 채점 통과 감지
        if (typeof window.checkMissionBlocks === 'function' && !window.checkMissionBlocks._ptWrapped) {
            var origCheck = window.checkMissionBlocks;
            var wrappedCheck = function() {
                var ret = origCheck.apply(this, arguments);
                var box = document.getElementById('grade-result-box');
                if (box && box.classList.contains('success')) {
                    if (window._entryUsedSolution) {
                        appendPointBanner('<span style="font-size:0.82rem;color:#64748b;font-weight:600;">ℹ️ 정답 불러오기를 사용한 경우 포인트가 지급되지 않습니다. ([처음 상태로] 후 직접 도전해 보세요!)</span>');
                    } else {
                        requestMaterialPoint('basic_step');
                    }
                }
                return ret;
            };
            wrappedCheck._ptWrapped = true;
            window.checkMissionBlocks = wrappedCheck;
        }

        // 창의 실습 저장 시 포인트 지급 콜백
        window._awardCreativePracticePoint = function(exportedProject) {
            if (window._entryUsedSolution) {
                appendPointBanner('<span style="font-size:0.82rem;color:#64748b;font-weight:600;">ℹ️ 예시 코드를 불러온 상태에서는 포인트가 지급되지 않습니다.</span>');
                return;
            }
            // 블록이 최소 2개 이상 조립되었는지 확인
            var blockCount = 0;
            try {
                var objs = (exportedProject && exportedProject.objects) || [];
                objs.forEach(function(o) {
                    var sc = typeof o.script === 'string' ? JSON.parse(o.script || '[]') : (o.script || []);
                    if (Array.isArray(sc)) {
                        sc.forEach(function(thread) {
                            if (Array.isArray(thread)) blockCount += thread.length;
                        });
                    }
                });
            } catch (_) {}
            if (blockCount >= 2) {
                requestMaterialPoint('creative_practice');
            }
        };
    }

    // 전역 스코프에 노출하여 각 페이지 함수와 100% 호환 보장
    window.applyEntryStageSplitterPatch = patchEntryStageSplitter;
    window.applyLeftPaneSplitter = initLeftPaneSplitter;
    window.patchEntryStageSplitter = patchEntryStageSplitter;
    window.initLeftPaneSplitter = initLeftPaneSplitter;

    // DOM 로드 즉시 초기화
    document.addEventListener('DOMContentLoaded', function() {
        initSelectionClearFix();
        initAccountPracticeStorage();
        initEntryPointsIntegration();
        initChapterDropdown();
        initLeftPaneSplitter();
        patchEntryStageSplitter();
    });

    // 윈도우 완전 로드 시 재확인 (EntryJS 지연 로딩 대비)
    window.addEventListener('load', function() {
        initSelectionClearFix();
        initAccountPracticeStorage();
        initEntryPointsIntegration();
        initLeftPaneSplitter();
        patchEntryStageSplitter();
    });
})();
