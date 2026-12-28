import * as fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { isIPv4 } from 'node:net';
import { lookup } from 'node:dns/promises';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { join, resolve, dirname } from 'node:path';
import { domainToASCII, fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { createInterface } from 'node:readline';

const here = dirname(fileURLToPath(import.meta.url));
const assets = new Map([['/', ['index.html','text/html']], ['/site.js',['site.js','text/javascript']], ['/site.css',['site.css','text/css']]]);
const limit = 512 * 1024 ** 2;
const previewLimit = 8 * 1024 ** 2;
const digest = value => createHash('sha256').update(value).digest();
const equal = (a,b) => timingSafeEqual(digest(a), digest(b));
const secret = () => randomBytes(32).toString('base64url');
const read = path => JSON.parse(fs.readFileSync(path, 'utf8'));
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

function joinLink(encoded) {
  if (encoded === '') return '';
  let link;
  try { link = decodeURIComponent(encoded ?? '').trim(); }
  catch { fail(400, 'Lien mal encodé.'); }
  if (!link || link.length > 2048 || /[\s\\\x00-\x1f\x7f]/u.test(link))
    fail(400, 'Vérifie le lien de la partie.');
  if (/^steam:\/\/joinlobby\/5275590\/\d{1,20}(?:\/\d{1,20})?\/?$/i.test(link)) return link;
  if (/^https:\/\//i.test(link)) {
    let url;
    try { url = new URL(link); } catch { fail(400, 'Lien HTTPS invalide.'); }
    if (!url.username && !url.password && url.href.length <= 2048) return url.href;
  }
  fail(400, 'Colle un lien Steam de Dirt Town ou une adresse HTTPS.');
}

function atomic(path, value) {
  const tmp = path + '.tmp';
  const fd = fs.openSync(tmp, 'w', 0o600);
  try {
    fs.writeFileSync(fd, JSON.stringify(value, null, 2) + '\n');
    fs.fsyncSync(fd);
  } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, path);
}

// Format observé sur Dirt Town 0.2.0. Ni le nom ni l'extension ne suffisent.
export function valley(header) {
  if (header.length < 52 || header.toString('latin1',0,8) !== 'DIGSAVEG' ||
      header.readUInt32LE(8) !== 41 || header.readUInt32LE(20) !== 24 ||
      header.toString('latin1',24,48) !== 'sites/valley/valley.toml')
    fail(422, 'Fichier Valley non reconnu. Format 41 de Dirt Town attendu.');
  return header.readUInt32LE(48);
}

// Vérifier les marqueurs JPEG et borner les dimensions avant de montrer la miniature.
function checkJpeg(bytes) {
  const invalid = () => fail(422, 'Aperçu JPG invalide ou incomplet.');
  if (bytes.length < 20 || bytes.readUInt16BE(0) !== 0xffd8 || bytes.readUInt16BE(bytes.length-2) !== 0xffd9) invalid();
  let frame = false;
  for (let pos = 2; pos + 4 < bytes.length;) {
    if (bytes[pos++] !== 0xff) invalid();
    const marker = bytes[pos++];
    const len = bytes.readUInt16BE(pos);
    if (len < 2 || pos + len >= bytes.length-2) invalid();
    if (marker === 0xc0 || marker === 0xc2) {
      if (len < 11) invalid();
      const height = bytes.readUInt16BE(pos+3), width = bytes.readUInt16BE(pos+5);
      if (!height || !width || height > 4096 || width > 4096) invalid();
      frame = true;
    }
    if (marker === 0xda && frame && len >= 8) return;
    pos += len;
  }
  invalid();
}

