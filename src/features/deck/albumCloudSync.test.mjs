import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

registerHooks({
  resolve(specifier, context, next) {
    const local = ['./albumCloudData', './albumAppearanceSettings'].includes(specifier);
    return next(local ? `${specifier}.ts` : specifier, context);
  },
});
const { createAlbumCloudSync } = await import('./albumCloudSync.ts');
const { toCloudAlbumData } = await import('./albumCloudData.ts');

const md5 = (letter) => letter.repeat(32);
const ref = (letter) => `album-covers/${md5(letter)}.jpg`;
const PREFS = 'deck_album_preferences_v1:';
const clone = (value) => JSON.parse(JSON.stringify(value));
const blank = () => ({
  customAlbums: [], albumNameOverrides: {}, albumEmojiOverrides: {},
  albumColorOverrides: {}, albumCoverOverrides: {}, deletedAlbumIds: [],
});
const album = (id, extra = {}) => ({
  id: `custom-${id}`, name: id, emoji: '📁', color: '#1E293B',
  cardIds: [], wordCount: 0, latestCards: [], ...extra,
});
const withAlbums = (...albums) => ({ ...blank(), customAlbums: albums });

// A tiny server that enforces ownership, plus phones that share it.
function createServer() {
  return { rows: new Map(), files: new Set(), offline: false, uploads: [], clock: Date.parse('2026-12-26T00:00:00Z'), beforeWrite: null };
}
function createPhone(server, root = 'file:///phone/Documents/', user = 'user-a') {
  const disk = new Map();
  const saved = new Map();
  const phone = { disk, saved, user, replaced: [], unreadable: new Set() };
  const reach = () => { if (server.offline) throw new Error('Network request failed'); };
  const own = (userId) => { if (userId !== phone.user) throw new Error('row-level security'); };
  const engine = createAlbumCloudSync({
    storage: {
      getItem: async (key) => saved.get(key) ?? null,
      multiSet: async (entries) => entries.forEach(([k, v]) => saved.set(k, v)),
    },
    cloud: {
      read: async (userId) => { reach(); return userId === phone.user ? clone(server.rows.get(userId) ?? null) : null; },
      write: async (userId, data, updatedAt, expected) => {
        reach(); own(userId);
        const hook = server.beforeWrite; server.beforeWrite = null; await hook?.();
        if ((server.rows.get(userId)?.updatedAt ?? null) !== expected) return null;
        server.rows.set(userId, clone({ data, updatedAt }));
        return updatedAt;
      },
      uploadCover: async (userId, name) => { reach(); own(userId); server.uploads.push(name); server.files.add(`${userId}/${name}`); },
      downloadCover: async (userId, name) => {
        reach(); own(userId);
        if (!server.files.has(`${userId}/${name}`)) throw new Error('404');
        disk.set(root + name, 'reduced');
      },
      deleteCovers: async (userId, names) => { reach(); own(userId); names.forEach((n) => server.files.delete(`${userId}/${n}`)); },
    },
    covers: {
      exists: async (name) => disk.has(root + name),
      store: async (uri) => {
        const content = disk.get(uri);
        if (!content) return null;
        disk.set(root + ref(content), content);
        return ref(content);
      },
      compress: async (name) => {
        if (!disk.has(root + name) || phone.unreadable.has(name)) throw new Error('unreadable');
        return new ArrayBuffer(8);
      },
    },
    activeUserId: async () => phone.user,
    now: () => (server.clock += 1000),
    onLocalReplaced: async (userId) => void phone.replaced.push(userId),
  });
  phone.save = (prefs, mayClear = true, userId = phone.user) => engine.saveLocal(userId, prefs, { mayClear });
  phone.sync = (userId = phone.user) => engine.sync(userId);
  phone.local = (userId = phone.user) => JSON.parse(saved.get(PREFS + userId) ?? 'null');
  phone.names = () => (phone.local()?.customAlbums ?? []).map((a) => a.name).sort();
  phone.addCover = (letter) => { disk.set(root + ref(letter), letter); return root + ref(letter); };
  return phone;
}
const cloudOf = (server, user = 'user-a') => server.rows.get(user)?.data;
const cloudNames = (server) => (cloudOf(server)?.customAlbums ?? []).map((a) => a.name).sort();

