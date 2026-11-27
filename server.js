const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  // CORS & No-Cache Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  let cleanUrl = req.url.split('?')[0].split('#')[0];

  // Local Serverless API route handlers (/api/mceasy, /api/sync-mceasy, /api/sync-gps-v2)
  if (cleanUrl === '/api/mceasy' || cleanUrl === '/api/sync-mceasy' || cleanUrl === '/api/sync-gps-v2') {
    try {
      const routeMap = {
        '/api/mceasy': './api/mceasy.js',
        '/api/sync-mceasy': './api/sync-mceasy.js',
        '/api/sync-gps-v2': './api/sync-gps-v2.js',
      };
      const handlerPath = routeMap[cleanUrl];
      delete require.cache[require.resolve(handlerPath)];
      const apiHandler = require(handlerPath);
      Promise.resolve(apiHandler(req, res)).catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, message: err.message }));
      });
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, message: err.message }));
    }
    return;
  }

  if (cleanUrl === '/' || !cleanUrl) {
    cleanUrl = '/index.html';
  }

  // Safe file path resolution
  const safePath = path.normalize(decodeURIComponent(cleanUrl)).replace(/^(\.\.[\/\\])+/, '');
  let filePath = path.join(ROOT, safePath);

  // If path doesn't exist and has no extension, fallback to index.html (SPA routing)
  if (!fs.existsSync(filePath)) {
    if (!path.extname(cleanUrl)) {
      filePath = path.join(ROOT, 'index.html');
    }
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
});
let port = parseInt(process.env.PORT, 10) || 8080;

function startServer(p) {
  server.listen(p, '0.0.0.0', () => {
    console.log('========================================================');
    console.log(' Digi-Action Local Dev Server (Node.js) Berjalan!');
    console.log(` Akses di Browser: http://localhost:${p}/`);
    console.log(` Root Directory  : ${ROOT}`);
    console.log(' Tekan Ctrl+C untuk menghentikan server.');
    console.log('========================================================');
  });
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.warn(`[WARNING] Port ${port} sedang dipakai! Mencoba port ${port + 1}...`);
    port++;
    startServer(port);
  } else {
    console.error('Server error:', err);
  }
});

startServer(port);
