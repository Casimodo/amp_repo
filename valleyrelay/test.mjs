import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { runInNewContext } from 'node:vm';
import { createHash, randomUUID } from 'node:crypto';
import { instanceAddress, listenAddress, relay } from './server.mjs';

test('adresse IPv4 de l’instance prioritaire avec et sans HTTPS', () => {
  for (const tls of [false,true]) {
    for (const proxy of [false,true]) {
      for (const ip of ['192.0.2.10','127.0.0.1','0.0.0.0']) {
        assert.equal(listenAddress(ip,tls,proxy),ip);
      }
      assert.equal(listenAddress(undefined,tls,proxy),tls || proxy ? '0.0.0.0' : '127.0.0.1');
    }
  }
  for (const ip of ['','localhost','{{$ApplicationIPBinding}}','::','999.0.0.1']) {
    assert.throws(() => listenAddress(ip,false,false), /IPv4 invalide/);
  }
});

test('adresse publique de la salle et écoute directe ou derrière un proxy', async () => {
  const config = (host, mode = 'amp', tls = false, ip = '0.0.0.0') =>
    instanceAddress(ip, tls, false, 47853, mode, host);
  assert.deepEqual(await config(''), {bind:'0.0.0.0', publicOrigin:''});
  assert.deepEqual(await config('Valley.example', 'amp', false, '127.0.0.1'),
    {bind:'127.0.0.1', publicOrigin:'https://valley.example'});
  assert.deepEqual(await config('https://valley.example:8443/'),
    {bind:'0.0.0.0', publicOrigin:'https://valley.example:8443'});
  assert.deepEqual(await config('192.0.2.10','direct',true),
    {bind:'192.0.2.10', publicOrigin:'https://192.0.2.10:47853'});
  assert.deepEqual(await config('localhost:443','direct',true),
    {bind:'127.0.0.1', publicOrigin:'https://localhost'});
  await assert.rejects(config('192.0.2.10','direct',true,'127.0.0.1'), /Network and Ports/);
  await assert.rejects(config('','direct'), /IPv4/);
  await assert.rejects(config('valley.example','unknown'), /mode/);
  for (const host of ['0.0.0.0','127.1','999.0.0.1','::1','bad..name','-test.example','0x7f.1',
    'http://site.example','user@site.example','site.example:0','site.example:65536',
    'site.example/#key=secret','site.example/path','site.example?test','site.example" arg']) {
    await assert.rejects(config(host), /IPv4/);
  }
});

test('AMP installe les quatre fichiers à la racine avant le lancement', () => {
  const read = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8');
  const model = read('valleyrelay.kvp').split(/\r?\n/);
  assert(model.includes('App.RootDir=./valleyrelay/'));
  assert(model.includes('Meta.ConfigManifest=valleyrelayconfig.json'));
  const [host,mode] = JSON.parse(read('valleyrelayconfig.json'));
  assert.equal(host.FieldName, 'PublicHost');
  assert.equal(host.DefaultValue, '');
  assert.equal(mode.FieldName, 'BindingMode');
  assert.equal(mode.DefaultValue, 'amp');
  assert.deepEqual(Object.keys(mode.EnumValues).sort(), ['amp','direct']);
  assert(model.includes('App.CommandLineArgs="{{$FullRootDir}}server.mjs" {{$WebPort}} {{$ApplicationIPBinding}} {{BindingMode}} "{{PublicHost}}"'));
  assert(model.includes('App.UpdateSources=@IncludeJson[valleyrelayupdates.json]'));
  assert(model.includes('App.PreStartStages=@IncludeJson[valleyrelaystart.json]'));
  const stages = JSON.parse(read('valleyrelayupdates.json'));
  const files = ['index.html','server.mjs','site.css','site.js'];
  const urls = stages.map(stage => new URL(stage.UpdateSourceData));
  assert.deepEqual(urls.map(url => url.pathname.split('/').pop()).sort(), files);
  assert.equal(new Set(urls.map(url => new URL('.', url).href)).size, 1);
  for (const stage of stages) {
    assert.match(stage.UpdateSourceData, /^https:\/\/raw\.githubusercontent\.com\/Casimodo\/amp_repo\/[a-f0-9]{40}\/valleyrelay\/[\w.]+$/);
    assert.equal(stage.UpdateSource, 'FetchURL');
    assert.equal(stage.UpdateSourcePlatform, 'Linux');
    assert(!stage.UpdateSourceTarget && !stage.UnzipUpdateSource && !stage.SkipOnFailure);
    assert(stage.OverwriteExistingFiles);
  }
  const [check] = JSON.parse(read('valleyrelaystart.json'));
  assert.equal(check.SkipOnFailure, false);
  for (const file of files) assert(check.UpdateSourceArgs.includes("'" + file + "'"));
});

