// QQ音乐插件「收藏的歌手」统计补齐、SingerID 解析与详情链路离线回归测试。
// 运行：node tests/qqmusic_subscribed_artists_test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const pluginPath = path.join(__dirname, '..', 'plugins', 'qqmusic', 'plugin.js');
const source = fs.readFileSync(pluginPath, 'utf8');
const headerVersion = (source.match(/@version\s+([^\s*]+)/) || [])[1];
const EXPECTED_VERSION = '2026.12.26.2';

const DEFAULT_STATE = {
  cookies: { uin: '10001', qm_keyst: 'test-key', euin: 'EUIN_TEST' },
  account: { loggedIn: true, userId: 10001 },
};

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function loadPlugin(handler) {
  global.musicHost = {
    state: JSON.parse(JSON.stringify(DEFAULT_STATE)),
    platform: 'windows',
    appVersion: '2026.12.26.2',
    async request(req) { return await handler(req); },
    saveState() {},
    log() {},
  };
  const instrumented = source.replace(
    'module.exports = { dispatch: dispatch };',
    'module.exports = { dispatch: dispatch, __test: { qqMapArtistRow: qqMapArtistRow, qqEnrichArtistCounts: qqEnrichArtistCounts } };',
  );
  assert.notStrictEqual(instrumented, source, 'failed to instrument plugin exports');
  const mod = { exports: {} };
  new Function('module', 'exports', instrumented)(mod, mod.exports);
  return mod.exports;
}

const FAVORITES = [
  { id: 4558, mid: '0025NhlN2yWrP4', name: '歌手一', uin: '900001', albums: 43, mvs: 808 },
  { id: 7311, mid: '00489l610k75Z2_4', name: '歌手二', uin: '900002', albums: 37, mvs: 500 },
  { id: 5062, mid: '0035mAdz3r9m4w', name: '歌手三', uin: '900003', albums: 25, mvs: 240 },
  { id: 6452, mid: '002J4UUk29Yr9b', name: '歌手四', uin: '900004', albums: 12, mvs: 123 },
  { id: 5346, mid: '001S0X000k75Z2', name: '歌手五', uin: '900005', albums: 9, mvs: 87 },
  { id: 4559, mid: '000Q4iPr0k75Z2', name: '歌手六', uin: '900006', albums: 18, mvs: 190 },
  { id: 4560, mid: '0008mAdz0k75Z2', name: '歌手七', uin: '900007', albums: 30, mvs: 301 },
  { id: 14504, mid: '000MikuMikuMikuMiku', name: '初音未来 (初音ミク)', uin: '900008', albums: 9934, mvs: 1509 },
];

function favoriteRows() {
  return FAVORITES.map(function (f) {
    return {
      MID: f.mid,
      Name: f.name,
      Uin: f.uin,
      OtherInfo: { Uin: f.uin },
    };
  });
}

function makeTrack(id, singer, name) {
  return {
    id: id,
    mid: 'songmid' + id,
    name: name,
    title: name,
    singer: [{ id: singer.id, mid: singer.mid, name: singer.name }],
    album: { id: 1, mid: 'albummid1', name: '专辑' },
    interval: 180,
    file: { media_mid: 'media' + id },
  };
}

function relationResponse(rows, total) {
  return { status: 200, body: { code: 0, req_0: { code: 0, data: { Total: total, List: rows } } } };
}

