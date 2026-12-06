"""
Turn a narrated story clip (src/audio/story/<name>.mp3) into the text the story page shows and
when each word is spoken, and store both in src/audio/storyVoices.js. The game then plays the clip
on that story page and types each word as the voice says it (see Forest.StoryVoices).

Clip names: start-lvl-<N> (the start of campaign level N) and end-lvl-<N> (its end, boss beaten).

Needs Python with miniaudio, numpy and faster-whisper (speech to text, runs offline). faster-whisper's
`av` dependency is only for reading audio files and may not build; it isn't needed here:
    python -m venv voicevenv
    voicevenv/Scripts/python -m pip install miniaudio numpy ctranslate2 tokenizers huggingface_hub tqdm
    voicevenv/Scripts/python -m pip install --no-deps faster-whisper

    voicevenv/Scripts/python tools/storyVoice.py src/audio/story/start-lvl-1.mp3 \
        --breaks 23.4,32.9 --fix "into hours=into ours"

  --breaks  times (seconds) where a new paragraph starts; left out: at every pause of --pause seconds
  --fix     "old=new" text corrections (each keeps the number of words, so the timings still fit)
  --model   Whisper model (default small.en)

Run it again after changing the clip: the clip's entry is replaced, other clips are kept.
"""
import argparse
import json
import os
import re
import sys
import types

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DATA_FILE = os.path.join(ROOT, 'src', 'audio', 'storyVoices.js')
SAMPLE_RATE = 16000

HEADER = """/**
 * Narrated story pages: for each clip in src/audio/story, the text the page shows (paragraphs) and
 * when each of its words is spoken ([start, end] seconds, one per word in order), so the page types
 * along with the voice. Made by tools/storyVoice.py: run it again after changing a clip.
 * Keys: start-<N> / end-<N> for the start / end of campaign level N.
 */
(function (Forest) {
  Forest.StoryVoices = """
FOOTER = """;
})(window.Forest);
"""


def transcribe(path, model_name):
    sys.modules.setdefault('av', types.ModuleType('av'))  # only used to decode files: samples are passed in
    import miniaudio
    import numpy as np
    from faster_whisper import WhisperModel
    decoded = miniaudio.decode_file(path, output_format=miniaudio.SampleFormat.FLOAT32, nchannels=1, sample_rate=SAMPLE_RATE)
    audio = np.frombuffer(decoded.samples, dtype=np.float32).copy()
    model = WhisperModel(model_name, device='cpu', compute_type='int8')
    segments, _ = model.transcribe(audio, language='en', word_timestamps=True, vad_filter=False, beam_size=5)
    return [(w.start, w.end, w.word.strip()) for s in segments for w in s.words if w.word.strip()]


def paragraphs_of(words, breaks, pause):
    # A break time starts its paragraph at the first word spoken from (just before) then on
    break_words = {next((i for i, w in enumerate(words) if w[0] >= b - 0.3), None) for b in breaks}
    paragraphs, current = [], []
    for index, (start, end, word) in enumerate(words):
        gap = start - words[index - 1][1] if index else 0
        is_break = index in break_words if breaks else gap >= pause
        if current and is_break:
            paragraphs.append(current)
            current = []
        current.append((start, end, word))
    if current:
        paragraphs.append(current)
    return paragraphs


def apply_fixes(text, fixes):
    for fix in fixes:
        old, new = fix.split('=', 1)
        if len(old.split()) != len(new.split()):
            sys.exit(f'--fix "{fix}" changes the number of words')
        text = text.replace(old, new)
    return text


def load_data():
    if not os.path.exists(DATA_FILE):
        return {}
    text = open(DATA_FILE, encoding='utf-8').read()
    match = re.search(r'Forest\.StoryVoices = (\{.*\});\s*\}\)\(window\.Forest\);', text, re.S)
    return json.loads(match.group(1)) if match else {}


def save_data(data):
    entries = []
    for key in sorted(data, key=lambda k: (k.split('-')[0] != 'start', int(k.split('-')[1]), k)):
        entry = data[key]
        lines = [f'      "src": {json.dumps(entry["src"])},', '      "paragraphs": [']
        lines.append(',\n'.join(f'        {json.dumps(p, ensure_ascii=False)}' for p in entry['paragraphs']))
        lines.append('      ],')
        lines.append('      "words": [')
        lines.append(',\n'.join('        ' + ','.join(json.dumps(w) for w in entry['words'][i:i + 8]) for i in range(0, len(entry['words']), 8)))
        lines.append('      ]')
        entries.append(f'    {json.dumps(key)}: {{\n' + '\n'.join(lines) + '\n    }')
    body = '{\n' + ',\n'.join(entries) + '\n  }'
    with open(DATA_FILE, 'w', encoding='utf-8', newline='\n') as file:
        file.write(HEADER + body + FOOTER)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('clip')
    parser.add_argument('--breaks', default='')
    parser.add_argument('--pause', type=float, default=0.9)
    parser.add_argument('--fix', action='append', default=[])
    parser.add_argument('--model', default='small.en')
    args = parser.parse_args()

    name = os.path.splitext(os.path.basename(args.clip))[0]
    match = re.fullmatch(r'(start|end)-lvl-(\d+)', name)
    if not match:
        sys.exit('Name the clip start-lvl-<N>.mp3 or end-lvl-<N>.mp3')
    key = f'{match.group(1)}-{match.group(2)}'
    src = os.path.relpath(os.path.abspath(args.clip), ROOT).replace(os.sep, '/')

    words = transcribe(args.clip, args.model)
    breaks = [float(b) for b in args.breaks.split(',') if b.strip()]
    paragraphs = []
    timings = []
    for group in paragraphs_of(words, breaks, args.pause):
        text = apply_fixes(' '.join(word for _, _, word in group), args.fix)
        if len(text.split()) != len(group):
            sys.exit('A fix changed the number of words')
        paragraphs.append(text)
        timings.extend([round(start, 2), round(end, 2)] for start, end, _ in group)

    data = load_data()
    data[key] = {'src': src, 'paragraphs': paragraphs, 'words': timings}
    save_data(data)
    print(f'{key}: {len(paragraphs)} paragraphs, {len(timings)} words -> {os.path.relpath(DATA_FILE, ROOT)}')
    for paragraph in paragraphs:
        print('\n' + paragraph)


if __name__ == '__main__':
    main()
