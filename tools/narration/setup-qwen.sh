#!/usr/bin/env bash
# One-command setup of the qwen-clone narration engine (Linux, python3.12, NVIDIA driver installed).
#   bash tools/narration/setup-qwen.sh [--cpu | --cu121] [VENV_DIR]
# VENV_DIR default ~/.venvs/coauthor-narration (outside every repo). Re-running is safe.
# Then: source VENV_DIR/bin/activate; python tools/narration/build-narration.py --try quill
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FLAVOR=cu126
VENV="$HOME/.venvs/coauthor-narration"
for a in "$@"; do
  case "$a" in
    --cpu) FLAVOR=cpu ;;
    --cu121) FLAVOR=cu121 ;;
    -h|--help) sed -n 2,5p "$0"; exit 0 ;;
    *) VENV="$a" ;;
  esac
done
case "$FLAVOR" in
  cu126) TORCH="torch==2.11.0 torchaudio==2.11.0" ;;
  cu121) TORCH="torch==2.5.1 torchaudio==2.5.1" ;;
  cpu)   TORCH="torch==2.11.0 torchaudio==2.11.0" ;;
esac
PY=python3.12; command -v $PY >/dev/null || PY=python3
command -v node >/dev/null || { echo "node is missing (beats.mjs needs it): sudo apt install nodejs"; exit 1; }
command -v ffmpeg >/dev/null || echo "note: no system ffmpeg; using the imageio-ffmpeg copy (has rubberband). sudo apt install ffmpeg also works."
if [ "$FLAVOR" != cpu ]; then
  command -v nvidia-smi >/dev/null && nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv,noheader || echo "warning: nvidia-smi not found"
fi
if [ ! -x "$VENV/bin/pip" ]; then
  if ! $PY -m venv "$VENV" >/dev/null 2>&1; then
    # no python3-venv/ensurepip (sudo apt install python3.12-venv fixes that): venv without pip, then get-pip
    $PY -m venv --without-pip "$VENV"
    curl -fsSL https://bootstrap.pypa.io/get-pip.py -o "$VENV/get-pip.py"
    "$VENV/bin/python" "$VENV/get-pip.py" -q
  fi
fi
"$VENV/bin/python" -m pip install -q --upgrade pip
echo "installing $TORCH ($FLAVOR)"
"$VENV/bin/pip" install -q $TORCH --index-url "https://download.pytorch.org/whl/$FLAVOR"
"$VENV/bin/pip" install -q -r "$HERE/requirements-qwen.txt"
# keep the torch build chosen above (requirements must not swap it for a PyPI build)
"$VENV/bin/pip" install -q $TORCH --index-url "https://download.pytorch.org/whl/$FLAVOR"
"$VENV/bin/python" - "$FLAVOR" <<'EOF'
import sys, torch
flavor = sys.argv[1]
print("torch", torch.__version__, "cuda", torch.version.cuda, "available", torch.cuda.is_available())
if flavor != "cpu":
    if not torch.cuda.is_available():
        sys.exit("FAIL: torch sees no GPU. Check nvidia-smi; with an old driver re-run with --cu121.")
    print("GPU", torch.cuda.get_device_name(0), "arch", torch.cuda.get_device_capability(0), "built for", torch.cuda.get_arch_list())
    cap = "sm_%d%d" % torch.cuda.get_device_capability(0)
    if cap not in torch.cuda.get_arch_list():
        sys.exit(f"FAIL: this torch build has no {cap} kernels; re-run with --cu121")
    x = torch.randn(512, 512, device="cuda")
    y = (x @ x).float()
    if not torch.isfinite(y).all():
        sys.exit("FAIL: GPU matmul gave NaN/inf")
    print("GPU float32 self-test OK")
EOF
echo "fetching models once (Qwen 0.6B Base ~2.4 GB, wav2vec2 aligner ~0.4 GB, whisper small.en ~0.5 GB)"
"$VENV/bin/python" "$HERE/build-narration.py" --prefetch --device "$([ "$FLAVOR" = cpu ] && echo cpu || echo cuda)"
echo "OK. Next: source $VENV/bin/activate; python tools/narration/build-narration.py --try quill"
