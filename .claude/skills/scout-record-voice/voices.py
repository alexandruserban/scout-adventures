"""
The recorded voices of the game: what is missing, and putting new recordings in.

    <venv>/Scripts/python .claude/skills/scout-record-voice/voices.py status
    ... voices.py install <result.json> [<result.json> ...]
    ... voices.py check <clip.mp3> ...
    ... voices.py trim <clip.mp3> <from> <to>
    ... voices.py fade <clip.mp3> <from>

status   the interlude lines and level pages without a (matching) recording. Free, changes nothing.
install  takes saved results of ElevenLabs' creative_get_flow_run_status; finds each clip's line or
         page by its words, downloads it, evens out its loudness, listens to it, and updates
         src/audio/interludeVoices.js and storyVoices.js. Only the clips in the results are touched.
check    what is heard in a clip, with the time of each word.
trim     cuts a clip's end off, at the quietest moment between the two times (seconds).
fade     lets a clip die away from that second to its end (a voice fading into the distance).
"""
import difflib
import json
import os
import re
import subprocess
import sys
import types
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(ROOT, 'tools'))
sys.modules.setdefault('av', types.ModuleType('av'))
import storyVoice  # noqa: E402

LINES_FILE = os.path.join(ROOT, 'src', 'audio', 'interludeVoices.js')
LINES_HEADER = """/**
 * The recorded lines of the interludes (see Forest.Cutscene): the words of a line, as shown, and the
 * clip that says them. Made by .claude/skills/scout-record-voice/voices.py when lines are recorded.
 */
(function (Forest) {
  Forest.InterludeVoices = """
LINES_FOOTER = """;
})(window.Forest);
"""
# Loudness of the spoken parts: interlude lines play over music, pages match level 1's own recording
LINE_LOUDNESS = 0.13
PAGE_LOUDNESS = 0.04
BIT_RATE = 128


def key(text):
    """The words alone: no [tags], punctuation, spacing or capitals."""
    return re.sub(r'[\W_]+', '', re.sub(r'\[[^\]]*\]', '', text)).lower()


def full(path):
    return os.path.join(ROOT, path)


def campaign():
    """The campaign's texts. A page with a start.md / end.md shows that text instead of the level's."""
    script = os.path.join(HERE, 'pages.js').replace('\\', '/')
    if os.name == 'nt':
        script = re.sub(r'^([A-Za-z]):', lambda m: '/mnt/' + m.group(1).lower(), script)
        command = ['wsl.exe', '-e', 'bash', '-ic', f"node '{script}'"]
    else:
        command = ['node', script]
    out = subprocess.run(command, capture_output=True, encoding='utf-8').stdout
    data = json.loads(next(line for line in out.splitlines() if line.startswith('{"pages"')))
    for page in data['pages']:
        page['md'] = f"src/levels/level-{page['level']}/{page['part']}.md"
        page['clip'] = page['md'][:-2] + 'mp3'
        page['id'] = f"{page['part']}-{page['level']}"
        page['level_text'] = page['paragraphs']
        if os.path.exists(full(page['md'])):
            page['paragraphs'] = storyVoice.paragraphs_of(open(full(page['md']), encoding='utf-8').read())
    return data


def load_lines():
    text = open(LINES_FILE, encoding='utf-8').read()
    return json.loads(re.search(r'InterludeVoices = (\{.*\});\s*\}\)', text, re.S).group(1))


def save_lines(voices, lines):
    """Kept in the order of the scenes; lines that are no longer said are dropped."""
    kept = {line['text']: voices[line['text']] for line in lines if line['text'] in voices}
    body = json.dumps(kept, ensure_ascii=False, indent=2).replace('\n', '\n  ')
    with open(LINES_FILE, 'w', encoding='utf-8', newline='\n') as file:
        file.write(LINES_HEADER + body + LINES_FOOTER)


