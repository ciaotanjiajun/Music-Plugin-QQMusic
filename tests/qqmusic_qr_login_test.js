// QQ音乐插件微信 / QQ 扫码登录离线回归测试。
// 运行：node tests/qqmusic_qr_login_test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const pluginPath = path.join(__dirname, '..', 'plugins', 'qqmusic', 'plugin.js');
const source = fs.readFileSync(pluginPath, 'utf8');
const EXPECTED_VERSION = '2026.12.28.1';

const QQ_QR_URL = 'http://txz.qq.com/p?k=QQ_TEST_QR_KEY&f=716027609';
const QQ_QR_TOKEN = 'QQ_QR_TOKEN_SECRET_1234567890';
const QQ_QR_CONTEXT_1 = 'QQ_CONTEXT_SECRET_1';
const QQ_QR_CONTEXT_2 = 'QQ_CONTEXT_SECRET_2';
const QQ_QR_CONTEXT_3 = 'QQ_CONTEXT_SECRET_3';
const QQ_AUTH_CODE = 'QQ_AUTH_CODE_SECRET_123456';
const QQ_MUSICKEY = 'QQ_MUSICKEY_SECRET_1234567890';
const QQ_ACCESS_TOKEN = 'QQ_ACCESS_TOKEN_SECRET_123456';
const QQ_REFRESH_TOKEN = 'QQ_REFRESH_TOKEN_SECRET_123456';
const WX_UUID = 'WXUUID12345678';
const WX_AUTH_CODE = 'WX_AUTH_CODE_SECRET_123456';
const WX_MUSICKEY = 'WX_MUSICKEY_SECRET_1234567890';

const CHANNELS = [
  { id: 'wechat', label: '微信扫码' },
  { id: 'qq', label: 'QQ 扫码' },
];

function clone(v) {
  return JSON.parse(JSON.stringify(v));
}
function nextItem(queue, fallback) {
  if (Array.isArray(queue) && queue.length) return queue.shift();
  return fallback;
}
function asHttpResponse(item, fallbackBody) {
  if (item && item.throw) throw new Error(String(item.throw));
  if (item && (item.status !== undefined || item.body !== undefined)) return item;
  return { status: 200, body: item === undefined || item === null ? fallbackBody : item };
}
function qqCreateResponse(overrides) {
  return Object.assign({
    code: 0,
    message: 'ok',
    data: { qrUrl: QQ_QR_URL, qrToken: QQ_QR_TOKEN },
    __context__: QQ_QR_CONTEXT_1,
  }, overrides || {});
}
function qqPollResponse(status, redirectUri, ctx, overrides) {
  return Object.assign({
    code: 0,
    message: 'ok',
    data: { status: status, redirectUri: redirectUri || '' },
    __context__: ctx || QQ_QR_CONTEXT_2,
  }, overrides || {});
}
function qqLoginOkResponse() {
  return {
    code: 0,
    message: 'ok',
    req: {
      code: 0,
      data: {
        musicid: 10002,
        musickey: QQ_MUSICKEY,
        loginType: 1,
        openid: 'QQ_OPENID',
        unionid: 'QQ_UNIONID',
        encryptUin: 'EUIN_QQ',
        access_token: QQ_ACCESS_TOKEN,
        refresh_token: QQ_REFRESH_TOKEN,
        expired_at: 1893456000,
        musickeyCreateTime: 1798418000,
        nick: 'QQ扫码用户',
        logo: 'https://q1.qlogo.cn/qq.png',
      },
    },
  };
}
function wechatLoginOkResponse() {
  return {
    code: 0,
    req_0: {
      code: 0,
      data: {
        musicid: 10001,
        musickey: WX_MUSICKEY,
        loginType: 2,
        wxopenid: 'WX_OPENID',
        wxunionid: 'WX_UNIONID',
        encryptUin: 'EUIN_WX',
      },
    },
  };
}
function searchTracksResponse() {
  return {
    code: 0,
    req_0: {
      code: 0,
      data: {
        code: 0,
        meta: { sum: 1 },
        body: {
          item_song: [{
            id: 9001,
            mid: 'songmid9001',
            name: '测试歌曲',
            singer: [{ id: 14504, mid: 'singer14504', name: '初音未来' }],
            album: { id: 1, mid: 'albummid1', name: '测试专辑' },
            interval: 180,
            file: { media_mid: 'media9001' },
          }],
        },
      },
    },
  };
}
function songDetailResponse() {
  return {
    code: 0,
    data: [{
      id: 9001,
      mid: 'songmid9001',
      name: '测试歌曲',
      singer: [{ id: 14504, mid: 'singer14504', name: '初音未来' }],
      album: { id: 1, mid: 'albummid1', name: '测试专辑' },
      interval: 180,
      file: { media_mid: 'media9001' },
    }],
  };
}
function playlistResponse() {
  return {
    code: 0,
    req_0: {
      code: 0,
      data: {
        dirinfo: { id: 123456, title: '测试歌单', songnum: 1 },
        songlist: [{
          id: 9001,
          mid: 'songmid9001',
          name: '测试歌曲',
          singer: [{ id: 14504, mid: 'singer14504', name: '初音未来' }],
          album: { id: 1, mid: 'albummid1', name: '测试专辑' },
          interval: 180,
          file: { media_mid: 'media9001' },
        }],
        total_song_num: 1,
        hasmore: false,
      },
    },
  };
}

