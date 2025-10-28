import WebSocket from 'ws';

const url = process.env.WS_URL || 'ws://localhost:5000/ws';
const ws = new WebSocket(url);

let audioChunks = 0;
let signalUpdates = 0;

ws.on('open', () => {
  console.log('Connected to', url);
});

ws.on('message', (data) => {
  try {
    const msg = JSON.parse(String(data));
    if (msg.type === 'audio_chunk') audioChunks++;
    if (msg.type === 'signal_update') signalUpdates++;
  } catch {}
});

setTimeout(() => {
  console.log(JSON.stringify({ audioChunks, signalUpdates }, null, 2));
  ws.close();
  process.exit(0);
}, 3000);
