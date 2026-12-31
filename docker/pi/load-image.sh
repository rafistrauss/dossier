#!/usr/bin/env bash
set -euo pipefail
revision=$(git rev-parse HEAD)
base="https://github.com/rafistrauss/dossier/releases/download/pi-$revision"
image="dossier:pi-$revision"
# /tmp is RAM-backed on the Pi. Keep the archive on disk.
tmp=$(mktemp -d /var/tmp/dossier.XXXXXXXX)
trap 'rm -f -- "$tmp/SHA256SUMS" "$tmp/dossier-arm64.tar.gz"; rmdir "$tmp"' EXIT
cd "$tmp"
curl -fsSL --retry 2 --max-time 30 "$base/SHA256SUMS" -o SHA256SUMS
sum=$(cat SHA256SUMS)
[[ $sum =~ ^[a-f0-9]{64}"  dossier-arm64.tar.gz"$ ]]
curl -fsSL --retry 2 --max-time 900 "$base/dossier-arm64.tar.gz" -o dossier-arm64.tar.gz
sha256sum --check SHA256SUMS
docker load -i dossier-arm64.tar.gz
[[ $(docker image inspect -f '{{.Os}}/{{.Architecture}} {{index .Config.Labels "org.opencontainers.image.revision"}}' "$image") == "linux/arm64 $revision" ]]
docker tag "$image" dossier:pi-integration
