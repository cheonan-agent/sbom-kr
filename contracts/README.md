# 데이터 계약과 인수 예제

[제품 안내](../README.md) · [규칙 목록](../docs/rules.md) · [GitHub 실측](../verification/README.md)

입력 2개는 이 프로젝트를 위해 작성한 합성 예제다. 해시는 형식 확인용 임의 값이다. [생성기 4종의 원본 10개](../experiments/generators/README.md)는 [별도 테스트](../tests/generators.test.ts)에서 네 기준으로 각각 검사하고 비교 결과와 대조한다.

| 입력 | 기준 | 기대 보고서 | 확인할 판단 |
|---|---|---|---|
| [repo.spdx.json](inputs/repo.spdx.json) | base | [repo.base.json](expected/repo.base.json) | 제품 1개, 부품 1개. main은 버전 확인 필요. 개별 공급자의 NOASSERTION은 미확인. 종료 0 |
| [supplier.cdx.json](inputs/supplier.cdx.json) | skt-example | [supplier.skt-example.json](expected/supplier.skt-example.json) | 공급자 1/2개 기재. 누락은 권장 보완. 홈 경로 검토. 종료 0 |
| [같은 파일](inputs/supplier.cdx.json) | skai-2026 | [supplier.skai-2026.json](expected/supplier.skai-2026.json) 및 [문구](expected/request.ko.md) | 공급자 1건 차단, 2개 부품의 EOL 별도 확인. 종료 1 |
| [같은 파일](inputs/supplier.cdx.json) | cisa-2026 | [supplier.cisa-2026.json](expected/supplier.cisa-2026.json) | 생산자 미기재 2건, 공급자만 기재해 생산자 확인 필요 1건. 종료 0 |

## 구현 계약

[보고서 JSON Schema](report.schema.json)는 공유 가능한 필드를 제한한다. 정해진 출력에 없는 필드는 금지한다. 릴리스마다 엔진 버전과 기준 버전을 포함한 기대 보고서를 검토한다.

- `applied`는 해당 기준에서 실행한 규칙 ID를 오름차순으로 기록한다. 비적용 규칙은 목록에 없다. `findings`는 조치가 필요한 것만 포함한다. 수행이 끝나지 않은 검사는 이 구조로 내보내지 않는다.
- 문서 안의 지적은 동일한 `id / state / level / reason / owner` 기준으로 집계한다. `count`는 해당 사례의 객체 수이며 영향을 받은 고유 부품 총수와 다를 수 있다. 중복 객체를 두 번 세지 않는다. `locations`는 정렬하고 중복을 제거한 대표 위치 최대 10개다. 목록을 잘라도 `count`를 유지한다.
- 위치의 빈 문자열은 문서 전체다. 과거 API의 `sbom` 래퍼는 벗긴 뒤 위치를 매긴다. 자유 입력 키는 허용된 가장 가까운 부모 위치로 줄인다. 기본 출력은 원문을 노출하지 않는다. `reason`은 고정 메시지 사전의 키다. 원문 값이 포함된 문자열을 만들지 않는다.
- `owner`는 release(릴리스), build(빌드), supplier(공급사), legal(라이선스), security(보안)의 제안 담당이다. 이메일 주소와 개인 담당자는 넣지 않는다. 수신자가 다른 문구를 나눠 보여 준다.
- 스키마로 검증한 뒤 의미도 시험한다. 모든 지적 ID가 `applied`에 있는지, 프로필에 따른 필수 규칙 집합이 정확한지, 모든 위치가 입력 또는 허용된 보완 위치에 해당하는지 확인한다. 위치는 문자열 오름차순으로 정렬한다. 차단이 한 건이라도 있으면 종료 1이다.
- 이 스키마는 검사 결과를 검증한다. 입력 SPDX·CycloneDX의 전체 규격 적합성은 별도로 검증해야 한다. 검사 중 외부 참조를 내려받지 않는다.

## 0.4.1 판정 변경

스키마와 `schemaVersion`은 바뀌지 않았다. 새 사유 값도 없다.

- SHR-01이 더 많은 형태의 인증정보를 찾으므로 종료 0이던 파일이 종료 1이 될 수 있다.
- 표준 출력에 결과를 끝까지 쓰지 못하면 종료 2다. 0.4.0은 이때도 0이나 1을 반환했다.

## 0.4.0 보고서 연동

`schemaVersion`은 문자열 `"1"`을 유지한다. 새 값은 CycloneDX 1.5 파일의 보고서에만 나온다. 0.3.1 이하의 스키마는 이 값을 허용하지 않으므로, CI에서 보고서를 검증한다면 스키마와 판독 코드를 함께 갱신한다.

