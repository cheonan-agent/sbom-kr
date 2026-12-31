#!/usr/bin/env bash
# Linux + Docker + jq. Run the stock BomLens 1.19.6 image entrypoint, not a
# web service. Only the two benchmark manifests are exposed to the scanner.
set -euo pipefail
[[ $# == 2 ]] || { echo 'Usage: run-bomlens.sh INPUT_DIR OUTPUT.json' >&2; exit 2; }
input=$(realpath -e "$1")
output=$(realpath -m "$2")
[[ ! -e "$output" ]] || { echo 'Choose a new output file' >&2; exit 2; }
tmp=$(mktemp -d)
mkdir "$tmp/src" "$tmp/out"
for file in package.json package-lock.json; do
  [[ -f "$input/$file" && ! -L "$input/$file" ]]
  cp -- "$input/$file" "$tmp/src/$file"
done
name=$(jq -er '.name | strings | select(test("^[A-Za-z0-9.-]+$"))' "$tmp/src/package.json")
version=$(jq -er '.version | strings | select(test("^[A-Za-z0-9.-]+$"))' "$tmp/src/package.json")
image=ghcr.io/sktelecom/bomlens@sha256:dcb21a0871d8fcb16eae9a0eccfaa6e419a4a509abf1b879398fc4cd79df8663
dev=${TRIVY_INCLUDE_DEV_DEPS:-true}
[[ $dev == true || $dev == false ]]
printf 'BomLens 1.19.6 | %s %s | static lockfile | include dev: %s\n' "$name" "$version" "$dev"
docker image inspect "$image" >/dev/null 2>&1 || docker pull --quiet "$image"
docker run --rm --pull never --network none --user "$(id -u):$(id -g)" \
  --cap-drop ALL --security-opt no-new-privileges \
  -v "$tmp/src:/src:ro" -v "$tmp/out:/host-output" -w /host-output \
  -e HOME=/tmp -e MODE=SOURCE -e SOURCE_ROOT=/src -e HOST_OUTPUT_DIR=/host-output \
  -e PROJECT_NAME="$name" -e PROJECT_VERSION="$version" -e DETECTION=static \
  -e CYCLONEDX_SPEC_VERSION=1.6 -e UPLOAD_ENABLED=false -e GENERATE_SECURITY=false \
  -e SECURITY_ENRICH=false -e FETCH_LICENSE=false -e LICENSE_REGISTRY=false \
  -e BOMLENS_INCLUDE_DEV_DEPENDENCIES="$dev" -e TRIVY_INCLUDE_DEV_DEPS="$dev" \
  -e TRIVY_SKIP_VERSION_CHECK=true -e TRIVY_DISABLE_TELEMETRY=true \
  -e TRIVY_SKIP_DB_UPDATE=true -e TRIVY_SKIP_JAVA_DB_UPDATE=true -e TRIVY_SKIP_CHECK_UPDATE=true \
  "$image"
bom="$tmp/out/${name}_${version}_bom.json"
# Reject fallback to a different generator if the static scan failed.
jq -e '.bomFormat == "CycloneDX" and .specVersion == "1.6"
  and (.components | length > 0)
  and any(.metadata.properties[]?; .name == "bomlens:detection" and .value == "static")' "$bom" >/dev/null
mkdir -p "$(dirname "$output")"
cp -- "$bom" "$output"
jq '{bomFormat,specVersion,count:(.components|length),warnings:[.metadata.properties[]?|select(.name=="bomlens:pipeline-step-failed")]}' "$output"
sha256sum "$output"