// Un seul PUT contient la sauvegarde suivie, si présent, du JPG. Les deux
// empreintes sont vérifiées avant de modifier l'historique ou la réservation.
async function storeUpload(req, path, imagePath) {
  const total = Number(req.headers['content-length']);
  const imageSize = Number(req.headers['x-preview-size'] ?? 0);
  const imageHash = req.headers['x-preview-sha256'];
  if (!Number.isSafeInteger(imageSize) || imageSize < 0 || imageSize > previewLimit)
    fail(413, 'L’aperçu JPG doit faire au maximum 8 Mio.');
  if (imageSize ? !/^[a-f0-9]{64}$/.test(imageHash ?? '') : imageHash !== undefined)
    fail(400, 'Métadonnées de l’aperçu incorrectes.');
  const size = total - imageSize;
  if (!Number.isSafeInteger(size) || size < 1024 || size > limit) fail(413, 'Taille attendue entre 1 Kio et 512 Mio.');
  const expected = req.headers['x-sha256'];
  if (!/^[a-f0-9]{64}$/.test(expected ?? '')) fail(400, 'Empreinte SHA-256 manquante.');
  const hash = createHash('sha256');
  const first = Buffer.alloc(52);
  const image = Buffer.alloc(imageSize);
  let length = 0;
  const file = await fs.promises.open(path, 'wx', 0o600);
  try {
    for await (const chunk of req) {
      const split = Math.max(0, size - length);
      const part = chunk.subarray(0, split);
      if (length < first.length) part.copy(first, length);
      if (chunk.length > split) chunk.copy(image, Math.max(0, length-size), split);
      length += chunk.length;
      if (length > total) fail(413, 'Envoi trop volumineux.');
      hash.update(part);
      if (part.length) await file.writeFile(part);
    }
    if (length !== total || hash.digest('hex') !== expected) fail(422, 'Envoi incomplet ou modifié. Réessaie.');
    const content = { sha: expected, size, tick: valley(first) };
    if (imageSize) {
      if (digest(image).toString('hex') !== imageHash) fail(422, 'Aperçu modifié pendant le transfert.');
      checkJpeg(image);
      const jpg = await fs.promises.open(imagePath, 'wx', 0o600);
      try { await jpg.writeFile(image); await jpg.sync(); } finally { await jpg.close(); }
      content.preview = { sha:imageHash, size:imageSize };
    }
    await file.sync();
    return content;
  } finally { await file.close(); }
}

