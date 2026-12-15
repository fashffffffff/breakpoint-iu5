#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="$SCRIPT_DIR/.env"

if ! grep -qE '^BOT_TOKEN=.+' "$ENV_FILE"; then
  echo "Сначала впишите токен от @BotFather в $ENV_FILE (BOT_TOKEN=...)"
  exit 1
fi

echo "Копирую бота на old-laptop:~/apps/breakpoint-bot..."
ssh old-laptop 'mkdir -p ~/apps/breakpoint-bot ~/.config/systemd/user'
scp "$SCRIPT_DIR/index.mjs" "$SCRIPT_DIR/package.json" old-laptop:~/apps/breakpoint-bot/
scp "$ENV_FILE" old-laptop:~/.config/breakpoint-bot.env
ssh old-laptop 'chmod 600 ~/.config/breakpoint-bot.env && ln -sf ~/.config/breakpoint-bot.env ~/apps/breakpoint-bot/.env'

ssh old-laptop 'cat > ~/.config/systemd/user/breakpoint-bot.service << "EOF"
[Unit]
Description=Breakpoint IU5 Telegram Mini App Bot
Requires=breakpoint-bot-proxy.service
After=network-online.target breakpoint-bot-proxy.service

[Service]
Type=simple
WorkingDirectory=%h/apps/breakpoint-bot
EnvironmentFile=%h/.config/breakpoint-bot.env
Environment="TELEGRAM_SOCKS_PROXY=127.0.0.1:18311"
ExecStart=/usr/bin/node %h/apps/breakpoint-bot/index.mjs
Restart=always
RestartSec=5
NoNewPrivileges=true

[Install]
WantedBy=default.target
EOF
systemctl --user daemon-reload
systemctl --user enable --now breakpoint-bot.service
systemctl --user --no-pager status breakpoint-bot.service | head -n 15'
