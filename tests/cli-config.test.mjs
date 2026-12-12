import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { generateOffers } from '../dist/cli/generate-offers.js';
import { importOffers } from '../dist/cli/import-offers.js';
import { createDatabaseSchema, createRestSchema } from '../dist/shared/libs/config/rest.schema.js';

test('generated rows can be imported and use the image URLs supplied by the mock server', async () => {
  const data = await readFile(new URL('../mocks/mock-server-data.json', import.meta.url), 'utf8');
  const { offerImages } = JSON.parse(data).api;
  const directory = await mkdtemp(join(tmpdir(), 'six-cities-tsv-'));
  const path = join(directory, 'offers.tsv');
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(data);
  });
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = `http://127.0.0.1:${server.address().port}/api`;
    assert.equal(await generateOffers('12', path, url), 12);
    const count = await importOffers(path, async (offer) => {
      assert.equal(offer.images.length, 6);
      assert.ok(offer.images.every((image) => offerImages.includes(image)));
      assert.equal(offer.previewImage, offer.images[0]);
      assert.equal(offer.isFavorite, false);
      assert.equal(offer.rating, 1);
    });
    assert.equal(count, 12);
  } finally {
    server.closeAllConnections();
    server.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test('REST requires every server setting while CLI import only needs database settings and salt', () => {
  const settings = {
    PORT: '4000', UPLOAD_DIRECTORY: 'upload', SALT: 'test-salt', DB_HOST: '127.0.0.1',
    DB_PORT: '27017', DB_USER: 'user', DB_PASSWORD: 'pass', DB_NAME: 'test',
  };
  const previous = { ...process.env };
  try {
    Object.assign(process.env, settings);
    createRestSchema().validate();
    for (const [key, value] of Object.entries(settings)) {
      delete process.env[key];
      assert.throws(() => createRestSchema().validate(), new RegExp(key));
      process.env[key] = value;
    }
    delete process.env.PORT;
    delete process.env.UPLOAD_DIRECTORY;
    createDatabaseSchema().validate();
    process.env.SALT = '';
    assert.throws(() => createDatabaseSchema().validate(), /SALT/);
  } finally {
    for (const key of Object.keys(settings)) {
      if (key in previous) process.env[key] = previous[key];
      else delete process.env[key];
    }
  }
});
