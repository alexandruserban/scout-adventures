// Builds the phone app (APK) with the game as it is in this folder.
// Usage: npm run build-apk   (or: node tools/buildApk.js)
//
//   1. copies the game files (index.html, style.css, three.min.js, soundtrack.mp3 and the whole
//      src folder) into the Flutter app's game folder (APP_GAME_FOLDER, which assets/game links to)
//   2. lists every game folder in the app's pubspec.yaml (Flutter packs only listed folders)
//   3. builds the release APK with Flutter (on Windows, also when run from WSL)
//   4. copies it next to the app as PixelScottWorlds.apk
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

function buildApk() {
  step('Building the release APK (Flutter)');
  // Through cmd.exe, so it runs on Windows whether this is Windows or WSL node
  const command = `cd /d ${APP_FOLDER} && ${FLUTTER} build apk --release`;
  const result = spawnSync('cmd.exe', ['/c', command], { stdio: 'inherit', cwd: local(APP_FOLDER) });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Flutter build failed (exit code ${result.status})`);
}

function copyApk() {
  const built = path.join(local(APP_FOLDER), isWindows ? BUILT_APK : BUILT_APK.replace(/\\/g, '/'));
  const to = path.join(local(APP_FOLDER), APK_NAME);
  step(`Copying the APK to ${APP_FOLDER}\\${APK_NAME}`);
  fs.copyFileSync(built, to);
  const megabytes = (fs.statSync(to).size / (1024 * 1024)).toFixed(1);
  console.log(`${APK_NAME} ready (${megabytes} MB)`);
}

try {
  copyGame();
  listGameFoldersInPubspec();
  buildApk();
  copyApk();
} catch (error) {
  console.error(`\nbuild-apk failed: ${error.message}`);
  process.exit(1);
}
