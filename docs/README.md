# sbom-kr 실무 안내서

**0.2.0 · 문서 검토일 2026-12-31**

처음 시작할 때는 실제 고객 파일 대신 [합성 예제](../contracts/inputs/supplier.cdx.json)로 검사 기준을 바꿔 보세요. 배포 묶음에 포함된 `dist/sbom-kr.html`을 로컬에서 열거나 프로젝트 루트에서 `node dist/cli.mjs demo`를 실행할 수 있습니다. 소스만 받은 경우 [빌드 방법](../README.md)을 먼저 확인하세요.

| 지금 하는 일 | 읽을 문서 |
|---|---|
| 같은 npm 잠금 파일에서 생성한 SBOM의 부품 수, 해시, 의존성 관계를 대조합니다 | [Syft·Trivy·cdxgen·BomLens 비교 실험](../experiments/generators/README.md) |
| CycloneDX 1.7의 외부 부품과 npm 잠금 파일이 어떻게 집계됐는지 확인합니다 | [버전 범위](rules.md#외부-부품의-버전-범위) · [잠금 파일 분류](rules.md#잠금-파일은-언제-제외하나요) |
| GitHub 원본과 같은 판정을 재현합니다 | [Express SBOM 검증 기록](../verification/README.md) |
| GitHub에서 JSON을 내려받고 대상 릴리스를 확인합니다 | [지난달 납품본에도 이 SBOM을 써도 될까요?](github-export.md) |
| SKT 참고 기준과 특정 의료기기 입찰 조건을 비교합니다 | [회사 이름을 모든 공급자 칸에 써도 될까요?](component-supplier.md) |
| NIS-SBOM 기본항목에 대응하는 원본 필드를 찾습니다 | [SPDX와 CycloneDX의 20개 항목 대응표](nis-2024.md) |
| CISA 2026 최소 요소에 대응하는 원본 필드와 현재 검사 범위를 봅니다 | [SPDX와 CycloneDX의 17개 필드 대응표](cisa-2026.md) |
| 요청서의 규칙 ID나 CI 결과를 해석합니다 | [13개 규칙과 종료 코드](rules.md) |
| 규칙과 대응표가 어느 문서의 몇 쪽을 근거로 했는지 확인합니다 | [근거 문서 목록](sources.md) |
| 최종 전달할 파일에 사내 정보가 있는지 검토합니다 | [외부 공유 점검표](before-sharing.md) |
| 발견된 취약점과 남은 한계를 확인합니다 | [보안 감사 기록](../verification/security-audit.md) |
| 우리 조직에서 도구를 시험합니다 | [원본을 수집하지 않는 시험 절차](pilot.md) |

이 프로젝트는 공개 자료의 일부를 해석해 검토 항목을 안내합니다. 제출처의 심사 결과를 보장하지 않습니다. 인용할 경우 문서 제목·검토일·도구 버전과 해당 문서가 참조한 원문을 함께 표시해 주세요.

[프로젝트 안내](../README.md) · [보안 안내](../SECURITY.md) · [정정·기여 방법](../CONTRIBUTING.md)
