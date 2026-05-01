const express = require('express');
const path = require('path');

const app = express();
const FRIGATE = 'http://192.168.0.165:5000';
const CAMERA = 'front_door';

// Proxy /vod/ and /recordings/ straight to Frigate
async function frigateProxy(req, res) {
  try {
    const url = `${FRIGATE}${req.originalUrl}`;
    const upstream = await fetch(url);
    const ct = upstream.headers.get('content-type');
    if (ct) res.setHeader('Content-Type', ct);
    res.setHeader('Accept-Ranges', 'bytes');
    res.status(upstream.status).end(Buffer.from(await upstream.arrayBuffer()));
  } catch {
    res.status(502).send('Proxy error');
  }
}

app.use('/vod', frigateProxy);
app.use('/recordings', frigateProxy);

app.get('/api/dates', async (req, res) => {
  const r = await fetch(`${FRIGATE}/api/recordings/summary?camera=${CAMERA}`);
  res.json(Object.keys(await r.json()).sort().reverse());
});

app.get('/api/day', async (req, res) => {
  const { after, before } = req.query;
  const [segsR, eventsR] = await Promise.all([
    fetch(`${FRIGATE}/api/${CAMERA}/recordings?after=${after}&before=${before}`),
    fetch(`${FRIGATE}/api/events?camera=${CAMERA}&after=${after}&before=${before}&limit=500`),
  ]);
  const [segments, events] = await Promise.all([segsR.json(), eventsR.json()]);
  res.json({ segments, events, day_start: Number(after), day_end: Number(before) });
});

app.use(express.static(path.join(__dirname, 'static')));

app.listen(8080, '0.0.0.0', () => console.log('Viewer at http://192.168.0.60:8080'));
