// Builds the phone app (APK) with the game as it is in this folder.
// Usage: npm run build-apk   (or: node tools/buildApk.js)
//
//   1. copies the game files (index.html, style.css, three.min.js, soundtrack.mp3 and the whole
//      src folder) into the Flutter app's game folder (APP_GAME_FOLDER, which assets/game links to)
//      and writes the build number for the main menu into the copy's src/build.js
//   2. lists every game folder in the app's pubspec.yaml (Flutter packs only listed folders)
//   3. builds the release APK with Flutter (on Windows, also when run from WSL)
//   4. copies it next to the app as PixelScottWorlds.apk
//
// npm run build-small-apk   (or: node tools/buildApk.js --small)
//   The same game, small enough to send (under 30 MB), as PixelScottWorlds-small.apk: only for
//   64-bit ARM phones, with the voices at a lower quality (see tools/smallApk.py).
//
// Works with node on Windows or in WSL (paths below are Windows paths; in WSL they're used as /mnt/<drive>/...).
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const GAME_FILES = ['index.html', 'style.css', 'three.min.js', 'soundtrack.mp3'];
const APP_GAME_FOLDER = 'D:\\projects\\scout-adventures';
const APP_FOLDER = 'D:\\projects\\forest-pixel-for-mobile\\forest_adventure';
const FLUTTER = 'C:\\Users\\alexa\\flutter\\bin\\flutter.bat';
const BUILT_APK = 'build\\app\\outputs\\flutter-apk\\app-release.apk';
const APK_NAME = 'PixelScottWorlds.apk';

const IS_SMALL = process.argv.includes('--small');
const BUILT_ARM64_APK = 'build\\app\\outputs\\flutter-apk\\app-arm64-v8a-release.apk';
const SMALL_APK_NAME = 'PixelScottWorlds-small.apk';
const PYTHON = 'C:\\Users\\alexa\\AppData\\Local\\Python\\pythoncore-3.15-64\\python.exe';
// Python with the sound tools smallApk.py needs: made here the first time (and again after a "flutter clean")
const PYTHON_TOOLS = `${APP_FOLDER}\\build\\small-apk-python`;
const PYTHON_PACKAGES = 'lameenc==1.9.0 miniaudio==1.73';

const ROOT = path.resolve(__dirname, '..');
const isWindows = process.platform === 'win32';

/** A Windows path as this node can open it (in WSL: D:\a\b -> /mnt/d/a/b). */
function local(windowsPath) {
  if (isWindows) return windowsPath;
  return windowsPath.replace(/^([A-Za-z]):\\/, (_, drive) => `/mnt/${drive.toLowerCase()}/`).replace(/\\/g, '/');
}

function step(text) {
  console.log(`\n== ${text}`);
}

function copyGame() {
  step(`Copying the game into ${APP_GAME_FOLDER}`);
  const target = local(APP_GAME_FOLDER);
  if (!fs.existsSync(target)) throw new Error(`${APP_GAME_FOLDER} doesn't exist`);
  GAME_FILES.forEach(file => fs.copyFileSync(path.join(ROOT, file), path.join(target, file)));
  // The src folder is mirrored: anything removed here goes there too
  fs.rmSync(path.join(target, 'src'), { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'src'), path.join(target, 'src'), { recursive: true });
  console.log(`${GAME_FILES.length} files and src copied`);
}

/** The build number (how many commits the game has; a + when some changes aren't committed yet) and today's date. */
function stampBuild() {
  const git = (...args) => {
    const result = spawnSync('git', ['-c', `safe.directory=${ROOT}`, ...args], { cwd: ROOT, encoding: 'utf8' });
    if (result.error || result.status !== 0) throw new Error(`git ${args[0]} failed: ${result.error ? result.error.message : result.stderr}`);
    return result.stdout.trim();
  };
  // (Line endings aside: git on Windows and in WSL may see those differently)
  const isChanged = git('diff', 'HEAD', '--ignore-cr-at-eol', '--name-only', '--', 'src', ...GAME_FILES) !== '' || git('ls-files', '--others', '--exclude-standard', '--', 'src') !== '';
  const number = `${git('rev-list', '--count', 'HEAD')}${isChanged ? '+' : ''}`;
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase();
  const file = path.join(local(APP_GAME_FOLDER), 'src', 'build.js');
  const source = fs.readFileSync(file, 'utf8');
  const stamped = source.replace("{ number: null, date: '' }", `{ number: '${number}', date: '${date}' }`);
  if (stamped === source) throw new Error('No place for the build number found in src/build.js');
  fs.writeFileSync(file, stamped);
  console.log(`Build ${number}, ${date}`);
}

/** Folders of the game the app doesn't need (the level editor is for the PC). */
const NOT_IN_APP = ['src/editor'];

