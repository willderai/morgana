import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
// @ts-ignore plain ESM script
import {draft} from '../scripts/local-model/draft.mjs';

test('draft writes a labelled draft file from a stub and never posts anything', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'vs-draft-'));
  const stub = path.join(dir, 'reply.txt'); await writeFile(stub, 'Hook: a question.\n');
  const file = await draft('explain the product', {LOCAL_MODEL_STUB: stub, LOCAL_MODEL_OUT: path.join(dir, 'out')});
  const text = await readFile(file, 'utf8');
  assert.match(text, /^DRAFT for human review/);
  assert.match(text, /Hook: a question\./);
});

test('draft calls the configured URL and model', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'vs-draft-'));
  let seen: any;
  const fake: any = async (url: string, init: any) => { seen = {url, body: JSON.parse(init.body)}; return {ok: true, json: async () => ({message: {content: 'ok'}})}; };
  await draft('brief', {LOCAL_MODEL: 'any-model', LOCAL_MODEL_URL: 'http://models.example.com:1234/', LOCAL_MODEL_OUT: path.join(dir, 'o')}, fake);
  assert.equal(seen.url, 'http://models.example.com:1234/api/chat');
  assert.equal(seen.body.model, 'any-model');
});

test('draft refuses without a model or stub', async () => {
  await assert.rejects(() => draft('brief', {}), /LOCAL_MODEL/);
});
