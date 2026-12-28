"""
Makes a small APK out of the arm64 one, for sending to a phone (npm run build-small-apk runs this).

    python tools/smallApk.py <arm64.apk> <small.apk>

The game is the same. What makes it smaller:
  - the spoken recordings (every mono .mp3) are stored at VOICE_KBPS; the files in src stay as they are
  - the engine files (lib/*.so) are compressed. Android only accepts that when the app's manifest says
    extractNativeLibs="true", so that flag is switched on too
Then it is aligned and signed again with the same (debug) key, so it installs over the other APKs.

Needs lameenc and miniaudio (tools/buildApk.js installs them), the Android SDK and Java.
"""
import os
import struct
import subprocess
import sys
import tempfile
import zipfile
from concurrent.futures import ThreadPoolExecutor

import lameenc
import miniaudio

VOICE_KBPS = 96
SDK = os.environ.get('ANDROID_HOME') or os.path.expandvars(r'%LOCALAPPDATA%\Android\Sdk')
STUDIO_JAVA = r'C:\Program Files\Android\Android Studio\jbr'
DEBUG_KEY = os.path.expanduser(r'~\.android\debug.keystore')

# Android's binary xml: the chunk types and the attribute's resource id
RESOURCE_MAP, START_ELEMENT = 0x0180, 0x0102
EXTRACT_NATIVE_LIBS = 0x010104ea


def allow_compressed_libs(manifest):
    """The manifest with extractNativeLibs="true"."""
    data = bytearray(manifest)
    ids, found, at = (), 0, 8
    while at < len(data):
        kind, _, size = struct.unpack_from('<HHI', data, at)
        if kind == RESOURCE_MAP:
            ids = struct.unpack_from('<%dI' % ((size - 8) // 4), data, at + 8)
        elif kind == START_ELEMENT:
            first, step, count = struct.unpack_from('<HHH', data, at + 24)
            for i in range(count):
                attribute = at + 16 + first + i * step
                name = struct.unpack_from('<I', data, attribute + 4)[0]
                if name < len(ids) and ids[name] == EXTRACT_NATIVE_LIBS:
                    struct.pack_into('<I', data, attribute + 16, 0xffffffff)
                    found += 1
        at += size
    if found != 1:
        raise SystemExit('extractNativeLibs not found in the manifest: the small APK would not install')
    return bytes(data)


def smaller_voice(data):
    """A mono recording at VOICE_KBPS (music, in stereo, and anything already smaller is left alone)."""
    info = miniaudio.mp3_get_info(data)
    if info.nchannels != 1:
        return data
    sound = miniaudio.decode(data, nchannels=1, sample_rate=info.sample_rate)
    encoder = lameenc.Encoder()
    encoder.silence()
    encoder.set_bit_rate(VOICE_KBPS)
    encoder.set_in_sample_rate(info.sample_rate)
    encoder.set_out_sample_rate(info.sample_rate)
    encoder.set_channels(1)
    encoder.set_quality(2)
    smaller = bytes(encoder.encode(sound.samples.tobytes()) + encoder.flush())
    return smaller if len(smaller) < len(data) else data


def repack(source, target):
    def is_signature(name):
        return name.startswith('META-INF/') and name.endswith(('.SF', '.RSA', '.MF'))

    with zipfile.ZipFile(source) as apk:
        files = [(name, apk.read(name)) for name in apk.namelist() if not is_signature(name)]

    def shrink(file):
        name, data = file
        if name == 'AndroidManifest.xml':
            return allow_compressed_libs(data)
        return smaller_voice(data) if name.endswith('.mp3') else data

    with ThreadPoolExecutor(6) as pool:
        contents = list(pool.map(shrink, files))
    with zipfile.ZipFile(target, 'w') as apk:
        for (name, _), data in zip(files, contents):
            # Android needs resources.arsc uncompressed; mp3 and png wouldn't get smaller
            stored = name.endswith(('.mp3', '.png', '.arsc'))
            apk.writestr(name, data, zipfile.ZIP_STORED if stored else zipfile.ZIP_DEFLATED, 9)


def build_tools():
    folder = os.path.join(SDK, 'build-tools')
    versions = [v for v in os.listdir(folder) if v.replace('.', '').isdigit()]
    return os.path.join(folder, max(versions, key=lambda v: [int(n) for n in v.split('.')]))


def sign(unsigned, target):
    tools = build_tools()
    java_home = STUDIO_JAVA if os.path.isdir(STUDIO_JAVA) else os.environ.get('JAVA_HOME')
    java = os.path.join(java_home, 'bin', 'java.exe') if java_home else 'java'
    signer = [java, '--enable-native-access=ALL-UNNAMED', '-jar', os.path.join(tools, 'lib', 'apksigner.jar')]
    subprocess.run([os.path.join(tools, 'zipalign.exe'), '-f', '-p', '4', unsigned, target], check=True)
    subprocess.run([*signer, 'sign', '--ks', DEBUG_KEY, '--ks-pass', 'pass:android', '--key-pass', 'pass:android',
                    '--v4-signing-enabled', 'false', target], check=True)
    subprocess.run([*signer, 'verify', target], check=True)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit('Usage: python tools/smallApk.py <arm64.apk> <small.apk>')
    with tempfile.TemporaryDirectory() as folder:
        unsigned_apk = os.path.join(folder, 'unsigned.apk')
        signed_apk = os.path.join(folder, 'signed.apk')
        repack(sys.argv[1], unsigned_apk)
        sign(unsigned_apk, signed_apk)
        with open(signed_apk, 'rb') as made, open(sys.argv[2], 'wb') as out:
            out.write(made.read())
