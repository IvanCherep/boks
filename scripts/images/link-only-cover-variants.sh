#!/bin/bash
# One-off: card copies (cover.s.webp, cover.t.webp) for every link-only Series folder.
# Run on the laptop; it never writes to the server itself.
#   1. copy the covers down:  bash scripts/images/link-only-cover-variants.sh pull <local-dir>
#   2. make the copies:       bash scripts/images/link-only-cover-variants.sh make <local-dir>
#   3. it prints the upload command; check it, then run it by hand.
# Folders without copies keep working meanwhile: the app answers cover.s.webp with cover.webp.
set -euo pipefail
cd "$(dirname "$0")/../.."
HOST=${BOKS_HOST:-boks-app}
step=${1:-}; dir=${2:-}
[ -n "$step" ] && [ -n "$dir" ] || { echo "usage: $0 pull|make <local-dir>" >&2; exit 2; }
case "$step" in
  pull)
    mkdir -p "$dir"
    rsync -a --include='*/' --include='cover.webp' --exclude='*' "$HOST:/opt/boks/link-only/" "$dir/"
    echo "covers: $(find "$dir" -name cover.webp | wc -l | tr -d ' ')" ;;
  make)
    find "$dir" -name cover.webp -exec dirname {} \; | sort | xargs node scripts/images/cover-variants.mjs
    echo "upload (only the new copies, nothing deleted):"
    echo "  rsync -a --include='*/' --include='cover.[st].webp' --exclude='*' \"$dir/\" $HOST:/opt/boks/link-only/" ;;
  *) echo "unknown step $step" >&2; exit 2 ;;
esac
