// Tiny static file server for testing the game on other devices on the local network.
// Usage: node tools/serve.js [port]   (default 8080; serves the project root)
//
// It also lets the level editor (editor.html, opened on this computer) save the campaign straight
// into the game: PUT /api/campaign-levels writes src/campaign/campaignLevels.js. Only requests
// from this computer itself may do that, and only with a campaign file in them.
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.argv[2]) || 8080;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.ico': 'image/x-icon'
};

const CAMPAIGN_FILE = path.join(ROOT, 'src', 'campaign', 'campaignLevels.js');
const SAVE_PATH = '/api/campaign-levels';
const MAX_CAMPAIGN_BYTES = 8 * 1024 * 1024;

/** True for a request made on this computer (not from another device on the network). */
function isLocal(req) {
  const address = req.socket.remoteAddress || '';
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
}

/** The level editor's SAVE: write the campaign file (whole, never half). */
function saveCampaign(req, res) {
  if (!isLocal(req)) {
    res.writeHead(403).end('Only the editor on this computer can save the campaign.');
    return;
  }
  const chunks = [];
  let size = 0;
  req.on('data', chunk => {
    size += chunk.length;
    if (size > MAX_CAMPAIGN_BYTES) req.destroy();
    else chunks.push(chunk);
  });
  req.on('end', () => {
    const text = Buffer.concat(chunks).toString('utf8');
    if (!text.includes('Forest.CampaignLevels = {') || !text.trim().endsWith('})(window.Forest);')) {
      res.writeHead(400).end('That is not a campaign file.');
      return;
    }
    const temporary = `${CAMPAIGN_FILE}.saving`;
    fs.writeFile(temporary, text.replace(/\r\n/g, '\n'), error => {
      if (error) {
        res.writeHead(500).end(String(error.message));
        return;
      }
      fs.rename(temporary, CAMPAIGN_FILE, renameError => {
        if (renameError) res.writeHead(500).end(String(renameError.message));
        else {
          res.writeHead(200).end('saved');
          console.log(`Saved the campaign (${text.length} characters)`);
        }
      });
    });
  });
}

http.createServer((req, res) => {
  if (new URL(req.url, 'http://x').pathname === SAVE_PATH) {
    if (req.method === 'PUT' || req.method === 'POST') saveCampaign(req, res);
    else res.writeHead(405).end('Use PUT');
    return;
  }
  let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (urlPath.endsWith('/')) urlPath += 'index.html';
  const filePath = path.join(ROOT, urlPath);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  });
}).listen(PORT, '0.0.0.0', () => {
  console.log(`Serving ${ROOT} on http://0.0.0.0:${PORT}`);
});