function createHarness(opts) {
  const o = opts || {};
  const fixtures = o.fixtures || FAVORITES;
  const byId = {};
  const byMid = {};
  fixtures.forEach(function (f) {
    byId[f.id] = f;
    if (f.mid) byMid[f.mid] = f;
  });
  const rows = o.rows || favoriteRows();
  const statsCalls = [];
  const numZeroCalls = [];
  const homepageCalls = [];
  const detailCalls = [];
  const songsCalls = [];
  let failIds = new Set(o.failIds || []);
  let networkFailIds = new Set(o.networkFailIds || []);
  const fail500013 = Object.assign({}, o.fail500013 || {});
  const timeoutHostCalls = Object.assign({}, o.timeoutHostCalls || {});
  const omitFields = o.omitFields || {};
  let active = 0;
  let maxActive = 0;
  let requestCount = 0;

  async function handler(req) {
    requestCount++;
    const url = String(req.url || '');
    if (url.indexOf('musicu.fcg') < 0) {
      throw new Error('unexpected request ' + req.method + ' ' + url);
    }
    const payload = JSON.parse(req.body);
    const req0 = payload.req_0 || {};
    if (req0.module === 'music.concern.RelationList' && req0.method === 'GetFollowSingerList') {
      const from = Number(req0.param && req0.param.From) || 0;
      const size = Number(req0.param && req0.param.Size) || 0;
      const slice = rows.slice(from, from + size);
      return relationResponse(slice, o.total !== undefined ? o.total : rows.length);
    }
    if (req0.module === 'music.UnifiedHomepage.UnifiedHomepageSrv' && req0.method === 'GetHomepageHeader') {
      const mid = String(req0.param && req0.param.SingerMid || '');
      homepageCalls.push(mid);
      const f = byMid[mid];
      if (!f) return { status: 200, body: { code: 0, req_0: { code: 0, data: { Info: { Singer: {} } } } } };
      return { status: 200, body: { code: 0, req_0: { code: 0, data: { Info: { Singer: { SingerID: f.id } } } } } };
    }
    if (payload.singer && payload.singer.module === 'music.web_singer_info_svr' && payload.singer.method === 'get_singer_detail_info') {
      const param = payload.singer.param || {};
      const id = Number(param.singerid) || 0;
      const f = byId[id];
      if (param.num === 0) {
        // 真实接口对部分歌手（如初音未来 14504）在 num=0 时返回 500013；生产实现必须传 num>=1。
        numZeroCalls.push({ id: id, param: param });
        return { status: 200, body: { code: 0, singer: { code: 500013, msg: 'num=0 not supported for singer ' + id } } };
      }
      if (param.num === 1) {
        statsCalls.push({ id: id, param: param });
        if (networkFailIds.has(id)) throw new Error('mock socket closed');
        if (timeoutHostCalls[id] > 0) {
          timeoutHostCalls[id]--;
          throw new Error('mock timeout');
        }
        if (failIds.has(id)) {
          await sleep(10);
          return { status: 200, body: { code: 0, singer: { code: -1, msg: 'mock detail failure' } } };
        }
        if (fail500013[id] > 0) {
          fail500013[id]--;
          return { status: 200, body: { code: 0, singer: { code: 500013, msg: 'mock 500013' } } };
        }
        active++;
        if (active > maxActive) maxActive = active;
        if (o.detailDelayMs) await sleep(o.detailDelayMs);
        active--;
        if (!f) return { status: 200, body: { code: 0, singer: { code: -1, msg: 'unknown singer id ' + id } } };
        const data = { total_album: f.albums, total_mv: f.mvs };
        if (omitFields[id]) {
          omitFields[id].forEach(function (k) { delete data[k]; });
        }
        return { status: 200, body: { code: 0, singer: { code: 0, data: data } } };
      }
      if (!f) return { status: 200, body: { code: 0, singer: { code: -1, msg: 'unknown singer id ' + id } } };
      const tracks = [makeTrack(id * 10 + 1, f, f.name + '热门1'), makeTrack(id * 10 + 2, f, f.name + '热门2')];
      if (param.sin === 0 && param.num === 20) {
        detailCalls.push({ id: id, param: param });
        return {
          status: 200,
          body: {
            code: 0,
            singer: {
              code: 0,
              data: {
                singer_info: { id: f.id, mid: f.mid, name: f.name },
                singer_brief: f.name + '简介',
                total_album: f.albums,
                total_mv: f.mvs,
                total_song: tracks.length,
                songlist: tracks,
              },
            },
          },
        };
      }
      songsCalls.push({ id: id, param: param });
      return {
        status: 200,
        body: {
          code: 0,
          singer: {
            code: 0,
            data: {
              singer_info: { id: f.id, mid: f.mid, name: f.name },
              total_album: f.albums,
              total_mv: f.mvs,
              total_song: tracks.length,
              songlist: tracks,
            },
          },
        },
      };
    }
    throw new Error('unexpected musicu payload ' + JSON.stringify(payload).slice(0, 200));
  }

  return {
    handler: handler,
    statsCalls: statsCalls,
    numZeroCalls: numZeroCalls,
    homepageCalls: homepageCalls,
    detailCalls: detailCalls,
    songsCalls: songsCalls,
    getMaxActive: function () { return maxActive; },
    getRequestCount: function () { return requestCount; },
    setFailIds: function (ids) { failIds = new Set(ids || []); },
  };
}

