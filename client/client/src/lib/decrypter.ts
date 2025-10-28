export type DecryptRequest = {
  frequency: number;
  encryptionType?: string;
  key?: string;
};

export async function requestDecrypt(req: DecryptRequest, retries = 2): Promise<void> {
  const payload = {
    frequency: req.frequency,
    encryptionType: req.encryptionType,
    key: req.key,
  };
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch('/api/decrypt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'include',
      });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`${res.status}: ${txt}`);
      }
      return; // success
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise(r => setTimeout(r, 300 * (attempt + 1)));
        continue;
      }
      throw lastError;
    }
  }
}