export function relay(dir, tls, publicOrigin = '') {
  fs.mkdirSync(dir, { recursive:true, mode:0o700 });
  const access = join(dir, 'access.json'), index = join(dir, 'state.json');
  if (!fs.existsSync(access)) atomic(access, { admin:secret(), players:secret() });
  const keys = read(access);
  if (![keys.admin,keys.players].every(k => typeof k === 'string' && /^[\w-]{32,128}$/.test(k)) || keys.admin === keys.players)
    throw Error('Clés distinctes de 32 à 128 caractères requises dans access.json.');
  if (!fs.existsSync(index)) {
    if (fs.readdirSync(dir).some(f => /\.(save|jpg)$/.test(f))) throw Error('Index manquant. Restaure state.json.');
    atomic(index, { versions:[], lease:null });
  }
  let state = read(index), uploading = false;
  const save = sha => join(dir, sha + '.save');
  const preview = sha => join(dir, sha + '.jpg');
  const valid = (file, path) => /^[a-f0-9]{64}$/.test(file.sha) && fs.statSync(path(file.sha)).size === file.size;
  if (!Array.isArray(state.versions) || state.versions.length > 5 || state.versions.some(v =>
    !valid(v,save) || (v.preview && !valid(v.preview,preview)))) throw Error('Historique incomplet.');
  function prune() {
    const keep = new Set(state.versions.map(v => v.sha + '.save'));
    for (const v of state.versions) if (v.preview) keep.add(v.preview.sha + '.jpg');
    for (const name of fs.readdirSync(dir)) {
      if ((/^[a-f0-9]{64}\.(save|jpg)$/.test(name) && !keep.has(name)) || /^upload-[a-f0-9-]{36}\.part$/.test(name))
        fs.unlinkSync(join(dir, name));
    }
  }
  prune();
  function commit(next) {
    atomic(index, next);
    state = next;
  }
  function publish(content, author) {
    const version = { ...content, id:(state.versions[0]?.id ?? 0) + 1, author, date:Date.now() };
    commit({ lease:null, versions:[version,...state.versions].slice(0,5) });
    try { prune(); } catch { console.warn('Nettoyage à vérifier dans data au prochain redémarrage.'); }
  }

  async function handle(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob:; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'");
    const url = req.url, h = req.headers, method = req.method;
    const json = (body, status = 200) => {
      res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(body));
    };
    try {
      if (method === 'GET' && assets.has(url)) {
        const [file,type] = assets.get(url);
        res.setHeader('Content-Type', type + '; charset=utf-8');
        return res.end(fs.readFileSync(join(here,file)));
      }
      if (!url.startsWith('/api/')) fail(404, 'Introuvable.');
      const auth = h.authorization || '';
      const admin = equal(auth, 'Bearer ' + keys.admin);
      if (!admin && !equal(auth, 'Bearer ' + keys.players)) fail(401, 'Clé d’accès incorrecte.');
      if (admin && h['x-invite'] === '1') fail(403, 'La clé administrateur doit être saisie sur le site.');
      if (method === 'GET' && url === '/api/invite') {
        if (!admin) fail(403, 'Accès administrateur requis.');
        return json({ fragment:'#key=' + keys.players, publicOrigin });
      }
      const token = h['x-session'] ?? '';
      const owner = () => !!state.lease && equal(token, state.lease.token);
      const view = () => {
        const {lease, versions} = state;
        return { admin, versions, uploading, lease:lease && {
          name:lease.name, since:lease.since, id:lease.id, mine:owner(), joinUrl:lease.joinUrl ?? ''
        }};
      };
      if (method === 'GET' && url === '/api/state') return json(view());
      if (method === 'GET' && (url.startsWith('/api/save/') || url.startsWith('/api/preview/'))) {
        const jpg = url.startsWith('/api/preview/');
        const version = state.versions.find(v => url === (jpg ? '/api/preview/' : '/api/save/') + v.id);
        const v = jpg ? version?.preview : version;
        if (!v) fail(404, 'Version ou aperçu indisponible.');
        res.writeHead(200, {
          'Content-Type':jpg ? 'image/jpeg' : 'application/octet-stream', 'Content-Length':v.size,
          'Content-Disposition':jpg ? 'inline; filename="valley.jpg"' : 'attachment; filename="valley.save"', 'X-SHA256':v.sha
        });
        return await pipeline(fs.createReadStream(jpg ? preview(v.sha) : save(v.sha)), res);
      }
      if (uploading) fail(409, 'Publication en cours. Attends la fin du transfert.');
      const latest = state.versions[0];
      if (h['x-base'] !== String(latest?.id ?? 0)) fail(409, 'Version dépassée. Actualise la page.');
      if (method === 'POST' && url === '/api/claim') {
        if (state.lease) fail(409, 'La partie est déjà réservée.');
        if (!latest && !admin) fail(403, 'Un administrateur doit déposer la première partie.');
        let name;
        try { name = decodeURIComponent(h['x-name'] ?? '').trim(); } catch { fail(400, 'Pseudo invalide.'); }
        if (!/^[\p{L}\p{N} _.-]{1,32}$/u.test(name) || !/^[a-f0-9-]{36}$/.test(token))
          fail(400, 'Vérifie ton pseudo et ta session.');
        commit({ ...state, lease:{ name, token, id:randomUUID(), since:Date.now() } });
      } else if (method === 'POST' && url === '/api/join') {
        if (!owner() || h['x-lease'] !== state.lease.id) fail(409, 'Seul l’hôte actuel peut changer le lien.');
        const joinUrl = joinLink(h['x-join-url']);
        commit({ ...state, lease:{ ...state.lease, joinUrl } });
      } else if (method === 'POST' && url === '/api/release') {
        if (!state.lease || (!owner() && !admin) || h['x-lease'] !== state.lease.id)
          fail(409, 'Cette session ne t’appartient plus.');
        commit({ ...state, lease:null });
      } else if (method === 'PUT' && url === '/api/save') {
        if (!owner() || h['x-lease'] !== state.lease.id) fail(409, 'Réservation absente ou remplacée.');
        uploading = true;
        const tmp = join(dir, 'upload-' + randomUUID() + '.part');
        const imagePath = join(dir, 'upload-' + randomUUID() + '.part');
        try {
          const content = await storeUpload(req, tmp, imagePath);
          if (latest && content.tick <= latest.tick)
            fail(409, 'Cette sauvegarde n’a pas avancé. Vérifie le fichier choisi ou libère la partie sans publier.');
          fs.renameSync(tmp, save(content.sha));
          if (content.preview) fs.renameSync(imagePath, preview(content.preview.sha));
          publish(content, state.lease.name);
        } finally {
          uploading = false;
          fs.rmSync(tmp, {force:true});
          fs.rmSync(imagePath, {force:true});
        }
      } else if (method === 'POST' && url === '/api/restore') {
        if (!admin) fail(403, 'Accès administrateur requis.');
        if (state.lease) fail(409, 'Une session est en cours.');
        const old = state.versions.find(v => String(v.id) === h['x-version']);
        if (!old || old === latest) fail(400, 'Version à restaurer invalide.');
        publish(old, 'Restauration v' + old.id);
      } else fail(404, 'Action inconnue.');
      json(view());
    } catch (e) {
      if (res.headersSent || res.destroyed) return;
      if (!e.status) console.error('Erreur de transfert', e.code ?? 'interne');
      json({ error:e.status ? e.message : 'Transfert impossible. Vérifie le stockage et réessaie.' }, e.status || 500);
    }
  }
  const server = tls ? https.createServer(tls, handle) : http.createServer(handle);
  server.requestTimeout = 900000;
  return server;
}