test('a new phone restores albums and covers', async () => {
  const server = createServer();
  const a = createPhone(server);
  await a.save({ ...withAlbums(album('trip', { coverImageUri: a.addCover('a') })), albumCoverOverrides: { favorites: a.addCover('b') } });
  await a.sync();
  const b = createPhone(server, 'file:///other/Documents/');
  await b.save(blank());
  await b.sync();
  assert.deepEqual(b.names(), ['trip']);
  assert.equal(b.local().customAlbums[0].coverImageUri, ref('a'));
  assert.equal(b.local().albumCoverOverrides.favorites, ref('b'));
  assert.ok(b.disk.has(`file:///other/Documents/${ref('a')}`) && b.disk.has(`file:///other/Documents/${ref('b')}`));
  assert.deepEqual(b.replaced, ['user-a']);
  assert.deepEqual(cloudNames(server), ['trip']);
});

test('an existing user is backed up once without editing anything', async () => {
  const server = createServer();
  const a = createPhone(server);
  a.saved.set(`${PREFS}user-a`, JSON.stringify(withAlbums(album('old'))));
  await a.sync();
  const { updatedAt } = server.rows.get('user-a');
  await a.save(withAlbums(album('old')));
  await a.sync();
  assert.deepEqual(cloudNames(server), ['old']);
  assert.equal(server.rows.get('user-a').updatedAt, updatedAt);
});

test('lost or unreadable local settings are restored, not uploaded as empty', async () => {
  for (const damage of [undefined, '{broken']) {
    const server = createServer();
    const a = createPhone(server);
    await a.save(withAlbums(album('keep')));
    await a.sync();
    if (damage) a.saved.set(`${PREFS}user-a`, damage); else a.saved.delete(`${PREFS}user-a`);
    await a.save(blank());
    await a.sync();
    assert.deepEqual(a.names(), ['keep']);
    assert.deepEqual(cloudNames(server), ['keep']);
  }
});

test('a blank save after a failed read is refused; deleting the last album still syncs', async () => {
  const server = createServer();
  const a = createPhone(server);
  await a.save(withAlbums(album('one')));
  await a.sync();
  assert.deepEqual(await a.save(blank(), false), { saved: false, changed: false });
  assert.deepEqual(a.names(), ['one']);
  await a.save(blank());
  await a.sync();
  assert.deepEqual(cloudNames(server), []);
});

test('a failed cloud read is not treated as having no data', async () => {
  const server = createServer();
  const a = createPhone(server);
  await a.save(withAlbums(album('cloud')));
  await a.sync();
  const b = createPhone(server);
  await b.save(withAlbums(album('local')));
  server.offline = true;
  await assert.rejects(b.sync(), /Network/);
  assert.deepEqual(b.names(), ['local']);
  assert.deepEqual(cloudNames(server), ['cloud']);
});

test('an offline edit stays pending and goes out later', async () => {
  const server = createServer();
  const a = createPhone(server);
  server.offline = true;
  await a.save(withAlbums(album('offline', { coverImageUri: a.addCover('a') })));
  await assert.rejects(a.sync());
  assert.deepEqual(a.names(), ['offline']);
  server.offline = false;
  await a.sync();
  assert.deepEqual(cloudNames(server), ['offline']);
  assert.ok(server.files.has(`user-a/${ref('a')}`));
});

test('two phones with albums from before the backup keep both sets', async () => {
  const server = createServer();
  const a = createPhone(server);
  const b = createPhone(server);
  a.saved.set(`${PREFS}user-a`, JSON.stringify(withAlbums(album('A'))));
  b.saved.set(`${PREFS}user-a`, JSON.stringify(withAlbums(album('B'))));
  await a.sync(); await b.sync(); await a.sync();
  for (const names of [a.names(), b.names(), cloudNames(server)]) assert.deepEqual(names, ['A', 'B']);
});

