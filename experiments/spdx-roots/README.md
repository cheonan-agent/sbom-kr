# SPDX 문서가 가리키는 제품은 같은가?

**SPDX 2.3 JSON · sbom-kr 0.3.1 · 2027-01-01**

표본 네 개에서 문서가 설명하는 제품을 `documentDescribes`로만 지정했습니다. sbom-kr의 네 정책 보고서는 표본별로 원래 결과와 일치했습니다. lib4sbom은 문서에서 제품으로 가는 연결을 표본마다 하나씩 누락했습니다. 수정안에서는 네 연결이 모두 복원됐습니다.

**Summary for maintainers.** Each of the four source documents uses an explicit `DESCRIBES` relationship. Replacing only that link with `documentDescribes` preserved the sbom-kr reports across four profiles. lib4sbom retained 225 of 229 relationships before the patch and 229 after it. All other cases matched on both revisions. The table counts relationships in the derived shorthand cases only.

| 표본 | 기대 관계 수 | [수정 전](before.csv) | [수정 후](after.csv) |
|---|---:|---:|---:|
| [합성 예제](../../contracts/inputs/repo.spdx.json) | 2 | 1 | 2 |
| [GitHub Express 공개 표본](../../fixtures/express.redacted.spdx.json) | 58 | 57 | 58 |
| [Trivy · Express 예제 앱](../generators/README.md) | 130 | 129 | 130 |
| [Trivy · sbom-kr](../generators/README.md) | 39 | 38 | 39 |
| **합계** | **229** | **225** | **229** |

## 무엇을 비교했나

합성 예제의 원래 표기는 `SPDXRef-DOCUMENT → DESCRIBES → SPDXRef-Repository`입니다. 축약형은 이 관계 하나를 빼고 최상위에 `"documentDescribes": ["SPDXRef-Repository"]`를 둡니다. 저장소에서 라이브러리로 가는 `DEPENDS_ON`은 그대로입니다. [SPDX 2.3 스키마](https://github.com/spdx/spdx-spec/blob/v2.3/schemas/spdx-schema.json#L219-L226)와 [SPDX Python 도구의 관계 처리](https://github.com/spdx/tools-python/blob/main/src/spdx_tools/spdx/parser/jsonlikedict/relationship_parser.py#L112-L132)를 참고했습니다.

| CSV의 case | 문서와 제품의 연결 | 기대한 결과 |
|---|---|---|
| `explicit` | 원래 `DESCRIBES` 유지 | 제품 1개, 관계 유지 |
| `shorthand` | `documentDescribes`로 대체 | 원래 결과와 동일 |
| `inverse` | 제품에서 문서로 `DESCRIBED_BY` 지정 | 방향을 환산하면 동일 |
| `both` | 원래 표기와 축약형을 함께 사용 | 중복 없이 동일 |
| `no-subject` | 제품 지정만 제거한 대조군 | 제품 0개, 문서와 제품의 연결 1개 감소 |

[검사 스크립트](check.py)는 각 표본에서 위 다섯 경우를 만들어 총 20건을 검사합니다. 원본 파일은 변경하지 않습니다.

- **sbom-kr** · CLI의 `compare --json` 결과 전체를 같은 표본의 `explicit` 결과와 비교합니다. 대조군에서는 제품 수가 0이고 보고서가 달라져야 합니다. CSV의 `reportsOk`가 1이면 이 조건을 만족합니다. 개별 정책의 납품 판정은 그대로 유지합니다.
- **lib4sbom** · 원래 문서의 관계를 기대값으로 사용합니다. 문서에 대한 역방향 관계만 정방향으로 바꾼 뒤 출발 ID, 관계 종류, 도착 ID별로 등장 횟수를 비교합니다. 누락은 `missing`, 추가 또는 중복은 `extra`에 기록합니다.

20건 모두 lib4sbom에 포함된 JSON 스키마의 구조 검사를 통과했습니다. 대조군은 제품 지정이 없을 때 도구의 동작을 확인하는 용도입니다. 이 실험은 표본 네 개의 관계 보존과 제품 식별만 다룹니다. 전체 표준 적합성, 실제 납품 대상, 생성기별 품질은 따로 검토해야 합니다.

## 재현 / Reproduce

[수정 전 22de08e](https://github.com/anthonyharrison/lib4sbom/commit/22de08eeabbe4038f4adbf37a99ba3589d6391e0)와 [수정안 d5ff747](https://github.com/cheonan-agent/lib4sbom/commit/d5ff7476f4a11e3fbfebd47ff70449d60cd403dd)을 비교했습니다. 두 버전은 같은 의존성 목록을 사용합니다. Windows에서 Python 3.13.18, jsonschema 4.26.0, Node.js 26.14.0으로 실행했습니다.

Run from this sbom-kr checkout with the committed CLI, Node.js and an activated Python virtual environment. The two adjacent directories must be new. The script runs the local parser, so use the reviewed revisions below.

```sh
git clone --no-checkout https://github.com/cheonan-agent/lib4sbom.git ../lib4sbom-after
git -C ../lib4sbom-after checkout --detach d5ff7476f4a11e3fbfebd47ff70449d60cd403dd
git -C ../lib4sbom-after worktree add --detach ../lib4sbom-before 22de08eeabbe4038f4adbf37a99ba3589d6391e0
python -m pip install -r ../lib4sbom-after/requirements.txt
python experiments/spdx-roots/check.py ../lib4sbom-before
python experiments/spdx-roots/check.py ../lib4sbom-after
```

The first check should exit **1** with one missing link per shorthand case. The second should exit **0** with no missing or extra relationships. Compare stdout with [before.csv](before.csv) and [after.csv](after.csv). The script reads only the four public samples listed above and uses temporary files for the local CLI.