export function listenAddress(ip, tls, proxy) {
  // Les anciennes instances et les démarrages manuels sans IP gardent leur portée initiale.
  if (ip === undefined) return tls || proxy ? '0.0.0.0' : '127.0.0.1';
  if (!isIPv4(ip)) throw Error('IPv4 invalide. Vérifie Network and Ports dans AMP.');
  return ip;
}

export async function instanceAddress(ip, tls, proxy, port, mode = 'amp', host = '') {
  const bind = listenAddress(ip, tls, proxy);
  if (!['amp', 'direct'].includes(mode)) throw Error('Vérifie le mode d’écoute dans Relais Valley.');
  const value = host.trim().toLowerCase();
  if (!value && mode === 'amp') return { bind, publicOrigin:'' };

  // Ne jamais accepter de chemin, d’identifiants ou de clé dans l’adresse publique.
  const match = /^(?:https:\/\/)?([a-z0-9.-]{1,253})(?::([1-9]\d{0,4}))?\/?$/.exec(value);
  const name = match?.[1];
  const publicPort = Number(match?.[2] ?? (tls ? port : 443));
  const domain = name && (name === 'localhost' || name.includes('.')) && domainToASCII(name) === name &&
    name.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
  if (!name || name === '0.0.0.0' || (!isIPv4(name) && !domain) || publicPort > 65535)
    throw Error('Relais Valley — renseigne une IPv4 ou un domaine valide, par exemple valley.exemple.fr ou valley.exemple.fr:47853.');
  const publicOrigin = 'https://' + name + (publicPort === 443 ? '' : ':' + publicPort);
  if (mode === 'amp') return { bind, publicOrigin };

  let address = name;
  if (!isIPv4(name)) {
    try { address = (await lookup(name, { family:4 })).address; }
    catch { throw Error('Relais Valley — impossible de résoudre le domaine en IPv4. Vérifie le DNS ou utilise le mode AMP.'); }
  }
  if (address === '0.0.0.0' || (bind !== '0.0.0.0' && bind !== address))
    throw Error('Relais Valley — adresse incompatible avec Network and Ports. Vérifie l’IPv4 ou utilise le mode AMP.');
  return { bind:address, publicOrigin };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = join(here, 'data');
  const port = Number(process.argv[2] ?? 47853);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Port incorrect.');
  const tls = fs.existsSync(join(dir,'cert.pem')) || fs.existsSync(join(dir,'key.pem'))
    ? { cert:fs.readFileSync(join(dir,'cert.pem')), key:fs.readFileSync(join(dir,'key.pem')) } : null;
  const { bind, publicOrigin } = await instanceAddress(process.argv[3], tls,
    fs.existsSync(join(dir, 'proxy.enabled')), port, process.argv[4], process.argv[5]);
  const server = relay(dir, tls, publicOrigin);
  const input = createInterface({input:process.stdin});
  function stop() {
    input.close();
    process.stdin.pause();
    server.close(() => console.log('Relais arrêté.'));
    server.closeIdleConnections();
  }
  input.on('line', line => { if (line.trim() === 'stop') stop(); });
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  server.once('error', error => {
    if (error.code === 'EADDRNOTAVAIL') {
      console.error("L’IP " + bind + " n’est pas disponible dans cette instance. Vérifie Network and Ports et le réseau Docker.");
    } else if (error.code === 'EADDRINUSE') {
      console.error("Le port TCP " + port + " est déjà utilisé sur " + bind + ". Vérifie Network and Ports.");
    } else throw error;
    input.close();
    process.stdin.pause();
    process.exitCode = 1;
  });
  server.listen(port, bind, () => {
    console.log("Relais Valley prêt sur " + (tls ? 'https' : 'http') + "://" + bind + ":" + port);
    if (publicOrigin) console.log('Adresse des invitations : ' + publicOrigin + '/');
    if (!tls && !bind.startsWith('127.')) {
      console.warn('En HTTP, les clés circulent en clair. Réserve ce port à un réseau de confiance ou au proxy HTTPS.');
    }
    console.log('Clés privées dans data/access.json. Une seule instance par dossier.');
  });
}