const hash = data => createHash('sha256').update(data).digest('hex');
test('page HTTP hors localhost — saisie des clés et transferts sans crypto.subtle', async () => {
  const script = fs.readFileSync(new URL('./site.js', import.meta.url), 'utf8');
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      value:'', disabled:false, classList:{toggle() {}}, after() {}, removeAttribute() {},
      querySelector:element, querySelectorAll:() => [], replaceChildren() {}
    });
    return elements.get(id);
  }
  const sessionStorage = {};
  const context = {
    location:new URL('http://valley.example:47853/'), window:{isSecureContext:false, addEventListener() {}},
    document:{getElementById:element, createElement:() => ({}), querySelectorAll:() => []},
    URLSearchParams, sessionStorage, localStorage:{}, setInterval() {}, setTimeout,
    crypto:{getRandomValues:array => crypto.getRandomValues(array)},
    fetch:async (url,{headers}) => ({
      ok:true, json:async () => ({admin:headers.Authorization === 'Bearer admin-test', versions:[], lease:null})
    })
  };
  runInNewContext(script,context);
  assert.equal(element('button').disabled,false);
  for (const role of ['admin','players']) {
    element('name').value = 'Test';
    element('key').value = role + '-test';
    element('enter').onsubmit({preventDefault() {}});
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(sessionStorage.keyValley,role + '-test');
    assert.equal(element('invite').hidden,role !== 'admin');
  }
  await element('claim').onclick();
  assert.match(context.localStorage.sessionValley, /^[a-f0-9]{36}$/);
  for (const length of [0,1,55,56,63,64,65,120,4194305]) {
    const data = new Uint8Array(length).fill(0xa5);
    assert.equal(await context.sha(data.buffer),hash(data));
  }
});

function preview(tick) {
  // JPEG de test de 1 px, différencié par un commentaire de 1 octet.
  const pixel = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AJVAA//Z', 'base64');
  return Buffer.concat([pixel.subarray(0,2), Buffer.from([255,254,0,3,tick]), pixel.subarray(2)]);
}

function save(tick) {
  const b = Buffer.alloc(1100000);
  b.write('DIGSAVEG');
  b.writeUInt32LE(41,8);
  b.writeUInt32LE(24,20);
  b.write('sites/valley/valley.toml',24);
  b.writeUInt32LE(tick,48);
  return b;
}

