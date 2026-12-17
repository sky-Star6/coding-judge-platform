from flask import Flask, redirect, request, jsonify, send_file, send_from_directory, render_template, session
from flask_cors import CORS
from functools import wraps
import sqlite3
import os
import re
import json
import io
import shutil
import secrets
from datetime import datetime, timezone
import urllib.parse
import simple_judge
from entry_judge import EntryJudge

app = Flask(__name__)
# 세션 서명 키는 운영 환경에서 반드시 배포 비밀 관리자로 주입해야 합니다.
# 테스트는 매 실행마다 무작위 키를 사용하며, 고정된 개발용 키를 절대 폴백으로 사용하지 않습니다.
_secret_key = os.environ.get('SECRET_KEY')
if not _secret_key:
    # 로컬 개발 환경(Windows)이거나 FLASK_TESTING이 1인 경우 임시 키 사용
    if os.environ.get('FLASK_TESTING') == '1' or os.name == 'nt':
        print("[경고] SECRET_KEY가 설정되지 않아 임시 난수 키를 사용합니다. (로컬 개발용)")
        _secret_key = secrets.token_urlsafe(48)
    else:
        raise RuntimeError('SECRET_KEY 환경 변수가 설정되지 않았습니다.')
app.secret_key = _secret_key
CORS(app)

@app.before_request
def force_https():
    # IP 주소 또는 로컬호스트로 직접 접속할 때는 SSL 인증서가 없으므로 HTTP 유지를 허용합니다.
    host = request.headers.get('Host', '').split(':')[0]
    if re.match(r'^\d+\.\d+\.\d+\.\d+$', host) or host in ('localhost', '127.0.0.1'):
        return None
    # 일반 도메인으로 접속할 때만 HTTPS로 강제 리다이렉트(Redirect)합니다.
    if request.headers.get('X-Forwarded-Proto') == 'http':
        url = request.url.replace('http://', 'https://', 1)
        return redirect(url, code=301)

def is_beginner_user():
    """
    현재 요청을 전송한 사용자가 '기초반(beginner)' 역할인지 식별하는 함수입니다.
    보안 강화를 위해 클라이언트가 위조 가능한 요청 헤더, 쿼리 파라미터, 요청 본문, 경로 변수를 배제하고
    오직 서버 측 플라스크 세션(Flask Session)의 'role' 값만을 신뢰하여 검증합니다.
    """
    return session.get('role') == 'beginner'

@app.before_request
def restrict_beginner_access():
    """
    기초반(beginner) 사용자의 비인가 자산 및 API 직접 접근을 서버 측에서 엄격하게 차단합니다.
    기초반 계정은 materials.html 및 /materials/* 학습 자산과 인증 엔드포인트만 열람할 수 있습니다.
    그 외 index.html, user_assignments.html, judge.html 및 문제/제출/과제/포인트 API 등은
    HTML 요청 시 materials.html 리다이렉트(Redirect), API 요청 시 403 Forbidden JSON으로 거부합니다.
    """
    request_path = request.path

    # 기초반 사용자에게 허용된 안전한 화이트리스트(Allowlist) 엔드포인트 목록
    allowed_endpoints = [
        '/materials.html',
        '/materials/',
        '/materials',
        '/auth.html',
        '/settings.html',
        '/settings',
        '/api/me/preferences',
        '/api/me',
        '/api/login',
        '/api/signup',
        '/api/find-id',
        '/api/find-password',
        '/api/logout',
        '/logout',
        '/static/',
        '/home',
        '/home.html',
        '/roadmap',
        '/roadmap.html',
        '/ai_board',
        '/ai_board.html',
        '/api/ai-board',
        '/projects',
        '/projects.html',
        '/api/projects',
        '/api/ai/',
        '/block_coding',
        '/block_coding.html',
        '/block-coding',
        '/block-coding.html',
        '/entry/',
        '/api/entry/',
        '/lib/entryjs/'
    ]

    # 화이트리스트에 부합하는 경로이거나 브라우저 기본 파비콘(Favicon) 요청인 경우 통과
    if any(request_path == endpoint or request_path.startswith(endpoint) for endpoint in allowed_endpoints) or request_path == '/favicon.ico':
        return None

    # 현재 사용자가 기초반(beginner)인 경우 비인가 자산에 대한 접근 거부(Deny) 수행
    if is_beginner_user():
        # [1] HTML 페이지 직접 접근 시: 학습 자료실(materials.html)로 안전하게 리다이렉트
        if request_path in ['/', '/index.html', '/judge.html', '/user_assignments.html'] or request_path.endswith('.html'):
            return redirect('/materials.html')

        # [2] 문제/제출/과제/포인트 등 비인가 API 직접 접근 시: 403 Forbidden JSON 응답 반환
        return jsonify({"detail": "접근 권한이 없습니다. 기초반(beginner) 계정은 학습 자료실만 이용할 수 있습니다."}), 403

    return None

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_FILENAME = os.path.join(BASE_DIR, 'judge_db.sqlite')

def get_db_connection():
    # ?곗씠?곕쿋?댁뒪 荑쇰━寃곌낵瑜??뺤뀛?덈━(JSON) ?뺥깭濡??쎄쾶 蹂?섑븯湲??꾪빐 row_factory ?ㅼ젙
    conn = sqlite3.connect(DB_FILENAME)
    conn.row_factory = sqlite3.Row
    return conn

# --- ?ъ슜?먯씤利?API ---

@app.route("/api/signup", methods=["POST"])
def signup():
    """
    회원가입 요청을 처리하여 DB에 저장합니다.
    신규 회원은 SQLite 기본값에 의존하지 않고 명시적으로 'beginner'(기초반) 역할을 부여합니다.
    """
    data = request.json
    username = data.get('username')
    password = data.get('password')
    nickname = data.get('nickname')
    
    # [10단계 추가 정보]
    birth_date = data.get('birth_date', '')
    school_name = data.get('school_name', '')
    grade = data.get('grade', '')
    phone_number = normalize_phone_number(data.get('phone_number', ''))

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        # 신규 회원의 role 컬럼에 'beginner'를 명시적으로 삽입(Explicit Insert)합니다.
        cursor.execute(
            'INSERT INTO users (username, password, nickname, birth_date, school_name, grade, phone_number, role) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            (username, password, nickname, birth_date, school_name, grade, phone_number, 'beginner')
        )
        user_id = cursor.lastrowid
        conn.commit()
        return jsonify({"message": "회원가입 성공. 관리자의 승인을 대기합니다.", "user_id": user_id, "nickname": nickname}), 201
    except sqlite3.IntegrityError:
        return jsonify({"detail": "이미 존재하는 아이디입니다."}), 400
    finally:
        conn.close()

# --- ?꾩씠??李얘린 API (11?④퀎) ---
def normalize_phone_number(phone: str) -> str:
    """전화번호에서 하이픈(-)과 공백을 제거하여 정규화합니다."""
    if not phone:
        return ''
    return str(phone).replace('-', '').replace(' ', '').strip()


@app.route("/api/find-id", methods=["POST"])
def find_id():
    """?앸뀈?붿씪, ?꾪솕踰덊샇瑜??議고븯??濡쒓렇???꾩씠?붾? 諛섑솚?⑸땲??"""
    data = request.json
    birth_date = data.get('birth_date')
    phone_number = normalize_phone_number(data.get('phone_number', ''))
    
    if not birth_date or not phone_number:
         return jsonify({"detail": "생년월일과 전화번호를 입력해주세요."}), 400
         
    conn = get_db_connection()
    user = conn.execute(
        'SELECT username, nickname FROM users WHERE birth_date = ? AND phone_number = ?',
        (birth_date, phone_number)
    ).fetchone()
    conn.close()
    
    if user:
        return jsonify({"message": "?꾩씠??李얘린 ?깃났", "username": user['username'], "nickname": user['nickname']})
    else:
        return jsonify({"detail": "일치하는 계정을 찾을 수 없습니다."}), 404

# --- 鍮꾨?踰덊샇 李얘린 API (10?④퀎) ---
@app.route("/api/find-password", methods=["POST"])
def find_password():
    """?꾩씠?? ?앸뀈?붿씪, ?꾪솕踰덊샇瑜??議고븯???껋뼱踰꾨┛ 鍮꾨?踰덊샇瑜?諛섑솚?⑸땲??"""
    data = request.json
    username = data.get('username')
    birth_date = data.get('birth_date')
    phone_number = normalize_phone_number(data.get('phone_number', ''))
    
    if not username or not birth_date or not phone_number:
         return jsonify({"detail": "모든 정보를 정확히 입력해주세요."}), 400
         
    conn = get_db_connection()
    user = conn.execute(
        'SELECT password FROM users WHERE username = ? AND birth_date = ? AND phone_number = ?',
        (username, birth_date, phone_number)
    ).fetchone()
    conn.close()
    
    if user:
        return jsonify({"message": "鍮꾨?踰덊샇 李얘린 ?깃났", "password": user['password']})
    else:
        return jsonify({"detail": "?낅젰?섏떊 ?뺣낫? ?쇱튂?섎뒗 怨꾩젙??李얠쓣 ???놁뒿?덈떎."}), 404

@app.route("/api/login", methods=["POST"])
def login():
    data = request.json
    username = data.get("username")
    password = data.get("password")
    conn = get_db_connection()
    user = conn.execute("SELECT id, nickname, role, is_active FROM users WHERE username = ? AND password = ?", (username, password)).fetchone()
    conn.close()
    if user:
        if not user["is_active"]:
            return jsonify({"detail": "관리자의 가입 승인 대기 중이거나 정지된 계정입니다."}), 403

        # [서버 측 세션(Flask Session) 등록]
        # 로그인 성공 시 사용자의 고유 ID(user_id)와 역할(role)을 서버 세션에 기록합니다.
        session['user_id'] = user["id"]
        session['role'] = user["role"]

        # 기존 프론트엔드 UI의 로컬 스토리지(localStorage) 동작을 보존하기 위해 기존 JSON 응답 형식을 그대로 반환합니다.
        return jsonify({"message": "로그인 성공", "user_id": user["id"], "nickname": user["nickname"], "role": user["role"]})
    else:
        return jsonify({"detail": "아이디 또는 비밀번호가 잘못되었습니다."}), 401

@app.route("/api/logout", methods=["POST", "GET"])
@app.route("/logout", methods=["POST", "GET"])
def logout():
    """
    로그아웃(Logout) 요청을 처리하여 서버 측 세션(Flask Session)을 안전하게 초기화(Clear)합니다.
    """
    session.clear()
    if request.is_json:
        return jsonify({"message": "로그아웃 성공"})
    return redirect("/auth.html")

# --- 사용자 환경설정(Preferences) 및 CSRF 방어 모듈 ---

def _extract_origin_components(target_url):
    """
    주어진 URL 문자열에서 프로토콜 스키마(Scheme), 호스트(Host), 포트(Port)를 추출하여
    RFC 6454 웹 출처(Origin) 표준에 따라 정규화된 튜플을 반환하는 내부 헬퍼 함수입니다.

    [포트 정규화 규칙]
    - HTTP 프로토콜의 기본 포트(Default Port): 80
    - HTTPS 프로토콜의 기본 포트(Default Port): 443
    - 포트가 명시되지 않은 경우 스키마의 기본 포트로 보정하여 비교합니다.
    """
    if not target_url:
        return None
    try:
        parsed_url = urllib.parse.urlparse(target_url)
        scheme = parsed_url.scheme.lower() if parsed_url.scheme else None
        hostname = parsed_url.hostname.lower() if parsed_url.hostname else None
        port = parsed_url.port
    except (TypeError, ValueError):
        return None

    if not scheme or not hostname:
        return None

    if port is None:
        if scheme == "http":
            port = 80
        elif scheme == "https":
            port = 443

    return (scheme, hostname, port)


def verify_same_origin():
    """
    CSRF(교차 사이트 요청 위조 / Cross-Site Request Forgery) 공격을 방어하기 위해
    요청 헤더(Origin 또는 Referer)의 출처(Scheme, Host, Port)가
    현재 서버 요청 자체의 정확한 출처와 모두 일치하는지 엄격히 검증하는 함수입니다.

    [검증 규칙 / Validation Policy]
    1. Origin 또는 Referer 헤더가 최소 하나 이상 존재해야 합니다 (둘 다 누락 시 403 차단).
    2. Origin 헤더가 존재하는 경우: 스키마(Scheme), 호스트(Host), 포트(Port)가 요청 자체의 정확한 출처와 일치해야 합니다.
       (예: HTTP localhost 요청에서 https://localhost Origin은 스키마 불일치로 차단)
    3. Referer 헤더가 존재하는 경우: 스키마(Scheme), 호스트(Host), 포트(Port)가 요청 자체의 정확한 출처와 일치해야 합니다.
       (예: HTTP localhost 요청에서 https://localhost Referer는 스키마 불일치로 차단)
    4. Origin과 Referer가 모두 존재하는 경우: 두 헤더 모두 요청 자체의 출처와 일치해야 통과합니다.
    5. 출처의 스키마, 호스트, 포트가 요청과 모두 같을 때만 True를 반환합니다.
    """
    origin_header = request.headers.get("Origin")
    referer_header = request.headers.get("Referer")

    # 출처 헤더가 모두 누락된 경우 CSRF 위험 요청으로 간주하여 즉시 차단
    if not origin_header and not referer_header:
        return False

    # 현재 요청(Request) 자체의 정확한 출처(Scheme, Host, Port) 추출
    expected_origin = _extract_origin_components(request.host_url)
    if not expected_origin:
        return False

    # 1. Origin 헤더 검증
    if origin_header:
        parsed_origin = _extract_origin_components(origin_header)
        if parsed_origin != expected_origin:
            return False

    # 2. Referer 헤더 검증
    if referer_header:
        parsed_referer = _extract_origin_components(referer_header)
        if parsed_referer != expected_origin:
            return False

    return True


@app.route("/api/me/preferences", methods=["GET"])
def get_user_preferences():
    """
    현재 로그인된 사용자의 UI 테마 환경설정을 조회하는 API입니다.
    보안을 위해 클라이언트 입력 파라미터를 배제하고 오직 Flask 세션(session['user_id'])만 신뢰합니다.

    - 미인증 요청(세션 없음): 401 Unauthorized 반환
    - 저장된 설정이 없는 사용자: 기본값 {"theme": "system"} 반환
    - 저장된 설정이 있는 사용자: {"theme": 저장된값} 반환
    """
    current_user_id = session.get('user_id')
    if not current_user_id:
        return jsonify({"detail": "인증이 필요합니다. 로그인 후 이용해 주세요."}), 401

    database_connection = get_db_connection()
    try:
        preference_row = database_connection.execute(
            "SELECT theme, updated_at FROM user_preferences WHERE user_id = ?",
            (current_user_id,)
        ).fetchone()

        if preference_row:
            return jsonify({
                "theme": preference_row["theme"],
                "updated_at": preference_row["updated_at"]
            }), 200
        return jsonify({"theme": "system"}), 200
    except sqlite3.OperationalError:
        # user_preferences 테이블이 준비되지 않은 초기 상태에서도 안전하게 시스템 기본값 반환
        return jsonify({"theme": "system"}), 200
    finally:
        database_connection.close()


@app.route("/api/me/preferences", methods=["PUT"])
def update_user_preferences():
    """
    현재 로그인된 사용자의 UI 테마 환경설정을 저장(Upsert)하는 API입니다.

    [보안 및 무결성 제약사항]
    1. 인증 검증: 미인증(세션 부재) 시 401 Unauthorized를 반환합니다.
    2. CSRF 방어: 동일 출처(Same-Origin) 검증 실패 시 403 Forbidden을 반환합니다.
    3. 세션 소유권(Session Ownership): 요청 본문에 user_id 등이 포함되어도 절대 사용하지 않고 오직 session['user_id']만 적용합니다.
    4. 입력값 검증: theme은 'system', 'light', 'dark' 중 하나여야 하며, 올바른 JSON 형태여야 합니다 (위반 시 400 Bad Request).
    5. SQLite Upsert: ON CONFLICT(user_id) DO UPDATE 구문을 통해 멱등하게 갱신합니다.
    """
    # 1. 인증 상태 확인
    current_user_id = session.get('user_id')
    if not current_user_id:
        return jsonify({"detail": "인증이 필요합니다. 로그인 후 이용해 주세요."}), 401

    # 2. CSRF 동일 출처(Origin/Referer) 검증
    if not verify_same_origin():
        return jsonify({"detail": "CSRF 검증 실패: 유효하지 않거나 일치하지 않는 요청 출처(Origin)입니다."}), 403

    # 3. 요청 본문(JSON) 검증
    if not request.is_json:
        return jsonify({"detail": "JSON 형식의 요청 본문이 필요합니다."}), 400

    request_payload = request.get_json(silent=True)
    if not isinstance(request_payload, dict):
        return jsonify({"detail": "JSON 데이터는 객체(Dictionary) 형태여야 합니다."}), 400

    # 테마 설정값 검증 (요청 내 user_id 등 타 필드는 엄격히 무시)
    selected_theme = request_payload.get('theme')
    if selected_theme not in ('system', 'light', 'dark'):
        return jsonify({"detail": "유효하지 않은 테마 설정값입니다. ('system', 'light', 'dark' 중 선택해야 합니다.)"}), 400

    # 4. SQLite Upsert 쿼리 실행
    database_connection = get_db_connection()
    try:
        database_connection.execute("PRAGMA foreign_keys = ON;")
        database_connection.execute("""
            INSERT INTO user_preferences (user_id, theme, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                theme = excluded.theme,
                updated_at = CURRENT_TIMESTAMP
        """, (current_user_id, selected_theme))
        database_connection.commit()

        return jsonify({
            "message": "테마 환경설정이 안전하게 저장되었습니다.",
            "theme": selected_theme
        }), 200
    except Exception as database_error:
        database_connection.rollback()
        return jsonify({"detail": f"데이터베이스 저장 중 오류가 발생했습니다: {str(database_error)}"}), 500
    finally:
        database_connection.close()


@app.route("/api/me", methods=["GET"])
def get_current_user_profile():
    """
    현재 로그인된 사용자의 기본 계정 정보(읽기 전용)를 반환하는 API입니다.
    사용자 환경설정(settings.html) 화면에서 사용자 정보를 표시할 때 사용됩니다.
    """
    current_user_id = session.get('user_id')
    if not current_user_id:
        return jsonify({"detail": "인증이 필요합니다. 로그인 후 이용해 주세요."}), 401

    database_connection = get_db_connection()
    try:
        user_row = database_connection.execute(
            "SELECT id, username, nickname, role, created_at FROM users WHERE id = ?",
            (current_user_id,)
        ).fetchone()

        if not user_row:
            return jsonify({"detail": "사용자 계정을 찾을 수 없습니다."}), 404

        return jsonify({
            "id": user_row["id"],
            "username": user_row["username"],
            "nickname": user_row["nickname"],
            "role": user_row["role"],
            "created_at": user_row["created_at"]
        }), 200
    finally:
        database_connection.close()

# --- AI 교육과정 진도 관리 SQLite 헬퍼 함수 (AI Lesson Progress Database Helpers) ---
# 기존 임시 JSON 파일(ai_progress_store.json) 기반의 저장 로직을 완전히 대체하여,
# SQLite 데이터베이스의 ai_lesson_progress 테이블을 직접 쿼리(Query)하여 진도를 영속화합니다.
# 주의: 데이터베이스 스키마(Schema) 자동 생성(Auto-migration)을 수행하지 않으며,
# 테이블이 존재하지 않을 경우 명확하게 데이터베이스 오류(OperationalError)를 보고합니다.