- `format`에 `CycloneDX-1.5`가 추가됐다.
- `locations`에 `author`와 `manufacture`가 추가됐다. CMP-06이 [1.5의 생산자 필드](../docs/rules.md#cyclonedx-15의-생산자와-작성자)를 `/components/0/author`나 `/metadata/manufacture/name`으로 가리킨다.
- SPDX 2.3과 CycloneDX 1.6·1.7 파일의 보고서는 엔진·기준 버전 표기 외에 0.3.1과 같다.

## 0.3.1 판정 변경

스키마와 `schemaVersion`은 바뀌지 않았다. 새 사유 값도 없다. 같은 파일의 결과가 달라질 수 있는 곳은 다음과 같다.

- `excludedLockfileCount`는 잠금 파일뿐 아니라 [집계에서 뺀 모든 파일 항목](../docs/rules.md#잠금-파일은-언제-제외하나요)을 센다. 이 항목만으로 종료 1이던 파일은 종료 0이 될 수 있다.
- SHR-01이 더 많은 형태의 인증정보를 찾으므로 종료 0이던 파일이 종료 1이 될 수 있다.
- 범위·브랜치·`UNKNOWN` 버전은 CMP-01과 DOC-01의 `unknown`, 도구 제조사로 기록된 작성자는 DOC-03의 `author_review`로 나온다. 모두 `warn`이라 종료 코드를 바꾸지 않는다.
- 부품이 0개면 EVD-01이 두 건이다. 기존 `manual`에 `owner`가 `build`이고 `state`가 `missing`인 지적이 추가된다. 이 지적도 `warn`이다.

## 0.3.0 기준별 비교

`node dist/cli.mjs compare contracts/inputs/supplier.cdx.json --json`은 [비교 스키마](comparison.schema.json)에 맞는 객체 하나를 출력한다. 스키마 검사기에 [단일 보고서 스키마](report.schema.json)를 `report.schema.json`으로 등록한 뒤 비교 스키마를 로드한다. [Ajv 사용 예](../tests/comparison.test.ts)를 참고한다.

- 최상위에는 공통 형식·버전·건수와 `reports`, `exitCode`가 있다. `reports`는 `base`, `skt-example`, `skai-2026`, `cisa-2026` 순서의 단일 보고서 4개다. 개별 실행과 내용이 같아야 한다.
- 예제의 각 종료 코드는 0·0·1·0이다. 하나라도 차단되면 비교 종료 코드는 1이다. 입력 또는 실행 오류는 종료 2이며 정상 비교 결과로 해석하지 않는다.
- 표의 각 칸은 `applied`에 없으면 미적용, 적용했으나 `findings`에 없으면 지적 없음이다. 나머지는 해당 규칙의 차단 및 검토 건수를 구분한다.
- 단일 보고서의 `schemaVersion`은 `"1"`이다. 0.3.0에서 기준명, 규칙 ID, 사유, 허용 위치가 늘었다. 새 정책을 사용하려면 고정한 스키마와 열거값을 갱신한다.

## 0.2.0 보고서 연동

`schemaVersion`은 문자열 `"1"`을 유지한다. 0.1.1 스키마는 새 필드·열거값을 허용하지 않으므로 기존 CI에서 보고서를 검증한다면 스키마와 판독 코드를 함께 갱신한다.

- `format`에 `CycloneDX-1.7`이 추가됐다. `CycloneDX-1.6`과 `SPDX-2.3`도 계속 지원한다.
- [잠금 파일 제외 조건](../docs/rules.md#잠금-파일은-언제-제외하나요)을 만족하는 행이 있을 때만 `excludedLockfileCount`를 양의 정수로 기록한다. 필드가 없으면 제외한 행이 0개다. `componentCount`에는 제외한 행이 들어가지 않는다. 위치 인덱스는 원본과 같다.
- 1.7 외부 부품에 버전 범위만 기재한 경우 CMP-01의 `reason`이 `external_version_range`일 수 있다. `state`는 `manual`, `level`은 `warn`이다. `locations`에는 `/components/0/versionRange`처럼 원본의 범위 필드 위치가 들어간다.

## 회귀 시험 5가지

1. SPDX를 `{"sbom": 원래객체}`로 감싸도 보고서는 동일해야 한다.
2. `supplier.cdx.json`의 두 번째 부품에 공급자를 추가하면 두 프로필 모두 CMP-04가 사라지고 해당 입찰 예시는 종료 0이 된다. EVD-01, EVD-02와 SHR-02는 남아야 한다.
3. 제품 공급자만 변경해도 부품 공급자 집계와 보고서가 바뀌지 않아야 한다.
4. 입력의 홈 경로에 들어가는 가상 사용자명을 바꾸어도 결과·로그에 두 사용자명이 모두 없어야 한다.
5. 차단 항목이 있는 JSON에서 `exitCode`를 0으로 고치거나 임의의 `rawValue` 키를 추가하면 스키마 검증에 실패해야 한다.
