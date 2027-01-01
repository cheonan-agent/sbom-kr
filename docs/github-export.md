# GitHub에서 내려받은 SBOM을 지난달 납품 버전에 쓸 수 있나요?

**먼저 납품 버전과 연결되는 빌드 근거를 확인하세요.** [GitHub의 내보내기 제한](https://github.blog/changelog/2026-04-14-sbom-exports-are-now-computed-asynchronously/#limitations-and-caveats)에 따르면 요청 시점의 HEAD가 내보내기 대상입니다. 과거 릴리스와 현재 HEAD가 같은지, 그 커밋으로 만든 배포 파일에 실제로 무엇이 포함됐는지 확인해야 합니다.

## 1. GitHub에서 파일 받기

1. 의존성 그래프를 볼 수 있는 저장소에서 **Insights → Dependency graph**를 엽니다.
2. **Dependencies → Export SBOM**을 누르고 생성이 끝나면 파일을 내려받습니다. 생성에 시간이 걸릴 수 있습니다.
3. 원본을 보존하고 요청 시각, 당시 커밋, 제출할 릴리스의 빌드 ID를 사내 기록에 남깁니다.

[GitHub 공식 절차](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/establish-provenance-and-integrity/export-dependencies-as-sbom)를 참고하세요. 메뉴가 보이지 않으면 해당 저장소의 의존성 그래프 설정과 접근 권한을 확인할 수 있습니다. 제품 시험만 필요하면 [합성 SPDX 파일](../contracts/inputs/repo.spdx.json)을 사용하세요.

## 2. 로컬에서 검사하기

브라우저에서는 압축을 푼 폴더의 `dist/sbom-kr.html`을 열고 파일을 선택합니다. CLI 사용 시 아래 `downloaded.json`을 실제 파일 경로로 바꿉니다. `--out`에는 아직 없는 폴더를 지정합니다.

```sh
node dist/cli.mjs check downloaded.json --profile base --out review-01
```

`review-01/report.json`에서 판정과 대표 위치를, `review-01/request.md`에서 보완 요청 문구를 확인합니다. 종료 코드 1은 차단 항목이 발견된 경우이므로 두 파일을 확인하세요. 코드 2는 검사 또는 저장 과정에 오류가 생긴 경우입니다.

sbom-kr 0.4.0은 SPDX 2.3 및 CycloneDX 1.5·1.6·1.7 JSON을 지원합니다. [GitHub API 문서](https://docs.github.com/en/rest/dependency-graph/sboms)에 등장하는 구형 `sbom` 래퍼와 일반 SPDX JSON을 구분합니다. `sbom_url`만 들어 있는 비동기 응답을 받았다면 생성이 끝난 뒤 실제 JSON을 내려받으세요.

## 3. 결과 해석 연습

아래는 저장소에 포함된 합성 예제입니다. 실제 다운로드 파일의 결과는 프로젝트마다 다릅니다.

```sh
node dist/cli.mjs check contracts/inputs/repo.spdx.json --json
```

| [예상 보고서](../contracts/expected/repo.base.json) | 해석 | 확인할 자료 |
|---|---|---|
| 제품 1개, 부품 1개 | 문서가 설명하는 제품을 의존성 분모와 구분합니다 | 대상 제품과 의존성 관계 |
| DOC-01 | 제품 버전이 `main`입니다 | 출시 버전과 빌드 기록 |
| CMP-04 | 공급자에 `NOASSERTION`이 기재됐습니다 | 공급자를 확인할 자료 |
| CMP-05 | 개별 부품의 해시가 비어 있습니다 | 배포에 쓴 해당 파일의 해시 |
| EVD-01 | 일치 여부를 별도 자료로 확인해야 합니다 | 배포 산출물과의 대조 기록 |

GitHub 내보내기는 잠금 파일이 없는 의존성을 `^5.0.0` 같은 범위로 적기도 합니다. [Express 표본](../fixtures/express.redacted.spdx.json)에서는 부품 57개 중 41개가 해당합니다. 이런 부품은 CMP-01에서 확인을 요청하므로 빌드 기록에서 실제로 들어간 버전을 찾으세요.

이 예제는 차단 항목이 없어 종료 코드가 0입니다. 그래도 EVD-01 검토는 남습니다. [GitHub 수집 범위](https://docs.github.com/en/code-security/concepts/supply-chain-security/dependency-graph-data)에 따르면 일부 생태계는 빌드 시점에 간접 의존성을 결정합니다. 공급사와 검토자가 직접·전이 의존성을 대조하고 차이를 설명할 수 있도록 근거를 보관하세요.

[문서 목록](README.md) · [검사 기준과 종료 코드](rules.md) · [외부 공유 점검표](before-sharing.md)

검토일 2027-01-01 · sbom-kr 0.4.0
