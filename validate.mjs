// Validation hors ligne. Ne lance aucune commande des modèles.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const read = file => readFileSync(file, 'utf8');
// L’index Git conserve les fichiers supprimés jusqu’à la préparation du commit.
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
  { encoding: 'utf8' }).split('\0').filter(file => file && existsSync(file));
const allowed = read('.gitignore').split(/\r?\n/)
  .filter(s => s.startsWith('!/') && !s.endsWith('/')).map(s => s.slice(2));
assert.deepEqual(files.sort(), allowed.sort(), 'Fichiers Git différents de la liste de publication');

const json = new Map(files.filter(f => f.endsWith('.json')).map(f => [f, JSON.parse(read(f))]));
const manifest = json.get('manifest.json');
assert.equal(manifest.repotype, 'AppTemplates');
assert.equal(manifest.origin, manifest.url + '.git');
assert.ok(manifest.prefix.trim());
const ids = new Set();
function checkId(id) {
  assert.match(id, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i);
  assert.ok(!ids.has(id.toLowerCase()), 'UUID dupliqué ' + id);
  ids.add(id.toLowerCase());
}
checkId(manifest.id);
const readme = read('README.md');
const guides = new Set(files.filter(f => f.startsWith('docs/') && f.endsWith('.md')));
function checkCatalog(file, kv) {
  const image = kv.get('Meta.DisplayImageSource') ?? '';
  assert.match(image, /^url:https:\/\/[^\s]+$/, file + ' — image HTTPS requise');
  const banner = '](' + image.slice(4) + ')';
  const base = manifest.url + '/blob/main/';
  const setup = kv.get('Meta.ExtraSetupStepsURI') ?? '';
  assert.ok(setup.startsWith(base), file + ' — URL du guide invalide');
  const [path, anchor] = setup.slice(base.length).split('#');
  assert.ok(guides.has(path), file + ' — guide manquant ' + path);
  const guide = read(path);
  assert.ok(guide.includes('](../' + file + ')'), file + ' — lien vers le KVP manquant');
  assert.ok(guide.includes(banner), file + ' — image absente du guide');
  if (anchor) {
    const headings = [...guide.matchAll(/^## (.+)$/gm)].map(m => m[1].trim().toLowerCase().replace(/ +/g, '-'));
    assert.ok(headings.includes(anchor), file + ' — section introuvable ' + anchor);
  }
  const link = '](' + setup.slice(base.length) + ')';
  const row = readme.split(/\r?\n/).find(line => line.startsWith('|') && line.includes(link));
  assert.ok(row?.includes(banner), file + ' — vérifier le guide et son image dans le catalogue');
}
const templates = files.filter(f => f.endsWith('.kvp'));
assert.ok(templates.length);
for (const file of templates) {
  const kv = new Map();
  for (const line of read(file).split(/\r?\n/).filter(Boolean)) {
    const pos = line.indexOf('=');
    const key = line.slice(0, pos);
    const value = line.slice(pos + 1);
    assert.ok(pos > 0 && !kv.has(key), file + ' — clé invalide ou dupliquée ' + key);
    kv.set(key, value);
    if (value.startsWith('@IncludeJson[')) {
      const ref = value.match(/^@IncludeJson\[([^\]]+)\]$/)?.[1];
      assert.ok(json.has(ref), file + ' — référence invalide ' + value);
    }
  }
  assert.equal(kv.get('Meta.ConfigRoot'), file);
  checkCatalog(file, kv);
  checkId(kv.get('Meta.AppConfigId'));
  for (const key of ['Meta.ConfigManifest', 'Meta.MetaConfigManifest']) {
    if (kv.get(key)) assert.ok(json.has(kv.get(key)), file + ' — manifeste manquant ' + key);
  }
  const ports = json.get(kv.get('App.Ports').slice('@IncludeJson['.length, -1));
  const refs = new Set();
  for (const { Ref, Port, Protocol } of ports) {
    assert.ok(Ref && !refs.has(Ref), file + ' — référence de port dupliquée');
    refs.add(Ref);
    assert.ok(Number.isInteger(Port) && Port > 0 && Port <= 65535);
    assert.ok(['TCP', 'UDP', 'Both'].includes(Protocol));
  }
  assert.ok(refs.has(kv.get('App.PrimaryApplicationPortRef')), file + ' — port principal inconnu');
  console.log('OK', file);
}
