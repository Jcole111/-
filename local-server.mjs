import http from 'node:http';
import handler from './index.js';

const port = Number(process.env.PORT || 4177);

const server = http.createServer((req, res) => {
  handler(req, res).catch((error) => {
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, code: 'LOCAL_SERVER_ERROR', message: error.message }));
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Customer service agent demo running at http://127.0.0.1:${port}/`);
  console.log(`Admin console running at http://127.0.0.1:${port}/admin.html`);
});
