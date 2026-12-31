# SBOM의 공급자 칸에 우리 회사 이름을 모두 넣어도 될까요?

제품을 납품하는 회사와 제3자 라이브러리의 공급자는 다를 수 있습니다. 제품 수준의 공급자를 각 부품으로 복사하면 잘못된 책임 주체를 기재할 수 있습니다. **CMP-04는 개별 부품마다 근거가 있는지 확인하는 출발점**입니다.

## 납품 기준을 바꾸면 달라지는 것

- [SK텔레콤 공급사 안내](https://sktelecom.github.io/guide/supply-chain/for-suppliers/requirements/)와 [BomLens 검사 기준](https://sktelecom.github.io/bomlens/guides/supplier-sbom/)을 참고한 `skt-example`에서는 개별 공급자 정보의 미기재를 권장 보완으로 분류합니다.
- [스카이엑스의 특정 의료기기 용역 제안요청서](https://www.g2b.go.kr/pn/pnz/pnza/UntyAtchFile/downloadFile.do?bfSpecRegNo=R26BD00293033&fileSeq=1&fileType=BFDTL#page=13) 13~14쪽에는 부품별 공급자와 지원 종료 여부, 바이너리 대조 등이 등장합니다. 이 사업의 일부 항목을 참고한 `skai-2026`에서는 개별 공급자 정보가 빠지면 차단합니다.

두 정책은 비교를 위한 예시입니다. 둘째는 2026년 10월 30일자 민간 회사의 한 사업 사례이며 다른 의료기기 사업의 조건은 따로 확인해야 합니다.

## 1분 실습

[합성 CycloneDX 파일](../contracts/inputs/supplier.cdx.json) 하나를 두 기준으로 검사합니다. 브라우저에서도 같은 파일을 선택한 뒤 기준을 바꿔 볼 수 있습니다.

```sh
node dist/cli.mjs check contracts/inputs/supplier.cdx.json --profile skt-example --json
node dist/cli.mjs check contracts/inputs/supplier.cdx.json --profile skai-2026 --json
```

| 검사한 항목 | [SKT 참고 결과](../contracts/expected/supplier.skt-example.json) | [특정 입찰 참고 결과](../contracts/expected/supplier.skai-2026.json) |
|---|---|---|
| 두 번째 부품의 공급자 미기재 | CMP-04 검토 1건 | CMP-04 차단 1건 |
| 지원 종료 근거 | 비적용 | EVD-02 수동 확인 2건 |
| 배포본과 대조 | EVD-01 수동 확인 | EVD-01 수동 확인 |
| 사용자 홈 경로 후보 | SHR-02 검토 1건 | SHR-02 검토 1건 |
| 종료 코드 | 0 | 1 |

두 번째 명령이 1을 반환하는 것은 예상한 결과입니다. `/components/1/supplier`에서 숫자 1은 두 번째 항목을 가리킵니다. 합성 파일의 복사본에서 해당 구성요소에 `"supplier": {"name": "Example Components"}`를 추가하고 다시 실행해 보세요. CMP-04가 사라져도 지원 종료일이나 실제 배포본에 관한 검토는 남습니다. 실무에서는 가상의 공급자 이름으로 빈칸을 채우지 마세요.

## 공개 자료로 확인하기

[SK텔레콤의 CycloneDX 1.6 예제](https://sktelecom.github.io/samples/sbom-example-cyclonedx16.json)는 2026-12-31 확인 당시 최상위 `components`에 라이브러리 6개가 있었습니다. 각각의 PURL과 라이선스가 모두 기재됐고 개별 공급자와 해시는 0건이었습니다. `metadata.supplier`에는 제품 공급자가 기재돼 있었습니다. 이 관찰은 해당 파일 한 건에 한정합니다.

공개 예제를 `sample.json`으로 저장한 후 아래 명령으로 필드가 존재하는지만 재집계할 수 있습니다. 중첩 구조를 포함하는 일반 SBOM은 검사기를 사용하세요.

```sh
node -e "const d=JSON.parse(require('node:fs').readFileSync('sample.json','utf8')), c=d.components; console.log({libraries:c.length,purl:c.filter(x=>x.purl).length,supplier:c.filter(x=>x.supplier?.name).length,hash:c.filter(x=>x.hashes?.length).length,license:c.filter(x=>x.licenses?.length).length,productSupplier:Boolean(d.metadata?.supplier?.name)})"
```

[문서 목록](README.md) · [다른 규칙의 기준 비교](rules.md) · [NIS 20개 항목 대응표](nis-2024.md)

검토일 2026-12-31 · sbom-kr 0.1.0
