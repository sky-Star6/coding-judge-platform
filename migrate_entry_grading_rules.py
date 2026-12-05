# -*- coding: utf-8 -*-
"""
엔트리(COS) 채점 규칙(entry_problems.grading_rules) 일괄 정비 마이그레이션 스크립트입니다.
- 실행 전 judge_db.sqlite 자동 백업 생성
- 멱등성(Idempotent) 보장: 여러 번 실행해도 안전하게 동일한 결과 유지
- ID=6 (3급 1회 3번 할리갈리 카드) change_effect_amount -> add_effect_amount 수정
- 초기 상태에서 100점/부분점수가 나오던 40개 문제에 함수 수정(__functions__) 및 require_changed/expected_params 검증 추가
"""

import json
import os
import shutil
import sqlite3
from datetime import datetime

from entry_judge import EntryJudge


DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "judge_db.sqlite")

# 1. 메인 오브젝트 뼈대만 검사하던 함수 편집 문제 (25개)
FN_SKELETON_ONLY_IDS = [
    37, 38, 39, 40, 41, 42, 43,
    47, 48, 49, 52, 53, 57, 58,
    66, 67, 68, 70, 71,
    76, 77, 78, 79, 86, 90,
]

# 2. 저장소 함수 + 메인 정렬 루프 둘 다 수정해야 하는 문제 (2개)
BOTH_FN_AND_OBJ_IDS = [73, 83]

# 3. 초기 코드 수정형 문제 (13개)
REQUIRE_CHANGED_OBJ_IDS = [5, 12, 13, 16, 22, 23, 32, 33, 60, 72, 82, 87, 93]


def backup_db(db_path):
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_path = f"{db_path}.backup_entry_grading_{ts}.sqlite"
    shutil.copy2(db_path, backup_path)
    print(f"[Backup] {backup_path}")
    return backup_path


