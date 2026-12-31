#!/usr/bin/env bash
# Linux x86-64 with Docker, Node.js, npm, curl, jq and coreutils.
set -euo pipefail
[[ $# == 1 && ! -e $1 ]] || { echo 'Usage: bash run.sh NEW_OUTPUT_DIR' >&2; exit 2; }
base=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"
out=$(realpath "$1")
work=$(mktemp -d)
cd "$work"
for folder in cdx inputs/sbom-kr inputs/express-app; do
  mkdir -p "$folder"
  for file in package.json package-lock.json; do
    cp "$base/$folder/$file.in" "$folder/$file"
  done
done
sha256sum inputs/*/*.json cdx/*.json | tee "$out/inputs.sha256"
get_tool() {
  curl --proto '=https' --proto-redir '=https' -fsSL --retry 3 -o "$1.tgz" "$2"
  printf '%s  %s.tgz\n' "$3" "$1" | sha256sum -c -
  tar xzf "$1.tgz" "$1"
}
get_tool syft https://github.com/anchore/syft/releases/download/v1.58.0/syft_1.58.0_linux_amd64.tar.gz \
  8bf6b1b9f1cd0b9eaca595f8f4b45f5d2815850a5b0f78d31fac0023772d24e8
get_tool trivy https://github.com/aquasecurity/trivy/releases/download/v0.77.0/trivy_0.77.0_Linux-64bit.tar.gz \
  c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6
(cd cdx && npm ci --omit=optional --ignore-scripts --no-audit --no-fund)
export SYFT_CHECK_FOR_APP_UPDATE=false SYFT_JAVASCRIPT_SEARCH_REMOTE_LICENSES=false
export SYFT_JAVASCRIPT_INCLUDE_DEV_DEPENDENCIES=true
export FETCH_LICENSE=false CDXGEN_OFFLINE=true npm_config_offline=true
export TRIVY_DISABLE_TELEMETRY=true TRIVY_SKIP_VERSION_CHECK=true
{
  node --version
  npm --version
  ./syft version
  ./trivy --version
  node -p "'cdxgen ' + require('./cdx/node_modules/@cyclonedx/cdxgen/package.json').version"
} | tee "$out/versions.txt"
trivy_flags=(--offline-scan --skip-db-update --skip-java-db-update --skip-check-update
             --skip-version-check --skip-vex-repo-update --disable-telemetry --include-dev-deps)
for name in sbom-kr express-app; do
  input="inputs/$name"
  ./syft scan "dir:$input" -o "cyclonedx-json@1.6=$out/$name.syft.cdx.json"
  ./trivy fs "${trivy_flags[@]}" --format cyclonedx --output "$out/$name.trivy.cdx.json" "$input"
  ./trivy fs "${trivy_flags[@]}" --format spdx-json --output "$out/$name.trivy.spdx.json" "$input"
  (cd "$input" && node "$work/cdx/node_modules/@cyclonedx/cdxgen/bin/cdxgen.js" \
    -t js --no-install-deps --spec-version 1.6 -o "$out/$name.cdxgen.cdx.json" .)
done
for name in sbom-kr express-app; do
  TRIVY_INCLUDE_DEV_DEPS=true bash "$base/run-bomlens.sh" "inputs/$name" "$out/$name.bomlens.cdx.json"
done
sha256sum --check "$out/inputs.sha256"
cd "$out"
for bom in *.json; do
  echo "$bom"
  jq -e '(.components // .packages) | length | select(. > 0)' "$bom"
done
sha256sum -- *.json > outputs.sha256
