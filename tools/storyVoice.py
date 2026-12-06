"""
Narrated story pages, from each level's assets folder (src/levels/level-<N>/):
    start.md + start.mp3   the start of campaign level N: the text the page shows, and the voice reading it
    end.md   + end.mp3     the end of the level (boss beaten)

The .md is the text as it should appear (blank lines between paragraphs; *italics* and **bold** marks
are dropped, the words kept). This tool listens to the .mp3, works out when each word of the .md is
spoken, and stores the text and those timings in src/audio/storyVoices.js, which the game reads (it
can't load .md files itself). Run it again after changing a level's text or recording.

Needs Python with miniaudio, numpy and faster-whisper (speech to text, runs offline). faster-whisper's
`av` dependency is only for reading audio files and may not build; it isn't needed here:
    python -m venv voicevenv
    voicevenv/Scripts/python -m pip install miniaudio numpy ctranslate2 tokenizers huggingface_hub tqdm
    voicevenv/Scripts/python -m pip install --no-deps faster-whisper

    voicevenv/Scripts/python tools/storyVoice.py            every level folder
    voicevenv/Scripts/python tools/storyVoice.py 1 3        just levels 1 and 3
"""
import argparse
import difflib
import json
import os
import re
import sys
import types

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
LEVELS_DIR = os.path.join(ROOT, 'src', 'levels')
DATA_FILE = os.path.join(ROOT, 'src', 'audio', 'storyVoices.js')
SAMPLE_RATE = 16000
PARTS = ('start', 'end')

HEADER = """/**
 * Narrated story pages, made from the level assets folders (src/levels/level-<N>/start.md + start.mp3,
 * end.md + end.mp3) by tools/storyVoice.py: run it again after changing a text or a recording.
 * For each page: the recording, the text it shows (paragraphs) and when each of its words is spoken
 * ([start, end] seconds, one per word in order), so the page types along with the voice.
 * Keys: start-<N> / end-<N> for the start / end of campaign level N.
 */
(function (Forest) {
  Forest.StoryVoices = """
FOOTER = """;
})(window.Forest);
"""


def transcribe(path, model_name):
    """The words spoken in the clip: [(start, end, word)]."""
    sys.modules.setdefault('av', types.ModuleType('av'))  # only used to decode files: samples are passed in
    import miniaudio
    import numpy as np
    from faster_whisper import WhisperModel
    decoded = miniaudio.decode_file(path, output_format=miniaudio.SampleFormat.FLOAT32, nchannels=1, sample_rate=SAMPLE_RATE)
    audio = np.frombuffer(decoded.samples, dtype=np.float32).copy()
    model = WhisperModel(model_name, device='cpu', compute_type='int8')
    segments, _ = model.transcribe(audio, language='en', word_timestamps=True, vad_filter=False, beam_size=5)
    return [(w.start, w.end, w.word.strip()) for s in segments for w in s.words if w.word.strip()]


def paragraphs_of(markdown):
    """The page's paragraphs: blank-line separated, emphasis marks and headings dropped, lines joined."""
    paragraphs = []
    for block in re.split(r'\n\s*\n', markdown.replace('\r\n', '\n')):
        text = ' '.join(line.strip() for line in block.split('\n') if line.strip())
        text = re.sub(r'^#+\s*', '', text)
        text = re.sub(r'(\*\*|__|\*|_)(?=\S)(.+?)(?<=\S)\1', r'\2', text)
        if text:
            paragraphs.append(text)
    return paragraphs


def normal(word):
    return re.sub(r"[^a-z0-9']", '', word.lower().replace('’', "'"))


def spoken_parts(token):
    """The words a shown word is said as ("systems—but" is two, "just..." one)."""
    parts = [normal(part) for part in re.split(r'[—–]|\.\.\.|…|-', token)]
    return [part for part in parts if part] or ['']


