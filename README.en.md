# sbom-kr

Check an SBOM for missing fields and sensitive data before sending it to a customer. Generate a Korean follow-up note for each team. Your file stays on your device.

[**Try the v0.3.0 web demo**](https://cheonan-agent.github.io/sbom-kr/) · [**v0.2.0 release**](https://github.com/cheonan-agent/sbom-kr/releases/tag/v0.2.0) · [v0.2.0 offline ZIP](https://github.com/cheonan-agent/sbom-kr/releases/download/v0.2.0/sbom-kr-0.2.0.zip) · [한국어](README.md)

[Check against CISA 2026 and compare profiles](#cisa-2026-and-profile-comparison)

## Try it in 30 seconds

1. [Open the checker](https://cheonan-agent.github.io/sbom-kr/). It runs the built-in **납품용** sample automatically. You don't need an SBOM.
2. Select **의료기기 입찰 예시** (medical procurement example). One missing supplier changes from a warning to a blocking finding.
3. Open **보완 요청서** and select **공급사** under **전달 대상** to preview the Korean note for the supplier.

### Install the CLI without signing in to GitHub

With npm and Node.js `^22.22.2 || ^24.14.1 || >=25.8.2`, run both lines to install v0.2.0 globally and check the same sample with the default profile.

```sh
npm install -g --ignore-scripts https://github.com/cheonan-agent/sbom-kr/releases/download/v0.2.0/sbom-kr-cli-0.2.0.tgz
sbom-kr demo
```

Look for `CMP-04` at `/components/1/supplier`. The second component has no supplier information.

### Check your own file

Drop an SPDX 2.3 or CycloneDX 1.6 or 1.7 JSON file into the checker, or replace `sbom.json` with your local file path.

```sh
sbom-kr check sbom.json
```

Add `--out review-01` to write `report.json` and `request.md` to a new directory. Existing directories are refused. Exit 0 means no blocking rules, 1 means at least one blocking finding, 2 means an input, execution, or output error. Human review may still be required after exit 0.

For offline use, extract the [main ZIP](https://github.com/cheonan-agent/sbom-kr/archive/refs/heads/main.zip) or the [v0.2.0 release ZIP](https://github.com/cheonan-agent/sbom-kr/releases/download/v0.2.0/sbom-kr-0.2.0.zip) and open `dist/sbom-kr.html` in Chrome or Edge. The following examples run from the root of the extracted ZIP or the repository.

```sh
node dist/cli.mjs check fixtures/express.redacted.spdx.json --profile base --json
node dist/cli.mjs check contracts/inputs/supplier.cdx.json --profile skt-example --out new-report
```

> If you used 0.1.0, **check your files again with 0.1.1 or later**. Some URLs containing credentials were missed. Review query tokens and other [detection limits](verification/security-audit.md) manually.

## What changes with the profile?

Try **GitHub 실측 표본 · Express** and switch from the default to the medical procurement example. The same 57 dependencies trigger two blocking rules in the latter profile. Nine entries lack license information and all 57 lack a supplier. These results describe one export and two example policies.

The stable release includes `base`, `skt-example` and `skai-2026`. The latter two illustrate selected requirements from a Korean supplier guide and a single commercial procurement document. This project is independent. It cannot certify compliance, prove binary completeness, or find all secrets or vulnerabilities.

## CISA 2026 and profile comparison

Select **CISA 2026** in the [web checker](https://cheonan-agent.github.io/sbom-kr/) to review producers, authorship and other fields. Select **기준별 비교** to compare all four profiles on the same file.

GitHub Pages and `main` use **v0.3.0**. The installation command above installs v0.2.0. To use the comparison CLI, extract the [main ZIP](https://github.com/cheonan-agent/sbom-kr/archive/refs/heads/main.zip) and run the bundled CLI from its root.

```sh
node dist/cli.mjs demo --compare
```

The missing supplier (`CMP-04`) triggers one warning under `base` and `skt-example` and one blocking finding under `skai-2026`. The CISA profile skips that rule and flags the producer (`CMP-06`) for review on the product and both components.

- **Web** — Select **기준별 비교 → 차이만 보기** to see only differences. Select a finding count to inspect the details. [Preview the comparison](verification/comparison.png)
- **CLI** — Exit `0` means no profile blocked the file. Exit `1` means at least one did. Exit `2` means an input, execution or output error. The demo returns `1` because of the procurement example.

Check the Express fixture with CISA alone, then save a four-profile comparison in a new directory.

```sh
node dist/cli.mjs check fixtures/express.redacted.spdx.json --profile cisa-2026
node dist/cli.mjs compare fixtures/express.redacted.spdx.json --out review-express
```

`compare` and `check <file> --compare` are equivalent. Use `--out` to save `comparison.json` and `comparison.md` or `--json` for JSON on stdout. Comparison mode rejects `--profile`.

The unofficial [CISA 2026 v2.1 field mapping](docs/cisa-2026.md) covers 17 data fields. The checker looks for evidence of producers, identifiers such as PURLs and CPEs, authorship, generation context, revision numbers and dependencies. Signatures require manual review. The tool cannot verify signatures or certify compliance.

## Generator comparison and development

[Syft, Trivy, cdxgen and BomLens compared](experiments/generators/README.md) · One npm app yielded 70, 69, 68 and 68 component rows. All four inventories included the same 68 dependencies. See the [measured data](experiments/generators/results/summary.csv), [original outputs](experiments/generators/npm-inventories.zip) and [comparison script](experiments/generators/compare.mjs).

Version 0.2.0 reads Trivy’s CycloneDX 1.7 output and [distinguishes npm lockfile records from components](docs/rules.md#잠금-파일은-언제-제외하나요). All 10 original files now finish the default check with exit code 0, up from 4 in 0.1.1. Review supplier information and compare the inventory with the shipped build before sharing.

[Test evidence](verification/README.md) · [Rules](docs/rules.md) · [Security](SECURITY.md) · [v0.2.0 checksums](https://github.com/cheonan-agent/sbom-kr/releases/download/v0.2.0/SHA256SUMS)

After installing dependencies, run `npm test` to typecheck, build and run the Node tests. Run `npm run test:web` with Chrome or Edge installed. Set `CHROME_PATH` if necessary. Both suites in v0.3.0 check the ten original SBOMs across all four profiles and require `tar.exe` on Windows or `unzip` elsewhere. See the [regression results CSV](experiments/generators/results/checks-0.3.0.csv). Run `npm run bench` for a synthetic 5,000-component benchmark.

Do not submit real customer data in issues. Use synthetic examples. Project code is licensed under [Apache-2.0](LICENSE). Bundled packageurl-js uses MIT. The test fixture derives from a public GitHub export marked CC0-1.0 with contact details replaced.
