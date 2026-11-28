#!/bin/bash
# Common environment for every Fablion V3 tool. Source it; do not execute it.
# Puts Homebrew Node 22 and the repo venv first on PATH, sets REMOTION_TMP, and fails fast.
ENV_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
ENV_ROOT=$(cd "$ENV_DIR/.." && pwd)
export NODE_HOME=/opt/homebrew/opt/node@22
export NODE="$NODE_HOME/bin/node"
export PY="$ENV_ROOT/.venv/bin/python"
export PATH="$NODE_HOME/bin:$ENV_ROOT/.venv/bin:$PATH"
export REMOTION_TMP="${REMOTION_TMP:-$ENV_ROOT/engine/.remotion-tmp}"
mkdir -p "$REMOTION_TMP"

# Local API keys (gitignored). Keys are provided as FABLION_<ID>_KEY environment variables.
if [ -f "$ENV_ROOT/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$ENV_ROOT/.env"
  set +a
fi

fail() { echo "env.sh: $*" >&2; exit 1; }

[ -x "$NODE" ] || fail "Node 22 not found at $NODE (run: brew install node@22)"
NODE_V=$("$NODE" -v 2>/dev/null) || fail "Node 22 at $NODE does not run"
case "$NODE_V" in
  v22.*) : ;;
  *) fail "Node 22.x required, got ${NODE_V:-unknown}" ;;
esac
[ -x "$PY" ] || fail "venv missing at $ENV_ROOT/.venv (run: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt)"
"$PY" -c "import numpy, scipy, PIL" 2>/dev/null || fail "venv is missing numpy, scipy or pillow (run: .venv/bin/pip install -r requirements.txt)"
export NODE PY
