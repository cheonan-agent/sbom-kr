# sbom-kr · 실제 파일 검증 기록

## CycloneDX 생성 도구와 부품 목록 보존

2027-01-01 · [lib4sbom과 교차 검증한 방법 및 CSV](../experiments/cyclonedx-tools/README.md). 생성 도구를 서비스로만 표시한 변형본 8개에서 lib4sbom 수정안은 원본의 부품 426개와 의존 관계 631개를 모두 읽었습니다. sbom-kr 0.4.0의 정책별 보고서 32쌍 중 28쌍은 같았고 4쌍은 작성자 검토 항목만 달라졌습니다.

## 0.4.1 개발판 · 인증정보 검사와 출력 오류

2027-01-02, Linux x64(WSL2), Node.js 24.16.0, Chrome Headless Shell 161.0.8219.4에서 검증했습니다. [바뀐 내용](../CHANGELOG.md) · [찾는 형태와 한계](../docs/rules.md#shr-01--shr-02--shr-03)

- `npm test` 104개와 `npm run test:web`이 통과했습니다. 생성기 원본 10개의 결과는 [0.3.1 기록](../experiments/generators/results/checks-0.3.1.csv)과 같습니다.
- **오탐** · 공개 SBOM 3,536개와 npm·PyPI의 모든 패키지 이름에서 SHR-01과 관련 있는 문자열 약 256만 개를 뽑아 0.4.0과 비교했습니다. 지적은 2건으로 같았습니다. 비밀번호나 토큰을 언급하는 패키지 설명과 주소 약 10만 개에서는 6건이 10건으로 늘었고, 늘어난 4건은 모두 예제 코드에 값이 그대로 적힌 경우였습니다.
- **누락** · 무작위 문자열 약 660만 개에서 0.4.0이 찾은 인증정보를 0.4.1이 놓친 경우는 없었습니다. 무작위 비밀번호를 넣은 연결 문자열과 설정 8가지 형식에서 영문자와 숫자로 된 비밀번호는 99.9% 이상, 특수문자가 섞인 비밀번호는 98% 이상 찾았습니다. 특수문자를 인코딩하지 않고 그대로 쓴 URL 비밀번호는 92~97%를 찾았습니다.
- **CI 스크립트** · 공개 GitHub Actions 워크플로에서 뽑은 3,430줄 중 50줄이 걸렸습니다. 0.4.0에서는 21줄이었습니다. 시험용이라도 스크립트에 그대로 적은 비밀번호는 실제 비밀번호와 구분하지 않습니다.
- **처리 시간** · 일부러 느리게 만든 10 MiB 입력 73종 중 가장 오래 걸린 경우가 0.4.0은 7.1초, 0.4.1은 6.9초였습니다.
- **출력 오류** · 가득 찬 장치(`/dev/full`)와 먼저 닫힌 파이프에 결과를 출력하면 한 줄짜리 오류 메시지와 함께 종료 코드 2가 나옵니다.

## 0.4.0 개발판 · CycloneDX 1.5

2027-01-01, Linux x64(WSL2), Node.js 24.16.0, Chrome Headless Shell 161.0.8219.4에서 검증했습니다. [바뀐 내용](../CHANGELOG.md) · [1.5의 필드 차이](../docs/rules.md#cyclonedx-15의-생산자와-작성자)

- `npm test` 94개와 `npm run test:web`이 통과했습니다. 1.5 표본을 더한 웹 테스트에서 개별 보고서 48건과 비교 보고서 13건이 CLI와 일치했습니다. 외부 요청과 브라우저 오류는 0건이었습니다.
- [생성기 실험](../experiments/generators/README.md)의 npm 입력 두 개와 이 저장소의 잠금 파일·설치된 패키지로 1.5 파일 8개를 만들었습니다. npm 11.13.0으로 3개, Syft 1.58.0으로 3개, cdxgen 12.9.5로 2개입니다. 모두 [공식 1.5 스키마](https://github.com/CycloneDX/specification/blob/1.5/schema/bom-1.5.schema.json)에 맞았습니다. 0.3.1은 모두 거부했고 0.4.0은 모두 읽었습니다. 이 파일들은 저장소에 넣지 않았습니다.
- 위 8개의 버전 표기만 1.6으로 바꿔 다시 검사하면 CMP-06만 달라졌습니다. 설치된 패키지를 읽은 `npm sbom` 파일에서는 제품과 부품 13개 중 8개의 생산자가 `author`에 있었습니다. 1.6의 필드만 찾았다면 13개가 모두 미기재로 나왔을 것입니다.
- 생성기 원본 10개의 결과는 [0.3.1 기록](../experiments/generators/results/checks-0.3.1.csv)과 같습니다. 무작위로 바꾼 SPDX 2.3과 CycloneDX 1.6·1.7 문서 약 23만 개도 0.3.1과 결과가 같았습니다. 이 중 약 10만 개는 두 버전 모두 같은 입력 오류로 끝났습니다.

## 0.3.1 개발판 · 판정 오류 수정

2026-12-31, Linux x64(WSL2), Node.js 24.16.0, Chrome Headless Shell 161.0.8219.4에서 검증했습니다. [파일별 결과 CSV](../experiments/generators/results/checks-0.3.1.csv) · [바뀐 판정](../CHANGELOG.md)

- `npm test` 86개와 `npm run test:web`이 통과했습니다. 오프라인 웹과 CLI의 개별 보고서 44건과 비교 보고서 12건이 일치했고, 외부 요청과 브라우저 오류는 0건이었습니다.
- 생성기 원본 10개를 검사한 기존 세 기준 30건은 0.2.0과 버전 번호 외에 차이가 없었습니다. `cisa-2026`에서는 도구 제조사가 작성자로 기록된 4건에 DOC-03이 추가됐습니다.
- 작은 합성 프로젝트 9개(Python 2개, Java 2개, Go, Rust, .NET, pnpm, Yarn)를 Syft 1.58.0과 Trivy 0.77.0으로 스캔한 SBOM 36개를 0.3.0과 비교했습니다. 기본 점검에서 차단된 파일이 27개에서 4개로 줄었습니다. 남은 4개는 Trivy가 Go 모듈과 Maven 부품 하나씩의 버전을 비워 둔 경우라 차단이 맞습니다. 이 입력은 저장소에 넣지 않았습니다.
- 무작위 문자열 약 890만 개로 0.3.0과 비교했습니다. 0.3.0이 찾은 SHR-01 중 0.3.1이 찾지 않는 것은 `@` 뒤가 이미지 다이제스트(`sha256:…`)인 경우뿐이었습니다. GitHub 내보내기를 포함한 실제 형식의 SBOM 70개에서 새로 생긴 SHR-01 지적은 없었습니다.
- 처리 시간이 길어지도록 만든 10 MiB 입력도 2초 안에 끝났습니다.

## 0.3.0 개발판 · 네 가지 기준 비교

2026-12-31, Windows x64, Node.js 26.15.0, Chrome 159.0.8154.113에서 검증했습니다. [파일별 결과 CSV](../experiments/generators/results/checks-0.3.0.csv) · [재현 방법](../experiments/generators/README.md) · [웹 비교 화면](comparison.png)

- `npm test` 76개가 통과했습니다. 생성기 원본 10개의 개별 검사 40건과 비교 10건에서 엔진과 CLI의 결과가 일치했습니다. 일반 테스트와 별도로 GitHub에서 내보낸 Express UI·API 원본 테스트 3개도 통과했습니다.
- 오프라인으로 설치한 CLI로 같은 회귀 시험을 반복했습니다. 기존 세 기준 30건은 0.2.0과 엔진·정책 버전 외에 차이가 없었습니다. CISA 참고 기준에서는 모든 파일에 검토 항목이 남았습니다.
- `npm run test:web`의 기본 표본은 개별 보고서 44건과 비교 보고서 12건입니다. 로컬에서 Express UI·API 원본 두 개를 추가로 지정해 개별 52건, 비교 14건을 CLI와 대조했습니다. 외부 요청과 브라우저 오류는 각각 0건이었습니다.

## 0.2.0 · 생성기 4종 회귀 테스트

2026-12-31에 [같은 원본 10개로 0.1.1과 0.2.0을 비교](../experiments/generators/README.md)했습니다. [변경 전](../experiments/generators/results/checks.csv)과 [변경 후](../experiments/generators/results/checks-0.2.0.csv)의 각 행에 원본 SHA-256이 있습니다. 부품·의존 관계 집계 파일 3개는 다시 생성해도 바이트 단위로 같았습니다.

- Windows x64, Node.js 26.15.0에서 `npm test` 61개를 통과했습니다. 같은 이름의 라이브러리, 잠금 파일 안의 민감정보, 잘못된 참조, 중첩된 부품을 별도로 시험했습니다.
- Chrome 159.0.8154.113에서 `npm run test:web`으로 원본 10개와 Express 재현 표본 1개를 각각 세 기준으로 검사했습니다. 오프라인 웹과 CLI의 JSON 결과 33쌍이 일치했습니다. 검사 중 외부 요청은 0건이었습니다.

## 0.1.0 · GitHub 내보내기 표본

**검사일 2026-12-31** · Windows x64, Node.js 26.15.0, Chrome 159.0.8154.113

[실행 안내](../README.md) · [웹 화면](review.png) · [GitHub UI 입력 결과](express-ui.report.json) · [보완 요청서 예시](express-ui.request.md)

> 아래 수치와 파일은 0.1.0의 기록이다. 0.1.1로 재현 표본을 다시 검사한 결과는 엔진·정책 버전 표기를 빼고 같으며, `npm test`의 시험 수는 42개로 늘었다. 0.1.1의 변경 이유와 확인 방법은 [보안 감사 기록](security-audit.md)에 있다.

## GitHub에서 두 번 내보내기

[Express 공개 저장소의 의존성 그래프](https://github.com/expressjs/express/network/dependencies)에서 **Export SBOM → Download SBOM**으로 파일을 받았다. 별도의 [비동기 REST 내보내기](https://docs.github.com/en/rest/dependency-graph/sboms)에서도 생성 완료 후 JSON을 내려받았다. 두 파일 모두 래퍼 없는 SPDX 2.3 문서로, 예제 응답을 복사한 자료가 아니다.

| 구분 | 문서 생성 시각(UTC) | 바이트 | SHA-256 |
|---|---|---:|---|
| UI | 04:53:28 | 29,652 | `6499d81db90da4e4327fe81fec9c426d9351dcb45597b0d5c671702f8d02bf63` |
| REST | 04:51:06 | 29,652 | `ab933232065518f9dcac50e04d679558f4a79b7c55c5bc90505d4018b4d18465` |

검사 중 별도로 확인한 [master의 커밋](https://github.com/expressjs/express/commit/2b40687138943154feb41dbf378b3c795db54c72)은 `2b40687138943154feb41dbf378b3c795db54c72`였다. 두 문서의 제품 버전은 `master`이며 특정 커밋이나 배포 파일과의 일치가 이 사실만으로 입증되지는 않는다.

두 파일은 생성 시각, 문서 네임스페이스와 배열 순서가 다르다. 순서를 제외한 패키지 58개와 관계 58개의 집합은 같았다. 제품 1개를 빼면 부품은 57개다. 결과 위치는 각 원본을 기준으로 계산하므로 파일 간에 포인터가 다를 수 있다. [API 입력의 결과](express-api.report.json)와 비교할 수 있다.

### 기본 정책 실측 결과

| 항목 | 결과 | 해석 |
|---|---|---|
| 패키지 식별자 | 57/57 기재 | PURL 관련 지적 0건 |
| 라이선스 정보 | 48/57 기재 | 미기재 9건. 라이선스가 없다는 의미는 아니다 |
| 부품별 공급자 | 0/57 기재 | 미기재 57건 |
| 부품 해시 | 0/57 기재 | 미기재 57건 |
| 이메일 후보 | 3개 위치 | 모두 저작권 문구에 있었다. 자동 삭제하지 않고 고지 의무를 검토한다 |
| 제품 버전 | 브랜치명 | 납품 버전 확인 필요 |
| 배포본 대조 | 수동 확인 | 설치·배포 증빙으로 확인할 사항 |

[기본](express-ui.report.json)과 [SKT 참고](express-ui.skt-example.json)의 종료 코드는 0이었다. [특정 의료기기 입찰 사례](express-ui.skai-2026.json)에 가상 적용하면 라이선스와 개별 공급자 2개 규칙이 차단으로 바뀌어 종료 코드 1이었다. 지원 종료 증빙은 수동 검토 57건이 추가된다. 실제 입찰에 사용된 자료가 아니며 Express 프로젝트의 보안 수준이나 규정 위반을 의미하지 않는다.

[SKT의 공개 CycloneDX 1.6 샘플](https://sktelecom.github.io/samples/sbom-example-cyclonedx16.json)도 별도 확인했다. 라이브러리 6개, 개별 공급자와 해시 각각 6건 미기재, 제품 수준 공급자 있음, `skt-example` 종료 0이었다. [검사 결과](skt.report.json)

## 재현 방법

실제 원본 2개는 공개 배포 묶음에서 제외했다. [재현 표본](../fixtures/express.redacted.spdx.json)은 UI 원본에서 이메일이 있는 `copyrightText` 3곳만 가상 연락처가 든 문구로 대체한 뒤 JSON을 재직렬화했다. SBOM의 `dataLicense`는 CC0-1.0이다. 이 표본은 의존성의 고지 의무를 이행할 용도로 사용하면 안 된다. UI 원본과 재현본의 기본 검사 보고서가 동일함을 확인했다.

```sh
node dist/cli.mjs check fixtures/express.redacted.spdx.json --json
node dist/cli.mjs check fixtures/express.redacted.spdx.json --profile skai-2026
```

- 첫 명령은 [실제 UI 기본 결과](express-ui.report.json)와 같은 데이터가 나온다. 두 번째 명령은 종료 코드 1을 반환한다.
- 개발 환경에서는 `npm test`로 정제 표본을 포함한 **39개**를 실행한다. 당시 UI·API 원본 경로를 각각 `SBOM_KR_UI`와 `SBOM_KR_API`에 지정한 시험에서는 정제 표본 시험 한 건을 원본 시험 세 건으로 교체해 **41개**를 모두 통과했다. 두 수를 합산하지 않는다. 고정된 회귀 시험이므로 이후 변경된 HEAD에는 동일한 개수가 보장되지 않는다.
- `npm run test:web`은 외부 접속을 차단한 브라우저에서 파일 선택, 끌어놓기, 필터, 수신자별 요청서 다운로드, 오류 처리와 초기화를 검사한다. 추가 CycloneDX 표본은 `SBOM_KR_CDX`로 지정할 수 있다. [브라우저 시험 결과](browser.json)에서 UI·API 원본, 정제 표본, SKT 예제 4개에 3개 기준을 각각 적용한 12쌍 모두 CLI와 같았다. 6개 화면 너비의 가로 넘침을 점검했다. 관찰한 외부 HTTP 요청은 0건이다.
- 표본 구조를 별도 점검할 때는 [SPDX 2.3.1 패키지의 JSON Schema](https://github.com/spdx/spdx-spec/blob/v2.3.1/schemas/spdx-schema.json)와 [CycloneDX 1.6 스키마](https://github.com/CycloneDX/specification/blob/1.6/schema/bom-1.6.schema.json)를 로컬에서 사용했다. 원본 2개, 정제본, 합성 SPDX, SKT 예제, 합성 CycloneDX, 도구 자체 런타임 목록의 구조를 Ajv로 확인했다. 외부 형식 검사 옵션은 끈 상태였다. 앱 자체는 전체 규격 검증기가 아니다.
- [성능 원자료](bench.json)는 3,091,398바이트, 부품 5천 개의 합성 CycloneDX를 사용했다. 워밍업 3회 후 20회 측정한 파싱부터 보고서 JSON 직렬화까지 p50은 63.41 ms, p95는 80.74 ms였다. 파일 읽기와 화면 표시를 제외했으며 다른 환경에서의 보장치가 아니다.
- 별도의 새 로컬 폴더에 소스를 복사해 캐시만 이용한 `npm ci --offline --ignore-scripts --no-audit --no-fund`, `npm test`와 `npm run test:web`을 통과했다. 같은 빌드 시각(`SOURCE_DATE_EPOCH=1798693376.485`)에서 배포 체크섬이 일치했다.

## 검증하지 않은 범위

실제 납품 심사, 기업 담당자 인터뷰·5인 사용성 시험, 사내 관리형 브라우저와 폐쇄망 현장 시험은 하지 않았다. 실제 컨테이너 이미지를 스캔한 SBOM도 시험하지 않았다. [현장 시험 절차](../docs/pilot.md)를 별도 제공한다.

Windows와 Linux에서는 푸시와 PR마다 [GitHub Actions](https://github.com/cheonan-agent/sbom-kr/actions/workflows/test.yml)가 테스트, 오프라인 브라우저 검사와 CLI 패키지의 오프라인 설치를 실행한다.
