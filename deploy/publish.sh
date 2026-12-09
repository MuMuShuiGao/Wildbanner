#!/usr/bin/env bash
set -euo pipefail

repo=$(git -C "$(dirname -- "$0")" rev-parse --show-toplevel)
revision=$(git -C "$repo" rev-parse --verify --end-of-options "${1:-HEAD}^{commit}")
destination=/var/www/wildbanner
release="$destination/releases/$revision"

sudo install -d -m 0755 "$destination/releases"
if [[ ! -d "$release" ]]; then
    staging=$(sudo mktemp -d "$destination/releases/.stage.XXXXXXXX")
    trap 'sudo rm -rf -- "$staging"' EXIT
    git -C "$repo" archive --format=tar "$revision" index.html assets src | sudo tar -xf - -C "$staging"
    sudo chmod 0755 "$staging"
    for file in index.html assets/field.jpg src/data.js src/game.css src/game.js; do
        sudo test -s "$staging/$file"
    done
    sudo mv -T -- "$staging" "$release"
    trap - EXIT
fi

link="$destination/.current.$$"
sudo ln -s -- "$release" "$link"
sudo mv -Tf -- "$link" "$destination/current"
printf 'Published Wildbanner %s\n' "$revision"
