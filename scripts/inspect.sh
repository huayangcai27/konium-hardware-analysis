#!/bin/sh
set -eu
case "$0" in */*) script_dir=${0%/*} ;; *) script_dir=. ;; esac
if command -v node >/dev/null 2>&1 && node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' 2>/dev/null; then
    exec node "$script_dir/inspect.mjs" "$@"
fi

umask 077
base=${KONIUM_SKILL_HOME:-"$HOME/.konium-hardware-analysis"}
case "$base" in /*) ;; *) echo 'KONIUM_SKILL_HOME must be an absolute path' >&2; exit 1;; esac
version=v24.24.0
case "$(uname -s)-$(uname -m)" in
    Linux-x86_64) platform=linux-x64; expected=dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937 ;;
    Linux-aarch64|Linux-arm64) platform=linux-arm64; expected=b6f6681e3560e4d61ffbcd6686e25640624276f4b6b28015647bbeee0fb9a5a8 ;;
    Darwin-x86_64) platform=darwin-x64; expected=584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272 ;;
    Darwin-arm64) platform=darwin-arm64; expected=a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14 ;;
    *) echo 'Unsupported platform. Provide Node.js 22+ on PATH.' >&2; exit 1 ;;
esac
digest() {
    if command -v sha256sum >/dev/null 2>&1; then
        sha256sum < "$1" | cut -d' ' -f1
    else
        shasum -a 256 < "$1" | cut -d' ' -f1
    fi
}
name=node-$version-$platform
dir=$base/$name
if [ ! -x "$dir/node" ] || [ ! -s "$dir/checksum" ] || [ "$(digest "$dir/node")" != "$(cat "$dir/checksum")" ]; then
    echo "Installing private Node.js $version ($platform)..." >&2
    mkdir -p "$dir"
    stage=$(mktemp -d "$dir/tmp.XXXXXXXX")
    trap 'rm -f "$stage/node.tar.gz" "$stage/node" "$stage/checksum"; rmdir "$stage"' EXIT
    curl -q -fsS --proto '=https' --retry 2 --connect-timeout 15 --max-time 240 --max-filesize 134217728 \
        -o "$stage/node.tar.gz" "https://nodejs.org/dist/$version/$name.tar.gz"
    [ "$(digest "$stage/node.tar.gz")" = "$expected" ] || { echo 'Node.js checksum mismatch' >&2; exit 1; }
    tar -xOzf "$stage/node.tar.gz" "$name/bin/node" > "$stage/node"
    chmod 700 "$stage/node"
    digest "$stage/node" > "$stage/checksum"
    [ "$(wc -c < "$stage/checksum")" -eq 65 ] || exit 1
    mv -f "$stage/node" "$dir/node"
    mv -f "$stage/checksum" "$dir/checksum"
    rm -f "$stage/node.tar.gz"
    rmdir "$stage"
    trap - EXIT
fi
exec "$dir/node" "$script_dir/inspect.mjs" "$@"
