# SBOM 보완 요청 초안

기본 점검 · SPDX-2.3 · 기준 버전 0.1.0

비공식 참고용 · 선택 항목만 검사하며 납품 승인, 취약점 유무, 배포본 일치를 보증하지 않습니다.

## 공급사 확인 사항

- **CMP-04 부품별 공급자** · 기재 검토 · 미기재 57건
  - 개별 부품의 공급자를 확인해 주세요. 제품 공급자를 일괄 복사하지 마세요.
  - 위치 · /packages/0/supplier, /packages/1/supplier, /packages/10/supplier, /packages/11/supplier, /packages/12/supplier, /packages/13/supplier, /packages/14/supplier, /packages/15/supplier, /packages/16/supplier, /packages/17/supplier (대표 위치)
  - 근거 · sbom-kr 기본 권고 · 제출처의 요구사항을 별도로 확인하세요.

## 릴리스 담당자 확인 사항

- **DOC-01 제품 이름·버전** · 기재 검토 · 브랜치 값 확인 1건
  - 브랜치명이 기록되어 있습니다. 납품한 릴리스 태그 또는 빌드 번호를 확인해 주세요.
  - 위치 · /packages/57/versionInfo
  - 근거 · sbom-kr 기본 권고 · 제출처의 요구사항을 별도로 확인하세요.
- **EVD-01 배포본 대조** · 별도 확인 · 빌드 근거 필요 1건
  - 실제 납품 빌드의 직접·전이 의존성과 목록을 대조하고 빌드 ID와 검증 결과를 준비해 주세요.
  - 위치 · 문서 전체
  - 근거 · sbom-kr 기본 권고 · 제출처의 요구사항을 별도로 확인하세요.

## 빌드 담당자 확인 사항

- **CMP-05 부품 해시** · 기재 검토 · 미기재 57건
  - 배포한 부품의 SHA-256·384·512 중 하나를 확보해 표기를 확인해 주세요.
  - 위치 · /packages/0/checksums, /packages/1/checksums, /packages/10/checksums, /packages/11/checksums, /packages/12/checksums, /packages/13/checksums, /packages/14/checksums, /packages/15/checksums, /packages/16/checksums, /packages/17/checksums (대표 위치)
  - 근거 · sbom-kr 기본 권고 · 제출처의 요구사항을 별도로 확인하세요.

## 보안 담당자 확인 사항

- **SHR-03 이메일 후보** · 공개 전 검토 · 공개 범위 검토 3건
  - 연락처 공개 범위와 저작권 고지 의무를 함께 확인하세요. 저작권 문구는 일괄 삭제하지 마세요.
  - 위치 · /packages/20/copyrightText, /packages/30/copyrightText, /packages/42/copyrightText
  - 근거 · sbom-kr 공개 전 점검 정책 · 실제 공개 필요성은 별도 검토

## 라이선스 담당자 확인 사항

- **CMP-03 라이선스 정보** · 기재 검토 · 미기재 9건
  - 배포한 버전의 라이선스 원문과 식별자를 대조해 정보를 보완해 주세요.
  - 위치 · /packages/48/licenseDeclared, /packages/49/licenseDeclared, /packages/50/licenseDeclared, /packages/51/licenseDeclared, /packages/52/licenseDeclared, /packages/53/licenseDeclared, /packages/54/licenseDeclared, /packages/55/licenseDeclared, /packages/56/licenseDeclared
  - 근거 · sbom-kr 기본 권고 · 제출처의 요구사항을 별도로 확인하세요.

수신자에게 필요한 문단만 검토 후 전달하세요. 원본 파일은 포함하지 않았습니다.
