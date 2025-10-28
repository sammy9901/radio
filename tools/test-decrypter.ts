import assert from 'node:assert/strict';

async function main() {
  const res = await fetch('http://localhost:5000/api/decrypt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ frequency: 154.265, encryptionType: 'P25' }),
  });
  const text = await res.text();
  console.log('status', res.status, 'body', text);
  assert.equal(res.status, 200);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
