#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VENV_DIR="$REPO_DIR/.venv"
SERVICE_DIR="$HOME/.config/systemd/user"
SERVICE_FILE="$SERVICE_DIR/select-speak-tts.service"

if [ ! -d "$VENV_DIR" ]; then
  python3 -m venv "$VENV_DIR"
fi

"$VENV_DIR/bin/pip" install --quiet --upgrade pip
"$VENV_DIR/bin/pip" install --quiet -r "$REPO_DIR/requirements.txt"

mkdir -p "$SERVICE_DIR"
cat <<EOF > "$SERVICE_FILE"
[Unit]
Description=SelectSpeak Local Neural TTS Service
After=network-online.target

[Service]
Type=simple
ExecStart="$VENV_DIR/bin/python" "$REPO_DIR/server/tts_server.py" --host 127.0.0.1 --port 8787
Restart=on-failure
RestartSec=3

[Install]
WantedBy=default.target
EOF

systemctl --user daemon-reload
systemctl --user enable --now select-speak-tts.service
systemctl --user status --no-pager select-speak-tts.service | head -n 12