def status():
    data = campaign()
    voices = load_lines()
    silent = [line for line in data['lines'] if not (line['text'] in voices and os.path.exists(full(voices[line['text']])))]
    for line in silent:
        print(f"SILENT line, level {line['level']}, {line['speaker']}{' (' + line['manner'] + ')' if line['manner'] else ''}: {line['text']}")
    stories = storyVoice.load_data()
    missing = 0
    for page in data['pages']:
        voice = stories.get(page['id'])
        if not voice or not os.path.exists(full(voice['src'])):
            missing += 1
            print(f"SILENT page {page['id']}: {' / '.join(page['paragraphs'])}")
        elif voice['paragraphs'] != page['paragraphs']:
            missing += 1
            print(f"CHANGED page {page['id']} (recorded with other words): {' / '.join(page['paragraphs'])}")
        if key(' '.join(page['paragraphs'])) != key(' '.join(page['level_text'])):
            print(f"NOTE {page['id']}: {page['md']} and the level's own text differ (the game shows the .md)")
    print(f"{len(data['lines']) - len(silent)} of {len(data['lines'])} interlude lines and "
          f"{len(data['pages']) - missing} of {len(data['pages'])} pages have a voice")


def samples_of(path):
    import miniaudio
    import numpy as np
    rate = miniaudio.mp3_get_file_info(path).sample_rate
    decoded = miniaudio.decode_file(path, output_format=miniaudio.SampleFormat.FLOAT32, nchannels=1, sample_rate=rate)
    return np.frombuffer(decoded.samples, dtype=np.float32).copy(), rate


def write_mp3(path, samples, rate):
    import lameenc
    import numpy as np
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(BIT_RATE)
    encoder.set_in_sample_rate(rate)
    encoder.set_channels(1)
    encoder.set_quality(2)
    data = encoder.encode((np.clip(samples, -1, 1) * 32767).astype(np.int16).tobytes()) + encoder.flush()
    with open(path, 'wb') as file:
        file.write(data)


