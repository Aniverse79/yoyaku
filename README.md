# Yoyaku — かんたん日程調整 (간편 일정 조율 웹앱)

[chouseisan.com](https://chouseisan.com/) 스타일의 로그인 없는 일정 조율(출결표) 웹 애플리케이션입니다.  
기본 언어는 **일본어(日本語)**이며, 상단 헤더에서 **한국어 / EN**으로 실시간 전환할 수 있습니다.

## 주요 기능

- **로그인 없는 3단계 이벤트 생성**: 이벤트 이름·메모 입력 → 텍스트 또는 달력 클릭으로 후보 날짜 추가 → 공유 URL 즉시 생성
- **참석 매트릭스 출결표**:
  - 후보 날짜별 `✓` / `?` / `X` 자동 집계 및 최적 일정 자동 하이라이트
  - 참여자 이름을 클릭해 기존 응답 수정 또는 삭제
  - 하단 원형 **出欠を入力する** 버튼으로 직관적인 참석 입력 (`모두 ✓ / ? / ✕` 빠른 선택 포함)
- **표 다운로드 (CSV)**: UTF-8 BOM 포함 CSV로 내보내 Excel에서 일본어·한글 깨짐 없이 열람
- **이벤트 정보 수정**: 기존 응답을 유지한 채 제목·메모 변경 및 후보 날짜 추가·삭제
- **로컬 SQLite + Turso 클라우드 자동 전환**:
  - 로컬 개발 시 별도 설정 없이 `data/yoyaku.db` 자동 사용
  - Vercel 배포 시 `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` 환경변수만 넣으면 Turso 클라우드 SQLite로 자동 연결

## 로컬 실행

```bash
pnpm install
pnpm run dev
```

## Vercel + Turso 무료 배포 방법

1. [Turso](https://turso.tech/)에서 무료 계정 생성 → DB 생성(예: `yoyaku`) → **Database URL**과 **Auth Token** 발급
2. 이 프로젝트를 GitHub 저장소에 푸시
3. [Vercel](https://vercel.com/)에서 해당 GitHub 저장소 Import
4. **Environment Variables**에 아래 2개 추가 후 Deploy:
   - `TURSO_DATABASE_URL`
   - `TURSO_AUTH_TOKEN`
