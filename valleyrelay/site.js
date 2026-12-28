const $ = id => document.getElementById(id);
const show = (id, yes) => { $(id).hidden = !yes; };
const text = (id, value) => { $(id).textContent = value; };
const date = ms => new Date(ms).toLocaleString('fr-FR', {dateStyle:'short',timeStyle:'short'});
const size = n => (n / 1048576).toFixed(2).replace('.', ',') + ' Mio';
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
async function sha(data) {
  if (crypto.subtle) return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', data)));
  return sha256Http(data);
}

// Sans Web Crypto en HTTP, conserver le même contrôle SHA-256 des fichiers (FIPS 180-4).
async function sha256Http(data) {
  const k = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  const sum = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,
    0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const rotate = (x,n) => (x >>> n) | (x << (32-n));
  const w = new Uint32Array(64);
  const input = new DataView(data);
  // Seul le dernier bloc incomplet et le bourrage nécessitent une copie.
  const rest = data.byteLength % 64, end = data.byteLength - rest;
  const tail = new DataView(new ArrayBuffer(rest < 56 ? 64 : 128));
  new Uint8Array(tail.buffer).set(new Uint8Array(data, end));
  tail.setUint8(rest, 0x80);
  tail.setBigUint64(tail.byteLength - 8, BigInt(data.byteLength) * 8n);
  for (let offset = 0; offset < end + tail.byteLength; offset += 64) {
    if (offset && offset % (4 * 1048576) === 0) await new Promise(resolve => setTimeout(resolve, 0));
    const block = offset < end ? input : tail;
    const start = offset < end ? offset : offset - end;
    for (let i=0; i<16; i++) w[i] = block.getUint32(start + 4*i);
    for (let i=16; i<64; i++) {
      const x = w[i-15], y = w[i-2];
      w[i] = w[i-16] + (rotate(x,7) ^ rotate(x,18) ^ (x >>> 3)) +
        w[i-7] + (rotate(y,17) ^ rotate(y,19) ^ (y >>> 10));
    }
    let [a,b,c,d,e,f,g,h] = sum;
    for (let i=0; i<64; i++) {
      const t1 = h + (rotate(e,6) ^ rotate(e,11) ^ rotate(e,25)) + ((e & f) ^ (~e & g)) + k[i] + w[i];
      const t2 = (rotate(a,2) ^ rotate(a,13) ^ rotate(a,22)) + ((a & b) ^ (a & c) ^ (b & c));
      h=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
    }
    sum[0]+=a; sum[1]+=b; sum[2]+=c; sum[3]+=d;
    sum[4]+=e; sum[5]+=f; sum[6]+=g; sum[7]+=h;
  }
  return Array.from(sum, word => word.toString(16).padStart(8,'0')).join('');
}

const invitation = new URLSearchParams(location.hash.slice(1)).get('key');
if (invitation !== null) {
  history.replaceState(null, '', location.pathname);
  delete sessionStorage.keyValley;
}
window.addEventListener('hashchange', () => {
  if (new URLSearchParams(location.hash.slice(1)).has('key')) location.reload();
});
let key = invitation ?? sessionStorage.keyValley ?? '', name = localStorage.nameValley || '';
let invited = invitation !== null;
let token = localStorage.sessionValley || '', state, chosen, picture, slot, busy = false;
$('name').value = name;
function notice(message = '', error = false) {
  text('notice', message);
  $('notice').classList.toggle('error', error);
  show('notice', message);
}
async function run(action) {
  if (busy) return;
  busy = true;
  notice();
  document.querySelectorAll('button,input').forEach(el => el.disabled = true);
  try { await action(); }
  catch (e) {
    if (e.name !== 'AbortError') notice(e.message, true);
    if (state) await refresh().catch(() => {});
  } finally {
    busy = false;
    document.querySelectorAll('button,input').forEach(el => el.disabled = false);
    updatePublish();
  }
}
function click(id, action) { $(id).onclick = () => run(action); }
async function api(path, method = 'GET', extra = {}, body) {
  const headers = { Authorization:'Bearer ' + key, 'X-Session':token,
    'X-Base':String(state?.versions[0]?.id ?? 0), 'X-Lease':state?.lease?.id ?? '', ...extra };
  if (invited) headers['X-Invite'] = '1';
  const res = await fetch('/api/' + path, { method, headers, body, redirect:'error' });
  if (!res.ok) {
    let message = 'Réponse du serveur ' + res.status + '. Vérifie la connexion et la limite d’envoi du proxy.';
    try { message = (await res.json()).error || message; } catch {}
    throw new Error(message);
  }
  return /^(save|preview)\//.test(path) ? res.arrayBuffer() : res.json();
}
async function readAsset(path, info) {
  const data = await api(path);
  if (data.byteLength !== info.size || await sha(data) !== info.sha) throw new Error('Téléchargement incomplet. Réessaie.');
  return data;
}
async function readVersion(v) {
  notice('Réception et contrôle de la version ' + v.id + '…');
  const save = await readAsset('save/' + v.id, v);
  const jpg = v.preview && await readAsset('preview/' + v.id, v.preview);
  return {save, jpg};
}