(async () => {
  let passed = 0;
  const ok = function (name) { passed++; console.log('PASS', name); };
  const rejectWith = async function (promise, pattern, label) {
    let threw = null;
    try {
      await promise;
    } catch (e) {
      threw = e;
    }
    assert.ok(threw, label + ': expected rejection, got resolved result');
    assert.ok(pattern.test(String(threw.message || threw)), label + ': unexpected error: ' + (threw && threw.message));
    return threw;
  };

  // 1. 8 位收藏歌手：MID 解析（忽略 Uin 干扰）、真实计数、缓存、并发受限、进入详情。
  {
    assert.strictEqual(headerVersion, EXPECTED_VERSION);
    const h = createHarness({ detailDelayMs: 20 });
    const plugin = loadPlugin(h.handler);
    const hs = await plugin.dispatch('handshake', {});
    assert.strictEqual(hs.plugin.version, EXPECTED_VERSION);
    for (const cap of ['user.subscribedArtists', 'user.subscribedAlbums', 'artist', 'user.follows']) {
      assert.ok(hs.capabilities.includes(cap), 'missing capability ' + cap);
    }
    const { qqMapArtistRow } = plugin.__test;
    const mapped = qqMapArtistRow(favoriteRows()[0]);
    assert.strictEqual(mapped.needsId, true);
    assert.strictEqual(mapped.value.id, 0, 'Uin must not be used as numeric singer ID');
    assert.strictEqual(mapped.value.albumCount, undefined, 'missing count must stay unknown before enrichment');
    assert.strictEqual(mapped.value.mvCount, undefined, 'missing count must stay unknown before enrichment');

    const first = await plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 });
    assert.strictEqual(first.length, 8);
    assert.deepStrictEqual(first.map(function (x) { return x.id; }), FAVORITES.map(function (x) { return x.id; }));
    first.forEach(function (item, i) {
      assert.strictEqual(item.id, FAVORITES[i].id);
      assert.notStrictEqual(item.id, Number(FAVORITES[i].uin));
      assert.strictEqual(item.name, FAVORITES[i].name);
      assert.strictEqual(item.albumCount, FAVORITES[i].albums);
      assert.strictEqual(item.mvCount, FAVORITES[i].mvs);
      assert.ok(item.avatarUrl && item.avatarUrl.indexOf(FAVORITES[i].mid) >= 0, 'avatar derived from real MID');
    });
    assert.strictEqual(h.homepageCalls.length, 8, 'needsId must trigger MID resolution for every row');
    assert.deepStrictEqual(h.homepageCalls.slice().sort(), FAVORITES.map(function (x) { return x.mid; }).sort());
    assert.strictEqual(h.statsCalls.length, 8);
    assert.strictEqual(h.numZeroCalls.length, 0, 'stats must never call get_singer_detail_info with num=0');
    h.statsCalls.forEach(function (c) {
      assert.strictEqual(c.param.sin, 0);
      assert.ok(c.param.num >= 1, 'stats num must be at least 1, got ' + c.param.num);
      assert.strictEqual(c.param.num, 1);
      assert.strictEqual(c.param.sort, 5);
      assert.ok(FAVORITES.some(function (f) { return f.id === c.id; }), 'stats requested for real SingerID only');
    });
    const miku = first.filter(function (x) { return x.id === 14504; })[0];
    assert.ok(miku, '初音未来 (14504) must be in the subscribed artist result');
    assert.strictEqual(miku.name, '初音未来 (初音ミク)');
    assert.strictEqual(miku.albumCount, 9934);
    assert.strictEqual(miku.mvCount, 1509);
    assert.ok(h.statsCalls.some(function (c) { return c.id === 14504 && c.param.num === 1; }), '初音未来 stats must use num=1');
    assert.ok(h.getMaxActive() <= 4, 'stats concurrency must be bounded to 4, got ' + h.getMaxActive());
    assert.ok(h.getMaxActive() >= 2, 'stats requests should run concurrently, got ' + h.getMaxActive());
    const requestCountAfterFirst = h.getRequestCount();

    const second = await plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 });
    assert.deepStrictEqual(second.map(function (x) { return [x.id, x.albumCount, x.mvCount]; }),
      FAVORITES.map(function (x) { return [x.id, x.albums, x.mvs]; }));
    assert.strictEqual(h.statsCalls.length, 8, 'per-singer stats cache must avoid repeat detail requests');
    assert.strictEqual(h.numZeroCalls.length, 0);
    assert.strictEqual(h.homepageCalls.length, 8, 'SingerID cache must avoid repeat homepage requests');
    assert.strictEqual(h.getRequestCount(), requestCountAfterFirst + 1, 'second call should only re-fetch the follow-singer list');
    ok('8 subscribed artists (including 初音未来 14504) enrich real albumCount/mvCount with num=1, bounded concurrency and cache');

    for (let i = 0; i < first.length; i++) {
      const id = first[i].id;
      const detail = await plugin.dispatch('artist.detail', { id: id });
      assert.strictEqual(detail.artist.id, id);
      assert.strictEqual(detail.artist.albumCount, FAVORITES[i].albums);
      assert.strictEqual(detail.artist.mvCount, FAVORITES[i].mvs);
      assert.strictEqual(detail.hotSongs.length, 2, 'artist.detail hot songs should have data for ' + id);
      const songs = await plugin.dispatch('artist.songs', { id: id, limit: 30, offset: 0 });
      assert.strictEqual(songs.items.length, 2, 'artist.songs should have data for ' + id);
      assert.strictEqual(songs.total, 2);
      assert.strictEqual(songs.hasMore, false);
    }
    assert.deepStrictEqual(h.detailCalls.map(function (c) { return c.id; }), FAVORITES.map(function (f) { return f.id; }));
    assert.deepStrictEqual(h.songsCalls.map(function (c) { return c.id; }), FAVORITES.map(function (f) { return f.id; }));
    ok('all 8 subscribed artists open artist.detail and artist.songs with real SingerID');
  }

  // 2. 列表行有效计数优先、只补缺失项、严格忽略 Uin / 泛型 id。
  {
    const fixtures = [
      { id: 8801, mid: 'mid-8801', name: '行内歌手', albums: 12, mvs: 3 },
      { id: 8802, mid: 'mid-8802', name: '部分缺失', albums: 99, mvs: 7 },
      { id: 8803, mid: 'mid-8803', name: 'OtherInfo歌手', albums: 0, mvs: 0 },
      { id: 8804, mid: 'mid-8804', name: '只有MID', albums: 4, mvs: 2 },
      { id: 8805, mid: 'mid-8805', name: '泛型id歌手', albums: 1, mvs: 6 },
    ];
    const rows = [
      { SingerID: 8801, Name: '行内歌手', AlbumNum: 12, MvNum: 3 },
      { MID: 'mid-8802', Name: '部分缺失', AlbumNum: 5, Uin: 999902 },
      { OtherInfo: { SingerID: 8803 }, Name: 'OtherInfo歌手', AlbumNum: 0, MvNum: 0 },
      { MID: 'mid-8804', Name: '只有MID', Uin: 999904 },
      { MID: 'mid-8805', Name: '泛型id歌手', id: 777705, ID: 777706, Uin: 777707 },
    ];
    const h = createHarness({ fixtures: fixtures, rows: rows, total: rows.length });
    const plugin = loadPlugin(h.handler);
    const out = await plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 });
    assert.strictEqual(out.length, 5);
    assert.deepStrictEqual(out.map(function (x) { return [x.id, x.albumCount, x.mvCount]; }), [
      [8801, 12, 3],
      [8802, 5, 7],
      [8803, 0, 0],
      [8804, 4, 2],
      [8805, 1, 6],
    ]);
    assert.deepStrictEqual(h.statsCalls.map(function (c) { return c.id; }).sort(function (a, b) { return a - b; }), [8802, 8804, 8805]);
    assert.deepStrictEqual(h.homepageCalls.slice().sort(), ['mid-8802', 'mid-8804', 'mid-8805']);
    ok('explicit row counts win; missing counts enrich; generic id/Uin are ignored');
  }

  // 3. 没有任何真实 SingerID（只有 Uin / 泛型 id）时必须抛错，不能拿 Uin 兜底。
  {
    const rows = [{ Name: '无ID歌手', Uin: 123456789, id: 987654321, AlbumNum: 1, MvNum: 2 }];
    const h = createHarness({ rows: rows, total: 1, fixtures: [] });
    const plugin = loadPlugin(h.handler);
    await rejectWith(plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 }), /缺少可用数字 ID/, 'missing SingerID');
    assert.strictEqual(h.homepageCalls.length, 0);
    assert.strictEqual(h.statsCalls.length, 0);
    ok('row without real SingerID or MID rejects instead of using Uin/generic id');
  }

  // 4. 单个歌手详情失败不能伪装成 0；重试只补失败项（成功项命中缓存）。
  {
    const fixtures = [
      { id: 9101, mid: 'mid-9101', name: '成功歌手', albums: 4, mvs: 5 },
      { id: 9102, mid: 'mid-9102', name: '失败歌手', albums: 6, mvs: 7 },
    ];
    const rows = [
      { SingerID: 9101, Name: '成功歌手' },
      { SingerID: 9102, Name: '失败歌手' },
    ];
    const h = createHarness({ fixtures: fixtures, rows: rows, total: 2, failIds: [9102] });
    const plugin = loadPlugin(h.handler);
    const err = await rejectWith(plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 }), /数量获取失败/, 'single detail failure');
    assert.ok(String(err.message).indexOf('失败歌手') >= 0, 'error must identify the failing singer');
    assert.ok(/请稍后重试/.test(String(err.message)), 'error must be retryable');
    assert.deepStrictEqual(h.statsCalls.map(function (c) { return c.id; }).sort(function (a, b) { return a - b; }), [9101, 9102]);

    h.setFailIds([]);
    const retried = await plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 });
    assert.deepStrictEqual(retried.map(function (x) { return [x.id, x.albumCount, x.mvCount]; }), [[9101, 4, 5], [9102, 6, 7]]);
    const counts = {};
    h.statsCalls.forEach(function (c) { counts[c.id] = (counts[c.id] || 0) + 1; });
    assert.strictEqual(counts[9101], 1, 'successful singer stats must be cached after partial failure');
    assert.strictEqual(counts[9102], 2, 'failed singer stats must not be cached and must retry');
    ok('single artist stats failure rejects explicitly; retry completes and caches successes');
  }

  // 4b. num=1 返回 500013 时有限重试后成功，且成功结果按歌手 ID 缓存。
  {
    const fixtures = [{ id: 14504, mid: '000MikuMikuMikuMiku', name: '初音未来 (初音ミク)', albums: 9934, mvs: 1509 }];
    const rows = [{ SingerID: 14504, Name: '初音未来 (初音ミク)' }];
    const h = createHarness({ fixtures: fixtures, rows: rows, total: 1, fail500013: { 14504: 2 } });
    const plugin = loadPlugin(h.handler);
    const out = await plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 });
    assert.deepStrictEqual(out.map(function (x) { return [x.id, x.albumCount, x.mvCount]; }), [[14504, 9934, 1509]]);
    assert.strictEqual(h.numZeroCalls.length, 0);
    assert.strictEqual(h.statsCalls.length, 3, '500013 should retry up to 2 times then succeed on the third attempt');
    h.statsCalls.forEach(function (c) {
      assert.strictEqual(c.param.num, 1);
      assert.ok(c.param.num >= 1 && c.param.num <= 20, 'stats num should stay a small positive fixed value');
    });
    const before = h.statsCalls.length;
    const again = await plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 });
    assert.deepStrictEqual(again.map(function (x) { return [x.id, x.albumCount, x.mvCount]; }), [[14504, 9934, 1509]]);
    assert.strictEqual(h.statsCalls.length, before, 'retried successful stats must be cached by singer ID');
    ok('500013 on num=1 retries with backoff and succeeds; result cached and num stays 1');
  }

  // 4c. 500013 持续失败时最多重试 2 次后抛出可重试错误，不返回 0 或空数组。
  {
    const fixtures = [{ id: 14504, mid: '000MikuMikuMikuMiku', name: '初音未来 (初音ミク)', albums: 9934, mvs: 1509 }];
    const rows = [{ SingerID: 14504, Name: '初音未来 (初音ミク)' }];
    const h = createHarness({ fixtures: fixtures, rows: rows, total: 1, fail500013: { 14504: 99 } });
    const plugin = loadPlugin(h.handler);
    await rejectWith(plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 }), /数量获取失败.*500013.*请稍后重试/, 'persistent 500013');
    assert.strictEqual(h.statsCalls.length, 3, 'persistent 500013 must stop after 1 initial attempt + 2 retries');
    h.statsCalls.forEach(function (c) { assert.strictEqual(c.param.num, 1); });
    assert.strictEqual(h.numZeroCalls.length, 0);
    ok('persistent 500013 stops after bounded retries and rejects with retryable error (no fake 0)');
  }

  // 4d. 临时超时错误重试后成功；仍受有限次重试约束。
  {
    const fixtures = [{ id: 14600, mid: 'mid-14600', name: '超时重试歌手', albums: 3, mvs: 4 }];
    const rows = [{ SingerID: 14600, Name: '超时重试歌手' }];
    const h = createHarness({ fixtures: fixtures, rows: rows, total: 1, timeoutHostCalls: { 14600: 2 } });
    const plugin = loadPlugin(h.handler);
    const out = await plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 });
    assert.deepStrictEqual(out.map(function (x) { return [x.id, x.albumCount, x.mvCount]; }), [[14600, 3, 4]]);
    assert.strictEqual(h.numZeroCalls.length, 0);
    assert.ok(h.statsCalls.length >= 3, 'timeout should be retried and then succeed');
    h.statsCalls.forEach(function (c) { assert.ok(c.param.num >= 1); });
    ok('timeout is retried with bounded attempts and succeeds without changing concurrency semantics');
  }

  // 5. 详情缺少 total_album/total_mv 字段、网络失败均不能伪造 0。
  {
    const h = createHarness({
      fixtures: [{ id: 9201, mid: 'mid-9201', name: '缺字段歌手', albums: 8, mvs: 9 }],
      rows: [{ SingerID: 9201, Name: '缺字段歌手' }],
      total: 1,
      omitFields: { 9201: ['total_mv'] },
    });
    const plugin = loadPlugin(h.handler);
    await rejectWith(plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 }), /未返回有效的专辑 \/ MV 数量/, 'missing total_mv');
    ok('detail response missing total_album/total_mv rejects instead of faking 0');
  }
  {
    const h = createHarness({
      fixtures: [{ id: 9301, mid: 'mid-9301', name: '网络失败歌手', albums: 8, mvs: 9 }],
      rows: [{ SingerID: 9301, Name: '网络失败歌手' }],
      total: 1,
      networkFailIds: [9301],
    });
    const plugin = loadPlugin(h.handler);
    await rejectWith(plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 }), /数量获取失败.*网络请求失败.*请稍后重试/, 'network failure');
    assert.ok(h.statsCalls.length >= 4 && h.statsCalls.length <= 6, 'network failure should use bounded retries before failing, got ' + h.statsCalls.length);
    assert.strictEqual(h.numZeroCalls.length, 0);
    ok('network failure while enriching stats retries boundedly and rejects with retryable error');
  }

  // 6. 仅当接口明确返回 0 时输出 0；成功空列表才返回 []。
  {
    const h = createHarness({
      fixtures: [{ id: 9401, mid: 'mid-9401', name: '零作品歌手', albums: 0, mvs: 0 }],
      rows: [{ SingerID: 9401, Name: '零作品歌手' }],
      total: 1,
      detailDelayMs: 10,
    });
    const plugin = loadPlugin(h.handler);
    const out = await plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 });
    assert.deepStrictEqual(out.map(function (x) { return [x.id, x.albumCount, x.mvCount]; }), [[9401, 0, 0]]);
    assert.strictEqual(h.statsCalls.length, 1);
    ok('explicit zero totals from detail are preserved as real 0');
  }
  {
    const h = createHarness({ rows: [], total: 0, fixtures: [] });
    const plugin = loadPlugin(h.handler);
    const out = await plugin.dispatch('user.subscribedArtists', { limit: 30, offset: 0 });
    assert.deepStrictEqual(out, []);
    assert.strictEqual(h.statsCalls.length, 0);
    ok('successful empty follow-singer response returns [] without stats calls');
  }

  console.log('SUMMARY: passed=' + passed + ', failed=0');
})().catch(function (e) {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