test('when both phones edited, the newer edit wins on both', async () => {
  for (const newer of ['a', 'b']) {
    const server = createServer();
    const phones = { a: createPhone(server), b: createPhone(server) };
    await phones.a.save(withAlbums(album('x'))); await phones.a.sync(); await phones.b.sync();
    const older = newer === 'a' ? 'b' : 'a';
    await phones[older].save(withAlbums({ ...album('x'), name: 'older' }));
    await phones[newer].save(withAlbums({ ...album('x'), name: 'newer' }));
    await phones.a.sync(); await phones.b.sync(); await phones.a.sync();
    assert.deepEqual([phones.a.names(), phones.b.names(), cloudNames(server)], [['newer'], ['newer'], ['newer']]);
  }
});

test('a save by another phone during upload is not overwritten', async () => {
  const server = createServer();
  const a = createPhone(server);
  const b = createPhone(server);
  await a.save(withAlbums(album('A')));
  await b.save(withAlbums(album('B')));
  server.beforeWrite = () => b.sync();
  await a.sync();
  assert.deepEqual(cloudNames(server), ['A', 'B']);
});

test('an edit made while syncing is kept and uploaded', async () => {
  const server = createServer();
  const a = createPhone(server);
  await a.save(withAlbums(album('first')));
  server.beforeWrite = () => a.save(withAlbums(album('second'), album('first')));
  await a.sync();
  assert.deepEqual(a.names(), ['first', 'second']);
  assert.deepEqual(cloudNames(server), ['first', 'second']);
});

test('switching accounts never mixes settings', async () => {
  const server = createServer();
  const phone = createPhone(server);
  await phone.save(withAlbums(album('of-a')));
  phone.user = 'user-b';
  await assert.rejects(phone.sync('user-a'), /Account changed/);
  assert.equal(server.rows.size, 0);
  await phone.save(withAlbums(album('of-b')));
  await phone.sync();
  assert.deepEqual(cloudOf(server, 'user-b').customAlbums.map((a) => a.name), ['of-b']);
  phone.user = 'user-a';
  server.beforeWrite = () => { phone.user = 'user-b'; };
  await assert.rejects(phone.sync('user-a'), /Account changed/);
  assert.deepEqual(phone.local('user-b').customAlbums.map((a) => a.name), ['of-b']);
});

test('old cover files get portable names; no phone path reaches the cloud', async () => {
  const server = createServer();
  const a = createPhone(server);
  const legacy = 'file:///phone/Documents/album-covers/album-cover-123-abc.jpg';
  a.disk.set(legacy, 'c');
  a.saved.set(`${PREFS}user-a`, JSON.stringify(withAlbums(
    album('trip', { coverImageUri: legacy, latestCards: [{ imageUrl: 'file:///phone/x.jpg' }] }),
    album('gone', { coverImageUri: 'file:///phone/Documents/album-covers/album-cover-9.jpg' })
  )));
  await a.sync();
  assert.equal(cloudOf(server).customAlbums[0].coverImageUri, ref('c'));
  assert.equal('coverImageUri' in cloudOf(server).customAlbums[1], false);
  assert.doesNotMatch(JSON.stringify(cloudOf(server)), /file:/);
  assert.ok(a.disk.has(legacy));
});

test('a cover is removed from the cloud only when unused and the new settings are saved', async () => {
  const server = createServer();
  const a = createPhone(server);
  const [one, two] = [a.addCover('a'), a.addCover('b')];
  await a.save(withAlbums(album('x', { coverImageUri: one }), album('y', { coverImageUri: one })));
  await a.sync();
  await a.save(withAlbums(album('x', { coverImageUri: two }), album('y', { coverImageUri: one })));
  await a.sync();
  assert.deepEqual([...server.files].sort(), [`user-a/${ref('a')}`, `user-a/${ref('b')}`]);
  await a.save(withAlbums(album('x', { coverImageUri: two }), album('y')));
  server.beforeWrite = () => { throw new Error('save failed'); };
  await assert.rejects(a.sync(), /save failed/);
  assert.ok(server.files.has(`user-a/${ref('a')}`));
  await a.sync();
  assert.deepEqual([...server.files], [`user-a/${ref('b')}`]);
  assert.equal(server.uploads.length, 2);
});

test('a photo that cannot be read does not hold back the settings', async () => {
  const server = createServer();
  const a = createPhone(server);
  const cover = a.addCover('a');
  a.unreadable.add(ref('a'));
  await a.save(withAlbums(album('x', { coverImageUri: cover })));
  await a.sync();
  assert.deepEqual(cloudNames(server), ['x']);
  assert.equal(a.local().customAlbums[0].coverImageUri, cover);
});

