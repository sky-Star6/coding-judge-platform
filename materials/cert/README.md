# AI 자격증 학습자료 (`materials/cert/`)

AI 관련 자격증 대비 교재를 통합 관리하는 디렉토리입니다.

## 폴더 구조

```text
materials/cert/
├── shared/             # 자격증 공통 스타일·스크립트 (진도율, 퀴즈/모의고사 엔진 등)
├── aice-associate/     # AICE Associate (Python / Google Colab 코드 실습형)
│   ├── data/           # 실습용 CSV 데이터
│   ├── notebooks/      # .ipynb 노트북
│   └── js/
├── aice-basic/         # AICE Basic (노코드/기초 AI 실습형)
│   ├── data/           # 실습 데이터
│   ├── assets/         # 화면 가이드 이미지 등
│   └── js/
└── diat-ai/            # DIAT 정보통신AI상식 (이론 + 기출/모의고사형)
    ├── data/           # 문제 은행 JSON 등
    ├── assets/         # 개념 도해·이미지
    └── js/
```

## 네이밍 규칙
- 자격증 폴더명은 **소문자 케밥 케이스**(`aice-associate`, `aice-basic`, `diat-ai`)를 사용합니다.
- 각 과정의 진입점은 `index.html`, 단원별 페이지는 `step01.html` ~ `stepNN.html`, 요약본은 `cheatsheet.html`, 모의고사는 `mock-exam.html`을 기본으로 합니다.
