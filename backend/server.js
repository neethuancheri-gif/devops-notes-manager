const http = require('http');
const PORT = 3000;

let notes = [
  { id: 1, title: 'Sprint Planning', category: 'Work', content: 'Finalize the sprint backlog and assign tasks by Monday.', createdAt: '2026-12-01T09:00:00.000Z' },
  { id: 2, title: 'Docker Revision', category: 'Study', content: 'Revise images, containers, volumes and Docker Compose basics.', createdAt: '2026-12-02T10:30:00.000Z' },
  { id: 3, title: 'Grocery List', category: 'Personal', content: 'Milk, eggs, bread, fruits and coffee.', createdAt: '2026-12-03T18:15:00.000Z' }
];

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  if (req.method === 'GET' && url.pathname === '/api/health') {
    return sendJson(res, 200, { status: 'ok', message: 'Backend is healthy' });
  }

  if (req.method === 'GET' && url.pathname === '/api/notes') {
    return sendJson(res, 200, notes);
  }

  if (req.method === 'POST' && url.pathname === '/api/notes') {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 100000) req.destroy();
    });
    req.on('end', () => {
      try {
        const input = JSON.parse(body || '{}');
        const title = String(input.title || '').trim();
        const category = String(input.category || '').trim();
        const content = String(input.content || '').trim();

        if (!title || !category || !content) {
          return sendJson(res, 400, { error: 'Title, category, and content are required' });
        }

        const note = { id: Date.now(), title, category, content, createdAt: new Date().toISOString() };
        notes.push(note);
        return sendJson(res, 201, note);
      } catch (error) {
        return sendJson(res, 400, { error: 'Invalid JSON request' });
      }
    });
    return;
  }

  return sendJson(res, 404, { error: 'Route not found' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend server listening on port ${PORT}`);
});