def align(paragraphs, spoken):
    """[start, end] for each shown word (whitespace-separated, in order), from the spoken words."""
    tokens = [token for text in paragraphs for token in text.split()]
    parts, owner = [], []
    for index, token in enumerate(tokens):
        for part in spoken_parts(token):
            parts.append(part)
            owner.append(index)
    heard = [normal(word) for _, _, word in spoken]
    times = [None] * len(parts)
    matcher = difflib.SequenceMatcher(None, parts, heard, autojunk=False)
    matched = 0
    for tag, a0, a1, b0, b1 in matcher.get_opcodes():
        if tag == 'equal':
            matched += a1 - a0
        if tag in ('equal', 'replace') and b1 > b0:
            # Spread the spoken stretch over the written words in it
            for k, a in enumerate(range(a0, a1)):
                b = b0 + min(b1 - b0 - 1, k * (b1 - b0) // (a1 - a0))
                b_end = b0 + min(b1 - b0 - 1, ((k + 1) * (b1 - b0) - 1) // (a1 - a0))
                times[a] = [spoken[b][0], spoken[b_end][1]]
    # Written words nobody said take the moment between their neighbours
    last_end = 0.0
    for a, value in enumerate(times):
        if value is None:
            following = next((t[0] for t in times[a + 1:] if t), last_end)
            times[a] = [last_end, max(last_end, following)]
        last_end = times[a][1]
    words = []
    for index in range(len(tokens)):
        mine = [times[a] for a in range(len(parts)) if owner[a] == index]
        words.append([round(mine[0][0], 2), round(max(mine[-1][1], mine[0][0]), 2)])
    # Never backwards
    for i in range(1, len(words)):
        words[i][0] = max(words[i][0], words[i - 1][0])
        words[i][1] = max(words[i][1], words[i][0])
    return words, matched / max(1, len(parts))


def load_data():
    if not os.path.exists(DATA_FILE):
        return {}
    text = open(DATA_FILE, encoding='utf-8').read()
    match = re.search(r'Forest\.StoryVoices = (\{.*\});\s*\}\)\(window\.Forest\);', text, re.S)
    return json.loads(match.group(1)) if match else {}


def save_data(data):
    entries = []
    for key in sorted(data, key=lambda k: (int(k.split('-')[1]), PARTS.index(k.split('-')[0]))):
        entry = data[key]
        lines = [f'      "src": {json.dumps(entry["src"])},', '      "paragraphs": [']
        lines.append(',\n'.join(f'        {json.dumps(p, ensure_ascii=False)}' for p in entry['paragraphs']))
        lines.append('      ],')
        lines.append('      "words": [')
        lines.append(',\n'.join('        ' + ','.join(json.dumps(w) for w in entry['words'][i:i + 8]) for i in range(0, len(entry['words']), 8)))
        lines.append('      ]')
        entries.append(f'    {json.dumps(key)}: {{\n' + '\n'.join(lines) + '\n    }')
    body = '{\n' + ',\n'.join(entries) + '\n  }' if entries else '{}'
    with open(DATA_FILE, 'w', encoding='utf-8', newline='\n') as file:
        file.write(HEADER + body + FOOTER)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('levels', nargs='*', type=int, help='level numbers (default: every level folder)')
    parser.add_argument('--model', default='small.en', help='Whisper model (default small.en)')
    args = parser.parse_args()

    folders = sorted((int(m.group(1)), name) for name in os.listdir(LEVELS_DIR)
                     if (m := re.fullmatch(r'level-(\d+)', name)) and os.path.isdir(os.path.join(LEVELS_DIR, name)))
    if args.levels:
        folders = [(n, name) for n, name in folders if n in args.levels]
    data = load_data()
    # Pages whose files are gone are dropped (for the levels looked at)
    for number, _ in folders:
        for part in PARTS:
            data.pop(f'{part}-{number}', None)
    for number, name in folders:
        for part in PARTS:
            text_path = os.path.join(LEVELS_DIR, name, f'{part}.md')
            clip_path = os.path.join(LEVELS_DIR, name, f'{part}.mp3')
            if not (os.path.exists(text_path) and os.path.exists(clip_path)):
                if os.path.exists(text_path) != os.path.exists(clip_path):
                    print(f'{name}/{part}: needs both {part}.md and {part}.mp3, skipped')
                continue
            paragraphs = paragraphs_of(open(text_path, encoding='utf-8').read())
            words, share = align(paragraphs, transcribe(clip_path, args.model))
            src = os.path.relpath(clip_path, ROOT).replace(os.sep, '/')
            data[f'{part}-{number}'] = {'src': src, 'paragraphs': paragraphs, 'words': words}
            warning = '  (the text and the recording differ a lot: check they match)' if share < 0.8 else ''
            print(f'{name}/{part}: {len(paragraphs)} paragraphs, {len(words)} words, {share:.0%} matched the voice{warning}')
    save_data(data)


if __name__ == '__main__':
    main()