/**
 * The app's pubspec.yaml lists every folder of the game to pack into the APK (Flutter only takes
 * the files directly in a listed folder). Rewrite that list from the folders there are now, so a
 * new one (like src/campaign, the levels) is never left out.
 */
function listGameFoldersInPubspec() {
  step('Listing the game folders in pubspec.yaml');
  const gameRoot = local(APP_GAME_FOLDER);
  const folders = [];
  const walk = relative => {
    folders.push(relative);
    fs.readdirSync(path.join(gameRoot, relative), { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => (relative ? `${relative}/${entry.name}` : entry.name))
      .filter(child => !NOT_IN_APP.includes(child))
      .sort()
      .forEach(walk);
  };
  walk('');
  const pubspecPath = path.join(local(APP_FOLDER), 'pubspec.yaml');
  const pubspec = fs.readFileSync(pubspecPath, 'utf8');
  const newline = pubspec.includes('\r\n') ? '\r\n' : '\n';
  const lines = pubspec.split(/\r?\n/);
  const start = lines.findIndex(line => /^ {2}assets:\s*$/.test(line));
  if (start < 0) throw new Error('No "assets:" list found in pubspec.yaml');
  let end = start + 1;
  while (end < lines.length && /^ {4}- /.test(lines[end])) end++;
  const kept = lines.slice(start + 1, end).filter(line => !line.includes('assets/game/'));
  const gameLines = folders.map(folder => `    - assets/game/${folder ? `${folder}/` : ''}`);
  const updated = [...lines.slice(0, start + 1), ...gameLines, ...kept, ...lines.slice(end)].join(newline);
  if (updated !== pubspec) fs.writeFileSync(pubspecPath, updated);
  console.log(`${folders.length} folders listed${updated !== pubspec ? ' (updated)' : ''}`);
}

/** Runs a command in the app's folder, through cmd.exe, so it runs on Windows whether this is Windows or WSL node. */
function runOnWindows(command, what) {
  const result = spawnSync('cmd.exe', ['/c', `cd /d ${APP_FOLDER} && ${command}`], { stdio: 'inherit', cwd: local(APP_FOLDER) });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${what} failed (exit code ${result.status})`);
}

function buildApk() {
  step(`Building the release APK (Flutter${IS_SMALL ? ', arm64 only' : ''})`);
  runOnWindows(`${FLUTTER} build apk --release${IS_SMALL ? ' --split-per-abi --target-platform android-arm64' : ''}`, 'Flutter build');
}

/** This folder as a Windows path (in WSL: /mnt/d/a/b -> D:\\a\\b). */
function windowsPath(localPath) {
  if (isWindows) return localPath;
  return localPath.replace(/^\/mnt\/([a-z])\//, (_, drive) => `${drive.toUpperCase()}:\\`).replace(/\//g, '\\');
}

function makeSmallApk() {
  const python = `${PYTHON_TOOLS}\\Scripts\\python.exe`;
  const ready = `${PYTHON_TOOLS}\\ready.txt`;
  if (!fs.existsSync(local(ready)) || fs.readFileSync(local(ready), 'utf8') !== PYTHON_PACKAGES) {
    step('Getting the sound tools (only the first time)');
    runOnWindows(`${PYTHON} -m venv ${PYTHON_TOOLS} && ${python} -m pip install -q --disable-pip-version-check ${PYTHON_PACKAGES}`, 'Getting the sound tools');
    fs.writeFileSync(local(ready), PYTHON_PACKAGES);
  }
  step(`Making ${APP_FOLDER}\\${SMALL_APK_NAME}`);
  runOnWindows(`${python} ${windowsPath(path.join(ROOT, 'tools', 'smallApk.py'))} ${BUILT_ARM64_APK} ${SMALL_APK_NAME}`, 'Making the small APK');
  reportSize(SMALL_APK_NAME);
}

function reportSize(name) {
  const megabytes = (fs.statSync(path.join(local(APP_FOLDER), name)).size / (1024 * 1024)).toFixed(1);
  console.log(`${name} ready (${megabytes} MB)`);
}

function copyApk() {
  const built = path.join(local(APP_FOLDER), isWindows ? BUILT_APK : BUILT_APK.replace(/\\/g, '/'));
  const to = path.join(local(APP_FOLDER), APK_NAME);
  step(`Copying the APK to ${APP_FOLDER}\\${APK_NAME}`);
  fs.copyFileSync(built, to);
  reportSize(APK_NAME);
}

try {
  copyGame();
  stampBuild();
  listGameFoldersInPubspec();
  buildApk();
  if (IS_SMALL) makeSmallApk();
  else copyApk();
} catch (error) {
  console.error(`\n${IS_SMALL ? 'build-small-apk' : 'build-apk'} failed: ${error.message}`);
  process.exit(1);
}
