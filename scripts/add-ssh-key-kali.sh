#!/usr/bin/env bash
# One-time: install Mac id_rsa.pub on Kali (prompts for password).
set -euo pipefail
ssh-copy-id -i "${HOME}/.ssh/id_rsa.pub" kali.local
echo "Try: ssh kali.local pwd"