test('cloud data is cleaned before it reaches the phone', () => {
  const data = toCloudAlbumData({ customAlbums: [null, { id: 1 }, album('x', { coverImageUri: 'album-covers/../../secret.jpg' })], albumCoverOverrides: { slang: 'https://example.com/a.jpg' } });
  assert.equal(data.customAlbums.length, 1);
  assert.equal(data.customAlbums[0].coverImageUri, undefined);
  assert.equal(data.albumCoverOverrides.slang, 'https://example.com/a.jpg');
});

const LEGACY = 'file:///phone/Documents/album-covers/album-cover-1.jpg';
/** Another phone already backed up; this one still has settings from before the backup. */
async function phoneMeetingCloudRow(prepare) {
  const server = createServer();
  const other = createPhone(server, 'file:///other/Documents/');
  await other.save({ ...withAlbums(album('cloud')), albumCoverOverrides: { favorites: other.addCover('b') } });
  await other.sync();
  const phone = createPhone(server);
  phone.disk.set(LEGACY, 'c');
  const prefs = withAlbums(album('mine', { coverImageUri: LEGACY }));
  phone.saved.set(`${PREFS}user-a`, JSON.stringify(prefs));
  prepare(phone, prefs);
  return { server, phone, other };
}
const coverOf = (prefs, name) => prefs.customAlbums.find((a) => a.name === name).coverImageUri;

test('a cover that cannot be uploaded stays on the phone and is sent later', async () => {
  const { server, phone, other } = await phoneMeetingCloudRow((p) => p.unreadable.add(ref('c')));
  await phone.sync();
  assert.deepEqual(phone.names(), ['cloud', 'mine']);
  assert.equal(coverOf(phone.local(), 'mine'), ref('c'));
  assert.equal(coverOf(cloudOf(server), 'mine'), undefined);
  // A newer save elsewhere must not take it away either.
  await other.sync();
  await other.save({ ...other.local(), albumNameOverrides: { slang: 'renamed' } });
  await other.sync();
  await phone.sync();
  assert.equal(phone.local().albumNameOverrides.slang, 'renamed');
  assert.equal(coverOf(phone.local(), 'mine'), ref('c'));
  phone.unreadable.clear();
  await phone.sync();
  assert.equal(coverOf(cloudOf(server), 'mine'), ref('c'));
  assert.ok(server.files.has(`user-a/${ref('c')}`));
  await other.sync();
  assert.equal(coverOf(other.local(), 'mine'), ref('c'));
});

test('a cover whose file cannot be found keeps its setting on the phone', async () => {
  const { server, phone } = await phoneMeetingCloudRow((p) => p.disk.delete(LEGACY));
  await phone.sync();
  assert.equal(coverOf(phone.local(), 'mine'), LEGACY);
  const { updatedAt } = server.rows.get('user-a');
  await phone.sync();
  assert.equal(server.rows.get('user-a').updatedAt, updatedAt);
});

test('a screen that saves old cover names during sync does not lose the cover', async () => {
  const { server, phone } = await phoneMeetingCloudRow((p, prefs) => {
    const set = p.saved.set.bind(p.saved);
    let done = false;
    p.saved.set = (key, value) => {
      set(key, value);
      if (!done && key.startsWith(PREFS) && value.includes(ref('c'))) {
        done = true;
        queueMicrotask(() => p.save(prefs));
      }
    };
  });
  await phone.sync();
  assert.ok(coverOf(phone.local(), 'mine'));
  await phone.sync();
  assert.equal(coverOf(cloudOf(server), 'mine'), ref('c'));
});

test('a cover removed on another phone is still removed here', async () => {
  const server = createServer();
  const a = createPhone(server);
  const b = createPhone(server, 'file:///other/Documents/');
  await a.save(withAlbums(album('x', { coverImageUri: a.addCover('a') })));
  await a.sync();
  await b.sync();
  await b.save(withAlbums(album('x')));
  await b.sync();
  await a.sync();
  assert.equal(coverOf(a.local(), 'x'), undefined);
  assert.equal(server.files.size, 0);
});