function createRuntime(options) {
  const o = options || {};
  const logs = [];
  const savedStates = [];
  const calls = [];
  const state = clone(o.state || {});
  const cfg = {
    wechatConnectHtml: '<html><script>var qr="https://open.weixin.qq.com/connect/qrcode/' + WX_UUID + '";</script></html>',
    wechatPollResponses: [],
    qqCreateResponses: [],
    qqPollResponses: [],
    qqLoginResponses: [],
    userInfoResponses: [],
    musicuHandler: o.musicuHandler || null,
  };
  const runtime = {
    logs: logs,
    calls: calls,
    savedStates: savedStates,
    state: state,
    cfg: cfg,
    handler: async function (req) {
      calls.push({
        url: String(req.url || ''),
        method: String(req.method || 'GET').toUpperCase(),
        headers: clone(req.headers || {}),
        body: req.body,
      });
      const url = String(req.url || '');
      if (url.indexOf('https://open.weixin.qq.com/connect/qrconnect') === 0) {
        const item = nextItem(cfg.wechatCreateResponses, null);
        if (item && item.throw) throw new Error(item.throw);
        return asHttpResponse(item, cfg.wechatConnectHtml);
      }
      if (url.indexOf('https://lp.open.weixin.qq.com/connect/l/qrconnect') === 0) {
        const item = nextItem(cfg.wechatPollResponses, { status: 200, body: 'window.wx_errcode=408;' });
        return asHttpResponse(item, 'window.wx_errcode=408;');
      }
      if (url.indexOf('https://graph.qq.com/connect/api/v1/qrcode/create') === 0) {
        const item = nextItem(cfg.qqCreateResponses, { status: 200, body: qqCreateResponse() });
        return asHttpResponse(item, qqCreateResponse());
      }
      if (url.indexOf('https://graph.qq.com/connect/api/v1/qrcode/poll') === 0) {
        const item = nextItem(cfg.qqPollResponses, { status: 200, body: qqPollResponse('QR_WAITING', '', QQ_QR_CONTEXT_2) });
        return asHttpResponse(item, qqPollResponse('QR_WAITING', '', QQ_QR_CONTEXT_2));
      }
      if (url.indexOf('https://u.y.qq.com/cgi-bin/musicu.fcg') === 0) {
        let payload = {};
        try { payload = JSON.parse(String(req.body || '{}')); } catch (_e) {}
        const mod = payload.req_0 || payload.req || {};
        const moduleName = String(mod.module || '');
        const method = String(mod.method || '');
        if (cfg.musicuHandler) {
          const custom = await cfg.musicuHandler(moduleName, method, payload, req);
          if (custom) return asHttpResponse(custom, custom);
        }
        if (moduleName === 'music.login.LoginServer' && method === 'Login') {
          const item = nextItem(cfg.qqLoginResponses, null);
          void item;
          return { status: 200, body: wechatLoginOkResponse() };
        }
        if (moduleName === 'QQConnectLogin.LoginServer' && method === 'QQLogin') {
          const item = nextItem(cfg.qqLoginResponses, { status: 200, body: qqLoginOkResponse() });
          return asHttpResponse(item, qqLoginOkResponse());
        }
        if (moduleName === 'music.UserInfo.userInfoServer' && method === 'GetLoginUserInfo') {
          const custom = nextItem(cfg.userInfoResponses, null);
          if (custom) return asHttpResponse(custom, custom);
          const comm = payload.comm || {};
          const headers = req.headers || {};
          const cookie = String(headers.Cookie || headers.cookie || '');
          const authst = String(comm.authst || '');
          if (authst === QQ_MUSICKEY || cookie.indexOf(QQ_MUSICKEY) >= 0) {
            return {
              status: 200,
              body: {
                code: 0,
                req_0: {
                  code: 0,
                  data: {
                    info: {
                      nick: 'QQ扫码用户',
                      logo: 'https://q1.qlogo.cn/qq.png',
                      uin: '10002',
                      musicid: 10002,
                      encryptUin: 'EUIN_QQ',
                    },
                  },
                },
              },
            };
          }
          return {
            status: 200,
            body: {
              code: 0,
              req_0: {
                code: 0,
                data: {
                  info: {
                    nick: '微信扫码用户',
                    logo: 'https://wx.qlogo.cn/wx.png',
                    uin: '10001',
                    musicid: 10001,
                  },
                },
              },
            },
          };
        }
        if (moduleName === 'music.search.SearchCgiService') {
          return { status: 200, body: searchTracksResponse() };
        }
        if (moduleName === 'vkey.GetVkeyServer' && method === 'CgiGetVkey') {
          return {
            status: 200,
            body: {
              code: 0,
              req_0: {
                code: 0,
                data: { midurlinfo: [{ purl: 'media9001.mp3' }], result: 0 },
              },
            },
          };
        }
        if (moduleName === 'music.srfDissInfo.DissInfo' && method === 'CgiGetDiss') {
          return { status: 200, body: playlistResponse() };
        }
        return { status: 200, body: { code: 0, req_0: { code: 0, data: {} } } };
      }
      if (url.indexOf('https://c.y.qq.com/v8/fcg-bin/fcg_play_single_song.fcg') === 0) {
        return { status: 200, body: songDetailResponse() };
      }
      throw new Error('unexpected request ' + req.method + ' ' + url);
    },
  };

  global.musicHost = {
    state: state,
    platform: 'windows',
    appVersion: EXPECTED_VERSION,
    async request(req) {
      return await runtime.handler(req);
    },
    saveState(nextState) {
      savedStates.push(clone(nextState || state));
    },
    log(msg) {
      logs.push(String(msg));
    },
  };
  const mod = { exports: {} };
  new Function('module', 'exports', source)(mod, mod.exports);
  runtime.plugin = mod.exports;
  return runtime;
}

