// Pro lisans anahtarı üretir.
//   node tools/license.mjs init                 (bir kez: anahtar çifti oluşturur)
//   node tools/license.mjs new SIPARIS-1001     (her satışta: alıcıya gönderilecek anahtar)
// Gizli anahtar ~/.cv-rontgeni/ altında durur. Kaybedersen yeni anahtar üretemezsin;
// başkası ele geçirirse bedava anahtar üretebilir. Yedekle, kimseyle paylaşma.
import { generateKeyPairSync, sign } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = process.env.CV_LICENSE_DIR ?? join(homedir(), '.cv-rontgeni');
const privateFile = join(dir, 'license-private.pem');
const proFile = fileURLToPath(new URL('../src/data/pro.ts', import.meta.url));
const [command, buyer] = process.argv.slice(2);

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (command === 'init') {
  if (existsSync(privateFile)) fail(`Gizli anahtar zaten var: ${privateFile}\nÜzerine yazılmadı.`);
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  mkdirSync(dir, { recursive: true });
  writeFileSync(privateFile, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600, flag: 'wx' });
  const encoded = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  const source = readFileSync(proFile, 'utf8');
  writeFileSync(proFile, source.replace(/(LICENSE_PUBLIC_KEY: string = )'[^']*'/, `$1'${encoded}'`));
  console.log(`Gizli anahtar: ${privateFile}\nAçık anahtar src/data/pro.ts dosyasına yazıldı.`);
} else if (command === 'new' && buyer) {
  if (!existsSync(privateFile)) fail('Önce: node tools/license.mjs init');
  // Bu bilgi anahtarın içinde okunabilir: e-posta yerine sipariş numarası yaz.
  const payload = Buffer.from(JSON.stringify({ id: buyer, at: new Date().toISOString().slice(0, 10) })).toString('base64url');
  const signature = sign('sha256', Buffer.from(payload), {
    key: readFileSync(privateFile, 'utf8'),
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url');
  console.log(`CVR1.${payload}.${signature}`);
} else {
  fail('Kullanım: node tools/license.mjs init | new <sipariş-no>');
}