def even_out(path, target):
    """Bring the spoken parts to the target loudness, rounding off peaks that would clip."""
    import numpy as np
    samples, rate = samples_of(path)
    size = rate // 20
    frames = np.sqrt((samples[:len(samples) // size * size].reshape(-1, size) ** 2).mean(1))
    gain = target / float(np.sqrt((frames[frames > frames.max() * 0.1] ** 2).mean()))
    if abs(gain - 1) < 0.12:
        return
    louder = samples * gain
    size_of = np.abs(louder)
    write_mp3(path, np.where(size_of > 0.7, np.sign(louder) * (0.7 + 0.25 * np.tanh((size_of - 0.7) / 0.25)), louder), rate)


def listen(path):
    """The words heard: [(start, end, word)] (the speech model is loaded once)."""
    import faster_whisper
    if not hasattr(listen, 'model'):
        listen.model = faster_whisper.WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=8)
        faster_whisper.WhisperModel = lambda *args, **kwargs: listen.model
    return [(float(start), float(end), word) for start, end, word in storyVoice.transcribe(path, 'small.en')]


def differences(paragraphs, heard):
    written = [part for text in paragraphs for token in text.split() for part in storyVoice.spoken_parts(token) if part]
    said = [part for _, _, word in heard for part in storyVoice.spoken_parts(word) if part]
    at = [start for start, _, word in heard for part in storyVoice.spoken_parts(word) if part]
    found = []
    for tag, a, b, c, d in difflib.SequenceMatcher(None, written, said, autojunk=False).get_opcodes():
        if tag != 'equal':
            found.append(f"written \"{' '.join(written[a:b])}\" heard \"{' '.join(said[c:d])}\" at {at[min(c, len(at) - 1)] if at else 0:.1f}s")
    return found


def takes_in(files):
    """The finished takes in the saved results, the newest of each text: {words: url}."""
    newest = {}
    for path in files:
        data = json.load(open(path, encoding='utf-8'))
        made = {g['id']: g.get('created_at_unix_ms', 0) for g in data['generations']}
        for g in data['generations']:
            if g['status'] != 'completed':
                print(f"NOT READY ({g['status']}): {g['prompt'][:70]}  -> ask for the status again")
        for clip in data.get('media', []):
            words, when = key(clip['prompt']), made.get(clip['generation_id'], 0)
            if words not in newest or when > newest[words][0]:
                newest[words] = (when, clip['url'], clip['prompt'])
    return newest


def install(files):
    data = campaign()
    voices = load_lines()
    stories = storyVoice.load_data()
    lines = {key(line['text']): line for line in data['lines']}
    pages = {key(' '.join(page['paragraphs'])): page for page in data['pages']}
    in_use = {voices[line['text']] for line in data['lines'] if line['text'] in voices}
    for words, (_, url, prompt) in takes_in(files).items():
        line, page = lines.get(words), pages.get(words)
        if not line and not page:
            print(f'NO MATCH (the words differ from every line and page): {prompt[:90]}')
            continue
        if line:
            src = voices.get(line['text'])
            if not src:
                # A number no spoken line uses (a changed line's old clip is replaced)
                number = next(n for n in range(1, 1000) if f"src/levels/level-{line['level']}/interlude-{n:02d}.mp3" not in in_use)
                src = f"src/levels/level-{line['level']}/interlude-{number:02d}.mp3"
                in_use.add(src)
        else:
            src = page['clip']
        os.makedirs(os.path.dirname(full(src)), exist_ok=True)
        urllib.request.urlretrieve(url, full(src))
        even_out(full(src), LINE_LOUDNESS if line else PAGE_LOUDNESS)
        heard = listen(full(src))
        paragraphs = [line['text']] if line else page['paragraphs']
        if line:
            voices[line['text']] = src
        else:
            if not os.path.exists(full(page['md'])):
                with open(full(page['md']), 'w', encoding='utf-8', newline='\n') as file:
                    file.write('\n\n'.join(paragraphs) + '\n')
            stories[page['id']] = {'src': src, 'paragraphs': paragraphs, 'words': storyVoice.align(paragraphs, heard)[0]}
        found = differences(paragraphs, heard)
        print(f"{src}: {'as written' if not found else 'CHECK ' + '; '.join(found)}", flush=True)
    save_lines(voices, data['lines'])
    storyVoice.save_data(stories)
    # Clips of lines that are no longer said
    used = set(load_lines().values())
    for level in sorted({line['level'] for line in data['lines']}):
        folder = f'src/levels/level-{level}'
        for name in sorted(os.listdir(full(folder))) if os.path.isdir(full(folder)) else []:
            if name.startswith('interlude-') and f'{folder}/{name}' not in used:
                print(f'UNUSED clip: {folder}/{name}')


def check(paths):
    for path in paths:
        print(path, ' '.join(f'{word}@{start:.1f}' for start, _, word in listen(path)))


def trim(path, start, end):
    import numpy as np
    samples, rate = samples_of(path)
    size = rate // 50
    quiet = min(range(int(start * rate), int(end * rate), size), key=lambda i: float((samples[i:i + size] ** 2).mean()))
    samples = samples[:quiet + size]
    fade = rate // 20
    samples[-fade:] *= np.linspace(1, 0, fade)
    write_mp3(path, samples, rate)
    print(f'{path}: now ends at {quiet / rate:.2f}s')
    # A page's words are timed anew, for its text as it is now (its last sentence may have been dropped)
    stories = storyVoice.load_data()
    for voice in stories.values():
        if os.path.abspath(full(voice['src'])) == os.path.abspath(path):
            voice['paragraphs'] = storyVoice.paragraphs_of(open(full(voice['src'][:-3] + 'md'), encoding='utf-8').read())
            voice['words'] = storyVoice.align(voice['paragraphs'], listen(path))[0]
            storyVoice.save_data(stories)


def fade(path, start):
    import numpy as np
    samples, rate = samples_of(path)
    first = int(start * rate)
    # Down to a tenth at the end: the last word can still be made out
    samples[first:] *= np.geomspace(1, 0.1, len(samples) - first)
    write_mp3(path, samples, rate)
    print(f'{path}: fades from {start:.2f}s to its end at {len(samples) / rate:.2f}s')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    command, rest = (sys.argv[1] if len(sys.argv) > 1 else ''), sys.argv[2:]
    if command == 'status':
        status()
    elif command == 'install' and rest:
        install(rest)
    elif command == 'check' and rest:
        check(rest)
    elif command == 'trim' and len(rest) == 3:
        trim(rest[0], float(rest[1]), float(rest[2]))
    elif command == 'fade' and len(rest) == 2:
        fade(rest[0], float(rest[1]))
    else:
        print(__doc__)
