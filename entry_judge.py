# -*- coding: utf-8 -*-
"""
엔트리(EntryJS) 자동 채점 엔진 모듈입니다.
사용자가 제출한 엔트리 프로젝트 JSON 데이터를 파싱(Parsing)하고 분석하여,
문제에 설정된 채점 규칙(grading_rules)에 부합하는지 정적 분석(Static Analysis)을 수행합니다.
"""

import json


class EntryJudge:
    """
    엔트리 프로젝트 코드를 파싱하고 채점 규칙에 맞춰 검증을 수행하는 채점 클래스입니다.
    """

    # 캔버스 좌표·UI 메타데이터 등 실행 로직과 무관한 키 (초기 코드 대비 변경 여부 비교 시 제외)
    _VOLATILE_BLOCK_KEYS = {
        'id', 'x', 'y', 'movable', 'deletable', 'emphasized',
        'readOnly', 'copyable', 'extensions', 'assemble', 'isComment',
    }

    def __init__(self, project_data_str, initial_data_str=None):
        """
        초기화 메서드입니다.
        :param project_data_str: 사용자가 제출한 엔트리 프로젝트 JSON 문자열 또는 dict
        :param initial_data_str: (선택) 문제의 초기 프로젝트 JSON 문자열 또는 dict
        """
        self.raw_data = project_data_str
        self.project = {}
        self.parse_success = False
        self.initial_project = None

        if project_data_str:
            parsed = self._safe_parse_dict(project_data_str)
            if parsed is not None:
                self.project = parsed
                self.parse_success = True

        if initial_data_str:
            self.initial_project = self._safe_parse_dict(initial_data_str)

    def _safe_parse_dict(self, data):
        try:
            val = data
            if isinstance(val, str):
                val = json.loads(val)
            if isinstance(val, str):
                val = json.loads(val)
            if isinstance(val, dict):
                return val
        except Exception as e:
            print(f"[채점 에러] JSON 파싱 실패: {e}")
        return None

    def _get_object_by_name_from(self, project, object_name):
        if not isinstance(project, dict) or 'objects' not in project:
            return None
        for obj in project.get('objects', []):
            if isinstance(obj, dict) and obj.get('name') == object_name:
                return obj
        return None

    def get_object_by_name(self, object_name):
        """
        오브젝트 이름을 기반으로 프로젝트 내의 오브젝트 정보를 가져옵니다.
        :param object_name: 찾고자 하는 오브젝트 이름 (예: "구름")
        :return: 오브젝트 딕셔너리 또는 None
        """
        if not self.parse_success:
            return None
        return self._get_object_by_name_from(self.project, object_name)

    def _get_script_data(self, obj):
        """오브젝트에서 script 데이터를 안전하게 파싱하여 리스트/딕셔너리로 반환합니다."""
        if not obj or not isinstance(obj, dict):
            return []
        script = obj.get('script', [])
        if isinstance(script, str):
            try:
                return json.loads(script)
            except Exception:
                return []
        elif isinstance(script, (list, dict)):
            return script
        return []

    def _get_function_scripts_from(self, project):
        if not isinstance(project, dict):
            return []
        scripts = []
        for fn in project.get('functions', []):
            if not isinstance(fn, dict):
                continue
            content = fn.get('content', [])
            if isinstance(content, str):
                try:
                    content = json.loads(content)
                except Exception:
                    content = []
            if isinstance(content, list):
                scripts.extend(content)
        return scripts

    def _get_function_scripts(self):
        """프로젝트 내 functions 배열에서 모든 함수의 content 스크립트를 파싱하여 반환합니다."""
        if not self.parse_success:
            return []
        return self._get_function_scripts_from(self.project)

    def _get_target_script(self, project, object_name):
        if object_name == "__functions__":
            return self._get_function_scripts_from(project)
        obj = self._get_object_by_name_from(project, object_name)
        if not obj:
            return []
        return self._get_script_data(obj)

    def _canonicalize_node(self, node):
        """
        블록 트리를 실행 로직 관점으로 정규화합니다.
        캔버스 좌표(x, y), 내부 id, 빈 statements, null 플레이스홀더 등을 제거하여
        EntryJS 로드/내보내기 전후의 무의미한 차이를 무시하고 실제 코드 변경만 감지합니다.
        """
        if isinstance(node, list):
            return [self._canonicalize_node(item) for item in node if item is not None]
        if isinstance(node, dict):
            node_type = node.get('type')
            # EntryJS 로드/내보내기 시 원시 리터럴("#FFFFFF" 등)이 {"type": "number"|"text", "params": [val]}로
            # 감싸지거나 text↔number 래퍼가 상호 변환되는 차이를 무시하기 위해 단일 스칼라 리터럴 래퍼는 값으로 언래핑합니다.
            if (
                node_type in ('number', 'text')
                and not node.get('statements')
                and not node.get('next')
            ):
                raw_params = [p for p in (node.get('params') or []) if p is not None]
                if len(raw_params) == 1 and not isinstance(raw_params[0], (dict, list)):
                    return self._canonicalize_node(raw_params[0])

            out = {}
            if 'type' in node:
                out['type'] = node_type
            if 'params' in node and node['params']:
                c_params = [self._canonicalize_node(p) for p in node['params'] if p is not None]
                if c_params:
                    out['params'] = c_params
            if 'statements' in node and node['statements']:
                c_stmts = [self._canonicalize_node(s) for s in node['statements']]
                if any(c_stmts):
                    out['statements'] = c_stmts
            if 'next' in node and node['next']:
                out['next'] = self._canonicalize_node(node['next'])
            return out
        if isinstance(node, (int, float)) and not isinstance(node, bool):
            # 100.0 -> "100", 0.3 -> "0.3"
            if float(node).is_integer():
                return str(int(node))
            return str(node)
        if isinstance(node, str):
            return node.strip()
        return node

    def _canonicalize_thread(self, thread):
        """
        단일 스레드의 정규화된 블록 리스트를 생성합니다.
        구버전 .ent의 평면 function_create([function_create, b1, b2, ...])와
        신버전 EntryJS가 exportProject() 시 감싸는 중첩 형태([function_create(statements=[[b1, b2, ...]])])를
        동일한 평면 시퀀스로 통일하여, 수정 없이 로드·내보내기만 해도 변경으로 오탐지되는 문제를 방지합니다.
        """
        c_th = self._canonicalize_node(thread)
        if not isinstance(c_th, list):
            return c_th
        out = []
        for blk in c_th:
            if isinstance(blk, dict) and blk.get('type') in ('function_create', 'function_create_value'):
                stmts = blk.pop('statements', None)
                out.append(blk)
                if stmts:
                    for st in stmts:
                        if isinstance(st, list):
                            out.extend(st)
                        elif st is not None:
                            out.append(st)
            else:
                out.append(blk)
        return out

    def _canonical_script_signature(self, script_data):
        if not isinstance(script_data, list):
            return json.dumps(self._canonicalize_node(script_data), sort_keys=True, ensure_ascii=False)
        threads = script_data if (script_data and isinstance(script_data[0], list)) else [script_data]
        thread_sigs = []
        for th in threads:
            c_th = self._canonicalize_thread(th)
            if c_th:
                thread_sigs.append(json.dumps(c_th, sort_keys=True, ensure_ascii=False))
        thread_sigs.sort()
        return json.dumps(thread_sigs, ensure_ascii=False)

    def is_target_changed(self, object_name):
        """특정 오브젝트(또는 '__functions__')의 코드가 초기 프로젝트 대비 실제로 변경되었는지 확인합니다."""
        if not self.parse_success or not self.initial_project:
            return True
        cur_sig = self._canonical_script_signature(self._get_target_script(self.project, object_name))
        init_sig = self._canonical_script_signature(self._get_target_script(self.initial_project, object_name))
        return cur_sig != init_sig

    def is_project_unchanged(self):
        """프로젝트 전체(모든 오브젝트 스크립트 및 모든 함수)가 초기 상태와 동일한지 확인합니다."""
        if not self.parse_success or not self.initial_project:
            return False
        # 1. 모든 오브젝트 비교
        init_objs = {
            o.get('name'): self._canonical_script_signature(self._get_script_data(o))
            for o in self.initial_project.get('objects', [])
            if isinstance(o, dict) and o.get('name')
        }
        cur_objs = {
            o.get('name'): self._canonical_script_signature(self._get_script_data(o))
            for o in self.project.get('objects', [])
            if isinstance(o, dict) and o.get('name')
        }
        if init_objs != cur_objs:
            return False
        # 2. 모든 함수 비교
        init_fn_sig = self._canonical_script_signature(self._get_function_scripts_from(self.initial_project))
        cur_fn_sig = self._canonical_script_signature(self._get_function_scripts_from(self.project))
        return init_fn_sig == cur_fn_sig

    def _build_id_name_map(self):
        """메시지/변수/오브젝트 ID를 사람이 읽을 수 있는 이름으로 매핑하는 테이블을 생성합니다."""
        id_map = {}
        if not isinstance(self.project, dict):
            return id_map
        for msg in self.project.get('messages', []):
            if isinstance(msg, dict) and msg.get('id') and msg.get('name'):
                id_map[str(msg['id'])] = str(msg['name']).strip()
        for var in self.project.get('variables', []):
            if isinstance(var, dict) and var.get('id') and var.get('name'):
                id_map[str(var['id'])] = str(var['name']).strip()
        for obj in self.project.get('objects', []):
            if isinstance(obj, dict) and obj.get('id') and obj.get('name'):
                id_map[str(obj['id'])] = str(obj['name']).strip()
        return id_map

    def _extract_param_tokens(self, node, id_map, tokens):
        """블록의 params 트리에서 리터럴 값, 블록 타입, 해석된 메시지/변수/오브젝트 이름을 모두 수집합니다."""
        if node is None:
            return
        if isinstance(node, list):
            for item in node:
                self._extract_param_tokens(item, id_map, tokens)
        elif isinstance(node, dict):
            if 'type' in node:
                tokens.add(str(node['type']))
            if 'params' in node and node['params']:
                self._extract_param_tokens(node['params'], id_map, tokens)
        elif isinstance(node, (int, float)) and not isinstance(node, bool):
            s = str(int(node)) if float(node).is_integer() else str(node)
            tokens.add(s)
        elif isinstance(node, str):
            s = node.strip()
            if s:
                tokens.add(s)
                if s in id_map:
                    tokens.add(id_map[s])

    def _traverse_blocks(self, block_data, callback):
        """
        블록 데이터 트리를 깊이 우선 탐색(DFS) 방식으로 재귀 순회하며 콜백 함수를 실행합니다.
        엔트리 블록은 리스트 내에 딕셔너리 형태로 들어있고, 하위 블록은 'statements'나 'params' 등에 중첩됩니다.
        :param block_data: 순회할 블록 데이터 (리스트 또는 딕셔너리)
        :param callback: 각 블록 딕셔너리를 인자로 받아 처리하는 함수
        """
        if isinstance(block_data, list):
            for item in block_data:
                self._traverse_blocks(item, callback)
        elif isinstance(block_data, dict):
            # 현재 블록 처리
            callback(block_data)

            # 1. 다음 연결된 블록 순회 (next 링크 지원)
            if 'next' in block_data and block_data['next']:
                self._traverse_blocks(block_data['next'], callback)

            # 2. 내부 구문 순회 (statements - 루프나 조건문 내부 블록 목록들)
            if 'statements' in block_data and block_data['statements']:
                self._traverse_blocks(block_data['statements'], callback)

            # 3. 매개변수나 계산식 내의 블록 순회 (params)
            if 'params' in block_data and block_data['params']:
                self._traverse_blocks(block_data['params'], callback)

    def _flatten_thread_types(self, node):
        """
        단일 스레드 내의 블록들을 실행 순서(DFS 전위 순회)대로 펼쳐 블록 타입 리스트를 반환합니다.
        반복문(repeat_inf, repeat_basic, repeat_while_true) 및 조건문(_if, if_else) 내부의
        statements 블록들도 부모 블록 바로 뒤에 이어지도록 펼칩니다.
        """
        types = []
        if isinstance(node, list):
            for item in node:
                types.extend(self._flatten_thread_types(item))
        elif isinstance(node, dict):
            if 'type' in node:
                types.append(node['type'])
            if node.get('statements'):
                types.extend(self._flatten_thread_types(node['statements']))
            if node.get('next'):
                types.extend(self._flatten_thread_types(node['next']))
        return types

    def count_block_type(self, object_name, target_block_type):
        """특정 오브젝트(또는 '__functions__')에 특정 타입의 블록이 몇 개 존재하는지 반환합니다."""
        script_data = self._get_target_script(self.project, object_name)
        if not script_data:
            return 0
        count = 0

        def counter(block):
            nonlocal count
            if isinstance(block, dict) and block.get('type') == target_block_type:
                count += 1

        self._traverse_blocks(script_data, counter)
        return count

    def has_block_type(self, object_name, target_block_type, min_count=1):
        """
        특정 오브젝트에 특정 타입의 블록이 min_count개 이상 존재하는지 확인합니다.
        :param object_name: 대상 오브젝트 이름 (또는 "__functions__")
        :param target_block_type: 찾을 블록 타입 (예: "send_signal")
        :param min_count: 최소 개수 (기본 1)
        :return: 존재 여부 (Boolean)
        """
        return self.count_block_type(object_name, target_block_type) >= min_count

    def has_block_with_params(self, object_name, target_block_type, expected_values):
        """
        특정 오브젝트(또는 '__functions__')에 target_block_type 블록이 존재하고,
        그 파라미터(중첩 수식·변수명·신호명·숫자/문자 리터럴 포함)에 expected_values가 모두 포함되어 있는지 확인합니다.
        """
        script_data = self._get_target_script(self.project, object_name)
        if not script_data:
            return False
        id_map = self._build_id_name_map()
        expected = [str(v).strip() for v in (expected_values or []) if str(v).strip()]
        found = False

        def check_block(block):
            nonlocal found
            if found or not isinstance(block, dict):
                return
            if block.get('type') != target_block_type:
                return
            tokens = set()
            self._extract_param_tokens(block.get('params'), id_map, tokens)
            if all(val in tokens for val in expected):
                found = True

        self._traverse_blocks(script_data, check_block)
        return found

    def check_sequence(self, object_name, required_sequence):
        """
        특정 오브젝트 내의 단일 스레드에 지정된 블록들이 순서대로 조립되어 있는지 확인합니다.
        반복문/조건문(C-블록)의 statements 내부 블록과 next 체인을 모두 DFS 전위 순회로 펼쳐서
        같은 스레드 내 순서 부분 수열(ordered subsequence)로 검증합니다.
        :param object_name: 대상 오브젝트 이름 (또는 "__functions__")
        :param required_sequence: 반드시 지켜야 하는 블록 타입 순서 리스트
        :return: 순서 준수 여부 (Boolean)
        """
        if not required_sequence:
            return False

        script_data = self._get_target_script(self.project, object_name)
        if not script_data:
            return False

        if isinstance(script_data, list):
            threads = script_data if (script_data and isinstance(script_data[0], list)) else [script_data]
        else:
            threads = [script_data]

        for thread in threads:
            flat_types = self._flatten_thread_types(thread)
            it = iter(flat_types)
            if all(req_type in it for req_type in required_sequence):
                return True

        return False

    def _expand_sibling_level(self, node):
        """
        같은 중첩 깊이(형제 레벨)의 블록들만 순서대로 펼칩니다.
        반복문/조건문 내부(statements)로는 내려가지 않고, 리스트 원소와 next 체인만 펼칩니다.
        """
        siblings = []
        if isinstance(node, list):
            for item in node:
                siblings.extend(self._expand_sibling_level(item))
        elif isinstance(node, dict):
            siblings.append(node)
            if node.get('next'):
                siblings.extend(self._expand_sibling_level(node['next']))
        return siblings

    def _match_block_spec(self, block, spec, id_map):
        """단일 블록이 구조 패턴 spec(문자열 또는 dict)과 일치하는지 재귀적으로 검증합니다."""
        if not isinstance(block, dict):
            return False
        if isinstance(spec, str):
            return block.get('type') == spec
        if not isinstance(spec, dict):
            return False

        expected_type = spec.get('type')
        if expected_type:
            if isinstance(expected_type, list):
                if block.get('type') not in expected_type:
                    return False
            elif block.get('type') != expected_type:
                return False

        expected_params = spec.get('params')
        if expected_params:
            tokens = set()
            self._extract_param_tokens(block.get('params'), id_map, tokens)
            if not all(str(v).strip() in tokens for v in expected_params if str(v).strip()):
                return False

        expected_stmts = spec.get('statements')
        if expected_stmts:
            actual_stmts = block.get('statements') or []
            if not isinstance(actual_stmts, list) or len(actual_stmts) < len(expected_stmts):
                return False
            for idx, branch_pattern in enumerate(expected_stmts):
                if not branch_pattern:
                    continue
                if not self._match_level_pattern(actual_stmts[idx], branch_pattern, id_map):
                    return False

        forbid_types = spec.get('forbid_in_statements')
        if forbid_types:
            found_forbidden = False

            def _check_forbid(b):
                nonlocal found_forbidden
                if isinstance(b, dict) and b.get('type') in forbid_types:
                    found_forbidden = True

            self._traverse_blocks(block.get('statements') or [], _check_forbid)
            if found_forbidden:
                return False

        return True

    def _match_level_pattern(self, level_node, pattern, id_map):
        """같은 형제 레벨 블록 시퀀스 내에서 pattern의 각 spec이 순서대로 일치하는지 확인합니다."""
        siblings = self._expand_sibling_level(level_node)
        pos = 0
        for spec in pattern:
            matched = False
            while pos < len(siblings):
                cur_blk = siblings[pos]
                pos += 1
                if self._match_block_spec(cur_blk, spec, id_map):
                    matched = True
                    break
            if not matched:
                return False
        return True

    def check_structure(self, object_name, pattern):
        """
        특정 오브젝트(또는 '__functions__') 내 단일 스레드가 지정된 중첩 구조(pattern)를
        정확히 준수하는지(반복문/조건문 안쪽 vs 바깥쪽 구분 및 파라미터 포함) 검증합니다.
        """
        if not pattern:
            return False

        script_data = self._get_target_script(self.project, object_name)
        if not script_data:
            return False

        if isinstance(script_data, list):
            threads = script_data if (script_data and isinstance(script_data[0], list)) else [script_data]
        else:
            threads = [script_data]

        id_map = self._build_id_name_map()
        for thread in threads:
            if self._match_level_pattern(thread, pattern, id_map):
                return True

        return False

    def judge_by_rules(self, grading_rules_str):
        """
        지정된 채점 규칙 문자열(JSON)에 따라 총점을 채점합니다.
        :param grading_rules_str: 채점 규칙 정의 JSON 문자열
        :return: (score, total_points, details_list) - 획득 점수, 총점, 상세 채점 결과 목록
        """
        # 규칙 파싱
        try:
            rules = json.loads(grading_rules_str) if grading_rules_str else []
        except Exception as e:
            print(f"[채점 에러] grading_rules 파싱 실패: {e}")
            return 0, 0, [{"error": "채점 규칙 파싱 실패"}]

        total_points = 0
        earned_score = 0
        details = []

        if not self.parse_success:
            # 제출한 코드 파싱이 아예 실패한 경우 모든 채점 항목 0점 처리
            for rule in rules:
                points = rule.get('points', 10)
                total_points += points
                details.append({
                    "rule_name": rule.get("name", "미지정 규칙"),
                    "passed": False,
                    "score": 0,
                    "max_score": points,
                    "reason": "제출 코드의 JSON 구조가 깨져 파싱할 수 없습니다."
                })
            return 0, total_points, details

        # 초기 프로젝트와 완전히 동일한 경우(아무것도 수정하지 않고 제출) 0점 처리
        if self.initial_project and self.is_project_unchanged():
            for rule in rules:
                points = rule.get('points', 10)
                total_points += points
                details.append({
                    "rule_name": rule.get("name", "미지정 규칙"),
                    "passed": False,
                    "score": 0,
                    "max_score": points,
                    "reason": "초기 코드에서 수정된 내용이 없습니다. 지시사항에 맞게 블록을 작성하거나 수정해 주세요."
                })
            return 0, total_points, details

        # 각 규칙 항목을 채점
        for rule in rules:
            rule_name = rule.get('name', '블록 검증')
            rule_type = rule.get('type')  # 'has_block', 'sequence', 'block_param', 'target_changed'
            object_name = rule.get('object_name')
            points = rule.get('points', 10)
            require_changed = rule.get('require_changed', False)
            total_points += points

            passed = False
            reason = ""

            if require_changed and self.initial_project and not self.is_target_changed(object_name):
                passed = False
                target_label = "함수" if object_name == "__functions__" else f"오브젝트 '{object_name}'"
                reason = f"{target_label}의 코드가 초기 상태에서 수정되지 않았습니다."
            elif rule_type == 'has_block':
                target_block = rule.get('target_block')
                min_count = int(rule.get('min_count', 1))
                expected_params = rule.get('expected_params')
                if expected_params:
                    passed = self.has_block_with_params(object_name, target_block, expected_params)
                    if passed:
                        reason = f"'{object_name}'에 '{target_block}' 블록(값: {expected_params})이 올바르게 구성되었습니다."
                    else:
                        reason = f"'{object_name}'에 '{target_block}' 블록 또는 지정된 값({expected_params})이 누락되었습니다."
                else:
                    passed = self.has_block_type(object_name, target_block, min_count=min_count)
                    if passed:
                        reason = f"오브젝트 '{object_name}'에 '{target_block}' 블록이 존재합니다."
                    else:
                        reason = f"오브젝트 '{object_name}'에 '{target_block}' 블록이 누락되었습니다."

            elif rule_type == 'sequence':
                sequence = rule.get('sequence', [])
                passed = self.check_sequence(object_name, sequence)
                if passed:
                    reason = f"오브젝트 '{object_name}'에 지정된 블록 순서 {sequence}가 올바르게 구성되었습니다."
                else:
                    reason = f"오브젝트 '{object_name}'에 지정된 블록 순서 {sequence}가 유실되었거나 올바르지 않습니다."

            elif rule_type == 'structure':
                pattern = rule.get('pattern', [])
                passed = self.check_structure(object_name, pattern)
                if passed:
                    reason = f"오브젝트 '{object_name}'의 블록 배치(반복/조건 안팎 위치 및 값)가 지시사항과 일치합니다."
                else:
                    reason = f"오브젝트 '{object_name}'의 블록 위치(반복문/조건문 안쪽·바깥쪽) 또는 입력값이 지시사항과 다릅니다."

            elif rule_type == 'block_param':
                target_block = rule.get('target_block')
                expected_values = rule.get('expected_values', [])
                passed = self.has_block_with_params(object_name, target_block, expected_values)
                if passed:
                    reason = f"'{object_name}'의 '{target_block}' 블록에 필요한 값({expected_values})이 올바르게 설정되었습니다."
                else:
                    reason = f"'{object_name}'의 '{target_block}' 블록에 필요한 값({expected_values})이 올바르게 설정되지 않았습니다."

            elif rule_type == 'target_changed':
                target_label = "함수" if object_name == "__functions__" else f"오브젝트 '{object_name}'"
                changed = self.is_target_changed(object_name)
                required_blocks = rule.get('required_blocks', [])
                missing_blocks = [b for b in required_blocks if not self.has_block_type(object_name, b)]
                if not changed:
                    passed = False
                    reason = f"{target_label}의 코드가 초기 상태에서 수정되지 않았습니다."
                elif missing_blocks:
                    passed = False
                    reason = f"{target_label}에 필수 블록({missing_blocks})이 누락되었습니다."
                else:
                    passed = True
                    reason = f"{target_label}의 코드가 지시사항에 맞게 수정되었습니다."
            else:
                reason = "알 수 없는 채점 규칙 형식입니다."

            earned_points = points if passed else 0
            earned_score += earned_points

            details.append({
                "rule_name": rule_name,
                "passed": passed,
                "score": earned_points,
                "max_score": points,
                "reason": reason
            })

        return earned_score, total_points, details
