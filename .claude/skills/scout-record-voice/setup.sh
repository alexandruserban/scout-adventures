#!/bin/bash
# Usage (Git Bash): .claude/skills/scout-record-voice/setup.sh <folder outside the repo>
# Makes the Python environment voices.py runs in, as <folder>/Scripts/python. About a minute; the
# speech model (500 MB) is downloaded on first use and kept in the user's Hugging Face cache.
set -e
[ -n "$1" ] || { echo "usage: setup.sh <folder outside the repo>"; exit 1; }
[ -x "$1/Scripts/python.exe" ] || "$LOCALAPPDATA/Python/bin/python.exe" -m venv "$1"
# tokenizers 1.x has another API than faster-whisper expects; `av` isn't needed (voices.py stubs it)
"$1/Scripts/python" -m pip install -q --only-binary :all: miniaudio numpy ctranslate2 "tokenizers<1" huggingface_hub tqdm lameenc
"$1/Scripts/python" -m pip install -q --only-binary :all: --no-deps faster-whisper
"$1/Scripts/python" -c "import miniaudio, numpy, ctranslate2, tokenizers, lameenc; print('ready')"
