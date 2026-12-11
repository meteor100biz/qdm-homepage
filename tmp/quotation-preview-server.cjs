const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
http.createServer((req,res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname); } catch { return res.writeHead(400).end(); }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = path.resolve(root, '.'+pathname);
  if (!file.startsWith(root+path.sep) || !/^\/(assets\/|resources\/|ja\/resources\/|data\/(quotation-defaults|site-settings)\.json$)/.test(pathname) || pathname.split(/[\\/]/).some(part=>part.startsWith('.'))) return res.writeHead(404).end();
  fs.readFile(file,(error,data)=>{if(error)return res.writeHead(404).end();res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(data);});
}).listen(8766,'127.0.0.1',()=>console.log('Quotation preview: http://127.0.0.1:8766/resources/press-die-quotation/?tool=material'));
