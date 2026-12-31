# sbom-kr

**GitHub에서 받은 SBOM을 고객사에 그대로 보내도 될까요?**

Express의 [GitHub 내보내기 표본](verification/README.md)에는 의존성 57개 중 9개의 라이선스 정보가 빠져 있었습니다. 부품별 공급자는 한 곳도 적혀 있지 않았습니다. 어떤 정보를 보완해야 하는지 제출처마다 달라서 같은 파일을 여러 기준으로 비교하는 도구를 만들었습니다.

[**설치 없이 검사하기**](https://cheonan-agent.github.io/sbom-kr/) · [오프라인 ZIP 받기](https://github.com/cheonan-agent/sbom-kr/archive/refs/heads/main.zip) · [English](README.en.md)

**[Syft · Trivy · cdxgen · BomLens 비교 실험](experiments/generators/README.md)** · 같은 npm 예제에서 나온 70개, 69개, 68개, 68개를 대조해 보니 네 도구 모두 같은 의존성 68개를 담았습니다. 차이는 앱 자체와 잠금 파일을 따로 기록했는지에 있었습니다.

**0.2.0에서 달라진 점** · Trivy가 생성한 CycloneDX 1.7을 읽고, Syft와 Trivy가 기록한 `package-lock.json`을 [조건에 따라 부품 집계에서 제외](docs/rules.md#잠금-파일은-언제-제외하나요)합니다. [원본 10개](experiments/generators/npm-inventories.zip) 중 기본 점검에서 차단 없이 검사를 마친 파일이 0.1.1의 4개에서 10개로 늘었습니다. 공급자와 실제 배포본은 여전히 확인해야 합니다.

> **0.1.0 사용자께** · 이전 버전은 일부 URL에 포함된 인증정보를 놓쳤습니다. 외부에 보내기 전에 **0.1.1 이상**으로 다시 검사하세요. 쿼리 문자열의 토큰 등은 직접 확인해야 합니다. [수정 내용과 한계](verification/security-audit.md) · [사내 자료 사용 안내](SECURITY.md)

## 30초 만에 두 기준 비교하기

1. [웹 검사기](https://cheonan-agent.github.io/sbom-kr/)에서 **GitHub 실측 표본 · Express**를 누르세요. 회원가입이나 회사 파일이 필요 없습니다.
2. **기본 점검**에서 **의료기기 입찰 예시**로 바꾸면 필수 보완이 **0개 규칙에서 2개**로 바뀝니다. 라이선스 9건과 공급자 57건이 두 규칙에 해당합니다.
3. **보완 요청서 → 공급사**에서 원본 값 없이 확인을 요청할 문구와 JSON 위치를 확인하세요.

저장소 또는 ZIP의 최상위 폴더에서도 같은 표본을 검사할 수 있습니다. 아래 명령은 기본 점검을 실행합니다.

```sh
node dist/cli.mjs check fixtures/express.redacted.spdx.json
```

[내 저장소에서 SBOM 받기](docs/github-export.md) · [공급자 칸은 어떻게 채울까?](docs/component-supplier.md) · [13개 규칙](docs/rules.md) · [NIS 20개 항목 대응표](docs/nis-2024.md)

![Express 공개 저장소의 GitHub 내보내기 파일 검사 결과](verification/review.png)

**내 파일 검사** · SPDX 2.3 또는 CycloneDX 1.6·1.7 JSON을 끌어다 놓으세요. 구형 GitHub `sbom` 래퍼도 지원합니다. GitHub Pages에서 앱을 불러온 뒤 선택한 파일은 브라우저 안에서 처리합니다. 오프라인에서는 ZIP의 `dist/sbom-kr.html`을 Chrome이나 Edge로 열면 됩니다.

Express 표본은 연락처가 든 저작권 필드 세 곳을 교체한 [재현용 파일](fixtures/express.redacted.spdx.json)입니다. 미기재는 파일에 정보가 없다는 뜻입니다. 라이선스 유무와 정확한 공급자는 원본 근거를 대조하세요. 다른 예제 두 개는 합성 자료입니다.

## CLI로 검사하기

지원하는 Node.js 버전은 22.x 중 22.22.2 이상, 24.x 중 24.14.1 이상, 또는 25.8.2 이상입니다. 미리 빌드한 `dist/cli.mjs`는 패키지를 추가로 설치하지 않고 실행할 수 있습니다.

```sh
node dist/cli.mjs demo
node dist/cli.mjs check fixtures/express.redacted.spdx.json
node dist/cli.mjs check contracts/inputs/supplier.cdx.json --profile skt-example --out review-01
node dist/cli.mjs check contracts/inputs/supplier.cdx.json --profile skai-2026 --json
```

마지막 명령은 일부러 공급자 한 곳이 누락된 예제라 종료 코드 1이 정상입니다. `--out`은 아직 없는 새 폴더에 `report.json`과 `request.md`를 만듭니다. 경로에 공백이 있으면 따옴표로 감싸세요.

| 실행 결과 | 해석 |
|---|---|
| 0 | 검사 완료, 차단 조건 없음. 경고와 증빙 확인은 남을 수 있습니다 |
| 1 | 검사 완료, 선택 기준에 따라 보완할 항목 있음 |
| 2 | 검사 또는 저장 실패. 결과를 재사용하지 마세요 |

기본값은 `base`입니다. `skt-example`과 `skai-2026`은 공개된 기업 가이드와 한 민간 입찰의 일부 조건을 참고한 예시입니다. **공식 인증이나 실제 반려 판정은 제공하지 않습니다.** [두 기준 비교](docs/component-supplier.md)에서 근거와 예외를 확인하세요.

## 무엇을 확인하나요?

- 최상위 제품과 부품을 구분하고 버전, PURL, 공급자, 라이선스, 해시와 참조를 점검합니다.
- URL에 든 비밀번호와 토큰, 내부 주소, 사용자 홈 경로, 이메일 **후보**를 찾습니다. 저작권자 연락처처럼 유지해야 할 수 있는 정보는 사람이 검토합니다.
- 배포본과의 일치, 직접·전이 의존성 수집 범위 등은 별도 증빙이 필요합니다. 라이선스 허용 여부, CVE 조회, 원본 무결성과 전체 표준 규격 적합성은 검사하지 않습니다.
- 대표 위치를 지적 그룹별 최대 10개까지 제공합니다. 실제 필드 값과 사용자의 파일명은 보고서에 넣지 않습니다. 보고서도 반출 전에 검토하세요.
- 최대 10 MiB, 패키지·부품 1만 개, 관계 5만 개, 깊이 64까지 지원합니다. [입력 제한과 집계 방법](docs/rules.md)을 참고하세요.

## 개발 환경

소스만 받은 경우 프로젝트 최상위에서 아래 순서로 빌드합니다. 의존성의 최초 설치에는 npm 레지스트리 또는 사내 미러가 필요합니다.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run test:web
npm run bench
```

- `npm test`는 타입 검사와 빌드 후 Node 내장 테스트를 실행합니다. `npm test`와 `npm run test:web`은 생성기 원본 10개를 세 기준으로 검사합니다. ZIP을 읽으려면 Windows에서는 `tar.exe`, 그 외 환경에서는 `unzip`이 필요합니다. `npm run build`로 배포 파일만 만들 수도 있습니다.
- [GitHub Actions](https://github.com/cheonan-agent/sbom-kr/actions/workflows/test.yml)는 Windows와 Linux에서 검사를 실행하고, 커밋된 `dist`가 소스의 빌드 결과와 같은지 비교합니다. `main`에서 두 환경의 검사가 모두 성공하면 빌드한 HTML 한 파일을 GitHub Pages에 배포합니다.
- `npm run test:web`은 설치된 Chrome·Edge·Chromium으로 오프라인 브라우저 검증을 합니다. 기본 경로가 다르면 `CHROME_PATH`에 브라우저 실행 파일의 절대 경로를 지정하세요.
- `apps/cli`와 `apps/web`이 동일한 `packages/core` 엔진과 `packages/reports` 출력기를 씁니다. 브라우저판은 내장 워커에서 파일을 읽습니다. [보고서 계약](contracts/README.md)과 [실행 결과](verification/README.md)를 확인하세요.
- `dist/runtime.cdx.json`은 잠금 파일에 기록된 런타임 패키지와 npm 배포 파일의 해시를 포함합니다. 개발 도구와 사용자의 Node.js·브라우저는 제외됩니다. `dist/SHA256SUMS`는 해당 빌드의 배포 파일 체크섬입니다. 빌드 시각을 재현하려면 `SOURCE_DATE_EPOCH`를 같은 Unix 초로 지정하세요.

## CLI 배포 · GitHub Packages

`npm run pack:cli`는 빌드된 `dist/cli.mjs`, 라이선스와 제3자 고지를 별도 `package.json`과 함께 `dist/sbom-kr-cli.tgz`로 묶습니다. 로컬에서는 게시하지 않습니다. 루트 패키지는 `private: true`를 유지합니다.

[GitHub Actions](.github/workflows/test.yml)는 Windows와 Linux에서 패키지를 오프라인으로 설치하고 `sbom-kr --version`과 `sbom-kr demo`를 확인합니다. 두 환경의 검사를 모두 통과한 릴리스에서는 Linux에서 검증한 압축 파일을 그대로 GitHub Packages에 `@cheonan-agent/sbom-kr`로 게시합니다.

- 이 워크플로가 있는 커밋에 새 정식 릴리스 태그를 푸시해야 합니다. 태그는 `v`와 루트 `package.json`의 버전을 합친 값이어야 합니다. 예를 들어 버전이 `0.2.0`이면 `v0.2.0`입니다.
- 일반 브랜치 푸시, PR, 수동 실행, 기존 태그 변경·삭제로는 게시되지 않습니다. 게시 작업만 `packages: write` 권한을 사용합니다.

게시 후에는 [GitHub Packages 인증](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#authenticating-to-github-packages)을 마치고 `@cheonan-agent` 스코프를 `https://npm.pkg.github.com`에 연결한 뒤 `npm install -g @cheonan-agent/sbom-kr`로 설치할 수 있습니다.

## 자료와 기여

[실무 가이드](docs/README.md) · [원본 없이 기업 시험하기](docs/pilot.md) · [기여 방법](CONTRIBUTING.md) · [변경 이력](CHANGELOG.md)

규칙 정정은 근거가 되는 문서의 버전·절과 최소 합성 예제로 제안해 주세요. 고객 SBOM, 실제 경로, 화면 캡처를 공개 이슈에 올리지 마세요.

프로젝트 코드는 [Apache-2.0](LICENSE)입니다. 포함된 packageurl-js는 MIT이며 배포 파일에도 고지를 포함합니다. GitHub에서 내보낸 SBOM은 문서의 `dataLicense`가 CC0-1.0입니다. 개별 패키지의 라이선스는 별도로 적용됩니다.
