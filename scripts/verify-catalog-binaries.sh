#!/usr/bin/env bash
# Extract first token from each command in seed-catalog.json (on attacker) — run on Kali via stdin JSON list.
set -uo pipefail
miss=0
while IFS= read -r bin; do
  [[ -z "$bin" || "$bin" == null ]] && continue
  [[ "$bin" == "{{"* ]] && continue
  base="${bin##*/}"
  base="${base%.py}"
  ok=0
  command -v "$bin" >/dev/null 2>&1 && ok=1
  command -v "$base" >/dev/null 2>&1 && ok=1
  command -v "impacket-${base}" >/dev/null 2>&1 && ok=1
  [[ -f "/usr/share/doc/python3-impacket/examples/${bin}" ]] && ok=1
  if [[ $ok -eq 1 ]]; then echo "OK   $bin"
  else echo "MISS $bin"; ((miss++)); fi
done
echo "--- missing binaries: $miss ---"
exit $((miss > 0 ? 1 : 0))