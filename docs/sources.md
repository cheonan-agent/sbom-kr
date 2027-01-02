# 검사 기준의 근거 문서

**검토일 2027-01-01 · sbom-kr 0.4.1**

검사 규칙과 대응표의 출처, 참고한 쪽, 확인한 파일을 기록했습니다. 이 저장소의 Apache-2.0 라이선스는 외부 문서에 일괄 적용되지 않습니다. 원문과 이용 조건은 각 발행 기관의 링크에서 확인하세요.

## 파일로 받아 확인한 문서

| 문서 | 발행 | 이용 조건 | 참고한 쪽 | 반영한 곳 |
|---|---|---|---|---|
| [SW 공급망 보안 가이드라인 1.0 전체본](https://www.kisa.or.kr/2060204/form?lang_type=KO&postSeq=15) | 한국인터넷진흥원, 2024-05-13 | CC BY-NC-ND 2.0 KR | 37, 79~84 | [NIS 20개 항목 대응표](nis-2024.md) |
| [SW 공급망 보안 강화 로드맵](https://www.kisa.or.kr/2060204/form?lang_type=KO&postSeq=24) | 한국인터넷진흥원, 2026-06-24 | 공공누리 제4유형 | 10, 21, 22, 27, 28, 31 | [공공 분야 일정](nis-2024.md#공공-분야-추진-일정과-적용-범위) |
| [2026 Minimum Elements for a Software Bill of Materials](https://www.cisa.gov/resources-tools/resources/2026-minimum-elements-software-bill-materials-sbom) | 미국 CISA 등 18개 기관, 2026-07-29 | TLP:CLEAR, 일반 저작권 규칙 적용 | 4, 7~14, 19 | [CISA 17개 필드 대응표](cisa-2026.md) |
| [SKAI Eyes 디지털의료기기소프트웨어 수명주기 및 사이버보안 컨설팅·시험 용역 제안요청서](https://www.g2b.go.kr/pn/pnz/pnza/UntyAtchFile/downloadFile.do?bfSpecRegNo=R26BD00293033&fileSeq=1&fileType=BFDTL#page=13) | 스카이엑스 주식회사, 2026-10-30 | 별도 재배포 허락 미확인. 링크만 제공 | 13~14 | [의료기기 입찰 예시](rules.md) |

쪽수는 인쇄된 번호입니다. PDF 뷰어에서는 가이드라인은 10쪽, 로드맵은 4쪽을 더하세요. CISA 문서와 제안요청서의 인용 쪽수는 뷰어 번호와 같습니다. 앞의 세 문서의 이용·배포 표기는 각각 PDF 99쪽, 36쪽, 1쪽에서 확인했습니다. CISA [원본 PDF](https://www.cisa.gov/sites/default/files/2026-07/2026_cisa_sbom_minimum_elements_508c.pdf)의 19쪽은 17개 필드를 정리한 표입니다.

## 같은 파일인지 확인하기

제목이 같아도 파일이 다를 수 있습니다. 가이드라인 1.0은 [보호나라에 올라온 240513판](https://www.krcert.or.kr/kr/bbs/view.do?bbsId=B0000127&pageIndex=1&nttId=71432&menuNo=205021)과 KISA의 240525 최종 수정본이 따로 있습니다. 로드맵은 6월 24일 게시물이지만 PDF의 생성일은 7월 6일입니다. 아래 값과 다르면 쪽수나 내용이 바뀌었을 수 있으니 대응표를 다시 대조하세요.

| 확인한 파일 | 쪽수 | SHA-256 |
|---|---:|---|
| `240525-(전체본)_SW_공급망_보안_가이드라인_최종 수정본.pdf` | 100 | `feade6b6a101bb092a456f1ecaecd2d83d504c823edd9d4bcc6bfb884ac226d1` |
| `SW 공급망 보안 강화 로드맵.pdf` | 37 | `2aa760f51c46980ceda41737012513de0d9f5a68f3e7b0f05953e8446941bbb4` |
| `2026_cisa_sbom_minimum_elements_508c.pdf` | 23 | `b42046c466ea3afcd2110b9b20607896d7172d6aaf66051459a769d0aa7456fc` |
| 스카이엑스 제안요청서 (나라장터 `R26BD00293033`, `fileSeq=1`, `BFDTL`) | 47 | `af537dd040c3b64b73e1c36e5d5b0cf5f113e43883ee513329524a8a0ba20197` |

Windows PowerShell에서는 `Get-FileHash 파일이름.pdf`, Linux에서는 `sha256sum 파일이름.pdf`로 확인합니다. 대소문자는 달라도 됩니다.

## 웹에서 확인한 근거

| 문서 | 쓰는 곳 |
|---|---|
| [국가정보원 발표를 다룬 2026-09-20 보도](https://zdnet.co.kr/view/?no=20260920154521) | [공공 분야 계획](nis-2024.md#공공-분야-추진-일정과-적용-범위) 중 2027년 상반기 시범사업과 지침 개정 계획 |
| [SK텔레콤 SBOM 제출 요구사항](https://sktelecom.github.io/guide/supply-chain/for-suppliers/requirements/) 2026-12-29 수정본, [BomLens 검사 기준](https://sktelecom.github.io/bomlens/guides/supplier-sbom/) | `skt-example` 정책 |
| [SPDX 2.3.1 패키지 정보](https://spdx.github.io/spdx-spec/v2.3.1/package-information/), [JSON 스키마](https://github.com/spdx/spdx-spec/blob/v2.3.1/schemas/spdx-schema.json) | 필드 이름과 뜻 |
| CycloneDX JSON 참조 [1.5](https://cyclonedx.org/docs/1.5/json/)·[1.6](https://cyclonedx.org/docs/1.6/json/)·[1.7](https://cyclonedx.org/docs/1.7/json/), JSON 스키마 [1.5](https://github.com/CycloneDX/specification/blob/1.5/schema/bom-1.5.schema.json)·[1.6](https://github.com/CycloneDX/specification/blob/1.6/schema/bom-1.6.schema.json)·[1.7](https://github.com/CycloneDX/specification/blob/1.7/schema/bom-1.7.schema.json) | 필드 이름과 뜻 |

제안요청서 표지의 발주계획번호는 `R26DD20913355`입니다. 나라장터 다운로드 주소의 사전규격등록번호와 구분하세요. `skai-2026`은 13~14쪽 요구사항 중 일부만 반영합니다. 바이너리 대조와 취약점 분석 등은 별도 증빙이 필요합니다.

## 원본을 내 PC에 둘 때

이 저장소는 `.gitignore`에서 `private/`을 제외합니다. 원문 파일은 별도로 보관하고 커밋 전에는 `git diff --cached --name-only`로 공개할 파일만 포함했는지 확인하세요. 이미 추적 중인 파일에는 무시 규칙이 적용되지 않습니다.

- `git clean -fdx`는 이 폴더도 지웁니다. 원본은 저장소 밖에도 한 벌 두세요.
- `.gitignore`를 따르는 검색은 이 폴더를 건너뜁니다. 도구나 AI에 맡길 때는 파일 경로를 직접 적으세요.
- 근거를 추가할 때는 제목과 판, 발행일, 공식 링크, 이용 조건, SHA-256, 참고한 쪽, 반영한 곳을 이 문서에 적으세요.

[문서 목록](README.md) · [20개 규칙](rules.md) · [기여 방법](../CONTRIBUTING.md)