// Archive ZIP sans compression. Un seul téléchargement conserve les noms associés.
function zipPair(save, jpg, published) {
  const stamp = new Date(published);
  const table = Uint32Array.from({length:256}, (_, n) => {
    for (let i=0; i<8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
    return n;
  });
  const parts = [], directory = [];
  let offset = 0, dirSize = 0;
  for (const [filename, buffer] of [['valley.save',save],['valley.jpg',jpg]]) {
    const name = new TextEncoder().encode(filename), length = buffer.byteLength;
    let crc = -1;
    for (const byte of new Uint8Array(buffer)) crc = (crc >>> 8) ^ table[(crc ^ byte) & 255];
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0,0x04034b50,true);
    local.setUint16(4,20,true);
    local.setUint16(10,(stamp.getHours()<<11) | (stamp.getMinutes()<<5) | (stamp.getSeconds()>>1),true);
    local.setUint16(12,((stamp.getFullYear()-1980)<<9) | ((stamp.getMonth()+1)<<5) | stamp.getDate(),true);
    local.setUint32(14,~crc,true);
    local.setUint32(18,length,true);
    local.setUint32(22,length,true);
    local.setUint16(26,name.length,true);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0,0x02014b50,true);
    entry.setUint16(4,20,true);
    new Uint8Array(entry.buffer).set(new Uint8Array(local.buffer,4),6);
    entry.setUint32(42,offset,true);
    parts.push(local,name,buffer);
    directory.push(entry,name);
    offset += 30 + name.length + length;
    dirSize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);
  end.setUint16(8,2,true);
  end.setUint16(10,2,true);
  end.setUint32(12,dirSize,true);
  end.setUint32(16,offset,true);
  return new Blob([...parts,...directory,end], {type:'application/zip'});
}
async function download(v) {
  const {save,jpg} = await readVersion(v);
  const file = jpg ? zipPair(save,jpg,v.date) : new Blob([save]);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = jpg ? 'valley-v' + v.id + '.zip' : 'valley.save';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  notice(jpg ? 'Extrais le ZIP puis place valley.save et valley.jpg dans saves. Si tu les renommes, garde le même numéro.'
    : 'Copie sans aperçu vérifiée. Place-la dans saves sous un nom libre avant de lancer Dirt Town.');
}
function clearSelection() {
  slot = null;
  $('file').value = '';
  select(null);
  show('installed',false);
  show('useSlot',false);
}
async function thumbnail(button, v) {
  try {
    const data = await readAsset('preview/' + v.id, v.preview);
    if (!button.isConnected) return;
    const img = new Image();
    img.alt = 'Agrandir la carte v' + v.id;
    img.src = URL.createObjectURL(new Blob([data], {type:'image/jpeg'}));
    button.replaceChildren(img);
    button.onclick = () => {
      text('mapTitle','Vue de dessus · v' + v.id);
      $('fullMap').src = img.src;
      $('mapView').showModal();
    };
  } catch { button.textContent = 'Aperçu indisponible'; }
}
$('closeMap').onclick = () => $('mapView').close();
function row(v, latest) {
  const el = document.createElement('div');
  el.className = 'version';
  const add = (tag, content, parent = el) => {
    const child = document.createElement(tag);
    child.textContent = content;
    parent.append(child);
    return child;
  };
  add('b', 'v' + v.id);
  if (v.preview) {
    const thumb = add('button','Aperçu…');
    thumb.className = 'mapThumb';
    thumbnail(thumb,v);
  }
  const title = add('div', v.author + (latest ? ' · Dernière version' : ''));
  add('span', date(v.date) + '  ·  ' + size(v.size) + '  ·  ' + v.tick.toLocaleString('fr-FR') + ' ticks', title);
  const action = (label, fn) => {
    const b = add('button',label);
    b.className = 'link';
    b.onclick = () => run(fn);
  };
  action(v.preview ? 'Télécharger le ZIP' : 'Télécharger le .save', () => download(v));
  if (state.admin && !latest && !state.lease) action('Restaurer', async () => {
    if (!confirm('Créer une nouvelle version à partir de la v' + v.id + ' ? Seules cinq versions seront conservées.')) return;
    render(await api('restore','POST',{'X-Version': String(v.id)}));
    notice('Version restaurée. La prochaine session partira de cette copie.');
  });
  return el;
}
function render(next) {
  if (state?.lease?.id !== next.lease?.id) clearSelection();
  if (state?.lease?.id !== next.lease?.id || state?.lease?.joinUrl !== next.lease?.joinUrl)
    $('joinUrl').value = next.lease?.mine ? next.lease.joinUrl || '' : '';
  state = next;
  const {admin,lease,versions} = state, current = versions[0], mine = lease?.mine;
  show('login',false);
  show('room',true);
  show('account',true);
  text('who', (name || 'Invité') + (admin ? ' · Admin' : ''));
  show('invite', admin);
  text('badge', lease ? (mine ? 'Tu as la main' : 'Occupé') : (current ? 'Disponible' : 'Initialisation'));
  $('badge').classList.toggle('busy', !!lease);
  text('heading', lease ? lease.name + ' héberge' : current ? 'La partie est libre' : 'Première sauvegarde');
  text('detail', lease ? 'Réservation du ' + date(lease.since) + '. ' +
    (mine ? (current ? 'Installe ou télécharge la v' + current.id + ' avant de lancer le jeu via Steam.' : 'Dépose ta meilleure sauvegarde locale pour démarrer.') :
      (lease.joinUrl ? 'Le lien de la partie est disponible.' : 'En attente du lien de l’hôte.'))
    : current ? 'Réserve la v' + current.id + ' de ' + current.author + ' pour héberger la prochaine session.' :
      admin ? 'Prends la main pour importer ta partie Valley.' : 'Un administrateur doit importer la partie de départ.');
  show('claim', !lease && (admin || current));
  show('nickname', !name && !lease && (admin || current));
  show('release', lease && (mine || admin));
  text('release', mine ? 'Libérer sans publier' : 'Débloquer la session');
  show('download', mine && current);
  text('download', current?.preview ? 'Télécharger le ZIP' : 'Télécharger');
  show('install', mine && current && window.showDirectoryPicker);
  show('editJoin', mine && current);
  show('removeJoin', mine && lease.joinUrl);
  text('saveJoin', lease?.joinUrl ? 'Mettre à jour le lien' : 'Partager le lien');
  show('joinPanel', lease?.joinUrl && !mine);
  $('join').removeAttribute('href');
  text('joinHint', '');
  if (lease?.joinUrl && !mine) {
    const url = new URL(lease.joinUrl);
    $('join').href = url.href;
    text('joinHint', url.protocol === 'steam:'
      ? 'Si Steam ne s’ouvre pas, copie le lien et colle-le dans « Rejoindre une partie » dans Dirt Town.'
      : 'Lien externe vers ' + url.hostname);
  }
  show('publish', mine);
  show('file', mine);
  text('instructions', mine ? 'Jeu fermé, sélectionne ensemble le .save et le .jpg du même emplacement avec Ctrl + clic. Vérifie l’heure et la carte.' :
    'Seul l’hôte peut publier. La publication libère la partie et conserve les cinq dernières versions.');
  text('count', versions.length + ' / 5');
  for (const img of $('versions').querySelectorAll('img')) URL.revokeObjectURL(img.src);
  $('versions').replaceChildren(...versions.map((v,i) => row(v,i === 0)));
}
async function refresh() { render(await api('state')); }

