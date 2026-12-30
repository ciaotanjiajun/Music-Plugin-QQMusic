// QQ音乐插件 QRC 逐词歌词（YRC）离线回归测试。
// 运行：node tests/qqmusic_yrc_lyric_test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const pluginPath = path.join(__dirname, '..', 'plugins', 'qqmusic', 'plugin.js');
const source = fs.readFileSync(pluginPath, 'utf8');
const EXPECTED_VERSION = '2026.12.31.1';
// 合成样本经插件同款 QDes + zlib 加密，内容为 [ti:QRC加密测试] + 两行逐词 QRC 与 XML 包装。
const ENCRYPTED_QRC = '0c8d67dd3e549974b64ed2680459f13881aa15d10db4cc8324b86311d0d741bd6af5d8724f2b75716c3a763afd2e1295e89a7c2104101d47bf1a6e22dd71722e4f4325b25d8c46f020973e1e5351ff083a5f7d96d78b10c684983fd1e1504592ee862583720aea989adb39160049b672765920f93081922221eafb15aa92f0f9a72a15959edf9c57391d4c96b11cc6f7e34feb776ebaffbbc5179a3d6c5e2766253630983b3101cc5f0f179318c7e767a11df96ca7b0f0a19ece9a096da26e2f0859d43cade9255bac2ded0929eea3dea50971eab8c179d093e89ebf9c0d4da2';
const headerVersion = (source.match(/@version\s+([^\s*]+)/) || [])[1];

let requestHandler = async function () { throw new Error('unexpected network request'); };
const requests = [];
const logs = [];

global.musicHost = {
  state: {},
  platform: 'windows',
  appVersion: '2026.12.31.1',
  async request(req) {
    requests.push(JSON.parse(JSON.stringify({
      url: req.url,
      method: req.method || 'GET',
      body: req.body || '',
    })));
    return requestHandler(req);
  },
  saveState() {},
  log(msg) { logs.push(String(msg)); },
};

const instrumented = source.replace(
  'module.exports = { dispatch: dispatch };',
  'module.exports = { dispatch: dispatch, __test: { qrcContentToYrc, qrcContentToLrc, decodeLyricFieldWithYrc, decodeOptionalTextFieldWithYrc, decodeRomaField, decodeQrcEncryptedContent } };',
);
assert.notStrictEqual(instrumented, source, 'failed to instrument plugin exports');
const mod = { exports: {} };
new Function('module', 'exports', instrumented)(mod, mod.exports);
const plugin = mod.exports;
const T = plugin.__test;

function jsonResp(obj) {
  return { status: 200, headers: {}, body: JSON.stringify(obj) };
}
function lyricResponse(data) {
  return jsonResp({ lyric: { code: 0, data: data } });
}

