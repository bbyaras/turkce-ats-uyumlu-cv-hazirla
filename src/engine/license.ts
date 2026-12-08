// Lisans anahtarı: CVR1.<bilgi>.<imza> (ECDSA P-256). Doğrulama tarayıcıda yapılır; sunucu yoktur.
// Bu bir caydırıcıdır: kaynak kodu açık olduğu için kod bilen biri kilidi aşabilir.

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function verifyLicense(key: string, publicKey: string): Promise<boolean> {
  const [prefix, payload, signature, extra] = key.trim().split('.');
  if (prefix !== 'CVR1' || !payload || !signature || extra !== undefined) return false;
  try {
    const algorithm = { name: 'ECDSA', namedCurve: 'P-256' };
    const imported = await crypto.subtle.importKey('spki', fromBase64(publicKey), algorithm, false, ['verify']);
    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      imported,
      fromBase64(signature),
      new TextEncoder().encode(payload),
    );
  } catch {
    return false;
  }
}