def get_user_ai_completed_lessons(user_id):
    """
    지정된 사용자의 완료된 AI 학습 단위(lesson_id) 목록을 SQLite ai_lesson_progress 테이블에서 조회합니다.
    테이블이 존재하지 않는 경우 sqlite3.OperationalError 예외가 발생합니다.
    """
    if not user_id:
        return []
    database_connection = get_db_connection()
    try:
        progress_rows = database_connection.execute(
            "SELECT lesson_id, completed_at FROM ai_lesson_progress WHERE user_id = ?",
            (user_id,)
        ).fetchall()
        return [row['lesson_id'] for row in progress_rows]
    finally:
        database_connection.close()

def is_ai_lesson_completed(user_id, lesson_id):
    """
    특정 사용자가 지정된 학습 단위(lesson_id)를 완료했는지 여부를 ai_lesson_progress 테이블에서 확인합니다.
    테이블이 존재하지 않는 경우 sqlite3.OperationalError 예외가 발생합니다.
    """
    if not user_id or not lesson_id:
        return False
    database_connection = get_db_connection()
    try:
        progress_row = database_connection.execute(
            "SELECT 1 FROM ai_lesson_progress WHERE user_id = ? AND lesson_id = ?",
            (user_id, lesson_id)
        ).fetchone()
        return progress_row is not None
    finally:
        database_connection.close()

def mark_user_ai_lesson_completed(user_id, lesson_id):
    """
    특정 사용자의 학습 단위 완료 기록을 ai_lesson_progress 테이블에 멱등(Idempotent)하게 저장합니다.
    UNIQUE(user_id, lesson_id) 제약 조건에 의해 이미 완료된 경우 중복 삽입되지 않고 무시됩니다.
    테이블이 존재하지 않는 경우 sqlite3.OperationalError 예외가 발생합니다.
    """
    if not user_id or not lesson_id:
        return
    database_connection = get_db_connection()
    try:
        database_connection.execute("PRAGMA foreign_keys = ON;")
        current_time_utc = datetime.now(timezone.utc).isoformat()
        database_connection.execute(
            "INSERT OR IGNORE INTO ai_lesson_progress (user_id, lesson_id, completed_at) VALUES (?, ?, ?)",
            (user_id, lesson_id, current_time_utc)
        )
        database_connection.commit()
    finally:
        database_connection.close()

# --- AI 교육과정 진도 및 순차 접근 제어 API (AI Lesson Progress & Access APIs) ---

VALID_AI_LESSONS = {f'lesson_{i:02d}' for i in range(1, 25)}

@app.route("/api/ai/progress", methods=["GET"])
def get_ai_progress():
    """
    현재 로그인된 세션(Session) 사용자의 AI 교육과정 진도 및 1~24강 순차 접근 권한 상태를 조회하는 API입니다.
    클라이언트가 전달하는 로컬스토리지, 헤더, 쿼리 파라미터는 일절 신뢰하지 않으며, 오직 서버 세션의 user_id/role만을 기준으로 판별합니다.
    """
    session_user_id = session.get('user_id')
    session_user_role = session.get('role')

    # 세션에 user_id가 없으면 인증 실패(401 Unauthorized) 반환
    if not session_user_id:
        return jsonify({"detail": "인증이 필요합니다. 로그인 후 이용해 주세요."}), 401

    is_admin = (session_user_role == 'admin')

    # SQLite ai_lesson_progress 테이블에서 사용자의 완료 목록 조회
    try:
        completed_lessons = get_user_ai_completed_lessons(session_user_id)
    except sqlite3.OperationalError as database_error:
        return jsonify({
            "detail": f"데이터베이스 오류: ai_lesson_progress 테이블을 조회할 수 없습니다 ({database_error})."
        }), 500

    completed_set = set(completed_lessons)

    # 1강부터 24강까지 순차적 완료 및 접근 권한 계산
    lessons_status = {}
    # 1강은 누구나(또는 관리자) 언제나 접근 가능
    lessons_status['lesson_01_completed'] = ('lesson_01' in completed_set)
    lessons_status['lesson_01_accessible'] = True

    # 2강부터 24강까지: 관리자이거나, 바로 이전 강의가 완료되어야 접근 가능
    for i in range(2, 25):
        current_id = f'lesson_{i:02d}'
        prev_id = f'lesson_{i-1:02d}'
        is_done = (current_id in completed_set)
        is_accessible = is_admin or (prev_id in completed_set)

        lessons_status[f'{current_id}_completed'] = is_done
        lessons_status[f'{current_id}_accessible'] = is_accessible

    response_data = {
        "authenticated": True,
        "user_id": session_user_id,
        "role": session_user_role,
        "is_admin": is_admin,
        "completed_lessons": completed_lessons,
        **lessons_status
    }

    return jsonify(response_data), 200

@app.route("/api/ai/complete-lesson", methods=["POST"])
def complete_ai_lesson():
    """
    현재 로그인된 사용자의 특정 학습 단위 완료를 확정하고 ai_lesson_progress 테이블에 멱등(Idempotent)하게 기록하는 API입니다.
    lesson-01 ~ lesson-24 (또는 lesson_01 ~ lesson_24) 모든 단위의 완료를 지원합니다.
    """
    session_user_id = session.get('user_id')
    if not session_user_id:
        return jsonify({"detail": "인증이 필요합니다. 로그인 후 이용해 주세요."}), 401

    request_payload = request.get_json(silent=True) or {}
    raw_lesson_id = str(request_payload.get('lesson_id', '')).strip()
    requested_lesson_id = raw_lesson_id.replace('-', '_')

    # 유효한 1~24강 단위인지 검증
    if requested_lesson_id not in VALID_AI_LESSONS:
        return jsonify({
            "detail": f"지원되지 않거나 유효하지 않은 학습 단위입니다 ({raw_lesson_id}). 1강부터 24강 사이여야 합니다."
        }), 400

    # ai_lesson_progress 테이블에 멱등하게 완료 기록 저장
    try:
        mark_user_ai_lesson_completed(session_user_id, requested_lesson_id)
    except sqlite3.OperationalError as database_error:
        return jsonify({
            "detail": f"데이터베이스 오류: ai_lesson_progress 테이블에 기록할 수 없습니다 ({database_error})."
        }), 500

    lesson_num = int(requested_lesson_id.split('_')[1])
    next_num = lesson_num + 1
    next_lesson_id = f'lesson_{next_num:02d}'

    return jsonify({
        "message": f"{lesson_num}강 완료가 정상적으로 등록되었습니다. 다음 {next_num}강이 열렸습니다.",
        "lesson_id": requested_lesson_id,
        "completed": True,
        "next_lesson_accessible": True,
        f"{next_lesson_id}_accessible": True
    }), 200

# --- 愿€由ъ옄(Admin) API ---

def require_admin(view_function):
    """Require a signed login session and a currently active administrator."""
    @wraps(view_function)
    def decorated_function(*args, **kwargs):
        user_id = session.get('user_id')
        if not user_id:
            return jsonify({"detail": "인증이 필요합니다. 로그인 후 다시 시도해주세요."}), 401

        # Re-check the database so revocation takes effect on existing sessions.
        conn = get_db_connection()
        try:
            user = conn.execute(
                'SELECT role, is_active FROM users WHERE id = ?', (user_id,)
            ).fetchone()
        finally:
            conn.close()
        if user is None:
            session.clear()
            return jsonify({"detail": "유효한 로그인 계정이 없습니다. 다시 로그인해주세요."}), 401
        if not user['is_active'] or user['role'] != 'admin' or session.get('role') != 'admin':
            return jsonify({"detail": "활성 관리자(Admin) 권한이 필요합니다."}), 403

        return view_function(*args, **kwargs)

    return decorated_function


def ensure_suspended_at_column(conn):
    """users 테이블에 suspended_at 컬럼이 없으면 추가하고 기존 정지 계정의 기준일을 보정합니다."""
    cols = [r[1] for r in conn.execute("PRAGMA table_info(users)").fetchall()]
    if 'suspended_at' not in cols:
        conn.execute("ALTER TABLE users ADD COLUMN suspended_at TIMESTAMP DEFAULT NULL")
        conn.execute("UPDATE users SET suspended_at = created_at WHERE is_active = 0 AND suspended_at IS NULL")
        conn.commit()


def purge_user_records(conn, user_row):
    """특정 회원과 연관된 모든 테이블 데이터를 연쇄 삭제합니다."""
    target_user_id = user_row['id']
    user_id_str = str(user_row['id'])
    username = str(user_row['username'])

    conn.execute("DELETE FROM submissions WHERE user_id = ?", (target_user_id,))
    conn.execute("DELETE FROM ai_lesson_progress WHERE user_id = ?", (target_user_id,))
    conn.execute("DELETE FROM user_preferences WHERE user_id = ?", (target_user_id,))
    conn.execute("DELETE FROM entry_projects WHERE user_id = ?", (target_user_id,))
    conn.execute("DELETE FROM entry_exam_submissions WHERE user_id = ?", (target_user_id,))
    conn.execute("DELETE FROM entry_point_logs WHERE user_id = ?", (target_user_id,))
    conn.execute("DELETE FROM projects WHERE user_id = ? OR user_id = ?", (user_id_str, username))
    conn.execute("DELETE FROM users WHERE id = ?", (target_user_id,))


def cleanup_expired_suspended_users(conn):
    """정지(is_active = 0) 상태가 1년 이상 경과한 일반 회원을 자동 삭제합니다."""
    ensure_suspended_at_column(conn)
    expired_users = conn.execute(
        """
        SELECT id, username, nickname, role
        FROM users
        WHERE is_active = 0
          AND username != 'admin'
          AND role != 'admin'
          AND datetime(COALESCE(suspended_at, created_at)) <= datetime('now', '-1 year')
        """
    ).fetchall()
    for u in expired_users:
        purge_user_records(conn, u)
    if expired_users:
        conn.commit()
    return len(expired_users)


@app.route("/api/admin/users", methods=["GET"])
@require_admin
def get_all_users():
    """모든 가입자 정보(관리자 패널용)를 반환합니다."""
    conn = get_db_connection()
    cleanup_expired_suspended_users(conn)
    # [10단계 추가 정보 열람 지원] 생년월일, 소속 학교, 학년, 전화번호, 정지일 포함
    users = conn.execute(
        'SELECT id, username, nickname, role, is_active, birth_date, school_name, grade, phone_number, can_view_hidden, suspended_at FROM users ORDER BY id DESC'
    ).fetchall()
    conn.close()
    return jsonify({"users": [dict(u) for u in users]})

@app.route("/api/admin/users/<int:user_id>/status", methods=["POST"])
@require_admin
def update_user_status(user_id):
    """愿由ъ옄媛 ?뱀젙 ?ъ슜?먯쓽 怨꾩젙 ?쒖꽦??is_active) ?곹깭瑜?蹂寃쏀빀?덈떎."""
    data = request.json
    new_status = data.get('is_active')
    
    if new_status not in [0, 1]:
        return jsonify({"detail": "?щ컮瑜댁? ?딆? ?곹깭媛믪엯?덈떎."}), 400
        
    conn = get_db_connection()
    ensure_suspended_at_column(conn)
    if new_status == 0:
        conn.execute(
            '''
            UPDATE users
            SET is_active = 0,
                suspended_at = CASE WHEN is_active = 1 THEN CURRENT_TIMESTAMP ELSE COALESCE(suspended_at, CURRENT_TIMESTAMP) END
            WHERE id = ?
            ''',
            (user_id,)
        )
    else:
        conn.execute('UPDATE users SET is_active = 1, suspended_at = NULL WHERE id = ?', (user_id,))
    conn.commit()
    conn.close()
    return jsonify({"message": "?ъ슜???곹깭媛 ?낅뜲?댄듃?섏뿀?듬땲??"})

# --- 媛?낆옄 ?뺣낫 媛뺤젣 ?섏젙 API (11?④퀎 援щ쾭???명솚) ---
@app.route("/api/admin/users/<int:user_id>/info", methods=["POST"])
@require_admin
def update_user_info(user_id):
    """愿由ъ옄媛 ?뱀젙 ?ъ슜?먯쓽 鍮꾨?踰덊샇 諛??몄쟻?ы빆 鍮덉뭏??媛뺤젣 ?섏젙?⑸땲??"""
    data = request.json
    
    # ?꾨떖諛쏆? ?꾨뱶媛?異붿텧
    password = data.get('password', '').strip()
    nickname = data.get('nickname', '').strip()
    birth_date = data.get('birth_date', '').strip()
    school_name = data.get('school_name', '').strip()
    grade = data.get('grade', '').strip()
    phone_number = normalize_phone_number(data.get('phone_number', ''))

    conn = get_db_connection()
    try:
        # 鍮꾨?踰덊샇媛€ ?낅젰??寃쎌슦 鍮꾨?踰덊샇???④퍡 ??뼱?곌린
        if password:
            conn.execute('''
                UPDATE users 
                SET password = ?, nickname = ?, birth_date = ?, school_name = ?, grade = ?, phone_number = ?
                WHERE id = ?
            ''', (password, nickname, birth_date, school_name, grade, phone_number, user_id))
        else:
            # 鍮꾨?踰덊샇??嫄대뱶由ъ? ?딄퀬 ?몄쟻?ы빆留???뼱?곌린
            conn.execute('''
                UPDATE users 
                SET nickname = ?, birth_date = ?, school_name = ?, grade = ?, phone_number = ?
                WHERE id = ?
            ''', (nickname, birth_date, school_name, grade, phone_number, user_id))
            
        conn.commit()
        return jsonify({"message": "?뚯썝?뺣낫媛 ?깃났?곸쑝濡??섏젙?섏뿀?듬땲??"})
    except Exception as e:
        return jsonify({"detail": f"?섏젙 以??ㅻ쪟 諛쒖깮: {e}"}), 500
    finally:
        conn.close()

@app.route("/api/admin/users/<int:user_id>/role", methods=["POST"])
@require_admin
def update_user_role(user_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"detail": "JSON 객체 형식의 요청 본문이 필요합니다."}), 400
    new_role = data.get('role')
    can_view_hidden = data.get('can_view_hidden', False)
    if not isinstance(can_view_hidden, bool):
        return jsonify({"detail": "can_view_hidden은 true 또는 false여야 합니다."}), 400
    
    # 허용되는 사용자 등급(Role Allowlist)에 신규 기초반('beginner') 역할을 포함합니다.
    if new_role not in ['admin', 'level_1', 'level_2', 'level_3', 'beginner']:
        return jsonify({"detail": "Invalid role"}), 400
        
    conn = get_db_connection()
    try:
        cursor = conn.execute(
            'UPDATE users SET role = ?, can_view_hidden = ? WHERE id = ?',
            (new_role, 1 if can_view_hidden else 0, user_id)
        )
        if cursor.rowcount == 0:
            conn.rollback()
            return jsonify({"detail": "User not found"}), 404
        conn.commit()
    finally:
        conn.close()
    return jsonify({"message": f"{user_id} updated"})

@app.route("/api/admin/users/<int:target_user_id>/history", methods=["GET"])
@require_admin
def get_user_history(target_user_id):
    """(19?④퀎) ?뱀젙 ?뚯썝??臾몄젣 ????듦퀎(?쒖떆 踰덊샇, ?쒕ぉ, ?쒕룄 ?잛닔, ?몄뼱, ?깃났 ?щ? ??瑜??곸꽭 ?대엺?⑸땲??"""
    conn = get_db_connection()
    # ?뱀젙 ?좎?媛 ???쒕쾲?대씪???쒕룄??臾몄젣?ㅼ뿉 ??? ?몄뼱蹂꾨줈 ?듦낵 ?잛닔? ?꾩껜 ?쒕룄 ?잛닔瑜?諛섑솚
    query = '''
        SELECT 
            p.id,
            p.display_id, 
            p.title, 
            s.language, 
            SUM(CASE WHEN s.status = 'AC' THEN 1 ELSE 0 END) as ac_cnt,
            COUNT(*) as total_cnt
        FROM submissions s
        JOIN problems p ON s.problem_id = p.id
        WHERE s.user_id = ?
        GROUP BY p.id, s.language
        ORDER BY p.display_id ASC, p.id ASC
    '''
    history = conn.execute(query, (target_user_id,)).fetchall()
    conn.close()
    return jsonify([dict(h) for h in history])

@app.route("/api/admin/users/<int:target_user_id>/submissions", methods=["DELETE"])
@require_admin
def reset_all_submissions(target_user_id):
    """?뱀젙 ?뚯썝??紐⑤뱺 ???湲곕줉??珥덇린?뷀빀?덈떎."""
    conn = get_db_connection()
    conn.execute('DELETE FROM submissions WHERE user_id = ?', (target_user_id,))
    conn.commit()
    conn.close()
    return jsonify({"message": "?대떦 ?좎???紐⑤뱺 ???湲곕줉??珥덇린?붾릺?덉뒿?덈떎."})

@app.route("/api/admin/users/<int:target_user_id>/submissions/<int:problem_id>", methods=["DELETE"])
@require_admin
def reset_problem_submissions(target_user_id, problem_id):
    """?뱀젙 ?뚯썝???뱀젙 臾몄젣 ???湲곕줉??珥덇린?뷀빀?덈떎."""
    conn = get_db_connection()
    conn.execute('DELETE FROM submissions WHERE user_id = ? AND problem_id = ?', (target_user_id, problem_id))
    conn.commit()
    conn.close()
    return jsonify({"message": "?대떦 ?좎????좏깮??臾몄젣 ???湲곕줉??珥덇린?붾릺?덉뒿?덈떎."})



@app.route("/api/admin/users/<int:target_user_id>", methods=["DELETE"])
@require_admin
def delete_user(target_user_id):
    """
    관리자가 회원을 영구 삭제합니다.
    - 본인 계정 삭제 방지
    - 최고 관리자(admin) 계정 삭제 방지
    - 연관 데이터(풀이 제출 기록, AI 진도, 프로젝트, 시험 기록, 환경설정 등) 연쇄 일괄 삭제
    """
    current_admin_id = session.get('user_id')
    if current_admin_id and str(current_admin_id) == str(target_user_id):
        return jsonify({"detail": "현재 로그인된 본인 관리자 계정은 삭제할 수 없습니다."}), 400

    conn = get_db_connection()
    try:
        user = conn.execute("SELECT id, username, nickname, role FROM users WHERE id = ?", (target_user_id,)).fetchone()
        if not user:
            return jsonify({"detail": "존재하지 않는 회원입니다."}), 404

        if user['username'] == 'admin':
            return jsonify({"detail": "최고 관리자(admin) 계정은 삭제할 수 없습니다."}), 400

        if current_admin_id and str(current_admin_id) == str(user['username']):
            return jsonify({"detail": "현재 로그인된 본인 관리자 계정은 삭제할 수 없습니다."}), 400

        purge_user_records(conn, user)
        conn.commit()
        return jsonify({
            "message": f"[{user['nickname']}({user['username']})] 회원이 성공적으로 삭제되었습니다."
        }), 200
    except Exception as e:
        conn.rollback()
        return jsonify({"detail": f"회원 삭제 중 오류가 발생했습니다: {str(e)}"}), 500
    finally:
        conn.close()
@app.route("/api/admin/images/upload", methods=["POST"])
@require_admin
def upload_image():
    """[35?④퀎] 臾몄젣 ?ㅻ챸 ?깆뿉 ?쎌엯???대?吏瑜??낅줈?쒗븯??API"""
    if 'image' not in request.files:
        return jsonify({"detail": "?뚯씪???꾩넚?섏? ?딆븯?듬땲??"}), 400
    
    file = request.files['image']
    if file.filename == '':
        return jsonify({"detail": "?좏깮???뚯씪???놁뒿?덈떎."}), 400
        
    try:
        # static/images ?대뜑 ?앹꽦
        images_dir = os.path.join(BASE_DIR, 'static', 'images')
        os.makedirs(images_dir, exist_ok=True)
        
        # ?덉쟾???뚯씪紐??앹꽦 (??꾩뒪?ы봽 ?쒖슜)
        import time
        ext = os.path.splitext(file.filename)[1]
        new_filename = f"img_{int(time.time() * 1000)}{ext}"
        save_path = os.path.join(images_dir, new_filename)
        
        file.save(save_path)
        
        # 諛섑솚??URL 寃쎈줈 (/static ???ㅼ뼱媛???뚯씪? Flask媛 湲곕낯 ?쒓났??
        file_url = f"/static/images/{new_filename}"
        return jsonify({"url": file_url, "message": "?낅줈???깃났"})
    except Exception as e:
        return jsonify({"detail": f"?쒕쾭 ???以??ㅻ쪟 諛쒖깮: {e}"}), 500

