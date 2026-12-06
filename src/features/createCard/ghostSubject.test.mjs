import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveGhostDisplayWord } from './ghostSubject.ts';

test('the ghost card shows the selected word until the server verifies the subject', () => {
  // The model streamed ==WORD== "sit an exam", but the server later keeps "sit".
  assert.equal(resolveGhostDisplayWord({ word: 'sits', verifiedSubject: undefined }), 'sits');
});

test('the ghost card switches to the verified subject once the core stage resolves it', () => {
  assert.equal(resolveGhostDisplayWord({ word: 'sits', verifiedSubject: 'sit' }), 'sit');
  assert.equal(
    resolveGhostDisplayWord({ word: 'down', verifiedSubject: 'let someone down' }),
    'let someone down'
  );
});

test('a typo suggestion keeps the original word as the subject, like the final card', () => {
  assert.equal(
    resolveGhostDisplayWord({ word: 'recieve', verifiedSubject: 'receive', typoSuggestion: 'receive' }),
    'recieve'
  );
});