async function login() {
  if (invited && !/^[\w-]{32,128}$/.test(key)) throw new Error('Lien d’invitation incomplet. Demande un nouveau lien à l’hôte.');
  if (sessionStorage.pendingValley) {
    token = sessionStorage.pendingValley;
    if ((await api('state')).lease?.mine) localStorage.sessionValley = token;
    token = localStorage.sessionValley || '';
    delete sessionStorage.pendingValley;
  }
  await refresh();
  invited = false;
  sessionStorage.keyValley = key;
  localStorage.nameValley = name;
  $('key').value = '';
}
$('enter').onsubmit = e => {
  e.preventDefault();
  name = $('name').value.trim();
  key = $('key').value.trim();
  invited = false;
  run(login);
};
click('invite', async () => {
  const { fragment, publicOrigin } = await api('invite');
  const origin = publicOrigin || location.origin;
  const link = origin + '/' + fragment;
  try {
    await navigator.clipboard.writeText(link);
    notice('Lien joueur copié pour ' + origin + '. Partage-le uniquement avec tes amis.');
  } catch {
    prompt('Copie ce lien privé pour tes amis', link);
  }
});
click('logout', async () => {
  if (state.lease?.mine && !confirm('Ta réservation restera active. Reviens avec le même navigateur pour publier.')) return;
  delete sessionStorage.keyValley;
  location.reload();
});
click('refresh', refresh);
$('editJoin').onsubmit = e => {
  e.preventDefault();
  run(async () => {
    const link = $('joinUrl').value.trim();
    if (!link) throw new Error('Colle le lien de ta partie.');
    render(await api('join','POST',{'X-Join-Url':encodeURIComponent(link)}));
    notice('Lien partagé avec les joueurs de la salle.');
  });
};
click('removeJoin', async () => {
  render(await api('join','POST',{'X-Join-Url':''}));
  notice('Lien retiré. Tu gardes la main sur la partie.');
});
click('copyJoin', async () => {
  const link = state.lease.joinUrl;
  try {
    await navigator.clipboard.writeText(link);
    notice('Lien de la partie copié.');
  } catch {
    prompt('Copie le lien de la partie', link);
  }
});
click('claim', async () => {
  const nickname = name || $('hostName').value.trim();
  if (!/^[\p{L}\p{N} _.-]{1,32}$/u.test(nickname)) throw new Error('Choisis un pseudo avec des lettres ou des chiffres.');
  // getRandomValues reste disponible en HTTP. Le serveur attend 36 caractères.
  token = crypto.randomUUID?.() ?? hex(crypto.getRandomValues(new Uint8Array(18)));
  // Conserver le jeton même si la réponse se perd après la réservation.
  sessionStorage.pendingValley = token;
  try {
    const next = await api('claim','POST',{'X-Name':encodeURIComponent(nickname)});
    name = localStorage.nameValley = nickname;
    render(next);
    localStorage.sessionValley = token;
    delete sessionStorage.pendingValley;
  } catch (error) {
    if (await api('state').then(s => s.lease?.mine)) localStorage.sessionValley = token;
    token = localStorage.sessionValley || '';
    delete sessionStorage.pendingValley;
    throw error;
  }
});
click('release', async () => {
  if (!confirm('Libérer la partie sans envoyer de fichier ? L’hôte actuel ne pourra plus publier avec cette réservation.')) return;
  render(await api('release','POST'));
  notice('Partie libérée. La version sur le serveur est inchangée.');
});
click('download', () => download(state.versions[0]));
async function optionalFile(dir, filename) {
  try { return await dir.getFileHandle(filename); }
  catch (e) { if (e.name !== 'NotFoundError') throw e; return null; }
}
async function installFile(dir, filename, data, hash) {
  const target = await dir.getFileHandle(filename,{create:true});
  if ((await target.getFile()).size) throw new Error('Emplacement occupé.');
  const writer = await target.createWritable();
  await writer.write(data);
  await writer.close();
  if (await sha(await (await target.getFile()).arrayBuffer()) !== hash)
    throw new Error('Copie locale à vérifier pour ' + filename);
}
click('install', async () => {
  const dir = await window.showDirectoryPicker({mode:'readwrite'});
  if (dir.name.toLowerCase() !== 'saves') throw new Error('Choisis le dossier saves de ton compte Dirt Town.');
  const v = state.versions[0], {save,jpg} = await readVersion(v);
  let base;
  for (let i=1;i<=99;i++) {
    const stem = i === 1 ? 'valley' : 'valley.' + i;
    if (await optionalFile(dir, stem + '.save') || await optionalFile(dir, stem + '.jpg')) continue;
    base = stem;
    break;
  }
  if (!base) throw new Error('Aucun emplacement libre.');
  const filename = base + '.save';
  if (jpg) await installFile(dir, base + '.jpg',jpg,v.preview.sha);
  await installFile(dir,filename,save,v.sha);
  clearSelection();
  slot = {dir,base};
  text('installed', 'Charge ' + filename + ' dans Dirt Town puis invite tes amis via Steam.');
  show('installed',true);
  show('useSlot',true);
  notice('Installation vérifiée pour ' + filename + (jpg ? ' et ' + base + '.jpg' : '') + '. Au retour, clique sur « Relire la copie installée ».');
});
function updatePublish() {
  $('publish').disabled = busy || !chosen || (!picture && !$('noJpg').checked);
}
function select(file, image = null) {
  chosen = picture = null;
  $('noJpg').checked = false;
  $('jpg').value = '';
  if ($('localMap').src) URL.revokeObjectURL($('localMap').src);
  $('localMap').removeAttribute('src');
  show('localMap',false);
  show('missing',false);
  text('selected','');
  updatePublish();
  if (!file) return;
  if (!/\.save$/i.test(file.name)) throw new Error('Choisis la sauvegarde .save.');
  chosen = file;
  show('missing',true);
  text('selected', file.name + ' · ' + date(file.lastModified) + ' · ' + size(file.size));
  if (image) {
    const expected = file.name.replace(/\.save$/i,'.jpg');
    if (image.name.toLowerCase() !== expected.toLowerCase()) throw new Error('Pour ' + file.name + ', choisis ' + expected + '.');
    if (!image.size || image.size > 8*1048576) throw new Error('Choisis un JPG de 8 Mio maximum.');
    picture = image;
    $('localMap').src = URL.createObjectURL(image);
    show('localMap',true);
    show('missing',false);
    text('selected', $('selected').textContent + ' · ' + image.name + ' à ' + date(image.lastModified));
  }
  updatePublish();
}
$('file').onchange = () => run(() => {
  const files = Array.from($('file').files);
  select(null);
  const save = files.find(f => /\.save$/i.test(f.name));
  if (!save || files.length > 2) throw new Error('Sélectionne un seul .save et son .jpg.');
  select(save, files.find(f => f !== save));
});
$('jpg').onchange = () => run(() => select(chosen, $('jpg').files[0]));
$('noJpg').onchange = updatePublish;
click('useSlot', async () => {
  $('file').value = '';
  select(null);
  const save = await slot.dir.getFileHandle(slot.base + '.save');
  const image = await optionalFile(slot.dir, slot.base + '.jpg');
  select(await save.getFile(), image && await image.getFile());
});
click('publish', async () => {
  const f = chosen, jpg = picture;
  if (!f || f.size < 1024 || f.size > 512*1048576) throw new Error('Choisis une partie Valley entre 1 Kio et 512 Mio.');
  if (!jpg && !$('noJpg').checked) throw new Error('Ajoute le JPG de cette sauvegarde.');
  if (jpg) await $('localMap').decode();
  if (!confirm('Jeu fermé, publier ' + f.name + ' du ' + date(f.lastModified) +
      (jpg ? ' avec ' + jpg.name : ' sans aperçu') + ' et libérer la partie ?')) return;
  notice('Vérification et publication en cours. Garde cette page ouverte…');
  const headers = {'X-SHA256':await sha(await f.arrayBuffer())};
  if (jpg) {
    headers['X-Preview-Size'] = String(jpg.size);
    headers['X-Preview-SHA256'] = await sha(await jpg.arrayBuffer());
  }
  render(await api('save', 'PUT', headers, jpg ? new Blob([f,jpg]) : f));
  notice('Version ' + state.versions[0].id + ' publiée. La partie est disponible pour le prochain hôte.');
});
if (location.protocol === 'http:') {
  const warning = document.createElement('p');
  warning.textContent = 'En HTTP, ta clé circule en clair. Utilise cette adresse uniquement sur un réseau de confiance.';
  $('key').after(warning);
}
if (key || invited) run(login);

// Les joueurs en attente voient la publication sans actualiser la page.
setInterval(async () => {
  if (!state || busy || document.hidden) return;
  const previous = state;
  try {
    const next = await api('state');
    if (!busy && previous === state &&
        (previous.lease?.id !== next.lease?.id || previous.lease?.joinUrl !== next.lease?.joinUrl ||
         previous.versions[0]?.id !== next.versions[0]?.id)) {
      render(next);
      notice('La salle a été mise à jour.');
    }
  } catch { /* Le bouton Actualiser permet de diagnostiquer la connexion. */ }
}, 15000);