@app.route("/api/admin/problems/<int:problem_id>", methods=["GET", "PUT", "DELETE"])
@require_admin
def manage_single_problem(problem_id):
    """(13?④퀎) ?뱀젙 臾몄젣 ?곸꽭 議고쉶, ?섏젙, ??젣 泥섎━"""
    conn = get_db_connection()
    try:
        if request.method == "GET":
            # 臾몄젣 湲곕낯 ?뺣낫 議고쉶
            p_row = conn.execute("SELECT * FROM problems WHERE id = ?", (problem_id,)).fetchone()
            if not p_row:
                return jsonify({"detail": "臾몄젣瑜?李얠쓣 ???놁뒿?덈떎."}), 404
            
            # ?쏀엺 ?뚯뒪??耳?댁뒪??紐⑤몢 議고쉶
            tc_rows = conn.execute("SELECT id, input_data, expected_output FROM test_cases WHERE problem_id = ?", (problem_id,)).fetchall()
            
            result = dict(p_row)
            result["examples"] = [dict(tc) for tc in tc_rows]
            return jsonify(result)

        elif request.method == "PUT":
            # 臾몄젣 ??뼱?곌린 (?섏젙)
            data = request.json
            
            # 湲곗〈 DB?먯꽌 display_id 蹂댁〈 (?꾨줎?몄뿏?쒖뿉???꾨씫 ??0?쇰줈 ??뼱?⑥???踰꾧렇 諛⑹?)
            p_row = conn.execute("SELECT display_id FROM problems WHERE id = ?", (problem_id,)).fetchone()
            current_display_id = p_row["display_id"] if p_row else 0
            is_hidden = 1 if data.get("is_hidden") else 0
            
            conn.execute('''
                UPDATE problems 
                SET title = ?, description = ?, difficulty = ?, time_limit = ?, memory_limit = ?,
                    initial_code_python = ?, initial_code_java = ?, display_id = ?, problem_type = ?,
                    supported_languages = ?, prevent_copy = ?, answer_python = ?, answer_java = ?, is_hidden = ?
                WHERE id = ?
            ''', (
                data.get("title"), data.get("description"), data.get("difficulty"),
                data.get("time_limit"), data.get("memory_limit"), 
                data.get("initial_code_python", ""), data.get("initial_code_java", ""), 
                data.get("display_id", current_display_id), data.get("problem_type", "coding"),
                data.get("supported_languages", "python3,java"),
                1 if data.get("prevent_copy") else 0,
                data.get("answer_python", ""), data.get("answer_java", ""),
                is_hidden, problem_id
            ))
            
            # ?뚯뒪??耳?댁뒪 ??뼱?곌린: 湲곗〈 寃껊뱾 ?꾨? ??젣 ???덈줈 INSERT ?섎뒗 諛⑹떇??媛??源붾걫??
            conn.execute("DELETE FROM test_cases WHERE problem_id = ?", (problem_id,))
            examples = data.get("examples", [])
            for ex in examples:
                conn.execute(
                    'INSERT INTO test_cases (problem_id, input_data, expected_output, is_public) VALUES (?, ?, ?, 1)',
                    (problem_id, ex.get("input_data"), ex.get("expected_output"))
                )
            
            conn.commit()
            return jsonify({"message": "臾몄젣媛 ?깃났?곸쑝濡?媛깆떊?섏뿀?듬땲??"})

        elif request.method == "DELETE":
            # [33?④퀎] ??젣 ?꾩뿉 ?대떦 臾몄젣???쒖씠?꾩? 踰덊샇瑜?癒쇱? 議고쉶
            problem_info = conn.execute(
                'SELECT difficulty, display_id FROM problems WHERE id = ?', (problem_id,)
            ).fetchone()
            
            # 臾몄젣 ??젣 (愿???뚯뒪??耳?댁뒪???④퍡 ??젣)
            conn.execute("DELETE FROM test_cases WHERE problem_id = ?", (problem_id,))
            conn.execute("DELETE FROM problems WHERE id = ?", (problem_id,))
            
            # [33?④퀎] ??젣??臾몄젣蹂대떎 ??踰덊샇??臾몄젣?ㅼ쓣 -1???밴린湲?
            if problem_info:
                conn.execute(
                    'UPDATE problems SET display_id = display_id - 1 WHERE difficulty = ? AND display_id > ?',
                    (problem_info['difficulty'], problem_info['display_id'])
                )
            
            conn.commit()
            return jsonify({"message": "臾몄젣媛 ?곴뎄 ??젣?섏뿀?듬땲?? (??踰덊샇?ㅼ씠 ?먮룞?쇰줈 ?밴꺼議뚯뒿?덈떎.)"})
            
    except Exception as e:
        return jsonify({"detail": f"泥섎━ 以??ㅻ쪟 諛쒖깮: {e}"}), 500
    finally:
        conn.close()

