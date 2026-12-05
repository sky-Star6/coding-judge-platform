/**
 * 엔트리 자유 코딩 - 무설치 브라우저 직접 연결(WebSerial / WebBLE) 하드웨어 매니저
 * EntryJS 내장 Entry.hwLite 엔진과 연동하여 별도 PC 프로그램 설치 없이 하드웨어를 연결합니다.
 */
(function (window) {
    'use strict';

    var _selectedModuleId = null;
    var _currentFilter = 'all';
    var _searchQuery = '';
    var _isInitialized = false;
    var _isConnecting = false;
    var _scienceboxRegistered = false;

    /**
     * 과학상자 코딩보드 (유선 USB / 무선 블루투스 SPP) WebSerial 라이트 모듈 클래스 생성기
     * 공식 entrylabs/entry-hw smartboard.js / smartboardbt.js 프로토콜(38400bps) 100% 호환
     */
    function createScienceboxLiteModule(options) {
        var mod = {
            id: options.id,
            name: options.name,
            url: 'http://www.sciencebox.co.kr',
            imageName: options.imageName,
            customImageUrl: '/lib/entryjs/images/hardware/' + options.imageName,
            title: {
                ko: options.titleKo,
                en: options.titleEn
            },
            description: options.description,
            isSciencebox: true,
            connectionLabel: options.connectionLabel,
            connectionBadgeType: options.connectionBadgeType,
            webapiType: 'serial',
            duration: options.duration,
            portData: {
                baudRate: 38400,
                duration: options.duration,
                dataBits: 8,
                parity: 'none',
                stopBits: 1,
                bufferSize: 512,
                constantServing: true
            },
            blockMenuBlocks: (window.Entry && Entry.SmartBoard && Entry.SmartBoard.blockMenuBlocks)
                ? Entry.SmartBoard.blockMenuBlocks.slice()
                : [],
            monitorTemplate: (window.Entry && Entry.SmartBoard && Entry.SmartBoard.monitorTemplate)
                ? Entry.SmartBoard.monitorTemplate
                : null,
            port: new Array(14).fill(0),
            digitalValue: new Array(14).fill(0),
            remoteDigitalValue: new Array(14).fill(0),
            analogValue: new Array(6).fill(0),
            readablePorts: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
            remainValue: null,

            setZero: function () {
                this.port = new Array(14).fill(0);
                this.digitalValue = new Array(14).fill(0);
                this.remoteDigitalValue = new Array(14).fill(0);
                this.analogValue = new Array(6).fill(0);
                this.readablePorts = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
                if (window.Entry && Entry.hwLite && Entry.hwLite.serial) {
                    Entry.hwLite.serial.update();
                }
            },

            addReadablePort: function (portNum) {
                if (this.readablePorts.indexOf(portNum) === -1) {
                    this.readablePorts.push(portNum);
                }
            },

            removeReadablePort: function (portNum) {
                var idx = this.readablePorts.indexOf(portNum);
                if (idx >= 0) {
                    this.readablePorts.splice(idx, 1);
                }
            },

            // 디바이스에서 수신한 바이트 버퍼 파싱 (entry-hw smartboard.js 동일 프로토콜)
            handleLocalData: function (data) {
                if (!data) return;
                var len = Math.min(data.length, 32);
                for (var i = 0; i < len; i++) {
                    var chunk;
                    if (!this.remainValue) {
                        chunk = data[i];
                    } else {
                        chunk = this.remainValue;
                        i--;
                    }
                    if (chunk >> 7) {
                        if ((chunk >> 6) & 1) {
                            var nextChunk = data[i + 1];
                            if (!nextChunk && nextChunk !== 0) {
                                this.remainValue = chunk;
                            } else {
                                this.remainValue = null;
                                var aPort = (chunk >> 3) & 7;
                                this.analogValue[aPort] = ((chunk & 7) << 7) + (nextChunk & 127);
                            }
                            i++;
                        } else {
                            var dPort = (chunk >> 2) & 15;
                            this.digitalValue[dPort] = chunk & 1;
                        }
                    }
                }
            },

            // 디바이스로 송신할 바이트 배열 생성 (entry-hw smartboard.js 동일 프로토콜)
            requestLocalData: function () {
                var queryString = [];
                var readablePorts = this.readablePorts || [];
                for (var i = 0; i < readablePorts.length; i++) {
                    var rPort = readablePorts[i];
                    var rQuery = (5 << 5) + (rPort << 1);
                    queryString.push(rQuery);
                }
                for (var port = 0; port < 14; port++) {
                    if (readablePorts.indexOf(port) > -1) {
                        continue;
                    }
                    var value = this.remoteDigitalValue[port];
                    if (value === 255 || value === 0) {
                        var dQuery = (7 << 5) + (port << 1) + (value === 255 ? 1 : 0);
                        queryString.push(dQuery);
                    } else if (value > 0 && value < 255) {
                        var pQuery = (6 << 5) + (port << 1) + (value >> 7);
                        queryString.push(pQuery);
                        queryString.push(value & 127);
                    }
                }
                return queryString;
            },

            getMonitorPort: function () {
                var monitorData = {};
                for (var i = 0; i < this.analogValue.length; i++) {
                    monitorData['a' + i] = this.analogValue[i];
                }
                for (var p = 0; p < this.digitalValue.length; p++) {
                    monitorData[p] = this.remoteDigitalValue[p] || this.digitalValue[p];
                }
                return monitorData;
            }
        };
        return mod;
    }

    /**
     * 과학상자 코딩보드 2종(유선 / 무선)을 Entry.HARDWARE_LITE_LIST 및 블록 메뉴에 등록
     */
    function registerScienceboxLiteModules() {
        if (_scienceboxRegistered || !window.Entry) return;
        _scienceboxRegistered = true;

        Entry.HARDWARE_LITE_LIST = Entry.HARDWARE_LITE_LIST || {};

        var wiredMod = createScienceboxLiteModule({
            id: '0A0101',
            name: 'SmartBoardLite',
            imageName: 'smartboard.png',
            titleKo: '과학상자 코딩보드 (유선)',
            titleEn: 'Sciencebox Codingboard (USB)',
            description: '제일과학 과학상자 코딩보드 USB 유선 직접 연결 (38400bps)',
            connectionLabel: '🔌 USB 유선',
            connectionBadgeType: 'serial',
            duration: 32
        });

        var wirelessMod = createScienceboxLiteModule({
            id: '0A0102',
            name: 'SmartBoardBtLite',
            imageName: 'smartboardbt.png',
            titleKo: '과학상자 코딩보드 (무선)',
            titleEn: 'Sciencebox Codingboard (Bluetooth)',
            description: '제일과학 과학상자 코딩보드 블루투스 무선 COM 포트 연결 (38400bps)',
            connectionLabel: '🔵 블루투스 무선',
            connectionBadgeType: 'ble',
            duration: 50
        });

        Entry.SmartBoardLite = wiredMod;
        Entry.SmartBoardBtLite = wirelessMod;
        Entry.HARDWARE_LITE_LIST['0A0101'] = wiredMod;
        Entry.HARDWARE_LITE_LIST['0A0102'] = wirelessMod;

        // 기존 Entry.SmartBoard 공식 블록 10종의 isNotFor에 라이트 모듈 클래스 추가
        if (Entry.SmartBoard && Array.isArray(Entry.SmartBoard.blockMenuBlocks) && Entry.block) {
            Entry.SmartBoard.blockMenuBlocks.forEach(function (blockName) {
                var blockDef = Entry.block[blockName];
                if (blockDef) {
                    if (!Array.isArray(blockDef.isNotFor)) {
                        blockDef.isNotFor = [];
                    }
                    if (blockDef.isNotFor.indexOf('SmartBoardLite') === -1) {
                        blockDef.isNotFor.push('SmartBoardLite');
                    }
                    if (blockDef.isNotFor.indexOf('SmartBoardBtLite') === -1) {
                        blockDef.isNotFor.push('SmartBoardBtLite');
                    }
                }
            });

            // 과학상자 '%1 포트를 켜기/끄기' (smartBoard_set_number_eight_pin) 블록의
            // On/Off 출력값 반전 버그 수정 (기존: 켜기='0', 끄기='255' → 수정: 켜기='255', 끄기='0')
            var pinBlock = Entry.block.smartBoard_set_number_eight_pin;
            if (pinBlock && Array.isArray(pinBlock.params) && pinBlock.params[1] && Array.isArray(pinBlock.params[1].options)) {
                pinBlock.params[1].options = [
                    [(window.Lang && Lang.Blocks && Lang.Blocks.On) || '켜기', '255'],
                    [(window.Lang && Lang.Blocks && Lang.Blocks.Off) || '끄기', '0']
                ];
                pinBlock.params[1].value = '255';
                try {
                    var ws = Entry.getMainWS && Entry.getMainWS();
                    if (ws && ws.blockMenu && typeof ws.blockMenu.changeTypeThreadByBlockKey === 'function') {
                        ws.blockMenu.changeTypeThreadByBlockKey('smartBoard_set_number_eight_pin');
                    }
                } catch (e) {
                    console.warn('smartBoard_set_number_eight_pin 블록 메뉴 갱신 생략:', e);
                }
            }
        }

        // Entry.hw 포트 입출력 브릿지: 과학상자 라이트 연결 시 Entry.SmartBoard 블록이 WebSerial로 동작하도록 연결
        if (Entry.hw && !Entry.hw._scienceboxLitePatched) {
            Entry.hw._scienceboxLitePatched = true;
            var origGetAnalog = Entry.hw.getAnalogPortValue && Entry.hw.getAnalogPortValue.bind(Entry.hw);
            var origGetDigital = Entry.hw.getDigitalPortValue && Entry.hw.getDigitalPortValue.bind(Entry.hw);
            var origSetDigital = Entry.hw.setDigitalPortValue && Entry.hw.setDigitalPortValue.bind(Entry.hw);

            var getActiveSciencebox = function () {
                if (Entry.hwLite && Entry.hwLite.getStatus() === 'connected' && Entry.hwLite.hwModule && Entry.hwLite.hwModule.isSciencebox) {
                    return Entry.hwLite.hwModule;
                }
                return null;
            };

            Entry.hw.getAnalogPortValue = function (port) {
                var sb = getActiveSciencebox();
                if (sb) {
                    var idx = parseInt(String(port).replace(/^a/i, ''), 10);
                    return (!isNaN(idx) && sb.analogValue[idx] !== undefined) ? sb.analogValue[idx] : 0;
                }
                return origGetAnalog ? origGetAnalog(port) : 0;
            };

            Entry.hw.getDigitalPortValue = function (port) {
                var sb = getActiveSciencebox();
                if (sb) {
                    var idx = parseInt(port, 10);
                    if (!isNaN(idx)) {
                        sb.addReadablePort(idx);
                        return sb.digitalValue[idx] || 0;
                    }
                    return 0;
                }
                return origGetDigital ? origGetDigital(port) : 0;
            };

            Entry.hw.setDigitalPortValue = function (port, value) {
                var sb = getActiveSciencebox();
                if (sb) {
                    var idx = parseInt(port, 10);
                    var numVal = Number(value);
                    if (!isNaN(idx)) {
                        sb.removeReadablePort(idx);
                        sb.remoteDigitalValue[idx] = isNaN(numVal) ? 0 : numVal;
                        if (Entry.hwLite && Entry.hwLite.serial) {
                            Entry.hwLite.serial.update();
                        }
                    }
                    return;
                }
                if (origSetDigital) {
                    origSetDigital(port, value);
                }
            };
        }
    }

    /**
     * 브라우저 WebSerial / WebBluetooth 지원 여부 확인
     */
    function checkBrowserSupport() {
        var isSecure = window.isSecureContext ||
            location.hostname === 'localhost' ||
            location.hostname === '127.0.0.1';
        var hasSerial = typeof navigator !== 'undefined' && 'serial' in navigator;
        var hasBluetooth = typeof navigator !== 'undefined' && 'bluetooth' in navigator;
        return {
            isSecure: isSecure,
            hasSerial: hasSerial,
            hasBluetooth: hasBluetooth,
            supported: isSecure && (hasSerial || hasBluetooth)
        };
    }

    /**
     * Entry.HARDWARE_LITE_LIST에서 중복 제거된 모듈 목록 반환
     */
    function getHardwareLiteModules() {
        if (!window.Entry || !Entry.HARDWARE_LITE_LIST) {
            return [];
        }
        var seen = {};
        var list = [];
        Object.keys(Entry.HARDWARE_LITE_LIST).forEach(function (key) {
            var mod = Entry.HARDWARE_LITE_LIST[key];
            if (!mod) return;
            var uniqueKey = mod.name || key;
            if (seen[uniqueKey]) return;
            seen[uniqueKey] = true;

            var titleKo = (mod.title && (mod.title.ko || mod.title.en)) || mod.name || key;
            var apiType = mod.webapiType === 'ble' ? 'ble' : 'serial';
            var imgName = mod.imageName || '';
            var imgUrl = mod.customImageUrl || (imgName ? ('/lib/entryjs/images/hw_lite/' + imgName) : '');
            var fallbackImgUrl = imgName ? ('/lib/entryjs/images/hardware/' + imgName) : '';

            list.push({
                key: key,
                id: Array.isArray(mod.id) ? mod.id[0] : (mod.id || key),
                name: mod.name || key,
                title: titleKo,
                description: mod.description || '',
                isSciencebox: !!mod.isSciencebox,
                connectionLabel: mod.connectionLabel || (apiType === 'ble' ? '🔵 블루투스 BLE' : '🔌 USB 시리얼'),
                connectionBadgeType: mod.connectionBadgeType || apiType,
                webapiType: apiType,
                imageUrl: imgUrl,
                fallbackImageUrl: fallbackImgUrl,
                url: mod.url || '',
                raw: mod
            });
        });

        // 과학상자 코딩보드 2종(유선/무선)을 최상단에 우선 정렬, 그 다음 아두이노/마이크로비트 등
        var priorityOrder = [
            'SmartBoardLite',
            'SmartBoardBtLite',
            'ArduinoLite',
            'Microbit2Lite',
            'Microbit2BleLite',
            'HamsterLite',
            'CodewizLite'
        ];
        list.sort(function (a, b) {
            var pa = priorityOrder.indexOf(a.name);
            var pb = priorityOrder.indexOf(b.name);
            if (pa !== -1 && pb !== -1) return pa - pb;
            if (pa !== -1) return -1;
            if (pb !== -1) return 1;
            return a.title.localeCompare(b.title, 'ko');
        });

        return list;
    }

    /**
     * 모달 HTML 및 스타일 동적 주입
     */
    function injectModalDOM() {
        if (document.getElementById('hw-lite-modal')) return;

        var style = document.createElement('style');
        style.id = 'hw-lite-manager-style';
        style.textContent = [
            '.hw-lite-overlay { display:none; position:fixed; inset:0; background:rgba(15,23,42,0.58); backdrop-filter:blur(2px); z-index:10050; justify-content:center; align-items:center; padding:16px; box-sizing:border-box; }',
            '.hw-lite-overlay.open { display:flex; }',
            '.hw-lite-dialog { background:#ffffff; border-radius:14px; width:760px; max-width:96vw; max-height:88vh; display:flex; flex-direction:column; box-shadow:0 20px 50px rgba(15,23,42,0.3); overflow:hidden; font-family:"Pretendard",-apple-system,BlinkMacSystemFont,sans-serif; }',
            '.hw-lite-header { display:flex; justify-content:space-between; align-items:center; padding:16px 22px; background:linear-gradient(135deg,#1a62b8 0%,#2563eb 100%); color:#ffffff; }',
            '.hw-lite-header-title { margin:0; font-size:1.12rem; font-weight:700; display:flex; align-items:center; gap:8px; }',
            '.hw-lite-header-sub { font-size:0.8rem; opacity:0.88; margin-top:2px; font-weight:400; }',
            '.hw-lite-close-btn { background:rgba(255,255,255,0.18); border:none; color:#ffffff; width:32px; height:32px; border-radius:8px; font-size:1.2rem; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:background 0.15s; }',
            '.hw-lite-close-btn:hover { background:rgba(255,255,255,0.32); }',
            '.hw-lite-banner { padding:10px 22px; font-size:0.84rem; display:flex; align-items:center; justify-content:space-between; gap:12px; border-bottom:1px solid #e2e8f0; }',
            '.hw-lite-banner.warn { background:#fef3c7; color:#92400e; }',
            '.hw-lite-banner.connected { background:#ecfdf5; color:#065f46; }',
            '.hw-lite-banner.info { background:#f8fafc; color:#475569; }',
            '.hw-lite-toolbar { display:flex; gap:10px; align-items:center; padding:14px 22px 10px; flex-wrap:wrap; }',
            '.hw-lite-search { flex:1; min-width:200px; padding:8px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.88rem; outline:none; transition:border-color 0.15s; }',
            '.hw-lite-search:focus { border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,0.12); }',
            '.hw-lite-filter-group { display:flex; gap:6px; }',
            '.hw-lite-filter-btn { padding:7px 12px; border:1px solid #cbd5e1; background:#ffffff; color:#475569; border-radius:8px; font-size:0.82rem; font-weight:600; cursor:pointer; transition:all 0.15s; }',
            '.hw-lite-filter-btn.active { background:#2563eb; border-color:#2563eb; color:#ffffff; }',
            '.hw-lite-grid-wrap { flex:1; overflow-y:auto; padding:8px 22px 18px; min-height:240px; max-height:460px; }',
            '.hw-lite-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(160px,1fr)); gap:12px; }',
            '.hw-lite-card { border:2px solid #e2e8f0; border-radius:12px; padding:14px 10px 12px; display:flex; flex-direction:column; align-items:center; text-align:center; cursor:pointer; background:#ffffff; transition:all 0.15s; position:relative; }',
            '.hw-lite-card:hover { border-color:#93c5fd; background:#f8fafc; transform:translateY(-1px); }',
            '.hw-lite-card.selected { border-color:#2563eb; background:#eff6ff; box-shadow:0 0 0 3px rgba(37,99,235,0.14); }',
            '.hw-lite-card.is-connected { border-color:#10b981; background:#ecfdf5; }',
            '.hw-lite-card-img-wrap { width:84px; height:64px; display:flex; align-items:center; justify-content:center; margin-bottom:8px; }',
            '.hw-lite-card-img { max-width:84px; max-height:64px; object-fit:contain; }',
            '.hw-lite-card-title { font-size:0.86rem; font-weight:700; color:#1e293b; line-height:1.3; margin-bottom:6px; word-break:keep-all; }',
            '.hw-lite-badge { font-size:0.72rem; font-weight:600; padding:2px 8px; border-radius:999px; display:inline-flex; align-items:center; gap:3px; }',
            '.hw-lite-badge.serial { background:#e0f2fe; color:#0369a1; }',
            '.hw-lite-badge.ble { background:#ede9fe; color:#6d28d9; }',
            '.hw-lite-badge.active-conn { background:#10b981; color:#ffffff; position:absolute; top:8px; right:8px; }',
            '.hw-lite-footer { display:flex; justify-content:space-between; align-items:center; padding:14px 22px; border-top:1px solid #e2e8f0; background:#f8fafc; gap:14px; }',
            '.hw-lite-footer-hint { flex:1; min-width:0; font-size:0.8rem; color:#64748b; line-height:1.4; word-break:keep-all; }',
            '.hw-lite-footer-actions { display:flex; gap:8px; flex-shrink:0; align-items:center; }',
            '.hw-lite-btn { padding:8px 16px; border-radius:8px; font-size:0.88rem; font-weight:600; cursor:pointer; border:1px solid transparent; transition:all 0.15s; white-space:nowrap; flex-shrink:0; display:inline-flex; align-items:center; justify-content:center; gap:5px; }',
            '.hw-lite-btn-secondary { background:#ffffff; border-color:#cbd5e1; color:#334155; }',
            '.hw-lite-btn-secondary:hover { background:#f1f5f9; }',
            '.hw-lite-btn-primary { background:#2563eb; color:#ffffff; }',
            '.hw-lite-btn-primary:hover:not(:disabled) { background:#1d4ed8; }',
            '.hw-lite-btn-primary:disabled { background:#94a3b8; cursor:not-allowed; }',
            '.hw-lite-btn-danger { background:#ef4444; color:#ffffff; padding:5px 12px; font-size:0.8rem; }',
            '.hw-lite-btn-danger:hover { background:#dc2626; }',
            '.sandbox-btn-hw { background-color:rgba(16,185,129,0.22) !important; border-color:rgba(167,243,208,0.5) !important; }',
            '.sandbox-btn-hw:hover { background-color:rgba(16,185,129,0.38) !important; }',
            '.sandbox-btn-hw.connected { background-color:#10b981 !important; border-color:#34d399 !important; color:#ffffff !important; }',
            '.sandbox-btn-hw.failed { background-color:#f59e0b !important; border-color:#fbbf24 !important; color:#ffffff !important; }'
        ].join('\n');
        document.head.appendChild(style);

        var overlay = document.createElement('div');
        overlay.id = 'hw-lite-modal';
        overlay.className = 'hw-lite-overlay';
        overlay.innerHTML = [
            '<div class="hw-lite-dialog" role="dialog" aria-modal="true" aria-labelledby="hw-lite-modal-title">',
            '  <div class="hw-lite-header">',
            '    <div>',
            '      <h3 id="hw-lite-modal-title" class="hw-lite-header-title">🔌 하드웨어 직접 연결 (WebSerial / WebBLE)</h3>',
            '      <div class="hw-lite-header-sub">별도 프로그램 설치 없이 브라우저에서 USB 또는 블루투스로 보드를 바로 연결합니다.</div>',
            '    </div>',
            '    <button type="button" class="hw-lite-close-btn" id="hw-lite-close-btn" title="닫기">&times;</button>',
            '  </div>',
            '  <div id="hw-lite-status-banner" class="hw-lite-banner info"></div>',
            '  <div class="hw-lite-toolbar">',
            '    <input type="text" id="hw-lite-search-input" class="hw-lite-search" placeholder="보드 이름으로 검색 (예: 과학상자, 아두이노, 마이크로비트...)" />',
            '    <div class="hw-lite-filter-group">',
            '      <button type="button" class="hw-lite-filter-btn active" data-filter="all">전체</button>',
            '      <button type="button" class="hw-lite-filter-btn" data-filter="sciencebox">🔬 과학상자</button>',
            '      <button type="button" class="hw-lite-filter-btn" data-filter="serial">USB 유선</button>',
            '      <button type="button" class="hw-lite-filter-btn" data-filter="ble">무선·BLE</button>',
            '    </div>',
            '  </div>',
            '  <div class="hw-lite-grid-wrap">',
            '    <div id="hw-lite-card-grid" class="hw-lite-grid"></div>',
            '  </div>',
            '  <div class="hw-lite-footer">',
            '    <div class="hw-lite-footer-hint" id="hw-lite-footer-hint">연결할 하드웨어 보드를 선택한 뒤 [연결하기]를 클릭하세요.</div>',
            '    <div class="hw-lite-footer-actions">',
            '      <button type="button" class="hw-lite-btn hw-lite-btn-secondary" id="hw-lite-cancel-btn">닫기</button>',
            '      <button type="button" class="hw-lite-btn hw-lite-btn-primary" id="hw-lite-connect-btn" disabled>🔌 연결하기</button>',
            '    </div>',
            '  </div>',
            '</div>'
        ].join('');

        document.body.appendChild(overlay);

        // 이벤트 바인딩
        overlay.addEventListener('click', function (e) {
            if (e.target === overlay) closeHardwareLiteModal();
        });
        document.getElementById('hw-lite-close-btn').addEventListener('click', closeHardwareLiteModal);
        document.getElementById('hw-lite-cancel-btn').addEventListener('click', closeHardwareLiteModal);
        document.getElementById('hw-lite-connect-btn').addEventListener('click', connectSelectedHardware);

        var searchInput = document.getElementById('hw-lite-search-input');
        searchInput.addEventListener('input', function (e) {
            _searchQuery = (e.target.value || '').trim().toLowerCase();
            renderHardwareGrid();
        });

        overlay.querySelectorAll('.hw-lite-filter-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                overlay.querySelectorAll('.hw-lite-filter-btn').forEach(function (b) {
                    b.classList.remove('active');
                });
                btn.classList.add('active');
                _currentFilter = btn.getAttribute('data-filter') || 'all';
                renderHardwareGrid();
            });
        });

        window.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && overlay.classList.contains('open')) {
                closeHardwareLiteModal();
            }
        });
    }

    /**
     * 모달 상단 상태/경고 배너 렌더링
     */
    function renderStatusBanner() {
        var banner = document.getElementById('hw-lite-status-banner');
        if (!banner) return;

        var support = checkBrowserSupport();
        var hwLite = window.Entry && Entry.hwLite;
        var status = hwLite ? hwLite.getStatus() : 'disconnected';
        var hwModule = hwLite && hwLite.hwModule;

        if (!support.isSecure) {
            banner.className = 'hw-lite-banner warn';
            banner.innerHTML = '<span>⚠️ 브라우저 보안 정책상 <strong>HTTPS</strong> 또는 <strong>localhost</strong> 환경에서만 USB/블루투스 직접 연결이 가능합니다.</span>';
            return;
        }
        if (!support.hasSerial && !support.hasBluetooth) {
            banner.className = 'hw-lite-banner warn';
            banner.innerHTML = '<span>⚠️ 현재 브라우저는 WebSerial / WebBluetooth를 지원하지 않습니다. <strong>Chrome</strong> 또는 <strong>Edge</strong> 브라우저를 사용해 주세요.</span>';
            return;
        }

        if (status === 'connected' && hwModule) {
            var title = (hwModule.title && hwModule.title.ko) || hwModule.name;
            banner.className = 'hw-lite-banner connected';
            banner.innerHTML =
                '<span>🟢 현재 <strong>' + escapeHtml(title) + '</strong> 보드가 연결되어 있습니다.</span>' +
                '<button type="button" class="hw-lite-btn hw-lite-btn-danger" id="hw-lite-banner-disconnect">연결 해제</button>';
            var disBtn = document.getElementById('hw-lite-banner-disconnect');
            if (disBtn) {
                disBtn.addEventListener('click', disconnectCurrentHardware);
            }
            return;
        }

        if (status === 'connectFailed' && hwModule) {
            var failTitle = (hwModule.title && hwModule.title.ko) || hwModule.name;
            banner.className = 'hw-lite-banner warn';
            banner.innerHTML =
                '<span>🟡 <strong>' + escapeHtml(failTitle) + '</strong> 연결이 중단되었거나 실패했습니다. 케이블/전원 확인 후 다시 연결해 보세요.</span>' +
                '<button type="button" class="hw-lite-btn hw-lite-btn-danger" id="hw-lite-banner-disconnect">선택 초기화</button>';
            var resetBtn = document.getElementById('hw-lite-banner-disconnect');
            if (resetBtn) {
                resetBtn.addEventListener('click', disconnectCurrentHardware);
            }
            return;
        }

        banner.className = 'hw-lite-banner info';
        var capText = [];
        if (support.hasSerial) capText.push('USB 시리얼 지원');
        if (support.hasBluetooth) capText.push('블루투스 BLE 지원');
        banner.innerHTML = '<span>ℹ️ PC에 보드를 USB로 연결하거나 블루투스를 켠 뒤, 아래에서 보드를 선택하세요. (' + capText.join(' · ') + ')</span>';
    }

    /**
     * 하드웨어 카드 그리드 렌더링
     */
    function renderHardwareGrid() {
        var grid = document.getElementById('hw-lite-card-grid');
        var connectBtn = document.getElementById('hw-lite-connect-btn');
        var hintEl = document.getElementById('hw-lite-footer-hint');
        if (!grid) return;

        var modules = getHardwareLiteModules();
        var hwLite = window.Entry && Entry.hwLite;
        var connectedName = (hwLite && hwLite.getStatus() === 'connected' && hwLite.hwModule) ? hwLite.hwModule.name : null;

        var filtered = modules.filter(function (m) {
            if (_currentFilter === 'sciencebox') {
                if (!m.isSciencebox) return false;
            } else if (_currentFilter === 'ble') {
                if (m.connectionBadgeType !== 'ble' && m.webapiType !== 'ble') return false;
            } else if (_currentFilter === 'serial') {
                if (m.connectionBadgeType !== 'serial') return false;
            }
            if (_searchQuery) {
                var hay = (m.title + ' ' + m.name + ' ' + m.description).toLowerCase();
                if (hay.indexOf(_searchQuery) === -1) return false;
            }
            return true;
        });

        grid.innerHTML = '';
        if (filtered.length === 0) {
            grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; color:#64748b; padding:48px 16px;">검색 조건에 맞는 하드웨어가 없습니다.</div>';
            return;
        }

        filtered.forEach(function (mod) {
            var card = document.createElement('div');
            var isSelected = (_selectedModuleId === mod.key);
            var isConnected = (connectedName === mod.name);
            card.className = 'hw-lite-card' + (isSelected ? ' selected' : '') + (isConnected ? ' is-connected' : '');
            card.setAttribute('data-key', mod.key);

            var badgeClass = mod.connectionBadgeType === 'ble' ? 'ble' : 'serial';
            var badgeLabel = mod.connectionLabel || (mod.webapiType === 'ble' ? '🔵 블루투스 BLE' : '🔌 USB 시리얼');

            card.innerHTML =
                (isConnected ? '<span class="hw-lite-badge active-conn">연결됨</span>' : '') +
                '<div class="hw-lite-card-img-wrap">' +
                    '<img class="hw-lite-card-img" src="' + escapeHtml(mod.imageUrl) + '" alt="' + escapeHtml(mod.title) + '" />' +
                '</div>' +
                '<div class="hw-lite-card-title">' + escapeHtml(mod.title) + '</div>' +
                '<span class="hw-lite-badge ' + badgeClass + '">' + badgeLabel + '</span>';

            var imgEl = card.querySelector('img');
            imgEl.onerror = function () {
                if (mod.fallbackImageUrl && imgEl.src.indexOf('/images/hardware/') === -1) {
                    imgEl.src = mod.fallbackImageUrl;
                } else {
                    imgEl.style.display = 'none';
                    card.querySelector('.hw-lite-card-img-wrap').innerHTML = '<span style="font-size:2rem;">🤖</span>';
                }
            };

            card.addEventListener('click', function () {
                _selectedModuleId = mod.key;
                grid.querySelectorAll('.hw-lite-card').forEach(function (c) {
                    c.classList.remove('selected');
                });
                card.classList.add('selected');
                if (connectBtn) {
                    connectBtn.disabled = false;
                    connectBtn.textContent = isConnected ? '🔄 다시 연결하기' : '🔌 ' + mod.title + ' 연결하기';
                }
                if (hintEl) {
                    if (mod.name === 'SmartBoardBtLite') {
                        hintEl.textContent = '선택됨: ' + mod.title + ' — PC 블루투스 페어링 후 생성된 COM 포트를 선택하세요 (38400bps)';
                    } else if (mod.name === 'SmartBoardLite') {
                        hintEl.textContent = '선택됨: ' + mod.title + ' — USB 케이블로 연결된 포트를 선택하세요 (38400bps)';
                    } else {
                        hintEl.textContent = '선택됨: ' + mod.title + ' (' + (mod.webapiType === 'ble' ? '블루투스' : 'USB 시리얼') + ')';
                    }
                }
            });

            card.addEventListener('dblclick', function () {
                _selectedModuleId = mod.key;
                connectSelectedHardware();
            });

            grid.appendChild(card);
        });
    }

    /**
     * 선택한 하드웨어 모듈을 Entry.hwLite에 등록하고 브라우저 포트/장치 선택창을 엽니다.
     */
    function connectSelectedHardware() {
        if (_isConnecting) return;
        if (!window.Entry || !Entry.hwLite) {
            alert('엔트리 하드웨어 엔진이 아직 준비되지 않았습니다.');
            return;
        }
        var support = checkBrowserSupport();
        if (!support.supported) {
            alert('Chrome 또는 Edge 브라우저의 HTTPS(또는 localhost) 환경에서만 하드웨어 직접 연결을 사용할 수 있습니다.');
            return;
        }
        if (!_selectedModuleId || !Entry.HARDWARE_LITE_LIST[_selectedModuleId]) {
            alert('연결할 하드웨어 보드를 먼저 선택해 주세요.');
            return;
        }

        var targetModule = Entry.HARDWARE_LITE_LIST[_selectedModuleId];
        if (targetModule.webapiType === 'ble' && !support.hasBluetooth) {
            alert('이 브라우저에서는 WebBluetooth(BLE)를 사용할 수 없습니다.');
            return;
        }
        if (targetModule.webapiType !== 'ble' && !support.hasSerial) {
            alert('이 브라우저에서는 WebSerial(USB)을 사용할 수 없습니다.');
            return;
        }

        _isConnecting = true;
        var connectBtn = document.getElementById('hw-lite-connect-btn');
        if (connectBtn) {
            connectBtn.disabled = true;
            connectBtn.textContent = '연결 중...';
        }

        // 주의: 브라우저 WebSerial/WebBLE requestPort()는 사용자 클릭 제스처 안에서 바로 호출되어야 함
        var doConnect = function () {
            try {
                Entry.hwLite.addHardwareLiteModule(targetModule);
                var connectPromise = Entry.hwLite.connect();
                Promise.resolve(connectPromise).then(function () {
                    _isConnecting = false;
                    updateHardwareStatusUI();
                    if (Entry.hwLite.getStatus() === 'connected') {
                        closeHardwareLiteModal();
                        // 하드웨어 블록 카테고리로 자동 포커스 이동
                        try {
                            if (Entry.playground && Entry.playground.blockMenu) {
                                Entry.playground.blockMenu.selectMenu('hardware', true);
                            }
                        } catch (menuErr) {
                            console.warn('하드웨어 탭 자동 전환 생략:', menuErr);
                        }
                    } else {
                        renderStatusBanner();
                        renderHardwareGrid();
                        if (connectBtn) {
                            connectBtn.disabled = false;
                            connectBtn.textContent = '🔌 다시 연결하기';
                        }
                    }
                }).catch(function (err) {
                    console.error('하드웨어 연결 오류:', err);
                    _isConnecting = false;
                    updateHardwareStatusUI();
                    renderStatusBanner();
                    if (connectBtn) {
                        connectBtn.disabled = false;
                        connectBtn.textContent = '🔌 연결하기';
                    }
                });
            } catch (e) {
                console.error('하드웨어 모듈 등록 오류:', e);
                _isConnecting = false;
                if (connectBtn) {
                    connectBtn.disabled = false;
                    connectBtn.textContent = '🔌 연결하기';
                }
            }
        };

        // 이미 다른 보드가 연결되어 있다면 먼저 해제
        if (Entry.hwLite.getStatus() === 'connected') {
            Promise.resolve(Entry.hwLite.disconnect()).finally(doConnect);
        } else {
            doConnect();
        }
    }

    /**
     * 현재 연결된 하드웨어 해제
     */
    function disconnectCurrentHardware() {
        if (!window.Entry || !Entry.hwLite) return;
        try {
            Entry.hwLite.removeHardwareLiteModule();
        } catch (e) {
            console.warn('removeHardwareLiteModule fallback to disconnect:', e);
            if (typeof Entry.hwLite.disconnect === 'function') {
                Entry.hwLite.disconnect();
            }
        }
        setTimeout(function () {
            updateHardwareStatusUI();
            renderStatusBanner();
            renderHardwareGrid();
        }, 150);
    }

    /**
     * 상단 헤더의 하드웨어 연결 상태 버튼 UI 갱신
     */
    function updateHardwareStatusUI() {
        var headerBtn = document.getElementById('hw-lite-header-btn');
        if (!headerBtn) return;

        var hwLite = window.Entry && Entry.hwLite;
        var status = hwLite ? hwLite.getStatus() : 'disconnected';
        var hwModule = hwLite && hwLite.hwModule;

        headerBtn.classList.remove('connected', 'failed');
        if (status === 'connected' && hwModule) {
            var title = (hwModule.title && hwModule.title.ko) || hwModule.name;
            headerBtn.classList.add('connected');
            headerBtn.textContent = '🟢 ' + title + ' 연결됨';
            headerBtn.title = title + ' 연결 중 (클릭하여 관리/해제)';
        } else if (status === 'connectFailed' && hwModule) {
            headerBtn.classList.add('failed');
            headerBtn.textContent = '🟡 하드웨어 재연결';
            headerBtn.title = '하드웨어 연결이 끊어졌습니다. 클릭하여 다시 연결하세요.';
        } else {
            headerBtn.textContent = '🔌 하드웨어 연결';
            headerBtn.title = 'USB 또는 블루투스로 하드웨어 직접 연결 (WebSerial / WebBLE)';
        }
    }

    /**
     * 모달 열기
     */
    function openHardwareLiteModal() {
        injectModalDOM();
        var overlay = document.getElementById('hw-lite-modal');
        if (!overlay) return;

        // 현재 선택/연결된 보드가 없으면 버튼 초기화
        var connectBtn = document.getElementById('hw-lite-connect-btn');
        if (connectBtn && !_selectedModuleId) {
            connectBtn.disabled = true;
            connectBtn.textContent = '🔌 연결하기';
        }

        renderStatusBanner();
        renderHardwareGrid();
        overlay.classList.add('open');

        var searchInput = document.getElementById('hw-lite-search-input');
        if (searchInput) {
            setTimeout(function () { searchInput.focus(); }, 50);
        }
    }

    /**
     * 모달 닫기
     */
    function closeHardwareLiteModal() {
        var overlay = document.getElementById('hw-lite-modal');
        if (overlay) {
            overlay.classList.remove('open');
        }
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    /**
     * EntryJS 이벤트 리스너 등록 (Entry.init 이후 호출)
     */
    function initHardwareLiteManager() {
        if (_isInitialized) return;
        if (!window.Entry) return;
        _isInitialized = true;

        registerScienceboxLiteModules();
        injectModalDOM();

        // 엔트리 좌측 '하드웨어' 탭의 [하드웨어 연결(WebSerial/BLE)] 버튼 클릭 시 모달 오픈
        Entry.addEventListener('openHardwareLiteBlockManager', function () {
            openHardwareLiteModal();
        });

        // 하드웨어 연결 상태 변경 시 상단 헤더 버튼 동기화
        Entry.addEventListener('hwLiteChanged', function () {
            updateHardwareStatusUI();
        });

        // 초기 상태 반영 (하드웨어 탭에 arduinoLiteSupported 버튼 노출 보장)
        if (Entry.hwLite && typeof Entry.hwLite.refreshHardwareLiteBlockMenu === 'function') {
            setTimeout(function () {
                Entry.hwLite.refreshHardwareLiteBlockMenu();
                updateHardwareStatusUI();
            }, 400);
        } else {
            updateHardwareStatusUI();
        }
    }

    window.EntryHwLiteManager = {
        init: initHardwareLiteManager,
        openModal: openHardwareLiteModal,
        closeModal: closeHardwareLiteModal,
        disconnect: disconnectCurrentHardware,
        updateStatus: updateHardwareStatusUI,
        getModules: getHardwareLiteModules
    };
})(window);
