// Tiny static file server for testing the game on other devices on the local network.
// Usage: node tools/serve.js [port]   (default 8080; serves the project root)
//
// It also lets the level editor (editor.html, opened on this computer) save the campaign straight
// into the game: PUT /api/campaign-levels writes src/campaign/campaignLevels.js. Only requests
// from this computer itself may do that, only from the editor (served from here, or opened as a
// file), and only with a campaign file in them. tools/editor.cmd starts it on port 8093.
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

/**
 * Pages allowed to save: the editor served by one of these little servers on this computer (any
 * port), or opened straight from disk (whose origin is "null" or "file://"). Any other website open
 * in the browser is turned away.
 */
function allowedOrigin(req) {
  const origin = req.headers.origin;
  if (origin === undefined) return '';
  const isLocalPage = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  return origin === 'null' || origin === 'file://' || isLocalPage ? origin : null;
}

/** The level editor's SAVE: write the campaign file (whole, never half). */
function saveCampaign(req, res) {
  const origin = allowedOrigin(req);
  if (origin === null) {
    res.writeHead(403).end('Only the level editor can save the campaign.');
    return;
  }
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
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
    else if (req.method === 'OPTIONS') {
      // The editor opened as a file asks first (and checks the server is up)
      const origin = allowedOrigin(req);
      if (origin === null) {
        res.writeHead(403).end();
        return;
      }
      if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'PUT, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        // Chrome asks before a page opened from disk may talk to this computer's own server
        'Access-Control-Allow-Private-Network': 'true',
        Vary: 'Origin'
      }).end();
    } else res.writeHead(405).end('Use PUT');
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
