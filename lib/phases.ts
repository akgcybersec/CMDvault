// Kill-chain phase classification.
//
// A command's tags mix three different things: attack phase (Enumeration,
// Exploitation…), platform (Windows, Active Directory, Web…) and category
// (Utility). This derives a single, ordered *phase* so the vault can be grouped
// and sorted the way an engagement actually flows — recon → … → persistence,
// with the non-attack toolbox collected under Utility at the end.

export type PhaseKey = "recon" | "enumeration" | "exploitation" | "privesc" | "lateral" | "persistence" | "utility"

export interface PhaseMeta {
  key: PhaseKey
  label: string
  short: string
  color: string
  blurb: string
}

// Order = kill-chain order. Index is the rank used to pick the "most advanced"
// phase when a command carries several phase tags.
export const PHASES: PhaseMeta[] = [
  { key: "recon", label: "Recon", short: "RECON", color: "#38bdf8", blurb: "Discover hosts, domains and surface" },
  { key: "enumeration", label: "Enumeration", short: "ENUM", color: "#818cf8", blurb: "Probe services, shares and apps" },
  { key: "exploitation", label: "Exploitation", short: "EXPLOIT", color: "#fb7185", blurb: "Gain access: inject, crack, exploit" },
  { key: "privesc", label: "Privilege Escalation", short: "PRIVESC", color: "#fbbf24", blurb: "Escalate rights and abuse ACLs" },
  { key: "lateral", label: "Lateral Movement", short: "LATERAL", color: "#c084fc", blurb: "Pivot and move across the network" },
  { key: "persistence", label: "Persistence", short: "PERSIST", color: "#34d399", blurb: "Keep a foothold" },
  { key: "utility", label: "Utility", short: "UTIL", color: "#94a3b8", blurb: "Toolbox: not a kill-chain phase" },
]

const RANK: Record<PhaseKey, number> = Object.fromEntries(PHASES.map((p, i) => [p.key, i])) as Record<PhaseKey, number>
const META: Record<PhaseKey, PhaseMeta> = Object.fromEntries(PHASES.map((p) => [p.key, p])) as Record<PhaseKey, PhaseMeta>

export const phaseMeta = (key: PhaseKey): PhaseMeta => META[key]
export const phaseRank = (key: PhaseKey): number => RANK[key]

// Tag name (lowercased) → phase. Only genuine phase words; platforms are ignored.
const TAG_PHASE: [RegExp, PhaseKey][] = [
  [/privilege|privesc|priv esc|escalation/, "privesc"],
  [/lateral|pivot/, "lateral"],
  [/persistence|backdoor/, "persistence"],
  [/exploit|cracking|brute|reverse shell|buffer overflow|initial access/, "exploitation"],
  [/enumeration|enum|scanning|discovery|fingerprint/, "enumeration"],
  [/recon|osint|information gathering/, "recon"],
]

