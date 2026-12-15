#!/usr/bin/env sh
# OpenSkydive One-Line Installer for macOS & Linux
# Usage: curl -fsSL https://aryamthecodebreaker.github.io/openskydive/install.sh | sh

set -eu

REPO_URL="https://github.com/aryamthecodebreaker/openskydive.git"
INSTALL_ROOT="$HOME/.openskydive"
APP_DIR="$INSTALL_ROOT/repo"
BIN_DIR="$HOME/.local/bin"

printf "\n  OpenSkydive Installer (%s)\n" "$(uname -s)"
printf "  Open-source real-time AI desktop interface\n"
printf "  ------------------------------------------\n"

need_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    printf "  [!] Missing required dependency: %s\n" "$1" >&2
    printf "      Please install %s and re-run this installer.\n" "$1" >&2
    exit 1
  fi
}

need_cmd git
need_cmd node

if ! command -v pnpm >/dev/null 2>&1; then
  printf "  [>] Installing pnpm...\n"
  npm install -g pnpm
fi

if [ "$(uname -s)" = "Linux" ] && ! command -v xdotool >/dev/null 2>&1; then
  printf "  [!] Note: Install 'xdotool' for Linux mouse/keyboard control (e.g. sudo apt install xdotool).\n"
fi

mkdir -p "$INSTALL_ROOT" "$BIN_DIR"

if [ -d "$APP_DIR/.git" ]; then
  printf "  [>] Updating existing OpenSkydive checkout...\n"
  git -C "$APP_DIR" pull --ff-only
else
  printf "  [>] Cloning OpenSkydive...\n"
  git clone --depth 1 "$REPO_URL" "$APP_DIR"
fi

printf "  [>] Installing dependencies...\n"
(
  cd "$APP_DIR"
  pnpm install --frozen-lockfile 2>/dev/null || pnpm install
  printf "  [>] Building OpenSkydive desktop app...\n"
  pnpm build:desktop
)

SHIM="$BIN_DIR/openskydive"
cat > "$SHIM" <<EOF
#!/usr/bin/env sh
exec node "$APP_DIR/apps/desktop/bin/openskydive.js" "\$@"
EOF
chmod +x "$SHIM"

case ":$PATH:" in
  *":$BIN_DIR:"*) ;;
  *)
    printf "\n  [!] Add %s to your PATH:\n" "$BIN_DIR"
    printf "      export PATH=\"\$HOME/.local/bin:\$PATH\"\n"
    ;;
esac

printf "\n  [OK] OpenSkydive is installed!\n\n"
printf "  Quick start:\n"
printf "    openskydive setup     # Configure Gemini, OpenAI, Claude, or local Ollama\n"
printf "    openskydive           # Launch HUD + click-through screen overlay\n"
printf "    openskydive guide     # Launch in safe Guide Mode (annotations only)\n"
printf "    openskydive doctor    # Verify permissions & hardware\n\n"

node "$APP_DIR/apps/desktop/bin/openskydive.js" doctor
