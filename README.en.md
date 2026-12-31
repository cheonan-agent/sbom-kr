# sbom-kr

Review an SBOM before sending it to a customer. Find missing fields, review possible disclosures, and prepare a Korean follow-up note for the right team.

[Korean](README.md) · [Test evidence](verification/README.md) · [Rules](docs/rules.md) · [Security](SECURITY.md)

[Syft, Trivy, cdxgen and BomLens compared](experiments/generators/README.md) · One npm app yielded 70, 69, 68 and 68 component rows. All four inventories included the same 68 dependencies. See the [measured data](experiments/generators/results/summary.csv), [original outputs](experiments/generators/npm-inventories.zip) and [comparison script](experiments/generators/compare.mjs).

Version 0.2.0 reads Trivy’s CycloneDX 1.7 output and [distinguishes npm lockfile records from components](docs/rules.md#잠금-파일은-언제-제외하나요). All 10 original files now finish the default check with exit code 0, up from 4 in 0.1.1. Review supplier information and compare the inventory with the shipped build before sharing.

> If you used 0.1.0, **check your files again with 0.1.1 or later**. Some URLs containing credentials were missed. Review query tokens and other [detection limits](verification/security-audit.md) manually.

Try **GitHub 실측 표본 · Express** and switch from the default to the medical procurement example. The same 57 dependencies trigger two blocking rules in the latter profile. Nine entries lack license information and all 57 lack a supplier. These results describe one export and two example policies.

[Open the web checker](https://cheonan-agent.github.io/sbom-kr/) or [download the ZIP](https://github.com/cheonan-agent/sbom-kr/archive/refs/heads/main.zip) and open `dist/sbom-kr.html` offline in Chrome or Edge. Choose the Express sample or drop a local SPDX 2.3, CycloneDX 1.6 or CycloneDX 1.7 JSON file. GitHub Pages serves the app. The selected file stays in the browser. The UI and follow-up notes are in Korean.

```sh
node dist/cli.mjs demo
node dist/cli.mjs check fixtures/express.redacted.spdx.json --profile base --json
node dist/cli.mjs check contracts/inputs/supplier.cdx.json --profile skt-example --out new-report
```

The bundled CLI supports Node.js `^22.22.2 || ^24.14.1 || >=25.8.2`. A new output directory contains `report.json` and `request.md`. Existing directories are refused. Exit 0 means no blocking rules, 1 means at least one blocking finding, 2 means an input, execution, or output error. Human review may still be required after exit 0.

The three profiles are `base`, `skt-example` and `skai-2026`. The latter two illustrate selected requirements from a Korean supplier guide and a single commercial procurement document. This project is independent. It cannot certify compliance, prove binary completeness, or find all secrets or vulnerabilities.

To build from source, run `npm ci --ignore-scripts --no-audit --no-fund` followed by `npm test`. Run `npm run test:web` with Chrome or Edge installed. Set `CHROME_PATH` if necessary. Both suites check the ten original SBOMs across all three profiles and require `tar.exe` on Windows or `unzip` elsewhere. Run `npm run bench` for a synthetic 5,000-component benchmark.

Do not submit real customer data in issues. Use synthetic examples. Project code is licensed under [Apache-2.0](LICENSE). Bundled packageurl-js uses MIT. The test fixture derives from a public GitHub export marked CC0-1.0 with contact details replaced.