def migrate(db_path=DB_PATH):
    if not os.path.exists(db_path):
        raise FileNotFoundError(f"DB 파일을 찾을 수 없습니다: {db_path}")

    backup_db(db_path)

    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    updated = 0

    # 0. ID=6 (3급 1회 3번 할리갈리 카드): '색깔 효과를 50만큼 주기'는 add_effect_amount
    cur.execute("SELECT grading_rules FROM entry_problems WHERE id = 6")
    row6 = cur.fetchone()
    if row6 and row6[0]:
        rules6 = json.loads(row6[0])
        changed6 = False
        for r in rules6:
            if r.get("type") == "sequence" and "change_effect_amount" in r.get("sequence", []):
                r["sequence"] = [
                    "add_effect_amount" if b == "change_effect_amount" else b
                    for b in r["sequence"]
                ]
                changed6 = True
        if changed6:
            cur.execute(
                "UPDATE entry_problems SET grading_rules = ? WHERE id = 6",
                (json.dumps(rules6, ensure_ascii=False),),
            )
            updated += 1
            print("[Fixed ID=6] change_effect_amount -> add_effect_amount")

    # 0-2. ID=64 (1급 1회 1번 수산화나트륨 분자 결합): '방향' -> '이동방향' 및 rotate_relative -> direction_relative
    cur.execute("SELECT description, grading_rules FROM entry_problems WHERE id = 64")
    row64 = cur.fetchone()
    if row64:
        desc64, rules64_str = row64
        new_desc64 = (desc64 or "").replace(
            "오브젝트의 방향을 <span class=\"cos-val\">'-30'</span>",
            "오브젝트의 이동방향을 <span class=\"cos-val\">'-30'</span>",
        )
        rules64 = json.loads(rules64_str) if rules64_str else []
        changed64_rules = False
        for r in rules64:
            if r.get("type") == "sequence" and "rotate_relative" in r.get("sequence", []):
                r["sequence"] = [
                    "direction_relative" if b == "rotate_relative" else b
                    for b in r["sequence"]
                ]
                changed64_rules = True
        if new_desc64 != desc64 or changed64_rules:
            cur.execute(
                "UPDATE entry_problems SET description = ?, grading_rules = ? WHERE id = 64",
                (new_desc64, json.dumps(rules64, ensure_ascii=False)),
            )
            updated += 1
            print("[Fixed ID=64] 방향 -> 이동방향, rotate_relative -> direction_relative")

    # 1. 함수 편집 문제 (25개)
    for pid in FN_SKELETON_ONLY_IDS:
        cur.execute("SELECT grading_rules FROM entry_problems WHERE id = ?", (pid,))
        row = cur.fetchone()
        if not row or not row[0]:
            continue
        rules = json.loads(row[0])
        if any(r.get("object_name") == "__functions__" and r.get("type") == "target_changed" for r in rules):
            continue
        new_rules = []
        if rules:
            r0 = dict(rules[0])
            r0["points"] = 30
            new_rules.append(r0)
        new_rules.append({
            "name": "함수 내부 코드 작성 및 수정 (초기 상태 대비 변경 검증)",
            "type": "target_changed",
            "object_name": "__functions__",
            "points": 70,
        })
        cur.execute(
            "UPDATE entry_problems SET grading_rules = ? WHERE id = ?",
            (json.dumps(new_rules, ensure_ascii=False), pid),
        )
        updated += 1

    # 2. 선택정렬 문제 (ID 73, 83)
    for pid in BOTH_FN_AND_OBJ_IDS:
        cur.execute("SELECT grading_rules FROM entry_problems WHERE id = ?", (pid,))
        row = cur.fetchone()
        if not row or not row[0]:
            continue
        rules = json.loads(row[0])
        if any(r.get("object_name") == "__functions__" and r.get("type") == "target_changed" for r in rules):
            continue
        new_rules = [
            {
                "name": "저장소 함수: 4번 반복 리스트 추가 및 변수 증가 코드 작성",
                "type": "target_changed",
                "object_name": "__functions__",
                "points": 40,
            }
        ]
        if len(rules) >= 2:
            r1 = dict(rules[1])
            r1["points"] = 60
            r1["require_changed"] = True
            new_rules.append(r1)
        cur.execute(
            "UPDATE entry_problems SET grading_rules = ? WHERE id = ?",
            (json.dumps(new_rules, ensure_ascii=False), pid),
        )
        updated += 1

    # 3. 초기 코드 수정형 문제 (13개)
    for pid in REQUIRE_CHANGED_OBJ_IDS:
        cur.execute("SELECT initial_data, grading_rules FROM entry_problems WHERE id = ?", (pid,))
        row = cur.fetchone()
        if not row or not row[1]:
            continue
        init_data, rules_str = row
        rules = json.loads(rules_str)
        judge_no_init = EntryJudge(init_data)
        _, _, details = judge_no_init.judge_by_rules(rules_str)
        new_rules = []
        changed = False
        for i, r in enumerate(rules):
            r_copy = dict(r)
            if i < len(details) and details[i].get("passed") and not r_copy.get("require_changed"):
                r_copy["require_changed"] = True
                changed = True
            new_rules.append(r_copy)
        if pid == 12 and new_rules and new_rules[0].get("expected_params") != ["1"]:
            new_rules[0]["expected_params"] = ["1"]
            changed = True
        elif pid == 22 and len(new_rules) > 1 and new_rules[1].get("expected_params") != ["0.3"]:
            new_rules[1]["expected_params"] = ["0.3"]
            changed = True
        if changed:
            cur.execute(
                "UPDATE entry_problems SET grading_rules = ? WHERE id = ?",
                (json.dumps(new_rules, ensure_ascii=False), pid),
            )
            updated += 1

    conn.commit()

    # 검증: 전체 90문제 초기 상태 제출 시 0점 확인
    cur.execute("SELECT id, title, initial_data, grading_rules FROM entry_problems ORDER BY id")
    rows = cur.fetchall()
    bad = []
    for pid, title, init_data, rules_str in rows:
        j = EntryJudge(init_data, initial_data_str=init_data)
        score, total, _ = j.judge_by_rules(rules_str)
        if score != 0 or total != 100:
            bad.append((pid, title, score, total))
    conn.close()

    print(f"[Done] Updated {updated} problems. Total verified: {len(rows)}, init-pass failures: {len(bad)}")
    if bad:
        raise RuntimeError(f"초기 상태 검증 실패: {bad}")


if __name__ == "__main__":
    migrate()
