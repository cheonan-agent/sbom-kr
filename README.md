# sbom-kr

SBOM을 보내기 전에 **CISA 2026 등 네 가지 기준**으로 보완할 항목을 비교하고, 담당자별 한국어 요청서를 만듭니다. 파일은 내 기기에서만 처리합니다.

[**웹에서 예제 열기**](https://cheonan-agent.github.io/sbom-kr/) · [v0.4.1 릴리스](https://github.com/cheonan-agent/sbom-kr/releases/tag/v0.4.1) · [오프라인 ZIP](https://github.com/cheonan-agent/sbom-kr/releases/download/v0.4.1/sbom-kr-0.4.1.zip) · [English](README.en.md)

## 30초 만에 써 보기

1. [웹 검사기](https://cheonan-agent.github.io/sbom-kr/)를 여세요. 설치나 파일 준비 없이 **납품용** 예제가 바로 열립니다.
2. **CISA 2026**을 선택하세요. `CMP-06` 부품 생산자 항목에 **미기재 2건**과 **생산자 확인 필요 1건**이 나옵니다.
3. **기준별 비교**를 누르고 **차이만 보기**를 켜세요. `CMP-04` 공급자 누락 1건은 **의료기기 입찰 예시**에서만 필수 보완으로 표시됩니다.

비교표에서 `CMP-06` 행의 **검토 3건**을 누르면 생산자 정보가 필요한 위치가 열립니다. [비교 화면 보기](verification/comparison.png)

### GitHub 로그인 없이 CLI 설치

[지원하는 Node.js](#cli로-검사하기)와 npm이 있다면 아래 세 줄로 v0.4.1을 전역에 설치하고 같은 예제를 실행할 수 있습니다.

```sh
npm install -g --ignore-scripts https://github.com/cheonan-agent/sbom-kr/releases/download/v0.4.1/sbom-kr-cli-0.4.1.tgz
sbom-kr demo --profile cisa-2026
sbom-kr demo --compare
```

이 예제에서 CISA 단독 검사는 `0`을 반환합니다. 마지막 비교 명령은 **종료 코드 `1`이 정상**입니다. 의료기기 입찰 예시에서 공급자 누락을 차단하기 때문입니다. [결과 읽는 법](#cisa-2026과-기준별-비교)

**npmjs.com에는 sbom-kr을 배포하지 않습니다.** 그곳에 같은 이름의 패키지가 있다면 이 프로젝트와 관계없습니다. `npx sbom-kr`이나 `npm install sbom-kr`을 쓰지 말고 위 주소로 설치하세요.

### 내 SBOM 검사하기

[GitHub에서 SBOM을 내려받아](docs/github-export.md) 웹 검사기에 끌어다 놓거나, 아래 `sbom.json`을 실제 파일 경로로 바꿔 실행하세요. SPDX 2.3과 CycloneDX 1.5·1.6·1.7 JSON을 지원합니다. CycloneDX 1.5는 0.4.0부터 읽습니다. npm에 내장된 `npm sbom --sbom-format cyclonedx`가 1.5 파일을 만듭니다.

```sh
sbom-kr check sbom.json --profile cisa-2026
sbom-kr compare sbom.json --out review-01
```

두 번째 명령은 새 폴더 `review-01`에 비교표(`comparison.md`)와 네 기준의 보고서(`comparison.json`)를 저장합니다. 단일 검사에서 `--out review-02`를 붙이면 `report.json`과 한국어 보완 요청서(`request.md`)가 생깁니다. 저장할 때마다 새 폴더 이름을 지정하세요.

**오프라인에서는** [v0.4.1 ZIP](https://github.com/cheonan-agent/sbom-kr/releases/download/v0.4.1/sbom-kr-0.4.1.zip)을 풀고 `dist/sbom-kr.html`을 Chrome이나 Edge로 여세요. [체크섬](https://github.com/cheonan-agent/sbom-kr/releases/download/v0.4.1/SHA256SUMS) · [사내 자료 사용 안내](SECURITY.md)

> **0.4.0 이하 사용자께** · 0.4.1은 이전 버전이 놓치던 형태의 인증정보를 더 찾습니다. 외부에 보낼 파일은 0.4.1 이상으로 다시 검사하세요. 모든 형태의 비밀을 찾지는 못하므로 원본도 직접 확인하세요. [찾는 형태와 한계](docs/rules.md#shr-01--shr-02--shr-03)

## GitHub에서 받은 SBOM을 그대로 보내도 될까요?

웹에서 **GitHub 실측 표본 · Express**를 선택해 보세요. [Express의 GitHub 내보내기 표본](verification/README.md)에는 의존성 57개 중 9개의 라이선스 정보가 빠져 있었고, 부품별 공급자는 한 곳도 적혀 있지 않았습니다. 같은 파일에서 **기본 점검**은 필수 보완 규칙이 0개, **의료기기 입찰 예시**는 2개입니다.

Express 표본은 연락처가 든 저작권 필드 세 곳을 교체한 [재현용 파일](fixtures/express.redacted.spdx.json)입니다. 다른 두 예제는 합성 자료입니다. 미기재는 파일에 정보가 없다는 뜻입니다. 라이선스 유무와 정확한 공급자는 원본 근거를 대조하세요.

**[Syft · Trivy · cdxgen · BomLens 비교 실험](experiments/generators/README.md)** · 같은 npm 예제의 부품 수가 70개, 69개, 68개, 68개로 달랐지만 네 도구 모두 같은 의존성 68개를 담았습니다. 차이는 앱 자체와 잠금 파일을 따로 기록했는지에 있었습니다.

**[SPDX 제품 식별 실험](experiments/spdx-roots/README.md)** · 같은 제품을 네 가지 방식으로 지정했을 때 sbom-kr의 판정이 유지되는지, lib4sbom이 문서와 제품의 연결을 빠짐없이 읽는지 비교했습니다.

**[CycloneDX 생성 도구 실험](experiments/cyclonedx-tools/README.md)** · 파일 8개에서 생성 도구만 서비스로 바꿔 lib4sbom이 부품과 의존 관계를 보존하는지, sbom-kr의 작성자 검토 결과가 언제 달라지는지 확인했습니다.

sbom-kr은 Trivy의 CycloneDX 1.7을 읽고 Syft와 Trivy가 기록한 잠금 파일·매니페스트·실행 파일 항목을 [조건에 따라 부품 집계에서 제외](docs/rules.md#잠금-파일은-언제-제외하나요)합니다. [생성 원본 10개](experiments/generators/npm-inventories.zip) 중 기본 점검에서 차단 없이 검사를 마친 파일은 0.1.1에서 4개, [0.3.0에서 10개](experiments/generators/results/checks-0.3.0.csv)였습니다.

[공급자 칸은 어떻게 채울까?](docs/component-supplier.md) · [검사 규칙](docs/rules.md) · [NIS 20개 항목 대응표](docs/nis-2024.md) · [CISA 17개 필드 대응표](docs/cisa-2026.md)

## CLI로 검사하기

지원하는 Node.js 버전은 22.x 중 22.22.2 이상, 24.x 중 24.14.1 이상, 또는 25.8.2 이상입니다. 경로에 공백이 있으면 따옴표로 감싸세요.

기본값은 `base`입니다. 납품용 예제를 SKT 공급사와 의료기기 입찰 기준으로 각각 검사해 보세요.

```sh
sbom-kr demo --profile skt-example
sbom-kr demo --profile skai-2026 --json
```

두 번째 명령은 공급자 누락 1건을 필수 보완으로 분류하므로 종료 코드 1이 정상입니다.

| 실행 결과 | 해석 |
|---|---|
| 0 | 검사 완료, 차단 조건 없음. 경고와 증빙 확인은 남을 수 있습니다 |
| 1 | 검사 완료, 하나 이상의 기준에서 차단 항목 발견 |
| 2 | 검사, 저장 또는 출력 실패. 결과를 재사용하지 마세요 |

`skt-example`과 `skai-2026`은 공개된 기업 가이드와 한 민간 입찰의 일부 조건을 참고한 예시입니다. **공식 인증이나 실제 반려 판정은 제공하지 않습니다.** [두 기준 비교](docs/component-supplier.md)에서 근거와 예외를 확인하세요.

**ZIP 또는 저장소에서 직접 실행**하려면 최상위 폴더에서 아래 명령을 사용하세요. 별도 설치 없이 동봉된 CLI로 Express 표본을 검사합니다.

```sh
node dist/cli.mjs check fixtures/express.redacted.spdx.json --profile cisa-2026
node dist/cli.mjs compare fixtures/express.redacted.spdx.json --out review-express
```

## CISA 2026과 기준별 비교

부품을 공급한 회사와 실제 개발한 회사가 다를 수 있습니다. `sbom-kr demo --compare`를 실행하면 각 기준이 [납품용 예제](contracts/inputs/supplier.cdx.json)의 공급자와 생산자를 어떻게 구분하는지 볼 수 있습니다.

| 예제 결과 | 기본 점검 | SKT 공급사 예시 | 의료기기 입찰 예시 | CISA 2026 |
|---|---|---|---|---|
| `CMP-04` 공급자 | 검토 1건 | 검토 1건 | 차단 1건 | 미적용 |
| `CMP-06` 생산자 | 미적용 | 미적용 | 미적용 | 검토 3건 |
| 종료 코드 | 0 | 0 | 1 | 0 |

**미적용**은 해당 기준에서 그 규칙을 실행하지 않았다는 뜻입니다. CISA 2026은 제품 1개와 부품 2개의 생산자를 확인합니다. 한 부품에는 공급자만 적혀 있어 생산자와 같은지 확인해야 합니다.

웹에서 개별 결과의 **보완 요청서 → 전달 대상 → 공급사**를 선택하면 공급사에 보낼 문구와 원본 위치가 나옵니다.

![납품용 예제에서 네 가지 기준의 차이만 표시한 비교표](verification/comparison.png)

CLI에서 `compare`와 `check <파일> --compare`는 같습니다. 한 기준이라도 차단하면 비교 명령은 `1`을 반환합니다. 표준 출력에 JSON만 받으려면 `--json`을 붙이세요. 비교할 때는 `--profile`을 함께 쓸 수 없습니다.

**검사 범위**는 [CISA 2026 v2.1의 17개 데이터 필드 대응표](docs/cisa-2026.md)를 참고하세요. 생산자, PURL·CPE, 작성자, 생성 단계, 개정 번호, 의존 관계 등의 기재 상태를 점검합니다. 서명은 별도 확인 대상으로 안내하며 서명의 유효성이나 전체 기준 충족 여부는 판정하지 않습니다.

## 무엇을 확인하나요?

- 최상위 제품과 부품을 구분하고 버전, PURL, 공급자, 라이선스, 해시와 참조를 점검합니다.
- URL과 연결 문자열에 든 비밀번호와 토큰, 개인키, 내부 주소, 사용자 홈 경로, 이메일 **후보**를 찾습니다. 저작권자 연락처처럼 유지해야 할 수 있는 정보는 사람이 검토합니다.
- 배포본과의 일치, 직접·전이 의존성 수집 범위 등은 별도 증빙이 필요합니다. 라이선스 허용 여부, CVE 조회, 원본 무결성과 전체 표준 규격 적합성은 검사하지 않습니다.
- 대표 위치를 지적 그룹별 최대 10개까지 제공합니다. 실제 필드 값과 사용자의 파일명은 보고서에 넣지 않습니다. 보고서도 반출 전에 검토하세요.
- 최대 10 MiB, 패키지·부품 1만 개, 관계 5만 개, 깊이 64까지 지원합니다. [입력 제한과 집계 방법](docs/rules.md)을 참고하세요.
- 구형 GitHub 응답처럼 `sbom` 안에 SPDX 문서 한 개가 들어 있는 JSON도 읽을 수 있습니다.

## 개발 환경

소스만 받은 경우 프로젝트 최상위에서 아래 순서로 빌드합니다. 의존성의 최초 설치에는 npm 레지스트리 또는 사내 미러가 필요합니다.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run test:web
npm run bench
```

- `npm test`는 타입 검사와 빌드 후 Node 내장 테스트를 실행합니다. `npm test`와 `npm run test:web`은 모두 Syft·Trivy·cdxgen·BomLens의 원본 10개를 네 기준으로 검사합니다. [회귀 검사 결과 CSV](experiments/generators/results/checks-0.3.1.csv)를 참고하세요. ZIP을 읽으려면 Windows에서는 `tar.exe`, 그 외 환경에서는 `unzip`이 필요합니다.
- [GitHub Actions](https://github.com/cheonan-agent/sbom-kr/actions/workflows/test.yml)는 Windows와 Linux에서 검사를 실행하고, 커밋된 `dist`가 소스의 빌드 결과와 같은지 비교합니다. `main`에서 두 환경의 검사가 모두 성공하면 빌드한 HTML 한 파일을 GitHub Pages에 배포합니다.
- `npm run test:web`은 설치된 Chrome·Edge·Chromium으로 오프라인 브라우저 검증을 합니다. 기본 경로가 다르면 `CHROME_PATH`에 브라우저 실행 파일의 절대 경로를 지정하세요.
- `apps/cli`와 `apps/web`이 동일한 `packages/core` 엔진과 `packages/reports` 출력기를 씁니다. 브라우저판은 내장 워커에서 파일을 읽습니다. [보고서 계약](contracts/README.md)과 [실행 결과](verification/README.md)를 확인하세요.
- `dist/runtime.cdx.json`은 잠금 파일에 기록된 런타임 패키지와 npm 배포 파일의 해시를 포함합니다. 개발 도구와 사용자의 Node.js·브라우저는 제외됩니다. `dist/SHA256SUMS`는 해당 빌드의 배포 파일 체크섬입니다. 빌드 시각을 재현하려면 `SOURCE_DATE_EPOCH`를 같은 Unix 초로 지정하세요.

## CLI 배포 · GitHub Packages

`npm run pack:cli`는 빌드된 `dist/cli.mjs`, 라이선스와 제3자 고지를 별도 `package.json`과 함께 `dist/sbom-kr-cli.tgz`로 묶습니다. 로컬에서는 게시하지 않습니다. 루트 패키지는 `private: true`를 유지합니다.

[GitHub Actions](.github/workflows/test.yml)는 Windows와 Linux에서 패키지를 오프라인으로 설치하고 `sbom-kr --version`과 `sbom-kr demo`를 확인합니다. 두 환경의 검사를 모두 통과한 릴리스에서는 Linux에서 검증한 압축 파일을 그대로 GitHub Packages에 `@cheonan-agent/sbom-kr`로 게시합니다.

- 이 워크플로가 있는 커밋에 새 정식 릴리스 태그를 푸시해야 합니다. 태그는 `v`와 루트 `package.json`의 버전을 합친 값이어야 합니다. 예를 들어 버전이 `0.3.0`이면 `v0.3.0`입니다.
- 일반 브랜치 푸시, PR, 수동 실행, 기존 태그 변경·삭제로는 게시되지 않습니다. 게시 작업만 `packages: write` 권한을 사용합니다.

[GitHub Packages](https://github.com/cheonan-agent/sbom-kr/pkgs/npm/sbom-kr)를 쓰는 팀은 [레지스트리 인증](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#authenticating-to-github-packages) 후 아래 명령으로 설치할 수 있습니다. [맨 위의 공개 릴리스 설치 방법](#github-로그인-없이-cli-설치)에는 이 인증이 필요 없습니다.

```sh
npm install -g --ignore-scripts --registry=https://npm.pkg.github.com @cheonan-agent/sbom-kr@0.4.1
```

[Windows·Linux에서 v0.4.0을 설치해 검증한 기록](https://github.com/cheonan-agent/sbom-kr/actions/runs/53136567255)

## 자료와 기여

[실무 가이드](docs/README.md) · [원본 없이 기업 시험하기](docs/pilot.md) · [기여 방법](CONTRIBUTING.md) · [변경 이력](CHANGELOG.md)

규칙 정정은 근거가 되는 문서의 버전·절과 최소 합성 예제로 제안해 주세요. 고객 SBOM, 실제 경로, 화면 캡처를 공개 이슈에 올리지 마세요.

프로젝트 코드는 [Apache-2.0](LICENSE)입니다. 포함된 packageurl-js는 MIT이며 배포 파일에도 고지를 포함합니다. GitHub에서 내보낸 SBOM은 문서의 `dataLicense`가 CC0-1.0입니다. 개별 패키지의 라이선스는 별도로 적용됩니다.
