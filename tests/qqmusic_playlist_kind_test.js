// QQ音乐插件歌单语义 kind 离线回归测试。
// 运行：node tests/qqmusic_playlist_kind_test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const pluginPath = path.join(__dirname, '..', 'plugins', 'qqmusic', 'plugin.js');
const source = fs.readFileSync(pluginPath, 'utf8');
const headerVersion = (source.match(/@version\s+([^\s*]+)/) || [])[1];

global.musicHost = {
  state: {},
  platform: 'windows',
  appVersion: '2026.12.25',
  async request() { throw new Error('unexpected network request'); },
  saveState() {},
  log() {},
};

const instrumented = source.replace(
  'module.exports = { dispatch: dispatch };',
  'module.exports = { dispatch: dispatch, __test: { playlistFromCreatedDiss, playlistFromOwnedApiItem } };',
);
assert.notStrictEqual(instrumented, source, 'failed to instrument plugin exports');
const mod = { exports: {} };
new Function('module', 'exports', instrumented)(mod, mod.exports);
const plugin = mod.exports;

(async () => {
  let passed = 0;
  const ok = (name) => { passed++; console.log('PASS', name); };

  {
    assert.strictEqual(headerVersion, '2026.12.26.2');
    const hs = await plugin.dispatch('handshake', {});
    assert.strictEqual(hs.plugin.version, '2026.12.26.2');
    for (const cap of [
      'playlist.sections',
      'playlist.liked',
      'playlist.created',
      'user.subscribedArtists',
      'user.subscribedAlbums',
    ]) {
      assert.ok(hs.capabilities.includes(cap), 'missing capability ' + cap);
    }
    ok('handshake exposes playlist sections and subscription capabilities');
  }

  {
    const { playlistFromCreatedDiss, playlistFromOwnedApiItem } = plugin.__test;
    const likedOld = playlistFromCreatedDiss({ tid: 201, dirid: 201, diss_name: '改名的喜欢', songnum: 4 });
    const createdOld = playlistFromCreatedDiss({ tid: 2, dirid: 2, diss_name: '我喜欢的歌单', songnum: 2 });
    const likedModern = playlistFromOwnedApiItem({ tid: 201, dirId: 201, dirName: '改名后的喜欢', songNum: 3 });
    const createdModern = playlistFromOwnedApiItem({ tid: 5, dirId: 5, dirName: '普通自建', songNum: 1 });

    assert.strictEqual(likedOld.kind, 'liked');
    assert.strictEqual(createdOld.kind, 'created');
    assert.strictEqual(likedModern.kind, 'liked');
    assert.strictEqual(createdModern.kind, 'created');
    ok('user playlist DTOs derive kind from dirid 201 instead of playlist names');
  }

  console.log('SUMMARY: passed=' + passed + ', failed=0');
})().catch((e) => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});