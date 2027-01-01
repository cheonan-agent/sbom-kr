# CycloneDX 생성 도구가 서비스일 때 부품 목록은 유지될까?

**CycloneDX 1.6·1.7 JSON · sbom-kr 0.4.0 · 2027-01-01**

[생성 원본](../generators/npm-inventories.zip) 8개는 lib4sbom이 수정 전후 모두 정확히 읽었습니다. 같은 파일에서 생성 도구를 서비스로만 표시하자 수정 전에는 8개 모두 빈 목록을 반환했습니다. 수정 후에는 부품 426개와 의존 관계 631개를 전부 읽고 서비스 이름과 버전도 기록했습니다.

**Summary for maintainers.** Both revisions read all eight original inventories correctly. Replacing only `metadata.tools` with the service below caused lib4sbom to return empty inventories on all eight inputs. The patch preserved every package and edge, including duplicate counts, and recorded `online-generator#1.0` in each document. All 16 inputs passed the bundled JSON schema checks. The totals below count rows across the eight variants.

| 변형본에서 확인한 항목 | 기대값 | [수정 전](before.csv) | [수정 후](after.csv) |
|---|---:|---:|---:|
| 부품 수 | 426 | 0 | 426 |
| 의존 관계 수 | 631 | 0 | 631 |
| 부품과 의존 관계가 원본과 일치한 파일 수 | 8 | 0 | 8 |
| 서비스 이름과 버전을 정확히 기록한 파일 수 | 8 | 0 | 8 |

## 무엇을 바꿨나

[두 npm 프로젝트를 네 도구로 분석한 자료](../generators/README.md)에서 CycloneDX 1.6 파일 6개와 1.7 파일 2개를 골랐습니다. [CycloneDX 스키마](https://github.com/CycloneDX/specification/blob/1.6/schema/bom-1.6.schema.json)에 따라 각 파일의 `metadata.tools` 값만 아래 객체로 바꿨습니다. 서비스 이름은 실험용입니다. 원본 파일과 작성자 정보는 그대로 두었습니다.

```json
{"services": [{"name": "online-generator", "version": "1.0"}]}
```

[검사 스크립트](check.py)는 ZIP의 SHA-256을 확인하고 원본과 변형본에 lib4sbom이 제공하는 해당 버전의 JSON 스키마를 적용합니다. 부품은 최상위 `components`의 `bom-ref`, 이름, 버전 조합으로, 의존 관계는 `ref`에서 `dependsOn`으로 가는 연결로 비교합니다. 순서는 무시하고 중복 횟수는 셉니다. CSV의 `inventoryOk`와 `creatorOk`는 각각 목록과 생성 도구가 기대값과 일치하면 1입니다. 결과는 이 표본과 필드에 한정됩니다.

## sbom-kr의 판정은 어떻게 달라졌나

원본과 변형본에 각각 `compare --json`을 실행했습니다. 네 정책 보고서 32쌍 중 28쌍은 같았습니다. BomLens와 cdxgen 표본 4개는 `cisa-2026`의 `DOC-03` 작성자 검토 항목(`author_review`)만 사라졌습니다. CSV에 이 경우를 `authorReviewRemoved=1`로 표시했습니다. 도구 정보와 작성자 이름의 일치 여부가 달라졌기 때문입니다. 작성자 신원이 확인됐다는 뜻은 아닙니다.

sbom-kr은 잠금 파일 4개(`krExcluded`)를 제외해 부품 422개(`krComponents`)를 집계했습니다. [별도 회귀 테스트](../../tests/cyclonedx-tools.test.ts)는 CycloneDX 1.5부터 1.7까지 생성 서비스 참조가 납품 부품 수를 늘리지 않는지, 도구 버전을 생략하면 네 정책 모두 `DOC-02`로 알리는지 확인합니다.

## 재현 / Reproduce

[수정 전 22de08e](https://github.com/anthonyharrison/lib4sbom/commit/22de08eeabbe4038f4adbf37a99ba3589d6391e0)와 [수정안 947302a](https://github.com/cheonan-agent/lib4sbom/commit/947302a094c486ecdd67b9fb2fc0cacfe78a853c)를 Windows에서 Python 3.13.18, jsonschema 4.26.0, Node.js 26.14.0으로 비교했습니다.

Run from this sbom-kr checkout with Node.js and an activated Python virtual environment. Use two new sibling directories. The script imports the local parser and runs the committed CLI offline.

```sh
git clone --no-checkout https://github.com/cheonan-agent/lib4sbom.git ../cdx-after
git -C ../cdx-after checkout --detach 947302a094c486ecdd67b9fb2fc0cacfe78a853c
git -C ../cdx-after worktree add --detach ../cdx-before 22de08eeabbe4038f4adbf37a99ba3589d6391e0
python -m pip install -r ../cdx-after/requirements.txt "jsonschema==4.26.0"
python experiments/cyclonedx-tools/check.py ../cdx-before
python experiments/cyclonedx-tools/check.py ../cdx-after
```

The first check should print [before.csv](before.csv) and exit **1**. The second should print [after.csv](after.csv) and exit **0**. Four CISA 2026 reports lose only an author review flag when the tool name changes. This is expected on both revisions and does not establish authorship.
