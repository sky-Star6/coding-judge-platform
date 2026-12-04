# 주니어 AI 오피스 & 데이터 실무 스타터 킷

이 폴더는 **VS Code + Kilo Code** 또는 **Codex CLI**에 **Excel MCP · PowerPoint MCP**를 연결해 데이터 분석부터 엑셀, PPT 보고서까지 한 번에 자동화하는 실습용 작업실입니다.

## 폴더 구조
- `original/` : 원본 CSV 데이터 (절대 직접 수정하지 않는 읽기 전용 폴더)
- `output/` : AI 에이전트가 생성한 정제 데이터(`.xlsx`), 차트(`.png`), 발표자료(`.pptx`) 저장 폴더
- `.kilo/kilo.json` & `.kilorules` : **Kilo Code**용 MCP 및 안전 규칙 설정
- `.codex/config.toml` & `AGENTS.md` : **Codex CLI**용 MCP 및 안전 규칙 설정

## 준비물 (최초 1회 설치)
1. Python 3.10+ 및 `uv` 패키지 매니저 설치 (`pip install uv` 또는 공식 인스톨러)
2. 데이터 분석용 라이브러리 설치:
   ```bash
   pip install pandas matplotlib openpyxl python-pptx
   ```
3. VS Code에서 이 폴더(`01-office-starter`)를 열면 Kilo Code 또는 Codex CLI가 MCP 설정을 자동으로 인식합니다.
