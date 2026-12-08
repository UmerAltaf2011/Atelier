// Vercel's Node.js function adapter for the existing dependency-free HTTP API.
// The separate /api function routes requests through the same handlers used locally.
process.env.ATELIER_NO_LISTEN = '1';
process.env.DATA_DIR ||= '/tmp/atelier-data';

const { server } = await import('../server/index.js');

export default function handler(req, res) {
  return new Promise(resolve => {
    res.once('finish', resolve);
    res.once('close', resolve);
    server.emit('request', req, res);
  });
}