@app.route("/api/admin/problems", methods=["POST"])
@require_admin
def add_new_problem():
    """???붾㈃?먯꽌 ?낅젰???덈줈??臾몄젣瑜??곗씠?곕쿋?댁뒪???깅줉?⑸땲??"""
    data = request.json
    title = data.get('title')
    desc = data.get('description')
    diff = data.get('difficulty', 1)
    t_limit = data.get('time_limit', 1.0)
    m_limit = data.get('memory_limit', 128)
    initial_code_python = data.get('initial_code_python', '')
    initial_code_java = data.get('initial_code_java', '')
    answer_python = data.get('answer_python', '')
    answer_java = data.get('answer_java', '')
    problem_type = data.get('problem_type', 'coding')
    supported_languages = data.get('supported_languages', 'python3,java')
    examples = data.get('examples', []) # { input_data: "", expected_output: "" }
    
    prevent_copy = 1 if data.get('prevent_copy') else 0
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # [37?④퀎] 臾댁“嫄??대떦 ?쒖씠???앸쾲??1 ?먮룞 遺??(以묎컙?쎌엯 ?쒓굅)
    max_row = cursor.execute(
        'SELECT MAX(display_id) as max_did FROM problems WHERE difficulty = ?', (diff,)
    ).fetchone()
    display_id = (max_row['max_did'] or 0) + 1
    
    cursor.execute('''
        INSERT INTO problems (title, description, difficulty, time_limit, memory_limit, initial_code_python, initial_code_java, display_id, problem_type, supported_languages, prevent_copy, answer_python, answer_java)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (title, desc, diff, t_limit, m_limit, initial_code_python, initial_code_java, display_id, problem_type, supported_languages, prevent_copy, answer_python, answer_java))
    
    new_pid = cursor.lastrowid
    
    for ex in examples:
        cursor.execute('''
            INSERT INTO test_cases (problem_id, input_data, expected_output, is_public)
            VALUES (?, ?, ?, 1)
        ''', (new_pid, ex.get('input_data', ''), ex.get('expected_output', '')))
    
    conn.commit()
    conn.close()
    
    return jsonify({"message": f"臾몄젣媛 ?깃났?곸쑝濡??깅줉?섏뿀?듬땲?? (踰덊샇: {display_id})", "problem_id": new_pid})

# --- 문제 JSON 백업/가져오기 (스키마 v1) ---
PROBLEM_EXPORT_VERSION = 1
PROBLEM_EXPORT_FIELDS = {
    'id', 'display_id', 'title', 'description', 'difficulty', 'time_limit',
    'memory_limit', 'initial_code_python', 'initial_code_java', 'problem_type',
    'supported_languages', 'prevent_copy', 'answer_python', 'answer_java',
    'is_hidden', 'examples'
}


def _validated_work_db_path(candidate_path):
    """JSON으로 받은 작업 DB는 애플리케이션 작업 디렉터리 안의 SQLite 파일만 허용합니다."""
    if not isinstance(candidate_path, str) or not candidate_path:
        return None
    base_path = os.path.realpath(BASE_DIR)
    work_path = os.path.realpath(candidate_path)
    canonical_server_db = os.path.realpath(DB_FILENAME)
    try:
        is_inside_base = os.path.commonpath((base_path, work_path)) == base_path
    except ValueError:
        return None
    if not is_inside_base or work_path == canonical_server_db:
        return None
    if not work_path.lower().endswith(('.sqlite', '.sqlite3', '.db')) or not os.path.isfile(work_path):
        return None
    return work_path


def _problem_payload(conn):
    rows = conn.execute('SELECT * FROM problems ORDER BY difficulty ASC, display_id ASC, id ASC').fetchall()
    result = []
    for row in rows:
        item = {key: row[key] for key in row.keys() if key in PROBLEM_EXPORT_FIELDS and key != 'examples'}
        item['examples'] = [dict(tc) for tc in conn.execute(
            'SELECT input_data, expected_output, is_public FROM test_cases WHERE problem_id = ? ORDER BY id ASC',
            (row['id'],)
        ).fetchall()]
        result.append(item)
    return result


def _validate_problem_document(document):
    errors = []
    if not isinstance(document, dict) or document.get('schema_version') != PROBLEM_EXPORT_VERSION:
        return ['schema_version은 1이어야 합니다.']
    problems = document.get('problems')
    if not isinstance(problems, list):
        return ['problems는 배열이어야 합니다.']
    seen = set()
    for index, problem in enumerate(problems):
        if not isinstance(problem, dict):
            errors.append(f'problems[{index}]은 객체여야 합니다.'); continue
        unknown = set(problem) - PROBLEM_EXPORT_FIELDS
        if unknown: errors.append(f'problems[{index}] 허용되지 않은 필드: {sorted(unknown)}')
        for field in ('id', 'title', 'description', 'difficulty'):
            if field not in problem: errors.append(f'problems[{index}] 필수 필드 누락: {field}')
        pid = problem.get('id')
        if not isinstance(pid, int) or isinstance(pid, bool): errors.append(f'problems[{index}].id는 정수여야 합니다.')
        elif pid in seen: errors.append(f'중복 문제 ID: {pid}')
        else: seen.add(pid)
        if not isinstance(problem.get('examples', []), list): errors.append(f'problems[{index}].examples는 배열이어야 합니다.')
        for ex_index, example in enumerate(problem.get('examples', [])):
            if not isinstance(example, dict) or not {'input_data', 'expected_output'} <= set(example):
                errors.append(f'problems[{index}].examples[{ex_index}] 입력/출력 필드가 필요합니다.')
    return errors


@app.route("/api/admin/problems/export", methods=["GET"])
@require_admin
def export_problems():
    conn = get_db_connection()
    try:
        document = {'schema_version': PROBLEM_EXPORT_VERSION,
                    'exported_at': datetime.now(timezone.utc).isoformat(),
                    'problems': _problem_payload(conn)}
    finally:
        conn.close()
    body = json.dumps(document, ensure_ascii=False, indent=2) + '\n'
    return send_file(io.BytesIO(body.encode('utf-8')), mimetype='application/json',
                     as_attachment=True, download_name='problems.json')


@app.route("/api/admin/problems/import/validate", methods=["POST"])
@require_admin
def validate_problem_import():
    document = request.get_json(silent=True)
    errors = _validate_problem_document(document)
    if errors: return jsonify({'valid': False, 'errors': errors, 'dry_run': True}), 400
    conn = get_db_connection()
    try:
        existing = {row['id'] for row in conn.execute('SELECT id FROM problems')}
    finally: conn.close()
    incoming = {p['id'] for p in document['problems']}
    return jsonify({'valid': True, 'dry_run': True, 'new_ids': sorted(incoming-existing),
                    'updated_ids': sorted(incoming & existing), 'deleted_ids': [],
                    'count': len(incoming)})


@app.route("/api/admin/problems/import", methods=["POST"])
@require_admin
def import_problems():
    document = request.get_json(silent=True)
    errors = _validate_problem_document(document)
    if errors: return jsonify({'valid': False, 'errors': errors}), 400
    backup_dir = os.path.join(BASE_DIR, 'backups')
    os.makedirs(backup_dir, exist_ok=True)
    backup_path = os.path.join(backup_dir, 'judge_db_' + datetime.now().strftime('%Y%m%d_%H%M%S') + '.sqlite')
    shutil.copy2(DB_FILENAME, backup_path)
    conn = get_db_connection()
    try:
        conn.execute('BEGIN')
        for p in document['problems']:
            exists = conn.execute('SELECT 1 FROM problems WHERE id = ?', (p['id'],)).fetchone()
            values = (p['title'], p['description'], p['difficulty'], p.get('time_limit'), p.get('memory_limit'), p.get('initial_code_python',''), p.get('initial_code_java',''), p.get('display_id', 0), p.get('problem_type','coding'), p.get('supported_languages','python3,java'), int(bool(p.get('prevent_copy'))), p.get('answer_python',''), p.get('answer_java',''), int(bool(p.get('is_hidden'))))
            if exists:
                conn.execute('UPDATE problems SET title=?, description=?, difficulty=?, time_limit=?, memory_limit=?, initial_code_python=?, initial_code_java=?, display_id=?, problem_type=?, supported_languages=?, prevent_copy=?, answer_python=?, answer_java=?, is_hidden=? WHERE id=?', values + (p['id'],))
            else:
                conn.execute('INSERT INTO problems (id, title, description, difficulty, time_limit, memory_limit, initial_code_python, initial_code_java, display_id, problem_type, supported_languages, prevent_copy, answer_python, answer_java, is_hidden) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', (p['id'],) + values)
            conn.execute('DELETE FROM test_cases WHERE problem_id = ?', (p['id'],))
            for example in p.get('examples', []):
                conn.execute('INSERT INTO test_cases (problem_id, input_data, expected_output, is_public) VALUES (?, ?, ?, ?)', (p['id'], example['input_data'], example['expected_output'], int(bool(example.get('is_public', True)))))
        conn.commit()
    except Exception:
        conn.rollback(); raise
    finally: conn.close()
    return jsonify({'imported': True, 'updated_count': len(document['problems']), 'backup_path': backup_path})


@app.route("/api/admin/database/merge", methods=["POST"])
@require_admin
def admin_database_merge():
    """
    [서버 DB와 작업 DB 안전 병합 API]
    관리자가 업로드한 작업 DB 파일 또는 서버 내 작업 DB 파일 경로를 받아
    운영 중인 서버 DB의 사용자/제출/과제 데이터를 100% 보존하면서
    문제 및 테스트케이스를 안전하게 병합합니다.

    - 파일 업로드(Multipart Form) 또는 JSON 경로 지정 지원
    - 충돌 발생 시 원본을 변경하지 않고 즉시 400 에러 반환
    - 병합 전 자동 백업 생성 및 PRAGMA integrity_check 무결성 검증 수행
    """
    import tempfile
    import merge_db

    # 1. 요청 파라미터 추출 (Multipart Form 또는 JSON)
    uploaded_file = request.files.get("work_db")
    dry_run = False
    temp_work_file = None

    try:
        if uploaded_file:
            # 파일 업로드인 경우: 임시 파일로 저장 후 처리
            dry_run = request.form.get("dry_run", "false").lower() in ("true", "1", "yes")
            temp_fd, temp_work_file = tempfile.mkstemp(prefix="uploaded_work_db_", suffix=".sqlite")
            os.close(temp_fd)
            uploaded_file.save(temp_work_file)
            work_db_path = temp_work_file
        else:
            # JSON 요청인 경우: 파일 경로 지정
            data = request.get_json(silent=True) or {}
            work_db_path = _validated_work_db_path(data.get("work_db_path"))
            dry_run = bool(data.get("dry_run", False))

            if not work_db_path:
                return jsonify({
                    "success": False,
                    "detail": "작업 DB 경로는 애플리케이션 작업 디렉터리 안의 허용된 SQLite 파일이어야 합니다."
                }), 400

        # 2. 안전한 DB 병합 실행 (In-Place 모드로 운영 DB에 반영 또는 Dry-Run)
        backup_dir = os.path.join(BASE_DIR, "backups")
        merge_result = merge_db.merge_databases(
            server_db_path=DB_FILENAME,
            work_db_path=work_db_path,
            in_place=True,
            backup_dir=backup_dir,
            dry_run=dry_run,
        )

        return jsonify({
            "success": True,
            "message": "데이터베이스 병합이 안전하게 완료되었습니다." if not dry_run else "데이터베이스 병합 시뮬레이션(Dry-Run)이 성공적으로 완료되었습니다.",
            "dry_run": dry_run,
            "backup_path": merge_result.get("backup_path"),
            "stats": merge_result.get("stats"),
            "integrity": merge_result.get("integrity"),
        }), 200

    except merge_db.DatabaseMergeError as error:
        return jsonify({
            "success": False,
            "detail": f"데이터베이스 병합 중단 (원본 보존됨): {str(error)}",
            "error_type": error.__class__.__name__,
        }), 400
    except Exception as error:
        return jsonify({
            "success": False,
            "detail": f"서버 내부 오류로 병합 중단: {str(error)}",
        }), 500
    finally:
        # 임시 업로드 파일 정리
        if temp_work_file and os.path.exists(temp_work_file):
            try:
                os.remove(temp_work_file)
            except OSError:
                pass


@app.route("/api/admin/problems/reorder", methods=["POST"])
@require_admin
def reorder_problems():
    """[37?④퀎] ?뱀젙 ?쒖씠????臾몄젣 ?쒖꽌瑜??쒕옒洹몄븻?쒕∼?쇰줈 蹂寃쏀빀?덈떎."""
    data = request.json
    difficulty = data.get('difficulty')
    order = data.get('order', [])  # 臾몄젣 ID 諛곗뿴 (???쒖꽌?濡?
    
    if difficulty is None or not order:
        return jsonify({"detail": "?쒖씠?꾩? ?쒖꽌 ?곗씠?곌? ?꾩슂?⑸땲??"}), 400
    
    conn = get_db_connection()
    try:
        # 諛쏆? ?쒖꽌?濡?display_id瑜?1遺???쒖감 遺??
        for idx, problem_id in enumerate(order):
            conn.execute(
                'UPDATE problems SET display_id = ? WHERE id = ? AND difficulty = ?',
                (idx + 1, problem_id, difficulty)
            )
        conn.commit()
        return jsonify({"message": f"?쒖씠??{difficulty}??臾몄젣 ?쒖꽌媛 ?깃났?곸쑝濡?蹂寃쎈릺?덉뒿?덈떎."})
    except Exception as e:
        return jsonify({"detail": f"?쒖꽌 蹂寃?以??ㅻ쪟: {e}"}), 500
    finally:
        conn.close()

# --- 遺媛 湲곕뒫 API (??궧/?밴툒) ---

@app.route("/api/ranking", methods=["GET"])
def get_ranking():
    """紐⑤뱺 媛?낆옄???뺣떟(AC)??留욎텣 怨좎쑀 臾몄젣 媛쒖닔瑜?吏묎퀎?섏뿬 ?곸쐞 10紐낆쓽 ??궧??諛섑솚?⑸땲??"""
    conn = get_db_connection()
    query = '''
        SELECT u.id, u.nickname, u.role, COUNT(DISTINCT s.problem_id) as solved_count
        FROM users u
        LEFT JOIN submissions s ON u.id = s.user_id AND s.status = 'AC'
        WHERE u.role != 'admin' AND u.is_active = 1
        GROUP BY u.id
        ORDER BY solved_count DESC, u.id ASC
        LIMIT 10
    '''
    ranking = conn.execute(query).fetchall()
    conn.close()
    return jsonify({"ranking": [dict(r) for r in ranking]})

# --- [?붽컙 ?먯닔 ?쒖뒪?? API ?붾뱶?ъ씤??---

@app.route("/api/monthly-scores", methods=["GET"])
def get_monthly_scores():
    """
    ?뱀젙 ?ъ슜?먯쓽 ?붽컙 ?먯닔瑜?理쒕? 3媛쒖썡移?諛섑솚?⑸땲??
    ?먯닔 洹쒖튃:
      - 湲곗큹(?쒖씠??0) / 3湲??쒖씠??1, 2) 臾몄젣: 臾몄젣??1??
      - 2湲??쒖씠??3, 4) 臾몄젣: 臾몄젣??2??
      - 1湲??쒖씠??5, 6) 臾몄젣: 臾몄젣??3??
    媛숈? 臾몄젣?쇰룄 ?섎（??1踰덉뵫 ?먯닔媛 遺?щ맗?덈떎. (?좎쭨媛 ?ㅻⅤ硫??ㅼ떆 ?먯닔 ?띾뱷 媛??
    """
    user_id = request.args.get('user_id')
    if not user_id:
        return jsonify({"error": "user_id媛 ?꾩슂?⑸땲??"}), 400

    conn = get_db_connection()

    # 理쒓렐 3媛쒖썡 ?숈븞 AC瑜?諛쏆? 怨좎쑀 (臾몄젣, ?좎쭨) 議고빀??媛?몄샃?덈떎.
    # 媛숈? 臾몄젣?쇰룄 ?좎쭨媛 ?ㅻⅤ硫?媛곴컖 ?먯닔媛 遺?щ맗?덈떎.
    query = '''
        SELECT 
            strftime('%Y-%m', s.submitted_at) as month,
            strftime('%Y-%m-%d', s.submitted_at) as day,
            p.difficulty,
            s.problem_id
        FROM submissions s
        JOIN problems p ON s.problem_id = p.id
        WHERE s.user_id = ?
          AND s.status = 'AC'
          AND s.submitted_at >= date('now', '-3 months')
        GROUP BY day, s.problem_id
        ORDER BY month DESC
    '''
    user = None
    if str(user_id).isdigit():
        user = conn.execute('SELECT id FROM users WHERE id = ?', (int(user_id),)).fetchone()
    if not user:
        user = conn.execute('SELECT id FROM users WHERE username = ?', (str(user_id),)).fetchone()
    if not user and 'user_id' in session:
        user = conn.execute('SELECT id FROM users WHERE id = ?', (session['user_id'],)).fetchone()
    actual_user_id = user['id'] if user else (int(user_id) if str(user_id).isdigit() else 0)
    rows = conn.execute(query, (actual_user_id,)).fetchall()
    # 블록코딩(엔트리) 최근 3개월 포인트 내역도 함께 합산
    block_rows = conn.execute('''
        SELECT
            substr(earned_date, 1, 7) AS month,
            SUM(points) AS block_score,
            COUNT(*) AS block_count
        FROM entry_point_logs
        WHERE user_id = ?
          AND earned_date >= date('now', 'localtime', '-3 months')
        GROUP BY month
    ''', (actual_user_id,)).fetchall()
    conn.close()

    # ?붾퀎濡??먯닔瑜??⑹궛?⑸땲??
    monthly_data = {}
    for row in rows:
        month = row['month']
        difficulty = row['difficulty']

        # ?쒖씠?꾨퀎 ?먯닔 ?섏궛
        if difficulty <= 2:       # 湲곗큹(0) / 3湲?湲곕낯(1) / 3湲?怨좉툒(2) ??1??
            score = 1
        elif difficulty <= 4:     # 2湲?湲곕낯(3) / 2湲?怨좉툒(4) ??2??
            score = 2
        else:                     # 1湲?湲곕낯(5) / 1湲?怨좉툒(6) ??3??
            score = 3

        if month not in monthly_data:
            monthly_data[month] = {"month": month, "score": 0, "problem_count": 0}
        monthly_data[month]["score"] += score
        monthly_data[month]["problem_count"] += 1

    for brow in block_rows:
        month = brow['month']
        if month not in monthly_data:
            monthly_data[month] = {"month": month, "score": 0, "problem_count": 0}
        monthly_data[month]["score"] += (brow['block_score'] or 0)
        monthly_data[month]["problem_count"] += (brow['block_count'] or 0)

    # 理쒖떊 ?쒖쑝濡??뺣젹?섏뿬 理쒕? 3媛쒖썡源뚯?留?諛섑솚
    result = sorted(monthly_data.values(), key=lambda x: x["month"], reverse=True)

    return jsonify({"monthly_scores": result})

# --- [愿€由ъ옄 ?ъ씤??愿€由? API ?붾뱶?ъ씤??---

@app.route("/api/admin/points", methods=["GET"])
@require_admin
def get_all_user_points():
    """
    승인된(is_active=1) 모든 사용자의 누적 포인트 현황을 반환합니다.
    전체 기간 AC를 집계하며, 같은 문제는 같은 날짜에 여러 번 맞혀도 1회만 인정하고
    다른 날짜에 다시 맞히면 날짜별로 각각 점수를 누적합니다.
    """
    conn = get_db_connection()
    try:
        # One set-based aggregate: each (user, calendar day, problem) AC earns once.
        # The LEFT JOIN retains active learners who have no accepted submissions.
        rows = conn.execute('''
            WITH daily_accepted AS (
                SELECT s.user_id, s.problem_id, strftime('%Y-%m-%d', s.submitted_at) AS day
                FROM submissions AS s
                WHERE s.status = 'AC'
                GROUP BY s.user_id, day, s.problem_id
            ), solve_scores AS (
                SELECT da.user_id,
                       SUM(CASE
                           WHEN p.difficulty <= 2 THEN 1
                           WHEN p.difficulty <= 4 THEN 2
                           ELSE 3
                       END) AS solve_score
                FROM daily_accepted AS da
                JOIN problems AS p ON p.id = da.problem_id
                GROUP BY da.user_id
            ), block_scores AS (
                SELECT user_id, SUM(points) AS block_score
                FROM entry_point_logs
                GROUP BY user_id
            )
            SELECT u.id, u.nickname, u.username, u.role,
                   COALESCE(u.bonus_points, 0) AS bonus_points,
                   COALESCE(ss.solve_score, 0) AS text_solve_score,
                   COALESCE(bs.block_score, 0) AS block_score,
                   (COALESCE(ss.solve_score, 0) + COALESCE(bs.block_score, 0)) AS solve_score
            FROM users AS u
            LEFT JOIN solve_scores AS ss ON ss.user_id = u.id
            LEFT JOIN block_scores AS bs ON bs.user_id = u.id
            WHERE u.is_active = 1 AND u.role != 'admin'
            ORDER BY u.nickname ASC
        ''').fetchall()
        result = []
        for row in rows:
            item = dict(row)
            item['total_points'] = item['solve_score'] + item['bonus_points']
            result.append(item)
        return jsonify({"users": result})
    finally:
        conn.close()


@app.route("/api/admin/users/<int:user_id>/bonus-points", methods=["POST"])
@require_admin
def update_bonus_points(user_id):
    """
    愿由ъ옄媛 ?뱀젙 ?ъ슜?먯쓽 蹂대꼫???ъ씤?몃? 利앷컧?⑸땲??
    ?붿껌 body: { "amount": 10 } (?묒닔硫?利앷?, ?뚯닔硫?李④컧)
    """
    data = request.json
    amount = data.get('amount', 0)
    
    if not isinstance(amount, int):
        return jsonify({"error": "amount???뺤닔?ъ빞 ?⑸땲??"}), 400
    
    conn = get_db_connection()
    # ?꾩옱 蹂대꼫???ъ씤??議고쉶
    user = conn.execute('SELECT bonus_points FROM users WHERE id = ?', (user_id,)).fetchone()
    if not user:
        conn.close()
        return jsonify({"error": "?ъ슜?먮? 李얠쓣 ???놁뒿?덈떎."}), 404
    
    current_bonus = user['bonus_points'] or 0
    new_bonus = current_bonus + amount
    
    conn.execute('UPDATE users SET bonus_points = ? WHERE id = ?', (new_bonus, user_id))
    conn.commit()
    conn.close()
    
    return jsonify({"success": True, "new_bonus_points": new_bonus})


@app.route("/api/user-points", methods=["GET"])
def get_user_points():
    """
    특정 사용자의 전체 누적 종합 포인트를 반환합니다. (전체 기간 해결 점수 + 보너스 포인트)
    학생 본인의 홈 화면에서 자기 종합 포인트를 확인할 때 사용합니다.
    (최근 3개월 날짜 필터는 제거하여 전체 저장 기간 동안의 정답 제출을 집계하되,
     동일한 달력 날짜에 동일한 문제의 중복 AC 제출은 1회만 인정되는 규칙을 유지합니다.)
    """
    user_id = request.args.get('user_id')
    if not user_id:
        return jsonify({"error": "user_id가 필요합니다."}), 400
    
    conn = get_db_connection()
    
    # 보너스 포인트(bonus_points) 조회
    user = None
    if str(user_id).isdigit():
        user = conn.execute('SELECT id, bonus_points FROM users WHERE id = ?', (int(user_id),)).fetchone()
    if not user:
        user = conn.execute('SELECT id, bonus_points FROM users WHERE username = ?', (str(user_id),)).fetchone()
    if not user and 'user_id' in session:
        user = conn.execute('SELECT id, bonus_points FROM users WHERE id = ?', (session['user_id'],)).fetchone()
    if not user:
        conn.close()
        return jsonify({"error": "사용자를 찾을 수 없습니다."}), 404
    
    actual_user_id = user['id']
    bonus = user['bonus_points'] or 0
    
    # 전체 저장 기간(All-time) 동안의 승인된 정답(AC, Accepted) 제출로부터 문제 풀이 점수(solve_score) 계산
    # - 최근 3개월 날짜 필터는 제거하여 전체 저장 기간 동안의 제출을 집계합니다.
    # - 동일한 달력 날짜(day)에 동일한 문제(problem_id)를 반복해서 맞힌 경우 1회만 계산(GROUP BY day, s.problem_id)하는 기존 규칙을 유지합니다.
    rows = conn.execute('''
        SELECT p.difficulty, s.problem_id, strftime('%Y-%m-%d', s.submitted_at) as day
        FROM submissions s
        JOIN problems p ON s.problem_id = p.id
        WHERE s.user_id = ? AND s.status = 'AC'
        GROUP BY day, s.problem_id
    ''', (actual_user_id,)).fetchall()
    
    solve_score = 0
    for row in rows:
        difficulty_level = row['difficulty']
        # 난이도(difficulty)별 해결 점수 부여:
        # - 기초(0), 3급 기본(1), 3급 고급(2): 1점
        # - 2급 기본(3), 2급 고급(4): 2점
        # - 1급 기본(5), 1급 고급(6): 3점
        if difficulty_level <= 2:
            solve_score += 1
        elif difficulty_level <= 4:
            solve_score += 2
        else:
            solve_score += 3

    # 블록코딩(엔트리) 누적 포인트 합산
    block_row = conn.execute(
        'SELECT COALESCE(SUM(points), 0) AS block_score FROM entry_point_logs WHERE user_id = ?',
        (actual_user_id,)
    ).fetchone()
    block_score = block_row['block_score'] if block_row else 0
    combined_solve_score = solve_score + block_score

    # 오늘 푼 고유 문제 수 계산 (당일 학습 현황용: 텍스트 코딩 + 블록코딩)
    today_row = conn.execute('''
        SELECT COUNT(DISTINCT problem_id) as cnt
        FROM submissions
        WHERE user_id = ? AND status IN ('AC', 'AC_LATE')
          AND date(submitted_at, 'localtime') = date('now', 'localtime')
    ''', (actual_user_id,)).fetchone()
    today_block_row = conn.execute('''
        SELECT COUNT(*) as cnt
        FROM entry_point_logs
        WHERE user_id = ?
          AND earned_date = date('now', 'localtime')
    ''', (actual_user_id,)).fetchone()
    today_solved_count = (today_row['cnt'] if today_row else 0) + (today_block_row['cnt'] if today_block_row else 0)
    
    # 오늘 답안 열람 횟수 계산 (당일 학습 현황용)
    viewed_row = conn.execute('''
        SELECT COUNT(id) as cnt
        FROM submissions
        WHERE user_id = ? AND status = 'VIEW_ANSWER'
          AND date(submitted_at, 'localtime') = date('now', 'localtime')
    ''', (actual_user_id,)).fetchone()
    today_viewed_count = viewed_row['cnt'] if viewed_row else 0
    
    conn.close()
    
    return jsonify({
        "solve_score": combined_solve_score,
        "text_solve_score": solve_score,
        "block_score": block_score,
        "bonus_points": bonus,
        "total_points": combined_solve_score + bonus,
        "today_solved_count": today_solved_count,
        "today_viewed_count": today_viewed_count
    })

# --- 蹂??쒕퉬??API ?붾뱶?ъ씤??---

@app.route("/api/problems", methods=["GET"])
def get_problems():
    """
    ?깅줉??臾몄젣 紐⑸줉??議고쉶?⑸땲??
    留뚯빟 user_id媛 荑쇰━ ?뚮씪誘명꽣濡??섏뼱?ㅻ㈃, ?대떦 ?좎?媛 ?뺣떟(AC)??留욎텣 ?대젰???ы븿?쒗궢?덈떎.
    """
    user_id = request.args.get('user_id')
    is_admin = request.args.get('is_admin') == 'true'
    
    conn = get_db_connection()
    problems_raw = conn.execute('SELECT id, display_id, title, difficulty, problem_type, supported_languages, prevent_copy, is_hidden FROM problems ORDER BY difficulty ASC, display_id ASC').fetchall()
    
    can_view_hidden = False
    actual_user_id = None
    if user_id:
        user_info = None
        if str(user_id).isdigit():
            user_info = conn.execute('SELECT id, role, can_view_hidden FROM users WHERE id = ?', (int(user_id),)).fetchone()
        if not user_info:
            user_info = conn.execute('SELECT id, role, can_view_hidden FROM users WHERE username = ?', (str(user_id),)).fetchone()
        if not user_info and 'user_id' in session:
            user_info = conn.execute('SELECT id, role, can_view_hidden FROM users WHERE id = ?', (session['user_id'],)).fetchone()
        if user_info:
            actual_user_id = user_info['id']
            if is_admin or user_info['role'] == 'admin' or bool(user_info['can_view_hidden']):
                can_view_hidden = True
    elif is_admin:
        can_view_hidden = True
            
    solved_python_counts = {}
    solved_java_counts = {}
    view_answer_counts = {}
    
    if actual_user_id:
        # 풀이 횟수는 답안 열람 후 정답(AC_LATE)도 포함
        solved_records = conn.execute(
            'SELECT problem_id, language, COUNT(*) as cnt FROM submissions WHERE user_id = ? AND status IN ("AC", "AC_LATE") GROUP BY problem_id, language',
            (actual_user_id,)
        ).fetchall()
        
        for row in solved_records:
            if row['language'] == 'python3':
                solved_python_counts[row['problem_id']] = row['cnt']
            elif row['language'] == 'java':
                solved_java_counts[row['problem_id']] = row['cnt']
                
        # 답안 열람 횟수
        view_records = conn.execute(
            'SELECT problem_id, COUNT(*) as cnt FROM submissions WHERE user_id = ? AND status = "VIEW_ANSWER" GROUP BY problem_id',
            (actual_user_id,)
        ).fetchall()
        
        for row in view_records:
            view_answer_counts[row['problem_id']] = row['cnt']
        
    conn.close()
    
    result_list = []
    for p in problems_raw:
        p_dict = dict(p)
        # 권한이 없으면 숨긴 문제를 목록에서 제외
        if p_dict.get('is_hidden') and not can_view_hidden:
            continue
            
        p_dict['is_solved_python'] = p_dict['id'] in solved_python_counts
        p_dict['is_solved_java'] = p_dict['id'] in solved_java_counts
        p_dict['solve_count_python'] = solved_python_counts.get(p_dict['id'], 0)
        p_dict['solve_count_java'] = solved_java_counts.get(p_dict['id'], 0)
        p_dict['view_answer_count'] = view_answer_counts.get(p_dict['id'], 0)
        result_list.append(p_dict)
        
    return jsonify({"problems": result_list})

@app.route("/api/problems/<int:problem_id>", methods=["GET"])
def get_problem_detail(problem_id):
    """?뱀젙 臾몄젣???곸꽭 ?ㅻ챸怨??쒗븳 議곌굔 ?깆쓣 議고쉶?⑸땲??"""
    conn = get_db_connection()
    problem = conn.execute('SELECT * FROM problems WHERE id = ?', (problem_id,)).fetchone()
    
    if not problem:
        conn.close()
        return jsonify({"detail": "?대떦 臾몄젣瑜?李얠쓣 ???놁뒿?덈떎."}), 404
        
    # 怨듦컻???뚯뒪??耳?댁뒪(?덉젣 ?낆텧?????④퍡 ?대젮蹂대궡以띾땲??
    public_cases = conn.execute(
        'SELECT input_data, expected_output FROM test_cases WHERE problem_id = ? AND is_public = 1',
        (problem_id,)
    ).fetchall()
    conn.close()
    
    result = dict(problem)
    result["examples"] = [dict(case) for case in public_cases]
    return jsonify(result)

@app.route("/api/problems/<int:problem_id>/answer", methods=["GET"])
def get_problem_answer(problem_id):
    """?숈깮???듭븞 蹂닿린瑜??붿껌?????뺣떟 肄붾뱶瑜?諛섑솚?⑸땲??"""
    lang = request.args.get('lang', 'python3')
    conn = get_db_connection()
    row = conn.execute(
        "SELECT answer_python, answer_java FROM problems WHERE id = ?", (problem_id,)
    ).fetchone()
    conn.close()
    
    if not row:
        return jsonify({"error": "臾몄젣瑜?李얠쓣 ???놁뒿?덈떎."}), 404
        
    answer_code = row['answer_python'] if lang == 'python3' else row['answer_java']
    return jsonify({"answer": answer_code})

@app.route("/api/view-answer", methods=["POST"])
def record_view_answer():
    """모범 답안을 열람한 경우, 어뷰징 방지를 위해 당일 열람 기록(VIEW_ANSWER)을 DB에 남깁니다."""
    data = request.json
    user_id = data.get('user_id')
    problem_id = data.get('problem_id')
    
    if not user_id or not problem_id:
        return jsonify({"error": "잘못된 요청입니다."}), 400
        
    conn = get_db_connection()
    # 이미 오늘 열람 기록이 있는지 확인
    existing = conn.execute('''
        SELECT id FROM submissions
        WHERE user_id = ? AND problem_id = ? AND status = 'VIEW_ANSWER'
          AND date(submitted_at, 'localtime') = date('now', 'localtime')
    ''', (user_id, problem_id)).fetchone()
    
    if not existing:
        conn.execute('''
            INSERT INTO submissions (user_id, problem_id, language, code, status)
            VALUES (?, ?, 'none', '답안 열람', 'VIEW_ANSWER')
        ''', (user_id, problem_id))
        conn.commit()
    conn.close()
    
    return jsonify({"success": True})


@app.route("/api/submissions", methods=["POST"])
def submit_code():
    """
    사용자가 작성한 코드를 제출받아 보안 검증(세션 인증, 중복/연속 제출 차단) 후 채점합니다.
    """
    session_user_id = session.get('user_id')
    session_role = session.get('role')
    if not session_user_id:
        return jsonify({"detail": "로그인이 필요합니다."}), 401

    data = request.json or {}
    problem_id = data.get('problem_id')
    language = (data.get('language') or '').strip()
    code = data.get('code') or ''

    if not problem_id or not language or not code.strip():
        return jsonify({"detail": "문제 번호, 언어, 코드를 모두 정확히 입력해주세요."}), 400

    conn = get_db_connection()
    cursor = conn.cursor()

    # 일반 학생 계정 대상 서버 측 도배·중복 제출 방어 (관리자 테스트 계정은 예외)
    if session_role != 'admin':
        # 1) 현재 채점 중(Pending)인 제출이 있으면 중복 요청 차단
        pending = cursor.execute(
            "SELECT id FROM submissions WHERE user_id = ? AND status = 'Pending' LIMIT 1",
            (session_user_id,)
        ).fetchone()
        if pending:
            conn.close()
            return jsonify({"detail": "이미 채점이 진행 중입니다. 잠시 후 다시 시도해 주세요."}), 429

        # 2) 서버 쿨다운 (5초 이내 연속 제출 차단)
        recent = cursor.execute(
            """
            SELECT id FROM submissions
            WHERE user_id = ? AND status != 'VIEW_ANSWER'
              AND datetime(submitted_at) > datetime('now', '-5 seconds')
            LIMIT 1
            """,
            (session_user_id,)
        ).fetchone()
        if recent:
            conn.close()
            return jsonify({"detail": "너무 빠르게 연속 제출할 수 없습니다. 5초 후 다시 시도해 주세요."}), 429

        # 3) 1분당 최대 제출 횟수 제한 (10회)
        minute_cnt = cursor.execute(
            """
            SELECT COUNT(*) FROM submissions
            WHERE user_id = ? AND status != 'VIEW_ANSWER'
              AND datetime(submitted_at) >= datetime('now', '-1 minute')
            """,
            (session_user_id,)
        ).fetchone()[0]
        if minute_cnt >= 10:
            conn.close()
            return jsonify({"detail": "1분 내 제출 횟수 제한(10회)을 초과했습니다. 잠시 후 다시 시도해 주세요."}), 429

        # 4) 최근 10분 이내 동일 문제에 직전과 동일한 코드 연속 제출 차단
        last_same_prob = cursor.execute(
            """
            SELECT language, code, status
            FROM submissions
            WHERE user_id = ? AND problem_id = ? AND status != 'VIEW_ANSWER'
              AND datetime(submitted_at) >= datetime('now', '-10 minutes')
            ORDER BY id DESC
            LIMIT 1
            """,
            (session_user_id, problem_id)
        ).fetchone()
        if last_same_prob and last_same_prob['language'] == language and (last_same_prob['code'] or '').strip() == code.strip():
            conn.close()
            return jsonify({"detail": "직전에 제출한 코드와 동일한 코드는 연속으로 제출할 수 없습니다. 코드를 수정한 뒤 다시 시도해 주세요."}), 400

    # 1. 제출 내역을 DB에 Pending(대기 중) 상태로 저장 (세션 user_id 강제 사용)
    cursor.execute('''
        INSERT INTO submissions (user_id, problem_id, language, code, status)
        VALUES (?, ?, ?, ?, 'Pending')
    ''', (session_user_id, problem_id, language, code))
    submission_id = cursor.lastrowid
    conn.commit()
    conn.close()

    # 2. 동기적으로 직접 채점 실행
    simple_judge.judge_submission(submission_id)

    # [정답 보기 페널티] 모범 답안을 열람한 상태로 제출했다면 AC 통과 시 포인트를 지급하지 않기 위해 AC_LATE로 강제 상태 변경
    is_late_flag = data.get('is_late', False)

    conn2 = get_db_connection()
    if not is_late_flag:
        viewed = conn2.execute('''
            SELECT id FROM submissions
            WHERE user_id = ? AND problem_id = ? AND status = 'VIEW_ANSWER'
              AND date(submitted_at, 'localtime') = date('now', 'localtime')
        ''', (session_user_id, problem_id)).fetchone()
        if viewed:
            is_late_flag = True

    if is_late_flag:
        s = conn2.execute('SELECT status FROM submissions WHERE id = ?', (submission_id,)).fetchone()
        if s and s['status'] == 'AC':
            conn2.execute("UPDATE submissions SET status = 'AC_LATE' WHERE id = ?", (submission_id,))
            conn2.commit()
    conn2.close()

    return jsonify({"message": "코드가 성공적으로 제출되고 채점이 완료되었습니다.", "submission_id": submission_id})

@app.route("/api/submissions/<int:submission_id>", methods=["GET"])
def get_submission_result(submission_id):
    """?뱀젙 ?쒖텧???꾩옱 梨꾩젏 ?곹깭(Pending 濡쒕뵫 以? AC ?듦낵 ??瑜?議고쉶?⑸땲??"""
    conn = get_db_connection()
    submission = conn.execute(
        'SELECT status, time_used, memory_used, actual_output FROM submissions WHERE id = ?',
        (submission_id,)
    ).fetchone()
    conn.close()
    
    if not submission:
        return jsonify({"detail": "?쒖텧 ?댁뿭??李얠쓣 ???놁뒿?덈떎."}), 404
        
    return jsonify(dict(submission))

# --- 怨쇱젣(Assignment) API (愿由ъ옄?? ---
import random

@app.route("/api/admin/assignments", methods=["GET"])
@require_admin
def get_assignments():
    conn = get_db_connection()
    assignments = conn.execute('SELECT * FROM assignments ORDER BY id DESC').fetchall()
    
    # ?꾩껜 ?ъ슜??紐⑸줉 (admin ?쒖쇅)
    all_users = conn.execute("SELECT id, username, role FROM users WHERE role != 'admin'").fetchall()
    
    result = []
    for a in assignments:
        a_dict = dict(a)
        
        # ??怨쇱젣??????숈깮 ?꾪꽣留?
        target_users = []
        if a_dict['target_type'] == 'all':
            target_users = all_users
        elif a_dict['target_type'] == 'group':
            target_users = [u for u in all_users if u['role'] == a_dict['target_value']]
        elif a_dict['target_type'] == 'user':
            target_users = [u for u in all_users if u['username'] == a_dict['target_value']]
        
        # 怨쇱젣???ы븿??臾몄젣 ID ?뚯떛
        p_ids = [pid.strip() for pid in (a_dict['problem_ids'] or '').split(',') if pid.strip()]
        total_probs = len(p_ids)
        
        # 媛?????숈깮???꾨즺 ?щ? 吏묎퀎
        total_students = len(target_users)
        completed_students = 0
        
        if total_probs > 0 and total_students > 0:
            phs = ','.join(['?'] * total_probs)
            # end_time???덉쑝硫?留덇컧?쇨퉴吏留? ?놁쑝硫?異쒖젣 ?댄썑 ?꾩껜
            has_end = bool(a_dict.get('end_time'))
            for u in target_users:
                if has_end:
                    ac_query = f'''
                        SELECT COUNT(DISTINCT problem_id) as ac_cnt
                        FROM submissions
                        WHERE user_id = ? AND status = 'AC' AND problem_id IN ({phs})
                          AND submitted_at >= ? AND submitted_at <= ?
                    '''
                    params = [u['id']] + p_ids + [a_dict['created_at'], a_dict['end_time']]
                else:
                    ac_query = f'''
                        SELECT COUNT(DISTINCT problem_id) as ac_cnt
                        FROM submissions
                        WHERE user_id = ? AND status = 'AC' AND problem_id IN ({phs})
                          AND submitted_at >= ?
                    '''
                    params = [u['id']] + p_ids + [a_dict['created_at']]
                ac_row = conn.execute(ac_query, params).fetchone()
                if ac_row['ac_cnt'] >= total_probs:
                    completed_students += 1
        
        a_dict['total_students'] = total_students
        a_dict['completed_students'] = completed_students
        result.append(a_dict)
    
    conn.close()
    return jsonify(result)


@app.route("/api/admin/problems_with_answers", methods=["GET"])
@require_admin
def get_problems_with_answers():
    conn = get_db_connection()
    problems = conn.execute('SELECT id, display_id, title, difficulty, supported_languages, answer_python, answer_java FROM problems ORDER BY difficulty ASC, display_id ASC').fetchall()
    conn.close()
    
    result = []
    for p in problems:
        p_dict = dict(p)
        p_dict['has_python'] = bool(p_dict['answer_python'] and p_dict['answer_python'].strip())
        p_dict['has_java'] = bool(p_dict['answer_java'] and p_dict['answer_java'].strip())
        # We don't send the full code to the list to save bandwidth, just the status
        del p_dict['answer_python']
        del p_dict['answer_java']
        result.append(p_dict)
    return jsonify(result)

@app.route("/api/admin/assignments", methods=["POST"])
@require_admin
def create_assignment():
    data = request.json
    title = data.get('title')
    description = data.get('description', '')
    target_type = data.get('target_type', 'all')
    target_value = data.get('target_value', '')
    start_time = data.get('start_time', '')
    end_time = data.get('end_time', '')
    problem_mode = data.get('problem_mode', 'manual')
    
    conn = get_db_connection()
    problem_ids_str = ""
    
    if problem_mode == 'random':
        # ?쒕뜡 異쒖젣: ?뱀젙 ?쒖씠?꾩뿉??N媛?戮묎린
        diff = data.get('random_difficulty')
        count = data.get('random_count', 5)
        # ?쒖씠???꾪꽣
        if diff == 'all':
            pool = conn.execute('SELECT id FROM problems').fetchall()
        else:
            pool = conn.execute('SELECT id FROM problems WHERE difficulty = ?', (diff,)).fetchall()
            
        pool_ids = [p['id'] for p in pool]
        if len(pool_ids) < int(count):
            count = len(pool_ids)  # ???媛?닔蹂대떎 留롮씠 戮묒쑝???쒕룄?섎㈃ ?꾩껜留?戮묒쓬
            
        selected_ids = random.sample(pool_ids, int(count))
        problem_ids_str = ",".join(map(str, selected_ids))
    else:
        # ?섎룞 異쒖젣: 嫄대꽕諛쏆? ID 諛곗뿴
        manual_ids = data.get('manual_ids', [])
        problem_ids_str = ",".join(map(str, manual_ids))
        
    if not problem_ids_str:
        conn.close()
        return jsonify({"detail": "?좊떦??臾몄젣媛 ?놁뒿?덈떎. 議곌굔??留욌뒗 臾몄젣媛 議댁옱?섎뒗吏 ?뺤씤?섏꽭??"}), 400
        
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO assignments (title, description, target_type, target_value, start_time, end_time, problem_ids)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', (title, description, target_type, target_value, start_time, end_time, problem_ids_str))
    conn.commit()
    conn.close()
    
    return jsonify({"message": "怨쇱젣媛 ?깃났?곸쑝濡?諛쒗뻾?섏뿀?듬땲??"}), 201

@app.route("/api/admin/assignments/<int:assignment_id>", methods=["DELETE"])
@require_admin
def delete_assignment(assignment_id):
    conn = get_db_connection()
    conn.execute('DELETE FROM assignments WHERE id = ?', (assignment_id,))
    conn.commit()
    conn.close()
    return jsonify({"message": "怨쇱젣媛 ??젣?섏뿀?듬땲??"})

@app.route("/api/admin/assignments/<int:assignment_id>/progress", methods=["GET"])
@require_admin
def get_assignment_admin_progress(assignment_id):
    """愿由ъ옄?? ?대떦 怨쇱젣???좊떦??紐⑤뱺 ?숈깮??吏꾪뻾瑜좉낵 臾몄젣蹂??깃났 ?щ?瑜?諛섑솚?⑸땲??"""
    conn = get_db_connection()
    assignment = conn.execute('SELECT * FROM assignments WHERE id = ?', (assignment_id,)).fetchone()
    if not assignment:
        conn.close()
        return jsonify({"detail": "Assignment not found"}), 404
        
    user = None
    if str(user_id).isdigit():
        user = conn.execute('SELECT id FROM users WHERE id = ?', (int(user_id),)).fetchone()
    if not user:
        user = conn.execute('SELECT id FROM users WHERE username = ?', (str(user_id),)).fetchone()
    if not user and 'user_id' in session:
        user = conn.execute('SELECT id FROM users WHERE id = ?', (session['user_id'],)).fetchone()
    actual_user_id = user['id'] if user else (int(user_id) if str(user_id).isdigit() else None)

    p_ids = [pid.strip() for pid in assignment['problem_ids'].split(',') if pid.strip()]
    if not p_ids:
        conn.close()
        return jsonify({"users": [], "problems": []})

    # 臾몄젣 ?뺣낫 媛?몄삤湲?
    phs = ','.join(['?']*len(p_ids))
    problems = conn.execute(f'SELECT id, display_id, title FROM problems WHERE id IN ({phs}) ORDER BY display_id ASC', p_ids).fetchall()
    
    # ????좎? 媛?몄삤湲?
    target_type = assignment['target_type']
    target_value = assignment['target_value']
    
    if target_type == 'all':
        users = conn.execute("SELECT id, username, nickname FROM users WHERE role != 'admin' ORDER BY id ASC").fetchall()
    elif target_type == 'group':
        users = conn.execute("SELECT id, username, nickname FROM users WHERE role = ? ORDER BY id ASC", (target_value,)).fetchall()
    elif target_type == 'user':
        users = conn.execute("SELECT id, username, nickname FROM users WHERE username = ?", (target_value,)).fetchall()
    else:
        users = []

    user_progress = []
    created_at = assignment['created_at']
    end_time = assignment['end_time']  # 留덇컧??(None?????덉쓬)
    
    for u in users:
        # ???좎?媛 怨쇱젣 湲곌컙 ?댁뿉 ??臾몄젣??(AC)
        if end_time:
            ac_records = conn.execute(
                f"SELECT DISTINCT problem_id FROM submissions WHERE user_id = ? AND status = 'AC' AND problem_id IN ({phs}) AND submitted_at >= ? AND submitted_at <= ?",
                [u['id']] + p_ids + [created_at, end_time]
            ).fetchall()
        else:
            ac_records = conn.execute(
                f"SELECT DISTINCT problem_id FROM submissions WHERE user_id = ? AND status = 'AC' AND problem_id IN ({phs}) AND submitted_at >= ?",
                [u['id']] + p_ids + [created_at]
            ).fetchall()
        
        ac_set = {row['problem_id'] for row in ac_records}
        
        # 臾몄젣蹂?寃곌낵
        results = []
        for p in problems:
            results.append({
                "problem_id": p['id'],
                "is_solved": p['id'] in ac_set
            })
            
        user_progress.append({
            "user_id": u['id'],
            "username": u['username'],
            "nickname": u['nickname'],
            "solved_count": len(ac_set),
            "total_count": len(problems),
            "results": results
        })

    conn.close()
    return jsonify({
        "assignment_title": assignment['title'],
        "problems": [dict(p) for p in problems],
        "users": user_progress
    })


# --- 怨쇱젣 API (?숈깮?? ---
@app.route("/api/assignments/my/<user_id>", methods=["GET"])
def get_my_assignments(user_id):
    conn = get_db_connection()
    user = None
    if str(user_id).isdigit():
        user = conn.execute('SELECT id, username, role FROM users WHERE id = ?', (int(user_id),)).fetchone()
    if not user:
        user = conn.execute('SELECT id, username, role FROM users WHERE username = ?', (str(user_id),)).fetchone()
    if not user and 'user_id' in session:
        user = conn.execute('SELECT id, username, role FROM users WHERE id = ?', (session['user_id'],)).fetchone()
    if not user:
         conn.close()
         return jsonify({"detail": "User not found"}), 404
         
    role = user['role']
    username = user['username']
    actual_user_id = user['id']
    
    # 1. ??곸씠 all ?닿굅?? group????role ?닿굅?? user媛 ??username ??怨쇱젣留?媛?몄샂
    query = '''
        SELECT * FROM assignments 
        WHERE target_type = 'all' 
           OR (target_type = 'group' AND target_value = ?)
           OR (target_type = 'user' AND target_value = ?)
        ORDER BY id DESC
    '''
    my_assignments = conn.execute(query, (role, username)).fetchall()
    
    result = []
    # 2. 媛?怨쇱젣蹂꾨줈 ?꾩옱 ?ъ꽦??紐?臾몄젣 ?듦낵?덈뒗吏) 怨꾩궛
    for a in my_assignments:
        a_dict = dict(a)
        if not a_dict['problem_ids']:
            continue
        p_ids = a_dict['problem_ids'].split(',')
        total_probs = len(p_ids)
        
        # 臾몄젣 以??닿? ?듦낵(AC)??寃껋쓽 媛?닔 援ы븯湲?(怨쇱젣 湲곌컙 ?댁뿉 ??寃껊쭔 ?몄젙)
        phs = ','.join(['?']*total_probs)
        # end_time???덉쑝硫?留덇컧?쇨퉴吏留? ?놁쑝硫?異쒖젣 ?댄썑 ?꾩껜
        if a_dict.get('end_time'):
            ac_count_query = f'''
                SELECT COUNT(DISTINCT problem_id) as ac_cnt
                FROM submissions
                WHERE user_id = ? AND status = 'AC' AND problem_id IN ({phs})
                  AND submitted_at >= ? AND submitted_at <= ?
            '''
            params = [actual_user_id] + p_ids + [a_dict['created_at'], a_dict['end_time']]
        else:
            ac_count_query = f'''
                SELECT COUNT(DISTINCT problem_id) as ac_cnt
                FROM submissions
                WHERE user_id = ? AND status = 'AC' AND problem_id IN ({phs})
                  AND submitted_at >= ?
            '''
            params = [actual_user_id] + p_ids + [a_dict['created_at']]
        ac_row = conn.execute(ac_count_query, params).fetchone()
        
        a_dict['solved_count'] = ac_row['ac_cnt']
        a_dict['total_count'] = total_probs
        result.append(a_dict)
        
    conn.close()
    return jsonify(result)

@app.route("/api/assignments/<int:assignment_id>/progress/<user_id>", methods=["GET"])
def get_assignment_progress(assignment_id, user_id):
    """怨쇱젣 ?곸꽭 酉? ?랁븳 臾몄젣?ㅼ쓽 ?쒕ぉ/?쒖씠??諛?蹂몄씤 ?⑥뒪 ?щ?瑜?諛섑솚"""
    conn = get_db_connection()
    assignment = conn.execute('SELECT * FROM assignments WHERE id = ?', (assignment_id,)).fetchone()
    if not assignment:
        conn.close()
        return jsonify({"detail": "Assignment not found"}), 404
        
    p_ids = [pid.strip() for pid in assignment['problem_ids'].split(',') if pid.strip()]
    if not p_ids:
        conn.close()
        return jsonify({"assignment": dict(assignment), "problems": []})
        
    phs = ','.join(['?']*len(p_ids))
    # 臾몄젣 湲곕낯 ?뺣낫 議고쉶
    problems_query = f'''
        SELECT id, display_id, title, difficulty 
        FROM problems 
        WHERE id IN ({phs})
        ORDER BY display_id ASC
    '''
    problems = conn.execute(problems_query, p_ids).fetchall()
    
    # ???좎?媛 ?대떦 臾몄젣?ㅼ쓣 AC 諛쏆븯?붿? ?뺤씤 (怨쇱젣 湲곌컙 ?댁뿉 ??寃껊쭔)
    end_time = assignment['end_time']
    if end_time:
        ac_query = f'''
            SELECT DISTINCT problem_id 
            FROM submissions 
            WHERE user_id = ? AND status = 'AC' AND problem_id IN ({phs})
              AND submitted_at >= ? AND submitted_at <= ?
        '''
        params = [actual_user_id] + p_ids + [assignment['created_at'], end_time]
    else:
        ac_query = f'''
            SELECT DISTINCT problem_id 
            FROM submissions 
            WHERE user_id = ? AND status = 'AC' AND problem_id IN ({phs})
              AND submitted_at >= ?
        '''
        params = [actual_user_id] + p_ids + [assignment['created_at']]
    ac_records = conn.execute(ac_query, params).fetchall()
    ac_set = {row['problem_id'] for row in ac_records}
    
    result_probs = []
    for p in problems:
        p_dict = dict(p)
        p_dict['is_solved'] = p_dict['id'] in ac_set
        result_probs.append(p_dict)
        
    conn.close()
    return jsonify({
        "assignment": dict(assignment),
        "problems": result_probs
    })

# --- 프로젝트 기획실 & 프롬프트 생성소 API (Project Board APIs) ---

def resolve_project_user(conn, user_id=None):
    """
    세션 또는 전달된 user_id(숫자 ID 또는 username)로부터 DB 사용자 정보를 확인합니다.
    """
    user = None
    target_id = user_id or session.get('user_id')
    if target_id is not None and str(target_id).strip() != '':
        target_str = str(target_id).strip()
        if target_str.isdigit():
            user = conn.execute("SELECT id, username, nickname, role FROM users WHERE id = ?", (int(target_str),)).fetchone()
        if not user:
            user = conn.execute("SELECT id, username, nickname, role FROM users WHERE username = ?", (target_str,)).fetchone()
    if not user and 'user_id' in session:
        user = conn.execute("SELECT id, username, nickname, role FROM users WHERE id = ?", (session['user_id'],)).fetchone()
    return user

def ensure_projects_url_column(conn):
    """projects 테이블에 project_url 컬럼이 없으면 자동 추가합니다."""
    cols = [r[1] for r in conn.execute("PRAGMA table_info(projects)").fetchall()]
    if 'project_url' not in cols:
        conn.execute("ALTER TABLE projects ADD COLUMN project_url TEXT DEFAULT ''")
        conn.commit()


@app.route("/api/projects", methods=["GET"])
def get_projects():
    """
    프로젝트 기획서 목록을 조회합니다.
    - mine=1 파라미터가 있는 경우 본인 프로젝트만 필터링합니다.
    - category 파라미터로 카테고리 필터링 지원.
    - q 파라미터로 제목/내용 검색 지원.
    """
    raw_user_id = request.args.get('user_id') or session.get('user_id')
    mine = request.args.get('mine') == '1'
    category = request.args.get('category', '').strip()
    q = request.args.get('q', '').strip()

    conn = get_db_connection()
    try:
        ensure_projects_url_column(conn)
        user = resolve_project_user(conn, raw_user_id)
        is_admin = (user and user['role'] == 'admin') or (session.get('role') == 'admin')

        query = "SELECT id, user_id, author_name, title, category, tech_stack, project_url, is_public, created_at, updated_at FROM projects WHERE 1=1"
        params = []

        if mine:
            if not user:
                return jsonify({"detail": "로그인이 필요합니다."}), 401
            query += " AND (user_id = ? OR user_id = ?)"
            params.extend([str(user['id']), str(user['username'])])
        else:
            if is_admin:
                # 관리자는 모든 공개/비공개 프로젝트 열람 가능
                pass
            elif user:
                # 일반 사용자는 전체 공개 프로젝트 + 본인의 비공개 프로젝트 열람 가능
                query += " AND (is_public = 1 OR user_id = ? OR user_id = ?)"
                params.extend([str(user['id']), str(user['username'])])
            else:
                query += " AND is_public = 1"

        if category and category != 'all':
            query += " AND category = ?"
            params.append(category)

        if q:
            query += " AND (title LIKE ? OR tech_stack LIKE ? OR content LIKE ?)"
            wildcard = f"%{q}%"
            params.extend([wildcard, wildcard, wildcard])

        query += " ORDER BY updated_at DESC, id DESC"
        rows = conn.execute(query, params).fetchall()

        projects = []
        for r in rows:
            projects.append({
                "id": r["id"],
                "user_id": r["user_id"],
                "author_name": r["author_name"],
                "title": r["title"],
                "category": r["category"],
                "tech_stack": r["tech_stack"],
                "project_url": r["project_url"] or "",
                "is_public": bool(r["is_public"]),
                "created_at": r["created_at"],
                "updated_at": r["updated_at"]
            })
        return jsonify(projects), 200
    finally:
        conn.close()

@app.route("/api/projects/<int:project_id>", methods=["GET"])
def get_project_detail(project_id):
    """
    특정 프로젝트의 상세 내용(마크다운 본문 포함)을 반환합니다.
    """
    raw_user_id = request.args.get('user_id') or session.get('user_id')

    conn = get_db_connection()
    try:
        ensure_projects_url_column(conn)
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not row:
            return jsonify({"detail": "프로젝트를 찾을 수 없습니다."}), 404

        user = resolve_project_user(conn, raw_user_id)
        is_admin = (user and user['role'] == 'admin') or (session.get('role') == 'admin')
        is_owner = (user and (str(row["user_id"]) == str(user['id']) or str(row["user_id"]) == str(user['username'])))
        if not is_owner and raw_user_id and str(row["user_id"]) == str(raw_user_id):
            is_owner = True

        if not row["is_public"] and not is_admin and not is_owner:
            return jsonify({"detail": "비공개 프로젝트입니다."}), 403

        return jsonify({
            "id": row["id"],
            "user_id": row["user_id"],
            "author_name": row["author_name"],
            "title": row["title"],
            "category": row["category"],
            "tech_stack": row["tech_stack"],
            "project_url": row["project_url"] or "",
            "content": row["content"],
            "is_public": bool(row["is_public"]),
            "created_at": row["created_at"],
            "updated_at": row["updated_at"]
        }), 200
    finally:
        conn.close()

@app.route("/api/projects", methods=["POST"])
def create_project():
    """
    새로운 프로젝트 기획서를 등록합니다.
    """
    data = request.json or {}
    raw_user_id = data.get('user_id') or session.get('user_id')
    if not raw_user_id:
        return jsonify({"detail": "로그인이 필요합니다."}), 401

    title = data.get('title', '').strip()
    if not title:
        return jsonify({"detail": "프로젝트 제목을 입력해주세요."}), 400

    content = data.get('content', '').strip()
    if not content:
        return jsonify({"detail": "기획서 내용을 입력해주세요."}), 400

    category = data.get('category', 'general').strip()
    tech_stack = data.get('tech_stack', '').strip()
    project_url = (data.get('project_url') or '').strip()
    if project_url and not project_url.startswith(('http://', 'https://', '/')):
        project_url = 'https://' + project_url

    raw_public = data.get('is_public')
    if raw_public is None:
        is_public = 1
    elif isinstance(raw_public, str):
        is_public = 1 if raw_public.lower() in ('true', '1', 'public') else 0
    else:
        is_public = 1 if bool(raw_public) else 0

    conn = get_db_connection()
    try:
        user = resolve_project_user(conn, raw_user_id)
        actual_user_id = str(user['id']) if user else str(raw_user_id)
        author_name = data.get('author_name', '').strip()
        if not author_name and user:
            author_name = user['nickname']
        if not author_name:
            author_name = "학생"

        cursor = conn.cursor()
        ensure_projects_url_column(conn)
        cursor.execute("""
            INSERT INTO projects (user_id, author_name, title, category, tech_stack, project_url, content, is_public)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (actual_user_id, author_name, title, category, tech_stack, project_url, content, is_public))
        project_id = cursor.lastrowid
        conn.commit()
        return jsonify({"message": "프로젝트가 성공적으로 등록되었습니다.", "id": project_id}), 201
    finally:
        conn.close()

@app.route("/api/projects/<int:project_id>", methods=["PUT"])
def update_project(project_id):
    """
    프로젝트 기획서를 수정합니다 (작성자 또는 관리자 권한).
    """
    data = request.json or {}
    raw_user_id = data.get('user_id') or session.get('user_id')

    if not raw_user_id:
        return jsonify({"detail": "로그인이 필요합니다."}), 401

    conn = get_db_connection()
    try:
        ensure_projects_url_column(conn)
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not row:
            return jsonify({"detail": "프로젝트를 찾을 수 없습니다."}), 404

        user = resolve_project_user(conn, raw_user_id)
        is_admin = (user and user['role'] == 'admin') or (session.get('role') == 'admin')
        is_owner = (user and (str(row["user_id"]) == str(user['id']) or str(row["user_id"]) == str(user['username'])))
        if not is_owner and str(row["user_id"]) == str(raw_user_id):
            is_owner = True

        if not is_admin and not is_owner:
            return jsonify({"detail": "수정 권한이 없습니다."}), 403

        title = data.get('title', row['title']).strip()
        content = data.get('content', row['content']).strip()
        category = data.get('category', row['category']).strip()
        tech_stack = data.get('tech_stack', row['tech_stack']).strip()
        project_url = (data.get('project_url', row['project_url'] or '') or '').strip()
        if project_url and not project_url.startswith(('http://', 'https://', '/')):
            project_url = 'https://' + project_url

        if 'is_public' in data:
            raw_public = data['is_public']
            if isinstance(raw_public, str):
                is_public = 1 if raw_public.lower() in ('true', '1', 'public') else 0
            else:
                is_public = 1 if bool(raw_public) else 0
        else:
            is_public = 1 if row['is_public'] else 0

        conn.execute("""
            UPDATE projects
            SET title = ?, content = ?, category = ?, tech_stack = ?, project_url = ?, is_public = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        """, (title, content, category, tech_stack, project_url, is_public, project_id))
        conn.commit()
        return jsonify({"message": "프로젝트가 성공적으로 수정되었습니다."}), 200
    finally:
        conn.close()

@app.route("/api/projects/<int:project_id>", methods=["DELETE"])
def delete_project(project_id):
    """
    프로젝트를 삭제합니다 (작성자 또는 관리자 권한).
    """
    raw_user_id = request.args.get('user_id') or session.get('user_id')
    if not raw_user_id:
        return jsonify({"detail": "로그인이 필요합니다."}), 401

    conn = get_db_connection()
    try:
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not row:
            return jsonify({"detail": "프로젝트를 찾을 수 없습니다."}), 404

        user = resolve_project_user(conn, raw_user_id)
        is_admin = (user and user['role'] == 'admin') or (session.get('role') == 'admin')
        is_owner = (user and (str(row["user_id"]) == str(user['id']) or str(row["user_id"]) == str(user['username'])))
        if not is_owner and str(row["user_id"]) == str(raw_user_id):
            is_owner = True

        if not is_admin and not is_owner:
            return jsonify({"detail": "삭제 권한이 없습니다."}), 403

        conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        conn.commit()
        return jsonify({"message": "프로젝트가 삭제되었습니다."}), 200
    finally:
        conn.close()

# --- 프론트엔드 HTML 파일 서빙 라우트 ---
@app.route("/home")
@app.route("/home.html")
def serve_home():
    return send_file('home.html')

@app.route("/roadmap")
@app.route("/roadmap.html")
def serve_roadmap():
    return redirect('/home.html#roadmap')

@app.route("/ai_board")
@app.route("/ai_board.html")
def serve_ai_board():
    return send_file('ai_board.html')


# ============================================================
# AI 게시판 (AI Board) DB 테이블 및 API
# ============================================================
AI_BOARD_CATEGORIES = ['AI 정보', '프롬프트·팁', '작품공유', '질문·토론']
AI_BOARD_STUDENT_CATEGORIES = ['질문·토론']


def ensure_ai_board_tables(conn):
    """AI 게시판 관련 테이블(게시글, 댓글, 좋아요)이 없으면 자동 생성합니다."""
    conn.execute('''
        CREATE TABLE IF NOT EXISTS ai_board_posts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT NOT NULL DEFAULT 'AI 정보',
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            link_url TEXT DEFAULT '',
            author_id INTEGER NOT NULL,
            author_name TEXT NOT NULL,
            is_pinned INTEGER NOT NULL DEFAULT 0,
            view_count INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    conn.execute('''
        CREATE TABLE IF NOT EXISTS ai_board_comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            post_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            author_name TEXT NOT NULL,
            author_role TEXT DEFAULT '',
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    conn.execute('''
        CREATE TABLE IF NOT EXISTS ai_board_likes (
            post_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (post_id, user_id)
        )
    ''')
    conn.execute("UPDATE ai_board_posts SET category = 'AI 정보' WHERE category = 'AI 소식'")
    conn.execute("UPDATE ai_board_posts SET category = '작품공유' WHERE category = 'AI 작품공유'")
    conn.commit()


@app.route("/api/ai-board/posts", methods=["GET"])
def get_ai_board_posts():
    """AI 게시판 목록 조회 (카테고리 필터, 키워드 검색, 공지 상단 고정, 좋아요/댓글 수 포함)"""
    category = (request.args.get('category') or '').strip()
    keyword = (request.args.get('q') or '').strip()
    current_user_id = session.get('user_id')

    conn = get_db_connection()
    try:
        ensure_ai_board_tables(conn)
        where_clauses = []
        params = []

        if category and category != '전체':
            where_clauses.append("p.category = ?")
            params.append(category)

        if keyword:
            where_clauses.append("(p.title LIKE ? OR p.content LIKE ? OR p.author_name LIKE ?)")
            like_kw = f"%{keyword}%"
            params.extend([like_kw, like_kw, like_kw])

        where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

        query = f'''
            SELECT
                p.id, p.category, p.title, p.content, p.link_url,
                p.author_id, p.author_name, p.is_pinned, p.view_count,
                p.created_at, p.updated_at,
                (SELECT COUNT(*) FROM ai_board_likes l WHERE l.post_id = p.id) AS like_count,
                (SELECT COUNT(*) FROM ai_board_comments c WHERE c.post_id = p.id) AS comment_count
            FROM ai_board_posts p
            {where_sql}
            ORDER BY p.is_pinned DESC, p.id DESC
        '''
        rows = conn.execute(query, params).fetchall()

        liked_ids = set()
        if current_user_id:
            liked_rows = conn.execute(
                "SELECT post_id FROM ai_board_likes WHERE user_id = ?",
                (current_user_id,)
            ).fetchall()
            liked_ids = {r['post_id'] for r in liked_rows}

        posts = []
        for r in rows:
            item = dict(r)
            item['liked_by_me'] = item['id'] in liked_ids
            posts.append(item)

        return jsonify({"posts": posts, "categories": AI_BOARD_CATEGORIES})
    finally:
        conn.close()


@app.route("/api/ai-board/posts/<int:post_id>", methods=["GET"])
def get_ai_board_post_detail(post_id):
    """AI 게시판 상세 조회 (조회수 +1, 댓글 목록, 좋아요 여부 포함)"""
    current_user_id = session.get('user_id')
    conn = get_db_connection()
    try:
        ensure_ai_board_tables(conn)
        post = conn.execute("SELECT * FROM ai_board_posts WHERE id = ?", (post_id,)).fetchone()
        if not post:
            return jsonify({"detail": "게시글을 찾을 수 없습니다."}), 404

        conn.execute("UPDATE ai_board_posts SET view_count = view_count + 1 WHERE id = ?", (post_id,))
        conn.commit()

        post_dict = dict(post)
        post_dict['view_count'] = (post_dict.get('view_count') or 0) + 1
        post_dict['like_count'] = conn.execute(
            "SELECT COUNT(*) FROM ai_board_likes WHERE post_id = ?", (post_id,)
        ).fetchone()[0]
        post_dict['liked_by_me'] = False
        if current_user_id:
            liked = conn.execute(
                "SELECT 1 FROM ai_board_likes WHERE post_id = ? AND user_id = ?",
                (post_id, current_user_id)
            ).fetchone()
            post_dict['liked_by_me'] = liked is not None

        comments = conn.execute(
            '''
            SELECT id, post_id, user_id, author_name, author_role, content, created_at
            FROM ai_board_comments
            WHERE post_id = ?
            ORDER BY id ASC
            ''',
            (post_id,)
        ).fetchall()

        return jsonify({
            "post": post_dict,
            "comments": [dict(c) for c in comments]
        })
    finally:
        conn.close()


@app.route("/api/ai-board/posts", methods=["POST"])
def create_ai_board_post():
    """AI 게시판 글 작성 (관리자: 전체 카테고리+공지 고정, 일반 회원: 질문·토론만 가능)"""
    author_id = session.get('user_id')
    role = session.get('role')
    if not author_id:
        return jsonify({"detail": "로그인이 필요합니다."}), 401

    data = request.json or {}
    category = (data.get('category') or '질문·토론').strip()
    if category not in AI_BOARD_CATEGORIES:
        return jsonify({"detail": "올바르지 않은 카테고리입니다."}), 400

    if role != 'admin' and category not in AI_BOARD_STUDENT_CATEGORIES:
        return jsonify({"detail": "일반 회원은 '질문·토론' 카테고리에서만 글을 작성할 수 있습니다."}), 403

    title = (data.get('title') or '').strip()
    content = (data.get('content') or '').strip()
    link_url = (data.get('link_url') or '').strip()
    is_pinned = 1 if (role == 'admin' and data.get('is_pinned')) else 0

    if not title or not content:
        return jsonify({"detail": "제목과 본문을 모두 입력해주세요."}), 400

    conn = get_db_connection()
    try:
        ensure_ai_board_tables(conn)
        user_row = conn.execute("SELECT nickname FROM users WHERE id = ?", (author_id,)).fetchone()
        author_name = user_row['nickname'] if user_row else '회원'

        cur = conn.execute(
            '''
            INSERT INTO ai_board_posts (category, title, content, link_url, author_id, author_name, is_pinned)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ''',
            (category, title, content, link_url, author_id, author_name, is_pinned)
        )
        conn.commit()
        return jsonify({"message": "게시글이 등록되었습니다.", "id": cur.lastrowid}), 201
    finally:
        conn.close()


@app.route("/api/ai-board/posts/<int:post_id>", methods=["PUT"])
def update_ai_board_post(post_id):
    """AI 게시판 글 수정 (관리자 또는 본인 작성글)"""
    user_id = session.get('user_id')
    role = session.get('role')
    if not user_id:
        return jsonify({"detail": "로그인이 필요합니다."}), 401

    data = request.json or {}
    category = (data.get('category') or '질문·토론').strip()
    if category not in AI_BOARD_CATEGORIES:
        return jsonify({"detail": "올바르지 않은 카테고리입니다."}), 400

    if role != 'admin' and category not in AI_BOARD_STUDENT_CATEGORIES:
        return jsonify({"detail": "일반 회원은 '질문·토론' 카테고리만 선택할 수 있습니다."}), 403

    title = (data.get('title') or '').strip()
    content = (data.get('content') or '').strip()
    link_url = (data.get('link_url') or '').strip()
    is_pinned = 1 if (role == 'admin' and data.get('is_pinned')) else 0

    if not title or not content:
        return jsonify({"detail": "제목과 본문을 모두 입력해주세요."}), 400

    conn = get_db_connection()
    try:
        ensure_ai_board_tables(conn)
        post = conn.execute("SELECT id, author_id FROM ai_board_posts WHERE id = ?", (post_id,)).fetchone()
        if not post:
            return jsonify({"detail": "게시글을 찾을 수 없습니다."}), 404

        if role != 'admin' and str(post['author_id']) != str(user_id):
            return jsonify({"detail": "본인이 작성한 글만 수정할 수 있습니다."}), 403

        conn.execute(
            '''
            UPDATE ai_board_posts
            SET category = ?, title = ?, content = ?, link_url = ?, is_pinned = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            ''',
            (category, title, content, link_url, is_pinned, post_id)
        )
        conn.commit()
        return jsonify({"message": "게시글이 수정되었습니다."})
    finally:
        conn.close()


@app.route("/api/ai-board/posts/<int:post_id>", methods=["DELETE"])
def delete_ai_board_post(post_id):
    """AI 게시판 글 삭제 (관리자 또는 본인 작성글)"""
    user_id = session.get('user_id')
    role = session.get('role')
    if not user_id:
        return jsonify({"detail": "로그인이 필요합니다."}), 401

    conn = get_db_connection()
    try:
        ensure_ai_board_tables(conn)
        post = conn.execute("SELECT id, author_id FROM ai_board_posts WHERE id = ?", (post_id,)).fetchone()
        if not post:
            return jsonify({"detail": "게시글을 찾을 수 없습니다."}), 404

        if role != 'admin' and str(post['author_id']) != str(user_id):
            return jsonify({"detail": "본인이 작성한 글만 삭제할 수 있습니다."}), 403

        conn.execute("DELETE FROM ai_board_comments WHERE post_id = ?", (post_id,))
        conn.execute("DELETE FROM ai_board_likes WHERE post_id = ?", (post_id,))
        conn.execute("DELETE FROM ai_board_posts WHERE id = ?", (post_id,))
        conn.commit()
        return jsonify({"message": "게시글이 삭제되었습니다."})
    finally:
        conn.close()


@app.route("/api/ai-board/posts/<int:post_id>/like", methods=["POST"])
def toggle_ai_board_like(post_id):
    """로그인 사용자 좋아요(추천) 토글"""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({"detail": "로그인이 필요합니다."}), 401

    conn = get_db_connection()
    try:
        ensure_ai_board_tables(conn)
        exists = conn.execute("SELECT id FROM ai_board_posts WHERE id = ?", (post_id,)).fetchone()
        if not exists:
            return jsonify({"detail": "게시글을 찾을 수 없습니다."}), 404

        existing = conn.execute(
            "SELECT 1 FROM ai_board_likes WHERE post_id = ? AND user_id = ?",
            (post_id, user_id)
        ).fetchone()
        if existing:
            conn.execute("DELETE FROM ai_board_likes WHERE post_id = ? AND user_id = ?", (post_id, user_id))
            liked = False
        else:
            conn.execute("INSERT INTO ai_board_likes (post_id, user_id) VALUES (?, ?)", (post_id, user_id))
            liked = True
        conn.commit()

        like_count = conn.execute(
            "SELECT COUNT(*) FROM ai_board_likes WHERE post_id = ?", (post_id,)
        ).fetchone()[0]
        return jsonify({"liked": liked, "like_count": like_count})
    finally:
        conn.close()


@app.route("/api/ai-board/posts/<int:post_id>/comments", methods=["POST"])
def create_ai_board_comment(post_id):
    """로그인 사용자(학생/관리자) 댓글 작성"""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({"detail": "로그인이 필요합니다."}), 401

    data = request.json or {}
    content = (data.get('content') or '').strip()
    if not content:
        return jsonify({"detail": "댓글 내용을 입력해주세요."}), 400

    conn = get_db_connection()
    try:
        ensure_ai_board_tables(conn)
        exists = conn.execute("SELECT id FROM ai_board_posts WHERE id = ?", (post_id,)).fetchone()
        if not exists:
            return jsonify({"detail": "게시글을 찾을 수 없습니다."}), 404

        user_row = conn.execute("SELECT nickname, role FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user_row:
            return jsonify({"detail": "사용자 정보를 찾을 수 없습니다."}), 404

        cur = conn.execute(
            '''
            INSERT INTO ai_board_comments (post_id, user_id, author_name, author_role, content)
            VALUES (?, ?, ?, ?, ?)
            ''',
            (post_id, user_id, user_row['nickname'], user_row['role'], content)
        )
        conn.commit()
        return jsonify({
            "message": "댓글이 등록되었습니다.",
            "comment": {
                "id": cur.lastrowid,
                "post_id": post_id,
                "user_id": user_id,
                "author_name": user_row['nickname'],
                "author_role": user_row['role'],
                "content": content
            }
        }), 201
    finally:
        conn.close()


@app.route("/api/ai-board/comments/<int:comment_id>", methods=["DELETE"])
def delete_ai_board_comment(comment_id):
    """댓글 삭제 (본인 또는 관리자만 가능)"""
    user_id = session.get('user_id')
    role = session.get('role')
    if not user_id:
        return jsonify({"detail": "로그인이 필요합니다."}), 401

    conn = get_db_connection()
    try:
        ensure_ai_board_tables(conn)
        comment = conn.execute("SELECT id, user_id FROM ai_board_comments WHERE id = ?", (comment_id,)).fetchone()
        if not comment:
            return jsonify({"detail": "댓글을 찾을 수 없습니다."}), 404

        if role != 'admin' and str(comment['user_id']) != str(user_id):
            return jsonify({"detail": "본인이 작성한 댓글만 삭제할 수 있습니다."}), 403

        conn.execute("DELETE FROM ai_board_comments WHERE id = ?", (comment_id,))
        conn.commit()
        return jsonify({"message": "댓글이 삭제되었습니다."})
    finally:
        conn.close()

@app.route("/projects")
@app.route("/projects.html")
def serve_projects():
    return send_file('projects.html')

@app.route("/")
@app.route("/index.html")
def serve_index():
    # 기초반(beginner) 사용자가 대시보드(index.html)에 직접 접근할 경우 학습 자료실로 안전하게 리다이렉트합니다.
    if is_beginner_user():
        return redirect('/materials.html')
    return send_file('index.html')

@app.route("/judge.html")
def serve_judge():
    # 기초반(beginner) 사용자가 문제 풀이 및 채점실(judge.html)에 직접 접근할 경우 학습 자료실로 리다이렉트합니다.
    if is_beginner_user():
        return redirect('/materials.html')
    return send_file('judge.html')

@app.route("/auth.html")
def serve_auth():
    return send_file('auth.html')

@app.route("/settings")
@app.route("/settings.html")
def serve_settings():
    """
    사용자 환경설정(settings.html) 페이지를 서빙하는 라우트입니다.
    인증되지 않은 사용자는 로그인 페이지(/auth.html)로 안전하게 리다이렉트합니다.
    기초반(beginner) 사용자도 본인 설정 관리는 자유롭게 이용할 수 있습니다.
    """
    if not session.get('user_id'):
        return redirect('/auth.html')
    return send_file('settings.html')

# --- 새로 추가된 통합 학습 자료실 라우트 ---
@app.route("/materials.html")
def serve_materials_dashboard():
    return send_file('materials.html')

# --- 블록 코딩 학습관 라우트 ---
@app.route("/block_coding.html")
@app.route("/block-coding.html")
@app.route("/block-coding")
@app.route("/block_coding")
def serve_block_coding():
    return send_file('block_coding.html')

@app.route("/materials/<lang>/", methods=["GET"])
@app.route("/materials/<lang>", methods=["GET"])
@app.route("/materials/<lang>/<path:filename>", methods=["GET"])
def serve_material_file(lang, filename="index.html"):
    """
    각 과목별 학습 교재 및 정적 자산(CSS, JS, 이미지 등)을 서빙하는 통합 라우트입니다.
    AI 교육과정(lang == 'ai')의 2 학습(02-better-prompts)은 서버 세션 및 진도 기반으로 직접 접근을 차단합니다.
    """
    if not filename:
        filename = "index.html"

    # 요청 경로가 디렉터리인 경우 index.html을 기본 파일로 지정
    target_material_path = os.path.join(BASE_DIR, 'materials', lang, filename)
    if os.path.isdir(target_material_path):
        filename = os.path.join(filename, 'index.html')

    # AI 교육과정 자산 및 학습 페이지 순차 접근 권한 제어 (1~24강 전 강좌 범용 가드)
    if lang == 'ai':
        match = re.search(r'lessons[\\/](\d{2})-[a-z0-9-]+', filename)
        if match:
            lesson_num = int(match.group(1))
            # 1강은 항상 오픈
            if lesson_num > 1:
                session_user_id = session.get('user_id')
                session_user_role = session.get('role')

                # 1. 인증되지 않은(미로그인) 사용자 접근 차단 -> 로그인 페이지로 리다이렉트
                if not session_user_id:
                    if filename.endswith('.html') or not os.path.splitext(filename)[1]:
                        return redirect('/auth.html')
                    return jsonify({"detail": "인증이 필요합니다. 로그인 후 이용해 주세요."}), 401

                # 2. 관리자(Admin)는 선행 학습 완료 여부와 관계없이 무조건 열람 허용
                if session_user_role == 'admin':
                    return send_from_directory(os.path.join(BASE_DIR, 'materials', 'ai'), filename)

                # 3. 일반 사용자: 바로 이전 단계 선행 학습 완료 여부를 SQLite ai_lesson_progress 테이블에서 확인
                prev_num = lesson_num - 1
                prev_lesson_id = f'lesson_{prev_num:02d}'
                try:
                    prev_done = is_ai_lesson_completed(session_user_id, prev_lesson_id)
                except sqlite3.OperationalError as database_error:
                    return jsonify({
                        "detail": f"데이터베이스 오류: ai_lesson_progress 테이블을 조회할 수 없습니다 ({database_error})."
                    }), 500

                if not prev_done:
                    # 선행 학습 미완료 시 과정 홈으로 리다이렉트하며 잠김 안내 파라미터 전달
                    if filename.endswith('.html') or not os.path.splitext(filename)[1]:
                        return redirect(f'/materials/ai/index.html?locked={lesson_num:02d}')
                    return jsonify({"detail": f"{prev_num}강 학습을 먼저 완료해야 {lesson_num}강 학습에 접근할 수 있습니다."}), 403

    return send_from_directory(os.path.join(BASE_DIR, 'materials', lang), filename)


@app.route("/admin_users.html")
def serve_admin_users():
    if is_beginner_user():
        return redirect('/materials.html')
    return send_file('admin_users.html')

@app.route("/admin_problems.html")
def serve_admin_problems():
    if is_beginner_user():
        return redirect('/materials.html')
    return send_file('admin_problems.html')

@app.route("/admin_problems_list.html")
def serve_admin_problems_list():
    if is_beginner_user():
        return redirect('/materials.html')
    return send_file('admin_problems_list.html')

@app.route("/admin_assignments.html")
def serve_admin_assignments():
    if is_beginner_user():
        return redirect('/materials.html')
    return send_file('admin_assignments.html')

@app.route("/user_assignments.html")
def serve_user_assignments():
    # 기초반(beginner) 사용자가 내 과제함(user_assignments.html)에 직접 접근할 경우 학습 자료실로 리다이렉트합니다.
    if is_beginner_user():
        return redirect('/materials.html')
    return send_file('user_assignments.html')

@app.route("/admin_points.html")
def serve_admin_points():
    if is_beginner_user():
        return redirect('/materials.html')
    return send_file('admin_points.html')

@app.route("/admin_answers.html")
def serve_admin_answers():
    if is_beginner_user():
        return redirect('/materials.html')
    return send_file('admin_answers.html')

# --- [자동 마이그레이션] 서버 시작 시 bonus_points 컬럼 자동 추가 ---
def auto_migrate_bonus_points():
    """users 테이블에 bonus_points 컬럼이 없으면 자동으로 추가합니다."""
    conn = get_db_connection()
    try:
        table_exists = conn.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").fetchone()
        if not table_exists:
            return
        columns = [col[1] for col in conn.execute('PRAGMA table_info(users)').fetchall()]
        if 'bonus_points' not in columns:
            conn.execute('ALTER TABLE users ADD COLUMN bonus_points INTEGER DEFAULT 0')
            conn.commit()
            print("[마이그레이션] users 테이블에 bonus_points 컬럼을 추가했습니다.")
    except Exception as e:
        print(f"[마이그레이션 알림] bonus_points 확인 건너뜀: {e}")
    finally:
        conn.close()

def auto_migrate_problem_answers():
    """problems 테이블에 answer_python, answer_java 컬럼이 없으면 추가합니다."""
    conn = get_db_connection()
    try:
        table_exists = conn.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='problems'").fetchone()
        if not table_exists:
            return
        columns = [col[1] for col in conn.execute('PRAGMA table_info(problems)').fetchall()]
        if 'answer_python' not in columns:
            conn.execute('ALTER TABLE problems ADD COLUMN answer_python TEXT DEFAULT ""')
            conn.commit()
            print("[마이그레이션] problems 테이블에 answer_python 컬럼을 추가했습니다.")
        if 'answer_java' not in columns:
            conn.execute('ALTER TABLE problems ADD COLUMN answer_java TEXT DEFAULT ""')
            conn.commit()
            print("[마이그레이션] problems 테이블에 answer_java 컬럼을 추가했습니다.")
    except Exception as e:
        print(f"[마이그레이션 알림] problem_answers 확인 건너뜀: {e}")
    finally:
        conn.close()

def auto_migrate_block_point_logs():
    """블록코딩(엔트리) 포인트 이력 테이블(entry_point_logs)을 자동 생성합니다."""
    conn = get_db_connection()
    try:
        conn.execute('''
            CREATE TABLE IF NOT EXISTS entry_point_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                source_type TEXT NOT NULL,
                target_id TEXT NOT NULL,
                target_title TEXT DEFAULT '',
                points INTEGER NOT NULL,
                earned_date TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        conn.execute('''
            CREATE INDEX IF NOT EXISTS idx_entry_point_logs_user_date
            ON entry_point_logs (user_id, earned_date)
        ''')
        conn.execute('''
            CREATE INDEX IF NOT EXISTS idx_entry_point_logs_lookup
            ON entry_point_logs (user_id, source_type, target_id, earned_date)
        ''')
        conn.commit()
    except Exception as e:
        print(f"[마이그레이션 알림] entry_point_logs 확인 건너뜀: {e}")
    finally:
        conn.close()

auto_migrate_bonus_points()
auto_migrate_problem_answers()
auto_migrate_block_point_logs()

# ==========================================================================
# 엔트리(EntryJS) 비주얼 프로그래밍 관련 라우터 및 API
# ==========================================================================

ENTRYJS_DIR = os.path.join(BASE_DIR, 'node_modules', '@entrylabs', 'entry')

@app.route('/lib/entryjs/<path:filename>')
def serve_entryjs(filename):
    """로컬에 설치된 EntryJS 정적 파일(JS, CSS, 이미지 등)을 서빙합니다."""
    return send_from_directory(ENTRYJS_DIR, filename)

@app.route("/entry/test")
def serve_entry_test():
    """엔트리 로딩 진단 테스트 페이지를 서빙합니다."""
    return render_template('entry_test.html')

@app.route("/entry/sandbox")
def serve_entry_sandbox():
    """자유코딩 샌드박스 화면을 서빙합니다."""
    return render_template('entry_sandbox.html')

@app.route("/entry/practice/<int:problem_id>")
def serve_entry_practice(problem_id):
    """문장 보고 코딩하는 연습 모드 화면을 서빙합니다."""
    user_id = session.get('user_id') or request.args.get('user_id')
    conn = get_db_connection()
    
    # 1. 문제 정보 조회
    problem = conn.execute('SELECT * FROM entry_problems WHERE id = ?', (problem_id,)).fetchone()
    if not problem:
        conn.close()
        return "문제를 찾을 수 없습니다.", 404
        
    # 2. 이 유저가 이전에 저장했던 연습 답안이 있으면 로드
    saved_code = None
    if user_id:
        record = conn.execute(
            "SELECT project_data FROM entry_projects WHERE user_id = ? AND problem_id = ? AND project_type = 'practice'",
            (user_id, problem_id)
        ).fetchone()
        if record:
            saved_code = record['project_data']

    # 3. 이전/다음 문제 조회
    prev_row = conn.execute(
        'SELECT id, title FROM entry_problems WHERE id < ? ORDER BY id DESC LIMIT 1',
        (problem_id,)
    ).fetchone()
    next_row = conn.execute(
        'SELECT id, title FROM entry_problems WHERE id > ? ORDER BY id ASC LIMIT 1',
        (problem_id,)
    ).fetchone()
    prev_problem = dict(prev_row) if prev_row else None
    next_problem = dict(next_row) if next_row else None

    conn.close()
    return render_template(
        'entry_practice.html',
        problem=dict(problem),
        saved_code=saved_code,
        prev_problem=prev_problem,
        next_problem=next_problem,
    )

@app.route('/entry/practice/bower_components/entryjs/<path:filename>')
@app.route('/entry/practice/bower_components/entry-js/<path:filename>')
@app.route('/entry/exam/bower_components/entryjs/<path:filename>')
@app.route('/entry/exam/bower_components/entry-js/<path:filename>')
def serve_legacy_entryjs_assets(filename):
    """구버전 엔트리 파일의 상대 경로(./bower_components/entryjs/...) 요청을 로컬 EntryJS 정적 파일로 폴백 서빙합니다."""
    return send_from_directory(ENTRYJS_DIR, filename)

@app.route("/entry/exam/<int:exam_id>")
def serve_entry_exam(exam_id):
    """YBM COS 실기 평가 시험 모드 화면을 서빙합니다."""
    user_id = session.get('user_id') or request.args.get('user_id')
    conn = get_db_connection()
    
    # 1. 시험 정보 조회
    exam = conn.execute('SELECT * FROM entry_exams WHERE id = ?', (exam_id,)).fetchone()
    if not exam:
        conn.close()
        return "시험 정보를 찾을 수 없습니다.", 404
        
    # 2. 시험에 배정된 문제 ID 목록 조회 및 각 문제별 정보 수집
    problem_ids = [int(pid.strip()) for pid in exam['problem_ids'].split(',') if pid.strip()]
    problems = []
    
    if problem_ids:
        phs = ','.join(['?'] * len(problem_ids))
        rows = conn.execute(f'SELECT id, title, description, initial_data FROM entry_problems WHERE id IN ({phs})', problem_ids).fetchall()
        # 원래 지정된 순서(problem_ids)대로 정렬하여 리스트 빌드
        row_dict = {r['id']: dict(r) for r in rows}
        problems = [row_dict[pid] for pid in problem_ids if pid in row_dict]

    # 3. 현재 접속 유저 정보 조회
    current_user = None
    if user_id:
        user_row = conn.execute('SELECT id, nickname as name FROM users WHERE id = ?', (user_id,)).fetchone()
        if user_row:
            current_user = dict(user_row)

    conn.close()
    return render_template('entry_exam.html', exam=dict(exam), problems=problems, current_user=current_user)

@app.route("/api/entry/problems", methods=["GET"])
def get_entry_problems():
    """등록된 엔트리 연습 문제 목록을 반환합니다."""
    conn = get_db_connection()
    rows = conn.execute("SELECT id, title, created_at FROM entry_problems ORDER BY id ASC").fetchall()
    conn.close()
    return jsonify({"problems": [dict(r) for r in rows]})


@app.route("/api/entry/exams", methods=["GET"])
def get_entry_exams():
    """등록된 엔트리 COS 모의고사 목록을 반환합니다."""
    conn = get_db_connection()
    rows = conn.execute("SELECT id, title, time_limit, problem_ids, created_at FROM entry_exams ORDER BY id ASC").fetchall()
    conn.close()
    exams = []
    for r in rows:
        d = dict(r)
        pids = [p.strip() for p in (d.get("problem_ids") or "").split(",") if p.strip()]
        d["problem_count"] = len(pids)
        exams.append(d)
    return jsonify({"exams": exams})

@app.route("/api/entry/projects/save", methods=["POST"])
def save_entry_project():
    """사용자가 작성한 엔트리 소스코드 데이터를 저장(신규/업데이트) 또는 다른 이름으로 저장(백업)합니다."""
    data = request.json or {}
    user_id = session.get('user_id') or data.get('user_id', 999)
    project_name = data.get('project_name', '무제 작품')
    project_type = data.get('project_type', 'sandbox') # 'sandbox' 또는 'practice'
    problem_id = data.get('problem_id') # NULL 허용
    project_data = data.get('project_data')
    project_id = data.get('project_id') # 기존 작품 ID (있는 경우 업데이트)
    is_save_as = bool(data.get('is_save_as', False)) # 다른 이름으로 저장(백업) 여부

    if not project_data:
        return jsonify({"success": False, "message": "저장할 데이터가 존재하지 않습니다."}), 400

    conn = get_db_connection()
    try:
        # 연습 문제 모드인 경우
        if project_type == 'practice' and problem_id:
            existing = conn.execute(
                "SELECT id FROM entry_projects WHERE user_id = ? AND problem_id = ? AND project_type = 'practice'",
                (user_id, problem_id)
            ).fetchone()
            if existing:
                conn.execute(
                    "UPDATE entry_projects SET project_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                    (project_data, existing['id'])
                )
                conn.commit()
                return jsonify({"success": True, "project_id": existing['id'], "project_name": project_name, "message": "기존 연습 진행상황 업데이트 완료"})

        # 샌드박스에서 기존 작품에 덮어쓰기 저장인 경우 (is_save_as가 아닐 때)
        if not is_save_as and project_id:
            existing = conn.execute(
                "SELECT id FROM entry_projects WHERE id = ? AND user_id = ?",
                (project_id, user_id)
            ).fetchone()
            if existing:
                conn.execute(
                    "UPDATE entry_projects SET project_name = ?, project_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                    (project_name, project_data, project_id)
                )
                conn.commit()
                return jsonify({
                    "success": True,
                    "project_id": project_id,
                    "project_name": project_name,
                    "is_update": True,
                    "message": "작품이 성공적으로 저장(업데이트)되었습니다."
                })

        # 신규 저장 또는 다른 이름으로 저장(백업)인 경우 INSERT
        cursor = conn.cursor()
        cursor.execute('''
            INSERT INTO entry_projects (user_id, project_name, project_type, problem_id, project_data)
            VALUES (?, ?, ?, ?, ?)
        ''', (user_id, project_name, project_type, problem_id, project_data))
        new_project_id = cursor.lastrowid
        conn.commit()
        return jsonify({
            "success": True,
            "project_id": new_project_id,
            "project_name": project_name,
            "is_update": False,
            "message": "새로운 작품(백업)으로 저장되었습니다."
        })
        
    except sqlite3.Error as e:
        return jsonify({"success": False, "message": f"데이터베이스 에러: {e}"}), 500
    finally:
        conn.close()

@app.route("/api/entry/projects", methods=["GET"])
def get_entry_projects():
    """사용자가 저장한 작품 목록들을 가져옵니다."""
    user_id = session.get('user_id') or request.args.get('user_id', 999)
    project_type = request.args.get('type', 'sandbox')

    conn = get_db_connection()
    rows = conn.execute(
        "SELECT id, project_name, updated_at FROM entry_projects WHERE user_id = ? AND project_type = ? ORDER BY updated_at DESC",
        (user_id, project_type)
    ).fetchall()
    conn.close()
    
    return jsonify({"projects": [dict(r) for r in rows]})

@app.route("/api/entry/projects/<int:project_id>", methods=["GET"])
def get_entry_project_detail(project_id):
    """지정한 작품의 세부 JSON 코드와 작성자/소유자 정보를 반환합니다."""
    current_user_id = session.get('user_id')
    conn = get_db_connection()
    row = conn.execute(
        """
        SELECT ep.id, ep.user_id, ep.project_name, ep.project_data, ep.updated_at, u.nickname AS owner_name
        FROM entry_projects ep
        LEFT JOIN users u ON u.id = ep.user_id
        WHERE ep.id = ?
        """,
        (project_id,)
    ).fetchone()
    conn.close()
    
    if not row:
        return jsonify({"success": False, "message": "작품을 찾을 수 없습니다."}), 404

    is_owner = (current_user_id is not None and str(row['user_id']) == str(current_user_id))
    return jsonify({
        "success": True,
        "project_id": row['id'],
        "project_name": row['project_name'],
        "project_data": row['project_data'],
        "updated_at": row['updated_at'],
        "owner_id": row['user_id'],
        "owner_name": row['owner_name'] or '작성자',
        "is_owner": is_owner
    })

@app.route("/api/entry/projects/<int:project_id>", methods=["DELETE"])
def delete_entry_project(project_id):
    """지정한 작품을 삭제합니다."""
    user_id = session.get('user_id') or request.args.get('user_id', 999)
    conn = get_db_connection()
    try:
        conn.execute("DELETE FROM entry_projects WHERE id = ? AND user_id = ?", (project_id, user_id))
        conn.commit()
        return jsonify({"success": True, "message": "작품이 삭제되었습니다."})
    except sqlite3.Error as e:
        return jsonify({"success": False, "message": f"삭제 오류: {e}"}), 500
    finally:
        conn.close()

def _resolve_entry_account_user(conn, fallback_user_id=None):
    """Flask 세션(session['user_id']) 우선, 만료 시 클라이언트의 유효한 user_id로 실제 계정 조회."""
    uid = session.get('user_id') or fallback_user_id
    if not uid:
        return None
    try:
        uid_int = int(uid)
    except (TypeError, ValueError):
        return None
    return conn.execute("SELECT id, username, nickname FROM users WHERE id = ?", (uid_int,)).fetchone()

@app.route("/api/entry/material-practice/save", methods=["POST"])
def save_entry_material_practice():
    """엔트리 실습 페이지(materials/entry/practice*.html) 작업물을 로그인 계정 DB에 저장합니다."""
    data = request.json or {}
    practice_key = (data.get('practice_key') or '').strip()
    project_data = data.get('project_data')

    if not practice_key or project_data is None:
        return jsonify({"success": False, "message": "저장할 실습 키 또는 프로젝트 데이터가 누락되었습니다."}), 400

    if not isinstance(project_data, str):
        project_data = json.dumps(project_data, ensure_ascii=False)

    conn = get_db_connection()
    try:
        user = _resolve_entry_account_user(conn, data.get('user_id'))
        if not user:
            return jsonify({"success": False, "need_login": True, "message": "로그인한 계정이 확인되지 않습니다."}), 401

        existing = conn.execute(
            "SELECT id FROM entry_projects WHERE user_id = ? AND project_type = 'material_practice' AND project_name = ?",
            (user['id'], practice_key)
        ).fetchone()

        if existing:
            conn.execute(
                "UPDATE entry_projects SET project_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                (project_data, existing['id'])
            )
            project_id = existing['id']
        else:
            cur = conn.execute(
                "INSERT INTO entry_projects (user_id, project_name, project_type, problem_id, project_data) VALUES (?, ?, 'material_practice', NULL, ?)",
                (user['id'], practice_key, project_data)
            )
            project_id = cur.lastrowid

        conn.commit()
        row = conn.execute("SELECT updated_at FROM entry_projects WHERE id = ?", (project_id,)).fetchone()
        return jsonify({
            "success": True,
            "project_id": project_id,
            "user_id": user['id'],
            "nickname": user['nickname'] or user['username'],
            "updated_at": row['updated_at'] if row else None
        })
    except sqlite3.Error as e:
        return jsonify({"success": False, "message": f"DB 저장 오류: {e}"}), 500
    finally:
        conn.close()

@app.route("/api/entry/material-practice/load", methods=["GET"])
def load_entry_material_practice():
    """엔트리 실습 페이지(materials/entry/practice*.html) 작업물을 로그인 계정 DB에서 불러옵니다."""
    practice_key = (request.args.get('key') or '').strip()
    if not practice_key:
        return jsonify({"success": False, "message": "실습 키가 필요합니다."}), 400

    conn = get_db_connection()
    try:
        user = _resolve_entry_account_user(conn, request.args.get('user_id'))
        if not user:
            return jsonify({"success": False, "need_login": True, "found": False, "message": "로그인한 계정이 확인되지 않습니다."}), 401

        row = conn.execute(
            "SELECT id, project_data, updated_at FROM entry_projects WHERE user_id = ? AND project_type = 'material_practice' AND project_name = ? ORDER BY updated_at DESC LIMIT 1",
            (user['id'], practice_key)
        ).fetchone()

        if not row:
            return jsonify({"success": True, "found": False, "nickname": user['nickname'] or user['username']})

        return jsonify({
            "success": True,
            "found": True,
            "project_id": row['id'],
            "project_data": row['project_data'],
            "updated_at": row['updated_at'],
            "nickname": user['nickname'] or user['username']
        })
    except sqlite3.Error as e:
        return jsonify({"success": False, "message": f"DB 조회 오류: {e}"}), 500
    finally:
        conn.close()

def _calc_entry_points(source_type, title=''):
    """블록코딩 활동 유형 및 급수(제목 기준)에 따른 지급 포인트를 계산합니다."""
    title_str = str(title or '')
    if source_type == 'cos_practice':
        if '1급' in title_str:
            return 3
        elif '2급' in title_str:
            return 2
        return 1
    elif source_type == 'cos_exam':
        if '1급' in title_str:
            return 15
        elif '2급' in title_str:
            return 10
        return 5
    elif source_type in ('basic_step', 'creative_practice'):
        return 1
    return 0


def _award_entry_points(conn, user_id, source_type, target_id, target_title=''):
    """
    블록코딩 포인트를 중복 규칙에 따라 지급합니다.
    - cos_practice, cos_exam: 같은 문제/시험당 하루 1회 지급
    - basic_step, creative_practice: 같은 문제당 최초 1회만 지급
    """
    if not user_id or not source_type or not target_id:
        return {"awarded": False, "points": 0, "reason": "invalid"}

    points = _calc_entry_points(source_type, target_title)
    if points <= 0:
        return {"awarded": False, "points": 0, "reason": "zero_points"}

    today_row = conn.execute("SELECT date('now', 'localtime') AS today").fetchone()
    today_str = today_row['today'] if today_row else ''
    target_key = str(target_id).strip()

    if source_type in ('cos_practice', 'cos_exam'):
        dup = conn.execute(
            """
            SELECT id FROM entry_point_logs
            WHERE user_id = ? AND source_type = ? AND target_id = ? AND earned_date = ?
            LIMIT 1
            """,
            (user_id, source_type, target_key, today_str)
        ).fetchone()
        if dup:
            return {"awarded": False, "points": 0, "reason": "already_today"}
    else:
        dup = conn.execute(
            """
            SELECT id FROM entry_point_logs
            WHERE user_id = ? AND source_type = ? AND target_id = ?
            LIMIT 1
            """,
            (user_id, source_type, target_key)
        ).fetchone()
        if dup:
            return {"awarded": False, "points": 0, "reason": "already_once"}

    conn.execute(
        """
        INSERT INTO entry_point_logs (user_id, source_type, target_id, target_title, points, earned_date)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (user_id, source_type, target_key, str(target_title or target_key)[:120], points, today_str)
    )
    return {"awarded": True, "points": points, "reason": "awarded"}


@app.route("/api/entry/points/award", methods=["POST"])
def award_entry_material_points():
    """엔트리 기초 학습관(basic_step) 및 창의 실습(creative_practice) 완료 시 문제당 1회 포인트를 지급합니다."""
    data = request.json or {}
    source_type = (data.get('source_type') or '').strip()
    target_id = (data.get('target_id') or '').strip()
    target_title = (data.get('target_title') or target_id).strip()

    if source_type not in ('basic_step', 'creative_practice') or not target_id:
        return jsonify({"success": False, "message": "유효하지 않은 포인트 요청입니다."}), 400

    conn = get_db_connection()
    try:
        user = _resolve_entry_account_user(conn, data.get('user_id'))
        if not user:
            return jsonify({"success": False, "need_login": True, "points_awarded": 0, "message": "로그인 후 포인트를 획득할 수 있습니다."}), 401

        res = _award_entry_points(conn, user['id'], source_type, target_id, target_title)
        conn.commit()
        if res['awarded']:
            msg = f"+{res['points']} 포인트 획득!"
        elif res['reason'] == 'already_once':
            msg = "이미 포인트를 획득한 미션입니다."
        else:
            msg = ""
        return jsonify({
            "success": True,
            "awarded": res['awarded'],
            "points_awarded": res['points'],
            "reason": res['reason'],
            "point_message": msg
        })
    except sqlite3.Error as e:
        return jsonify({"success": False, "message": f"DB 오류: {e}"}), 500
    finally:
        conn.close()


@app.route("/api/entry/points/summary", methods=["GET"])
def get_entry_points_summary():
    """블록코딩 학습관 우측 포인트 패널용 상세 포인트 요약을 반환합니다."""
    conn = get_db_connection()
    try:
        user = _resolve_entry_account_user(conn, request.args.get('user_id'))
        if not user:
            return jsonify({"success": False, "need_login": True, "message": "로그인이 필요합니다."}), 401

        uid = user['id']
        user_row = conn.execute("SELECT id, nickname, bonus_points FROM users WHERE id = ?", (uid,)).fetchone()
        bonus = (user_row['bonus_points'] or 0) if user_row else 0

        # 텍스트 코딩 누적 점수
        text_rows = conn.execute('''
            SELECT p.difficulty, s.problem_id, strftime('%Y-%m-%d', s.submitted_at) as day
            FROM submissions s
            JOIN problems p ON s.problem_id = p.id
            WHERE s.user_id = ? AND s.status = 'AC'
            GROUP BY day, s.problem_id
        ''', (uid,)).fetchall()
        text_score = 0
        for r in text_rows:
            d = r['difficulty']
            text_score += 1 if d <= 2 else (2 if d <= 4 else 3)

        # 블록코딩 영역별 합계 및 횟수
        breakdown = {
            "cos_practice": {"points": 0, "count": 0},
            "cos_exam": {"points": 0, "count": 0},
            "basic_step": {"points": 0, "count": 0},
            "creative_practice": {"points": 0, "count": 0},
        }
        cat_rows = conn.execute('''
            SELECT source_type, COALESCE(SUM(points), 0) AS pts, COUNT(*) AS cnt
            FROM entry_point_logs
            WHERE user_id = ?
            GROUP BY source_type
        ''', (uid,)).fetchall()
        block_total = 0
        for r in cat_rows:
            st = r['source_type']
            pts = r['pts'] or 0
            cnt = r['cnt'] or 0
            block_total += pts
            if st in breakdown:
                breakdown[st] = {"points": pts, "count": cnt}

        # 오늘 획득한 블록코딩 포인트 및 건수
        today_row = conn.execute('''
            SELECT COALESCE(SUM(points), 0) AS pts, COUNT(*) AS cnt
            FROM entry_point_logs
            WHERE user_id = ? AND earned_date = date('now', 'localtime')
        ''', (uid,)).fetchone()
        today_block_points = today_row['pts'] if today_row else 0
        today_block_count = today_row['cnt'] if today_row else 0

        # 최근 획득 내역 6건
        recent_rows = conn.execute('''
            SELECT source_type, target_id, target_title, points, earned_date, created_at
            FROM entry_point_logs
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT 6
        ''', (uid,)).fetchall()
        recent_logs = [dict(r) for r in recent_rows]

        return jsonify({
            "success": True,
            "nickname": user_row['nickname'] if user_row else '',
            "total_points": text_score + block_total + bonus,
            "text_solve_score": text_score,
            "block_total_points": block_total,
            "bonus_points": bonus,
            "today_block_points": today_block_points,
            "today_block_count": today_block_count,
            "breakdown": breakdown,
            "recent_logs": recent_logs
        })
    except sqlite3.Error as e:
        return jsonify({"success": False, "message": f"DB 오류: {e}"}), 500
    finally:
        conn.close()


@app.route("/api/entry/practice/judge", methods=["POST"])
def judge_entry_practice():
    """연습 문제 단일 건에 대해 즉시 자동 채점을 수행하고 결과를 반환합니다."""
    data = request.json or {}
    problem_id = data.get('problem_id')
    student_code = data.get('project_data', '')

    if not problem_id or not student_code:
        return jsonify({"success": False, "message": "채점에 필요한 데이터가 부족합니다."}), 400

    conn = get_db_connection()
    try:
        problem = conn.execute(
            "SELECT title, initial_data, grading_rules FROM entry_problems WHERE id = ?",
            (problem_id,)
        ).fetchone()

        if not problem:
            return jsonify({"success": False, "message": "해당 문제를 찾을 수 없습니다."}), 404

        judge = EntryJudge(student_code, initial_data_str=problem['initial_data'])
        score, max_score, details = judge.judge_by_rules(problem['grading_rules'])
        is_passed = (max_score > 0 and score == max_score)

        points_awarded = 0
        point_reason = ""
        point_message = ""
        if is_passed:
            user = _resolve_entry_account_user(conn, data.get('user_id'))
            if user:
                res = _award_entry_points(conn, user['id'], 'cos_practice', str(problem_id), problem['title'])
                conn.commit()
                points_awarded = res['points']
                point_reason = res['reason']
                if res['awarded']:
                    point_message = f"+{points_awarded} 포인트 획득!"
                elif res['reason'] == 'already_today':
                    point_message = "오늘 이미 포인트를 획득한 문제입니다."

        return jsonify({
            "success": True,
            "score": score,
            "max_score": max_score,
            "details": details,
            "is_passed": is_passed,
            "points_awarded": points_awarded,
            "point_reason": point_reason,
            "point_message": point_message
        })
    except Exception as e:
        return jsonify({"success": False, "message": f"채점 실행 중 에러 발생: {e}"}), 500
    finally:
        conn.close()


@app.route("/api/entry/exam/submit", methods=["POST"])
def submit_entry_exam():
    """시험 종료 시 최종 학생 코드들을 받아 백엔드 자동 채점 후 성적을 기록합니다."""
    data = request.json or {}
    user_id = session.get('user_id') or data.get('user_id', 999)
    exam_id = data.get('exam_id')
    submissions = data.get('submissions', {}) # { problem_id: project_data_json_str }

    if not exam_id or not submissions:
        return jsonify({"success": False, "message": "제출 정보가 불충분합니다."}), 400

    conn = get_db_connection()
    try:
        # 1. 시험 배정 문제들의 채점 규칙 로드
        exam = conn.execute('SELECT title, problem_ids FROM entry_exams WHERE id = ?', (exam_id,)).fetchone()
        if not exam:
            return jsonify({"success": False, "message": "유효하지 않은 시험 ID입니다."}), 404
            
        prob_ids = [int(pid.strip()) for pid in exam['problem_ids'].split(',') if pid.strip()]
        
        # 각 문제별 초기 데이터 및 채점 룰 수집
        phs = ','.join(['?'] * len(prob_ids))
        problems = conn.execute(f'SELECT id, initial_data, grading_rules FROM entry_problems WHERE id IN ({phs})', prob_ids).fetchall()
        rules_map = {p['id']: p['grading_rules'] for p in problems}
        init_map = {p['id']: p['initial_data'] for p in problems}

        # 2. 문제별 채점 실행
        total_earned_score = 0
        total_max_score = 0
        grading_details = {}

        for p_id in prob_ids:
            student_code = submissions.get(str(p_id), "")
            rules_json = rules_map.get(p_id, "[]")
            init_json = init_map.get(p_id, None)
            
            # 채점 엔진 구동
            judge = EntryJudge(student_code, initial_data_str=init_json)
            score, max_score, details = judge.judge_by_rules(rules_json)
            
            total_earned_score += score
            total_max_score += max_score
            grading_details[p_id] = {
                "earned": score,
                "max": max_score,
                "details": details
            }

        # 3. 합격 여부 산출 (총점의 60% 이상 합격, 1000점 만점 기준 600점)
        is_passed = (total_max_score > 0 and total_earned_score >= total_max_score * 0.6)
        
        # 4. 제출 성적 테이블에 저장
        conn.execute('''
            INSERT INTO entry_exam_submissions (user_id, exam_id, score, is_passed, answers_data)
            VALUES (?, ?, ?, ?, ?)
        ''', (user_id, exam_id, total_earned_score, is_passed, json.dumps(grading_details)))

        # 5. 합격 시 하루 1회 모의고사 포인트 지급
        points_awarded = 0
        point_reason = ""
        point_message = ""
        if is_passed:
            user = _resolve_entry_account_user(conn, user_id)
            if user:
                res = _award_entry_points(conn, user['id'], 'cos_exam', str(exam_id), exam['title'])
                points_awarded = res['points']
                point_reason = res['reason']
                if res['awarded']:
                    point_message = f"+{points_awarded} 포인트 획득!"
                elif res['reason'] == 'already_today':
                    point_message = "오늘 이미 포인트를 획득한 모의고사입니다."
        
        conn.commit()
        return jsonify({
            "success": True,
            "score": total_earned_score,
            "max_score": total_max_score,
            "is_passed": is_passed,
            "points_awarded": points_awarded,
            "point_reason": point_reason,
            "point_message": point_message
        })

    except Exception as e:
        return jsonify({"success": False, "message": f"채점 에러: {e}"}), 500
    finally:
        conn.close()

if __name__ == '__main__':
    app.run(port=8000, debug=True)