(async () => {
  let passed = 0;
  const ok = function (name) {
    passed++;
    console.log('PASS', name);
  };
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
  const qqCreateCalls = function (rt) {
    return rt.calls.filter(function (c) { return c.url.indexOf('/connect/api/v1/qrcode/create') >= 0; });
  };
  const qqPollCalls = function (rt) {
    return rt.calls.filter(function (c) { return c.url.indexOf('/connect/api/v1/qrcode/poll') >= 0; });
  };
  const musicuCalls = function (rt, moduleName, method) {
    return rt.calls.filter(function (c) {
      if (c.url.indexOf('musicu.fcg') < 0) return false;
      let payload = {};
      try { payload = JSON.parse(String(c.body || '{}')); } catch (_e) {}
      const mod = payload.req_0 || payload.req || {};
      return (!moduleName || mod.module === moduleName) && (!method || mod.method === method);
    });
  };
  const createQqSession = async function (rt) {
    const created = await rt.plugin.dispatch('auth.qr.create', { channel: 'qq' });
    assert.strictEqual(created.channel, 'qq');
    return created;
  };

  // 1. 版本、默认微信通道、提示字段与 channels 固定顺序。
  {
    assert.strictEqual((source.match(/@version\s+([^\s*]+)/) || [])[1], EXPECTED_VERSION);
    const rt = createRuntime();
    const hs = await rt.plugin.dispatch('handshake', {});
    assert.strictEqual(hs.plugin.version, EXPECTED_VERSION);
    assert.ok(hs.capabilities.includes('auth.qr'));

    const res = await rt.plugin.dispatch('auth.qr.create', {});
    assert.ok(res.key && res.key.indexOf('wx_') === 0);
    assert.strictEqual(res.url, 'https://open.weixin.qq.com/connect/confirm?uuid=' + WX_UUID);
    assert.strictEqual(res.hint, '请使用微信扫码登录');
    assert.strictEqual(res.channel, 'wechat');
    assert.deepStrictEqual(res.channels, CHANNELS);
    assert.deepStrictEqual(Object.keys(res).sort(), ['channel', 'channels', 'hint', 'key', 'url']);
    assert.strictEqual(rt.calls.filter(function (c) { return c.url.indexOf('https://open.weixin.qq.com/connect/qrconnect') === 0; }).length, 1);

    const res2 = await rt.plugin.dispatch('auth.qr.create', { channel: 'wechat' });
    assert.strictEqual(res2.channel, 'wechat');
    assert.strictEqual(res2.hint, '请使用微信扫码登录');
    assert.deepStrictEqual(res2.channels, CHANNELS);
    assert.notStrictEqual(res2.key, res.key);
    ok('default channel keeps wechat and returns hint/channel/channels in fixed order');

    const before = rt.calls.length;
    await rejectWith(rt.plugin.dispatch('auth.qr.create', { channel: 'alipay' }), /不支持的扫码通道/, 'unknown channel');
    assert.strictEqual(rt.calls.length, before, 'unknown channel must not fall back to a network request');
    ok('unknown channel fails explicitly without silent fallback');
  }

  // 2. QQ 通道创建：官方网页登录链路、请求头、二维码内容与字段。
  {
    const rt = createRuntime();
    const res = await createQqSession(rt);
    assert.ok(res.key.indexOf('qq_') === 0);
    assert.strictEqual(res.url, QQ_QR_URL);
    assert.strictEqual(res.hint, '请使用 QQ 扫码登录');
    assert.strictEqual(res.channel, 'qq');
    assert.deepStrictEqual(res.channels, CHANNELS);
    assert.deepStrictEqual(Object.keys(res).sort(), ['channel', 'channels', 'hint', 'key', 'url']);

    const createCalls = qqCreateCalls(rt);
    assert.strictEqual(createCalls.length, 1);
    const req = createCalls[0];
    assert.strictEqual(req.method, 'POST');
    const headers = req.headers;
    assert.strictEqual(headers.Origin, 'https://graph.qq.com');
    assert.ok(String(headers.Referer || '').indexOf('https://graph.qq.com/connect/') === 0);
    assert.match(String(headers['x-connect-uuid'] || ''), /^[0-9a-f]{32}$/);
    assert.strictEqual(headers['x-connect-locale'], '2052');
    const body = JSON.parse(req.body);
    assert.strictEqual(body.appid, 100497308);
    assert.strictEqual(body.redirect_uri, 'https://y.qq.com/portal/wx_redirect.html?login_type=1&surl=https%3A%2F%2Fy.qq.com%2F');
    assert.strictEqual(body.scope, 'get_user_info,get_app_friends');
    assert.strictEqual(body.response_type, 'code');
    assert.strictEqual(body.state, 'state');
    ok('qq channel creates QR through official QQ Connect web login API');
  }

  // 3. QQ 轮询 waiting / scanned / confirmed，授权后换取并校验凭证，落盘后各能力可用。
  {
    const rt = createRuntime();
    rt.cfg.qqPollResponses = [
      { status: 200, body: qqPollResponse('QR_WAITING', '', QQ_QR_CONTEXT_2) },
      { status: 200, body: qqPollResponse('QR_SCANNED', '', QQ_QR_CONTEXT_3) },
      {
        status: 200,
        body: qqPollResponse(
          'QR_CONFIRMED',
          'https://y.qq.com/portal/wx_redirect.html?login_type=1&surl=https%3A%2F%2Fy.qq.com%2F&code=' + encodeURIComponent(QQ_AUTH_CODE) + '&state=state',
          QQ_QR_CONTEXT_3,
        ),
      },
    ];
    const created = await createQqSession(rt);
    const createHeaders = qqCreateCalls(rt)[0].headers;

    const waiting = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
    assert.strictEqual(waiting.status, 'waiting');
    assert.strictEqual(waiting.message, '请使用 QQ 扫码登录 QQ 音乐');
    let pollCalls = qqPollCalls(rt);
    assert.strictEqual(pollCalls.length, 1);
    assert.strictEqual(pollCalls[0].headers['x-connect-uuid'], createHeaders['x-connect-uuid']);
    assert.strictEqual(JSON.parse(pollCalls[0].body).qr_token, QQ_QR_TOKEN);
    assert.strictEqual(JSON.parse(pollCalls[0].body).__context__, QQ_QR_CONTEXT_1);

    const scanned = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
    assert.strictEqual(scanned.status, 'scanned');
    assert.strictEqual(scanned.message, '已扫描，请在手机上确认登录');
    pollCalls = qqPollCalls(rt);
    assert.strictEqual(JSON.parse(pollCalls[1].body).__context__, QQ_QR_CONTEXT_2, 'poll must carry updated context');

    const confirmed = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
    assert.strictEqual(confirmed.status, 'authorized', JSON.stringify(confirmed));
    assert.strictEqual(confirmed.account.userId, 10002);
    assert.strictEqual(confirmed.account.nickname, 'QQ扫码用户');
    assert.strictEqual(confirmed.account.loggedIn, true);

    const loginCalls = musicuCalls(rt, 'QQConnectLogin.LoginServer', 'QQLogin');
    assert.strictEqual(loginCalls.length, 1);
    const loginPayload = JSON.parse(loginCalls[0].body);
    assert.deepStrictEqual(Object.keys(loginPayload.req).sort(), ['method', 'module', 'param']);
    assert.strictEqual(loginPayload.req.param.code, QQ_AUTH_CODE);
    assert.strictEqual(loginPayload.comm.g_tk, 5381);
    assert.strictEqual(loginPayload.comm.platform, 'yqq');
    assert.strictEqual(loginPayload.req_0, undefined, 'official QQ web login uses req, not req_0');
    assert.ok(!(loginCalls[0].headers.Cookie || '').includes('qm_keyst'), 'QQLogin exchange must not carry old login Cookie');

    const verifyCalls = musicuCalls(rt, 'music.UserInfo.userInfoServer', 'GetLoginUserInfo');
    assert.strictEqual(verifyCalls.length, 1, 'confirmed scan must validate credentials before authorized');
    const verifyPayload = JSON.parse(verifyCalls[0].body);
    assert.strictEqual(String(verifyPayload.comm.qq), '10002');
    assert.strictEqual(verifyPayload.comm.authst, QQ_MUSICKEY);
    const savedCookie = String(verifyCalls[0].headers.Cookie || '');
    assert.ok(savedCookie.includes('qm_keyst=' + QQ_MUSICKEY));
    assert.ok(savedCookie.includes('uin=10002'));
    assert.ok(savedCookie.includes('tmeLoginType=1'));
    assert.ok(savedCookie.includes('psrf_qqopenid=QQ_OPENID'));
    assert.ok(savedCookie.includes('psrf_qqunionid=EUIN_QQ'));
    assert.ok(savedCookie.includes('psrf_qqaccess_token=' + QQ_ACCESS_TOKEN));
    assert.ok(savedCookie.includes('psrf_qqrefresh_token=' + QQ_REFRESH_TOKEN));
    assert.ok(savedCookie.includes('psrf_access_token_expiresAt=1893456000'));
    assert.ok(savedCookie.includes('psrf_musickey_createtime=1798418000'));
    assert.ok(savedCookie.includes('euin=EUIN_QQ'));

    const st = await rt.plugin.dispatch('auth.state', {});
    assert.deepStrictEqual(st, { hasSession: true, loggedIn: true });
    const acc = await rt.plugin.dispatch('auth.account', {});
    assert.strictEqual(acc.userId, 10002);
    assert.strictEqual(acc.nickname, 'QQ扫码用户');
    const exported = await rt.plugin.dispatch('auth.cookie.export', {});
    assert.ok(exported.cookie.includes('qm_keyst=' + QQ_MUSICKEY));
    assert.ok(exported.cookie.includes('uin=10002'));
    assert.ok(rt.savedStates.some(function (s) { return s.cookies && s.cookies.qm_keyst === QQ_MUSICKEY && s.account && s.account.userId === 10002; }));

    const after = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
    assert.strictEqual(after.status, 'expired');
    ok('qq confirmed scan exchanges and validates credentials, persists normalized state');

    // 登录后搜索、取流、歌单、账号资料均携带 QQ 登录态并可正常调用。
    const search = await rt.plugin.dispatch('search.tracks', { q: '初音未来', limit: 5, offset: 0 });
    assert.strictEqual(search.items.length, 1);
    assert.strictEqual(search.items[0].id, 9001);
    const searchCall = musicuCalls(rt, 'music.search.SearchCgiService')[0];
    const searchPayload = JSON.parse(searchCall.body);
    assert.strictEqual(String(searchPayload.comm.uin), '10002');
    assert.strictEqual(String(searchPayload.comm.uid), '10002');
    assert.ok(String(searchCall.headers.Cookie || '').includes('qm_keyst=' + QQ_MUSICKEY));

    const streams = await rt.plugin.dispatch('stream.resolve', { id: 9001 });
    assert.ok(streams['9001'] && streams['9001'].url.indexOf('media9001.mp3') >= 0);
    const vkeyCall = musicuCalls(rt, 'vkey.GetVkeyServer', 'CgiGetVkey')[0];
    const vkeyPayload = JSON.parse(vkeyCall.body);
    assert.strictEqual(String(vkeyPayload.req_0.param.uin), '10002');
    assert.ok(String(vkeyCall.headers.Cookie || '').includes('qm_keyst=' + QQ_MUSICKEY));

    const playlist = await rt.plugin.dispatch('playlist.get', { id: 123456 });
    assert.strictEqual(playlist.info.name, '测试歌单');
    const playlistCall = musicuCalls(rt, 'music.srfDissInfo.DissInfo', 'CgiGetDiss')[0];
    assert.ok(String(playlistCall.headers.Cookie || '').includes('qm_keyst=' + QQ_MUSICKEY));

    const accAgain = await rt.plugin.dispatch('auth.account', {});
    assert.strictEqual(accAgain.userId, 10002);
    ok('post-login search/stream/playlist/account APIs use QQ credentials');

    const out = await rt.plugin.dispatch('auth.logout', {});
    assert.strictEqual(out.ok, true);
    const st2 = await rt.plugin.dispatch('auth.state', {});
    assert.deepStrictEqual(st2, { hasSession: false, loggedIn: false });
    const acc2 = await rt.plugin.dispatch('auth.account', {});
    assert.strictEqual(acc2.loggedIn, false);
    await rejectWith(rt.plugin.dispatch('auth.cookie.export', {}), /当前未登录/, 'cookie export after logout');
    const latestSaved = rt.savedStates[rt.savedStates.length - 1];
    assert.strictEqual(latestSaved.cookies, undefined);
    assert.strictEqual(latestSaved.account, undefined);
    ok('logout clears QQ session cookies, cached account and exportability');
  }

  // 4. 微信默认扫码链路不回归，且按 key 隔离通道。
  {
    const rt = createRuntime();
    rt.cfg.wechatPollResponses = [
      { status: 200, body: 'window.wx_errcode=408;' },
      { status: 200, body: 'window.wx_errcode=404;' },
      { status: 200, body: "window.wx_errcode=405;window.wx_code='" + WX_AUTH_CODE + "';" },
    ];
    const created = await rt.plugin.dispatch('auth.qr.create', {});
    assert.strictEqual(created.channel, 'wechat');
    assert.strictEqual(created.hint, '请使用微信扫码登录');
    assert.strictEqual(created.url, 'https://open.weixin.qq.com/connect/confirm?uuid=' + WX_UUID);

    const mismatch = await rt.plugin.dispatch('auth.qr.poll', { key: created.key, channel: 'qq' });
    assert.strictEqual(mismatch.status, 'failed');
    assert.ok(mismatch.message.indexOf('通道不匹配') >= 0);
    const stAfterMismatch = await rt.plugin.dispatch('auth.state', {});
    assert.strictEqual(stAfterMismatch.hasSession, false);

    const w1 = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
    assert.strictEqual(w1.status, 'waiting');
    assert.strictEqual(w1.message, '请使用微信扫码登录 QQ 音乐');
    const w2 = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
    assert.strictEqual(w2.status, 'scanned');
    assert.strictEqual(w2.message, '已扫描，请在手机上确认登录');
    const w3 = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
    assert.strictEqual(w3.status, 'authorized', JSON.stringify(w3));
    assert.strictEqual(w3.account.userId, 10001);
    const wxLogin = musicuCalls(rt, 'music.login.LoginServer', 'Login')[0];
    const wxPayload = JSON.parse(wxLogin.body);
    assert.strictEqual(wxPayload.req_0.param.code, WX_AUTH_CODE);
    assert.strictEqual(wxPayload.req_0.param.strAppid, 'wx48db31d50e334801');
    assert.strictEqual(wxPayload.comm.tmeLoginType, 1);
    const st = await rt.plugin.dispatch('auth.state', {});
    assert.strictEqual(st.hasSession, true);
    const exported = await rt.plugin.dispatch('auth.cookie.export', {});
    assert.ok(exported.cookie.includes('qm_keyst=' + WX_MUSICKEY));

    // 微信与 QQ 会话按 key 隔离：一个过期不影响另一个。
    const rt2 = createRuntime();
    rt2.cfg.qqPollResponses = [{ status: 200, body: qqPollResponse('QR_WAITING', '', QQ_QR_CONTEXT_2) }];
    const qqCreated = await createQqSession(rt2);
    const wxCreated = await rt2.plugin.dispatch('auth.qr.create', { channel: 'wechat' });
    const cross1 = await rt2.plugin.dispatch('auth.qr.poll', { key: qqCreated.key, channel: 'wechat' });
    assert.strictEqual(cross1.status, 'failed');
    const qqWait = await rt2.plugin.dispatch('auth.qr.poll', { key: qqCreated.key });
    assert.strictEqual(qqWait.status, 'waiting');
    assert.strictEqual(qqWait.message, '请使用 QQ 扫码登录 QQ 音乐');
    const wxWait = await rt2.plugin.dispatch('auth.qr.poll', { key: wxCreated.key });
    assert.strictEqual(wxWait.status, 'waiting');
    assert.strictEqual(wxWait.message, '请使用微信扫码登录 QQ 音乐');
    const unknownKey = await rt2.plugin.dispatch('auth.qr.poll', { key: 'nonexistent_key' });
    assert.strictEqual(unknownKey.status, 'expired');

    rt2.cfg.qqPollResponses = [{ status: 200, body: qqPollResponse('QR_EXPIRED', '', QQ_QR_CONTEXT_2) }];
    const qqExpired = await rt2.plugin.dispatch('auth.qr.poll', { key: qqCreated.key });
    assert.strictEqual(qqExpired.status, 'expired');
    const wxStill = await rt2.plugin.dispatch('auth.qr.poll', { key: wxCreated.key });
    assert.strictEqual(wxStill.status, 'waiting');
    ok('wechat QR login does not regress and channels are isolated by key');
  }

  // 5. 过期、取消、拒绝、风控、网络异常与确认后凭证失败均返回可读错误。
  {
    const cases = [
      { name: 'qr_expired', poll: { status: 200, body: qqPollResponse('QR_EXPIRED', '', QQ_QR_CONTEXT_2) }, status: 'expired', pattern: /过期/ },
      { name: 'qr_canceled', poll: { status: 200, body: qqPollResponse('QR_CANCELED', '', QQ_QR_CONTEXT_2) }, status: 'failed', pattern: /取消/ },
      { name: 'qr_rejected', poll: { status: 200, body: qqPollResponse('QR_REJECTED', '', QQ_QR_CONTEXT_2) }, status: 'failed', pattern: /拒绝/ },
      { name: 'risk_44001', poll: { status: 200, body: { code: 44001, message: '非法请求' } }, status: 'failed', pattern: /风控/ },
      { name: 'expired_41001', poll: { status: 200, body: { code: 41001, message: '扫码会话已失效，请重新扫码' } }, status: 'expired', pattern: /失效/ },
      { name: 'busy_49001', poll: { status: 200, body: { code: 49001, message: '服务繁忙，请稍后重试' } }, status: 'failed', pattern: /繁忙|稍后重试/ },
      { name: 'network_error', poll: { throw: 'mock socket closed' }, status: 'failed', pattern: /网络异常/ },
      { name: 'http_error', poll: { status: 502, body: 'bad gateway' }, status: 'failed', pattern: /HTTP 502|网络异常/ },
    ];
    for (let i = 0; i < cases.length; i++) {
      const c = cases[i];
      const rt = createRuntime();
      rt.cfg.qqPollResponses = (c.name === 'busy_49001' || c.name === 'network_error') ? [c.poll, clone(c.poll)] : [c.poll];
      const created = await createQqSession(rt);
      const res = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
      assert.strictEqual(res.status, c.status, c.name + ': ' + JSON.stringify(res));
      assert.ok(res.message && c.pattern.test(res.message), c.name + ': ' + res.message);
      const st = await rt.plugin.dispatch('auth.state', {});
      assert.strictEqual(st.hasSession, false, c.name + ' must not persist login');
    }
    ok('qq poll expiry/cancel/reject/risk/network errors are readable and never authorize');

    // 已扫码确认但换取/校验失败，绝不返回 authorized，也不落盘。
    {
      const rt = createRuntime();
      rt.cfg.qqPollResponses = [{ status: 200, body: qqPollResponse('QR_CONFIRMED', 'https://y.qq.com/portal/wx_redirect.html?login_type=1&code=' + QQ_AUTH_CODE, QQ_QR_CONTEXT_3) }];
      rt.cfg.qqLoginResponses = [{ status: 200, body: { code: 0, req: { code: 1000, msg: 'code expired' } } }];
      const created = await createQqSession(rt);
      const res = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
      assert.strictEqual(res.status, 'failed');
      assert.ok(/过期|无效/.test(res.message));
      assert.strictEqual((await rt.plugin.dispatch('auth.state', {})).hasSession, false);
      assert.strictEqual(rt.savedStates.length, 0, 'failed exchange must not save state');
    }
    {
      const rt = createRuntime();
      rt.cfg.qqPollResponses = [{ status: 200, body: qqPollResponse('QR_CONFIRMED', 'https://y.qq.com/portal/wx_redirect.html?login_type=1&code=' + QQ_AUTH_CODE, QQ_QR_CONTEXT_3) }];
      rt.cfg.qqLoginResponses = [{ status: 200, body: { code: 0, req: { code: 0, data: { musicid: 10002 } } } }];
      const created = await createQqSession(rt);
      const res = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
      assert.strictEqual(res.status, 'failed');
      assert.ok(/登录凭证/.test(res.message));
      assert.strictEqual((await rt.plugin.dispatch('auth.state', {})).hasSession, false);
    }
    {
      const rt = createRuntime();
      rt.cfg.qqPollResponses = [{ status: 200, body: qqPollResponse('QR_CONFIRMED', 'https://y.qq.com/portal/wx_redirect.html?login_type=1&code=' + QQ_AUTH_CODE, QQ_QR_CONTEXT_3) }];
      rt.cfg.userInfoResponses = [{ status: 200, body: { code: 0, req_0: { code: 1000, msg: 'invalid cookie' } } }];
      const created = await createQqSession(rt);
      const res = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
      assert.strictEqual(res.status, 'failed');
      assert.ok(/Cookie|登录|无效/.test(res.message));
      assert.strictEqual((await rt.plugin.dispatch('auth.state', {})).hasSession, false);
      assert.strictEqual(rt.savedStates.length, 0);
    }
    {
      const rt = createRuntime();
      rt.cfg.qqPollResponses = [{ status: 200, body: qqPollResponse('QR_CONFIRMED', 'https://y.qq.com/portal/wx_redirect.html?login_type=1&state=no_code', QQ_QR_CONTEXT_3) }];
      const created = await createQqSession(rt);
      const res = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
      assert.strictEqual(res.status, 'failed');
      assert.ok(/授权码/.test(res.message));
      assert.strictEqual((await rt.plugin.dispatch('auth.state', {})).hasSession, false);
    }
    ok('qq confirmed state is not treated as logged in when code exchange or validation fails');

    // 创建失败可读错误，不返回二维码。
    {
      const rt = createRuntime();
      rt.cfg.qqCreateResponses = [{ status: 200, body: { code: 44001, message: '非法请求' } }];
      await rejectWith(rt.plugin.dispatch('auth.qr.create', { channel: 'qq' }), /获取 QQ 扫码二维码失败.*非法请求/, 'qq create API error');
      assert.strictEqual(rt.savedStates.length, 0);
      const rt2 = createRuntime();
      rt2.cfg.qqCreateResponses = [{ throw: 'mock timeout' }, { throw: 'mock timeout' }];
      await rejectWith(rt2.plugin.dispatch('auth.qr.create', { channel: 'qq' }), /网络请求失败/, 'qq create network error');
    }
    ok('qq QR creation failure returns readable errors');
  }

  // 6. 会话 TTL 过期与日志脱敏。
  {
    const rt = createRuntime();
    const created = await createQqSession(rt);
    const realNow = Date.now;
    Date.now = function () { return realNow() + 6 * 60 * 1000; };
    let res;
    try {
      res = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
    } finally {
      Date.now = realNow;
    }
    assert.strictEqual(res.status, 'expired');
    assert.ok(/过期/.test(res.message));
    assert.strictEqual(qqPollCalls(rt).length, 0, 'expired session must not poll remote');
    ok('qq QR session expires after ttl without leaking login state');

    const rt2 = createRuntime();
    rt2.cfg.qqPollResponses = [
      { status: 200, body: qqPollResponse('QR_WAITING', '', QQ_QR_CONTEXT_2) },
      { status: 200, body: qqPollResponse('QR_CONFIRMED', 'https://y.qq.com/portal/wx_redirect.html?login_type=1&code=' + encodeURIComponent(QQ_AUTH_CODE), QQ_QR_CONTEXT_3) },
    ];
    const created2 = await createQqSession(rt2);
    await rt2.plugin.dispatch('auth.qr.poll', { key: created2.key });
    const authorized = await rt2.plugin.dispatch('auth.qr.poll', { key: created2.key });
    assert.strictEqual(authorized.status, 'authorized');
    const exported = await rt2.plugin.dispatch('auth.cookie.export', {});
    const allLogs = rt2.logs.join('\n');
    const secrets = [
      QQ_QR_TOKEN,
      QQ_QR_CONTEXT_1,
      QQ_QR_CONTEXT_2,
      QQ_QR_CONTEXT_3,
      QQ_AUTH_CODE,
      encodeURIComponent(QQ_AUTH_CODE),
      QQ_MUSICKEY,
      QQ_ACCESS_TOKEN,
      QQ_REFRESH_TOKEN,
      'EUIN_QQ',
      'QQ_OPENID',
      exported.cookie,
    ];
    for (let i = 0; i < secrets.length; i++) {
      assert.strictEqual(allLogs.includes(secrets[i]), false, 'log leaked secret: ' + secrets[i]);
    }
    ok('qq QR login logs never contain full cookie, token, code or credential');
  }

  // 7. 微信轮询网络异常返回可读提示且不误报成功。
  {
    const rt = createRuntime();
    rt.cfg.wechatPollResponses = [{ throw: 'mock timeout' }, { throw: 'mock timeout' }];
    const created = await rt.plugin.dispatch('auth.qr.create', {});
    const res = await rt.plugin.dispatch('auth.qr.poll', { key: created.key });
    assert.strictEqual(res.status, 'waiting');
    assert.ok(/网络异常/.test(res.message));
    assert.strictEqual((await rt.plugin.dispatch('auth.state', {})).hasSession, false);
    ok('wechat poll network error remains readable and does not authorize');
  }

  console.log('SUMMARY: passed=' + passed + ', failed=0');
})().catch((e) => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
