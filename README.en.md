# sbom-kr

Check one SBOM against **four profiles, including CISA 2026**. Compare the findings and generate a Korean follow-up note for each team. Your file stays on your device.

[**Open the web demo**](https://cheonan-agent.github.io/sbom-kr/) · [v0.4.1 release](https://github.com/cheonan-agent/sbom-kr/releases/tag/v0.4.1) · [Offline ZIP](https://github.com/cheonan-agent/sbom-kr/releases/download/v0.4.1/sbom-kr-0.4.1.zip) · [한국어](README.md)

## Try it in 30 seconds

1. [Open the checker](https://cheonan-agent.github.io/sbom-kr/). It loads the **납품용** (delivery) sample automatically. No installation or file needed.
2. Select **CISA 2026**. Look for `CMP-06` (producer). Two entries have no producer and one lists only a supplier.
3. Click **기준별 비교** (Compare profiles) and check **차이만 보기** (Differences only). In `CMP-04`, only **의료기기 입찰 예시** (medical procurement) marks the missing supplier as **필수 보완** (blocking).

Click **검토 3건** (3 to review) in the `CMP-06` row to see where to add the producer details. [View the comparison](verification/comparison.png)

### Install the CLI without signing in to GitHub

These commands install v0.4.1 globally and run the same sample. You need npm and Node.js `^22.22.2 || ^24.14.1 || >=25.8.2`.

```sh
npm install -g --ignore-scripts https://github.com/cheonan-agent/sbom-kr/releases/download/v0.4.1/sbom-kr-cli-0.4.1.tgz
sbom-kr demo --profile cisa-2026
sbom-kr demo --compare
```

The CISA check exits with `0`. **Exit code `1` is expected for the comparison** because the medical procurement example requires a supplier for every component. [Read the results](#cisa-2026-and-profile-comparison)

**We do not publish sbom-kr on npmjs.com.** A package with this name there is not ours. Install from the URL above, and do not run `npx sbom-kr` or `npm install sbom-kr`.

### Check your own file

Drop an SPDX 2.3 or CycloneDX 1.5, 1.6 or 1.7 JSON file into the checker, or replace `sbom.json` with your local file path. CycloneDX 1.5, which npm’s built-in `npm sbom --sbom-format cyclonedx` writes, needs sbom-kr 0.4.0 or later.

```sh
sbom-kr check sbom.json --profile cisa-2026
sbom-kr compare sbom.json --out review-01
```

The second command writes a table (`comparison.md`) and all four reports (`comparison.json`) to a new directory. Add `--out review-02` to a single check to save `report.json` and a Korean follow-up note (`request.md`). Use a new directory name each time.

For offline use, extract the [v0.4.1 ZIP](https://github.com/cheonan-agent/sbom-kr/releases/download/v0.4.1/sbom-kr-0.4.1.zip) and open `dist/sbom-kr.html` in Chrome or Edge. You can also run the bundled CLI from the extracted directory.

```sh
node dist/cli.mjs check fixtures/express.redacted.spdx.json --profile cisa-2026
node dist/cli.mjs compare fixtures/express.redacted.spdx.json --out review-express
```

> If you used 0.4.0 or earlier, **check your files again with 0.4.1 or later**. Earlier versions miss some forms of credentials. No check finds every secret, so also review the original file and the [detection limits](docs/rules.md#shr-01--shr-02--shr-03).

## What changes with the profile?

Try **GitHub 실측 표본 · Express** and switch from the default to the medical procurement example. The same 57 dependencies trigger two blocking rules in the latter profile. Nine entries lack license information and all 57 lack a supplier. These results describe one export and two example policies.

The default profile is `base`. The `skt-example` and `skai-2026` profiles illustrate selected requirements from a Korean supplier guide and one commercial procurement document. The `cisa-2026` profile checks selected fields from the CISA guidance.

## CISA 2026 and profile comparison

A supplier can distribute software made by someone else. Run `sbom-kr demo --compare` to see how each profile treats the supplier and producer in the [delivery sample](contracts/inputs/supplier.cdx.json).

| Sample result | Default | SKT supplier | Medical procurement | CISA 2026 |
|---|---|---|---|---|
| `CMP-04` Supplier | Review 1 | Review 1 | Block 1 | Not applied |
| `CMP-06` Producer | Not applied | Not applied | Not applied | Review 3 |
| Exit code | 0 | 0 | 1 | 0 |

“Not applied” means the profile skips the rule. CISA 2026 checks the producer of the product and both components. One component lists only a supplier, so you need to confirm who produced it.

In the web checker, open an individual report and choose **보완 요청서** (Follow-up note) → **전달 대상** (Recipient) → **공급사** (Supplier) to preview the Korean message and field locations.

![Delivery sample with differences between the four profiles highlighted](verification/comparison.png)

`compare` and `check <file> --compare` are equivalent. Add `--json` for JSON on stdout. Comparison mode rejects `--profile`. Exit `0` means no blocking findings, `1` means at least one profile blocked the file, and `2` means an input, execution or output error. Warnings can remain after exit `0`.

The unofficial [CISA 2026 v2.1 field mapping](docs/cisa-2026.md) covers 17 data fields. The checker looks for evidence of producers, identifiers such as PURLs and CPEs, authorship, generation context, revision numbers and dependencies. Signatures require manual review. The tool cannot verify signatures or certify compliance.

## Install from GitHub Packages

If your team uses [GitHub Packages](https://github.com/cheonan-agent/sbom-kr/pkgs/npm/sbom-kr), [authenticate to the npm registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry) with package read access, then run this command.

```sh
npm install -g --ignore-scripts --registry=https://npm.pkg.github.com @cheonan-agent/sbom-kr@0.4.1
```

[Windows and Linux installation tests for v0.4.1](https://github.com/cheonan-agent/sbom-kr/actions/runs/53257648691)

## Generator comparison and development

[Syft, Trivy, cdxgen and BomLens compared](experiments/generators/README.md) · One npm app yielded 70, 69, 68 and 68 component rows. All four inventories included the same 68 dependencies. See the [measured data](experiments/generators/results/summary.csv), [original outputs](experiments/generators/npm-inventories.zip) and [comparison script](experiments/generators/compare.mjs).

[SPDX document subjects](experiments/spdx-roots/README.md) · We encoded the same product four ways and checked whether sbom-kr kept the same reports and lib4sbom preserved the document-to-product relationship.

[CycloneDX service tools](experiments/cyclonedx-tools/README.md) · We changed only the generator metadata in eight files and checked how lib4sbom reads the inventory and when sbom-kr flags the author for review.

sbom-kr reads Trivy’s CycloneDX 1.7 output and [keeps the file records of Syft and Trivy, such as lockfiles, manifests and binaries, out of the component count](docs/rules.md#잠금-파일은-언제-제외하나요). In v0.3.0, all 10 original files finish the default check with exit code 0, up from 4 in 0.1.1. Review supplier information and compare the inventory with the shipped build before sharing.

[Test evidence](verification/README.md) · [Rules](docs/rules.md) · [Security](SECURITY.md) · [v0.4.1 checksums](https://github.com/cheonan-agent/sbom-kr/releases/download/v0.4.1/SHA256SUMS)

After installing dependencies, run `npm test` to typecheck, build and run the Node tests. Run `npm run test:web` with Chrome or Edge installed. Set `CHROME_PATH` if necessary. Both suites check the ten original SBOMs across all four profiles and require `tar.exe` on Windows or `unzip` elsewhere. See the [regression results CSV](experiments/generators/results/checks-0.3.1.csv). Run `npm run bench` for a synthetic 5,000-component benchmark.

Do not submit real customer data in issues. Use synthetic examples. Project code is licensed under [Apache-2.0](LICENSE). Bundled packageurl-js uses MIT. The test fixture derives from a public GitHub export marked CC0-1.0 with contact details replaced.
