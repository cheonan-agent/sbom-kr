# sbom-kr

**고객사에 SBOM을 보내기 전, 빠진 정보와 외부에 공개될 수 있는 값을 내 PC에서 확인하세요.**

[**웹에서 바로 검사하기**](https://cheonan-agent.github.io/sbom-kr/) · [오프라인 실행 파일과 소스 받기](https://github.com/cheonan-agent/sbom-kr/archive/refs/heads/main.zip)

[English](README.en.md) · [실제 GitHub 검사 기록](verification/README.md) · [13개 검사 규칙](docs/rules.md) · [NIS 20개 항목 대응표](docs/nis-2024.md) · [보안 안내](SECURITY.md)

## 30초 체험

1. [웹 검사기](https://cheonan-agent.github.io/sbom-kr/)를 Chrome 또는 Edge에서 엽니다. 로그인과 설치가 필요 없습니다. 오프라인에서는 ZIP을 풀고 **`dist/sbom-kr.html`**을 여세요.
2. **GitHub 실측 표본 · Express**를 누릅니다. 57개 부품의 공개 전 검토 항목과 원본 JSON에서 확인할 위치가 표시됩니다.
3. 기준을 **의료기기 입찰 예시**로 바꿔 보세요. 공급자와 라이선스 누락이 필수 보완으로 바뀝니다. **보완 요청서 → 공급사**에서 전달할 문구를 검토할 수 있습니다.
4. 내 파일을 선택하거나 끌어다 놓고 **JSON**으로 결과를 저장하세요. 기존 파일을 바꾸지 않습니다. 사용을 마치면 **초기화**를 누르세요.

![Express 공개 저장소의 GitHub 내보내기 파일 검사 결과](verification/review.png)

**0.1.1 미리보기** · 입력은 SPDX 2.3 JSON과 CycloneDX 1.6 JSON입니다. 구형 `sbom` 래퍼도 읽습니다. 웹 버전은 GitHub Pages에서 화면을 불러오고, 선택한 파일은 브라우저 안에서만 검사합니다. 사내 자료에는 [보안 안내](SECURITY.md)를 먼저 확인하세요. 예제 2개는 합성 자료이며 Express 표본은 연락처가 든 저작권 필드 세 곳을 교체한 [검사용 파일](fixtures/express.redacted.spdx.json)입니다.

## CLI로 검사하기

배포 묶음의 최상위 폴더에서 Node.js 22.22.2 이상(24.x는 24.14.1 이상)을 사용합니다. 미리 빌드한 `dist/cli.mjs`는 패키지를 추가로 설치하지 않고 실행할 수 있습니다.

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

- `npm test`는 타입 검사와 빌드 후 Node 내장 테스트를 실행합니다. `npm run build`로 배포 파일만 만들 수도 있습니다.
- [GitHub Actions](https://github.com/cheonan-agent/sbom-kr/actions/workflows/test.yml)는 Windows와 Linux에서 검사를 실행하고, 커밋된 `dist`가 소스의 빌드 결과와 같은지 비교합니다. `main`에서 두 환경의 검사가 모두 성공하면 빌드한 HTML 한 파일을 GitHub Pages에 배포합니다.
- `npm run test:web`은 설치된 Chrome·Edge·Chromium으로 오프라인 브라우저 검증을 합니다. 기본 경로가 다르면 `CHROME_PATH`에 브라우저 실행 파일의 절대 경로를 지정하세요.
- `apps/cli`와 `apps/web`이 동일한 `packages/core` 엔진과 `packages/reports` 출력기를 씁니다. 브라우저판은 내장 워커에서 파일을 읽습니다. [보고서 계약](contracts/README.md)과 [실행 결과](verification/README.md)를 확인하세요.
- `dist/runtime.cdx.json`은 잠금 파일에 기록된 런타임 패키지와 npm 배포 파일의 해시를 포함합니다. 개발 도구와 사용자의 Node.js·브라우저는 제외됩니다. `dist/SHA256SUMS`는 해당 빌드의 배포 파일 체크섬입니다. 빌드 시각을 재현하려면 `SOURCE_DATE_EPOCH`를 같은 Unix 초로 지정하세요.

## CLI 배포 · GitHub Packages

`npm run pack:cli`는 빌드된 `dist/cli.mjs`, 라이선스와 제3자 고지를 별도 `package.json`과 함께 `dist/sbom-kr-cli.tgz`로 묶습니다. 로컬에서는 게시하지 않습니다. 루트 패키지는 `private: true`를 유지합니다.

[GitHub Actions](.github/workflows/test.yml)는 Windows와 Linux에서 패키지를 오프라인으로 설치하고 `sbom-kr --version`과 `sbom-kr demo`를 확인합니다. 두 환경의 검사를 모두 통과한 릴리스에서는 Linux에서 검증한 압축 파일을 그대로 GitHub Packages에 `@cheonan-agent/sbom-kr`로 게시합니다.

- 이 워크플로가 있는 커밋에 새 정식 릴리스 태그를 푸시해야 합니다. 태그는 `v`와 루트 `package.json`의 버전을 합친 값이어야 합니다. 예를 들어 버전이 `0.1.1`이면 `v0.1.1`입니다.
- 일반 브랜치 푸시, PR, 수동 실행, 기존 태그 변경·삭제로는 게시되지 않습니다. 게시 작업만 `packages: write` 권한을 사용합니다.

게시 후에는 [GitHub Packages 인증](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#authenticating-to-github-packages)을 마치고 `@cheonan-agent` 스코프를 `https://npm.pkg.github.com`에 연결한 뒤 `npm install -g @cheonan-agent/sbom-kr`로 설치할 수 있습니다.

## 자료와 기여

[실무 가이드](docs/README.md) · [원본 없이 기업 시험하기](docs/pilot.md) · [기여 방법](CONTRIBUTING.md) · [변경 이력](CHANGELOG.md)

규칙 정정은 근거가 되는 문서의 버전·절과 최소 합성 예제로 제안해 주세요. 고객 SBOM, 실제 경로, 화면 캡처를 공개 이슈에 올리지 마세요.

프로젝트 코드는 [Apache-2.0](LICENSE)입니다. 포함된 packageurl-js는 MIT이며 배포 파일에도 고지를 포함합니다. GitHub에서 내보낸 SBOM은 문서의 `dataLicense`가 CC0-1.0입니다. 개별 패키지의 라이선스는 별도로 적용됩니다.
