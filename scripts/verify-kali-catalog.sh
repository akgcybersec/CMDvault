#!/usr/bin/env bash
# ponytail: scans PATH for binaries referenced in docs/COMMAND_CATALOG_PROPOSAL.md — not a full syntax/integration test.
set -uo pipefail

impacket_check() {
  local base="$1"
  command -v "$base" 2>/dev/null && return 0
  command -v "impacket-${base%.py}" 2>/dev/null && return 0
  command -v "${base%.py}" 2>/dev/null && return 0
  [[ -f "/usr/share/doc/python3-impacket/examples/${base}" ]] && return 0
  return 1
}

check() {
  local name="$1"
  if command -v "$name" >/dev/null 2>&1; then
    echo "OK   $name -> $(command -v "$name")"
    return 0
  fi
  echo "MISS $name"
  return 1
}

check_impacket() {
  local script="$1"
  if impacket_check "$script"; then
    echo "OK   $script (impacket)"
    return 0
  fi
  echo "MISS $script (impacket)"
  return 1
}

miss=0
echo "=== Host ==="
hostname
uname -a
echo

echo "=== NetExec / CME ==="
for t in nxc netexec crackmapexec; do check "$t" || ((miss++)); done
if command -v nxc >/dev/null 2>&1; then
  echo "--- nxc smb help (flags) ---"
    for flag in --shares --users -x -H; do
      if nxc smb --help 2>&1 | grep -q -- "$flag"; then echo "OK   nxc smb $flag"; else echo "WARN nxc smb: $flag"; fi
    done
    for flag in --kerberoasting --asreproast; do
      if nxc ldap --help 2>&1 | grep -q -- "$flag"; then echo "OK   nxc ldap $flag"; else echo "WARN nxc ldap: $flag"; fi
    done
fi
echo

echo "=== Recon ==="
for t in nmap masscan rustscan subfinder amass assetfinder dnsx httpx katana gospider hakrawler gau waybackurls whois dig fierce theHarvester shodan netdiscover arp-scan sslscan whatweb; do
  check "$t" || ((miss++))
done
command -v testssl.sh >/dev/null 2>&1 || command -v testssl >/dev/null 2>&1 || { echo "MISS testssl.sh"; ((miss++)); }
check bbot || ((miss++))
echo

echo "=== Enumeration (web / net) ==="
for t in enum4linux-ng smbclient smbmap rpcclient snmpwalk onesixtyone ike-scan gobuster feroxbuster ffuf dirsearch nikto wpscan nuclei arjun ldapsearch bloodhound-python kerbrute; do
  check "$t" || ((miss++))
done
echo

echo "=== Exploitation ==="
for t in sqlmap hydra medusa john hashcat searchsploit msfvenom msfconsole dalfox commix mitmproxy mitmweb bettercap responder; do
  check "$t" || ((miss++))
done
for s in GetNPUsers.py ntlmrelayx.py petitpotam.py; do check_impacket "$s" || ((miss++)); done
check certipy-ad 2>/dev/null || check certipy || ((miss++))
echo

echo "=== Privesc / AD tools ==="
check bloodyad || check bloodyAD || ((miss++))
for s in secretsdump.py dacledit.py owneredit.py; do check_impacket "$s" || ((miss++)); done
command -v linpeas.sh >/dev/null 2>&1 || [[ -f /usr/bin/linpeas.sh ]] || echo "WARN linpeas (often manual download — not packaged on all Kali spins)"
echo

echo "=== Lateral ==="
for t in evil-winrm chisel socat proxychains4 xfreerdp; do check "$t" || ((miss++)); done
command -v sshuttle >/dev/null 2>&1 || echo "WARN sshuttle (optional)"
command -v ligolo-ng >/dev/null 2>&1 || command -v ligolo >/dev/null 2>&1 || echo "WARN ligolo-ng (optional)"
for s in psexec.py wmiexec.py smbexec.py atexec.py dcomexec.py getTGT.py getST.py smbclient.py; do
  check_impacket "$s" || ((miss++))
done
echo

echo "=== Utility ==="
for t in nc curl wget scp base64 xxd tcpdump tshark ss jq python3; do check "$t" || ((miss++)); done
check impacket-smbserver 2>/dev/null || check_impacket "smbserver.py" || ((miss++))
echo

echo "=== Sample dry-run (no target) ==="
nmap --version 2>/dev/null | head -1 || true
sqlmap --version 2>/dev/null | head -1 || true
echo

echo "=== Summary ==="
echo "Missing required tools (count): $miss"
exit $((miss > 0 ? 1 : 0))