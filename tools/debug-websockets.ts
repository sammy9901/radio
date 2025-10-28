import WebSocket from 'ws';

const url = process.env.WS_URL || 'ws://localhost:5000/ws';
const ws = new WebSocket(url);

ws.on('open', () => {
  console.log('open');
  ws.send(JSON.stringify({ type: 'update_frequency', frequency: 146.52 }));
  setTimeout(() => ws.send(JSON.stringify({ type: 'request_decrypt' })), 500);
});

ws.on('message', (data) => {
  try {
    const msg = JSON.parse(String(data));
    if (msg.type === 'signal_update') {
      console.log('signal', msg.signal.frequency.toFixed(3), msg.signal.isEncrypted, msg.signal.isDecrypted);
    }
    if (msg.type === 'audio_chunk') {
      console.log('audio_chunk', msg.sampleRate, msg.channels, msg.format, (msg.data?.length ?? 0));
    }
  } catch {}
});

setTimeout(() => {
  ws.close();
  process.exit(0);
}, 3000);