// Tool base name (lowercased) → phase. Strong signal for untagged commands and
// for correcting a discovery tool that was tagged as exploitation.
const TOOL_PHASE: Record<string, PhaseKey> = {
  // recon
  nmap: "recon", masscan: "recon", rustscan: "recon", subfinder: "recon", amass: "recon", assetfinder: "recon",
  gau: "recon", gauplus: "recon", waybackurls: "recon", httpx: "recon", dnsx: "recon", bbot: "recon",
  cloud_enum: "recon", katana: "recon", gospider: "recon", hakrawler: "recon", shodan: "recon", anew: "recon",
  // enumeration
  gobuster: "enumeration", dirsearch: "enumeration", feroxbuster: "enumeration", wfuzz: "enumeration", ffuf: "enumeration",
  dirb: "enumeration", nikto: "enumeration", smbclient: "enumeration", smbmap: "enumeration", smbcacls: "enumeration",
  rpcclient: "enumeration", enum4linux: "enumeration", "enum4linux-ng": "enumeration", ldapsearch: "enumeration",
  ldapdomaindump: "enumeration", kerbrute: "enumeration", wpscan: "enumeration", kubectl: "enumeration",
  snmpwalk: "enumeration", mysql: "enumeration", mitmproxy: "enumeration", mitmweb: "enumeration",
  linkfinder: "enumeration", x8: "enumeration", crackmapexec: "enumeration", nxc: "enumeration",
  netexec: "enumeration", netexec3: "enumeration", nuclei: "enumeration", arjun: "enumeration",
  "bloodhound-python": "enumeration", bloodhound: "enumeration",
  // exploitation
  sqlmap: "exploitation", hydra: "exploitation", medusa: "exploitation", msfvenom: "exploitation",
  msfconsole: "exploitation", searchsploit: "exploitation", dalfox: "exploitation", kxss: "exploitation",
  commix: "exploitation", coercer: "exploitation", petitpotam: "exploitation", bettercap: "exploitation",
  "ike-scan": "exploitation", john: "exploitation", hashcat: "exploitation", responder: "exploitation",
  ntlmrelayx: "exploitation",
  // privilege escalation
  certipy: "privesc", "certipy-ad": "privesc", bloodyad: "privesc", winpeas: "privesc", linpeas: "privesc",
  pspy: "privesc", "impacket-secretsdump": "privesc", "impacket-dacledit": "privesc", "impacket-owneredit": "privesc",
  "set-domainobjectowner": "privesc", "add-domainobjectacl": "privesc", "set-domainuserpassword": "privesc",
  "add-domaingroupmember": "privesc", "set-adcomputer": "privesc", "set-domainuserpassword ": "privesc",
  // lateral movement
  chisel: "lateral", "evil-winrm": "lateral", ligolo: "lateral", "ligolo-ng": "lateral", sshuttle: "lateral",
  socat: "lateral", xfreerdp: "lateral", proxychains4: "lateral",
  certutil: "utility", bitsadmin: "utility",
  "impacket-gettgt": "lateral", "impacket-getst": "lateral", "impacket-psexec": "lateral",
  "impacket-wmiexec": "lateral", "impacket-smbexec": "lateral",
}

// Tools that are unambiguously discovery, even when the author tagged the
// command "Exploitation" (e.g. a directory brute-force).
const DISCOVERY_TOOLS = new Set(["gobuster", "dirsearch", "feroxbuster", "wfuzz", "ffuf", "dirb", "subfinder", "httpx"])

const WRAPPERS = new Set(["sudo", "time", "nohup", "env", "proxychains", "proxychains4", "exec"])

function toolBase(command: string): string | null {
  const firstLine = command.split("\n").find((l) => l.trim()) ?? ""
  for (const word of firstLine.trim().split(/\s+/)) {
    if (!word || WRAPPERS.has(word) || /^\w+=/.test(word) || word.startsWith("-")) continue
    const base = word.replace(/^.*\//, "").toLowerCase()
    return base.startsWith("{{") ? null : base
  }
  return null
}

interface Classifiable {
  name?: string
  description?: string
  command: string
  tags?: { name: string }[]
}

export function classifyPhase(cmd: Classifiable): PhaseKey {
  // 1. Phases named by the command's own tags.
  const tagPhases = new Set<PhaseKey>()
  for (const t of cmd.tags ?? []) {
    const name = t.name.toLowerCase()
    for (const [re, phase] of TAG_PHASE) if (re.test(name)) tagPhases.add(phase)
  }

  const tool = toolBase(cmd.command)
  const toolPhase = tool ? TOOL_PHASE[tool] : undefined

  if (tagPhases.size > 0) {
    // Most-advanced phase the author tagged.
    let pick = [...tagPhases].reduce((a, b) => (RANK[b] > RANK[a] ? b : a))
    // …unless it's clearly a discovery tool mis-filed under exploitation.
    if (pick === "exploitation" && tool && DISCOVERY_TOOLS.has(tool)) pick = "enumeration"
    return pick
  }

  // 2. No phase tag: trust the tool.
  if (toolPhase) return toolPhase

  // 3. Last resort: keywords in the name + description.
  const text = `${cmd.name ?? ""} ${cmd.description ?? ""}`.toLowerCase()
  if (/privilege|privesc|escalat|dcsync|\bacl\b|owner|\bsudo\b|setuid|token impersonat/.test(text)) return "privesc"
  if (/lateral|pivot|tunnel|socks proxy|proxychain/.test(text)) return "lateral"
  if (/persist|backdoor|cron job|startup|authorized_keys|scheduled task/.test(text)) return "persistence"
  if (/exploit|payload|reverse shell|inject|overflow|bypass|\bxss\b|\bssrf\b|crack|brute/.test(text)) return "exploitation"
  if (/enum|scan|discover|spider|crawl|fuzz|\bshare\b|parameter/.test(text)) return "enumeration"
  if (/recon|subdomain|osint|whois|\bdns\b/.test(text)) return "recon"
  return "utility"
}
