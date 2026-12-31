# 같은 프로젝트인데 SBOM 부품 수가 왜 다를까?

**Syft · Trivy · cdxgen · BomLens 비교** · 2026-12-31 · npm 잠금 파일 2개 · sbom-kr 0.1.1~0.3.1 개발판

Express 5.3.0을 사용하는 예제 앱의 CycloneDX 파일을 열면 부품이 각각 **70개, 69개, 68개, 68개** 나옵니다. 네 파일을 패키지 이름과 버전으로 맞춰 보니 모두 같은 68개였습니다. Syft에는 앱 자체와 잠금 파일, Trivy에는 잠금 파일이 추가로 들어 있었습니다.

[실행 로그](https://github.com/cheonan-agent/sbom-kr/actions/runs/52914304105) · [생성 원본 ZIP](npm-inventories.zip) · [요약 CSV](results/summary.csv) · [부품별 CSV](results/packages.csv) · [관계 차이](results/edges.json) · [0.1.1 결과](results/checks.csv) · [0.2.0 결과](results/checks-0.2.0.csv)

## 파일을 받았을 때 먼저 확인할 것

- **개발 의존성까지 요청했나요?** sbom-kr의 잠금 파일에서 찾은 37개 중 36개는 개발용입니다. 이 중 26개는 플랫폼별 선택 의존성입니다. 실제 배포 범위는 빌드 기록과 별도로 대조해야 합니다.
- **무엇의 해시인가요?** cdxgen과 BomLens가 기록한 부품 SHA-512는 모두 npm 잠금 파일의 배포 패키지 무결성 값과 일치했습니다. 설치된 파일이나 최종 제품 바이너리의 해시를 측정한 결과로 해석하면 안 됩니다.
- **공급자를 확인할 근거가 있나요?** 일치한 모든 부품에 라이선스 정보가 있었지만 네 결과 모두 개별 `supplier.name`은 비어 있었습니다. 제품 납품사를 모든 부품에 복사하기 전에 [공급자 확인 사례](../../docs/component-supplier.md)를 참고하세요.

## 실측 결과

각 칸은 **sbom-kr / Express 예제 앱** 순서입니다. 부품별 수치는 잠금 파일과 이름·버전이 일치하는 npm 항목만 셌습니다.

| 생성기 | CycloneDX | 원본 행 수 | 일치한 npm 부품 | 라이선스 기재 | 부품별 공급자 기재 | 잠금 파일과 같은 SHA-512 | 일치한 의존 관계 |
|---|---|---:|---:|---:|---:|---:|---:|
| Syft 1.58.0 | 1.6 | 39 / 70 | 37 / 68 | 37 / 68 | 0 / 0 | 0 / 0 | 5 / 127 |
| Trivy 0.77.0 | 1.7 | 38 / 69 | 37 / 68 | 37 / 68 | 0 / 0 | 0 / 0 | 31 / 127 |
| cdxgen 12.9.5 | 1.6 | 37 / 68 | 37 / 68 | 37 / 68 | 0 / 0 | 37 / 68 | 31 / 127 |
| BomLens 1.19.6 | 1.6 | 37 / 68 | 37 / 68 | 37 / 68 | 0 / 0 | 37 / 68 | 31 / 127 |

제품에서 각 부품으로 향하는 연결을 제외하고, 부품끼리 연결되는 관계는 잠금 파일에 각각 31개와 127개가 있습니다. Syft의 첫 결과에서 빠진 관계 26개는 전부 `esbuild`에서 플랫폼별 선택 패키지로 이어지는 연결입니다. 해당 패키지 26개 자체는 목록에 있습니다. 네 결과 모두 비교 대상에 없는 npm 부품이나 추가 관계는 없었습니다.

BomLens는 공식 이미지의 [정적 분석 경로](https://github.com/sktelecom/bomlens/blob/v1.19.6/docker/lib/source-detect.sh#L929-L969)를 사용했습니다. 결과의 `metadata.tools.components`에도 Trivy 0.77.0과 BomLens 1.19.6이 함께 기록돼 있습니다. 두 도구가 스캔 엔진을 공유한다는 점을 감안하세요.

## 원본 그대로 sbom-kr에 넣으면?

두 프로젝트에서 생성한 CycloneDX 8개와 Trivy의 SPDX 2개를 사용했습니다. 원본 SHA-256을 대조하고 파일의 버전이나 부품 배열을 바꾸지 않은 채 [기본 점검](../../docs/rules.md)을 실행했습니다. 차단 없이 검사한 파일이 **4개에서 10개**로 늘었습니다.

| 생성기와 형식 | 0.1.1 종료 코드 | 0.2.0 종료 코드 | 0.2.0 부품 수 (sbom-kr / Express) | 파일당 제외한 잠금 파일 |
|---|---|---:|---:|---:|
| Syft · CycloneDX 1.6 | 1 · 잠금 파일 버전 누락 | 0 | 38 / 69 | 1 |
| Trivy · CycloneDX 1.7 | 2 · 미지원 버전 | 0 | 37 / 68 | 1 |
| Trivy · SPDX 2.3 | 1 · 잠금 파일 버전 누락 | 0 | 37 / 68 | 1 |
| cdxgen · CycloneDX 1.6 | 0 | 0 | 37 / 68 | 0 |
| BomLens · CycloneDX 1.6 | 0 | 0 | 37 / 68 | 0 |

원본 ZIP에서 `express-app.syft.cdx.json`을 [검사기](https://cheonan-agent.github.io/sbom-kr/)로 열면 **부품 69개 · 파일 항목 1개 제외**가 표시됩니다. 마지막 행인 `/components/69`는 잠금 파일입니다. Syft가 앱 자체를 버전이 있는 라이브러리로 기록한 행은 유지하므로 위의 npm 의존성 68개보다 하나 많습니다. [제외 조건과 한계](../../docs/rules.md#잠금-파일은-언제-제외하나요)

### 같은 원본 10개를 네 가지 기준으로 검사하면

| 0.3.1 검사 기준 | 종료 0 | 종료 1 | 차단 사유 |
|---|---:|---:|---|
| 기본 점검 | 10 | 0 | 없음 |
| SKT 공급사 예시 | 4 | 6 | Syft와 Trivy의 제품 정보 미비(DOC-01) |
| 의료기기 입찰 예시 | 2 | 8 | CycloneDX 8개의 부품별 공급자 미기재(CMP-04) |
| CISA 2026 | 10 | 0 | 없음. 10개 모두 생산자와 서명 등 검토 필요 |

Trivy의 SPDX 2개는 공급자를 `NOASSERTION`으로 명시해 검토 대상으로 남습니다. 종료 0이어도 공급자와 실제 배포본의 일치를 확인해야 합니다. 이 표는 선택한 규칙에 따른 결과입니다. 생성기 품질이나 납품 가능 여부를 판정하지 않습니다.

[0.3.1 결과 CSV](results/checks-0.3.1.csv)의 한 행은 파일 하나를 한 기준으로 검사한 결과입니다. `block`과 `warn`은 지적 건수의 합계이며, `manualWithinWarn`은 검토 건수 중 수동 확인할 건수입니다. 화면 상단은 **규칙 수**를 표시하므로 합계가 다를 수 있습니다. 네 기준을 함께 비교하면 파일마다 SKT 또는 의료기기 예시에서 차단되어 10개 모두 종료 1입니다.

종료 코드는 [0.3.0 결과](results/checks-0.3.0.csv)와 같습니다. 달라진 행은 `cisa-2026`의 4건입니다. Trivy의 SPDX와 cdxgen의 CycloneDX가 도구 제조사를 작성자로 기록한 사실을 0.3.1이 DOC-03에서 확인하도록 요청합니다.

[회귀 테스트](../../tests/generators.test.ts)는 ZIP 전체와 개별 파일의 해시를 확인하고 개별 검사 40건과 비교 10건의 부품 수, 지적 내용, 종료 코드, 보고서 스키마를 검사합니다. [오프라인 브라우저 테스트](../../scripts/browser.mjs)는 같은 50건을 CLI와 대조합니다. 저장소 최상위 폴더에서 [개발 환경](../../README.md)을 준비하고 `npm test`, `npm run test:web` 순서로 실행하세요.

기존 세 기준 30건은 버전 번호 두 개를 제외하고 0.2.0과 JSON 내용이 모두 일치했습니다. 재현하려면 [v0.2.0 ZIP](https://github.com/cheonan-agent/sbom-kr/releases/download/v0.2.0/sbom-kr-0.2.0.zip)을 별도 폴더에 풀고 첫 경로를 실제 위치로 바꾸세요. [비교 스크립트](../../scripts/regress.mjs)는 기존 CLI의 SHA-256과 원본 파일 해시를 확인한 뒤 결과를 CSV로 출력합니다.

```sh
node scripts/regress.mjs ../sbom-kr-0.2.0/dist/cli.mjs > regression.csv
```

## 입력과 판정 방법

| 입력 | 고정한 내용 | npm 기준 수 |
|---|---|---:|
| [sbom-kr](inputs/sbom-kr/) | [0.1.1 수정 커밋](https://github.com/cheonan-agent/sbom-kr/commit/abf160b07f8dd8b80ade5b2ec153af42ad4f3861)의 실제 매니페스트 및 잠금 파일 | 37 |
| [express-app](inputs/express-app/) | Express 5.3.0만 직접 의존하는 가상 앱. npm 11.21.3의 `--package-lock-only --ignore-scripts`로 생성 | 68 |

Express 예제 앱과 README의 [Express 저장소 자체를 내보낸 GitHub 표본](../../verification/README.md)은 서로 다른 입력입니다. 후자의 57개를 위 수치와 비교하면 안 됩니다.

1. Ubuntu 24.04 x64, Node.js 26.15.0, npm 11.21.3에서 실행했습니다. 각 폴더에 `package.json`과 `package-lock.json` 두 파일만 넣었습니다. 대상 앱의 의존성 설치, 소스 분석, 취약점 DB 조회 없이 실행했습니다. 생성 도구 설치와 컨테이너 다운로드에는 인터넷을 사용했습니다.
2. 개발 의존성도 집계에 포함했습니다. Syft는 개발 의존성 포함을 설정했고, [Trivy](https://trivy.dev/docs/latest/guide/coverage/language/nodejs/)는 `--include-dev-deps`를 사용했습니다. cdxgen은 JS 모드에서 자동 설치를 껐고, [BomLens](run-bomlens.sh)는 정적 모드에서 내장 Trivy의 개발 의존성 포함을 켰습니다. cdxgen이 `excluded`로 표시한 항목도 파일에 기록된 부품 수에는 포함했습니다.
3. 이 두 잠금 파일은 중첩 설치나 peer 의존성이 없는 평평한 npm v3 형식입니다. 루트와 잠금 파일 행을 분리하고, CycloneDX의 npm PURL을 디코딩해 이름과 버전을 비교했습니다. `dependencies`와 `optionalDependencies`의 부품 간 방향을 `dependsOn`과 대조했습니다. 별도 형식인 Trivy SPDX는 호환성 확인에만 썼습니다.
4. 라이선스 ID·이름·표현식 중 하나라도 기재된 경우를 셌습니다. 공급자는 부품의 `supplier.name`을 셌고, 미확인 표시는 제외했습니다. 정확성이나 라이선스 사용 권한은 판단하지 않았습니다. 해시는 npm `integrity`의 SHA-512를 바이트로 디코딩해 각 부품의 SHA-512와 비교했습니다.

두 표본과 해당 버전·옵션으로 범위를 한정했습니다. 컨테이너 이미지, 설치 디렉터리, 다른 언어와 생성기의 기본 설정은 별도 실험이 필요합니다.

## 재현 방법

프로젝트 최상위 폴더에서 실행하세요. 저장된 원본을 재집계할 때는 Node.js와 ZIP 해제 도구만 필요합니다. `inventory`와 `recount`는 새 폴더를 사용하세요.

```sh
unzip experiments/generators/npm-inventories.zip -d inventory
node experiments/generators/compare.mjs inventory recount
```

PowerShell에서는 첫 줄 대신 `Expand-Archive experiments/generators/npm-inventories.zip inventory`를 실행할 수 있습니다. 생성된 `checks.csv`는 [0.2.0 결과](results/checks-0.2.0.csv)와, 나머지 세 파일은 [같은 이름의 기록](results/)과 비교하세요. [0.1.1의 checks.csv](results/checks.csv)는 이전 동작을 확인할 수 있도록 보존했습니다. 원본 ZIP의 SHA-256은 [실행 로그](https://github.com/cheonan-agent/sbom-kr/actions/runs/52914304105)에 남은 `506beaffb244b6c59a8fff2d430e70453aca655ea3de9e3961d3057282802327`입니다.

생성부터 반복하려면 [실험 워크플로](../../.github/workflows/generators.yml)를 실행하거나 x86-64 Linux에서 아래 명령을 사용하세요. Bash, Docker, Node.js와 npm, curl, jq, tar와 coreutils가 필요합니다. 실험 폴더의 `.in` 파일은 실행 시점에만 일반 매니페스트 이름으로 복사됩니다.

```sh
bash experiments/generators/run.sh fresh-inventory
node experiments/generators/compare.mjs fresh-inventory fresh-results
```

다시 생성한 파일에는 새 식별자, 빌드 시각, 임시 경로가 들어갈 수 있습니다. 이때는 [요약 수치](results/summary.csv)와 [관계 차이](results/edges.json)를 대조하세요. 고정된 입력과 실행마다 기록한 출력 해시를 집계 전에 확인합니다.