(async () => {
  let passed = 0;
  const ok = (name) => { passed++; console.log('PASS', name); };

  {
    assert.strictEqual(headerVersion, EXPECTED_VERSION);
    const hs = await plugin.dispatch('handshake', {});
    assert.strictEqual(hs.plugin.version, EXPECTED_VERSION);
    ok('handshake reports date version ' + EXPECTED_VERSION);
  }

  {
    const qrc = '[12580,3470]难(12580,250)以(12830,300)忘(13130,370,1)记(13500,430)\n[16050,1000]你(16200,800)';
    const expected = '[12580,3470](12580,250,0)难(12830,300,0)以(13130,370,1)忘(13500,430,0)记\n[16050,1000](16200,800,0)你';
    assert.strictEqual(T.qrcContentToYrc(qrc), expected);
    assert.ok(expected.includes('(16200,800,0)你'), 'word time must remain absolute rather than line-relative');
    assert.strictEqual(
      T.qrcContentToYrc('[1000,2000](1000,300,0)你(1700,1000,0)好'),
      '[1000,2000](1000,300,0)你(1700,1000,0)好',
    );
    assert.strictEqual(
      T.qrcContentToYrc('[ti:测试]\n[0,2250]晴(0,160)天(160,160) (320,160)((480,160)Jay(640,160)'),
      '[0,2250](0,160,0)晴(160,160,0)天(320,160,0) (480,160,0)((640,160,0)Jay',
    );
    ok('QRC to YRC preserves line/word absolute times, text, spaces and marker');
  }

  {
    assert.strictEqual(T.qrcContentToYrc(''), '');
    assert.strictEqual(T.qrcContentToYrc(null), '');
    assert.strictEqual(T.qrcContentToYrc('not-a-qrc'), '');
    assert.strictEqual(T.qrcContentToYrc('[0,1000]没有词时间'), '');
    assert.strictEqual(T.qrcContentToYrc('[0,1000](bad,1)异常'), '');
    assert.strictEqual(T.qrcContentToLrc(''), '');
    ok('empty or malformed QRC returns empty YRC without throwing');
  }

  {
    const qrc = '[ti:测试]\n[0,1000]你(0,200)好(200,300)\n[1000,500]啊(1000,500)';
    assert.strictEqual(T.qrcContentToLrc(qrc), '[ti:测试]\n[00:00.00]你好\n[00:01.00]啊');
    const xml = '<QrcInfos><LyricInfo><Lyric_1 LyricType="1" LyricContent="[ti:XML]\n[500,1000]你(500,200)好(700,300)" /></LyricInfo></QrcInfos>';
    const res = T.decodeLyricFieldWithYrc(xml);
    assert.strictEqual(res.lrc, '[ti:XML]\n[00:00.50]你好');
    assert.strictEqual(res.yrc, '[500,1000](500,200,0)你(700,300,0)好');
    ok('line-level LRC remains compatible and XML QRC is extracted');
  }

  {
    const transQrc = [
      '[ti:翻译]',
      '[1000,2000]你(译)(1000,300)好(译)(1300,700)',
      '[3000,1000]世(译)(3000,250)界(译)(3250,500)',
    ].join('\n');
    const romaQrc = [
      '[ti:Roma]',
      '[1000,2000]ni (1000,300)hao (1300,700)',
      '[3000,1000]shi (3000,250)jie (3250,500)',
    ].join('\n');
    const transB64 = Buffer.from(transQrc, 'utf8').toString('base64');
    let sawQrcParam = null;
    requestHandler = async function (req) {
      if (req.url.indexOf('fcg_play_single_song.fcg') >= 0) {
        return jsonResp({ code: 0, data: [{ id: 8801, mid: 'qrcmid8801', name: 'QRC歌曲' }] });
      }
      if (req.url.indexOf('musicu.fcg') >= 0) {
        const body = JSON.parse(req.body);
        const modBody = body.lyric || body.req_0 || {};
        if (modBody.method === 'GetPlayLyricInfo') {
          sawQrcParam = modBody.param && modBody.param.qrc;
          assert.strictEqual(modBody.param.songID, 8801);
          assert.strictEqual(modBody.param.songMID, 'qrcmid8801');
          return lyricResponse({ lyric: ENCRYPTED_QRC, trans: transB64, roma: romaQrc });
        }
      }
      throw new Error('unexpected request ' + req.url);
    };
    requests.length = 0;
    const r = await plugin.dispatch('lyric.get', { id: 8801, withRomaji: true });
    assert.strictEqual(sawQrcParam, 1, 'lyric request must ask for QRC content');
    assert.strictEqual(r.lrc, '[ti:QRC加密测试]\n[00:01.00]你好\n[00:03.00]世界');
    assert.strictEqual(r.translated, '[ti:翻译]\n[00:01.00]你(译)好(译)\n[00:03.00]世(译)界(译)');
    assert.strictEqual(r.romaji, '[ti:Roma]\n[00:01.00]ni hao\n[00:03.00]shi jie');
    assert.strictEqual(r.yrc, '[1000,2000](1000,300,0)你(1300,700,0)好\n[3000,1000](3000,250,0)世(3250,500,0)界');
    assert.strictEqual(r.ytlrc, '[1000,2000](1000,300,0)你(译)(1300,700,0)好(译)\n[3000,1000](3000,250,0)世(译)(3250,500,0)界(译)');
    assert.strictEqual(r.yromalrc, '[1000,2000](1000,300,0)ni (1300,700,0)hao \n[3000,1000](3000,250,0)shi (3250,500,0)jie ');
    assert.strictEqual(r.message, '');
    ok('lyric.get requests qrc=1 and returns yrc/ytlrc/yromalrc with line-level fallbacks');

    const noRoma = await plugin.dispatch('lyric.get', { id: 8801, withRomaji: false });
    assert.strictEqual(noRoma.romaji, '');
    assert.strictEqual(noRoma.yromalrc, '');
    assert.strictEqual(noRoma.yrc, r.yrc);
    assert.strictEqual(noRoma.ytlrc, r.ytlrc);
    ok('withRomaji=false gates yromalrc while keeping primary and translation YRC');
  }

  {
    const enc = '0'.repeat(32);
    const bad1 = T.decodeLyricFieldWithYrc(enc);
    assert.deepStrictEqual(bad1, { lrc: '', yrc: '' });
    const bad2 = T.decodeOptionalTextFieldWithYrc(enc);
    assert.strictEqual(bad2.text, '');
    assert.strictEqual(bad2.yrc, '');
    assert.strictEqual(bad2.failed, true);
    const bad3 = T.decodeRomaField(enc);
    assert.strictEqual(bad3.text, '');
    assert.strictEqual(bad3.yrc, '');
    assert.strictEqual(bad3.failed, true);
    const malformed = T.decodeLyricFieldWithYrc('[0,1000](broken,1)');
    assert.strictEqual(malformed.yrc, '');
    const emptyTrans = T.decodeOptionalTextFieldWithYrc('');
    assert.deepStrictEqual(emptyTrans, { text: '', yrc: '', failed: false, rawPresent: false });
    ok('malformed or missing QRC fields return empty YRC without throwing');
  }

  {
    requestHandler = async function (req) {
      if (req.url.indexOf('fcg_play_single_song.fcg') >= 0) {
        return jsonResp({ code: 0, data: [{ id: 8802, mid: 'fallbackmid8802', name: '行级后备歌曲' }] });
      }
      if (req.url.indexOf('musicu.fcg') >= 0) {
        return jsonResp({ lyric: { code: 1000, msg: 'login required' } });
      }
      if (req.url.indexOf('fcg_query_lyric_new.fcg') >= 0) {
        return jsonResp({ code: 0, lyric: '[00:00.00]行级歌词\n', trans: '', roma: '' });
      }
      throw new Error('unexpected request ' + req.url);
    };
    const r = await plugin.dispatch('lyric.get', { id: 8802, withRomaji: false });
    assert.strictEqual(r.lrc, '[00:00.00]行级歌词');
    assert.strictEqual(r.yrc, '');
    assert.strictEqual(r.ytlrc, '');
    assert.strictEqual(r.yromalrc, '');
    ok('line-level fallback keeps existing lyric retrieval and returns empty YRC fields');
  }

  console.log('SUMMARY: passed=' + passed + ', failed=0');
})().catch((e) => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