test('Relais Valley • sessions, transferts, récupération et conservation', async t => {
  const dir = fs.mkdtempSync(join(tmpdir(), 'valley-relay-'));
  let srv, url;
  async function start(publicOrigin) {
    srv = relay(dir, null, publicOrigin).listen(0,'127.0.0.1');
    await once(srv,'listening');
    url = 'http://127.0.0.1:' + srv.address().port;
  }
  async function stop() {
    srv.close();
    srv.closeAllConnections();
    await once(srv,'close');
  }
  t.after(async () => {
    if (srv.listening) await stop();
    await fs.promises.rm(dir,{recursive:true,maxRetries:4,retryDelay:100});
  });
  await start('https://valley.example:8443');
  const keys = JSON.parse(fs.readFileSync(join(dir,'access.json')));
  const admin = { key:keys.admin, token:randomUUID() };
  const alice = { key:keys.players, token:randomUUID() };
  const bob = { key:keys.players, token:randomUUID() };
  let base = 0, id = '';
  async function call(who, action, body, other = {}, expected = 200) {
    const headers = {
      Authorization:'Bearer ' + who.key, 'X-Name':'Invit%C3%A9', 'X-Session':who.token,
      'X-Base':String(base), 'X-Lease':id,
      ...(body && {'X-SHA256': hash(body)}), ...other
    };
    const binary = action.startsWith('save/') || action.startsWith('preview/');
    const method = action === 'save' ? 'PUT' : ['state','invite'].includes(action) || binary ? 'GET' : 'POST';
    const r = await fetch(url + '/api/' + action, {method, headers, body});
    if (expected) assert.equal(r.status,expected,action + ' ' + r.status);
    if (r.ok && binary) return Buffer.from(await r.arrayBuffer());
    return { ...await r.json(), status:r.status };
  }
  function upload(tick, image, extra = {}, status = 200) {
    const data = save(tick);
    return call(alice,'save',Buffer.concat([data,image]),{
      'X-SHA256':hash(data), 'X-Preview-SHA256':hash(image), 'X-Preview-Size':String(image.length), ...extra
    },status);
  }
  await t.test('invitation joueur et séparation des droits', async () => {
    await call({},'invite',null,{},401);
    await call(alice,'invite',null,{},403);
    const { fragment, publicOrigin } = await call(admin,'invite');
    assert.equal(publicOrigin, 'https://valley.example:8443');
    assert.equal(fragment, '#key=' + keys.players);
    const link = new URL('/' + fragment, publicOrigin || url);
    assert.equal(link.origin, publicOrigin);
    const guest = {key:new URLSearchParams(link.hash.slice(1)).get('key'), token:''};
    assert.equal((await call(guest,'state',null,{'X-Invite':'1'})).admin, false);
    await call(admin,'state',null,{'X-Invite':'1'},403);
    assert(!JSON.stringify(await call(guest,'state')).includes(keys.admin));
  });
  await t.test('contrôle d’accès et import initial', async () => {
    assert.equal((await fetch(url + '/data/access.json')).status,404);
    await call({},'state',null,{},401);
    await call(alice,'claim',null,{},403);
    id = (await call(admin,'claim')).lease.id;
    await call(admin,'save',Buffer.alloc(10),{},413);
    await call(admin,'save',Buffer.alloc(1024),{},422);
    await call(admin,'save',save(1),{'X-SHA256':'0'.repeat(64)},422);
    const first = await call(admin,'save',save(1));
    assert.equal(first.lease,null);
    base = first.versions[0].id;
    assert.deepEqual(await call(alice,'save/1'),save(1));
    await call(alice,'preview/1',null,{},404);
    await call({},'save/1',null,{},401);
  });
  await t.test('lien de session réservé à l’hôte et retiré à la libération', async () => {
    id = (await call(alice,'claim')).lease.id;
    const update = (who, value, expected = 200) =>
      call(who,'join',null,{'X-Join-Url':encodeURIComponent(value)},expected);
    const steam = 'steam://joinlobby/5275590/123456789/987654321';
    await update(bob,steam,409);
    await update(admin,steam,409);
    for (const url of ['javascript:alert(1)','steam://run/5275590','steam://joinlobby/12/123',
      'https://user:pw@example.org','http://example.org','https://example.org/' + 'a'.repeat(2048)])
      await update(alice,url,400);
    await update(alice,steam);
    assert.equal((await call(bob,'state')).lease.joinUrl,steam);
    const web = 'https://example.org/partie?join=abc&n=2#test';
    await update(alice,web);
    assert.equal((await call(bob,'state')).lease.joinUrl,web);
    await update(alice,'');
    assert.equal((await call(bob,'state')).lease.joinUrl,'');
    await update(alice,steam);
    await call(admin,'release');
    const next = await call(alice,'claim');
    assert.equal(next.lease.joinUrl,'');
    await update(alice,steam,409);
    id = next.lease.id;
    await call(alice,'release');
  });
  await t.test('un seul hôte, même après redémarrage', async () => {
    const claims = await Promise.all([alice,bob].map(p => call(p,'claim',null,{},0)));
    assert.deepEqual(claims.map(c=>c.status).sort(),[200,409]);
    const [host,other] = claims[0].lease ? [alice,bob] : [bob,alice];
    await stop();
    await start();
    assert.equal((await call(admin,'invite')).publicOrigin, '');
    const st = await call(host,'state');
    id = st.lease.id;
    assert(st.lease.mine);
    assert(!JSON.stringify(await call(other,'state')).includes(host.token));
    await call(other,'release',null,{},409);
    await call(other,'save',save(2),{},409);
    await call(host,'save',save(1),{},409);
    await call(admin,'restore',null,{},409);
    await call(admin,'release');
    const next = await call(other,'claim');
    await call(admin,'release',null,{},409);
    await call(host,'save',save(2),{},409);
    id = next.lease.id;
    await call(other,'release');
  });
  await t.test('un aperçu invalide bloque la publication complète et garde la réservation', async () => {
    id = (await call(alice,'claim')).lease.id;
    await upload(2, Buffer.alloc(100), {}, 422);
    await upload(2, preview(2), {'X-Preview-SHA256':'0'.repeat(64)},422);
    await upload(2, preview(2), {'X-Preview-Size':'9000000'},413);
    await upload(2, preview(2), {'X-Preview-Size':'0'},400);
    await upload(2, preview(2), {'X-SHA256':'0'.repeat(64)},422);
    const st = await call(alice,'state');
    assert(st.lease.mine);
    assert.equal(st.versions.length,1);
    assert(!fs.readdirSync(dir).some(n => /\.(jpg|part)$/.test(n)));
    await call(alice,'release');
  });
  await t.test('rotation de cinq paires, conflits et restauration', async () => {
    for (let i=2;i<=7;i++) {
      id = (await call(alice,'claim')).lease.id;
      await call(alice,'join',null,{'X-Join-Url':'https://example.org/play'});
      const next = await upload(i,preview(i));
      assert(!JSON.stringify(next).includes('example.org'));
      base = next.versions[0].id;
      assert.equal(base,i);
      assert.equal(next.lease,null);
    }
    await call(bob,'claim',null,{'X-Base':'6'},409);
    await call(bob,'save/2',null,{},404);
    await call(bob,'preview/2',null,{},404);
    await call({},'preview/7',null,{},401);
    await stop();
    await start();
    for (let i=3;i<=7;i++) {
      assert.deepEqual(await call(bob,'preview/' + i),preview(i));
      assert.deepEqual(await call(bob,'save/' + i),save(i));
    }
    assert.deepEqual((await call(bob,'state')).versions.map(v => v.id),[7,6,5,4,3]);
    assert.equal(fs.readdirSync(dir).filter(n => n.endsWith('.save')).length,5);
    assert.equal(fs.readdirSync(dir).filter(n => n.endsWith('.jpg')).length,5);
    assert(!fs.readdirSync(dir).some(n => n.endsWith('.part')));
    await call(alice,'restore',null,{'X-Version':'4'},403);
    const result = await call(admin,'restore',null,{'X-Version':'4'});
    assert.deepEqual(result.versions.map(v=>v.id),[8,7,6,5,4]);
    assert.deepEqual(await call(bob,'save/8'),save(4));
    assert.deepEqual(await call(bob,'preview/8'),preview(4));
    assert.equal(fs.readdirSync(dir).filter(n => n.endsWith('.jpg')).length,4);
  });
});
