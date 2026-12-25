import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

// Runs the real store against an in-memory disk whose app folder can move.
const disk = { root: '', files: new Set(), saved: new Map() };
globalThis.__cardImageDisk = disk;
const stubs = {
  '@react-native-async-storage/async-storage': `const d = globalThis.__cardImageDisk;
    export default { getItem: async (k) => d.saved.get(k) ?? null, setItem: async (k, v) => void d.saved.set(k, v) };`,
  'expo-file-system/legacy': `const d = globalThis.__cardImageDisk;
    export const documentDirectory = d.root;
    export const getInfoAsync = async (u) => ({ exists: d.files.has(u) || [...d.files].some((f) => f.startsWith(u) && u.endsWith('/')) });
    export const makeDirectoryAsync = async () => {};
    export const copyAsync = async ({ to }) => void d.files.add(to);
    export const readDirectoryAsync = async (dir) => [...d.files].filter((f) => f.startsWith(dir)).map((f) => f.slice(dir.length));`,
  '@services/auth/userIdentity': `export const getCurrentSessionUserId = async () => 'user-a';`,
};
let launch = 0;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier in stubs) return { url: `stub:${specifier}?${launch}`, shortCircuit: true };
    if (specifier === './localCardImagePath') return next('./localCardImagePath.ts', context);
    return next(specifier, context);
  },
  load(url, context, next) {
    if (!url.startsWith('stub:')) return next(url, context);
    return { format: 'module', source: stubs[url.slice(5).split('?')[0]], shortCircuit: true };
  },
});
const launchApp = async (root) => {
  const previous = disk.root;
  disk.root = root;
  disk.files = new Set([...disk.files].map((f) => (previous && f.startsWith(previous) ? root + f.slice(previous.length) : f)));
  launch += 1;
  return import(`./localCardImageStore.ts?launch=${launch}`);
};
const reset = () => { disk.root = ''; disk.files = new Set(['file:///tmp/photo.jpg']); disk.saved.clear(); };
const MAP_KEY = 'local_card_image_map_v1:user-a';

test('a photo is still found after an update moves the app folder', async () => {
  reset();
  const before = await launchApp('file:///old/Documents/');
  await before.persistLocalCardImage('card-1', 'file:///tmp/photo.jpg');
  const after = await launchApp('file:///new/Documents/');
  assert.equal(await after.getLocalCardImageUri('card-1'), 'file:///new/Documents/card-images/user-a/card-1.jpg');
});

test('absolute paths saved by older versions keep working', async () => {
  reset();
  disk.files.add('file:///new/Documents/card-images/user-a/card-1.jpg');
  disk.saved.set(MAP_KEY, JSON.stringify({ 'card-1': 'file:///old/Documents/card-images/user-a/card-1.jpg' }));
  const store = await launchApp('file:///new/Documents/');
  assert.equal(await store.getLocalCardImageUri('card-1'), 'file:///new/Documents/card-images/user-a/card-1.jpg');
});

test('photos whose map entry an older version dropped are recovered', async () => {
  reset();
  disk.files.add('file:///new/Documents/card-images/user-a/card-1.png');
  const store = await launchApp('file:///new/Documents/');
  assert.equal(await store.getLocalCardImageUri('card-1'), 'file:///new/Documents/card-images/user-a/card-1.png');
  assert.equal(JSON.parse(disk.saved.get(MAP_KEY))['card-1'], 'card-1.png');
});

test('a photo that is really gone returns null so the cloud copy is used', async () => {
  reset();
  disk.saved.set(MAP_KEY, JSON.stringify({ 'card-1': 'card-1.jpg' }));
  const store = await launchApp('file:///new/Documents/');
  assert.equal(await store.getLocalCardImageUri('card-1'), null);
});
