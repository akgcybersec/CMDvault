#!/usr/bin/env bash
# Install CMDvault catalog tools missing on a typical Kali spin. Run on Kali: sudo bash install-missing-kali-tools.sh
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive
apt-get update -qq

APT_PKGS=(
  rustscan assetfinder dnsx katana gospider getallurls dalfox bettercap
  testssl.sh rlwrap sshuttle coercer evil-ssdp ligolo-ng bloodyad crackmapexec
  peass paramspider waybackpy golang-go
)

to_install=()
for p in "${APT_PKGS[@]}"; do
  if apt-cache show "$p" &>/dev/null; then to_install+=("$p"); else echo "SKIP apt (no package): $p"; fi
done

if ((${#to_install[@]})); then
  apt-get install -y --no-install-recommends "${to_install[@]}"
fi

# kerbrute (not in Kali repos)
if ! command -v kerbrute &>/dev/null; then
  arch=$(uname -m)
  case "$arch" in
    x86_64) karch=amd64 ;;
    aarch64) karch=arm64 ;;
    *) karch=amd64 ;;
  esac
  kb_ver=1.0.3
  curl -fsSL -o /usr/local/bin/kerbrute "https://github.com/ropnop/kerbrute/releases/download/v${kb_ver}/kerbrute_linux_${karch}"
  chmod +x /usr/local/bin/kerbrute
  echo "Installed kerbrute -> /usr/local/bin/kerbrute"
fi

# bbot (OSINT scanner)
if ! command -v bbot &>/dev/null; then
  pip3 install --break-system-packages -q bbot 2>/dev/null || pip3 install -q bbot
fi

# petitpotam + coercer often apt; fallback pip git
if ! command -v petitpotam.py &>/dev/null && [[ ! -x /usr/local/bin/petitpotam.py ]]; then
  pip3 install --break-system-packages -q git+https://github.com/topotam/PetitPotam.git 2>/dev/null || true
fi

# kiterunner (kr)
if ! command -v kr &>/dev/null; then
  kr_url=$(curl -fsSL https://api.github.com/repos/assetnote/kiterunner/releases/latest | grep browser_download_url | grep linux_amd64 | cut -d\" -f4 | head -1)
  if [[ -n "$kr_url" ]]; then
    tmp=$(mktemp -d)
    curl -fsSL -o "$tmp/kr.tgz" "$kr_url"
    tar -xzf "$tmp/kr.tgz" -C "$tmp"
    install -m 755 "$tmp"/kr /usr/local/bin/kr 2>/dev/null || install -m 755 "$(find "$tmp" -name kr -type f | head -1)" /usr/local/bin/kr
    rm -rf "$tmp"
  fi
fi

# waybackurls (Go) via install if missing
if ! command -v waybackurls &>/dev/null && command -v go &>/dev/null; then
  GOBIN=/usr/local/bin go install github.com/tomnomnom/waybackurls@latest
fi

# x8 hidden params
if ! command -v x8 &>/dev/null && command -v go &>/dev/null; then
  GOBIN=/usr/local/bin go install github.com/Sh1Yo/x8@latest 2>/dev/null || true
fi

# symlink gau if only getallurls package
if ! command -v gau &>/dev/null && command -v getallurls &>/dev/null; then
  ln -sf "$(command -v getallurls)" /usr/local/bin/gau
fi

# crackmapexec legacy name -> nxc already present
if ! command -v crackmapexec &>/dev/null && command -v nxc &>/dev/null; then
  ln -sf "$(command -v nxc)" /usr/local/bin/crackmapexec
fi

command -v linpeas.sh &>/dev/null || {
  for f in /usr/share/peass/linpeas/linpeas.sh /usr/bin/linpeas.sh; do
    [[ -f "$f" ]] && ln -sf "$f" /usr/local/bin/linpeas.sh && break
  done
}
ln -sf /usr/bin/bloodyad /usr/local/bin/bloodyAD 2>/dev/null || true
[[ -f /usr/lib/python3/dist-packages/nxc/modules/petitpotam.py ]] && {
  ln -sf /usr/lib/python3/dist-packages/nxc/modules/petitpotam.py /usr/local/bin/petitpotam.py
  chmod +x /usr/lib/python3/dist-packages/nxc/modules/petitpotam.py
}
command -v testssl &>/dev/null && ln -sf "$(command -v testssl)" /usr/local/bin/testssl.sh
command -v ligolo-agent &>/dev/null && ln -sf "$(command -v ligolo-agent)" /usr/local/bin/ligolo-ng
command -v coercer &>/dev/null && ln -sf "$(command -v coercer)" /usr/local/bin/coercer.py
env GOBIN=/usr/local/bin go install github.com/tomnomnom/waybackurls@latest

echo "=== quick which ==="
for t in rustscan kerbrute bbot gau waybackurls dnsx katana dalfox bloodyad crackmapexec petitpotam.py coercer kr x8 ligolo-ng testssl.sh; do
  command -v "$t" 2>/dev/null && echo "OK $t" || echo "MISS $t"
done