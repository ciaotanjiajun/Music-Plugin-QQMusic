/**
 * QQ音乐 -「音乐」播放器官方在线源插件（统一协议 v1）
 *
 * @id qqmusic
 * @name QQ音乐
 * @version 2026.12.31.1
 * @author ciaotanjiajun
 * @description QQ音乐在线源
 * @capabilities search,track,stream,lyric,recommend,recommend.public,recommend.daily,fm,playlist,playlist.sections,playlist.liked,playlist.created,artist,album,chart,mv,comment,auth,auth.cookie,auth.qr,user,user.follows,user.followers,user.subscribedArtists,user.subscribedAlbums
 * @updateUrl https://github.com/ciaotanjiajun/Music-Plugin-QQMusic/releases/latest/download/qqmusic.js
 */
'use strict';

const PLUGIN_ID = 'qqmusic';
const PLUGIN_NAME = 'QQ音乐';
const PLUGIN_VERSION = '2026.12.31.1';
const PROTOCOL_VERSION = 1;
const UPDATE_URL = 'https://github.com/ciaotanjiajun/Music-Plugin-QQMusic/releases/latest/download/qqmusic.js';
const CAPABILITIES = [
  'search',
  'track',
  'stream',
  'lyric',
  'recommend',
  'recommend.public',
  'recommend.daily',
  'fm',
  'playlist',
  'playlist.sections',
  'playlist.liked',
  'playlist.created',
  'artist',
  'album',
  'chart',
  'mv',
  'comment',
  'auth',
  'auth.cookie',
  'auth.qr',
  'user',
  'user.follows',
  'user.followers',
  'user.subscribedArtists',
  'user.subscribedAlbums',
];

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const REFERER = 'https://y.qq.com/';
const STREAM_BASE = 'https://ws6.stream.qqmusic.qq.com/';
const MUSICU_URL = 'https://u.y.qq.com/cgi-bin/musicu.fcg';
const SONG_DETAIL_URL = 'https://c.y.qq.com/v8/fcg-bin/fcg_play_single_song.fcg';

// 榜单伪歌单 ID：2000000000 + topid。topid 仅 1..99999，与真实 QQ 音乐歌单 ID（10 位）隔离。
const CHART_ID_BASE = 2000000000;
const CHART_ID_SPAN = 100000;

const STATE_COOKIE_KEY = 'cookies';
const STATE_ACCOUNT_KEY = 'account';
const COOKIE_NAME_RE = /^[A-Za-z0-9_\-]+$/;
const COOKIE_KEEP = [
  'qm_keyst',
  'qqmusic_key',
  'musickey',
  'wxskey',
  'uin',
  'qqmusic_uin',
  'wxuin',
  'luin',
  'p_uin',
  'p_skey',
  'skey',
  'euin',
  'psrf_qqunionid',
  'psrf_qqopenid',
  'psrf_qqaccess_token',
  'psrf_qqrefresh_token',
  'psrf_musickey_createtime',
  'psrf_access_token_expiresAt',
  'tmeLoginType',
  'wxopenid',
  'wxunionid',
];
const AUTH_KEY_NAMES = ['qm_keyst', 'qqmusic_key', 'musickey', 'wxskey'];
const UIN_COOKIE_NAMES = ['uin', 'qqmusic_uin', 'wxuin', 'luin', 'p_uin'];
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const WECHAT_APP_ID = 'wx48db31d50e334801';
const WECHAT_QR_CONNECT_URL = 'https://open.weixin.qq.com/connect/qrconnect';
const WECHAT_QR_POLL_URL = 'https://lp.open.weixin.qq.com/connect/l/qrconnect';
const WECHAT_QR_TTL_MS = 5 * 60 * 1000;
const QR_CHANNEL_WECHAT = 'wechat';
const QR_CHANNEL_QQ = 'qq';
const QR_CHANNEL_DEFS = [
  { id: QR_CHANNEL_WECHAT, label: '微信扫码' },
  { id: QR_CHANNEL_QQ, label: 'QQ 扫码' },
];
const QR_CHANNEL_HINTS = {
  wechat: '请使用微信扫码登录',
  qq: '请使用 QQ 扫码登录',
};
const QQ_CONNECT_APP_ID = 100497308;
const QQ_CONNECT_QR_CREATE_URL = 'https://graph.qq.com/connect/api/v1/qrcode/create';
const QQ_CONNECT_QR_POLL_URL = 'https://graph.qq.com/connect/api/v1/qrcode/poll';
const QQ_CONNECT_REDIRECT_URI = 'https://y.qq.com/portal/wx_redirect.html?login_type=1&surl=https%3A%2F%2Fy.qq.com%2F';
const QQ_CONNECT_REFERER = 'https://graph.qq.com/connect/?appid=100497308&redirect_uri=https%253A%252F%252Fy.qq.com%252Fportal%252Fwx_redirect.html%253Flogin_type%253D1%2526surl%253Dhttps%25253A%25252F%25252Fy.qq.com%25252F&scope=get_user_info%2Cget_app_friends&response_type=code&state=state&color_theme=light&redirect_type=parent';
const QQ_QR_TTL_MS = 5 * 60 * 1000;

// ---------------------------------------------------------------------------
// 基础工具
// ---------------------------------------------------------------------------

function asMap(v) {
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}
function asList(v) {
  return Array.isArray(v) ? v : [];
}
function toInt(v, d) {
  if (typeof v === 'number' && isFinite(v)) return Math.trunc(v);
  if (typeof v === 'string' && v.trim() !== '' && isFinite(Number(v))) {
    return Math.trunc(Number(v));
  }
  return d === undefined ? 0 : d;
}
function toStr(v, d) {
  if (v === null || v === undefined) return d === undefined ? '' : d;
  const s = String(v).trim();
  return s === '' ? (d === undefined ? '' : d) : s;
}
function msgOf(e) {
  return e && e.message ? String(e.message) : String(e);
}
function clampInt(v, lo, hi, d) {
  const n = toInt(v, d);
  if (n < lo) return lo;
  if (n > hi) return hi;
  return n;
}
function todayKey() {
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  return now.getFullYear() + '-' + (m < 10 ? '0' + m : String(m)) + '-' + (d < 10 ? '0' + d : String(d));
}
function codePointStr(cp) {
  if (!isFinite(cp) || cp <= 0 || cp > 0x10ffff) return '';
  if (cp <= 0xffff) return String.fromCharCode(cp);
  const x = cp - 0x10000;
  return String.fromCharCode(0xd800 + (x >> 10), 0xdc00 + (x & 0x3ff));
}
function decodeEntities(input) {
  let s = toStr(input);
  if (!s) return '';
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/&#x([0-9a-fA-F]+);/g, function (_m, hex) {
    return codePointStr(parseInt(hex, 16));
  });
  s = s.replace(/&#(\d+);/g, function (_m, num) {
    return codePointStr(parseInt(num, 10));
  });
  s = s.replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
  return s;
}
function cleanText(input) {
  const s = toStr(input);
  if (!s) return '';
  return decodeEntities(s.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
}
function cleanMultiline(input) {
  const s = toStr(input);
  if (!s) return '';
  return decodeEntities(s.replace(/<[^>]*>/g, '')).trim();
}
function fixUrl(u) {
  let s = toStr(u);
  if (!s) return '';
  if (s.indexOf('//') === 0) s = 'https:' + s;
  else if (/^http:\/\//i.test(s)) s = 'https://' + s.slice(7);
  return s;
}
function coverFromAlbumMid(mid) {
  const m = toStr(mid);
  if (!m) return '';
  return 'https://y.gtimg.cn/music/photo_new/T002R300x300M000' + encodeURIComponent(m) + '.jpg?max_age=2592000';
}
function avatarFromSingerMid(mid) {
  const m = toStr(mid);
  if (!m) return '';
  return 'https://y.gtimg.cn/music/photo_new/T001R300x300M000' + encodeURIComponent(m) + '.jpg?max_age=2592000';
}
function parseDateMs(v) {
  if (typeof v === 'number' && isFinite(v) && v > 0) return v < 1e12 ? Math.trunc(v * 1000) : Math.trunc(v);
  const s = toStr(v);
  if (!s) return 0;
  if (/^\d{10,13}$/.test(s)) {
    const n = Number(s);
    return n < 1e12 ? n * 1000 : n;
  }
  const m = s.match(/^(\d{4})(?:[-/.](\d{1,2}))?(?:[-/.](\d{1,2}))?/);
  if (!m) return 0;
  const y = parseInt(m[1], 10);
  const mo = m[2] ? parseInt(m[2], 10) : 1;
  const d = m[3] ? parseInt(m[3], 10) : 1;
  if (y < 1900 || mo < 1 || mo > 12 || d < 1 || d > 31) return 0;
  return Date.UTC(y, mo - 1, d);
}
function buildQuery(params) {
  const parts = [];
  const keys = Object.keys(params);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const v = params[k];
    if (v === undefined || v === null) continue;
    parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(v)));
  }
  return parts.join('&');
}
function pageResult(items, total, hasMore) {
  return { items: items, total: total, hasMore: hasMore === true };
}

// ---------------------------------------------------------------------------
// Base64 / UTF-8（纯 JavaScript，供歌词解码）
// ---------------------------------------------------------------------------

function utf8BytesToString(bytes) {
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i++];
    if (b < 0x80) {
      out += String.fromCharCode(b);
    } else if (b >= 0xc0 && b < 0xe0 && i < bytes.length) {
      const b2 = bytes[i++];
      if ((b2 & 0xc0) !== 0x80) { out += '\uFFFD'; continue; }
      out += String.fromCharCode(((b & 0x1f) << 6) | (b2 & 0x3f));
    } else if (b >= 0xe0 && b < 0xf0 && i + 1 < bytes.length) {
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      if ((b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80) { out += '\uFFFD'; continue; }
      const cp = ((b & 0x0f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
      out += codePointStr(cp);
    } else if (b >= 0xf0 && b < 0xf8 && i + 2 < bytes.length) {
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      const b4 = bytes[i++];
      if ((b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80 || (b4 & 0xc0) !== 0x80) {
        out += '\uFFFD';
        continue;
      }
      const cp = ((b & 0x07) << 18) | ((b2 & 0x3f) << 12) | ((b3 & 0x3f) << 6) | (b4 & 0x3f);
      out += codePointStr(cp);
    } else {
      out += '\uFFFD';
    }
  }
  return out;
}
function b64ToUtf8(input) {
  const s = toStr(input).replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!s) return '';
  const bytes = [];
  let acc = 0;
  let bits = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charAt(i);
    if (ch === '=') break;
    const idx = B64_CHARS.indexOf(ch);
    if (idx < 0) continue;
    acc = (acc << 6) | idx;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((acc >>> bits) & 0xff);
      acc &= (1 << bits) - 1;
    }
  }
  return utf8BytesToString(bytes);
}
// ---------------------------------------------------------------------------
// QRC 音译解密（QQ 音乐私有 3DES + zlib，纯 JavaScript 实现）
// ---------------------------------------------------------------------------

let qdesReady = false;
let qdesDecryptSchedules = null;
let qdesIpLeft = null;
let qdesIpRight = null;
let qdesInvIpLeft = null;
let qdesInvIpRight = null;
let qdesSp = null;
let qdesEboxHigh = null;
let qdesEboxLow = null;

function qdesPermuteFromKeyBytes(key, table) {
  let output = 0n;
  let bitMask = 1n << BigInt(table.length - 1);
  for (let i = 0; i < table.length; i++) {
    const pos = table[i];
    const wordIndex = pos >> 5;
    const bitInWord = pos & 31;
    const byteInWord = bitInWord >> 3;
    const bitInByte = bitInWord & 7;
    const byteIndex = wordIndex * 4 + 3 - byteInWord;
    if ((key[byteIndex] >> (7 - bitInByte)) & 1) output |= bitMask;
    bitMask >>= 1n;
  }
  return output;
}
function qdesRotateLeft28(value, amount) {
  const mask = 0xfffffff0n;
  const val = value & mask;
  return ((val << BigInt(amount)) | (val >> BigInt(28 - amount))) & mask;
}
function qdesKeySchedule(key, encrypt) {
  const schedule = new Int32Array(32);
  const keyPermC = [56,48,40,32,24,16,8,0,57,49,41,33,25,17,9,1,58,50,42,34,26,18,10,2,59,51,43,35];
  const keyPermD = [62,54,46,38,30,22,14,6,61,53,45,37,29,21,13,5,60,52,44,36,28,20,12,4,27,19,11,3];
  const compression = [13,16,10,23,0,4,2,27,14,5,20,9,22,18,11,3,25,7,15,6,26,19,12,1,40,51,30,36,46,54,29,39,50,44,32,47,43,48,38,55,33,52,45,41,49,35,28,31];
  const shifts = [1,1,2,2,2,2,2,2,1,2,2,2,2,2,2,1];
  let c = qdesPermuteFromKeyBytes(key, keyPermC) << 4n;
  let d = qdesPermuteFromKeyBytes(key, keyPermD) << 4n;
  for (let i = 0; i < 16; i++) {
    c = qdesRotateLeft28(c, shifts[i]);
    d = qdesRotateLeft28(d, shifts[i]);
    const toGen = encrypt ? i : 15 - i;
    let bits = 0n;
    for (let k = 0; k < compression.length; k++) {
      const pos = compression[k];
      const bit = pos < 28 ? (c >> BigInt(31 - pos)) & 1n : (d >> BigInt(31 - (pos - 27))) & 1n;
      if (bit === 1n) bits |= 1n << BigInt(47 - k);
    }
    const b5 = Number((bits >> 40n) & 0xffn);
    const b4 = Number((bits >> 32n) & 0xffn);
    const b3 = Number((bits >> 24n) & 0xffn);
    const b2 = Number((bits >> 16n) & 0xffn);
    const b1 = Number((bits >> 8n) & 0xffn);
    const b0 = Number(bits & 0xffn);
    schedule[toGen * 2] = (b5 << 16) | (b4 << 8) | b3;
    schedule[toGen * 2 + 1] = (b2 << 16) | (b1 << 8) | b0;
  }
  return schedule;
}
function qdesInit() {
  if (qdesReady) return;
  const sBoxes = [
    [14,4,13,1,2,15,11,8,3,10,6,12,5,9,0,7,0,15,7,4,14,2,13,1,10,6,12,11,9,5,3,8,4,1,14,8,13,6,2,11,15,12,9,7,3,10,5,0,15,12,8,2,4,9,1,7,5,11,3,14,10,0,6,13],
    [15,1,8,14,6,11,3,4,9,7,2,13,12,0,5,10,3,13,4,7,15,2,8,15,12,0,1,10,6,9,11,5,0,14,7,11,10,4,13,1,5,8,12,6,9,3,2,15,13,8,10,1,3,15,4,2,11,6,7,12,0,5,14,9],
    [10,0,9,14,6,3,15,5,1,13,12,7,11,4,2,8,13,7,0,9,3,4,6,10,2,8,5,14,12,11,15,1,13,6,4,9,8,15,3,0,11,1,2,12,5,10,14,7,1,10,13,0,6,9,8,7,4,15,14,3,11,5,2,12],
    [7,13,14,3,0,6,9,10,1,2,8,5,11,12,4,15,13,8,11,5,6,15,0,3,4,7,2,12,1,10,14,9,10,6,9,0,12,11,7,13,15,1,3,14,5,2,8,4,3,15,0,6,10,10,13,8,9,4,5,11,12,7,2,14],
    [2,12,4,1,7,10,11,6,8,5,3,15,13,0,14,9,14,11,2,12,4,7,13,1,5,0,15,10,3,9,8,6,4,2,1,11,10,13,7,8,15,9,12,5,6,3,0,14,11,8,12,7,1,14,2,13,6,15,0,9,10,4,5,3],
    [12,1,10,15,9,2,6,8,0,13,3,4,14,7,5,11,10,15,4,2,7,12,9,5,6,1,13,14,0,11,3,8,9,14,15,5,2,8,12,3,7,0,4,10,1,13,11,6,4,3,2,12,9,5,15,10,11,14,1,7,6,0,8,13],
    [4,11,2,14,15,0,8,13,3,12,9,7,5,10,6,1,13,0,11,7,4,9,1,10,14,3,5,12,2,15,8,6,1,4,11,13,12,3,7,14,10,15,6,8,0,5,9,2,6,11,13,8,1,4,10,7,9,5,0,15,14,2,3,12],
    [13,2,8,4,6,15,11,1,10,9,3,14,5,0,12,7,1,15,13,8,10,3,7,4,12,5,6,11,0,14,9,2,7,11,4,1,9,12,14,2,0,6,10,13,15,3,5,8,2,1,14,7,4,10,8,13,15,12,9,0,3,5,6,11]
  ];
  const pBox = [16,7,20,21,29,12,28,17,1,15,23,26,5,18,31,10,2,8,24,14,32,27,3,9,19,13,30,6,22,11,4,25];
  const eBox = [32,1,2,3,4,5,4,5,6,7,8,9,8,9,10,11,12,13,12,13,14,15,16,17,16,17,18,19,20,21,20,21,22,23,24,25,24,25,26,27,28,29,28,29,30,31,32,1];
  const ipRule = [34,42,50,58,2,10,18,26,36,44,52,60,4,12,20,28,38,46,54,62,6,14,22,30,40,48,56,64,8,16,24,32,33,41,49,57,1,9,17,25,35,43,51,59,3,11,19,27,37,45,53,61,5,13,21,29,39,47,55,63,7,15,23,31];
  const invIpRule = [37,5,45,13,53,21,61,29,38,6,46,14,54,22,62,30,39,7,47,15,55,23,63,31,40,8,48,16,56,24,64,32,33,1,41,9,49,17,57,25,34,2,42,10,50,18,58,26,35,3,43,11,51,19,59,27,36,4,44,12,52,20,60,28];
  qdesIpLeft = new Int32Array(2048);
  qdesIpRight = new Int32Array(2048);
  qdesInvIpLeft = new Int32Array(2048);
  qdesInvIpRight = new Int32Array(2048);
  function applyPerm(input, rule) {
    let output = 0n;
    for (let i = 0; i < 64; i++) {
      if ((input >> BigInt(64 - rule[i])) & 1n) output |= 1n << BigInt(63 - i);
    }
    return output;
  }
  for (let bytePos = 0; bytePos < 8; bytePos++) {
    for (let byteVal = 0; byteVal < 256; byteVal++) {
      const input = BigInt(byteVal) << BigInt(56 - bytePos * 8);
      const ip = applyPerm(input, ipRule);
      const idx = (bytePos << 8) | byteVal;
      qdesIpLeft[idx] = Number((ip >> 32n) & 0xffffffffn) | 0;
      qdesIpRight[idx] = Number(ip & 0xffffffffn) | 0;
      const inv = applyPerm(input, invIpRule);
      qdesInvIpLeft[idx] = Number((inv >> 32n) & 0xffffffffn) | 0;
      qdesInvIpRight[idx] = Number(inv & 0xffffffffn) | 0;
    }
  }
  qdesSp = new Int32Array(512);
  for (let box = 0; box < 8; box++) {
    for (let input = 0; input < 64; input++) {
      const idx = (input & 0x20) | ((input & 0x1f) >> 1) | ((input & 1) << 4);
      const pre = sBoxes[box][idx] << (28 - box * 4);
      let out = 0;
      for (let i = 0; i < 32; i++) {
        if (pre & (1 << (32 - pBox[i]))) out |= 1 << (31 - i);
      }
      qdesSp[(box << 6) | input] = out;
    }
  }
  qdesEboxHigh = new Int32Array(1024);
  qdesEboxLow = new Int32Array(1024);
  for (let chunk = 0; chunk < 4; chunk++) {
    const shift = (3 - chunk) * 8;
    for (let byteVal = 0; byteVal < 256; byteVal++) {
      let high = 0, low = 0;
      const input = byteVal << shift;
      for (let i = 0; i < 24; i++) if ((input >>> (32 - eBox[i])) & 1) high |= 1 << (23 - i);
      for (let i = 24; i < 48; i++) if ((input >>> (32 - eBox[i])) & 1) low |= 1 << (47 - i);
      const idx = (chunk << 8) | byteVal;
      qdesEboxHigh[idx] = high;
      qdesEboxLow[idx] = low;
    }
  }
  function bytesKey(s) {
    const a = new Uint8Array(8);
    for (let i = 0; i < 8; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  qdesDecryptSchedules = [
    qdesKeySchedule(bytesKey('!@#)(NHL'), false),
    qdesKeySchedule(bytesKey('123ZXC!@'), true),
    qdesKeySchedule(bytesKey('!@#)(*$%'), false)
  ];
  qdesReady = true;
}
function qdesF(state, keyHigh, keyLow) {
  const b0 = (state >>> 24) & 0xff;
  const b1 = (state >>> 16) & 0xff;
  const b2 = (state >>> 8) & 0xff;
  const b3 = state & 0xff;
  const high = qdesEboxHigh[b0] | qdesEboxHigh[256 | b1] | qdesEboxHigh[512 | b2] | qdesEboxHigh[768 | b3];
  const low = qdesEboxLow[b0] | qdesEboxLow[256 | b1] | qdesEboxLow[512 | b2] | qdesEboxLow[768 | b3];
  const xh = high ^ keyHigh;
  const xl = low ^ keyLow;
  return qdesSp[(xh >>> 18) & 0x3f] |
    qdesSp[64 | ((xh >>> 12) & 0x3f)] |
    qdesSp[128 | ((xh >>> 6) & 0x3f)] |
    qdesSp[192 | (xh & 0x3f)] |
    qdesSp[256 | ((xl >>> 18) & 0x3f)] |
    qdesSp[320 | ((xl >>> 12) & 0x3f)] |
    qdesSp[384 | ((xl >>> 6) & 0x3f)] |
    qdesSp[448 | (xl & 0x3f)];
}
function qdesCryptBlock(input, inOff, output, outOff, schedule) {
  let left = 0, right = 0;
  for (let i = 0; i < 8; i++) {
    const idx = (i << 8) | input[inOff + i];
    left |= qdesIpLeft[idx];
    right |= qdesIpRight[idx];
  }
  for (let i = 0; i < 15; i++) {
    const tmp = right;
    right = (left ^ qdesF(right, schedule[i * 2], schedule[i * 2 + 1])) >>> 0;
    left = tmp;
  }
  left = (left ^ qdesF(right, schedule[30], schedule[31])) >>> 0;
  let outLeft = 0, outRight = 0;
  for (let i = 0; i < 4; i++) {
    const il = (i << 8) | ((left >>> (24 - i * 8)) & 0xff);
    outLeft |= qdesInvIpLeft[il];
    outRight |= qdesInvIpRight[il];
    const ir = ((i + 4) << 8) | ((right >>> (24 - i * 8)) & 0xff);
    outLeft |= qdesInvIpLeft[ir];
    outRight |= qdesInvIpRight[ir];
  }
  output[outOff] = (outLeft >>> 24) & 0xff;
  output[outOff + 1] = (outLeft >>> 16) & 0xff;
  output[outOff + 2] = (outLeft >>> 8) & 0xff;
  output[outOff + 3] = outLeft & 0xff;
  output[outOff + 4] = (outRight >>> 24) & 0xff;
  output[outOff + 5] = (outRight >>> 16) & 0xff;
  output[outOff + 6] = (outRight >>> 8) & 0xff;
  output[outOff + 7] = outRight & 0xff;
}
function inflateZlibBytes(input) {
  if (!input || input.length < 6) throw new Error('zlib too short');
  const cmf = input[0], flg = input[1];
  if ((cmf & 0x0f) !== 8) throw new Error('zlib bad method');
  if (((cmf << 8) + flg) % 31 !== 0) throw new Error('zlib bad header');
  if (flg & 0x20) throw new Error('zlib dict unsupported');
  let pos = 2, bitBuf = 0, bitCnt = 0;
  const out = [];
  const maxOut = 4 * 1024 * 1024;
  const lenBase = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
  const lenExtra = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
  const distBase = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
  const distExtra = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
  function ensure(extra) {
    if (out.length + extra > maxOut) throw new Error('inflate too large');
  }
  function readBits(n) {
    if (n <= 0) return 0;
    while (bitCnt < n) {
      if (pos >= input.length) throw new Error('inflate eof');
      bitBuf |= input[pos++] << bitCnt;
      bitCnt += 8;
    }
    const v = bitBuf & ((1 << n) - 1);
    bitBuf >>>= n;
    bitCnt -= n;
    return v;
  }
  function buildHuffman(lengths) {
    const counts = new Array(16).fill(0);
    for (let i = 0; i < lengths.length; i++) {
      const len = lengths[i];
      if (len < 0 || len > 15) throw new Error('inflate bad length');
      counts[len]++;
    }
    counts[0] = 0;
    const symbols = [];
    let total = 0;
    for (let len = 1; len <= 15; len++) {
      for (let i = 0; i < counts[len]; i++) symbols.push(0);
      total += counts[len];
    }
    const cursor = new Array(16).fill(0);
    let off = 0;
    for (let len = 1; len <= 15; len++) {
      cursor[len] = off;
      off += counts[len];
    }
    for (let sym = 0; sym < lengths.length; sym++) {
      const len = lengths[sym];
      if (len > 0) symbols[cursor[len]++] = sym;
    }
    return { counts: counts, symbols: symbols };
  }
  function decodeSym(h) {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len <= 15; len++) {
      code |= readBits(1);
      const count = h.counts[len];
      if (code - count < first) return h.symbols[index + (code - first)];
      index += count;
      first += count;
      first <<= 1;
      code <<= 1;
    }
    throw new Error('inflate bad code');
  }
  function decodeBlock(litTree, distTree) {
    while (true) {
      const sym = decodeSym(litTree);
      if (sym < 256) {
        ensure(1);
        out.push(sym);
      } else if (sym === 256) {
        return;
      } else if (sym <= 285) {
        const li = sym - 257;
        const len = lenBase[li] + (lenExtra[li] ? readBits(lenExtra[li]) : 0);
        const dsym = decodeSym(distTree);
        if (dsym > 29) throw new Error('inflate bad dist');
        const dist = distBase[dsym] + (distExtra[dsym] ? readBits(distExtra[dsym]) : 0);
        if (dist > out.length) throw new Error('inflate dist too far');
        ensure(len);
        for (let i = 0; i < len; i++) out.push(out[out.length - dist]);
      } else {
        throw new Error('inflate bad symbol');
      }
    }
  }
  let fixedLit = null, fixedDist = null;
  while (true) {
    const bfinal = readBits(1);
    const btype = readBits(2);
    if (btype === 0) {
      bitBuf = 0;
      bitCnt = 0;
      if (pos + 4 > input.length) throw new Error('inflate stored eof');
      const len = input[pos] | (input[pos + 1] << 8);
      const nlen = input[pos + 2] | (input[pos + 3] << 8);
      pos += 4;
      if ((len ^ 0xffff) !== nlen) throw new Error('inflate stored bad len');
      ensure(len);
      for (let i = 0; i < len; i++) out.push(input[pos++]);
    } else if (btype === 1) {
      if (!fixedLit) {
        const ll = new Array(288);
        for (let i = 0; i < 144; i++) ll[i] = 8;
        for (let i = 144; i < 256; i++) ll[i] = 9;
        for (let i = 256; i < 280; i++) ll[i] = 7;
        for (let i = 280; i < 288; i++) ll[i] = 8;
        fixedLit = buildHuffman(ll);
        fixedDist = buildHuffman(new Array(32).fill(5));
      }
      decodeBlock(fixedLit, fixedDist);
    } else if (btype === 2) {
      const hlit = readBits(5) + 257;
      const hdist = readBits(5) + 1;
      const hclen = readBits(4) + 4;
      const order = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
      const clLens = new Array(19).fill(0);
      for (let i = 0; i < hclen; i++) clLens[order[i]] = readBits(3);
      const clTree = buildHuffman(clLens);
      const lengths = [];
      const total = hlit + hdist;
      while (lengths.length < total) {
        const sym = decodeSym(clTree);
        if (sym < 16) {
          lengths.push(sym);
        } else if (sym === 16) {
          if (!lengths.length) throw new Error('inflate repeat no prev');
          const prev = lengths[lengths.length - 1];
          const rep = 3 + readBits(2);
          for (let i = 0; i < rep; i++) lengths.push(prev);
        } else if (sym === 17) {
          const rep = 3 + readBits(3);
          for (let i = 0; i < rep; i++) lengths.push(0);
        } else if (sym === 18) {
          const rep = 11 + readBits(7);
          for (let i = 0; i < rep; i++) lengths.push(0);
        } else {
          throw new Error('inflate bad cl symbol');
        }
        if (lengths.length > total) throw new Error('inflate too many lengths');
      }
      decodeBlock(buildHuffman(lengths.slice(0, hlit)), buildHuffman(lengths.slice(hlit)));
    } else {
      throw new Error('inflate bad block type');
    }
    if (bfinal) break;
  }
  bitBuf = 0;
  bitCnt = 0;
  if (pos + 4 <= input.length) {
    const expected = ((input[pos] << 24) | (input[pos + 1] << 16) | (input[pos + 2] << 8) | input[pos + 3]) >>> 0;
    let a = 1, b = 0;
    for (let i = 0; i < out.length; i++) {
      a = (a + out[i]) % 65521;
      b = (b + a) % 65521;
    }
    if ((((b << 16) | a) >>> 0) !== expected) throw new Error('inflate bad adler32');
  }
  return out;
}
function qdesDecryptHex(hex) {
  qdesInit();
  const raw = toStr(hex);
  if (!raw || raw.length % 16 !== 0 || !/^[0-9a-fA-F]+$/.test(raw)) throw new Error('bad hex');
  const count = raw.length / 2;
  const enc = new Uint8Array(count);
  for (let i = 0; i < count; i++) enc[i] = parseInt(raw.substr(i * 2, 2), 16);
  const dec = new Uint8Array(count);
  const tmp1 = new Uint8Array(8);
  const tmp2 = new Uint8Array(8);
  for (let i = 0; i < count; i += 8) {
    qdesCryptBlock(enc, i, tmp1, 0, qdesDecryptSchedules[0]);
    qdesCryptBlock(tmp1, 0, tmp2, 0, qdesDecryptSchedules[1]);
    qdesCryptBlock(tmp2, 0, dec, i, qdesDecryptSchedules[2]);
  }
  return inflateZlibBytes(dec);
}
function pad2(n) {
  return n < 10 ? '0' + n : String(n);
}
function qrcMsToLrcTime(ms) {
  const totalCs = Math.floor(Math.max(0, ms) / 10);
  const cs = totalCs % 100;
  const totalSec = (totalCs - cs) / 100;
  const sec = totalSec % 60;
  const min = (totalSec - sec) / 60;
  return '[' + pad2(min) + ':' + pad2(sec) + '.' + pad2(cs) + ']';
}
function qrcContentToLrc(content) {
  const src = toStr(content);
  if (!src) return '';
  const lines = src.split(/\r?\n/);
  const out = [];
  let qrcLines = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\r$/, '');
    const m = line.match(/^\[(\d+),(\d+)\]([\s\S]*)$/);
    if (!m) {
      const cleanLine = line.replace(/\(\d+,\d+(?:,[^)]*)?\)/g, '').trim();
      if (cleanLine) out.push(cleanLine);
      continue;
    }
    qrcLines++;
    const start = parseInt(m[1], 10);
    const text = m[3].replace(/\(\d+,\d+(?:,[^)]*)?\)/g, '').replace(/\s+/g, ' ').trim();
    out.push(qrcMsToLrcTime(start) + text);
  }
  if (!qrcLines) return src;
  return out.join('\n');
}
// QRC 逐词原文转 YRC：保留行与词的绝对毫秒时间，统一补全第三个标记字段。
// 同时兼容 QQ 原始 QRC 的 `词(start,dur)` 后缀格式与 `(start,dur,mark)词` 前缀格式。
function qrcContentToYrc(content) {
  try {
    const src = toStr(content);
    if (!src) return '';
    const lines = src.split(/\r?\n/);
    const out = [];
    const wordRe = /\((\d+),(\d+)(?:,([^)]*))?\)/g;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].replace(/\r$/, '');
      const m = line.match(/^\[(\d+),(\d+)\]([\s\S]*)$/);
      if (!m) continue;
      const lineStart = parseInt(m[1], 10);
      const lineDur = parseInt(m[2], 10);
      if (!isFinite(lineStart) || !isFinite(lineDur)) continue;
      const rest = m[3] || '';
      const matches = [];
      wordRe.lastIndex = 0;
      let wm;
      while ((wm = wordRe.exec(rest)) !== null) matches.push(wm);
      if (!matches.length) continue;
      const tokens = [];
      let hasText = false;
      const suffixLayout = matches[0].index > 0;
      if (suffixLayout) {
        // QQ 音乐 QRC 原文：`词(start,dur)词(start,dur)`，文本位于时间戳之前。
        let prevEnd = 0;
        for (let j = 0; j < matches.length; j++) {
          const cur = matches[j];
          const text = rest.slice(prevEnd, cur.index);
          prevEnd = cur.index + cur[0].length;
          const start = parseInt(cur[1], 10);
          const dur = parseInt(cur[2], 10);
          if (!isFinite(start) || !isFinite(dur)) continue;
          const mark = cur[3] !== undefined && toStr(cur[3]) !== '' ? toStr(cur[3]) : '0';
          tokens.push({ start: start, dur: dur, mark: mark, text: text });
          if (text.trim()) hasText = true;
        }
      } else {
        // 标准 YRC 前缀格式：`(start,dur,mark)词`。
        for (let j = 0; j < matches.length; j++) {
          const cur = matches[j];
          const next = j + 1 < matches.length ? matches[j + 1] : null;
          const text = rest.slice(cur.index + cur[0].length, next ? next.index : rest.length);
          const start = parseInt(cur[1], 10);
          const dur = parseInt(cur[2], 10);
          if (!isFinite(start) || !isFinite(dur)) continue;
          const mark = cur[3] !== undefined && toStr(cur[3]) !== '' ? toStr(cur[3]) : '0';
          tokens.push({ start: start, dur: dur, mark: mark, text: text });
          if (text.trim()) hasText = true;
        }
      }
      if (!hasText || !tokens.length) continue;
      let outLine = '[' + lineStart + ',' + lineDur + ']';
      for (let k = 0; k < tokens.length; k++) {
        const tk = tokens[k];
        outLine += '(' + tk.start + ',' + tk.dur + ',' + tk.mark + ')' + tk.text;
      }
      out.push(outLine);
    }
    return out.join('\n');
  } catch (_e) {
    return '';
  }
}
function parseLrcTimestampsMs(lrc) {
  const out = [];
  const lines = toStr(lrc).split(/\r?\n/);
  const re = /^\[(\d+):(\d+)(?:\.(\d{1,3}))?\]/;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(re);
    if (!m) continue;
    let frac = m[3] || '0';
    if (frac.length === 2) frac += '0';
    else if (frac.length === 1) frac += '00';
    frac = frac.slice(0, 3);
    out.push(parseInt(m[1], 10) * 60000 + parseInt(m[2], 10) * 1000 + parseInt(frac, 10));
  }
  return out;
}
function alignRomajiTimeline(romaji, lrc) {
  if (!romaji || !lrc) return romaji;
  const lrcMs = parseLrcTimestampsMs(lrc);
  if (!lrcMs.length) return romaji;
  const lines = romaji.split(/\r?\n/);
  const re = /^\[(\d+):(\d+)\.(\d+)\]([\s\S]*)$/;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(re);
    if (!m) continue;
    const ms = parseInt(m[1], 10) * 60000 + parseInt(m[2], 10) * 1000 + parseInt(m[3], 10) * 10;
    let best = -1, bestDiff = 21;
    for (let j = 0; j < lrcMs.length; j++) {
      const diff = Math.abs(lrcMs[j] - ms);
      if (diff < bestDiff) { bestDiff = diff; best = lrcMs[j]; }
    }
    if (best >= 0) lines[i] = qrcMsToLrcTime(best) + m[4];
  }
  return lines.join('\n');
}
function extractQrcRawContent(xml) {
  const s = toStr(xml);
  if (!s) return '';
  const m = s.match(/LyricContent\s*=\s*"([\s\S]*?)"\s*\/?>/i) || s.match(/LyricContent\s*=\s*'([\s\S]*?)'\s*\/?>/i);
  return m ? decodeEntities(m[1]) : '';
}
function extractQrcText(xml) {
  const content = extractQrcRawContent(xml);
  return content ? qrcContentToLrc(content) : '';
}
function isEncryptedQrcHex(v) {
  const s = toStr(v);
  return s.length >= 32 && s.length % 16 === 0 && /^[0-9a-fA-F]+$/.test(s);
}
// 将已解码的 QRC XML / QRC 原文 / 普通 LRC 文本拆成行级 LRC 与逐词 YRC。
function decodeQrcTextPayload(rawText) {
  const text = typeof rawText === 'string' ? rawText : String(rawText === undefined || rawText === null ? '' : rawText);
  if (!text || !text.trim()) return { lrc: '', yrc: '' };
  let content = text;
  if (/<QrcInfos\b|<LyricInfo\b|<LyricContent\b/i.test(content)) {
    const extracted = extractQrcRawContent(content);
    if (!extracted) return { lrc: '', yrc: '' };
    content = extracted;
  }
  const hasTimedQrc = /(?:^|\n)\s*\[\d+,\d+\]/.test(content);
  if (!hasTimedQrc) return { lrc: content, yrc: '' };
  const yrc = qrcContentToYrc(content);
  const lrc = qrcContentToLrc(content);
  return { lrc: lrc, yrc: yrc };
}
function decodeQrcEncryptedContent(rawHex) {
  try {
    const bytes = qdesDecryptHex(rawHex);
    let text = utf8BytesToString(bytes);
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    return decodeQrcTextPayload(text);
  } catch (_e) {
    return null;
  }
}
function decodeLyricFieldWithYrc(v) {
  const raw = toStr(v);
  if (!raw) return { lrc: '', yrc: '' };
  if (isEncryptedQrcHex(raw)) {
    const q = decodeQrcEncryptedContent(raw);
    return q || { lrc: '', yrc: '' };
  }
  if (/<QrcInfos\b|<LyricInfo\b|<LyricContent\b/i.test(raw)) {
    return decodeQrcTextPayload(decodeEntities(raw));
  }
  const lrcText = decodeLyricField(raw);
  if (!lrcText) return { lrc: '', yrc: '' };
  return decodeQrcTextPayload(lrcText);
}
function decodeOptionalTextFieldWithYrc(v) {
  const raw = toStr(v);
  if (!raw) return { text: '', yrc: '', failed: false, rawPresent: false };
  if (isEncryptedQrcHex(raw)) {
    const q = decodeQrcEncryptedContent(raw);
    if (q && (q.lrc || q.yrc)) return { text: q.lrc, yrc: q.yrc || '', failed: false, rawPresent: true };
    return { text: '', yrc: '', failed: true, rawPresent: true };
  }
  if (/<QrcInfos\b|<LyricInfo\b|<LyricContent\b/i.test(raw)) {
    const q = decodeQrcTextPayload(decodeEntities(raw));
    return { text: q.lrc, yrc: q.yrc || '', failed: false, rawPresent: false };
  }
  const text = decodeOptionalTextField(raw);
  if (!text) return { text: '', yrc: '', failed: false, rawPresent: false };
  const q = decodeQrcTextPayload(text);
  return { text: q.lrc, yrc: q.yrc || '', failed: false, rawPresent: false };
}
function decodeQrcRomaHex(hex) {
  try {
    const bytes = qdesDecryptHex(hex);
    let text = utf8BytesToString(bytes);
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    const lrc = extractQrcText(text);
    if (lrc) return lrc;
    // 少数数据可能直接是未包裹 XML 的 LRC 文本。
    if (text.indexOf('[') >= 0) return qrcContentToLrc(text);
  } catch (_e) {}
  return '';
}
function decodeRomaField(v) {
  const raw = toStr(v);
  if (!raw) return { text: '', yrc: '', failed: false, rawPresent: false };
  if (isEncryptedQrcHex(raw)) {
    const q = decodeQrcEncryptedContent(raw);
    if (q && (q.lrc || q.yrc)) return { text: q.lrc, yrc: q.yrc || '', failed: false, rawPresent: true };
    return { text: '', yrc: '', failed: true, rawPresent: true };
  }
  const res = decodeOptionalTextFieldWithYrc(v);
  return { text: res.text, yrc: res.yrc || '', failed: res.failed, rawPresent: res.rawPresent };
}

function decodeLyricField(v) {
  const raw = toStr(v);
  if (!raw) return '';
  if (raw.indexOf('[') >= 0 || raw.indexOf('\n') >= 0) return decodeEntities(raw);
  const decoded = b64ToUtf8(raw);
  if (decoded && (decoded.indexOf('[') >= 0 || decoded.indexOf('\n') >= 0)) {
    return decodeEntities(decoded);
  }
  if (decoded && !/[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(decoded)) {
    return decodeEntities(decoded);
  }
  return decodeEntities(raw);
}
// 翻译 / 音译字段：翻译兼容明文与 Base64；音译优先按 QRC 密文解密并转行级 LRC。
// 遇到不可读内容一律返回空串，不把密文或乱码当结果。
function decodeOptionalTextField(v) {
  const raw = toStr(v);
  if (!raw) return '';
  let text = raw;
  if (raw.indexOf('[') < 0 && raw.indexOf('\n') < 0) {
    const decoded = b64ToUtf8(raw);
    if (decoded) text = decoded;
  }
  text = decodeEntities(text);
  if (/[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(text)) return '';
  // 大量替换字符或几乎全为控制字符时视为不可读。
  let bad = 0;
  for (let i = 0; i < text.length && i < 200; i++) {
    const code = text.charCodeAt(i);
    if (code === 0xfffd || (code < 0x20 && code !== 9 && code !== 10 && code !== 13)) bad++;
  }
  if (text.length > 0 && bad * 5 > Math.min(text.length, 200)) return '';
  return text;
}

// ---------------------------------------------------------------------------
// 宿主接口与状态（state.json）
// ---------------------------------------------------------------------------

let state = {};
let cookieJar = {};
let account = null;
let trackCache = {};
let mvVidCache = {};
let fmState = { page: 1, seen: {}, count: 0 };
let qrSessions = {};

function hostLog(msg) {
  try { musicHost.log('[qq] ' + msg); } catch (_) {}
}
function saveState() {
  if (Object.keys(cookieJar).length) state[STATE_COOKIE_KEY] = Object.assign({}, cookieJar);
  else delete state[STATE_COOKIE_KEY];
  if (account && account.loggedIn) state[STATE_ACCOUNT_KEY] = Object.assign({}, account);
  else delete state[STATE_ACCOUNT_KEY];
  try { musicHost.state = state; } catch (_) {}
  try { musicHost.saveState(state); } catch (_) {
    try { musicHost.saveState(); } catch (_e) {}
  }
}
function sanitizeCookieName(k) {
  const s = toStr(k);
  return COOKIE_NAME_RE.test(s) ? s : '';
}
function sanitizeCookieValue(v) {
  let s = toStr(v);
  if (!s) return '';
  if (/[\r\n;]/.test(s)) return '';
  if (s.length > 4096) s = s.slice(0, 4096);
  return s;
}
function keepCookie(name) {
  return COOKIE_KEEP.indexOf(name) >= 0;
}
function parseCookieText(raw) {
  let text = toStr(raw);
  text = text.replace(/^cookie\s*:\s*/i, '').trim();
  const jar = {};
  if (!text) return jar;
  // 宿主界面提示用户可只粘贴字段值：按 qm_keyst 处理（QQ 音乐网页登录主键）。
  if (text.indexOf(';') < 0) {
    const eq = text.indexOf('=');
    if (eq < 0) {
      const token = sanitizeCookieValue(text);
      if (token && !/\s/.test(token)) jar.qm_keyst = token;
      return jar;
    }
    const maybeName = sanitizeCookieName(text.slice(0, eq));
    if (!maybeName || !keepCookie(maybeName)) {
      const token = sanitizeCookieValue(text);
      if (token && token.length >= 16 && !/\s/.test(token)) {
        jar.qm_keyst = token;
        return jar;
      }
    }
  }
  const parts = text.split(';');
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    if (!part) continue;
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const name = sanitizeCookieName(part.slice(0, eq));
    let value = part.slice(eq + 1).trim();
    if (value.length >= 2 && value.charAt(0) === '"' && value.charAt(value.length - 1) === '"') {
      value = value.slice(1, -1);
    }
    value = sanitizeCookieValue(value);
    if (!name || !value || !keepCookie(name)) continue;
    jar[name] = value;
  }
  return jar;
}
function loadState() {
  state = musicHost.state && typeof musicHost.state === 'object' && !Array.isArray(musicHost.state)
    ? Object.assign({}, musicHost.state)
    : {};
  cookieJar = {};
  const saved = asMap(state[STATE_COOKIE_KEY]);
  const keys = Object.keys(saved);
  for (let i = 0; i < keys.length; i++) {
    const name = sanitizeCookieName(keys[i]);
    if (!name || !keepCookie(name)) continue;
    const value = sanitizeCookieValue(saved[keys[i]]);
    if (value) cookieJar[name] = value;
  }
  const acc = asMap(state[STATE_ACCOUNT_KEY]);
  account = acc.loggedIn === true || toInt(acc.userId, 0) > 0 ? Object.assign({}, acc) : null;
  trackCache = {};
}
function authKeyFromJar(jar) {
  for (let i = 0; i < AUTH_KEY_NAMES.length; i++) {
    const k = AUTH_KEY_NAMES[i];
    if (jar && jar[k]) return String(jar[k]);
  }
  return '';
}
function uinFromJar(jar) {
  for (let i = 0; i < UIN_COOKIE_NAMES.length; i++) {
    const k = UIN_COOKIE_NAMES[i];
    if (!jar || !jar[k]) continue;
    let s = String(jar[k]).trim();
    if (/^o\d+$/i.test(s)) s = s.slice(1);
    s = s.replace(/\D/g, '').replace(/^0+/, '');
    if (s) return s;
  }
  return '';
}
function loginKeyFromJar(jar) {
  return toStr(jar && (jar.qm_keyst || jar.qqmusic_key));
}
function loginUinFromJar(jar) {
  // 登录校验只接受 QQ 号字段；兼容 uin、qqmusic_uin 与 p_uin。
  const names = ['uin', 'qqmusic_uin', 'p_uin'];
  for (let i = 0; i < names.length; i++) {
    const k = names[i];
    if (!jar || !jar[k]) continue;
    let s = String(jar[k]).trim();
    if (/^o\d+$/i.test(s)) s = s.slice(1);
    s = s.replace(/\D/g, '').replace(/^0+/, '');
    if (s) return s;
  }
  return '';
}
function hasLoginCookie() {
  return !!(loginKeyFromJar(cookieJar) && loginUinFromJar(cookieJar));
}
function cookieHeaderFromJar(jar) {
  const parts = [];
  const keys = Object.keys(jar || {});
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const v = jar[k];
    if (k && v) parts.push(k + '=' + v);
  }
  return parts.join('; ');
}
function cookieHeader() {
  return cookieHeaderFromJar(cookieJar);
}
function currentUin() {
  const fromCookie = uinFromJar(cookieJar);
  if (fromCookie) return fromCookie;
  if (account && account.loggedIn && toInt(account.userId, 0) > 0) return String(toInt(account.userId, 0));
  return '';
}
function emptyAccount() {
  return { loggedIn: false, userId: 0, nickname: '', avatarUrl: '', vip: false };
}
function qlogoAvatar(userId) {
  const uid = toInt(userId, 0);
  return uid > 0 ? 'https://q1.qlogo.cn/g?b=qq&nk=' + encodeURIComponent(String(uid)) + '&s=640' : '';
}
function normalizeAccount(acc) {
  const a = asMap(acc);
  return {
    loggedIn: a.loggedIn === true,
    userId: toInt(a.userId, 0),
    nickname: toStr(a.nickname),
    avatarUrl: fixUrl(toStr(a.avatarUrl)),
    vip: a.vip === true,
  };
}

// ---------------------------------------------------------------------------
// 网络请求（统一走 musicHost.request）
// ---------------------------------------------------------------------------

async function hostRequest(req) {
  try {
    return await musicHost.request(req);
  } catch (e) {
    throw new Error('网络请求失败：' + msgOf(e));
  }
}
async function requestWithRetry(req) {
  try {
    return await hostRequest(req);
  } catch (_e) {
    return await hostRequest(req);
  }
}
function buildHeaders(extra, cookieOverride) {
  const h = {
    'User-Agent': UA,
    'Referer': REFERER,
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.6',
  };
  if (extra) {
    const keys = Object.keys(extra);
    for (let i = 0; i < keys.length; i++) {
      if (extra[keys[i]] !== undefined && extra[keys[i]] !== null) h[keys[i]] = extra[keys[i]];
    }
  }
  if (cookieOverride !== undefined) {
    if (cookieOverride) h.Cookie = cookieOverride;
    else delete h.Cookie;
  } else if (hasLoginCookie()) {
    h.Cookie = cookieHeader();
  }
  return h;
}
function responseText(resp) {
  if (!resp) return '';
  if (typeof resp.body === 'string') return resp.body;
  if (resp.body !== undefined && resp.body !== null) {
    if (typeof resp.body === 'object' && !Array.isArray(resp.body)) return '';
    return String(resp.body);
  }
  if (resp.text !== undefined && resp.text !== null) return String(resp.text);
  return '';
}
function responseStatus(resp) {
  return toInt(resp && (resp.status !== undefined ? resp.status : resp.statusCode), 0);
}
function responseLength(resp) {
  if (!resp) return 0;
  if (typeof resp.body === 'string') return resp.body.length;
  if (resp.body && typeof resp.body === 'object') {
    try { return JSON.stringify(resp.body).length; } catch (_) { return 0; }
  }
  if (resp.body !== undefined && resp.body !== null) return String(resp.body).length;
  if (resp.text !== undefined && resp.text !== null) return String(resp.text).length;
  return 0;
}
function parseJsonResponse(resp, what) {
  const status = toInt(resp && (resp.status !== undefined ? resp.status : resp.statusCode), 0);
  if (resp && resp.body && typeof resp.body === 'object' && !Array.isArray(resp.body)) {
    return resp.body;
  }
  let text = responseText(resp).replace(/^\uFEFF/, '').trim();
  const wrapped = text.match(/^[A-Za-z_$][\w$]*\s*\(([\s\S]*)\)\s*;?$/);
  if (wrapped) text = wrapped[1].trim();
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' ? v : {};
  } catch (_e) {
    throw new Error((what ? what + '：' : '') + '接口返回异常（HTTP ' + (status || '未知') + '）');
  }
}
async function httpGetJson(url, opts) {
  const o = asMap(opts);
  const resp = await requestWithRetry({
    url: url,
    method: 'GET',
    headers: buildHeaders(o.headers, o.cookieHeader),
  });
  const status = toInt(resp && (resp.status !== undefined ? resp.status : resp.statusCode), 0);
  if (status >= 400) {
    throw new Error((toStr(o.what, '请求') ) + '失败（HTTP ' + status + '）');
  }
  return parseJsonResponse(resp, toStr(o.what, '请求'));
}
async function httpGetText(url, opts) {
  const o = asMap(opts);
  const resp = await requestWithRetry({
    url: url,
    method: 'GET',
    headers: buildHeaders(o.headers, o.cookieHeader),
  });
  const status = toInt(resp && (resp.status !== undefined ? resp.status : resp.statusCode), 0);
  if (status >= 400) {
    throw new Error((toStr(o.what, '请求')) + '失败（HTTP ' + status + '）');
  }
  return responseText(resp);
}
function makeComm(extra, uinOverride) {
  const comm = {
    ct: 24,
    cv: 0,
    format: 'json',
    uin: uinOverride !== undefined ? (toStr(uinOverride) || '0') : (currentUin() || '0'),
  };
  if (extra) {
    const keys = Object.keys(extra);
    for (let i = 0; i < keys.length; i++) comm[keys[i]] = extra[keys[i]];
  }
  return comm;
}
function hash33(str, seed) {
  const s = toStr(str);
  let hash = seed === undefined ? 5381 : seed;
  for (let i = 0; i < s.length; i++) {
    hash += (hash << 5) + s.charCodeAt(i);
  }
  return hash & 2147483647;
}
function webAuthGtk() {
  const key = authKeyFromJar(cookieJar) || toStr(cookieJar.p_skey || cookieJar.skey);
  return key ? hash33(key, 5381) : 5381;
}
function makeWebComm(extra) {
  const gtk = webAuthGtk();
  const comm = {
    ct: 24,
    cv: 4747474,
    format: 'json',
    inCharset: 'utf-8',
    outCharset: 'utf-8',
    notice: 0,
    platform: 'yqq.json',
    needNewCode: 1,
    uin: currentUin() || '0',
    g_tk: gtk,
    g_tk_new_20200303: gtk,
  };
  if (extra) {
    const keys = Object.keys(extra);
    for (let i = 0; i < keys.length; i++) comm[keys[i]] = extra[keys[i]];
  }
  return comm;
}
function requireLoginCookie(what) {
  if (!hasLoginCookie()) {
    throw new Error((what ? what + '：' : '') + '请先登录 QQ 音乐账号');
  }
}
async function musicu(payload, opts) {
  const o = asMap(opts);
  const headers = buildHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Origin': 'https://y.qq.com',
  }, o.cookieHeader);
  if (o.noCookie === true) delete headers.Cookie;
  const resp = await requestWithRetry({
    url: MUSICU_URL,
    method: 'POST',
    headers: headers,
    body: JSON.stringify(payload),
  });
  const status = toInt(resp && (resp.status !== undefined ? resp.status : resp.statusCode), 0);
  if (status >= 400) {
    throw new Error((toStr(o.what, 'QQ音乐接口')) + '失败（HTTP ' + status + '）');
  }
  return parseJsonResponse(resp, toStr(o.what, 'QQ音乐接口'));
}
function moduleMessage(mod, fallback) {
  const m = asMap(mod);
  return toStr(m.msg || m.message || m.tips || asMap(m.data).msg, fallback || '');
}

// ---------------------------------------------------------------------------
// 曲目映射与详情缓存
// ---------------------------------------------------------------------------

function cacheTrack(raw) {
  const t = asMap(raw);
  const id = toInt(t.id !== undefined ? t.id : (t.songid !== undefined ? t.songid : t.songId), 0);
  const mv = asMap(t.mv);
  const mvId = toInt(mv.id !== undefined ? mv.id : (t.mvid !== undefined ? t.mvid : t.mvId), 0);
  const mvVid = toStr(mv.vid || t.mv_vid || t.mvVid);
  if (mvId > 0 && mvVid) mvVidCache[mvId] = mvVid;
  if (id <= 0) return;
  const keys = Object.keys(trackCache);
  const hasMedia = !!(t.file && toStr(asMap(t.file).media_mid));
  if (!trackCache[id] && keys.length >= 800) delete trackCache[keys[0]];
  if (!trackCache[id] || hasMedia) trackCache[id] = t;
}
function songTags(raw) {
  const t = asMap(raw);
  const file = asMap(t.file);
  const pay = asMap(t.pay);
  const tags = [];
  const payPlay = toInt(pay.pay_play !== undefined ? pay.pay_play : pay.payplay, 0);
  if (payPlay === 1) tags.push('vip');
  const flacSize = toInt(file.size_flac || file.sizeFlac || t.sizeflac, 0);
  const hiresSize = toInt(file.size_hires || file.sizeHires || t.sizehires, 0);
  if (hiresSize > 0) tags.push('hires');
  else if (flacSize > 0) tags.push('sq');
  return tags;
}
function songFromTrack(raw) {
  const t = asMap(raw);
  const id = toInt(t.id !== undefined ? t.id : (t.songid !== undefined ? t.songid : t.songId), 0);
  const mid = toStr(t.mid || t.songmid || t.songMid);
  const name = cleanText(toStr(t.name || t.title || t.songname || t.songName, '未知歌曲')) || '未知歌曲';
  const singerRaw = Array.isArray(t.singer) ? t.singer : (Array.isArray(t.singers) ? t.singers : []);
  const artists = [];
  for (let i = 0; i < singerRaw.length; i++) {
    const ss = asMap(singerRaw[i]);
    const sn = cleanText(toStr(ss.name || ss.singername || ss.singerName || ss.title));
    if (!sn) continue;
    artists.push({
      id: toInt(ss.id !== undefined ? ss.id : (ss.singerid !== undefined ? ss.singerid : ss.singerId), 0),
      name: sn,
    });
  }
  const alb = asMap(t.album);
  const albumId = toInt(alb.id !== undefined ? alb.id : (t.albumid !== undefined ? t.albumid : t.albumId), 0);
  const albumMid = toStr(alb.mid || alb.albumMid || t.albummid || t.albumMid);
  const albumName = cleanText(toStr(alb.name || alb.title || t.albumname || t.albumName));
  let coverUrl = coverFromAlbumMid(albumMid);
  if (!coverUrl && singerRaw.length) {
    const s0 = asMap(singerRaw[0]);
    const smid = toStr(s0.mid || s0.singerMid);
    if (smid) coverUrl = avatarFromSingerMid(smid);
  }
  const durationSec = toInt(t.interval !== undefined ? t.interval : (t.duration !== undefined ? t.duration : 0), 0);
  const mvObj = asMap(t.mv);
  const mvId = toInt(mvObj.id !== undefined ? mvObj.id : (t.mvid !== undefined ? t.mvid : t.mvId), 0);
  const song = {
    id: id,
    name: name,
    artists: artists,
    albumId: albumId,
    albumName: albumName,
    coverUrl: coverUrl,
    durationMs: durationSec > 0 ? durationSec * 1000 : 0,
    mvId: mvId > 0 ? mvId : 0,
  };
  const tags = songTags(t);
  if (tags.length) song.tags = tags;
  if (id > 0) cacheTrack(t);
  return song;
}
function sortPlayableFirst(songs) {
  const free = [];
  const vip = [];
  for (let i = 0; i < songs.length; i++) {
    const s = songs[i];
    if (s.tags && s.tags.indexOf('vip') >= 0) vip.push(s);
    else free.push(s);
  }
  return free.concat(vip);
}
function playlistFromHotTag(raw) {
  const m = asMap(raw);
  const id = toInt(m.dissid !== undefined ? m.dissid : m.disstid, 0);
  const creator = asMap(m.creator);
  return {
    id: id,
    name: cleanText(toStr(m.dissname, '歌单')),
    coverUrl: fixUrl(m.imgurl || m.logo || m.disslogo),
    trackCount: 0,
    creatorName: cleanText(toStr(creator.name || m.nickname || m.creatorName)),
    subscribed: false,
  };
}
function playlistFromSquareItem(raw) {
  const item = asMap(raw);
  const p = asMap(item.Playlist);
  const basic = asMap(p.basic);
  const cover = asMap(basic.cover);
  const creator = asMap(basic.creator);
  const id = toInt(basic.tid !== undefined ? basic.tid : (p.tid !== undefined ? p.tid : basic.id), 0);
  return {
    id: id,
    name: cleanText(toStr(basic.title || p.title, '歌单')),
    coverUrl: fixUrl(cover.medium_url || cover.big_url || cover.default_url || cover.small_url || basic.coverUrl),
    trackCount: toInt(basic.song_cnt !== undefined ? basic.song_cnt : basic.songcnt, 0),
    creatorName: cleanText(toStr(creator.nick || creator.name || basic.creatorName)),
    subscribed: false,
  };
}
function playlistFromHotRecommend(raw) {
  const m = asMap(raw);
  const id = toInt(m.content_id !== undefined ? m.content_id : m.tid, 0);
  return {
    id: id,
    name: cleanText(toStr(m.title || m.dissname, '歌单')),
    coverUrl: fixUrl(m.cover || m.picurl),
    trackCount: toInt(m.song_cnt || m.songnum, 0),
    creatorName: cleanText(toStr(m.username || m.nickname || asMap(m.creator).name)),
    subscribed: false,
  };
}

async function fetchSongDetailFallback(id) {
  const payload = {
    comm: makeComm(),
    req_0: {
      module: 'music.pf_song_detail_svr',
      method: 'get_song_detail_yqq',
      param: { song_type: 0, song_id: id },
    },
  };
  const j = await musicu(payload, { what: '获取歌曲详情' });
  const mod = asMap(j.req_0 || j.songinfo);
  if (toInt(mod.code, 0) !== 0) return null;
  const data = asMap(asMap(mod.data).track_info || asMap(mod.data).songinfo || asMap(mod.data).song_info);
  if (!Object.keys(data).length) return null;
  const sid = toInt(data.id !== undefined ? data.id : data.songid, 0);
  return sid > 0 ? data : null;
}

async function fetchFullRawByIds(ids) {
  const clean = [];
  const seen = {};
  for (let i = 0; i < ids.length; i++) {
    const id = toInt(ids[i], 0);
    if (id > 0 && !seen[id]) { seen[id] = true; clean.push(id); }
  }
  const out = {};
  if (!clean.length) return out;
  const CHUNK = 50;
  for (let i = 0; i < clean.length; i += CHUNK) {
    const chunk = clean.slice(i, i + CHUNK);
    let batchCount = 0;
    let batchFailed = false;
    let batchError = null;
    let fallbackError = null;
    try {
      const url = SONG_DETAIL_URL + '?songid=' + encodeURIComponent(chunk.join(',')) + '&platform=yqq&format=json';
      const j = await httpGetJson(url, { what: '获取歌曲详情' });
      if (toInt(j.code, 0) !== 0) {
        hostLog('batch track detail code=' + toInt(j.code, -1));
        batchFailed = true;
      }
      const data = asList(j.data);
      batchCount = data.length;
      for (let k = 0; k < data.length; k++) {
        const t = asMap(data[k]);
        const id = toInt(t.id !== undefined ? t.id : t.songid, 0);
        if (id > 0) {
          out[id] = t;
          cacheTrack(t);
        }
      }
    } catch (e) {
      hostLog('batch track detail failed: ' + msgOf(e));
      batchFailed = true;
      batchError = e;
    }
    // 仅对小批量（单曲 / 少量）走音乐库后备接口，避免批量失败时放大成几十次请求。
    const allowFallback = chunk.length <= 5 && (batchFailed || batchCount < chunk.length);
    let foundAny = false;
    for (let m = 0; m < chunk.length; m++) {
      const id = chunk[m];
      if (out[id]) { foundAny = true; continue; }
      if (!allowFallback) continue;
      try {
        const raw = await fetchSongDetailFallback(id);
        if (raw) {
          out[id] = raw;
          cacheTrack(raw);
          foundAny = true;
        }
      } catch (e) {
        fallbackError = e;
        hostLog('fallback track detail failed id=' + id + ': ' + msgOf(e));
      }
    }
    if (chunk.length <= 5 && !foundAny) {
      if (batchError) throw batchError;
      if (fallbackError) throw fallbackError;
    }
  }
  return out;
}

async function getTrackRaw(id) {
  const clean = toInt(id, 0);
  if (clean <= 0) throw new Error('歌曲 ID 无效');
  if (trackCache[clean]) return trackCache[clean];
  const map = await fetchFullRawByIds([clean]);
  if (map[clean]) return map[clean];
  throw new Error('未找到歌曲（ID: ' + clean + '）');
}

// 取流前确保拿到带 file.media_mid 的完整曲目信息；榜单旧接口不返回 media_mid，需要补查。
async function ensureFullTrack(id) {
  const clean = toInt(id, 0);
  let raw = await getTrackRaw(clean);
  const file = asMap(raw.file);
  const mid = toStr(raw.mid || raw.songmid || raw.songMid);
  if (mid && toStr(file.media_mid)) return raw;
  try {
    const fresh = await fetchFullRawByIds([clean]);
    if (fresh[clean]) raw = fresh[clean];
  } catch (e) {
    hostLog('ensure full track failed id=' + clean + ': ' + msgOf(e));
  }
  const freshFile = asMap(raw.file);
  if (!toStr(raw.mid || raw.songmid || raw.songMid) || !Object.keys(freshFile).length) {
    throw new Error('获取歌曲播放信息失败，请稍后重试');
  }
  return raw;
}

// ---------------------------------------------------------------------------
// 搜索（music.search.SearchCgiService：移动端响应为主，桌面端响应兼容回退）
// ---------------------------------------------------------------------------

let searchDeviceUid = '';
function makeSearchComm() {
  if (!searchDeviceUid) searchDeviceUid = String(1000000000 + Math.floor(Math.random() * 8999999999));
  let qimei = '';
  while (qimei.length < 36) qimei += Math.floor(Math.random() * 16).toString(16);
  const uin = hasLoginCookie() ? currentUin() : '';
  return {
    cv: 13020508,
    v: 13020508,
    QIMEI36: qimei.slice(0, 36),
    ct: '11',
    tmeAppID: 'qqmusic',
    format: 'json',
    inCharset: 'utf-8',
    outCharset: 'utf-8',
    // 登录态下 comm.uid 与 Cookie 的数字 uin 保持一致，搜索走账号配额；匿名时使用固定随机设备 uid。
    uid: uin || searchDeviceUid,
    platform: 'yqq.json',
    needNewCode: 1,
    notice: 0,
    uin: uin || '0',
  };
}
function searchWait(ms) {
  return new Promise(function (resolve) {
    let done = false;
    function finish() {
      if (!done) {
        done = true;
        resolve();
      }
    }
    try {
      if (typeof setTimeout === 'function') {
        setTimeout(finish, ms);
        return;
      }
    } catch (e) {}
    finish();
  });
}
function searchKindInfo(kind) {
  if (kind === 'tracks') return { type: 0, label: '搜索歌曲' };
  if (kind === 'artists') return { type: 1, label: '搜索歌手' };
  if (kind === 'albums') return { type: 2, label: '搜索专辑' };
  if (kind === 'playlists') return { type: 3, label: '搜索歌单' };
  if (kind === 'users') return { type: 8, label: '搜索用户' };
  return { type: -1, label: '搜索' };
}
function searchBizError(code, mod, fallbackMsg) {
  const err = new Error('');
  err.code = code;
  if (code === 2001) {
    err.searchBlocked = true;
    err.message = '当前搜索请求过于频繁，请稍后重试或登录 QQ 音乐账号（错误码 2001）';
  } else {
    err.message = moduleMessage(mod) || toStr(fallbackMsg) || ('错误码 ' + code);
  }
  return err;
}
function normalizeSearchPage(j, kind, page, limit) {
  const topCode = toInt(asMap(j).code, 0);
  const mod = asMap(j.req_0 || j.req);
  const data = asMap(mod.data);
  if (topCode !== 0) throw searchBizError(topCode, mod, j.msg || j.message);
  const modCode = mod.code !== undefined ? toInt(mod.code, 0) : 0;
  if (modCode !== 0) throw searchBizError(modCode, mod, '');
  const dataCode = data.code !== undefined ? toInt(data.code, 0) : 0;
  if (dataCode !== 0) throw searchBizError(dataCode, mod, data.msg);
  const body = asMap(data.body);
  const meta = asMap(data.meta);
  let list = [];
  if (kind === 'tracks') {
    list = asList(body.item_song);
    if (!list.length) list = asList(asMap(body.song).list);
  } else if (kind === 'artists') {
    if (Array.isArray(body.singer)) list = body.singer;
    else list = asList(asMap(body.singer).list);
  } else if (kind === 'albums') {
    list = asList(body.item_album);
    if (!list.length) list = asList(asMap(body.album).list);
  } else if (kind === 'playlists') {
    list = asList(body.item_songlist);
    if (!list.length) list = asList(asMap(body.songlist).list);
  } else {
    list = asList(body.item_user);
    if (!list.length) list = asList(asMap(body.user).list);
  }
  const sumRaw = toInt(meta.sum, -1);
  const total = sumRaw >= 0 ? sumRaw : (list.length > 0 ? (page - 1) * limit + list.length : 0);
  return { list: list, total: total, meta: meta };
}
async function searchMusicuCall(kind, q, page, limit, method) {
  const info = searchKindInfo(kind);
  const payload = {
    comm: makeSearchComm(),
    req_0: {
      module: 'music.search.SearchCgiService',
      method: method,
      param: {
        num_per_page: limit,
        page_num: page,
        query: q,
        search_type: info.type,
        highlight: 1,
        grp: 1,
      },
    },
  };
  try {
    const j = await musicu(payload, { what: '搜索接口' });
    return normalizeSearchPage(j, kind, page, limit);
  } catch (e) {
    const wrapped = new Error(info.label + '失败：' + msgOf(e));
    if (e && e.code !== undefined) wrapped.code = e.code;
    if (e && e.searchBlocked) wrapped.searchBlocked = true;
    throw wrapped;
  }
}
async function fetchSearchPage(kind, q, page, limit) {
  const info = searchKindInfo(kind);
  let mobileEmpty = null;
  let mobileError = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await searchMusicuCall(kind, q, page, limit, 'DoSearchForQQMusicMobile');
      if (r.list.length > 0) return r;
      // 有效响应但没有结果：可能是搜索风控按 QIMEI36 返回的空页，更换 QIMEI36 重试。
      mobileEmpty = r;
    } catch (e) {
      mobileError = e;
      hostLog('search.mobile failed kind=' + kind + ' page=' + page + ' attempt=' + (attempt + 1) + ': ' + msgOf(e));
      break;
    }
    if (attempt < 2) {
      hostLog('search.mobile empty kind=' + kind + ' page=' + page + ' attempt=' + (attempt + 1) + '，更换 QIMEI36 重试');
      await searchWait(350 + attempt * 350);
    }
  }
  // 移动端返回有效空结果时仍尝试桌面端；桌面端失败只记日志，不覆盖移动端的空结果。
  try {
    const desktop = await searchMusicuCall(kind, q, page, limit, 'DoSearchForQQMusicDesktop');
    if (desktop.list.length > 0) return desktop;
    if (!mobileEmpty) return desktop;
  } catch (e) {
    hostLog('search.desktop fallback failed kind=' + kind + ' page=' + page + ': ' + msgOf(e));
    if (!mobileEmpty && mobileError) throw mobileError;
  }
  if (mobileEmpty) return mobileEmpty;
  if (mobileError) throw mobileError;
  throw new Error(info.label + '失败：未返回有效数据');
}
function mapSearchArtist(raw) {
  const m = asMap(raw);
  const id = toInt(m.singerID !== undefined ? m.singerID : (m.id !== undefined ? m.id : m.singerId), 0);
  const name = cleanText(toStr(m.singerName || m.name));
  if (id <= 0 || !name) return null;
  const mid = toStr(m.singerMID || m.singerMid || m.mid);
  let avatarUrl = fixUrl(m.singerPic || m.pic || m.avatar || m.iconurl);
  if (!avatarUrl && mid) avatarUrl = avatarFromSingerMid(mid);
  return {
    id: id,
    name: name,
    avatarUrl: avatarUrl,
    briefDesc: cleanText(toStr(m.briefDesc || m.desc || m.description)),
    albumCount: toInt(m.albumNum !== undefined ? m.albumNum : m.albumCount, 0),
    mvCount: toInt(m.mvNum !== undefined ? m.mvNum : m.mvCount, 0),
  };
}
function mapSearchAlbum(raw) {
  const m = asMap(raw);
  const id = toInt(m.albumID !== undefined ? m.albumID : (m.id !== undefined ? m.id : m.albumId), 0);
  const mid = toStr(m.albumMid || m.albummid || m.mid);
  const name = cleanText(toStr(m.albumName || m.name || m.title));
  if (id <= 0 || !name) return null;
  let artistName = '';
  const singerList = asList(m.singer_list || m.singers);
  const names = [];
  for (let i = 0; i < singerList.length; i++) {
    const nm = cleanText(toStr(asMap(singerList[i]).name));
    if (nm && names.indexOf(nm) < 0) names.push(nm);
  }
  if (names.length) artistName = names.join(' / ');
  if (!artistName) artistName = cleanText(toStr(m.singerName || m.singer || m.artistName));
  const publishRaw = m.publicTime !== undefined ? m.publicTime
    : (m.publishTime !== undefined ? m.publishTime
      : (m.publish_date !== undefined ? m.publish_date : m.publishDate));
  return {
    id: id,
    name: name,
    coverUrl: coverFromAlbumMid(mid) || fixUrl(m.albumPic || m.pic || m.cover || m.coverUrl),
    artistName: artistName,
    publishTimeMs: parseDateMs(publishRaw),
  };
}
function mapSearchPlaylist(raw) {
  const m = asMap(raw);
  const id = toInt(m.dissid !== undefined ? m.dissid : (m.tid !== undefined ? m.tid : (m.id !== undefined ? m.id : m.dissId)), 0);
  const name = cleanText(toStr(m.dissname || m.dissName || m.name || m.title));
  if (id <= 0 || !name) return null;
  return {
    id: id,
    name: name,
    coverUrl: fixUrl(m.logo || m.cover || m.picurl || m.coverUrl),
    trackCount: toInt(m.songnum !== undefined ? m.songnum : (m.song_num !== undefined ? m.song_num : (m.song_cnt !== undefined ? m.song_cnt : m.songCount)), 0),
    creatorName: cleanText(toStr(m.nickname || m.nick || m.creator || m.creatorName)),
    subscribed: false,
  };
}
function mapSearchUser(raw) {
  const m = asMap(raw);
  const userId = toInt(m.uin !== undefined ? m.uin : (m.userId !== undefined ? m.userId : (m.uid !== undefined ? m.uid : m.id)), 0);
  const nickname = cleanText(toStr(m.title || m.name || m.nickname || m.nick));
  if (userId <= 0 || !nickname) return null;
  // 用户搜索条目只提供头像与简介副标题；精确关注/粉丝数以 user.detail 实时资料为准。
  const subtitle = cleanMultiline(cleanText(toStr(m.subtitle || m.desc || m.description || m.signature)));
  return {
    userId: userId,
    nickname: nickname,
    avatarUrl: fixUrl(m.pic || m.avatarUrl || m.headpic),
    signature: subtitle,
    follows: 0,
    followeds: 0,
    eventCount: 0,
    listenSongs: 0,
    birthdayMs: 0,
    province: 0,
    city: 0,
    recentSongs: [],
  };
}
async function searchPage(kind, params) {
  const p = asMap(params);
  const q = toStr(p.q);
  const limit = clampInt(p.limit, 1, 50, 30);
  const offset = Math.max(0, toInt(p.offset, 0));
  if (!q) return pageResult([], 0, false);
  const page = Math.floor(offset / limit) + 1;
  const skip = offset % limit;
  const first = await fetchSearchPage(kind, q, page, limit);
  let total = first.total;
  if (!first.list.length) return pageResult([], total, false);
  let rawList = first.list.slice(skip);
  let lastPage = page;
  let guard = 0;
  while (rawList.length < limit && offset + rawList.length < total && guard < 5) {
    const next = await fetchSearchPage(kind, q, lastPage + 1, limit);
    if (!next.list.length) break;
    rawList = rawList.concat(next.list);
    if (next.total > total) total = next.total;
    lastPage++;
    guard++;
  }
  rawList = rawList.slice(0, limit);
  const items = [];
  for (let i = 0; i < rawList.length; i++) {
    if (kind === 'tracks') {
      const s = songFromTrack(rawList[i]);
      if (s.id > 0) items.push(s);
    } else if (kind === 'artists') {
      const a = mapSearchArtist(rawList[i]);
      if (a) items.push(a);
    } else if (kind === 'albums') {
      const al = mapSearchAlbum(rawList[i]);
      if (al) items.push(al);
    } else if (kind === 'playlists') {
      const pl = mapSearchPlaylist(rawList[i]);
      if (pl) items.push(pl);
    } else {
      const u = mapSearchUser(rawList[i]);
      if (u) items.push(u);
    }
  }
  const consumed = rawList.length;
  return pageResult(items, total, consumed > 0 && offset + consumed < total);
}
async function searchTracks(params) {
  return await searchPage('tracks', params);
}
async function searchArtists(params) {
  return await searchPage('artists', params);
}
async function searchAlbums(params) {
  return await searchPage('albums', params);
}
async function searchPlaylists(params) {
  return await searchPage('playlists', params);
}
async function searchUsers(params) {
  return await searchPage('users', params);
}

// ---------------------------------------------------------------------------
// 曲目详情 / 取流
// ---------------------------------------------------------------------------

async function trackDetail(params) {
  const p = asMap(params);
  let ids = asList(p.ids);
  if (!ids.length && p.id !== undefined) ids = [p.id];
  const clean = [];
  const seen = {};
  for (let i = 0; i < ids.length; i++) {
    const id = toInt(ids[i], 0);
    if (id > 0 && !seen[id]) { seen[id] = true; clean.push(id); }
  }
  if (!clean.length) return [];
  const map = await fetchFullRawByIds(clean);
  const out = [];
  for (let i = 0; i < clean.length; i++) {
    const raw = map[clean[i]];
    if (!raw) continue;
    const s = songFromTrack(raw);
    if (s.id > 0) out.push(s);
  }
  return out;
}

function streamCandidates(raw, brRaw) {
  const br = toInt(brRaw, 320000);
  const file = asMap(raw.file);
  const flacSize = toInt(file.size_flac || file.sizeFlac || raw.sizeflac, 0);
  const hiresSize = toInt(file.size_hires || file.sizeHires || raw.sizehires, 0);
  const size320 = toInt(file.size_320mp3 || file.size_320 || raw.size320, 0);
  const has320Field = file.size_320mp3 !== undefined || file.size_320 !== undefined || raw.size320 !== undefined;
  const allow320 = !has320Field || size320 > 0;
  const list = [];
  if (br >= 999000 && (hiresSize > 0 || flacSize > 0)) {
    list.push({ prefix: 'F000', ext: '.flac', label: '无损 FLAC' });
  }
  if (br >= 320000 && allow320) {
    list.push({ prefix: 'M800', ext: '.mp3', label: '320k MP3' });
  }
  list.push({ prefix: 'M500', ext: '.mp3', label: '128k MP3' });
  // 极少数没有 mp3 标准音质时才尝试 AAC 容器，仍属于官方免费/标准音质范围。
  list.push({ prefix: 'C400', ext: '.m4a', label: 'AAC 标准音质' });
  return list;
}

async function vkeyFor(mid, filename) {
  const uin = currentUin() || '0';
  const payload = {
    comm: makeComm({ uin: uin }, uin),
    req_0: {
      module: 'vkey.GetVkeyServer',
      method: 'CgiGetVkey',
      param: {
        guid: '10000',
        songmid: [mid],
        songtype: [0],
        filename: [filename],
        uin: uin,
        loginflag: 1,
        platform: '20',
      },
    },
  };
  const j = await musicu(payload, { what: '获取播放地址' });
  const mod = asMap(j.req_0);
  const code = toInt(mod.code, 0);
  const data = asMap(mod.data);
  const infos = asList(data.midurlinfo);
  const info = asMap(infos[0]);
  let result = toInt(info.result !== undefined ? info.result : data.result, -1);
  if (code !== 0 && result === -1) result = code;
  return { purl: toStr(info.purl || info.url), result: result, info: info };
}

function streamDeniedMessage(raw, lastResult) {
  const pay = asMap(raw.pay);
  const payPlay = toInt(pay.pay_play !== undefined ? pay.pay_play : pay.payplay, 0);
  const logged = hasLoginCookie();
  if (payPlay === 1) {
    if (!logged) return '该歌曲为 VIP/付费歌曲，请先登录 QQ 音乐账号后再试';
    return '该歌曲受版权或会员权益限制，当前账号暂无播放权限（需 VIP 或购买）';
  }
  if (lastResult === 104003) {
    if (!logged) return '该歌曲受会员或版权限制，请先登录 QQ 音乐账号后再试';
    return '该歌曲受会员或版权限制，当前账号暂无播放权限';
  }
  if (lastResult === 101404) return '该歌曲当前音质不可用，且没有可降级的播放地址';
  return '该歌曲暂无版权或暂不提供播放';
}

async function resolveOneStream(id, br) {
  const raw = await ensureFullTrack(id);
  const mid = toStr(raw.mid || raw.songmid || raw.songMid);
  const file = asMap(raw.file);
  const mediaMid = toStr(file.media_mid) || mid;
  if (!mid || !mediaMid) throw new Error('歌曲信息不完整，无法获取播放地址');
  const candidates = streamCandidates(raw, br);
  let lastResult = -1;
  let hadNetworkError = null;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const filename = c.prefix + mediaMid + c.ext;
    let v;
    try {
      v = await vkeyFor(mid, filename);
    } catch (e) {
      hadNetworkError = e;
      hostLog('vkey network error id=' + id + ' quality=' + c.prefix + ': ' + msgOf(e));
      break;
    }
    lastResult = v.result;
    if (v.purl) {
      let url = v.purl.indexOf('//') === 0 ? 'https:' + v.purl : v.purl;
      if (!/^https?:\/\//i.test(url)) url = STREAM_BASE + url.replace(/^\/+/, '');
      if (/^http:\/\//i.test(url)) url = 'https://' + url.slice(7);
      return {
        url: fixUrl(url),
        headers: { 'User-Agent': UA, 'Referer': REFERER },
      };
    }
    hostLog('vkey unavailable id=' + id + ' quality=' + c.prefix + ' result=' + lastResult);
  }
  if (hadNetworkError) throw hadNetworkError;
  const payPlay = toInt(asMap(raw.pay).pay_play !== undefined ? asMap(raw.pay).pay_play : asMap(raw.pay).payplay, 0);
  hostLog('stream denied id=' + id + ' result=' + lastResult + ' payPlay=' + payPlay + ' logged=' + hasLoginCookie());
  throw new Error(streamDeniedMessage(raw, lastResult));
}

async function streamResolve(params) {
  const p = asMap(params);
  let ids = asList(p.ids);
  if (!ids.length && p.id !== undefined) ids = [p.id];
  const clean = [];
  const seen = {};
  for (let i = 0; i < ids.length; i++) {
    const id = toInt(ids[i], 0);
    if (id > 0 && !seen[id]) { seen[id] = true; clean.push(id); }
  }
  if (!clean.length) throw new Error('缺少歌曲 ID，无法获取播放地址');
  const out = {};
  let okCount = 0;
  let lastErr = null;
  for (let i = 0; i < clean.length; i++) {
    const id = clean[i];
    try {
      const stream = await resolveOneStream(id, p.br);
      out[String(id)] = stream;
      okCount++;
    } catch (e) {
      lastErr = e;
      hostLog('resolve stream failed id=' + id + ': ' + msgOf(e));
      if (clean.length === 1) break;
    }
  }
  if (okCount === 0) {
    throw lastErr || new Error('获取播放地址失败');
  }
  return out;
}

// ---------------------------------------------------------------------------
// 歌词（行级 LRC + 翻译 + 音译 + QRC/YRC 逐词时间；异常字段降级为空串）
// ---------------------------------------------------------------------------

async function fetchLyricPrimaryOnce(mid, id, noCookie) {
  const anonymous = noCookie === true;
  const payload = {
    comm: makeComm({}, anonymous ? '0' : undefined),
    lyric: {
      module: 'music.musichallSong.PlayLyricInfo',
      method: 'GetPlayLyricInfo',
      param: {
        songMID: mid || '',
        songID: id,
        type: 0,
        qrc: 1,
        crypt: 0,
        trans: 1,
        roma: 1,
      },
    },
  };
  const headers = buildHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Origin': 'https://y.qq.com',
  }, anonymous ? '' : undefined);
  if (anonymous) delete headers.Cookie;
  let resp;
  try {
    resp = await requestWithRetry({
      url: MUSICU_URL,
      method: 'POST',
      headers: headers,
      body: JSON.stringify(payload),
    });
  } catch (e) {
    return {
      ok: false, kind: 'request_failed', http: 0, respLen: 0, code: null, msg: '', error: msgOf(e),
      lrc: '', translated: '', romaji: '', yrc: '', ytlrc: '', yromalrc: '',
    };
  }
  const http = responseStatus(resp);
  const respLen = responseLength(resp);
  if (http !== 200) {
    return {
      ok: false, kind: 'http_error', http: http, respLen: respLen, code: null, msg: '', error: 'HTTP ' + (http || '未知'),
      lrc: '', translated: '', romaji: '', yrc: '', ytlrc: '', yromalrc: '',
    };
  }
  let j;
  try {
    j = parseJsonResponse(resp, '获取歌词');
  } catch (e) {
    return {
      ok: false, kind: 'parse_failed', http: http, respLen: respLen, code: null, msg: '', error: msgOf(e),
      lrc: '', translated: '', romaji: '', yrc: '', ytlrc: '', yromalrc: '',
    };
  }
  const mod = asMap(j.lyric || j.req_0);
  const code = toInt(mod.code, 0);
  if (code !== 0) {
    return {
      ok: false, kind: 'code', http: http, respLen: respLen, code: code, msg: moduleMessage(mod, '错误码 ' + code), error: '',
      lrc: '', translated: '', romaji: '', yrc: '', ytlrc: '', yromalrc: '',
    };
  }
  const d = asMap(mod.data);
  const lyricRes = decodeLyricFieldWithYrc(d.lyric);
  const lrc = lyricRes.lrc;
  const yrc = lyricRes.yrc || '';
  const transRes = decodeOptionalTextFieldWithYrc(d.trans);
  const translated = transRes.text;
  const ytlrc = transRes.yrc || '';
  const romaRes = decodeRomaField(d.roma);
  return {
    ok: true,
    kind: lrc ? 'ok' : 'empty',
    http: http,
    respLen: respLen,
    code: 0,
    msg: '',
    error: '',
    lrc: lrc,
    translated: translated,
    romaji: romaRes.text,
    yrc: yrc,
    ytlrc: ytlrc,
    yromalrc: romaRes.yrc || '',
    romaFailed: romaRes.failed,
  };
}

async function fetchLyricFallbackOnce(mid, id) {
  const url = 'https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?' + buildQuery({
    songmid: mid,
    format: 'json',
    nobase64: 1,
    g_tk: 5381,
  });
  let resp;
  try {
    // 备用接口不携带 Cookie，避免主站登录态失效/风控时一起被拒绝。
    resp = await requestWithRetry({
      url: url,
      method: 'GET',
      headers: buildHeaders({ Referer: 'https://y.qq.com/lyric/' + encodeURIComponent(mid) + '.html' }, ''),
    });
  } catch (e) {
    return {
      ok: false, kind: 'request_failed', http: 0, respLen: 0, code: null, msg: '', error: msgOf(e),
      lrc: '', translated: '', romaji: '', yrc: '', ytlrc: '', yromalrc: '',
    };
  }
  const http = responseStatus(resp);
  const respLen = responseLength(resp);
  if (http !== 200) {
    return {
      ok: false, kind: 'http_error', http: http, respLen: respLen, code: null, msg: '', error: 'HTTP ' + (http || '未知'),
      lrc: '', translated: '', romaji: '', yrc: '', ytlrc: '', yromalrc: '',
    };
  }
  let j;
  try {
    j = parseJsonResponse(resp, '备用歌词接口');
  } catch (e) {
    return {
      ok: false, kind: 'parse_failed', http: http, respLen: respLen, code: null, msg: '', error: msgOf(e),
      lrc: '', translated: '', romaji: '', yrc: '', ytlrc: '', yromalrc: '',
    };
  }
  const code = toInt(j.code, 0);
  if (code !== 0) {
    return {
      ok: false,
      kind: 'code',
      http: http,
      respLen: respLen,
      code: code,
      msg: toStr(j.msg || j.message) || ('错误码 ' + code),
      error: '',
      lrc: '',
      translated: '',
      romaji: '',
      yrc: '',
      ytlrc: '',
      yromalrc: '',
    };
  }
  const lyricRes = decodeLyricFieldWithYrc(j.lyric);
  const lrc = lyricRes.lrc;
  const transRes = decodeOptionalTextFieldWithYrc(j.trans || j.translated);
  const romaRes = decodeRomaField(j.roma || j.romalrc);
  return {
    ok: true,
    kind: lrc ? 'ok' : 'empty',
    http: http,
    respLen: respLen,
    code: 0,
    msg: '',
    error: '',
    lrc: lrc,
    translated: transRes.text,
    romaji: romaRes.text,
    yrc: lyricRes.yrc || '',
    ytlrc: transRes.yrc || '',
    yromalrc: romaRes.yrc || '',
    romaFailed: romaRes.failed,
  };
}

function logLyricAttempt(tag, id, mid, attempt, r) {
  const head = tag + ' id=' + id + ' mid=' + (mid || '-');
  const tail = attempt ? ' attempt=' + attempt : '';
  if (r.kind === 'request_failed') {
    hostLog(head + ' status=request_failed http=' + r.http + ' respLen=' + r.respLen + ' error=' + r.error + tail);
    return;
  }
  if (r.kind === 'http_error') {
    hostLog(head + ' status=http_error http=' + r.http + ' respLen=' + r.respLen + ' error=' + r.error + tail);
    return;
  }
  if (r.kind === 'parse_failed') {
    hostLog(head + ' status=parse_failed http=' + r.http + ' respLen=' + r.respLen + ' error=' + r.error + tail);
    return;
  }
  if (r.kind === 'code') {
    hostLog(head + ' status=code code=' + r.code + ' http=' + r.http + ' respLen=' + r.respLen + ' msg=' + (r.msg || '') + tail);
    return;
  }
  if (r.kind === 'empty') {
    hostLog(head + ' status=empty code=0 http=' + r.http + ' respLen=' + r.respLen + ' lrcLen=0 transLen=' + ((r.translated || '').length) + tail);
    return;
  }
  hostLog(head + ' status=ok code=0 http=' + r.http + ' respLen=' + r.respLen + ' lrcLen=' + r.lrc.length +
    ' transLen=' + (r.translated || '').length + ' romaLen=' + (r.romaji || '').length +
    ' yrcLen=' + ((r.yrc || '').length) + ' ytlrcLen=' + ((r.ytlrc || '').length) + ' yromalrcLen=' + ((r.yromalrc || '').length) +
    (r.romaFailed ? ' romaFailed=true' : '') + tail);
}

async function lyricGet(params) {
  const p = asMap(params);
  const id = toInt(p.id, 0);
  if (id <= 0) throw new Error('歌曲 ID 无效');
  const wantRomaji = p.withRomaji === true;
  hostLog('lyric.get id=' + id + ' withRomaji=' + wantRomaji + ' logged=' + hasLoginCookie());

  let raw = null;
  let trackErr = '';
  try {
    raw = await getTrackRaw(id);
  } catch (e) {
    trackErr = msgOf(e);
    hostLog('lyric.track id=' + id + ' getTrackRaw failed: ' + trackErr);
  }
  let mid = raw ? toStr(raw.mid || raw.songmid || raw.songMid) : '';
  if (!mid) {
    hostLog('lyric.track id=' + id + ' mid missing, refetch detail');
    try {
      const detail = await fetchSongDetailFallback(id);
      if (detail) {
        raw = detail;
        cacheTrack(detail);
        mid = toStr(detail.mid || detail.songmid || detail.songMid);
        hostLog('lyric.track id=' + id + ' detail fallback mid=' + (mid || '<empty>'));
      } else {
        hostLog('lyric.track id=' + id + ' detail fallback empty');
      }
    } catch (e) {
      hostLog('lyric.track id=' + id + ' detail fallback failed: ' + msgOf(e));
    }
  }
  if (!mid) {
    try {
      const map = await fetchFullRawByIds([id]);
      const detail = asMap(map[id]);
      if (Object.keys(detail).length) {
        raw = detail;
        mid = toStr(detail.mid || detail.songmid || detail.songMid);
        hostLog('lyric.track id=' + id + ' batch fallback mid=' + (mid || '<empty>'));
      } else {
        hostLog('lyric.track id=' + id + ' batch fallback empty');
      }
    } catch (e) {
      hostLog('lyric.track id=' + id + ' batch fallback failed: ' + msgOf(e));
    }
  }
  hostLog('lyric.track id=' + id + ' mid=' + (mid || '<empty>') + ' hasRaw=' + (!!raw));

  let lrc = '';
  let translated = '';
  let romaji = '';
  let yrc = '';
  let ytlrc = '';
  let yromalrc = '';
  let responded = false;
  let primaryCode = null;
  let primaryMsg = '';
  let primaryState = 'skipped';
  let fallbackCode = null;
  let fallbackMsg = '';
  let fallbackState = 'skipped';
  let lastErrText = '';
  let hadHardFailure = false;
  let romajiFailed = false;

  function applyLyric(r) {
    lrc = r.lrc || '';
    yrc = r.yrc || '';
    ytlrc = r.ytlrc || '';
    if (r.translated) translated = r.translated;
    if (r.romaFailed) romajiFailed = true;
    if (wantRomaji) {
      if (r.romaji) romaji = alignRomajiTimeline(r.romaji, lrc);
      yromalrc = r.yromalrc || '';
    }
  }

  if (mid) {
    const pr = await fetchLyricPrimaryOnce(mid, id, false);
    logLyricAttempt('lyric.primary', id, mid, hasLoginCookie() ? 'cookie' : 'anonymous', pr);
    if (pr.ok) {
      responded = true;
      if (pr.lrc) {
        applyLyric(pr);
        primaryState = 'ok';
      } else {
        primaryState = 'empty';
      }
    } else {
      hadHardFailure = true;
      primaryState = pr.kind === 'code' ? ('code=' + pr.code) : pr.kind;
      if (pr.code !== null) {
        primaryCode = pr.code;
        primaryMsg = pr.msg || '';
      } else {
        lastErrText = pr.error || '';
      }
    }
    // 已登录且主接口未拿到歌词时，先换无 Cookie 请求重试一次，避免失效登录态连坐。
    if (!lrc && hasLoginCookie()) {
      const pr2 = await fetchLyricPrimaryOnce(mid, id, true);
      logLyricAttempt('lyric.primary.retry', id, mid, 'no_cookie', pr2);
      if (pr2.ok) {
        responded = true;
        if (pr2.lrc) {
          applyLyric(pr2);
          primaryState = 'ok_after_retry';
        } else if (primaryState !== 'ok') {
          primaryState = 'empty_after_retry';
        }
      } else {
        hadHardFailure = true;
        if (pr2.code !== null) {
          if (primaryCode === null) primaryCode = pr2.code;
          if (!primaryMsg) primaryMsg = pr2.msg || '';
        } else {
          lastErrText = pr2.error || lastErrText;
        }
        if (primaryState === 'skipped') primaryState = pr2.kind === 'code' ? ('code=' + pr2.code) : pr2.kind;
      }
    }
  } else {
    hostLog('lyric.primary id=' + id + ' skipped: mid missing');
  }

  if (!lrc && mid) {
    const fr = await fetchLyricFallbackOnce(mid, id);
    logLyricAttempt('lyric.fallback', id, mid, '', fr);
    if (fr.ok) {
      responded = true;
      if (fr.lrc) {
        applyLyric(fr);
        fallbackState = 'ok';
      } else {
        fallbackState = 'empty';
      }
    } else {
      hadHardFailure = true;
      fallbackState = fr.kind === 'code' ? ('code=' + fr.code) : fr.kind;
      if (fr.code !== null) {
        fallbackCode = fr.code;
        fallbackMsg = fr.msg || '';
      } else {
        lastErrText = fr.error || lastErrText;
      }
    }
  } else if (!lrc) {
    hostLog('lyric.fallback id=' + id + ' skipped: mid missing');
  }

  let message = '';
  if (!lrc) {
    const authBad = !responded && (primaryCode === 1000 || primaryCode === -1000 || fallbackCode === 1000 || fallbackCode === -1000);
    if (responded && !hadHardFailure) {
      message = 'QQ 音乐暂无该歌曲歌词，可能为纯音乐或尚未收录';
    } else if (!mid) {
      message = '未找到歌曲信息，无法获取歌词' + (trackErr ? '（' + trackErr + '）' : '，请稍后重试');
    } else if (authBad) {
      message = '登录态异常，备用歌词接口也未返回可用结果，请重新登录 QQ 音乐后重试';
    } else {
      const detail = lastErrText || fallbackMsg || primaryMsg || '';
      const risky = /HTTP\s*[45]|风控|验证|返回异常|Unexpected|JSON|parse|Failed|超时|timeout|解析|无法解析/i.test(detail);
      if (risky) {
        message = '歌词接口访问受限或返回异常（可能触发风控），请稍后重试';
      } else if (detail) {
        message = '获取歌词失败：' + detail;
      } else if (primaryCode !== null || fallbackCode !== null) {
        message = '歌词接口返回错误（主接口 ' + (primaryCode !== null ? primaryCode : '-') + '，备用接口 ' + (fallbackCode !== null ? fallbackCode : '-') + '），请稍后重试';
      } else {
        message = '获取歌词失败，请稍后重试';
      }
    }
  } else if (wantRomaji && romajiFailed && !romaji) {
    message = '音译歌词解析失败，请稍后重试';
  }

  const outYrc = lrc ? yrc : '';
  const outYtlrc = lrc ? ytlrc : '';
  const outYromalrc = lrc && wantRomaji ? yromalrc : '';
  hostLog('lyric.result id=' + id + ' mid=' + (mid || '-') + ' source=' + (lrc ? 'ok' : (hadHardFailure ? 'failed' : (responded ? 'empty' : 'failed'))) +
    ' primary=' + primaryState + ' fallback=' + fallbackState + ' lrcLen=' + lrc.length +
    ' transLen=' + translated.length + ' romaLen=' + (wantRomaji ? romaji.length : 0) +
    ' yrcLen=' + outYrc.length + ' ytlrcLen=' + outYtlrc.length + ' yromalrcLen=' + outYromalrc.length + ' message=' + message);

  return {
    lrc: lrc,
    translated: lrc ? translated : '',
    romaji: lrc && wantRomaji ? romaji : '',
    yrc: outYrc,
    ytlrc: outYtlrc,
    yromalrc: outYromalrc,
    message: message,
  };
}

// ---------------------------------------------------------------------------
// 歌单 / 热门歌单 / 推荐歌单
// ---------------------------------------------------------------------------

async function fetchDissPage(disstid, songBegin, songNum, dirId) {
  const payload = {
    comm: makeComm(),
    req_0: {
      module: 'music.srfDissInfo.DissInfo',
      method: 'CgiGetDiss',
      param: {
        disstid: disstid,
        dirid: toInt(dirId, 0),
        tag: true,
        song_begin: songBegin,
        song_num: songNum,
        userinfo: true,
        orderlist: true,
        onlysonglist: false,
      },
    },
  };
  const j = await musicu(payload, { what: '获取歌单' });
  const mod = asMap(j.req_0);
  const code = toInt(mod.code, 0);
  if (code !== 0) {
    return { ok: false, code: code, msg: moduleMessage(mod, '错误码 ' + code) };
  }
  const d = asMap(mod.data);
  return {
    ok: true,
    dirinfo: asMap(d.dirinfo),
    songlist: asList(d.songlist),
    total: toInt(d.total_song_num, 0),
    hasmore: d.hasmore === true || toInt(d.hasmore, 0) === 1,
    code: 0,
    msg: '',
    rawCode: toInt(asMap(d.dirinfo).code, toInt(d.code, 0)),
  };
}

async function fetchPlaylistByOldApi(id) {
  const url = 'https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?' + buildQuery({
    type: 1,
    json: 1,
    utf8: 1,
    onlysong: 0,
    disstid: id,
    format: 'json',
    g_tk: 5381,
    inCharset: 'utf8',
    outCharset: 'utf-8',
    notice: 0,
    platform: 'yqq.json',
    needNewCode: 1,
  });
  const j = await httpGetJson(url, { headers: { Referer: 'https://y.qq.com/n/ryqq/playlist/' + id }, what: '获取歌单' });
  const code = toInt(j.code, 0);
  if (code !== 0) throw new Error('歌单不存在或已设为私密（' + (toStr(j.msg || j.message) || ('错误码 ' + code)) + '）');
  const list = asList(j.cdlist);
  const cd = asMap(list[0]);
  if (!Object.keys(cd).length) throw new Error('歌单不存在或已设为私密');
  const rawSongs = asList(cd.songlist);
  const tracks = [];
  const seen = {};
  for (let i = 0; i < rawSongs.length; i++) {
    const s = songFromTrack(rawSongs[i]);
    if (s.id > 0 && !seen[s.id]) { seen[s.id] = true; tracks.push(s); }
  }
  const creator = asMap(cd.creator);
  return {
    info: {
      id: toInt(cd.disstid, id),
      name: cleanText(toStr(cd.dissname, '歌单')),
      coverUrl: fixUrl(cd.logo || cd.disslogo),
      trackCount: toInt(cd.songnum, tracks.length),
      creatorName: cleanText(toStr(cd.nickname || creator.name)),
      subscribed: false,
      kind: toInt(cd.dirid !== undefined ? cd.dirid : cd.dirId, 0) === 201 ? 'liked' : 'other',
    },
    tracks: tracks,
  };
}

async function playlistGetById(id) {
  const cleanId = toInt(id, 0);
  if (cleanId <= 0) throw new Error('歌单 ID 无效');
  const pageSize = 500;
  let begin = 0;
  let dirinfo = null;
  let total = 0;
  let allRaw = [];
  let responded = false;
  let firstError = '';
  for (let page = 0; page < 10; page++) {
    const r = await fetchDissPage(cleanId, begin, pageSize);
    if (!r.ok) {
      firstError = r.msg;
      if (page === 0) throw new Error('获取歌单失败：' + (firstError || '歌单不存在或已设为私密'));
      break;
    }
    responded = true;
    if (!dirinfo) {
      dirinfo = r.dirinfo;
      total = toInt(dirinfo.songnum, r.total);
    }
    if (r.total > total) total = r.total;
    const chunk = r.songlist;
    if (!chunk.length) break;
    allRaw = allRaw.concat(chunk);
    if (allRaw.length >= 1000) break;
    if (!r.hasmore && allRaw.length >= total) break;
    if (chunk.length < pageSize && r.hasmore !== true) break;
    begin = allRaw.length;
  }
  if (!responded || !dirinfo || !Object.keys(dirinfo).length) {
    throw new Error('歌单不存在或已设为私密');
  }
  const tracks = [];
  const seen = {};
  for (let i = 0; i < allRaw.length; i++) {
    const s = songFromTrack(allRaw[i]);
    if (s.id > 0 && !seen[s.id]) { seen[s.id] = true; tracks.push(s); }
  }
  const creator = asMap(dirinfo.creator);
  return {
    info: {
      id: toInt(dirinfo.id !== undefined ? dirinfo.id : dirinfo.disstid, cleanId),
      name: cleanText(toStr(dirinfo.title || dirinfo.dissname, '歌单')),
      coverUrl: fixUrl(dirinfo.picurl || dirinfo.logo || dirinfo.disslogo),
      trackCount: toInt(dirinfo.songnum, total || tracks.length),
      creatorName: cleanText(toStr(creator.nick || creator.name || dirinfo.nick || dirinfo.host_nick)),
      subscribed: false,
      kind: 'other',
    },
    tracks: tracks,
  };
}

async function playlistGet(params) {
  const p = asMap(params);
  const id = toInt(p.id, 0);
  if (id <= 0) throw new Error('歌单 ID 无效');
  if (id >= CHART_ID_BASE && id < CHART_ID_BASE + CHART_ID_SPAN) {
    const topid = id - CHART_ID_BASE;
    return await chartDetail(topid);
  }
  let primaryErr = null;
  try {
    return await playlistGetById(id);
  } catch (e) {
    primaryErr = e;
    hostLog('CgiGetDiss failed id=' + id + ': ' + msgOf(e));
  }
  try {
    return await fetchPlaylistByOldApi(id);
  } catch (e2) {
    hostLog('old playlist api failed id=' + id + ': ' + msgOf(e2));
    if (primaryErr && primaryErr.message && primaryErr.message.indexOf('网络请求失败') === 0) {
      throw primaryErr;
    }
    if (e2 && e2.message && e2.message.indexOf('网络请求失败') === 0) {
      throw e2;
    }
    throw new Error('歌单不存在或已设为私密');
  }
}

async function playlistHot(params) {
  const p = asMap(params);
  const limit = clampInt(p.limit, 1, 50, 30);
  const offset = Math.max(0, toInt(p.offset, 0));
  const url = 'https://c.y.qq.com/splcloud/fcgi-bin/fcg_get_diss_by_tag.fcg?' + buildQuery({
    picmid: 1,
    rnd: Math.random(),
    g_tk: 5381,
    format: 'json',
    inCharset: 'utf8',
    outCharset: 'utf-8',
    notice: 0,
    platform: 'jqminiframe.json',
    needNewCode: 0,
    categoryId: 10000000,
    sortId: 5,
    sin: offset,
    ein: offset + limit - 1,
  });
  try {
    const j = await httpGetJson(url, {
      headers: { Referer: 'https://y.qq.com/n/ryqq/playlist' },
      what: '获取热门歌单',
    });
    if (toInt(j.code, 0) === 0) {
      const rawList = asList(asMap(j.data).list);
      const items = [];
      for (let i = 0; i < rawList.length; i++) {
        const pl = playlistFromHotTag(rawList[i]);
        if (pl.id > 0) items.push(pl);
      }
      if (items.length) return items;
    }
  } catch (e) {
    hostLog('hot playlist tag api failed: ' + msgOf(e));
  }
  // 后备：音乐馆热门推荐歌单。
  const j = await musicu({
    comm: makeComm(),
    recomPlaylist: {
      module: 'playlist.HotRecommendServer',
      method: 'get_hot_recommend',
      param: { async: 1, cmd: 2 },
    },
  }, { what: '获取热门歌单' });
  const mod = asMap(j.recomPlaylist || j.req_0);
  const data = asMap(mod.data);
  const rawList = asList(data.v_hot || asMap(data.recomPlaylist).v_hot);
  const items = [];
  for (let i = 0; i < rawList.length; i++) {
    const pl = playlistFromHotRecommend(rawList[i]);
    if (pl.id > 0) items.push(pl);
  }
  if (!items.length && toInt(mod.code, 0) !== 0) {
    throw new Error('获取热门歌单失败：' + (moduleMessage(mod) || ('错误码 ' + toInt(mod.code, -1))));
  }
  return items.slice(offset, offset + limit);
}

async function recommendPlaylists() {
  let lastErr = null;
  try {
    const j = await musicu({
      comm: {
        ct: 24,
        cv: 4747474,
        format: 'json',
        inCharset: 'utf-8',
        outCharset: 'utf-8',
        notice: 0,
        platform: 'yqq.json',
        needNewCode: 1,
        uin: currentUin() || 0,
      },
      req_1: {
        module: 'music.playlist.PlaylistSquare',
        method: 'GetRecommendWhole',
        param: { IsReqFeed: true, FeedReq: { From: 0, Size: 30 } },
      },
    }, { what: '获取推荐歌单' });
    const mod = asMap(j.req_1 || j.req_0);
    if (toInt(mod.code, 0) === 0) {
      const feed = asMap(asMap(mod.data).FeedRsp);
      const rawList = asList(feed.List);
      const items = [];
      const seen = {};
      for (let i = 0; i < rawList.length; i++) {
        const pl = playlistFromSquareItem(rawList[i]);
        if (pl.id > 0 && !seen[pl.id]) { seen[pl.id] = true; items.push(pl); }
      }
      if (items.length) return items;
    } else {
      lastErr = new Error(moduleMessage(mod, '错误码 ' + toInt(mod.code, -1)));
    }
  } catch (e) {
    lastErr = e;
    hostLog('recommend playlists failed: ' + msgOf(e));
  }
  try {
    const j2 = await musicu({
      comm: makeComm(),
      recomPlaylist: {
        module: 'playlist.HotRecommendServer',
        method: 'get_hot_recommend',
        param: { async: 1, cmd: 2 },
      },
    }, { what: '获取推荐歌单' });
    const mod2 = asMap(j2.recomPlaylist || j2.req_0);
    const data2 = asMap(mod2.data);
    const rawList2 = asList(data2.v_hot || asMap(data2.recomPlaylist).v_hot);
    const items2 = [];
    const seen2 = {};
    for (let i = 0; i < rawList2.length; i++) {
      const pl = playlistFromHotRecommend(rawList2[i]);
      if (pl.id > 0 && !seen2[pl.id]) { seen2[pl.id] = true; items2.push(pl); }
    }
    if (items2.length) return items2;
  } catch (e2) {
    hostLog('recommend playlists fallback failed: ' + msgOf(e2));
  }
  if (lastErr) throw new Error('获取推荐歌单失败：' + msgOf(lastErr));
  return [];
}

// ---------------------------------------------------------------------------
// 每日推荐
// ---------------------------------------------------------------------------

function collectFeedSongIds(node, out, seen, depth) {
  if (!node || typeof node !== 'object' || depth > 8) return;
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) collectFeedSongIds(node[i], out, seen, depth + 1);
    return;
  }
  const m = node;
  if (toInt(m.type, -1) === 200) {
    const id = toInt(m.id, 0);
    if (id > 0 && !seen[id]) { seen[id] = true; out.push(id); }
  }
  const keys = Object.keys(m);
  for (let i = 0; i < keys.length; i++) {
    const v = m[keys[i]];
    if (v && typeof v === 'object') collectFeedSongIds(v, out, seen, depth + 1);
  }
}

async function fetchDailyByFeed() {
  const payload = {
    comm: { cv: 1602, ct: 20, format: 'json', uin: currentUin() || '0' },
    req_0: {
      module: 'music.recommend.RecommendFeed',
      method: 'get_recommend_feed',
      param: { direction: 1, page: 1, s_num: 0, v_cache: [] },
    },
  };
  const j = await musicu(payload, { what: '获取每日推荐' });
  const mod = asMap(j.req_0);
  const code = toInt(mod.code, 0);
  if (code !== 0) {
    hostLog('daily feed code=' + code + ' msg=' + moduleMessage(mod));
    return [];
  }
  const ids = [];
  const seen = {};
  collectFeedSongIds(asMap(mod.data), ids, seen, 0);
  if (!ids.length) return [];
  const slice = ids.slice(0, 50);
  const map = await fetchFullRawByIds(slice);
  const songs = [];
  const outSeen = {};
  for (let i = 0; i < slice.length; i++) {
    const raw = map[slice[i]];
    if (!raw) continue;
    const s = songFromTrack(raw);
    if (s.id > 0 && !outSeen[s.id]) { outSeen[s.id] = true; songs.push(s); }
  }
  return sortPlayableFirst(songs);
}

async function fetchDailyByMacPlaylist() {
  const html = await httpGetText('https://c.y.qq.com/node/musicmac/v6/index.html', {
    headers: { Referer: 'https://y.qq.com/' },
    what: '获取每日推荐',
  });
  if (!html) return [];
  const patterns = [
    /data-rid="(\d+)"[^>]*>[\s\S]{0,1200}?(?:今日私享|每日30首)/,
    /(?:今日私享|每日30首)[\s\S]{0,1200}?data-rid="(\d+)"/,
    /data-disstid="(\d+)"[^>]*>[\s\S]{0,1200}?(?:今日私享|每日30首)/,
    /(?:今日私享|每日30首)[\s\S]{0,1200}?data-disstid="(\d+)"/,
  ];
  let rid = '';
  for (let i = 0; i < patterns.length; i++) {
    const m = html.match(patterns[i]);
    if (m && m[1]) { rid = m[1]; break; }
  }
  if (!rid) return [];
  const detail = await playlistGetById(rid);
  // 只取前 50 首，保持发现页加载轻量；免费可播曲目优先。
  return sortPlayableFirst(detail.tracks.slice(0, 50));
}

async function recommendDaily() {
  try {
    const songs = await fetchDailyByFeed();
    if (songs.length) return songs;
  } catch (e) {
    hostLog('daily feed failed: ' + msgOf(e));
  }
  try {
    const songs2 = await fetchDailyByMacPlaylist();
    if (songs2.length) return songs2;
  } catch (e2) {
    hostLog('daily mac playlist failed: ' + msgOf(e2));
  }
  throw new Error('获取每日推荐失败：暂未获取到今日推荐歌曲，请稍后重试');
}

// ---------------------------------------------------------------------------
// 排行榜（伪歌单 ID = CHART_ID_BASE + topid）
// ---------------------------------------------------------------------------

async function chartsList() {
  const url = 'https://c.y.qq.com/v8/fcg-bin/fcg_myqq_toplist.fcg?' + buildQuery({
    format: 'json',
    inCharset: 'utf8',
    outCharset: 'utf-8',
    notice: 0,
    platform: 'yqq.json',
    needNewCode: 0,
  });
  const j = await httpGetJson(url, {
    headers: { Referer: 'https://y.qq.com/n/ryqq/toplist' },
    what: '获取排行榜',
  });
  if (toInt(j.code, 0) !== 0) {
    throw new Error('获取排行榜失败：' + (toStr(j.msg || j.message) || ('错误码 ' + toInt(j.code, -1))));
  }
  const topList = asList(asMap(j.data).topList);
  const out = [];
  for (let i = 0; i < topList.length; i++) {
    const t = asMap(topList[i]);
    const topid = toInt(t.id, 0);
    const name = cleanText(toStr(t.topTitle || t.title));
    if (topid <= 0 || !name) continue;
    out.push({
      playlist: {
        id: CHART_ID_BASE + topid,
        name: name,
        coverUrl: fixUrl(t.picUrl || t.pic || t.frontPicUrl),
        trackCount: 0,
        creatorName: 'QQ音乐',
        subscribed: true,
      },
      updateFrequency: '',
    });
  }
  return out;
}

function chartPlaylistInfo(topinfo, topid, tracksCount, fallbackName, fallbackCover) {
  const info = asMap(topinfo);
  return {
    id: CHART_ID_BASE + topid,
    name: cleanText(toStr(info.ListName || info.listName || info.title, fallbackName || 'QQ音乐排行榜')),
    coverUrl: fixUrl(info.pic || info.MacListPicUrl || info.pic_h5 || info.frontPicUrl || fallbackCover),
    trackCount: tracksCount,
    creatorName: 'QQ音乐',
    subscribed: true,
  };
}

async function chartDetailNew(topid) {
  const j = await musicu({
    comm: makeComm(),
    req_1: {
      module: 'musicToplist.ToplistInfoServer',
      method: 'GetDetail',
      param: { topid: topid, offset: 0, num: 300, period: '' },
    },
  }, { what: '获取榜单详情' });
  const mod = asMap(j.req_1);
  if (toInt(mod.code, 0) !== 0) {
    throw new Error('获取榜单详情失败：' + (moduleMessage(mod) || ('错误码 ' + toInt(mod.code, -1))));
  }
  const data = asMap(mod.data);
  const meta = asMap(data.data);
  const rawSongs = asList(data.songInfoList || data.songlist);
  const tracks = [];
  const seen = {};
  for (let i = 0; i < rawSongs.length; i++) {
    const s = songFromTrack(rawSongs[i]);
    if (s.id > 0 && !seen[s.id]) { seen[s.id] = true; tracks.push(s); }
  }
  return {
    info: chartPlaylistInfo(meta, topid, tracks.length, toStr(meta.title, 'QQ音乐排行榜'), toStr(meta.frontPicUrl)),
    tracks: tracks,
  };
}

async function chartDetail(topidRaw) {
  const topid = toInt(topidRaw, 0);
  if (topid <= 0) throw new Error('榜单 ID 无效');
  const url = 'https://c.y.qq.com/v8/fcg-bin/fcg_v8_toplist_cp.fcg?' + buildQuery({
    topid: topid,
    song_begin: 0,
    song_num: 300,
    format: 'json',
    platform: 'yqq.json',
    needNewCode: 0,
  });
  try {
    const j = await httpGetJson(url, {
      headers: { Referer: 'https://y.qq.com/n/ryqq/toplist/' + topid },
      what: '获取榜单详情',
    });
    const topinfo = asMap(j.topinfo);
    const rawList = asList(j.songlist);
    const tracks = [];
    const seen = {};
    for (let i = 0; i < rawList.length; i++) {
      const item = asMap(rawList[i]);
      const raw = asMap(item.data || item);
      const s = songFromTrack(raw);
      if (s.id > 0 && !seen[s.id]) { seen[s.id] = true; tracks.push(s); }
    }
    if (Object.keys(topinfo).length || tracks.length) {
      return {
        info: chartPlaylistInfo(topinfo, topid, tracks.length, 'QQ音乐排行榜', ''),
        tracks: tracks,
      };
    }
  } catch (e) {
    hostLog('classic chart detail failed topid=' + topid + ': ' + msgOf(e));
  }
  return await chartDetailNew(topid);
}

// ---------------------------------------------------------------------------
// 歌手 / 专辑
// ---------------------------------------------------------------------------

async function fetchSingerData(singerid, sin, num) {
  const payload = {
    comm: makeComm(),
    singer: {
      module: 'music.web_singer_info_svr',
      method: 'get_singer_detail_info',
      param: { singerid: singerid, sin: sin, num: num, sort: 5 },
    },
  };
  const j = await musicu(payload, { what: '获取歌手信息' });
  const mod = asMap(j.singer);
  const code = toInt(mod.code, 0);
  if (code !== 0) {
    throw new Error('获取歌手信息失败：' + (moduleMessage(mod) || ('错误码 ' + code)));
  }
  return asMap(mod.data);
}

async function artistDetail(params) {
  const p = asMap(params);
  const id = toInt(p.id, 0);
  if (id <= 0) throw new Error('歌手 ID 无效');
  const data = await fetchSingerData(id, 0, 20);
  const info = asMap(data.singer_info);
  if (!Object.keys(info).length) throw new Error('歌手不存在或暂不支持');
  const mid = toStr(info.mid || info.singerMID || info.singermid);
  const name = cleanText(toStr(info.name || info.singerName, '未知歌手'));
  const artist = {
    id: toInt(info.id, id),
    name: name,
    avatarUrl: avatarFromSingerMid(mid),
    briefDesc: cleanMultiline(toStr(data.singer_brief || info.briefDesc || info.desc)),
    albumCount: toInt(data.total_album, 0),
    mvCount: toInt(data.total_mv, 0),
  };
  const hotSongs = [];
  const rawSongs = asList(data.songlist);
  for (let i = 0; i < rawSongs.length; i++) {
    const s = songFromTrack(rawSongs[i]);
    if (s.id > 0) hotSongs.push(s);
  }
  return { artist: artist, hotSongs: hotSongs };
}

async function artistSongs(params) {
  const p = asMap(params);
  const id = toInt(p.id, 0);
  if (id <= 0) throw new Error('歌手 ID 无效');
  const limit = clampInt(p.limit, 1, 100, 30);
  const offset = Math.max(0, toInt(p.offset, 0));
  const data = await fetchSingerData(id, offset, limit);
  const rawSongs = asList(data.songlist);
  const items = [];
  for (let i = 0; i < rawSongs.length; i++) {
    const s = songFromTrack(rawSongs[i]);
    if (s.id > 0) items.push(s);
  }
  const total = toInt(data.total_song, offset + rawSongs.length);
  const hasMore = rawSongs.length > 0 && offset + rawSongs.length < total;
  return pageResult(items, total, hasMore);
}

async function fetchAlbumSongsByMid(albumMid, begin, num) {
  const j = await musicu({
    comm: makeComm(),
    req_1: {
      module: 'music.musichallAlbum.AlbumSongList',
      method: 'GetAlbumSongList',
      param: { albumMid: albumMid, begin: begin, num: num, order: 2 },
    },
  }, { what: '获取专辑歌曲' });
  return asMap(j.req_1);
}

async function albumDetail(params) {
  const p = asMap(params);
  const id = toInt(p.id, 0);
  if (id <= 0) throw new Error('专辑 ID 无效');
  const j = await musicu({
    comm: makeComm(),
    req_0: {
      module: 'music.musichallAlbum.AlbumInfoServer',
      method: 'GetAlbumDetail',
      param: { albumID: id },
    },
    req_1: {
      module: 'music.musichallAlbum.AlbumSongList',
      method: 'GetAlbumSongList',
      param: { albumID: id, begin: 0, num: 500, order: 2 },
    },
  }, { what: '获取专辑信息' });
  const mod0 = asMap(j.req_0);
  const data0 = asMap(mod0.data);
  const info = asMap(data0.basicInfo);
  if (toInt(mod0.code, 0) !== 0 || !Object.keys(info).length) {
    throw new Error('专辑不存在或暂不支持');
  }
  const albumMid = toStr(info.albumMid || info.albumMidName);
  let mod1 = asMap(j.req_1);
  if (toInt(mod1.code, 0) !== 0 || !asList(asMap(mod1.data).songList).length) {
    if (albumMid) {
      try {
        const retry = await fetchAlbumSongsByMid(albumMid, 0, 500);
        if (toInt(retry.code, 0) === 0 && asList(asMap(retry.data).songList).length) mod1 = retry;
      } catch (e) {
        hostLog('album songs by mid failed: ' + msgOf(e));
      }
    }
  }
  const rawSongList = asList(asMap(mod1.data).songList);
  const albumName = cleanText(toStr(info.albumName || info.name, '未知专辑'));
  const coverUrl = coverFromAlbumMid(albumMid) || fixUrl(info.albumPic || info.pic);
  const singerList = asList(asMap(data0.singer).singerList);
  const singerNames = [];
  for (let i = 0; i < singerList.length; i++) {
    const nm = cleanText(toStr(asMap(singerList[i]).name));
    if (nm) singerNames.push(nm);
  }
  let artistName = singerNames.join(' / ');
  if (!artistName) artistName = cleanText(toStr(info.singerName || info.singer, ''));
  const tracks = [];
  const seen = {};
  for (let i = 0; i < rawSongList.length; i++) {
    const item = asMap(rawSongList[i]);
    const si = asMap(item.songInfo || item.songinfo || item);
    if (!si.album || !Object.keys(asMap(si.album)).length) {
      si.album = { id: id, name: albumName, mid: albumMid };
    }
    if (!toInt(asMap(si.album).id, 0)) asMap(si.album).id = id;
    if (!toStr(asMap(si.album).name)) asMap(si.album).name = albumName;
    if (!toStr(asMap(si.album).mid)) asMap(si.album).mid = albumMid;
    const s = songFromTrack(si);
    if (s.id > 0 && !seen[s.id]) {
      seen[s.id] = true;
      if (!s.albumName) s.albumName = albumName;
      if (!s.albumId) s.albumId = id;
      if (!s.coverUrl) s.coverUrl = coverUrl;
      tracks.push(s);
    }
  }
  return {
    album: {
      id: toInt(info.albumID, id),
      name: albumName,
      coverUrl: coverUrl,
      artistName: artistName,
      publishTimeMs: parseDateMs(info.publishDate || info.publishTime),
    },
    tracks: tracks,
  };
}

// ---------------------------------------------------------------------------
// 评论（只读）
// ---------------------------------------------------------------------------

function mapComment(raw) {
  const c = asMap(raw);
  const commentId = toStr(c.commentid !== undefined ? c.commentid : (c.commentId !== undefined ? c.commentId : c.rootcommentid));
  const nickname = cleanText(toStr(c.nick || c.nickname, '匿名用户')) || '匿名用户';
  const avatarUrl = fixUrl(c.avatarurl || c.avatarUrl || c.avatar);
  let content = toStr(c.rootcommentcontent || c.content || c.middlecommentcontent || c.replycontent);
  content = cleanMultiline(content);
  let timeRaw = c.time !== undefined ? c.time : c.ctime;
  let timeMs = 0;
  if (typeof timeRaw === 'number' || (typeof timeRaw === 'string' && /^\d+$/.test(timeRaw.trim()))) {
    const n = Number(timeRaw);
    timeMs = n > 0 ? (n > 1e12 ? Math.trunc(n) : Math.trunc(n * 1000)) : 0;
  }
  const ipLocation = cleanText(toStr(c.ip_location || c.iplocation || c.location || c.ipLocation));
  const likedCount = toInt(c.praisenum !== undefined ? c.praisenum : c.likedCount, 0);
  const userId = toInt(c.uin !== undefined ? c.uin : c.userid, 0);
  return {
    commentId: commentId,
    userId: userId,
    nickname: nickname,
    avatarUrl: avatarUrl,
    content: content,
    ipLocation: ipLocation,
    likedCount: likedCount,
    timeMs: timeMs,
  };
}

async function commentsGet(params) {
  const p = asMap(params);
  const songId = toInt(p.id, 0);
  if (songId <= 0) throw new Error('歌曲 ID 无效');
  const limit = clampInt(p.limit, 1, 50, 20);
  const offset = Math.max(0, toInt(p.offset, 0));
  const page = Math.floor(offset / limit);
  const uin = currentUin() || '0';
  const url = 'https://c.y.qq.com/base/fcgi-bin/fcg_global_comment_h5.fcg?' + buildQuery({
    g_tk_new_20200303: 5381,
    g_tk: 5381,
    loginUin: uin,
    hostUin: 0,
    format: 'json',
    inCharset: 'utf8',
    outCharset: 'utf-8',
    notice: 0,
    platform: 'yqq.json',
    needNewCode: 0,
    cid: 205360772,
    reqtype: 2,
    biztype: 1,
    topid: songId,
    cmd: 8,
    needmusiccrit: 0,
    pagenum: page,
    pagesize: limit,
    domain: 'qq.com',
    ct: 24,
    cv: 10101010,
  });
  const j = await httpGetJson(url, {
    headers: { Referer: 'https://y.qq.com/n/ryqq/songDetail/' + songId },
    what: '获取评论',
  });
  if (toInt(j.code, 0) !== 0) {
    throw new Error('获取评论失败：' + (toStr(j.msg || j.message) || ('错误码 ' + toInt(j.code, -1))));
  }
  const comment = asMap(j.comment);
  const hotComment = asMap(j.hot_comment);
  const itemRaw = asList(comment.commentlist);
  const hotListSource = Array.isArray(hotComment.commentlist)
    ? hotComment.commentlist
    : asList(comment.hot_commentlist);
  const hot = [];
  for (let i = 0; i < hotListSource.length; i++) hot.push(mapComment(hotListSource[i]));
  const items = [];
  for (let i = 0; i < itemRaw.length; i++) items.push(mapComment(itemRaw[i]));
  const total = toInt(comment.commenttotal !== undefined ? comment.commenttotal : comment.total, items.length);
  return { hot: hot, items: items, total: total };
}

// ---------------------------------------------------------------------------
// 评论写入（发表 / 删除）
// ---------------------------------------------------------------------------

async function commentsAdd(params) {
  requireLoginCookie('发表评论');
  const p = asMap(params);
  const songId = toInt(p.id, 0);
  const content = toStr(p.content);
  if (songId <= 0) throw new Error('歌曲 ID 无效');
  if (!content) throw new Error('评论内容不能为空');
  if (content.length > 300) throw new Error('评论内容不能超过 300 字');
  let mid = '';
  try {
    const raw = await getTrackRaw(songId);
    mid = toStr(raw.mid || raw.songmid || raw.songMid);
  } catch (e) {
    hostLog('comments.add track detail failed id=' + songId + ': ' + msgOf(e));
  }
  const url = 'https://c.y.qq.com/base/fcgi-bin/fcg_global_comment_h5.fcg?' + buildQuery({
    g_tk: webAuthGtk(),
    loginUin: currentUin() || '0',
    hostUin: 0,
    format: 'json',
    inCharset: 'utf8',
    outCharset: 'utf-8',
    notice: 0,
    platform: 'yqq.json',
    needNewCode: 0,
    cid: 205360772,
    cmd: 1,
    reqtype: 2,
    biztype: 1,
    topid: mid || songId,
    content: content,
  });
  const j = await httpGetJson(url, {
    headers: { Referer: 'https://y.qq.com/n/ryqq/songDetail/' + songId },
    what: '发表评论',
  });
  const code = toInt(j.code, 0);
  if (code === 1000) throw new Error('发表评论失败：请先登录 QQ 音乐账号');
  if (code !== 0) throw new Error('发表评论失败：' + (toStr(j.msg || j.message) || ('错误码 ' + code)));
  hostLog('comments.add id=' + songId + ' ok');
  return { ok: true };
}

async function commentsDelete(params) {
  requireLoginCookie('删除评论');
  const p = asMap(params);
  const commentId = toStr(p.commentId !== undefined ? p.commentId : (p.comment_id !== undefined ? p.comment_id : p.id));
  if (!commentId) throw new Error('缺少评论 ID');
  const url = 'https://c.y.qq.com/base/fcgi-bin/fcg_global_comment_h5.fcg?' + buildQuery({
    g_tk: webAuthGtk(),
    loginUin: currentUin() || '0',
    hostUin: 0,
    format: 'json',
    inCharset: 'utf8',
    outCharset: 'utf-8',
    notice: 0,
    platform: 'yqq.json',
    needNewCode: 0,
    cid: 205360772,
    cmd: 3,
    reqtype: 2,
    biztype: 1,
    commentid: commentId,
  });
  const j = await httpGetJson(url, { what: '删除评论' });
  const code = toInt(j.code, 0);
  if (code === 1000) throw new Error('删除评论失败：请先登录 QQ 音乐账号');
  if (code !== 0) throw new Error('删除评论失败：' + (toStr(j.msg || j.message) || ('错误码 ' + code)));
  hostLog('comments.delete commentId=' + commentId + ' ok');
  return { ok: true };
}

// ---------------------------------------------------------------------------
// 私人 FM / 不喜欢
// ---------------------------------------------------------------------------

async function fetchRadarSongs(page) {
  const payload = {
    comm: makeComm(),
    req_0: {
      module: 'music.recommend.TrackRelationServer',
      method: 'GetRadarSong',
      param: { Page: page, ReqType: 0, FavSongs: [], EntranceSongs: [] },
    },
  };
  const j = await musicu(payload, { what: '获取私人 FM' });
  const mod = asMap(j.req_0);
  const code = toInt(mod.code, 0);
  if (code !== 0) return { ok: false, code: code, msg: moduleMessage(mod, '错误码 ' + code), songs: [] };
  const data = asMap(mod.data);
  const raw = asList(data.VecSongs || data.vecSongs || data.songs);
  const songs = [];
  const vipSongs = [];
  for (let i = 0; i < raw.length; i++) {
    const item = asMap(raw[i]);
    const track = asMap(item.Track || item.track || item);
    if (!Object.keys(track).length) continue;
    const s = songFromTrack(track);
    if (s.id > 0) {
      if (s.tags && s.tags.indexOf('vip') >= 0) vipSongs.push(s);
      else songs.push(s);
    }
  }
  return { ok: true, code: 0, songs: songs.concat(vipSongs), freeCount: songs.length, hasMore: data.HasMore === true || toInt(data.HasMore, 0) === 1 };
}

async function fetchRadioTracks() {
  const payload = {
    comm: makeComm(),
    req_0: {
      module: 'music.radioProxy.MbTrackRadioSvr',
      method: 'get_radio_track',
      param: { id: 99, firstplay: 1, num: 15 },
    },
  };
  const j = await musicu(payload, { what: '获取私人 FM' });
  const mod = asMap(j.req_0);
  const code = toInt(mod.code, 0);
  if (code !== 0) return { ok: false, code: code, msg: moduleMessage(mod, '错误码 ' + code), songs: [] };
  const data = asMap(mod.data);
  const raw = asList(data.tracks || data.Tracks || data.songs);
  const songs = [];
  for (let i = 0; i < raw.length; i++) {
    const item = asMap(raw[i]);
    const track = asMap(item.Track || item.track || item);
    if (!Object.keys(track).length) continue;
    const s = songFromTrack(track);
    if (s.id > 0) songs.push(s);
  }
  return { ok: true, code: 0, songs: sortPlayableFirst(songs) };
}

async function recommendFm() {
  if (!fmState || typeof fmState !== 'object') fmState = { page: 1, seen: {}, count: 0 };
  if (!fmState.seen) fmState.seen = {};
  if (!toInt(fmState.page, 1)) fmState.page = 1;
  let lastErr = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const page = toInt(fmState.page, 1);
    let res;
    try {
      res = await fetchRadarSongs(page);
    } catch (e) {
      lastErr = e;
      hostLog('fm radar error page=' + page + ': ' + msgOf(e));
      break;
    }
    if (!res.ok) {
      lastErr = new Error(res.msg || ('错误码 ' + res.code));
      hostLog('fm radar code=' + res.code + ' page=' + page + ' msg=' + (res.msg || ''));
      break;
    }
    fmState.page = page + 1;
    const fresh = [];
    for (let i = 0; i < res.songs.length; i++) {
      const s = res.songs[i];
      if (!fmState.seen[String(s.id)]) fresh.push(s);
    }
    if (fresh.length) {
      const hasFree = fresh.some(function (s) { return !(s.tags && s.tags.indexOf('vip') >= 0); });
      if (!hasFree && attempt < 2) {
        hostLog('fm radar page=' + page + ' returned=' + res.songs.length + ' fresh=' + fresh.length + ' free=0，继续翻页');
        continue;
      }
      for (let i = 0; i < fresh.length; i++) fmState.seen[String(fresh[i].id)] = true;
      fmState.count += fresh.length;
      hostLog('fm radar page=' + page + ' returned=' + res.songs.length + ' fresh=' + fresh.length + ' free=' + res.freeCount);
      return fresh.slice(0, 30);
    }
    if (!res.hasMore && res.songs.length === 0) break;
    if (page >= 50) {
      fmState.page = 1;
      fmState.seen = {};
    }
  }
  if (hasLoginCookie()) {
    try {
      const radio = await fetchRadioTracks();
      if (radio.ok && radio.songs.length) {
        const fresh = [];
        for (let i = 0; i < radio.songs.length; i++) {
          const s = radio.songs[i];
          if (!fmState.seen[String(s.id)]) {
            fmState.seen[String(s.id)] = true;
            fresh.push(s);
          }
        }
        if (fresh.length) {
          hostLog('fm radio fallback returned=' + fresh.length);
          return fresh.slice(0, 30);
        }
      }
    } catch (e) {
      hostLog('fm radio fallback failed: ' + msgOf(e));
    }
  }
  // 所有页都看过一遍后从头再来，避免列表耗尽。
  fmState.page = 1;
  fmState.seen = {};
  const retry = await fetchRadarSongs(1);
  if (retry.ok && retry.songs.length) {
    fmState.page = 2;
    for (let i = 0; i < retry.songs.length; i++) fmState.seen[String(retry.songs[i].id)] = true;
    hostLog('fm radar cycle reset returned=' + retry.songs.length);
    return retry.songs.slice(0, 30);
  }
  throw new Error('获取私人 FM 失败：' + (lastErr ? msgOf(lastErr) : '暂无可播放歌曲，请稍后重试'));
}

async function fmTrash(params) {
  requireLoginCookie('不喜欢歌曲');
  const p = asMap(params);
  const id = toInt(p.id, 0);
  if (id <= 0) throw new Error('歌曲 ID 无效');
  let raw;
  try {
    raw = await getTrackRaw(id);
  } catch (e) {
    throw new Error('不喜欢失败：未找到歌曲信息（' + msgOf(e) + '）');
  }
  const mid = toStr(raw.mid || raw.songmid || raw.songMid);
  if (!mid) throw new Error('不喜欢失败：歌曲缺少 mid');
  const payload = {
    comm: makeWebComm(),
    req_0: {
      module: 'music.feedback.FeedbackBlack',
      method: 'AddDislike',
      param: { Songs: [{ ID: mid }] },
    },
  };
  const j = await musicu(payload, { what: '设置不喜欢' });
  const mod = asMap(j.req_0);
  const code = toInt(mod.code, toInt(j.code, 0));
  if (code === 1000) throw new Error('不喜欢失败：请先登录 QQ 音乐账号');
  if (code !== 0) throw new Error('不喜欢失败：' + (moduleMessage(mod) || ('错误码 ' + code)));
  if (fmState && fmState.seen) fmState.seen[String(id)] = true;
  hostLog('fm.trash id=' + id + ' ok');
  return { ok: true };
}

// ---------------------------------------------------------------------------
// 歌单管理与收藏
// ---------------------------------------------------------------------------

function playlistFromCreatedDiss(raw) {
  const m = asMap(raw);
  const id = toInt(m.tid !== undefined ? m.tid : (m.dissid !== undefined ? m.dissid : m.disstid), 0);
  const dirid = toInt(m.dirid !== undefined ? m.dirid : m.dirId, 0);
  return {
    id: id,
    name: cleanText(toStr(m.diss_name || m.dissname || m.title, dirid === 201 ? '我喜欢' : '歌单')),
    coverUrl: fixUrl(m.diss_cover || m.disslogo || m.logo || m.picurl),
    trackCount: toInt(m.song_cnt !== undefined ? m.song_cnt : (m.songnum !== undefined ? m.songnum : m.song_count), 0),
    creatorName: cleanText(toStr(m.nickname || m.creator_name || (account && account.nickname) || '')),
    subscribed: false,
    kind: dirid === 201 ? 'liked' : 'created',
  };
}

async function fetchCreatedDissList(uid) {
  const uin = toStr(uid) || currentUin();
  if (!uin) return [];
  const url = 'https://c.y.qq.com/rsc/fcgi-bin/fcg_user_created_diss?' + buildQuery({
    hostUin: 0,
    hostuin: uin,
    sin: 0,
    size: 200,
    g_tk: webAuthGtk(),
    loginUin: currentUin() || 0,
    format: 'json',
    inCharset: 'utf8',
    outCharset: 'utf-8',
    notice: 0,
    platform: 'yqq.json',
    needNewCode: 0,
  });
  const j = await httpGetJson(url, {
    cookieHeader: cookieHeaderFromJar(cookieJar),
    headers: { Referer: 'https://y.qq.com/portal/profile.html' },
    what: '获取用户歌单',
  });
  const code = toInt(j.code, 0);
  if (code !== 0) {
    const detail = toStr(j.msg || j.message) || ('错误码 ' + code);
    if (code === 4000) throw new Error('获取用户歌单失败：用户歌单不可见或不存在（' + detail + '）');
    throw new Error('获取用户歌单失败：' + detail);
  }
  return asList(asMap(j.data).disslist);
}

function playlistFromOwnedApiItem(raw) {
  const m = asMap(raw);
  const dirId = toInt(m.dirId !== undefined ? m.dirId : m.dirid, 0);
  return {
    id: toInt(m.tid !== undefined ? m.tid : m.dissid, 0),
    name: cleanText(toStr(m.dirName || m.title || m.name || m.diss_name, dirId === 201 ? '我喜欢' : '歌单')),
    coverUrl: fixUrl(m.picurl || m.picUrl || m.cover || m.diss_cover || m.logo),
    trackCount: toInt(m.song_cnt !== undefined ? m.song_cnt : (m.songNum !== undefined ? m.songNum : (m.songnum !== undefined ? m.songnum : m.song_count)), 0),
    creatorName: cleanText(toStr(m.nickname || m.creator || m.creatorName || (account && account.nickname) || '')),
    subscribed: false,
    kind: dirId === 201 ? 'liked' : 'created',
  };
}

async function playlistUser(params) {
  const p = asMap(params);
  const uid = toInt(p.uid, 0) || toInt(currentUin(), 0);
  if (uid <= 0) {
    if (!hasLoginCookie()) throw new Error('获取用户歌单失败：请先登录 QQ 音乐账号');
    throw new Error('获取用户歌单失败：用户 ID 无效');
  }
  const limit = clampInt(p.limit, 1, 200, 100);
  const offset = Math.max(0, toInt(p.offset, 0));
  let rawList = null;
  let useModern = false;
  let modernError = '';
  if (hasLoginCookie() && uid === toInt(currentUin(), 0)) {
    try {
      rawList = await fetchOwnedPlaylistsRaw();
      useModern = true;
    } catch (e) {
      modernError = msgOf(e);
      hostLog('playlist.user owned api failed, fallback old api: ' + modernError);
    }
  }
  if (!rawList) {
    try {
      rawList = await fetchCreatedDissList(uid);
    } catch (e) {
      const msg = msgOf(e);
      if (modernError && !/请先登录|登录已失效/.test(msg)) throw new Error('获取用户歌单失败：' + msg + '；' + modernError);
      throw e;
    }
  }
  const out = [];
  for (let i = 0; i < rawList.length; i++) {
    const item = useModern ? playlistFromOwnedApiItem(rawList[i]) : playlistFromCreatedDiss(rawList[i]);
    if (item.id > 0) out.push(item);
  }
  return out.slice(offset, offset + limit);
}

async function playlistLikedIds(params) {
  const what = '获取我喜欢列表';
  requireLoginCookie(what);
  const p = asMap(params);
  const uid = toInt(p.uid, 0) || toInt(currentUin(), 0);
  if (uid <= 0) throw new Error(what + '失败：用户 ID 无效');
  let likedTid = 0;
  let modernError = '';
  try {
    const owned = await fetchOwnedPlaylistsRaw();
    for (let i = 0; i < owned.length; i++) {
      const m = asMap(owned[i]);
      const dirId = toInt(m.dirId !== undefined ? m.dirId : m.dirid, 0);
      if (dirId === 201) {
        likedTid = toInt(m.tid !== undefined ? m.tid : m.dissid, 0);
        break;
      }
    }
  } catch (e) {
    modernError = msgOf(e);
    hostLog('playlist.likedIds owned api failed: ' + modernError);
    if (/登录已失效|Cookie 无效/.test(modernError)) throw new Error(what + '失败：登录已失效，请重新登录 QQ 音乐账号');
  }
  if (likedTid <= 0) {
    let rawList;
    try {
      rawList = await fetchCreatedDissList(uid);
    } catch (e) {
      throw new Error(what + '失败：' + msgOf(e) + (modernError ? '；' + modernError : ''));
    }
    for (let i = 0; i < rawList.length; i++) {
      const m = asMap(rawList[i]);
      const dirid = toInt(m.dirid !== undefined ? m.dirid : m.dirId, 0);
      if (dirid === 201) {
        likedTid = toInt(m.tid !== undefined ? m.tid : (m.dissid !== undefined ? m.dissid : m.disstid), 0);
        break;
      }
    }
    if (likedTid <= 0) {
      // 两步接口都成功返回，但当前账号没有「我喜欢」歌单：属于真实空数据。
      hostLog('playlist.likedIds empty reason=no_liked_playlist');
      return [];
    }
  }
  const ids = [];
  const seen = {};
  let begin = 0;
  for (let page = 0; page < 10; page++) {
    const r = await fetchDissPage(likedTid, begin, 100, 201);
    if (!r.ok) {
      throw new Error(what + '失败：' + (r.msg || ('错误码 ' + r.code)));
    }
    const list = r.songlist;
    if (!list.length) break;
    for (let i = 0; i < list.length; i++) {
      const s = songFromTrack(list[i]);
      if (s.id > 0 && !seen[s.id]) {
        seen[s.id] = true;
        ids.push(s.id);
      }
    }
    begin += list.length;
    if (!r.hasmore && list.length < 100) break;
    if (ids.length >= 1000) break;
  }
  return ids;
}

async function fetchOwnedPlaylistsRaw() {
  requireLoginCookie('管理歌单');
  const uin = currentUin();
  if (!uin) throw new Error('无法获取当前账号 UIN，请重新登录 QQ 音乐');
  const payload = {
    comm: makeWebComm(),
    req_0: {
      module: 'music.musicasset.PlaylistBaseRead',
      method: 'GetPlaylistByUin',
      param: { uin: uin },
    },
  };
  const j = await musicu(payload, { what: '获取自建歌单' });
  const mod = asMap(j.req_0);
  const code = toInt(mod.code, toInt(j.code, 0));
  if (code === 1000) throw new Error('登录已失效，请重新登录 QQ 音乐');
  if (code !== 0) throw new Error('获取自建歌单失败：' + (moduleMessage(mod) || ('错误码 ' + code)));
  return asList(asMap(mod.data).v_playlist || asMap(mod.data).v_playlists);
}

async function resolveOwnedDirId(tid) {
  const list = await fetchOwnedPlaylistsRaw();
  for (let i = 0; i < list.length; i++) {
    const item = asMap(list[i]);
    const itemTid = toInt(item.tid !== undefined ? item.tid : item.id, 0);
    const dirId = toInt(item.dirId !== undefined ? item.dirId : item.dirid, 0);
    if (itemTid === tid && dirId > 0 && dirId < 200) return dirId;
  }
  throw new Error('未找到可管理的自建歌单，可能不是本人创建或已删除');
}

function checkPlaylistWriteResult(mod, what) {
  const code = toInt(mod.code, 0);
  if (code === 1000) throw new Error(what + '失败：请先登录 QQ 音乐账号');
  if (code !== 0) throw new Error(what + '失败：' + (moduleMessage(mod) || ('错误码 ' + code)));
  const d = asMap(mod.data);
  if (d.retCode !== undefined && toInt(d.retCode, 0) !== 0) {
    throw new Error(what + '失败：' + (toStr(d.errMsg || d.msg) || ('错误码 ' + toInt(d.retCode, -1))));
  }
  return d;
}

async function playlistTracks(params) {
  requireLoginCookie('管理歌单歌曲');
  const p = asMap(params);
  const pid = toInt(p.pid, 0);
  const add = p.add === true || p.add === 1 || p.add === '1' || p.add === 'true';
  const ids = [];
  const rawIds = asList(p.ids);
  for (let i = 0; i < rawIds.length; i++) {
    const id = toInt(rawIds[i], 0);
    if (id > 0) ids.push(id);
  }
  if (pid <= 0) throw new Error('歌单 ID 无效');
  if (!ids.length) return { ok: true };
  const dirId = await resolveOwnedDirId(pid);
  const payload = {
    comm: makeWebComm(),
    req_0: {
      module: 'music.musicasset.PlaylistDetailWrite',
      method: add ? 'AddSonglist' : 'DelSonglist',
      param: {
        dirId: dirId,
        tid: pid,
        bFmtUtf8: true,
        v_songInfo: ids.map(function (id) { return { songId: id, songType: 0 }; }),
      },
    },
  };
  const j = await musicu(payload, { what: add ? '添加歌曲到歌单' : '从歌单移除歌曲' });
  const mod = asMap(j.req_0);
  const code = toInt(mod.code, toInt(j.code, 0));
  if (code === 1000) throw new Error((add ? '添加歌曲失败' : '移除歌曲失败') + '：请先登录 QQ 音乐账号');
  if (code !== 0) throw new Error((add ? '添加歌曲失败' : '移除歌曲失败') + '：' + (moduleMessage(mod) || ('错误码 ' + code)));
  const d = asMap(mod.data);
  if (d.retCode !== undefined && toInt(d.retCode, 0) !== 0) {
    throw new Error((add ? '添加歌曲失败' : '移除歌曲失败') + '：' + (toStr(d.errMsg || d.msg) || ('错误码 ' + toInt(d.retCode, -1))));
  }
  hostLog('playlist.tracks pid=' + pid + ' dirId=' + dirId + ' add=' + add + ' count=' + ids.length + ' ok');
  return { ok: true };
}

async function playlistCreate(params) {
  requireLoginCookie('创建歌单');
  const p = asMap(params);
  const name = cleanText(toStr(p.name));
  if (!name) throw new Error('歌单名称不能为空');
  if (name.length > 20) throw new Error('歌单名称不能超过 20 个字');
  const payload = {
    comm: makeWebComm(),
    req_0: {
      module: 'music.musicasset.PlaylistBaseWrite',
      method: 'AddPlaylist',
      param: { dirName: name },
    },
  };
  const j = await musicu(payload, { what: '创建歌单' });
  const mod = asMap(j.req_0);
  const d = checkPlaylistWriteResult(mod, '创建歌单');
  const result = asMap(d.result && Object.keys(asMap(d.result)).length ? d.result : d);
  const tid = toInt(result.tid !== undefined ? result.tid : (result.dirId !== undefined ? result.dirId : result.dirid), 0);
  if (tid <= 0) throw new Error('创建歌单失败：接口未返回歌单 ID');
  hostLog('playlist.create tid=' + tid + ' ok');
  return tid;
}

async function playlistUpdate(params) {
  requireLoginCookie('编辑歌单');
  const p = asMap(params);
  const tid = toInt(p.id, 0);
  if (tid <= 0) throw new Error('歌单 ID 无效');
  const hasName = p.name !== undefined && p.name !== null;
  const hasDesc = p.description !== undefined && p.description !== null;
  if (!hasName && !hasDesc) return { ok: true };
  const newName = hasName ? cleanText(toStr(p.name)) : '';
  if (hasName && (!newName || newName.length > 20)) throw new Error('歌单名称需为 1 到 20 个字');
  const newDesc = hasDesc ? cleanText(toStr(p.description)) : '';
  if (hasDesc && newDesc.length > 200) throw new Error('歌单简介不能超过 200 个字');
  const dirId = await resolveOwnedDirId(tid);
  // 读取原值并按 mask 95 原样回传，避免改名/改简介覆盖封面、标签和公开状态。
  const readPayload = {
    comm: makeWebComm(),
    req_0: {
      module: 'music.srfDissInfo.aiDissInfo',
      method: 'uniform_get_Dissinfo',
      param: { dirid: dirId, optype: 3, tag: 1, userinfo: 0, pic_dpi: 300 },
    },
  };
  const rj = await musicu(readPayload, { what: '读取歌单资料' });
  const rmod = asMap(rj.req_0);
  if (toInt(rmod.code, 0) !== 0) throw new Error('读取歌单资料失败：' + (moduleMessage(rmod) || ('错误码 ' + toInt(rmod.code, -1))));
  const info = asMap(asMap(rmod.data).dirinfo);
  if (!Object.keys(info).length) throw new Error('读取歌单资料失败：歌单不存在或无权编辑');
  const tagIds = [];
  const tagList = asList(info.tag);
  for (let i = 0; i < tagList.length; i++) {
    const t = asMap(tagList[i]);
    const tagId = toInt(t.id, 0);
    if (tagId > 0) tagIds.push(tagId);
  }
  const dirShow = toInt(info.dir_show !== undefined ? info.dir_show : 1, 1);
  const editPayload = {
    comm: makeWebComm(),
    req_0: {
      module: 'music.musicasset.PlaylistBaseWrite',
      method: 'EditPlaylist',
      param: {
        dirId: dirId,
        mask: 95,
        dirNewName: hasName ? newName : toStr(info.title),
        dirNewDesc: hasDesc ? newDesc : toStr(info.desc),
        dirNewPicUrl: toStr(info.picurl),
        dirNewPicUrl2: toStr(info.picurl2),
        dirNewtaglist: tagIds.join(','),
        dirShow: dirShow === 2 ? 2 : 1,
      },
    },
  };
  const j = await musicu(editPayload, { what: '编辑歌单' });
  checkPlaylistWriteResult(asMap(j.req_0), '编辑歌单');
  hostLog('playlist.update tid=' + tid + ' dirId=' + dirId + ' ok');
  return { ok: true };
}

async function playlistDelete(params) {
  requireLoginCookie('删除歌单');
  const p = asMap(params);
  const tid = toInt(p.id, 0);
  if (tid <= 0) throw new Error('歌单 ID 无效');
  const dirId = await resolveOwnedDirId(tid);
  const payload = {
    comm: makeWebComm(),
    req_0: {
      module: 'music.musicasset.PlaylistBaseWrite',
      method: 'DelPlaylist',
      param: { dirId: dirId },
    },
  };
  const j = await musicu(payload, { what: '删除歌单' });
  checkPlaylistWriteResult(asMap(j.req_0), '删除歌单');
  hostLog('playlist.delete tid=' + tid + ' dirId=' + dirId + ' ok');
  return { ok: true };
}

async function qqOwnEncryptUin(what) {
  const jar = cookieJar;
  let euin = toStr(jar.euin || jar.psrf_qqunionid || jar.encryptUin || jar.encrypt_uin);
  if (euin) return euin;
  let r;
  try {
    r = await qqRequestUserInfo(jar);
  } catch (e) {
    throw new Error(what + '失败：' + msgOf(e));
  }
  if (!r || !r.ok) {
    if (r && r.invalid) throw new Error(what + '失败：登录已失效，请重新登录 QQ 音乐账号');
    throw new Error(what + '失败：' + ((r && r.message) || '登录状态校验失败'));
  }
  euin = toStr(qqExtractFields(r.data).euin || euin);
  if (!euin) throw new Error(what + '失败：无法获取账号加密标识，请重新登录 QQ 音乐账号');
  return euin;
}

async function playlistSubscribe(params) {
  requireLoginCookie('收藏歌单');
  const p = asMap(params);
  const tid = toInt(p.id, 0);
  if (tid <= 0) throw new Error('歌单 ID 无效');
  const subscribe = toInt(p.t, 0) === 1 || p.t === true;
  // PlaylistFavWrite 需要加密 uin 与 v_playlistId 数组，仅传 tid 会被服务端忽略。
  const euin = await qqOwnEncryptUin(subscribe ? '收藏歌单' : '取消收藏歌单');
  const payload = {
    comm: makeWebComm(),
    req_0: {
      module: 'music.musicasset.PlaylistFavWrite',
      method: subscribe ? 'FavPlaylist' : 'CancelFavPlaylist',
      param: { uin: euin, v_playlistId: [tid] },
    },
  };
  const j = await musicu(payload, { what: subscribe ? '收藏歌单' : '取消收藏歌单' });
  checkPlaylistWriteResult(asMap(j.req_0), subscribe ? '收藏歌单' : '取消收藏歌单');
  hostLog('playlist.subscribe tid=' + tid + ' subscribe=' + subscribe + ' ok');
  return { ok: true };
}

async function likeSet(params) {
  requireLoginCookie('收藏歌曲');
  const p = asMap(params);
  const id = toInt(p.id, 0);
  if (id <= 0) throw new Error('歌曲 ID 无效');
  const liked = p.like === true || p.like === 1 || p.like === '1' || p.like === 'true';
  let raw;
  try {
    raw = await getTrackRaw(id);
  } catch (e) {
    throw new Error('收藏歌曲失败：未找到歌曲信息（' + msgOf(e) + '）');
  }
  const mid = toStr(raw.mid || raw.songmid || raw.songMid);
  if (!mid) throw new Error('收藏歌曲失败：歌曲缺少 mid');
  // 先读当前红心状态，状态一致时不重复写。
  const readPayload = {
    comm: makeWebComm(),
    req_0: {
      module: 'music.musicasset.SongFavRead',
      method: 'IsSongFanByMid',
      param: { v_songMid: [mid] },
    },
  };
  const rj = await musicu(readPayload, { what: '读取收藏状态' });
  const rmod = asMap(rj.req_0);
  if (toInt(rmod.code, toInt(rj.code, 0)) === 0) {
    const fan = asMap(asMap(rmod.data).m_fan);
    if (typeof fan[mid] === 'boolean' && fan[mid] === liked) {
      hostLog('like.set id=' + id + ' unchanged=' + liked);
      return { ok: true };
    }
  }
  const payload = {
    comm: makeWebComm(),
    req_0: {
      module: 'music.musicasset.PlaylistDetailWrite',
      method: liked ? 'AddSonglist' : 'DelSonglist',
      param: { dirId: 201, tid: 0, bFmtUtf8: true, v_songInfo: [{ songId: id, songType: 0 }] },
    },
  };
  const j = await musicu(payload, { what: liked ? '收藏歌曲' : '取消收藏歌曲' });
  const mod = asMap(j.req_0);
  const code = toInt(mod.code, toInt(j.code, 0));
  if (code === 1000) throw new Error((liked ? '收藏歌曲失败' : '取消收藏歌曲失败') + '：请先登录 QQ 音乐账号');
  if (code !== 0) throw new Error((liked ? '收藏歌曲失败' : '取消收藏歌曲失败') + '：' + (moduleMessage(mod) || ('错误码 ' + code)));
  const d = asMap(mod.data);
  if (d.retCode !== undefined && toInt(d.retCode, 0) !== 0) {
    throw new Error((liked ? '收藏歌曲失败' : '取消收藏歌曲失败') + '：' + (toStr(d.errMsg || d.msg) || ('错误码 ' + toInt(d.retCode, -1))));
  }
  hostLog('like.set id=' + id + ' mid=' + mid + ' liked=' + liked + ' ok');
  return { ok: true };
}

async function playlistReorder(params) {
  const p = asMap(params);
  const pid = toInt(p.pid, 0);
  const ids = asList(p.ids);
  if (pid <= 0 || !ids.length) throw new Error('歌单或歌曲列表无效');
  throw new Error('QQ 音乐网页接口暂不支持在线调整歌单歌曲顺序，请到 QQ 音乐客户端调整');
}

// ---------------------------------------------------------------------------
// MV
// ---------------------------------------------------------------------------

function pickMvUrl(entry) {
  const m = asMap(entry);
  const candidates = [];
  const lists = [asList(m.freeflow_url), asList(m.url)];
  for (let i = 0; i < lists.length; i++) {
    for (let k = 0; k < lists[i].length; k++) {
      const u = fixUrl(lists[i][k]);
      if (/^https?:\/\//i.test(u)) candidates.push(u);
    }
  }
  const valid = fixUrl(m.validUrl);
  if (/^https?:\/\//i.test(valid)) candidates.push(valid);
  for (let i = candidates.length - 1; i >= 0; i--) {
    if (/^https:\/\//i.test(candidates[i]) && /\.(mp4|m4v|mov|flv)(\?|$)/i.test(candidates[i])) return candidates[i];
  }
  for (let i = candidates.length - 1; i >= 0; i--) {
    if (/\.(mp4|m4v|mov|flv)(\?|$)/i.test(candidates[i])) return candidates[i];
  }
  for (let i = candidates.length - 1; i >= 0; i--) {
    if (/^https:\/\//i.test(candidates[i])) return candidates[i];
  }
  return candidates.length ? candidates[candidates.length - 1] : '';
}

async function mvDetail(params) {
  const p = asMap(params);
  const id = toInt(p.id, 0);
  if (id <= 0) throw new Error('MV ID 无效');
  const vid = toStr(mvVidCache[id]);
  if (!vid) {
    throw new Error('MV 信息已过期，请重新打开歌曲详情页后再试');
  }
  const infoPayload = {
    comm: makeComm(),
    req_0: {
      module: 'video.VideoDataServer',
      method: 'get_video_info_batch',
      param: {
        vidlist: [vid],
        required: ['vid', 'name', 'desc', 'cover_pic', 'duration', 'playcnt', 'pubdate', 'singers'],
      },
    },
  };
  const urlPayload = {
    comm: makeComm(),
    req_0: {
      module: 'music.stream.MvUrlProxy',
      method: 'GetMvUrls',
      param: {
        vids: [vid],
        request_type: 10003,
        guid: '00000000000000000000000000000000',
      },
    },
  };
  const j = await musicu({
    comm: makeComm(),
    req_0: urlPayload.req_0,
    req_1: infoPayload.req_0,
  }, { what: '获取 MV 信息' });
  const urlMod = asMap(j.req_0);
  const infoMod = asMap(j.req_1);
  const urlData = asMap(asMap(urlMod.data)[vid]);
  const info = asMap(asMap(asMap(infoMod.data)[vid]));
  const mp4 = asList(urlData.mp4);
  let url = '';
  const urls = {};
  let bestType = -1;
  for (let i = 0; i < mp4.length; i++) {
    const entry = asMap(mp4[i]);
    const u = pickMvUrl(entry);
    if (!u) continue;
    const ft = toInt(entry.filetype, 0);
    urls[String(ft)] = u;
    if (ft >= bestType) {
      bestType = ft;
      url = u;
    }
  }
  if (!url) {
    const msg = moduleMessage(urlMod) || moduleMessage(infoMod);
    if (/会员|付费|版权|vip/i.test(msg)) throw new Error('该 MV 受版权或会员限制，暂无法播放');
    throw new Error('该歌曲暂无可用 MV' + (msg ? '（' + msg + '）' : ''));
  }
  const singers = asList(info.singers);
  const singerNames = [];
  let artistId = 0;
  for (let i = 0; i < singers.length; i++) {
    const ss = asMap(singers[i]);
    const sn = cleanText(toStr(ss.name));
    if (sn) singerNames.push(sn);
    if (!artistId) artistId = toInt(ss.id, 0);
  }
  const duration = toInt(info.duration, 0);
  const title = cleanText(toStr(info.name || info.title || asMap(info.vi).name, 'MV'));
  hostLog('mv.detail id=' + id + ' vid=' + vid + ' ok type=' + bestType);
  return {
    id: id,
    name: title || 'MV',
    artistName: singerNames.join(' / '),
    artistId: artistId,
    coverUrl: fixUrl(info.cover_pic || info.cover || info.picurl),
    durationMs: duration > 0 ? duration * 1000 : 0,
    playCount: toInt(info.playcnt, 0),
    publishTime: toStr(info.pubdate || info.pubdate_str),
    url: url,
    urls: urls,
    headers: { 'User-Agent': UA, 'Referer': REFERER },
  };
}

// ---------------------------------------------------------------------------
// 扫码登录（微信扫码 / QQ 扫码登录 QQ 音乐；二维码内容均可直接编码渲染）
// ---------------------------------------------------------------------------

function qrChannelList() {
  const out = [];
  for (let i = 0; i < QR_CHANNEL_DEFS.length; i++) {
    out.push({ id: QR_CHANNEL_DEFS[i].id, label: QR_CHANNEL_DEFS[i].label });
  }
  return out;
}
function normalizeQrChannel(raw) {
  if (raw === undefined || raw === null) return QR_CHANNEL_WECHAT;
  const s = toStr(raw);
  if (!s) return QR_CHANNEL_WECHAT;
  if (s === QR_CHANNEL_WECHAT || s === QR_CHANNEL_QQ) return s;
  throw new Error('不支持的扫码通道：' + s + '，请使用 wechat 或 qq');
}
let qrSessionSeq = 0;
function qrSessionKey(prefix) {
  qrSessionSeq++;
  return prefix + '_' + Date.now().toString(36) + '_' + qrSessionSeq.toString(36) + Math.floor(Math.random() * 1e6).toString(36);
}
function qrRandomHex32() {
  let out = '';
  while (out.length < 32) out += Math.floor(Math.random() * 0x100000000).toString(16);
  return out.slice(0, 32);
}
function responseHeaderValue(resp, name) {
  const target = toStr(name).toLowerCase();
  const h = asMap(resp && resp.headers);
  const keys = Object.keys(h);
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].toLowerCase() === target) return toStr(h[keys[i]]);
  }
  return '';
}
function parseSetCookiePairs(header) {
  const out = {};
  const s = toStr(header);
  if (!s) return out;
  const re = /(?:^|,)\s*([A-Za-z0-9_\-]+)=([^;,]+)/g;
  let m;
  while ((m = re.exec(s))) {
    const name = sanitizeCookieName(m[1]);
    const value = sanitizeCookieValue(m[2]);
    if (name && value) out[name] = value;
  }
  return out;
}
function qqNormalizeNumericId(v) {
  let s = toStr(v);
  if (/^o\d+$/i.test(s)) s = s.slice(1);
  return s.replace(/\D/g, '').replace(/^0+/, '');
}
function extractQqAuthCode(redirectUri) {
  const s = toStr(redirectUri);
  if (!s) return '';
  const m = /[?&]code=([^&#]+)/.exec(s);
  if (!m || !m[1]) return '';
  try {
    return decodeURIComponent(m[1]);
  } catch (_e) {
    return m[1];
  }
}
function extractWechatUuid(html) {
  const s = toStr(html);
  if (!s) return '';
  // 页面里还有 `uuid="+G+..."` 之类的 JS 拼接片段，必须优先匹配真正的二维码/轮询链接。
  const patterns = [
    /connect\/qrcode\/([A-Za-z0-9_+/=\-]{8,64})/,
    /connect\/l\/qrconnect\?uuid=([A-Za-z0-9_+/=\-]{8,64})/,
    /[?&]uuid=([A-Za-z0-9_+/=\-]{8,64})/,
  ];
  for (let i = 0; i < patterns.length; i++) {
    const m = patterns[i].exec(s);
    if (m && m[1]) return m[1];
  }
  return '';
}

async function qqConnectPostJson(url, payload, opts) {
  const o = asMap(opts);
  const headers = buildHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Accept': 'application/json, text/plain, */*',
    'Origin': 'https://graph.qq.com',
    'Referer': QQ_CONNECT_REFERER,
    'x-connect-uuid': toStr(o.connectUuid),
    'x-connect-locale': '2052',
  }, '');
  const resp = await requestWithRetry({
    url: url,
    method: 'POST',
    headers: headers,
    body: JSON.stringify(payload),
  });
  const status = responseStatus(resp);
  if (status >= 400) {
    throw new Error((toStr(o.what, 'QQ 扫码登录')) + '失败（HTTP ' + status + '）');
  }
  return { resp: resp, json: parseJsonResponse(resp, toStr(o.what, 'QQ 扫码登录')) };
}

async function qqConnectCreateQr() {
  const connectUuid = qrRandomHex32();
  const payload = {
    appid: QQ_CONNECT_APP_ID,
    redirect_uri: QQ_CONNECT_REDIRECT_URI,
    scope: 'get_user_info,get_app_friends',
    response_type: 'code',
    state: 'state',
  };
  let last = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await qqConnectPostJson(QQ_CONNECT_QR_CREATE_URL, payload, {
      what: '获取 QQ 扫码二维码',
      connectUuid: connectUuid,
    });
    const j = asMap(res.json);
    const code = toInt(j.code, 0);
    if (code === 0) {
      const d = asMap(j.data);
      const qrUrl = toStr(d.qrUrl || d.qr_url || d.url);
      const qrToken = toStr(d.qrToken || d.qr_token || d.token);
      if (!qrUrl || !qrToken) {
        throw new Error('获取 QQ 扫码二维码失败：接口未返回二维码内容');
      }
      hostLog('qr.create channel=qq code=0');
      return {
        qrUrl: qrUrl,
        qrToken: qrToken,
        context: toStr(j.__context__ || j.context),
        connectUuid: connectUuid,
      };
    }
    last = { code: code, message: toStr(j.message || j.msg) };
    if (code === 49001 && attempt === 0) {
      await searchWait(200);
      continue;
    }
    break;
  }
  const detail = last && last.message ? '：' + last.message : (last ? '（错误码 ' + last.code + '）' : '');
  throw new Error('获取 QQ 扫码二维码失败' + detail);
}

async function qqConnectPollState(sess) {
  let last = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await qqConnectPostJson(QQ_CONNECT_QR_POLL_URL, {
      qr_token: sess.qrToken,
      __context__: sess.context,
    }, {
      what: '查询 QQ 扫码状态',
      connectUuid: sess.connectUuid,
    });
    const j = asMap(res.json);
    const nextContext = toStr(j.__context__ || j.context);
    if (nextContext) sess.context = nextContext;
    const code = toInt(j.code, 0);
    if (code === 0) return { code: 0, message: '', json: j };
    last = { code: code, message: toStr(j.message || j.msg) };
    if (code === 49001 && attempt === 0) {
      await searchWait(200);
      continue;
    }
    return { code: code, message: last.message, json: j };
  }
  return { code: last ? last.code : -1, message: last ? last.message : '', json: {} };
}

async function authQrCreate(params) {
  const p = asMap(params);
  const channel = normalizeQrChannel(p.channel);
  const now = Date.now();
  let key = '';
  let url = '';
  if (channel === QR_CHANNEL_QQ) {
    const created = await qqConnectCreateQr();
    key = qrSessionKey('qq');
    qrSessions[key] = {
      channel: QR_CHANNEL_QQ,
      createdAt: now,
      status: 'waiting',
      qrToken: created.qrToken,
      context: created.context,
      qrUrl: created.qrUrl,
      connectUuid: created.connectUuid,
    };
    url = created.qrUrl;
    hostLog('qr.create ok channel=qq ttl=' + Math.round(QQ_QR_TTL_MS / 1000));
  } else {
    const connectUrl = WECHAT_QR_CONNECT_URL + '?' + buildQuery({
      appid: WECHAT_APP_ID,
      redirect_uri: 'https://y.qq.com/portal/wx_redirect.html?login_type=2&surl=https://y.qq.com/',
      response_type: 'code',
      scope: 'snsapi_login',
      state: 'qqmusic_plugin',
    });
    const html = await httpGetText(connectUrl, {
      headers: { Referer: 'https://y.qq.com/' },
      what: '获取登录二维码',
    });
    const uuid = extractWechatUuid(html);
    if (!uuid) throw new Error('获取登录二维码失败：微信登录页未返回 uuid');
    key = qrSessionKey('wx');
    qrSessions[key] = { channel: QR_CHANNEL_WECHAT, uuid: uuid, createdAt: now, status: 'waiting' };
    url = 'https://open.weixin.qq.com/connect/confirm?uuid=' + uuid;
    hostLog('qr.create ok channel=wechat ttl=' + Math.round(WECHAT_QR_TTL_MS / 1000));
  }
  // 清理过期会话，避免内存中无限累积。
  const keys = Object.keys(qrSessions);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const s = asMap(qrSessions[k]);
    const ttl = s.channel === QR_CHANNEL_QQ ? QQ_QR_TTL_MS : WECHAT_QR_TTL_MS;
    if (now - toInt(s.createdAt, 0) > ttl * 2) delete qrSessions[k];
  }
  return {
    key: key,
    url: url,
    hint: QR_CHANNEL_HINTS[channel],
    channel: channel,
    channels: qrChannelList(),
  };
}

async function exchangeWechatCode(code) {
  const payload = {
    comm: makeWebComm({ tmeLoginType: 1 }),
    req_0: {
      module: 'music.login.LoginServer',
      method: 'Login',
      param: { code: code, strAppid: WECHAT_APP_ID },
    },
  };
  hostLog('qr.login exchanging wechat code, length=' + toStr(code).length);
  const j = await musicu(payload, { what: '扫码登录' });
  const mod = asMap(j.req_0);
  const topCode = toInt(j.code, 0);
  const modCode = toInt(mod.code, topCode);
  if (modCode === 1000) throw new Error('扫码登录失败：登录凭证已过期，请刷新二维码');
  if (modCode !== 0) throw new Error('扫码登录失败：' + (moduleMessage(mod) || ('错误码 ' + modCode)));
  const d = asMap(mod.data);
  const musickey = toStr(d.musickey || d.authst || d.qqmusic_key || d.musicKey);
  if (!musickey) throw new Error('扫码登录失败：接口未返回登录凭证');
  let uid = toStr(d.musicid !== undefined ? d.musicid : (d.str_musicid !== undefined ? d.str_musicid : d.uin));
  if (/^o\d+$/i.test(uid)) uid = uid.slice(1);
  uid = uid.replace(/\D/g, '');
  const newJar = {
    qm_keyst: musickey,
    qqmusic_key: musickey,
    musickey: musickey,
    uin: uid || '0',
    qqmusic_uin: uid || '0',
    tmeLoginType: toStr(d.loginType !== undefined ? d.loginType : 1, '1'),
    psrf_musickey_createtime: String(Math.floor(Date.now() / 1000)),
  };
  const copyFields = ['psrf_access_token_expiresAt', 'wxopenid', 'wxunionid', 'psrf_qqunionid', 'psrf_qqopenid'];
  for (let i = 0; i < copyFields.length; i++) {
    const v = toStr(d[copyFields[i]]);
    if (v) newJar[copyFields[i]] = v;
  }
  if (toStr(d.encryptUin)) newJar.psrf_qqunionid = toStr(d.encryptUin);
  const r = await fetchAccountByCookie(newJar);
  if (!r.ok) throw new Error(r.message || '扫码登录失败：登录态校验未通过');
  // 校验成功后才替换并落盘，避免无效凭证写入 state.json。
  cookieJar = parseCookieText(cookieHeaderFromJar(newJar));
  account = normalizeAccount(r.account);
  if (account.userId > 0 && !account.avatarUrl) account.avatarUrl = qlogoAvatar(account.userId);
  saveState();
  hostLog('qr.login authorized channel=wechat uid=' + account.userId);
  return account;
}

async function exchangeQqCode(code) {
  const authCode = toStr(code);
  if (!authCode) throw new Error('QQ 扫码登录失败：未获取到授权码，请刷新二维码重试');
  const payload = {
    comm: { g_tk: 5381, platform: 'yqq', ct: 24, cv: 0 },
    req: {
      module: 'QQConnectLogin.LoginServer',
      method: 'QQLogin',
      param: { code: authCode },
    },
  };
  hostLog('qr.login exchanging qq code, length=' + authCode.length);
  const resp = await requestWithRetry({
    url: MUSICU_URL,
    method: 'POST',
    headers: buildHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Origin': 'https://y.qq.com',
    }, ''),
    body: JSON.stringify(payload),
  });
  const status = responseStatus(resp);
  if (status >= 400) throw new Error('QQ 扫码登录失败（HTTP ' + status + '）');
  const j = parseJsonResponse(resp, 'QQ 扫码登录');
  const topCode = toInt(j.code, 0);
  const mod = asMap(j.req || j.req_0);
  const modCodeRaw = mod.code !== undefined && mod.code !== null ? toInt(mod.code, topCode) : topCode;
  if (modCodeRaw === 1000) {
    throw new Error('QQ 扫码登录失败：登录凭证已过期或无效，请刷新二维码重试');
  }
  if (topCode !== 0 || modCodeRaw !== 0) {
    const detail = moduleMessage(mod, '') || toStr(j.message || j.msg) || ('错误码 ' + (modCodeRaw || topCode));
    throw new Error('QQ 扫码登录失败：' + detail);
  }
  const d = asMap(mod.data);
  const respCookies = parseSetCookiePairs(responseHeaderValue(resp, 'set-cookie'));
  const dataKey = toStr(d.musickey || d.music_key || d.qqmusic_key || d.qm_keyst || d.authst || d.strMusicKey);
  const cookieKey = toStr(respCookies.qm_keyst || respCookies.qqmusic_key || respCookies.musickey);
  const musickey = dataKey || cookieKey;
  if (!musickey) throw new Error('QQ 扫码登录失败：接口未返回登录凭证');
  const dataUid = qqNormalizeNumericId(
    d.musicid !== undefined ? d.musicid
      : (d.str_musicid !== undefined ? d.str_musicid
        : (d.userid !== undefined ? d.userid : d.uin)),
  );
  const cookieUid = qqNormalizeNumericId(
    respCookies.uin || respCookies.qqmusic_uin || respCookies.p_uin || respCookies.luin || respCookies.ptui_loginuin,
  );
  const uid = dataUid || cookieUid;
  if (!uid) throw new Error('QQ 扫码登录失败：接口未返回账号信息');
  const nowSec = String(Math.floor(Date.now() / 1000));
  const newJar = {};
  const ckNames = Object.keys(respCookies);
  for (let i = 0; i < ckNames.length; i++) {
    const ckName = sanitizeCookieName(ckNames[i]);
    const ckValue = sanitizeCookieValue(respCookies[ckNames[i]]);
    if (ckName && ckValue && keepCookie(ckName)) newJar[ckName] = ckValue;
  }
  newJar.qm_keyst = musickey;
  newJar.qqmusic_key = musickey;
  newJar.musickey = musickey;
  newJar.uin = uid;
  newJar.qqmusic_uin = uid;
  const loginTypeRaw = d.loginType !== undefined && d.loginType !== null ? toInt(d.loginType, 1) : 1;
  newJar.tmeLoginType = String(loginTypeRaw > 0 ? loginTypeRaw : 1);
  const createTime = toInt(d.musickeyCreateTime || d.musickey_createtime, 0);
  newJar.psrf_musickey_createtime = String(createTime > 0 ? createTime : nowSec);
  const dataOpenid = toStr(d.openid || d.openId || d.strOpenid || respCookies.psrf_qqopenid || respCookies.openid);
  if (dataOpenid) newJar.psrf_qqopenid = dataOpenid;
  const dataUnionid = toStr(d.encryptUin || d.encrypt_uin || d.unionid || d.unionId || d.strUnionid || respCookies.psrf_qqunionid);
  if (dataUnionid) {
    newJar.psrf_qqunionid = dataUnionid;
    if (toStr(d.encryptUin || d.encrypt_uin)) newJar.euin = toStr(d.encryptUin || d.encrypt_uin);
  }
  const dataAccessToken = toStr(d.access_token || d.accessToken);
  if (dataAccessToken) newJar.psrf_qqaccess_token = dataAccessToken;
  const dataRefreshToken = toStr(d.refresh_token || d.refreshToken);
  if (dataRefreshToken) newJar.psrf_qqrefresh_token = dataRefreshToken;
  const accessExpires = toStr(d.expired_at || d.expiredAt || d.psrf_access_token_expiresAt);
  if (accessExpires) newJar.psrf_access_token_expiresAt = accessExpires;
  const r = await fetchAccountByCookie(newJar);
  if (!r.ok) throw new Error(r.message || 'QQ 扫码登录失败：登录态校验未通过');
  // 校验成功后才替换并落盘，避免无效凭证写入 state.json。
  cookieJar = parseCookieText(cookieHeaderFromJar(newJar));
  account = normalizeAccount(r.account);
  if (account.userId > 0 && !account.avatarUrl) account.avatarUrl = qlogoAvatar(account.userId);
  saveState();
  hostLog('qr.login authorized channel=qq uid=' + account.userId);
  return account;
}

async function pollWechatQr(key, sess) {
  const url = WECHAT_QR_POLL_URL + '?' + buildQuery({ uuid: sess.uuid, _: Date.now() });
  let text = '';
  try {
    text = await httpGetText(url, {
      headers: { Referer: 'https://open.weixin.qq.com/' },
      what: '查询扫码状态',
    });
  } catch (e) {
    hostLog('qr.poll network error channel=wechat: ' + msgOf(e));
    return { status: 'waiting', message: '网络异常，正在等待扫码结果，请稍后重试' };
  }
  const mCode = /wx_errcode\s*=\s*(\d+)/.exec(text);
  const errcode = mCode ? toInt(mCode[1], 408) : 408;
  const mCodeVal = /wx_code\s*=\s*['"]([^'"]*)['"]/.exec(text);
  const wxCode = mCodeVal ? mCodeVal[1] : '';
  if (errcode === 405 && wxCode) {
    try {
      const acc = await exchangeWechatCode(wxCode);
      delete qrSessions[key];
      return { status: 'authorized', message: '登录成功', account: acc };
    } catch (e) {
      hostLog('qr.poll authorized but exchange failed channel=wechat: ' + msgOf(e));
      return { status: 'failed', message: msgOf(e) };
    }
  }
  if (errcode === 404) {
    sess.status = 'scanned';
    return { status: 'scanned', message: '已扫描，请在手机上确认登录' };
  }
  if (errcode === 403 || errcode === 402 || errcode === 500) {
    delete qrSessions[key];
    return { status: 'expired', message: '二维码已失效，请重新生成' };
  }
  sess.status = 'waiting';
  return { status: 'waiting', message: '请使用微信扫码登录 QQ 音乐' };
}

async function pollQqQr(key, sess) {
  let res;
  try {
    res = await qqConnectPollState(sess);
  } catch (e) {
    hostLog('qr.poll network error channel=qq: ' + msgOf(e));
    return { status: 'failed', message: '查询 QQ 扫码状态失败：网络异常，请稍后重试' };
  }
  if (res.code !== 0) {
    hostLog('qr.poll qq api error code=' + toInt(res.code, 0));
    if (res.code === 41001) {
      delete qrSessions[key];
      return { status: 'expired', message: '二维码已失效，请重新生成' };
    }
    if (res.code === 44001) {
      delete qrSessions[key];
      return { status: 'failed', message: 'QQ 扫码登录触发风控拦截，请稍后重试或刷新二维码' };
    }
    if (res.code === 49001) {
      return { status: 'failed', message: 'QQ 扫码服务繁忙，请稍后重试' };
    }
    return { status: 'failed', message: '查询 QQ 扫码状态失败：' + (res.message || ('错误码 ' + res.code)) };
  }
  const d = asMap(res.json && res.json.data);
  const st = toStr(d.status).toUpperCase();
  if (st === 'QR_WAITING') {
    sess.status = 'waiting';
    return { status: 'waiting', message: '请使用 QQ 扫码登录 QQ 音乐' };
  }
  if (st === 'QR_SCANNED') {
    sess.status = 'scanned';
    return { status: 'scanned', message: '已扫描，请在手机上确认登录' };
  }
  if (st === 'QR_EXPIRED') {
    delete qrSessions[key];
    return { status: 'expired', message: '二维码已过期，请重新生成' };
  }
  if (st === 'QR_CANCELED' || st === 'QR_CANCELLED') {
    delete qrSessions[key];
    return { status: 'failed', message: '已在手机上取消登录，请重新生成二维码' };
  }
  if (/REJECT|DENY|DENIED|REFUSE/.test(st)) {
    delete qrSessions[key];
    return { status: 'failed', message: 'QQ 登录请求已被拒绝，请重新生成二维码' };
  }
  if (st === 'QR_CONFIRMED') {
    const redirectUri = toStr(d.redirectUri || d.redirect_uri);
    const authCode = extractQqAuthCode(redirectUri);
    delete qrSessions[key];
    if (!authCode) {
      hostLog('qr.poll qq confirmed without auth code');
      return { status: 'failed', message: 'QQ 扫码登录失败：未获取到授权码，请刷新二维码重试' };
    }
    try {
      const acc = await exchangeQqCode(authCode);
      return { status: 'authorized', message: '登录成功', account: acc };
    } catch (e) {
      hostLog('qr.poll qq exchange failed: ' + msgOf(e));
      return { status: 'failed', message: msgOf(e) };
    }
  }
  hostLog('qr.poll qq unknown status=' + st.slice(0, 40));
  return { status: 'failed', message: 'QQ 扫码状态异常，请刷新二维码重试' };
}

async function authQrPoll(params) {
  const p = asMap(params);
  const key = toStr(p.key);
  const sess = key ? qrSessions[key] : null;
  if (!sess) return { status: 'expired', message: '二维码已失效，请重新生成' };
  const channel = sess.channel === QR_CHANNEL_QQ ? QR_CHANNEL_QQ : QR_CHANNEL_WECHAT;
  if (p.channel !== undefined && p.channel !== null && toStr(p.channel) !== '') {
    const requested = toStr(p.channel);
    if (requested !== channel) {
      return { status: 'failed', message: '二维码会话与当前扫码通道不匹配，请重新生成二维码' };
    }
  }
  const ttl = channel === QR_CHANNEL_QQ ? QQ_QR_TTL_MS : WECHAT_QR_TTL_MS;
  if (Date.now() - toInt(sess.createdAt, 0) > ttl) {
    delete qrSessions[key];
    return { status: 'expired', message: '二维码已过期，请重新生成' };
  }
  if (channel === QR_CHANNEL_QQ) return await pollQqQr(key, sess);
  return await pollWechatQr(key, sess);
}

// ---------------------------------------------------------------------------
// 账号资料 / 等级 / 最近在听（公开接口，登录态复用当前 Cookie）
// ---------------------------------------------------------------------------

// 省 / 市编码由 6 位行政区划代码表示，宿主按前 2 位 / 前 4 位显示名称。
// 这里同时内置宿主 region_codes.dart 的 31 个省级与 342 个地级编码，接口返回名称时转成编码。
const REGION_PROVINCE_DATA = '11:北京市|12:天津市|13:河北省|14:山西省|15:内蒙古自治区|21:辽宁省|22:吉林省|23:黑龙江省|31:上海市|32:江苏省|33:浙江省|34:安徽省|35:福建省|36:江西省|37:山东省|41:河南省|42:湖北省|43:湖南省|44:广东省|45:广西壮族自治区|46:海南省|50:重庆市|51:四川省|52:贵州省|53:云南省|54:西藏自治区|61:陕西省|62:甘肃省|63:青海省|64:宁夏回族自治区|65:新疆维吾尔自治区';
const REGION_CITY_DATA = '1101:市辖区|1201:市辖区|1301:石家庄市|1302:唐山市|1303:秦皇岛市|1304:邯郸市|1305:邢台市|1306:保定市|1307:张家口市|1308:承德市|1309:沧州市|1310:廊坊市|1311:衡水市|1401:太原市|1402:大同市|1403:阳泉市|1404:长治市|1405:晋城市|1406:朔州市|1407:晋中市|1408:运城市|1409:忻州市|1410:临汾市|1411:吕梁市|1501:呼和浩特市|1502:包头市|1503:乌海市|1504:赤峰市|1505:通辽市|1506:鄂尔多斯市|1507:呼伦贝尔市|1508:巴彦淖尔市|1509:乌兰察布市|1522:兴安盟|1525:锡林郭勒盟|1529:阿拉善盟|2101:沈阳市|2102:大连市|2103:鞍山市|2104:抚顺市|2105:本溪市|2106:丹东市|2107:锦州市|2108:营口市|2109:阜新市|2110:辽阳市|2111:盘锦市|2112:铁岭市|2113:朝阳市|2114:葫芦岛市|2201:长春市|2202:吉林市|2203:四平市|2204:辽源市|2205:通化市|2206:白山市|2207:松原市|2208:白城市|2224:延边朝鲜族自治州|2301:哈尔滨市|2302:齐齐哈尔市|2303:鸡西市|2304:鹤岗市|2305:双鸭山市|2306:大庆市|2307:伊春市|2308:佳木斯市|2309:七台河市|2310:牡丹江市|2311:黑河市|2312:绥化市|2327:大兴安岭地区|3101:市辖区|3201:南京市|3202:无锡市|3203:徐州市|3204:常州市|3205:苏州市|3206:南通市|3207:连云港市|3208:淮安市|3209:盐城市|3210:扬州市|3211:镇江市|3212:泰州市|3213:宿迁市|3301:杭州市|3302:宁波市|3303:温州市|3304:嘉兴市|3305:湖州市|3306:绍兴市|3307:金华市|3308:衢州市|3309:舟山市|3310:台州市|3311:丽水市|3401:合肥市|3402:芜湖市|3403:蚌埠市|3404:淮南市|3405:马鞍山市|3406:淮北市|3407:铜陵市|3408:安庆市|3410:黄山市|3411:滁州市|3412:阜阳市|3413:宿州市|3415:六安市|3416:亳州市|3417:池州市|3418:宣城市|3501:福州市|3502:厦门市|3503:莆田市|3504:三明市|3505:泉州市|3506:漳州市|3507:南平市|3508:龙岩市|3509:宁德市|3601:南昌市|3602:景德镇市|3603:萍乡市|3604:九江市|3605:新余市|3606:鹰潭市|3607:赣州市|3608:吉安市|3609:宜春市|3610:抚州市|3611:上饶市|3701:济南市|3702:青岛市|3703:淄博市|3704:枣庄市|3705:东营市|3706:烟台市|3707:潍坊市|3708:济宁市|3709:泰安市|3710:威海市|3711:日照市|3713:临沂市|3714:德州市|3715:聊城市|3716:滨州市|3717:菏泽市|4101:郑州市|4102:开封市|4103:洛阳市|4104:平顶山市|4105:安阳市|4106:鹤壁市|4107:新乡市|4108:焦作市|4109:濮阳市|4110:许昌市|4111:漯河市|4112:三门峡市|4113:南阳市|4114:商丘市|4115:信阳市|4116:周口市|4117:驻马店市|4190:省直辖县级行政区划|4201:武汉市|4202:黄石市|4203:十堰市|4205:宜昌市|4206:襄阳市|4207:鄂州市|4208:荆门市|4209:孝感市|4210:荆州市|4211:黄冈市|4212:咸宁市|4213:随州市|4228:恩施土家族苗族自治州|4290:省直辖县级行政区划|4301:长沙市|4302:株洲市|4303:湘潭市|4304:衡阳市|4305:邵阳市|4306:岳阳市|4307:常德市|4308:张家界市|4309:益阳市|4310:郴州市|4311:永州市|4312:怀化市|4313:娄底市|4331:湘西土家族苗族自治州|4401:广州市|4402:韶关市|4403:深圳市|4404:珠海市|4405:汕头市|4406:佛山市|4407:江门市|4408:湛江市|4409:茂名市|4412:肇庆市|4413:惠州市|4414:梅州市|4415:汕尾市|4416:河源市|4417:阳江市|4418:清远市|4419:东莞市|4420:中山市|4451:潮州市|4452:揭阳市|4453:云浮市|4501:南宁市|4502:柳州市|4503:桂林市|4504:梧州市|4505:北海市|4506:防城港市|4507:钦州市|4508:贵港市|4509:玉林市|4510:百色市|4511:贺州市|4512:河池市|4513:来宾市|4514:崇左市|4601:海口市|4602:三亚市|4603:三沙市|4604:儋州市|4690:省直辖县级行政区划|5001:市辖区|5002:县|5101:成都市|5103:自贡市|5104:攀枝花市|5105:泸州市|5106:德阳市|5107:绵阳市|5108:广元市|5109:遂宁市|5110:内江市|5111:乐山市|5113:南充市|5114:眉山市|5115:宜宾市|5116:广安市|5117:达州市|5118:雅安市|5119:巴中市|5120:资阳市|5132:阿坝藏族羌族自治州|5133:甘孜藏族自治州|5134:凉山彝族自治州|5201:贵阳市|5202:六盘水市|5203:遵义市|5204:安顺市|5205:毕节市|5206:铜仁市|5223:黔西南布依族苗族自治州|5226:黔东南苗族侗族自治州|5227:黔南布依族苗族自治州|5301:昆明市|5303:曲靖市|5304:玉溪市|5305:保山市|5306:昭通市|5307:丽江市|5308:普洱市|5309:临沧市|5323:楚雄彝族自治州|5325:红河哈尼族彝族自治州|5326:文山壮族苗族自治州|5328:西双版纳傣族自治州|5329:大理白族自治州|5331:德宏傣族景颇族自治州|5333:怒江傈僳族自治州|5334:迪庆藏族自治州|5401:拉萨市|5402:日喀则市|5403:昌都市|5404:林芝市|5405:山南市|5406:那曲市|5425:阿里地区|6101:西安市|6102:铜川市|6103:宝鸡市|6104:咸阳市|6105:渭南市|6106:延安市|6107:汉中市|6108:榆林市|6109:安康市|6110:商洛市|6201:兰州市|6202:嘉峪关市|6203:金昌市|6204:白银市|6205:天水市|6206:武威市|6207:张掖市|6208:平凉市|6209:酒泉市|6210:庆阳市|6211:定西市|6212:陇南市|6229:临夏回族自治州|6230:甘南藏族自治州|6301:西宁市|6302:海东市|6322:海北藏族自治州|6323:黄南藏族自治州|6325:海南藏族自治州|6326:果洛藏族自治州|6327:玉树藏族自治州|6328:海西蒙古族藏族自治州|6401:银川市|6402:石嘴山市|6403:吴忠市|6404:固原市|6405:中卫市|6501:乌鲁木齐市|6502:克拉玛依市|6504:吐鲁番市|6505:哈密市|6523:昌吉回族自治州|6527:博尔塔拉蒙古自治州|6528:巴音郭楞蒙古自治州|6529:阿克苏地区|6530:克孜勒苏柯尔克孜自治州|6531:喀什地区|6532:和田地区|6540:伊犁哈萨克自治州|6542:塔城地区|6543:阿勒泰地区|6590:自治区直辖县级行政区划';

let qqProvinceByName = null;
let qqCityByName = null;
let qqProvinceEntries = [];
let qqCityEntries = [];

function qqRegionNameKey(name) {
  const s = toStr(name).replace(/\s+/g, '');
  if (!s) return '';
  return s.replace(/(壮族自治区|回族自治区|维吾尔自治区|特别行政区|自治区|自治州|省|市|地区|盟)$/g, '');
}

function qqInitRegionMaps() {
  if (qqProvinceByName) return;
  qqProvinceByName = {};
  qqCityByName = {};
  qqProvinceEntries = [];
  qqCityEntries = [];
  const prov = REGION_PROVINCE_DATA.split('|');
  for (let i = 0; i < prov.length; i++) {
    const pair = prov[i].split(':');
    if (pair.length !== 2) continue;
    const code = toInt(pair[0], 0) * 10000;
    const name = pair[1];
    const key = qqRegionNameKey(name);
    if (!code || !key) continue;
    qqProvinceByName[name] = code;
    qqProvinceByName[key] = code;
    qqProvinceEntries.push({ code: code, name: name, key: key });
  }
  const city = REGION_CITY_DATA.split('|');
  for (let i = 0; i < city.length; i++) {
    const pair = city[i].split(':');
    if (pair.length !== 2) continue;
    const code = toInt(pair[0], 0) * 100;
    const name = pair[1];
    const key = qqRegionNameKey(name);
    if (!code || !key) continue;
    qqCityByName[name] = code;
    if (!qqCityByName[key]) qqCityByName[key] = code;
    qqCityEntries.push({ code: code, name: name, key: key });
  }
}

function qqRegionProvinceCode(v) {
  if (v === undefined || v === null || v === '') return 0;
  const raw = toStr(v);
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) {
    const n = parseInt(raw, 10);
    if (n >= 100000 && n <= 999999) return Math.floor(n / 10000) * 10000;
    if (n >= 10 && n < 100) return n * 10000;
    return 0;
  }
  qqInitRegionMaps();
  const key = qqRegionNameKey(raw);
  if (!key) return 0;
  if (qqProvinceByName[raw]) return qqProvinceByName[raw];
  if (qqProvinceByName[key]) return qqProvinceByName[key];
  for (let i = 0; i < qqProvinceEntries.length; i++) {
    const e = qqProvinceEntries[i];
    if (e.key.indexOf(key) >= 0 || key.indexOf(e.key) >= 0) return e.code;
  }
  return 0;
}

function qqRegionCityCode(v, provinceCode) {
  if (v === undefined || v === null || v === '') return 0;
  const raw = toStr(v);
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) {
    const n = parseInt(raw, 10);
    if (n >= 100000 && n <= 999999) return Math.floor(n / 100) * 100;
    if (n >= 1000 && n < 10000) return n * 100;
    if (n >= 10 && n < 100 && provinceCode) {
      const prefix = Math.floor(provinceCode / 10000);
      return prefix * 10000 + n * 100;
    }
    return 0;
  }
  qqInitRegionMaps();
  const key = qqRegionNameKey(raw);
  if (!key) return 0;
  if (qqCityByName[raw]) return qqCityByName[raw];
  if (qqCityByName[key]) return qqCityByName[key];
  for (let i = 0; i < qqCityEntries.length; i++) {
    const e = qqCityEntries[i];
    if (e.code === 110100 || e.code === 120100 || e.code === 310100 || e.code === 500100) continue;
    if (e.key.indexOf(key) === 0 || key.indexOf(e.key) === 0) {
      if (!provinceCode || Math.floor(e.code / 10000) === Math.floor(provinceCode / 10000)) return e.code;
    }
  }
  return 0;
}

function qqResolveRegion(provinceRaw, cityRaw, locRaw) {
  let p = provinceRaw;
  let c = cityRaw;
  if ((p === undefined || p === null || p === '' || c === undefined || c === null || c === '') &&
      locRaw !== undefined && locRaw !== null && locRaw !== '') {
    const parts = toStr(locRaw).split(/[\s,，/|·]+/).filter(Boolean);
    if (parts.length >= 2) {
      if (p === undefined || p === null || p === '') p = parts[0];
      if (c === undefined || c === null || c === '') c = parts[1];
    } else if (parts.length === 1) {
      if ((p === undefined || p === null || p === '') && (c === undefined || c === null || c === '')) {
        qqInitRegionMaps();
        const text = parts[0];
        for (let i = 0; i < qqProvinceEntries.length; i++) {
          const e = qqProvinceEntries[i];
          if (text.indexOf(e.name) === 0 || text.indexOf(e.key) === 0) {
            p = e.name;
            c = text.slice(text.indexOf(e.name) === 0 ? e.name.length : e.key.length);
            break;
          }
        }
        if (!p) p = text;
      }
    }
  }
  let province = qqRegionProvinceCode(p);
  let city = qqRegionCityCode(c, province);
  if (!province && c !== undefined && c !== null && c !== '') province = qqRegionProvinceCode(c);
  if (!province && city > 0) province = Math.floor(city / 10000) * 10000;
  if (province && city && Math.floor(city / 10000) !== Math.floor(province / 10000)) city = 0;
  return { province: province || 0, city: city || 0 };
}

function qqValidBirthday(y, m, d) {
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return 0;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return 0;
  return dt.getTime();
}

function qqBirthdayMs(v) {
  if (v === undefined || v === null || v === '') return 0;
  if (typeof v === 'object') {
    const o = asMap(v);
    const inner = qqPickVal(o, ['date', 'Date', 'value', 'Value']);
    if (inner !== undefined) return qqBirthdayMs(inner);
    const y = toInt(qqPickVal(o, ['year', 'Year', 'y']), 0);
    if (!y) return 0;
    const m = toInt(qqPickVal(o, ['month', 'Month', 'm']), 1);
    const d = toInt(qqPickVal(o, ['day', 'Day', 'd']), 1);
    return qqValidBirthday(y, m, d);
  }
  const s = toStr(v);
  if (!s || /^0+$/.test(s)) return 0;
  if (/^\d{8}$/.test(s)) {
    return qqValidBirthday(parseInt(s.slice(0, 4), 10), parseInt(s.slice(4, 6), 10), parseInt(s.slice(6, 8), 10));
  }
  const m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return qqValidBirthday(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10));
  if (/^\d{10,13}$/.test(s)) {
    let n = Number(s);
    if (n < 1e12) n *= 1000;
    const dt = new Date(n);
    if (dt.getFullYear() >= 1900 && dt.getFullYear() <= 2100) return n;
  }
  return 0;
}

function qqFirstMap() {
  for (let i = 0; i < arguments.length; i++) {
    const m = asMap(arguments[i]);
    if (Object.keys(m).length) return m;
  }
  return {};
}

function qqPickVal(obj, keys) {
  const m = asMap(obj);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (m[k] !== undefined && m[k] !== null && m[k] !== '') return m[k];
  }
  return undefined;
}

function qqNumValue(v) {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v === 'object') {
    const inner = qqPickVal(v, ['Num', 'num', 'Count', 'count', 'Value', 'value', 'Total', 'total']);
    if (inner === undefined) return undefined;
    v = inner;
  }
  const n = toInt(v, NaN);
  return isFinite(n) ? n : undefined;
}

function qqScanEventCount(obj) {
  const m = asMap(obj);
  const keys = Object.keys(m);
  for (let i = 0; i < keys.length; i++) {
    if (!/^(event|feed|dynamic|moment|post|talk|trend)/i.test(keys[i])) continue;
    const n = qqNumValue(m[keys[i]]);
    if (n !== undefined) return n;
  }
  return undefined;
}

function qqPickNumVal(obj, keys) {
  const v = qqPickVal(obj, keys);
  return qqNumValue(v);
}

function qqDetectVip(input) {
  const outer = asMap(input);
  const nested = qqFirstMap(outer.info, outer.userInfo, outer.user, outer.profile, outer.userinfo);
  const d = Object.keys(nested).length ? Object.assign({}, outer, nested) : outer;
  let explicit = false;
  let vip = false;
  const keys = ['vip', 'vipType', 'vip_type', 'vipFlag', 'isVip', 'is_vip', 'vipLevel', 'svip', 'hugeVip', 'HugeVip', 'is_hugevip'];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (Object.prototype.hasOwnProperty.call(d, k) && d[k] !== undefined && d[k] !== null && d[k] !== '') explicit = true;
  }
  const boolLike = function (v) {
    return v === true || v === 1 || v === '1' || v === 'true';
  };
  vip = vip || boolLike(d.isVip) || boolLike(d.is_vip) || boolLike(d.vip) ||
    boolLike(d.svip) || boolLike(d.hugeVip) || boolLike(d.is_hugevip);
  if (typeof d.vip === 'string' && !/^(0|false|none|null)$/i.test(d.vip.trim())) vip = true;
  if (toInt(d.vipType !== undefined ? d.vipType : (d.vip_type !== undefined ? d.vip_type : d.vipFlag), 0) > 0) vip = true;
  const vo = qqFirstMap(d.vipInfo, d.vipinfo, d.VipInfo, d.identity);
  if (Object.keys(vo).length) {
    explicit = true;
    const vv = qqPickVal(vo, ['vip', 'vipType', 'vip_type', 'level', 'HugeVip', 'hugeVip', 'svip', 'isVip']);
    if (boolLike(vv) || toInt(vv, 0) > 0) vip = true;
  }
  return { vip: vip, explicit: explicit };
}

function qqExtractFields(input) {
  const outer = asMap(input);
  const nested = qqFirstMap(outer.info, outer.userInfo, outer.user, outer.profile, outer.userinfo);
  const d = Object.keys(nested).length ? Object.assign({}, outer, nested) : outer;
  const base = asMap(d.base);
  const merged = Object.keys(base).length ? Object.assign({}, base, d) : d;
  const nums = qqFirstMap(merged.nums, merged.num, merged.counts);
  const lv = qqFirstMap(merged.lvinfo, merged.lvInfo, merged.levelInfo);

  let nick = cleanText(toStr(qqPickVal(merged, ['nick', 'nickname', 'nickName', 'NickName', 'name', 'Name'])));
  if (!nick) nick = cleanText(toStr(qqPickVal(base, ['nick', 'name', 'Name'])));

  let avatarVal = qqPickVal(merged, ['logo', 'headpic', 'headPic', 'headurl', 'headUrl', 'avatarUrl', 'avatar', 'Avatar', 'BigAvatar', 'HeadUrl', 'head', 'pic']);
  if (avatarVal && typeof avatarVal === 'object') {
    avatarVal = qqPickVal(asMap(avatarVal), ['url', 'Url', 'avatarUrl', 'src']);
  }
  const avatarUrl = fixUrl(toStr(avatarVal));

  const sig = cleanMultiline(toStr(qqPickVal(merged, ['intro', 'signature', 'Signature', 'desc', 'description', 'signatureText'])));
  let qqUin = toStr(qqPickVal(merged, ['uin', 'qq', 'qqUin', 'QQ', 'loginUin']));
  if (/^o\d+$/i.test(qqUin)) qqUin = qqUin.slice(1);
  qqUin = qqUin.replace(/\D+/g, '').replace(/^0+/, '');
  const musicId = toStr(qqPickVal(merged, ['str_musicid', 'strMusicId', 'musicid', 'musicId', 'MusicID', 'music_id']));
  const euin = toStr(qqPickVal(merged, ['encryptUin', 'encrypt_uin', 'encryptedUin', 'encrypted_uin', 'EncryptedUin', 'euin', 'enc_uin']));

  let bRaw = qqPickVal(merged, ['birthday', 'birthDay', 'birth_date', 'birthday_date', 'birthdayDate']);
  if (bRaw === undefined) {
    const by = qqPickVal(merged, ['birth_year', 'birthYear']);
    if (by !== undefined) {
      bRaw = {
        year: by,
        month: qqPickVal(merged, ['birth_month', 'birthMonth']),
        day: qqPickVal(merged, ['birth_day', 'birthDay']),
      };
    }
  }
  const birthdayMs = qqBirthdayMs(bRaw);

  const ip = asMap(merged.IP || merged.ip);
  const provinceRaw = qqPickVal(merged, ['province', 'provinceName', 'province_name', 'provinceCode', 'province_code', 'Province']);
  const cityRaw = qqPickVal(merged, ['city', 'cityName', 'city_name', 'cityCode', 'city_code', 'City']);
  const locRaw = qqPickVal(ip, ['Location', 'location', 'Area']) ||
    qqPickVal(merged, ['location', 'Location', 'region', 'Region']);
  const region = qqResolveRegion(provinceRaw, cityRaw, locRaw);

  const followKeys = ['follownum', 'follow_num', 'followNum', 'follownums', 'follows', 'FollowNum', 'Follows'];
  const followUserKeys = ['followusernum', 'follow_user_num', 'followUserNum', 'followuser', 'FollowUserNum', 'FollowUsers'];
  const followSingerKeys = ['followsingernum', 'follow_singer_num', 'followSingerNum', 'followsinger', 'FollowSingerNum', 'FollowSingers'];
  const fanKeys = ['fansnum', 'fans_num', 'fansNum', 'followeds', 'followers', 'FansNum', 'Fans'];
  const eventKeys = ['eventnum', 'event_num', 'eventCount', 'event_cnt', 'feednum', 'feed_num', 'feedCount', 'dynamicnum', 'dynamic_num', 'dynamicCount', 'momentnum', 'timelineNum', 'EventNum', 'EventCount', 'FeedNum', 'DynamicNum', 'DynamicCount', 'MomentNum', 'DzNum', 'dzNum'];
  const listenKeys = ['listennum', 'listen_num', 'listenSongs', 'listen_songs', 'listenCount', 'ListenNum', 'ListenSongs'];
  const levelKeys = ['cur_level', 'curLevel', 'level', 'lv'];

  const follows = qqPickNumVal(nums, followKeys);
  const followUsersRaw = qqPickNumVal(nums, followUserKeys);
  const followSingersRaw = qqPickNumVal(nums, followSingerKeys);
  const followUsers = followUsersRaw !== undefined ? followUsersRaw : qqPickNumVal(merged, followUserKeys);
  const followSingers = followSingersRaw !== undefined ? followSingersRaw : qqPickNumVal(merged, followSingerKeys);
  let followsOut = follows !== undefined ? follows : qqPickNumVal(merged, followKeys);
  if (followsOut === undefined && followUsers !== undefined && followSingers !== undefined) {
    followsOut = followUsers + followSingers;
  }
  const followeds = qqPickNumVal(nums, fanKeys);
  const friends = qqPickNumVal(nums, ['frdnum', 'friendnum', 'friendsNum', 'friend_num', 'FriendsNum']);
  const listenSongs = qqPickNumVal(nums, listenKeys);
  const level = qqPickNumVal(lv, levelKeys);
  let eventCount = qqPickNumVal(merged, eventKeys);
  if (eventCount === undefined) eventCount = qqPickNumVal(nums, eventKeys);
  if (eventCount === undefined) eventCount = qqScanEventCount(nums);
  if (eventCount === undefined) eventCount = qqScanEventCount(merged);
  const vipInfo = qqDetectVip(d);

  return {
    nickname: nick || undefined,
    avatarUrl: avatarUrl || undefined,
    signature: sig || undefined,
    qqUin: qqUin || undefined,
    musicId: musicId || undefined,
    euin: euin || undefined,
    birthdayMs: birthdayMs > 0 ? birthdayMs : undefined,
    province: region.province > 0 ? region.province : undefined,
    city: region.city > 0 ? region.city : undefined,
    follows: followsOut,
    followUsers: followUsers,
    followSingers: followSingers,
    followeds: followeds !== undefined ? followeds : qqPickNumVal(merged, fanKeys),
    friends: friends !== undefined ? friends : qqPickNumVal(merged, ['frdnum', 'friendnum', 'friendsNum', 'FriendsNum']),
    listenSongs: listenSongs !== undefined ? listenSongs : qqPickNumVal(merged, listenKeys),
    level: level !== undefined ? level : qqPickNumVal(merged, ['accountLevel']),
    eventCount: eventCount !== undefined ? eventCount : qqPickNumVal(merged, eventKeys),
    vip: vipInfo.vip,
    vipExplicit: vipInfo.explicit,
  };
}

function qqShortMsg(msg) {
  return toStr(msg).replace(/\s+/g, ' ').slice(0, 180);
}

function qqAndroidComm(candidateJar, euinOverride) {
  const jar = candidateJar || cookieJar;
  const uin = loginUinFromJar(jar) || currentUin();
  const key = loginKeyFromJar(jar);
  const euin = toStr(euinOverride || (jar && (jar.euin || jar.psrf_qqunionid)));
  const comm = {
    ct: 11,
    cv: 14090008,
    v: 14090008,
    chid: '10003505',
    tmeAppID: 'qqmusic',
    format: 'json',
    qq: uin,
    uin: uin,
    authst: key,
  };
  if (euin) comm.euin = euin;
  if (jar && jar.tmeLoginType) comm.tmeLoginType = toStr(jar.tmeLoginType);
  if (jar && jar.wxopenid) comm.openid = toStr(jar.wxopenid);
  return comm;
}

function qqModuleResult(root) {
  const j = asMap(root);
  const mod = asMap(j.req_0 || j.req_1);
  const topCode = toInt(j.code, 0);
  const code = mod.code !== undefined && mod.code !== null ? toInt(mod.code, topCode) : topCode;
  return {
    mod: mod,
    data: asMap(mod.data),
    code: code,
    topCode: topCode,
    message: moduleMessage(mod, '') || toStr(j.msg || j.message),
  };
}

async function qqRequestUserInfo(candidateJar) {
  const key = loginKeyFromJar(candidateJar);
  const uin = loginUinFromJar(candidateJar);
  const hasUin = !!uin;
  if (!key) {
    hostLog('auth.verify req_0.code=- topCode=- missingUin=' + (hasUin ? 'false' : 'true') + ' keyPresent=false');
    return { ok: false, invalid: false, message: 'Cookie 中缺少 qm_keyst 或 qqmusic_key，请粘贴完整 Cookie' };
  }
  if (!hasUin) {
    hostLog('auth.verify req_0.code=- topCode=- missingUin=true keyPresent=true');
    return { ok: false, invalid: false, missingUin: true, message: 'Cookie 缺少 uin，请粘贴完整 Cookie，或填写 uin=QQ号; qm_keyst=完整值' };
  }
  const cookieStr = cookieHeaderFromJar(candidateJar);
  const payload = {
    comm: {
      ct: 11,
      cv: 14090008,
      v: 14090008,
      chid: '10003505',
      qq: uin,
      authst: key,
      tmeAppID: 'qqmusic',
      format: 'json',
    },
    req_0: {
      module: 'music.UserInfo.userInfoServer',
      method: 'GetLoginUserInfo',
      param: {},
    },
  };
  let j;
  try {
    j = await musicu(payload, { cookieHeader: cookieStr, what: '验证登录状态' });
  } catch (e) {
    hostLog('auth.verify requestFailed missingUin=false error=' + msgOf(e));
    throw new Error('验证 QQ 音乐登录状态失败：' + msgOf(e));
  }
  const topCode = toInt(j.code, 0);
  const mod = asMap(j.req_0);
  const req0CodeRaw = mod.code !== undefined && mod.code !== null ? String(mod.code) : '-';
  const code = toInt(mod.code, topCode);
  hostLog('auth.verify req_0.code=' + req0CodeRaw + ' topCode=' + topCode + ' missingUin=false');
  const data = asMap(mod.data);
  const info = qqFirstMap(data.info, data.userInfo, data.user, data.profile);
  if (topCode !== 0 && code === 0) {
    return { ok: false, invalid: false, message: toStr(j.msg || j.message) || ('错误码 ' + topCode) };
  }
  if (code === 1000 || code === 1001 || code === 80050 || code === 80000) {
    return { ok: false, invalid: true, message: 'Cookie 无效或已过期，请重新复制' };
  }
  if (code !== 0) {
    const detail = moduleMessage(mod, '') || toStr(j.msg || j.message) || ('错误码 ' + code);
    return { ok: false, invalid: false, message: '验证登录状态失败：' + detail };
  }
  if (!Object.keys(data).length) {
    return { ok: false, invalid: false, message: '登录接口未返回账号信息，请稍后重试' };
  }
  const extracted = qqExtractFields(data);
  if (!Object.keys(info).length && !extracted.nickname && !extracted.qqUin && !extracted.musicId && !extracted.avatarUrl) {
    return { ok: false, invalid: false, message: '登录接口未返回账号信息，请稍后重试' };
  }
  return { ok: true, data: data, info: info, uin: uin, key: key, topCode: topCode, code: code };
}

async function fetchBaseUserInfo(identifiers, candidateJar) {
  const seen = {};
  const ids = [];
  for (let i = 0; i < identifiers.length; i++) {
    const id = toStr(identifiers[i]).replace(/\D+/g, '');
    if (!id || seen[id]) continue;
    seen[id] = true;
    ids.push(id);
  }
  if (!ids.length) return { ok: false, message: '缺少账号 ID' };
  let lastMessage = '接口返回为空';
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    let j;
    try {
      j = await musicu({
        comm: { ct: 24, cv: 0, format: 'json' },
        req_0: {
          module: 'userInfo.BaseUserInfoServer',
          method: 'get_user_baseinfo_v2',
          param: { vec_uin: [id] },
        },
      }, { cookieHeader: cookieHeaderFromJar(candidateJar), what: '获取账号基础资料' });
    } catch (e) {
      lastMessage = msgOf(e);
      continue;
    }
    const r = qqModuleResult(j);
    if (r.code !== 0) {
      lastMessage = r.message || ('错误码 ' + r.code);
      continue;
    }
    const map = asMap(r.data.map_userinfo);
    const exact = asMap(map[id]);
    const entry = Object.keys(exact).length ? exact : asMap(map[Object.keys(map)[0]]);
    if (!Object.keys(entry).length) {
      lastMessage = '接口返回为空';
      continue;
    }
    return { ok: true, code: r.code, fields: qqExtractFields(entry), id: id };
  }
  return { ok: false, message: lastMessage };
}

async function fetchLegacyProfile(candidateJar, targetUinRaw) {
  const jar = candidateJar || cookieJar;
  const uin = loginUinFromJar(jar);
  const targetUin = toStr(targetUinRaw).replace(/\D+/g, '').replace(/^0+/, '');
  const isOther = !!(targetUin && targetUin !== uin);
  const key = loginKeyFromJar(jar) || toStr(jar.p_skey);
  const gtk = key ? hash33(key, 5381) : 5381;
  const query = {
    g_tk: gtk,
    format: 'json',
    inCharset: 'utf-8',
    outCharset: 'utf-8',
    notice: 0,
    cid: 205360838,
    ct: 20,
    needNewCode: 0,
    loginUin: uin,
    hostUin: isOther ? targetUin : 0,
    userid: isOther ? targetUin : 0,
    reqfrom: 1,
    reqtype: 0,
  };
  if (isOther) query.uin = targetUin;
  const url = 'https://c6.y.qq.com/rsc/fcgi-bin/fcg_get_profile_homepage.fcg?' + buildQuery(query);
  const j = await httpGetJson(url, {
    cookieHeader: cookieHeaderFromJar(jar),
    what: '获取账号资料',
  });
  const topCode = j.code !== undefined && j.code !== null ? toInt(j.code, -1) : 0;
  if (topCode !== 0) {
    return { ok: false, code: topCode, message: toStr(j.msg || j.message) || ('错误码 ' + topCode) };
  }
  const data = asMap(j.data);
  const creator = asMap(data.creator);
  if (!Object.keys(creator).length) {
    return { ok: false, code: 0, message: '账号资料为空' };
  }
  const fields = qqExtractFields(creator);
  const nums = asMap(creator.nums);
  const lv = qqFirstMap(creator.lvinfo, data.lvinfo);
  const followKeys = ['follownum', 'follow_num', 'followNum'];
  const followUserKeys = ['followusernum', 'follow_user_num', 'followUserNum'];
  const followSingerKeys = ['followsingernum', 'follow_singer_num', 'followSingerNum'];
  const fanKeys = ['fansnum', 'fans_num', 'fansNum'];
  const listenKeys = ['listennum', 'listen_num', 'listenNum'];
  const levelKeys = ['level', 'cur_level', 'curLevel'];
  fields.nickname = fields.nickname || cleanText(toStr(creator.nick || creator.name));
  fields.avatarUrl = fields.avatarUrl || fixUrl(toStr(creator.headpic || creator.headPic));
  fields.signature = fields.signature || cleanMultiline(toStr(creator.desc || creator.signature));
  fields.euin = fields.euin || toStr(creator.encrypt_uin || creator.encryptUin);
  fields.follows = qqPickNumVal(nums, followKeys) !== undefined ? qqPickNumVal(nums, followKeys) : fields.follows;
  fields.followUsers = qqPickNumVal(nums, followUserKeys) !== undefined ? qqPickNumVal(nums, followUserKeys) : fields.followUsers;
  fields.followSingers = qqPickNumVal(nums, followSingerKeys) !== undefined ? qqPickNumVal(nums, followSingerKeys) : fields.followSingers;
  if (fields.follows === undefined && fields.followUsers !== undefined && fields.followSingers !== undefined) {
    fields.follows = fields.followUsers + fields.followSingers;
  }
  fields.followeds = qqPickNumVal(nums, fanKeys) !== undefined ? qqPickNumVal(nums, fanKeys) : fields.followeds;
  fields.listenSongs = qqPickNumVal(nums, listenKeys) !== undefined ? qqPickNumVal(nums, listenKeys) : fields.listenSongs;
  fields.level = qqPickNumVal(lv, levelKeys) !== undefined ? qqPickNumVal(lv, levelKeys) : fields.level;
  if (fields.follows === undefined || fields.followeds === undefined || fields.listenSongs === undefined) {
    // 返回 creator 但缺少计数字段时仍保留可用资料；由调用方判断是否成功。
    fields.partial = true;
  }
  return { ok: true, code: 0, fields: fields };
}

async function fetchHomepageHeader(candidateJar, euinOverride) {
  const jar = candidateJar || cookieJar;
  const euin = toStr(euinOverride || (jar && (jar.euin || jar.psrf_qqunionid)));
  const param = euin ? { uin: euin, IsQueryTabDetail: 1 } : { IsQueryTabDetail: 1 };
  const j = await musicu({
    comm: qqAndroidComm(jar, euin),
    req_0: {
      module: 'music.UnifiedHomepage.UnifiedHomepageSrv',
      method: 'GetHomepageHeader',
      param: param,
    },
  }, { cookieHeader: cookieHeaderFromJar(jar), what: '获取账号主页资料' });
  const r = qqModuleResult(j);
  if (r.code !== 0) {
    return { ok: false, code: r.code, message: r.message || ('错误码 ' + r.code) };
  }
  const data = asMap(r.data);
  const info = asMap(data.Info || data.info || data);
  const base = asMap(info.BaseInfo || info.baseInfo || data.BaseInfo);
  if (!Object.keys(info).length && !Object.keys(base).length) {
    return { ok: false, code: 0, message: '接口返回空数据' };
  }
  const merged = Object.assign({}, base, info);
  const fields = qqExtractFields(merged);
  fields.nickname = cleanText(toStr(base.Name || base.Nick || base.NickName || info.NickName || info.Nick || fields.nickname));
  fields.avatarUrl = fields.avatarUrl || fixUrl(toStr(base.Avatar || base.BigAvatar || base.AvatarUrl));
  fields.euin = fields.euin || toStr(base.EncryptedUin || base.EncryptedUin || info.EncryptedUin);
  fields.signature = fields.signature || cleanMultiline(toStr(info.Signature || info.signature || base.Signature));
  const follow = qqPickNumVal(info, ['FollowNum', 'Follows', 'followNum']);
  const fans = qqPickNumVal(info, ['FansNum', 'Fans', 'fansNum']);
  let eventCount = qqPickNumVal(info, ['EventNum', 'EventCount', 'FeedNum', 'FeedCount', 'DynamicNum', 'DynamicCount', 'MomentNum', 'TimelineNum']);
  if (eventCount === undefined) eventCount = qqScanEventCount(info);
  if (eventCount === undefined) eventCount = qqPickNumVal(data, ['EventNum', 'EventCount', 'FeedNum', 'FeedCount', 'DynamicNum', 'DynamicCount', 'MomentNum', 'TimelineNum']);
  if (eventCount === undefined) eventCount = qqScanEventCount(data);
  if (follow !== undefined) fields.follows = follow;
  if (fans !== undefined) fields.followeds = fans;
  if (eventCount !== undefined) fields.eventCount = eventCount;
  const loc = qqPickVal(asMap(info.IP), ['Location', 'location']) || qqPickVal(info, ['Location', 'location', 'Region', 'region']);
  if (loc !== undefined && (!fields.province || !fields.city)) {
    const reg = qqResolveRegion(fields.province, fields.city, loc);
    if (reg.province) fields.province = reg.province;
    if (reg.city) fields.city = reg.city;
  }
  const vipInfo = qqDetectVip(merged);
  fields.vip = fields.vip || vipInfo.vip;
  fields.vipExplicit = fields.vipExplicit || vipInfo.explicit;
  return { ok: true, code: 0, fields: fields, euin: fields.euin };
}

async function fetchProfileReport(candidateJar, euin) {
  if (!euin) return { ok: false, message: '缺少加密 UIN' };
  const jar = candidateJar || cookieJar;
  const j = await musicu({
    comm: qqAndroidComm(jar, euin),
    req_0: {
      module: 'music.recommend.UserProfileSettingSvr',
      method: 'GetProfileReport',
      param: { VisitAccount: euin },
    },
  }, { cookieHeader: cookieHeaderFromJar(jar), what: '获取账号名片资料' });
  const r = qqModuleResult(j);
  if (r.code !== 0) {
    return { ok: false, code: r.code, message: r.message || ('错误码 ' + r.code) };
  }
  const card = qqFirstMap(r.data.UserInfoCard, r.data.userInfoCard, r.data);
  if (!Object.keys(card).length) return { ok: false, code: 0, message: '接口返回空数据' };
  const fields = qqExtractFields(card);
  if (!fields.nickname && !fields.avatarUrl && !fields.signature) {
    return { ok: false, code: 0, message: '接口返回空数据' };
  }
  return { ok: true, code: 0, fields: fields };
}

async function fetchSoundPower(candidateJar) {
  const jar = candidateJar || cookieJar;
  const j = await musicu({
    comm: qqAndroidComm(jar),
    req_0: {
      module: 'music.soundPower.SoundPowerSvr',
      method: 'QueryLevelDetailPage',
      param: {},
    },
  }, { cookieHeader: cookieHeaderFromJar(jar), what: '获取账号等级' });
  const r = qqModuleResult(j);
  if (r.code !== 0) {
    return { ok: false, code: r.code, message: r.message || ('错误码 ' + r.code) };
  }
  const power = asMap(r.data.powerInfo || r.data.power_info);
  if (!Object.keys(power).length) {
    return { ok: false, code: 0, message: '等级接口返回空数据' };
  }
  const fields = qqExtractFields(r.data);
  const level = qqPickNumVal(power, ['level', 'Level']);
  const value = qqPickNumVal(power, ['value', 'Value']);
  const currentValue = qqPickNumVal(power, ['currentValue', 'current_value']);
  const nextValue = qqPickNumVal(power, ['nextValue', 'next_value']);
  const reachMaxLevel = toInt(qqPickVal(power, ['reachMaxLevel', 'reach_max_level']), 0) === 1 ||
    power.reachMaxLevel === true;
  return {
    ok: true,
    code: 0,
    fields: fields,
    power: {
      level: level !== undefined ? level : 0,
      name: toStr(qqPickVal(power, ['name', 'Name'])),
      value: value !== undefined ? value : 0,
      currentValue: currentValue !== undefined ? currentValue : 0,
      nextValue: nextValue !== undefined ? nextValue : 0,
      reachMaxLevel: reachMaxLevel,
      todayLT: toInt(r.data.todayLT, 0),
    },
  };
}

async function fetchRecentListen(candidateJar, limit) {
  const jar = candidateJar || cookieJar;
  const j = await musicu({
    comm: qqAndroidComm(jar),
    req_0: {
      module: 'music.musicasset.PlayRecentlyRead',
      method: 'GetPlayRecentlyInfo',
      param: { requestCnt: 200, type: 2, updateTime: 0, lastTime: 0 },
    },
  }, { cookieHeader: cookieHeaderFromJar(jar), what: '获取最近在听' });
  const r = qqModuleResult(j);
  if (r.code !== 0) {
    return { ok: false, code: r.code, message: r.message || ('错误码 ' + r.code) };
  }
  const inner = asMap(r.data);
  const innerCode = toInt(inner.code, 0);
  if (innerCode !== 0 && innerCode !== -300) {
    return { ok: false, code: innerCode, message: toStr(inner.msg || inner.message) || ('错误码 ' + innerCode) };
  }
  const nested = asMap(inner.data);
  const rowsRaw = nested.songList || inner.songList || inner.songlist || nested.songlist || nested.list || inner.list;
  const rows = Array.isArray(rowsRaw) ? rowsRaw : [];
  const max = Math.max(1, Math.min(50, toInt(limit, 30) || 30));
  const songs = [];
  const seen = {};
  for (let i = 0; i < rows.length && songs.length < max; i++) {
    const row = asMap(rows[i]);
    const track = qqFirstMap(row.track, row.songInfo, row.song, row);
    const song = songFromTrack(track);
    if (!song || !song.id || seen[song.id]) continue;
    seen[song.id] = true;
    songs.push(song);
  }
  return { ok: true, code: innerCode, songs: songs, count: rows.length };
}

async function fetchVipBase(candidateJar) {
  const jar = candidateJar || cookieJar;
  const j = await musicu({
    comm: qqAndroidComm(jar),
    req_0: {
      module: 'VipLogin.VipLoginInter',
      method: 'vip_login_base',
      param: {},
    },
  }, { cookieHeader: cookieHeaderFromJar(jar), what: '获取会员状态' });
  const r = qqModuleResult(j);
  if (r.code !== 0) return { ok: false, code: r.code, message: r.message || ('错误码 ' + r.code) };
  const identity = asMap(r.data.identity);
  const svip = toInt(r.data.svip !== undefined ? r.data.svip : r.data.SVIP, 0);
  const vip = toInt(identity.vip, 0) > 0 || toInt(identity.level, 0) > 0 ||
    toInt(identity.HugeVip, 0) > 0 || toInt(identity.hugeVip, 0) > 0 || svip > 0 ||
    r.data.isVip === true || toInt(r.data.is_vip, 0) > 0 || toInt(r.data.vip, 0) > 0;
  return { ok: true, code: 0, vip: vip };
}

async function qqEnrichAccount(acc, loginData, candidateJar, uin) {
  const fields = qqExtractFields(loginData);
  const vipInfo = qqDetectVip(loginData);
  if (!vipInfo.explicit) {
    try {
      const vr = await fetchVipBase(candidateJar);
      if (vr.ok) acc.vip = vr.vip === true;
      hostLog('auth.enrich vip ' + (vr.ok ? 'ok' : 'failed'));
    } catch (e) {
      hostLog('auth.enrich vip failed error=' + qqShortMsg(msgOf(e)));
    }
  }
  const needNick = !acc.nickname || acc.nickname === 'QQ音乐用户';
  const needAvatar = !acc.avatarUrl;
  if (!needNick && !needAvatar) return;
  const ids = [fields.musicId, fields.qqUin, uin];
  try {
    const br = await fetchBaseUserInfo(ids, candidateJar);
    if (br.ok && br.fields) {
      if (needNick && br.fields.nickname) acc.nickname = br.fields.nickname;
      if (needAvatar && br.fields.avatarUrl) acc.avatarUrl = br.fields.avatarUrl;
      if (br.fields.vipExplicit && br.fields.vip === true) acc.vip = true;
    }
    hostLog('auth.enrich baseinfo ' + (br.ok ? 'ok' : 'failed'));
  } catch (e) {
    hostLog('auth.enrich baseinfo failed error=' + qqShortMsg(msgOf(e)));
  }
  if (!acc.nickname || acc.nickname === 'QQ音乐用户' || !acc.avatarUrl) {
    try {
      const lr = await fetchLegacyProfile(candidateJar);
      if (lr.ok && lr.fields) {
        if ((!acc.nickname || acc.nickname === 'QQ音乐用户') && lr.fields.nickname) acc.nickname = lr.fields.nickname;
        if (!acc.avatarUrl && lr.fields.avatarUrl) acc.avatarUrl = lr.fields.avatarUrl;
        if (lr.fields.vipExplicit && lr.fields.vip === true) acc.vip = true;
      }
      hostLog('auth.enrich legacy ' + (lr.ok ? 'ok' : 'failed'));
    } catch (e) {
      hostLog('auth.enrich legacy failed error=' + qqShortMsg(msgOf(e)));
    }
  }
}

async function qqSafeProfileCall(name, fn) {
  try {
    const r = await fn();
    hostLog('profile.' + name + ' ' + (r && r.ok ? 'ok' : 'failed') + ' code=' + (r && r.code !== undefined ? r.code : '-'));
    return r || { ok: false, message: '接口返回为空' };
  } catch (e) {
    const m = msgOf(e);
    hostLog('profile.' + name + ' failed error=' + qqShortMsg(m));
    return { ok: false, message: m };
  }
}

async function fetchProfileBundle(opts) {
  const o = asMap(opts);
  const jar = cookieJar;
  const uin = currentUin();
  if (!hasLoginCookie()) {
    hostLog('profile.skip not_logged_in');
    return {
      login: { ok: false, message: '未登录' },
      legacy: { ok: false, message: '未登录' },
      baseinfo: { ok: false, message: '未登录' },
      homepage: { ok: false, message: '未登录' },
      report: { ok: false, message: '未登录' },
      power: { ok: false, message: '未登录' },
      recent: { ok: false, message: '未登录' },
      uin: uin,
      notLoggedIn: true,
    };
  }
  let login = { ok: false, message: '登录接口返回空数据' };
  try {
    login = await qqRequestUserInfo(jar);
  } catch (e) {
    login = { ok: false, invalid: false, message: msgOf(e) };
    hostLog('profile.login failed error=' + qqShortMsg(login.message));
  }
  if (login && login.invalid) {
    return { login: login, legacy: { ok: false }, baseinfo: { ok: false }, homepage: { ok: false }, report: { ok: false }, power: { ok: false }, recent: { ok: false }, uin: uin };
  }
  if (!login.ok) hostLog('profile.login failed message=' + qqShortMsg(login.message || ''));
  const info = asMap(login && login.info);
  const infoFields = qqExtractFields(info);
  const euin = toStr(infoFields.euin || (jar.euin || jar.psrf_qqunionid || ''));
  const ids = [infoFields.musicId, infoFields.qqUin, uin];
  const safeCall = function (name, fn) {
    return qqSafeProfileCall(name, fn);
  };
  const calls = [
    safeCall('legacy', function () { return fetchLegacyProfile(jar); }),
    safeCall('baseinfo', function () { return fetchBaseUserInfo(ids, jar); }),
    safeCall('homepage', function () { return fetchHomepageHeader(jar, euin); }),
    euin ? safeCall('report', function () { return fetchProfileReport(jar, euin); }) : Promise.resolve({ ok: false, message: '缺少加密 UIN' }),
    o.needPower === false ? Promise.resolve({ ok: false, message: '未请求等级' }) : safeCall('power', function () { return fetchSoundPower(jar); }),
    o.needRecent === false ? Promise.resolve({ ok: false, message: '未请求最近在听' }) : safeCall('recent', function () { return fetchRecentListen(jar, 30); }),
  ];
  const results = await Promise.all(calls);
  return {
    login: login,
    legacy: results[0],
    baseinfo: results[1],
    homepage: results[2],
    report: results[3],
    power: results[4],
    recent: results[5],
    info: info,
    infoFields: infoFields,
    uin: uin,
  };
}

function qqMergeField(bundle, key, sources) {
  const order = sources || ['login', 'legacy', 'homepage', 'baseinfo', 'report', 'power'];
  for (let i = 0; i < order.length; i++) {
    const name = order[i];
    if (name === 'login') {
      if (bundle.login && bundle.login.ok && bundle.infoFields && bundle.infoFields[key] !== undefined) {
        return bundle.infoFields[key];
      }
      continue;
    }
    const src = bundle[name];
    if (src && src.ok && src.fields && src.fields[key] !== undefined) return src.fields[key];
  }
  return undefined;
}

function qqResolveListenSongs(bundle) {
  const legacy = bundle.legacy && bundle.legacy.ok ? bundle.legacy.fields.listenSongs : undefined;
  if (legacy !== undefined) return legacy;
  if (bundle.power && bundle.power.ok && bundle.power.power) {
    const p = bundle.power.power;
    if (p.value > 0) return p.value;
    if (p.currentValue !== undefined) return p.currentValue;
  }
  return undefined;
}

function qqBundleErrorSummary(bundle) {
  const parts = [];
  const names = ['login', 'legacy', 'homepage', 'baseinfo', 'report', 'power', 'recent'];
  for (let i = 0; i < names.length; i++) {
    const n = names[i];
    const s = bundle[n];
    if (!s || !s.ok) {
      const m = s && s.message ? qqShortMsg(s.message) : '';
      if (m) parts.push(n + '：' + m);
    }
  }
  return parts.join('；') || '接口返回为空';
}

function emptyUserDetail(extra) {
  return Object.assign({
    userId: 0,
    nickname: '',
    avatarUrl: '',
    signature: '',
    follows: 0,
    followeds: 0,
    eventCount: 0,
    listenSongs: 0,
    birthdayMs: 0,
    province: 0,
    city: 0,
    recentSongs: [],
  }, asMap(extra));
}

// ---------------------------------------------------------------------------
// 社交关系（关注 / 粉丝 / 收藏歌手 / 收藏专辑）
// ---------------------------------------------------------------------------

function qqPositiveInt(v) {
  if (v === undefined || v === null || v === '') return 0;
  if (typeof v === 'object') return 0;
  const n = toInt(v, 0);
  return n > 0 ? n : 0;
}

function qqPickText(obj, keys) {
  const m = asMap(obj);
  for (let i = 0; i < keys.length; i++) {
    const v = m[keys[i]];
    if (v !== undefined && v !== null && v !== '') return toStr(v);
  }
  return '';
}

function qqPickImage(obj, keys) {
  const m = asMap(obj);
  let v = qqPickVal(m, keys);
  if (v && typeof v === 'object') {
    v = qqPickVal(asMap(v), ['url', 'Url', 'urlList', 'avatarUrl', 'src']);
  }
  return fixUrl(toStr(v));
}

function qqPickBool(v) {
  if (v === true || v === 1 || v === '1' || v === 'true') return true;
  return false;
}

function qqStableId(prefix, key) {
  const s = String(prefix || '') + ':' + String(key || '');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const n = (h >>> 0) & 0x7fffffff;
  return n > 0 ? n : 1;
}

function qqTimestampMs(v) {
  if (v === undefined || v === null || v === '') return 0;
  if (typeof v === 'string' && !/^\d+$/.test(v.trim())) {
    const parsed = Date.parse(v);
    return isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
  const n = toInt(v, 0);
  if (n <= 0) return 0;
  return n < 100000000000 ? n * 1000 : n;
}

function qqIsAuthCode(code) {
  return code === 1000 || code === 1001 || code === 1002 || code === 80050 || code === 80000 || code === -1000;
}

async function qqSocialProfileFields(ctx, what) {
  if (ctx.legacyFields) return ctx.legacyFields;
  try {
    const target = ctx.targetUin !== ctx.ownUin ? ctx.targetUin : '';
    const r = await fetchLegacyProfile(ctx.jar, target);
    if (r && r.ok) return r.fields || {};
    hostLog('social.profile ' + what + ' failed message=' + qqShortMsg((r && r.message) || '接口返回为空'));
  } catch (e) {
    hostLog('social.profile ' + what + ' error=' + qqShortMsg(msgOf(e)));
  }
  return null;
}

async function qqSocialContext(what, uidRaw) {
  requireLoginCookie(what);
  const jar = cookieJar;
  const ownUin = loginUinFromJar(jar);
  let targetUin = toStr(uidRaw).replace(/\D+/g, '').replace(/^0+/, '');
  if (!targetUin) targetUin = ownUin;
  let euin = toStr(jar.euin || jar.psrf_qqunionid || jar.encryptUin || jar.encrypt_uin);
  let legacyFields = null;
  if (targetUin === ownUin) {
    if (!euin) {
      let r;
      try {
        r = await qqRequestUserInfo(jar);
      } catch (e) {
        throw new Error(what + '失败：' + msgOf(e));
      }
      if (!r || !r.ok) {
        if (r && r.invalid) throw new Error(what + '失败：登录已失效，请重新登录 QQ 音乐账号');
        throw new Error(what + '失败：' + ((r && r.message) || '登录状态校验失败'));
      }
      const fields = qqExtractFields(r.data);
      euin = toStr(fields.euin || euin);
    }
  } else {
    try {
      const r = await fetchLegacyProfile(jar, targetUin);
      if (r && r.ok) {
        legacyFields = r.fields || {};
        euin = toStr(legacyFields.euin || euin);
      }
    } catch (e) {
      hostLog('social.profile target error=' + qqShortMsg(msgOf(e)));
    }
    if (!euin) throw new Error(what + '失败：无法获取目标账号的加密标识，暂时无法查看该账号的列表');
  }
  if (!euin) throw new Error(what + '失败：无法获取账号加密标识，请重新登录 QQ 音乐账号');
  return { jar: jar, ownUin: ownUin, targetUin: targetUin, euin: euin, legacyFields: legacyFields };
}

async function qqSocialModuleCall(moduleName, method, param, ctx, what, tag) {
  const attempts = [
    { name: 'android', comm: qqAndroidComm(ctx.jar, ctx.euin) },
    { name: 'web', comm: makeWebComm() },
  ];
  let authFailed = false;
  let lastMessage = '';
  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    try {
      const payload = {
        comm: attempt.comm,
        req_0: { module: moduleName, method: method, param: param },
      };
      const j = await musicu(payload, { cookieHeader: cookieHeaderFromJar(ctx.jar), what: what });
      const topCode = toInt(j.code, 0);
      const mod = asMap(j.req_0);
      const code = mod.code !== undefined && mod.code !== null ? toInt(mod.code, topCode) : topCode;
      const message = qqShortMsg(moduleMessage(mod, '') || toStr(j.msg || j.message));
      hostLog('social.' + tag + ' mode=' + attempt.name + ' code=' + code + ' top=' + topCode);
      if (code === 0 && topCode === 0) {
        return { data: asMap(mod.data), mod: mod, code: code, topCode: topCode };
      }
      if (qqIsAuthCode(code) || qqIsAuthCode(topCode)) {
        authFailed = true;
        lastMessage = message || ('错误码 ' + (code || topCode));
        continue;
      }
      lastMessage = message || ('错误码 ' + (code || topCode));
    } catch (e) {
      lastMessage = msgOf(e);
      hostLog('social.' + tag + ' mode=' + attempt.name + ' error=' + qqShortMsg(lastMessage));
    }
  }
  if (authFailed) {
    throw new Error(what + '失败：登录已失效或 Cookie 无效，请重新登录 QQ 音乐账号');
  }
  throw new Error(what + '失败：' + (lastMessage || '接口返回异常'));
}

function qqParseRelationPage(data, what) {
  const d = asMap(data);
  const lockFlag = toInt(qqPickVal(d, ['LockFlag', 'lockFlag']), 0);
  if (lockFlag !== 0) {
    const lockMsg = cleanText(toStr(qqPickVal(d, ['LockMsg', 'lockMsg'])) || '对方设置了隐私权限，无法查看');
    throw new Error(what + '失败：' + lockMsg);
  }
  let listRaw = qqPickVal(d, ['List', 'list', 'users', 'v_list']);
  const totalRaw = qqPickVal(d, ['Total', 'total']);
  const totalNum = qqNumValue(totalRaw);
  if (listRaw === undefined || listRaw === null) {
    if (totalNum !== undefined && totalNum === 0) {
      listRaw = [];
    } else {
      throw new Error(what + '失败：接口返回缺少 List 字段，请稍后重试');
    }
  }
  if (!Array.isArray(listRaw)) {
    throw new Error(what + '失败：接口返回列表格式异常');
  }
  let hasMore = false;
  if (d.HasMore !== undefined) hasMore = qqPickBool(d.HasMore);
  else if (d.hasMore !== undefined) hasMore = qqPickBool(d.hasMore);
  else if (totalNum !== undefined) hasMore = false;
  return { rows: listRaw, total: totalNum, hasMore: hasMore };
}

async function qqFetchLegacyFollowSingers(ctx, from, size, what) {
  const jar = ctx.jar;
  const key = loginKeyFromJar(jar) || toStr(jar.p_skey);
  const gtk = key ? hash33(key, 5381) : 5381;
  const page = Math.floor(from / size) + 1;
  const inPageOffset = from % size;
  const url = 'https://c.y.qq.com/rsc/fcgi-bin/fcg_order_singer_getlist.fcg?' + buildQuery({
    utf8: 1,
    page: page,
    perpage: size,
    uin: ctx.ownUin,
    format: 'json',
    g_tk: gtk,
  });
  let j;
  try {
    j = await httpGetJson(url, {
      cookieHeader: cookieHeaderFromJar(jar),
      headers: { Referer: 'https://y.qq.com/' },
      what: '旧版关注歌手接口',
    });
  } catch (e) {
    throw new Error('旧版关注歌手接口请求失败：' + msgOf(e));
  }
  const code = j.code !== undefined && j.code !== null ? toInt(j.code, -1) : 0;
  hostLog('social.legacy_singers code=' + code);
  if (qqIsAuthCode(code)) throw new Error('登录已失效，请重新登录 QQ 音乐账号');
  if (code !== 0) {
    throw new Error(toStr(j.msg || j.message) || ('错误码 ' + code));
  }
  let rows;
  if (Array.isArray(j.data)) rows = j.data;
  else {
    const d = asMap(j.data);
    const listKeys = ['List', 'list', 'SingerList', 'singer_list', 'singerlist', 'v_list', 'vec_singer', 'FollowList', 'follow_list', 'Items', 'items'];
    const listRaw = qqPickVal(d, listKeys);
    rows = Array.isArray(listRaw) ? listRaw : [];
  }
  const total = qqNumValue(qqPickVal(asMap(j.data), ['Total', 'total', 'Count', 'count', 'totalNum']));
  const sliced = rows.slice(inPageOffset, inPageOffset + size);
  return { rows: sliced, total: total, hasMore: total !== undefined ? from + sliced.length < total : sliced.length >= size };
}

async function qqFetchFollowSingersPage(ctx, from, size, what) {
  const param = { HostUin: ctx.euin, From: from, Size: size };
  let res;
  try {
    res = await qqSocialModuleCall('music.concern.RelationList', 'GetFollowSingerList', param, ctx, what, 'singers');
  } catch (e) {
    const msg = msgOf(e);
    if (!/登录已失效|Cookie 无效|请先登录|网络请求失败|接口返回异常/.test(msg)) {
      try {
        return await qqFetchLegacyFollowSingers(ctx, from, size, what);
      } catch (e2) {
        throw new Error(msg + '；旧接口回退失败：' + msgOf(e2));
      }
    }
    throw e;
  }
  return qqParseRelationPage(res.data, what);
}

async function qqFetchFollowUsersPage(ctx, from, size, what) {
  const param = { HostUin: ctx.euin, MID: '', From: from, Size: size, FromPos: '' };
  const res = await qqSocialModuleCall('music.concern.RelationList', 'GetFollowUserList', param, ctx, what, 'users');
  return qqParseRelationPage(res.data, what);
}

async function qqFetchFansPage(ctx, from, size, what) {
  const param = { HostUin: ctx.euin, From: from, Size: size, FromPos: '' };
  const res = await qqSocialModuleCall('music.concern.RelationList', 'GetFansList', param, ctx, what, 'fans');
  return qqParseRelationPage(res.data, what);
}

function qqMapUserRow(raw, mode) {
  const row = asMap(raw);
  const nested = qqFirstMap(row.user, row.userInfo, row.userinfo, row.info, row.base);
  const d = Object.keys(nested).length ? Object.assign({}, row, nested) : row;
  const other = qqFirstMap(d.OtherInfo, d.otherInfo, d.other_info);
  const nickname = cleanText(qqPickText(d, ['Name', 'name', 'NickName', 'nickname', 'Nick', 'nick', 'UserName', 'userName']));
  let avatarUrl = qqPickImage(d, ['AvatarUrl', 'avatarUrl', 'Avatar', 'avatar', 'HeadPic', 'headpic', 'HeadUrl', 'headurl', 'pic', 'Pic']);
  const signature = cleanMultiline(qqPickText(d, ['Desc', 'desc', 'Signature', 'signature', 'Intro', 'intro', 'description']));
  const encUin = qqPickText(d, ['EncUin', 'encUin', 'EncryptUin', 'encryptUin', 'encrypt_uin', 'euin', 'Euin']);
  const mid = qqPickText(d, ['MID', 'mid', 'SingerMid', 'singerMid', 'MusicID', 'musicid']);
  let numeric = qqPositiveInt(qqPickVal(d, ['UIN', 'Uin', 'uin', 'UserId', 'UserID', 'userId', 'UID', 'uid', 'ID', 'Id', 'id']));
  if (!numeric) {
    numeric = qqPositiveInt(qqPickVal(other, ['SingerID', 'SingerId', 'UserID', 'UserId', 'UIN', 'Uin', 'uin', 'ID', 'id']));
  }
  if (!numeric && /^\d{5,}$/.test(encUin)) numeric = qqPositiveInt(encUin);
  if (!numeric) {
    const stableKey = encUin || mid || nickname || avatarUrl;
    if (!stableKey) return null;
    numeric = qqStableId(mode === 'singer' ? 'artist_user' : 'user', stableKey);
  }
  if (mode === 'singer' && !avatarUrl && mid) avatarUrl = avatarFromSingerMid(mid);
  if (!nickname && !avatarUrl && !encUin && !mid) return null;
  const follows = qqPickNumVal(d, ['FollowNum', 'follow_num', 'followNum', 'follows', 'Follows']);
  const followeds = qqPickNumVal(d, ['FanNum', 'fan_num', 'fansnum', 'fansNum', 'FansNum', 'followeds', 'followers']);
  const value = {
    userId: numeric,
    nickname: nickname,
    avatarUrl: avatarUrl,
    signature: signature,
    follows: follows !== undefined ? follows : 0,
    followeds: followeds !== undefined ? followeds : 0,
    eventCount: 0,
    listenSongs: 0,
    birthdayMs: 0,
    province: 0,
    city: 0,
    recentSongs: [],
  };
  const keys = ['i:' + numeric];
  if (encUin) keys.push('e:' + encUin);
  if (mid) keys.push('m:' + mid);
  return { value: value, keys: keys };
}

function qqAppendUserRows(out, seen, rows, mode, what, limit) {
  let added = 0;
  let validRows = 0;
  for (let i = 0; i < rows.length; i++) {
    if (limit !== undefined && out.length >= limit) break;
    const mapped = qqMapUserRow(rows[i], mode);
    if (!mapped) continue;
    validRows++;
    let dup = false;
    for (let k = 0; k < mapped.keys.length; k++) {
      if (seen[mapped.keys[k]]) { dup = true; break; }
    }
    if (dup) continue;
    for (let k = 0; k < mapped.keys.length; k++) seen[mapped.keys[k]] = true;
    out.push(mapped.value);
    added++;
  }
  if (rows.length > 0 && validRows === 0) {
    throw new Error(what + '失败：用户条目解析失败');
  }
  return added;
}

function qqMappedUserList(rows, mode, what) {
  const out = [];
  const seen = {};
  let validRows = 0;
  for (let i = 0; i < rows.length; i++) {
    const mapped = qqMapUserRow(rows[i], mode);
    if (!mapped) continue;
    validRows++;
    let dup = false;
    for (let k = 0; k < mapped.keys.length; k++) {
      if (seen[mapped.keys[k]]) { dup = true; break; }
    }
    if (dup) continue;
    for (let k = 0; k < mapped.keys.length; k++) seen[mapped.keys[k]] = true;
    out.push(mapped.value);
  }
  if (rows.length > 0 && validRows === 0) {
    throw new Error(what + '失败：用户条目解析失败');
  }
  return out;
}

const qqSingerIdByMidCache = {};
const qqAlbumIdByMidCache = {};
let qqPublicDeviceUid = '';
function qqPublicComm() {
  let uid = currentUin() || '';
  if (!uid) {
    if (!qqPublicDeviceUid) qqPublicDeviceUid = String(1000000000 + Math.floor(Math.random() * 8999999999));
    uid = qqPublicDeviceUid;
  }
  return {
    ct: 11,
    cv: 13020508,
    format: 'json',
    inCharset: 'utf-8',
    outCharset: 'utf-8',
    notice: 0,
    platform: 'yqq.json',
    needNewCode: 1,
    uid: uid,
    uin: currentUin() || '0',
  };
}
async function qqFetchHomepageHeaderInfo(param, what) {
  const j = await musicu({
    comm: qqPublicComm(),
    req_0: {
      module: 'music.UnifiedHomepage.UnifiedHomepageSrv',
      method: 'GetHomepageHeader',
      param: param,
    },
  }, { what: what });
  const mod = asMap(j.req_0);
  const topCode = toInt(j.code, 0);
  const code = mod.code !== undefined && mod.code !== null ? toInt(mod.code, topCode) : topCode;
  if (topCode !== 0 || code !== 0) {
    throw new Error(moduleMessage(mod, '') || toStr(j.msg || j.message) || ('错误码 ' + (code || topCode)));
  }
  return asMap(asMap(mod.data).Info || asMap(mod.data).info);
}
async function qqFetchSingerIdByMid(midRaw) {
  const raw = toStr(midRaw).trim();
  if (!raw) return 0;
  if (qqSingerIdByMidCache[raw]) return qqSingerIdByMidCache[raw];
  const candidates = [raw];
  const stripped = raw.replace(/_\d+$/, '');
  if (stripped && stripped !== raw) candidates.push(stripped);
  for (let i = 0; i < candidates.length; i++) {
    try {
      const info = await qqFetchHomepageHeaderInfo({ SingerMid: candidates[i] }, '解析歌手 ID');
      const singer = asMap(info.Singer || info.singer);
      const id = qqPositiveInt(qqPickVal(singer, ['SingerID', 'SingerId', 'singerID', 'singerId', 'singerid', 'singer_id']));
      if (id > 0) {
        qqSingerIdByMidCache[raw] = id;
        return id;
      }
    } catch (e) {
      hostLog('social.singer_id mid=' + raw + ' cand=' + candidates[i] + ' failed=' + qqShortMsg(msgOf(e)));
    }
  }
  return 0;
}
async function qqFetchAlbumIdByMid(midRaw) {
  const mid = toStr(midRaw).trim();
  if (!mid) return 0;
  if (qqAlbumIdByMidCache[mid]) return qqAlbumIdByMidCache[mid];
  try {
    const j = await musicu({
      comm: qqPublicComm(),
      req_0: {
        module: 'music.musichallAlbum.AlbumInfoServer',
        method: 'GetAlbumDetail',
        param: { albumMid: mid },
      },
    }, { what: '解析专辑 ID' });
    const mod = asMap(j.req_0);
    const topCode = toInt(j.code, 0);
    const code = mod.code !== undefined && mod.code !== null ? toInt(mod.code, topCode) : topCode;
    if (topCode !== 0 || code !== 0) {
      hostLog('social.album_id mid=' + mid + ' code=' + (code || topCode) + ' msg=' + qqShortMsg(moduleMessage(mod, '') || toStr(j.msg || j.message)));
      return 0;
    }
    const data = asMap(mod.data);
    const basic = asMap(data.basicInfo || data.basic_info || data.albumInfo || data.info);
    const id = toInt(qqPickVal(basic, ['albumID', 'albumId', 'albumid', 'id', 'ID']), 0);
    if (id > 0) {
      qqAlbumIdByMidCache[mid] = id;
      return id;
    }
    hostLog('social.album_id mid=' + mid + ' missing_numeric_id');
  } catch (e) {
    hostLog('social.album_id mid=' + mid + ' error=' + qqShortMsg(msgOf(e)));
  }
  return 0;
}
function qqArtistCountField(obj, keys) {
  const n = qqPickNumVal(obj, keys);
  return n !== undefined && n >= 0 ? n : undefined;
}
function qqPickArtistSingerId(obj) {
  // 只接受明确的 SingerID 字段，禁止用 Uin / id 或关注关系中的其他数字兜底。
  return qqPositiveInt(qqPickVal(asMap(obj), ['SingerID', 'SingerId', 'singerID', 'singerId', 'singerid', 'singer_id']));
}
function qqMapArtistRow(raw) {
  const row = asMap(raw);
  const nested = qqFirstMap(row.singer, row.Singer, row.baseInfo, row.BasicInfo, row.basicInfo, row.info);
  const d = Object.keys(nested).length ? Object.assign({}, row, nested) : row;
  const other = qqFirstMap(d.OtherInfo, d.otherInfo, d.other_info);
  const mid = qqPickText(d, ['MID', 'mid', 'SingerMid', 'singerMid']);
  const name = cleanText(qqPickText(d, ['Name', 'name', 'SingerName', 'singerName', 'singername', 'title']));
  let avatarUrl = qqPickImage(d, ['AvatarUrl', 'avatarUrl', 'Avatar', 'avatar', 'SingerPic', 'singerPic', 'picUrl', 'pic', 'HeadPic']);
  if (!avatarUrl && mid) avatarUrl = avatarFromSingerMid(mid);
  let numeric = qqPickArtistSingerId(other);
  if (!numeric) numeric = qqPickArtistSingerId(d);
  if (!name && !mid && !avatarUrl && numeric <= 0) return null;
  const briefDesc = cleanMultiline(qqPickText(d, ['Desc', 'desc', 'Description', 'description', 'Signature', 'signature']));
  const albumCount = qqArtistCountField(d, ['AlbumNum', 'albumNum', 'AlbumCount', 'albumCount', 'album_num', 'album_count']);
  const mvCount = qqArtistCountField(d, ['MvNum', 'mvNum', 'MvCount', 'mvCount', 'mv_num', 'mv_count']);
  const value = {
    id: numeric,
    name: name,
    avatarUrl: avatarUrl,
    briefDesc: briefDesc,
    albumCount: albumCount,
    mvCount: mvCount,
  };
  const keys = [];
  if (numeric > 0) keys.push('i:' + numeric);
  if (mid) keys.push('m:' + mid);
  if (!keys.length) keys.push('n:' + (name || avatarUrl));
  return { value: value, keys: keys, mid: mid, needsId: numeric <= 0 };
}

const qqArtistStatsCache = {};
const QQ_ARTIST_STATS_BATCH_SIZE = 4;
const QQ_ARTIST_STATS_NUM = 1;
const QQ_ARTIST_STATS_MAX_RETRIES = 2;
const QQ_ARTIST_STATS_RETRY_DELAY_MS = 150;
function qqIsArtistStatsRetryableError(e) {
  const msg = msgOf(e);
  if (/500013/.test(msg)) return true;
  if (/(timeout|timed\s*out|超时)/i.test(msg)) return true;
  if (/网络请求失败|网络异常|网络繁忙|网络错误|network|socket|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|EPIPE|fetch failed|temporar|服务繁忙|系统繁忙|HTTP\s*(?:408|429|500|502|503|504)\b/i.test(msg)) return true;
  return false;
}
async function qqFetchArtistStats(id, what, name) {
  const numericId = toInt(id, 0);
  const label = name || ('#' + numericId);
  if (numericId <= 0) {
    throw new Error(what + '失败：歌手「' + label + '」缺少有效数字 ID，无法获取专辑 / MV 数量');
  }
  const cacheKey = String(numericId);
  if (Object.prototype.hasOwnProperty.call(qqArtistStatsCache, cacheKey)) {
    return qqArtistStatsCache[cacheKey];
  }
  let data = null;
  let lastErr = null;
  for (let attempt = 0; attempt <= QQ_ARTIST_STATS_MAX_RETRIES; attempt++) {
    if (attempt > 0) {
      hostLog('social.artist_stats retry id=' + numericId + ' attempt=' + attempt + ' err=' + qqShortMsg(msgOf(lastErr)));
      await searchWait(QQ_ARTIST_STATS_RETRY_DELAY_MS * attempt);
    }
    try {
      // num 至少为 1：get_singer_detail_info 对部分歌手（如 14504）在 num=0 时返回 500013；
      // 只读取 total_album / total_mv，不把返回的少量歌曲写入缓存。
      data = await fetchSingerData(numericId, 0, QQ_ARTIST_STATS_NUM);
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e;
      if (attempt >= QQ_ARTIST_STATS_MAX_RETRIES || !qqIsArtistStatsRetryableError(e)) break;
    }
  }
  if (lastErr) {
    throw new Error(what + '失败：歌手「' + label + '」专辑 / MV 数量获取失败：' + msgOf(lastErr) + '，请稍后重试');
  }
  const d = asMap(data);
  const albumCount = qqArtistCountField(d, ['total_album', 'totalAlbum', 'TotalAlbum']);
  const mvCount = qqArtistCountField(d, ['total_mv', 'totalMv', 'TotalMv']);
  if (albumCount === undefined || mvCount === undefined) {
    throw new Error(what + '失败：歌手「' + label + '」详情未返回有效的专辑 / MV 数量，请稍后重试');
  }
  const stats = { albumCount: albumCount, mvCount: mvCount };
  qqArtistStatsCache[cacheKey] = stats;
  return stats;
}
function qqIsKnownCount(v) {
  return typeof v === 'number' && isFinite(v) && v >= 0;
}
async function qqEnrichArtistCounts(artists, what) {
  const list = Array.isArray(artists) ? artists : [];
  const pending = [];
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const albumKnown = qqIsKnownCount(item && item.albumCount);
    const mvKnown = qqIsKnownCount(item && item.mvCount);
    if (!albumKnown || !mvKnown) {
      pending.push({ item: item, albumKnown: albumKnown, mvKnown: mvKnown });
    }
  }
  for (let start = 0; start < pending.length; start += QQ_ARTIST_STATS_BATCH_SIZE) {
    const batch = pending.slice(start, start + QQ_ARTIST_STATS_BATCH_SIZE);
    const statsList = await Promise.all(batch.map(function (entry) {
      return qqFetchArtistStats(entry.item.id, what, entry.item.name);
    }));
    for (let j = 0; j < batch.length; j++) {
      const entry = batch[j];
      const stats = statsList[j];
      if (!entry.albumKnown) entry.item.albumCount = stats.albumCount;
      if (!entry.mvKnown) entry.item.mvCount = stats.mvCount;
    }
  }
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (!qqIsKnownCount(item && item.albumCount) || !qqIsKnownCount(item && item.mvCount)) {
      throw new Error(what + '失败：歌手「' + ((item && item.name) || (item && item.id) || '未知歌手') + '」专辑 / MV 数量缺失，请稍后重试');
    }
  }
  return list;
}

async function qqMappedArtistList(rows, what) {
  const candidates = [];
  const seenPre = {};
  let validRows = 0;
  for (let i = 0; i < rows.length; i++) {
    const mapped = qqMapArtistRow(rows[i]);
    if (!mapped) continue;
    validRows++;
    let dup = false;
    for (let k = 0; k < mapped.keys.length; k++) {
      if (seenPre[mapped.keys[k]]) { dup = true; break; }
    }
    if (dup) continue;
    for (let k = 0; k < mapped.keys.length; k++) seenPre[mapped.keys[k]] = true;
    candidates.push(mapped);
  }
  if (rows.length > 0 && validRows === 0) {
    throw new Error(what + '失败：歌手条目解析失败');
  }
  const resolved = new Array(candidates.length);
  for (let i = 0; i < candidates.length; i += 6) {
    const batch = candidates.slice(i, i + 6);
    const ids = await Promise.all(batch.map(async function (mapped) {
      if (mapped.needsId) {
        if (!mapped.mid) return 0;
        return await qqFetchSingerIdByMid(mapped.mid);
      }
      return mapped.value.id;
    }));
    for (let j = 0; j < batch.length; j++) {
      const mapped = batch[j];
      const id = toInt(ids[j], 0);
      if (id <= 0) {
        throw new Error(what + '失败：歌手「' + (mapped.value.name || mapped.mid || '未知歌手') + '」缺少可用数字 ID，无法打开歌手详情');
      }
      mapped.value.id = id;
      resolved[i + j] = mapped.value;
    }
  }
  const out = [];
  const seenId = {};
  for (let i = 0; i < resolved.length; i++) {
    const item = resolved[i];
    if (!item || item.id <= 0 || seenId[item.id]) continue;
    seenId[item.id] = true;
    out.push(item);
  }
  return out;
}

function qqMapAlbumRow(raw) {
  const row = asMap(raw);
  const nested = qqFirstMap(row.album, row.Album, row.basicInfo, row.info);
  const d = Object.keys(nested).length ? Object.assign({}, row, nested) : row;
  const mid = qqPickText(d, ['mid', 'albumMid', 'albumMID', 'albummid', 'pmid']);
  const name = cleanText(qqPickText(d, ['name', 'albumName', 'albumname', 'album_name', 'title']));
  let coverUrl = qqPickImage(d, ['logo', 'coverUrl', 'cover', 'picurl', 'picUrl', 'albumPic', 'album_pic']);
  if (!coverUrl && mid) coverUrl = coverFromAlbumMid(mid);
  let artistName = '';
  const singerRaw = Array.isArray(d.v_singer) ? d.v_singer : (Array.isArray(d.singer) ? d.singer : (Array.isArray(d.singers) ? d.singers : []));
  const names = [];
  for (let i = 0; i < singerRaw.length; i++) {
    const s = asMap(singerRaw[i]);
    const sn = cleanText(qqPickText(s, ['name', 'singerName', 'singername', 'title']));
    if (sn && names.indexOf(sn) < 0) names.push(sn);
  }
  if (names.length) artistName = names.join(' / ');
  if (!artistName) artistName = cleanText(qqPickText(d, ['singerName', 'singername', 'artistName', 'singername']));
  const numeric = qqPositiveInt(qqPickVal(d, ['id', 'albumID', 'albumId', 'albumid', 'album_id']));
  if (!name && !mid && !coverUrl && numeric <= 0) return null;
  const publishRaw = qqPickVal(d, ['pubtime', 'publishTime', 'publish_time', 'publicTime', 'publishDate']);
  const value = {
    id: numeric,
    name: name,
    coverUrl: coverUrl,
    artistName: artistName,
    publishTimeMs: qqTimestampMs(publishRaw),
  };
  const keys = [];
  if (numeric > 0) keys.push('i:' + numeric);
  if (mid) keys.push('m:' + mid);
  if (!keys.length) keys.push('n:' + (name || coverUrl) + '|' + artistName);
  return { value: value, keys: keys, mid: mid, needsId: numeric <= 0 };
}

async function qqMappedAlbumList(rows, what) {
  const candidates = [];
  const seenPre = {};
  let validRows = 0;
  for (let i = 0; i < rows.length; i++) {
    const mapped = qqMapAlbumRow(rows[i]);
    if (!mapped) continue;
    validRows++;
    let dup = false;
    for (let k = 0; k < mapped.keys.length; k++) {
      if (seenPre[mapped.keys[k]]) { dup = true; break; }
    }
    if (dup) continue;
    for (let k = 0; k < mapped.keys.length; k++) seenPre[mapped.keys[k]] = true;
    candidates.push(mapped);
  }
  if (rows.length > 0 && validRows === 0) {
    throw new Error(what + '失败：专辑条目解析失败');
  }
  const resolved = new Array(candidates.length);
  for (let i = 0; i < candidates.length; i += 6) {
    const batch = candidates.slice(i, i + 6);
    const ids = await Promise.all(batch.map(async function (mapped) {
      if (mapped.value.id > 0) return mapped.value.id;
      if (!mapped.mid) return 0;
      return await qqFetchAlbumIdByMid(mapped.mid);
    }));
    for (let j = 0; j < batch.length; j++) {
      const mapped = batch[j];
      const id = toInt(ids[j], 0);
      if (id <= 0) {
        throw new Error(what + '失败：专辑「' + (mapped.value.name || mapped.mid || '未知专辑') + '」缺少可用数字 ID，无法打开专辑详情');
      }
      mapped.value.id = id;
      resolved[i + j] = mapped.value;
    }
  }
  const out = [];
  const seenId = {};
  for (let i = 0; i < resolved.length; i++) {
    const item = resolved[i];
    if (!item || item.id <= 0 || seenId[item.id]) continue;
    seenId[item.id] = true;
    out.push(item);
  }
  return out;
}

async function userFollows(params) {
  const what = '获取关注列表';
  const p = asMap(params);
  const ctx = await qqSocialContext(what, p.uid);
  const limit = clampInt(p.limit, 1, 100, 30);
  const offset = Math.max(0, toInt(p.offset, 0));
  const fields = await qqSocialProfileFields(ctx, 'follows');
  let singerTotal;
  let userTotal;
  if (fields) {
    if (fields.followSingers !== undefined) singerTotal = Math.max(0, toInt(fields.followSingers, 0));
    if (fields.followUsers !== undefined) userTotal = Math.max(0, toInt(fields.followUsers, 0));
  }
  const out = [];
  const seen = {};
  let sPos = offset;
  let uPos = 0;
  let sDone = false;
  if (singerTotal !== undefined && offset >= singerTotal) {
    sDone = true;
    uPos = offset - singerTotal;
  }
  // 关注列表由「关注歌手」和「关注用户」两段组成，按歌手在前、用户在后合并去重。
  if (!sDone) {
    let guard = 0;
    while (!sDone && out.length < limit && guard < 5) {
      guard++;
      const page = await qqFetchFollowSingersPage(ctx, sPos, limit, what);
      if (page.total !== undefined) singerTotal = page.total;
      const rows = page.rows;
      if (!rows.length) {
        if (singerTotal !== undefined && sPos < singerTotal) {
          throw new Error(what + '失败：接口返回空列表但与关注总数不一致，请稍后重试');
        }
        sDone = true;
        break;
      }
      const before = out.length;
      qqAppendUserRows(out, seen, rows, 'singer', what, limit);
      sPos += rows.length;
      if (singerTotal !== undefined) sDone = sPos >= singerTotal;
      else sDone = rows.length < limit || out.length === before;
      if (out.length >= limit) break;
    }
  }
  if (out.length >= limit) return out;
  let uDone = userTotal !== undefined && uPos >= userTotal;
  let guard = 0;
  while (!uDone && out.length < limit && guard < 5) {
    guard++;
    const page = await qqFetchFollowUsersPage(ctx, uPos, limit, what);
    if (page.total !== undefined) userTotal = page.total;
    const rows = page.rows;
    if (!rows.length) {
      if (userTotal !== undefined && uPos < userTotal) {
        throw new Error(what + '失败：接口返回空列表但与关注用户总数不一致，请稍后重试');
      }
      break;
    }
    const before = out.length;
    qqAppendUserRows(out, seen, rows, 'user', what, limit);
    uPos += rows.length;
    if (userTotal !== undefined) uDone = uPos >= userTotal;
    else uDone = rows.length < limit;
    if (out.length === before && uDone) break;
  }
  hostLog('social.follows result=' + out.length + ' offset=' + offset + ' limit=' + limit);
  return out;
}

async function userFollowers(params) {
  const what = '获取粉丝列表';
  const p = asMap(params);
  const ctx = await qqSocialContext(what, p.uid);
  const limit = clampInt(p.limit, 1, 100, 30);
  const offset = Math.max(0, toInt(p.offset, 0));
  const page = await qqFetchFansPage(ctx, offset, limit, what);
  if (!page.rows.length && page.total !== undefined && page.total > offset) {
    throw new Error(what + '失败：接口返回空列表但与粉丝总数不一致，请稍后重试');
  }
  const out = qqMappedUserList(page.rows, 'user', what);
  hostLog('social.followers result=' + out.length + ' offset=' + offset + ' limit=' + limit);
  return out;
}

async function subscribedArtists(params) {
  const what = '获取收藏歌手';
  const p = asMap(params);
  const ctx = await qqSocialContext(what, 0);
  const limit = clampInt(p.limit, 1, 100, 30);
  const offset = Math.max(0, toInt(p.offset, 0));
  const page = await qqFetchFollowSingersPage(ctx, offset, limit, what);
  if (!page.rows.length && page.total !== undefined && page.total > offset) {
    throw new Error(what + '失败：接口返回空列表但与收藏总数不一致，请稍后重试');
  }
  const out = await qqMappedArtistList(page.rows, what);
  await qqEnrichArtistCounts(out, what);
  hostLog('social.subscribedArtists result=' + out.length + ' offset=' + offset + ' limit=' + limit);
  return out;
}

async function qqFetchSubscribedAlbumsLegacy(ctx, offset, limit, what) {
  const jar = ctx.jar;
  const key = loginKeyFromJar(jar) || toStr(jar.p_skey);
  const gtk = key ? hash33(key, 5381) : 5381;
  const uin = ctx.ownUin || loginUinFromJar(jar);
  const url = 'https://c.y.qq.com/fav/fcgi-bin/fcg_get_profile_order_asset.fcg?' + buildQuery({
    g_tk: gtk,
    g_tk_new_20200303: gtk,
    format: 'json',
    inCharset: 'utf8',
    outCharset: 'utf-8',
    notice: 0,
    platform: 'yqq.json',
    needNewCode: 0,
    ct: 20,
    cv: 4747474,
    cid: 205360956,
    userid: uin,
    reqtype: 2,
    sin: offset,
    ein: offset + Math.max(0, limit - 1),
    uin: uin,
    loginUin: uin,
    hostuin: uin,
  });
  const j = await httpGetJson(url, {
    cookieHeader: cookieHeaderFromJar(jar),
    headers: { Referer: 'https://y.qq.com/' },
    what: what,
  });
  const code = j.code !== undefined && j.code !== null ? toInt(j.code, -1) : 0;
  hostLog('social.legacy_albums code=' + code);
  if (qqIsAuthCode(code)) throw new Error('登录已失效，请重新登录 QQ 音乐账号');
  if (code !== 0) {
    const msg = qqShortMsg(toStr(j.msg || j.message));
    throw new Error(msg || ('错误码 ' + code));
  }
  const d = asMap(j.data);
  let raw = qqPickVal(d, ['albumlist', 'albumList', 'list', 'v_list']);
  if (raw === undefined || raw === null) {
    const total = qqNumValue(qqPickVal(d, ['totalalbum', 'total', 'Total']));
    if (total !== undefined && total === 0) raw = [];
    else throw new Error('接口返回缺少 albumlist 字段');
  }
  if (!Array.isArray(raw)) throw new Error('接口返回专辑列表格式异常');
  const rows = raw.slice(0, limit);
  return await qqMappedAlbumList(rows, what);
}

async function subscribedAlbums(params) {
  const what = '获取收藏专辑';
  const p = asMap(params);
  const ctx = await qqSocialContext(what, 0);
  const limit = clampInt(p.limit, 1, 100, 30);
  const offset = Math.max(0, toInt(p.offset, 0));
  let modernError = '';
  let modernHadRows = false;
  try {
    const res = await qqSocialModuleCall(
      'music.musicasset.AlbumFavRead',
      'GetAlbumFavInfo_v2',
      { euin: ctx.euin, offset: offset, size: limit },
      ctx,
      what,
      'albums'
    );
    const d = asMap(res.data);
    let raw = qqPickVal(d, ['v_list', 'v_album', 'list', 'albumlist']);
    if (raw === undefined || raw === null) {
      const total = qqNumValue(qqPickVal(d, ['total', 'Total', 'number', 'count']));
      if (total !== undefined && total === 0) raw = [];
      else throw new Error(what + '失败：接口返回缺少 v_list 字段');
    }
    if (!Array.isArray(raw)) throw new Error(what + '失败：接口返回专辑列表格式异常');
    modernHadRows = raw.length > 0;
    const out = await qqMappedAlbumList(raw, what);
    hostLog('social.subscribedAlbums source=modern result=' + out.length + ' offset=' + offset + ' limit=' + limit);
    return out;
  } catch (e) {
    modernError = msgOf(e);
    if (modernError.indexOf(what + '失败：') === 0) modernError = modernError.slice((what + '失败：').length);
    hostLog('social.albums modern failed error=' + qqShortMsg(modernError));
  }
  let legacyOut;
  try {
    legacyOut = await qqFetchSubscribedAlbumsLegacy(ctx, offset, limit, what);
  } catch (e2) {
    const combined = modernError + '；' + msgOf(e2);
    if (/登录已失效|Cookie 无效|请先登录|80000|80050|1000/.test(combined)) {
      throw new Error(what + '失败：登录已失效或 Cookie 无效，请重新登录 QQ 音乐账号');
    }
    throw new Error(what + '失败：' + combined);
  }
  if (legacyOut.length === 0 && modernHadRows) {
    throw new Error(what + '失败：' + (modernError || '接口返回收藏专辑但未能读取，请稍后重试'));
  }
  hostLog('social.subscribedAlbums source=legacy result=' + legacyOut.length + ' offset=' + offset + ' limit=' + limit);
  return legacyOut;
}

function qqOwnNumericIds() {
  const ids = [];
  function add(v) {
    const n = toInt(toStr(v).replace(/\D+/g, ''), 0);
    if (n > 0 && ids.indexOf(n) < 0) ids.push(n);
  }
  add(loginUinFromJar(cookieJar));
  add(uinFromJar(cookieJar));
  if (account && account.loggedIn) add(account.userId);
  const savedAcc = asMap(state[STATE_ACCOUNT_KEY]);
  if (savedAcc.userId) add(savedAcc.userId);
  return ids;
}
async function qqFetchPublicUserDetail(targetUid) {
  const info = await qqFetchHomepageHeaderInfo({ uin: String(targetUid), IsQueryTabDetail: 1 }, '获取用户资料');
  const base = asMap(info.BaseInfo || info.baseInfo);
  const merged = Object.assign({}, info, base);
  const fields = qqExtractFields(merged);
  const nickname = fields.nickname || cleanText(toStr(base.Name || base.name));
  const avatarUrl = fields.avatarUrl || fixUrl(toStr(base.Avatar || base.avatar));
  if (!nickname && !avatarUrl) {
    throw new Error('获取用户资料失败：用户不存在或资料不可见');
  }
  return {
    userId: targetUid,
    nickname: nickname,
    avatarUrl: avatarUrl,
    signature: fields.signature || '',
    follows: fields.follows !== undefined ? fields.follows : 0,
    followeds: fields.followeds !== undefined ? fields.followeds : 0,
    eventCount: fields.eventCount !== undefined ? fields.eventCount : 0,
    listenSongs: 0,
    birthdayMs: fields.birthdayMs || 0,
    province: fields.province || 0,
    city: fields.city || 0,
    recentSongs: [],
  };
}
async function userDetail(params) {
  const p = asMap(params);
  const targetUid = toInt(toStr(p.uid).replace(/\D+/g, ''), 0);
  const loggedIn = hasLoginCookie();
  if (targetUid > 0) {
    const ownIds = qqOwnNumericIds();
    if (!loggedIn || ownIds.indexOf(targetUid) < 0) {
      try {
        return await qqFetchPublicUserDetail(targetUid);
      } catch (e) {
        const m = msgOf(e);
        if (m.indexOf('获取用户资料失败：') === 0) throw e;
        throw new Error('获取用户资料失败：' + m);
      }
    }
  }
  if (!loggedIn) throw new Error('获取账号资料失败：请先登录 QQ 音乐账号');
  const bundle = await fetchProfileBundle({ needRecent: true, needPower: true });
  if (bundle.notLoggedIn) throw new Error('获取账号资料失败：请先登录 QQ 音乐账号');
  if (bundle.login && bundle.login.invalid) throw new Error('获取账号资料失败：登录已失效，请重新登录 QQ 音乐账号');
  const profileOrder = ['login', 'baseinfo', 'legacy', 'homepage', 'report'];
  const anyProfileOk = !!(bundle.login && bundle.login.ok) ||
    !!(bundle.legacy && bundle.legacy.ok) || !!(bundle.baseinfo && bundle.baseinfo.ok) ||
    !!(bundle.homepage && bundle.homepage.ok) || !!(bundle.report && bundle.report.ok);
  const legacyOk = !!(bundle.legacy && bundle.legacy.ok);
  const homeOk = !!(bundle.homepage && bundle.homepage.ok);
  if (!anyProfileOk) {
    hostLog('profile.detail failed reason=all_sources_failed ' + qqBundleErrorSummary(bundle));
    throw new Error('获取账号资料失败：' + qqBundleErrorSummary(bundle) + '，请稍后重试');
  }
  if (!legacyOk && !homeOk) {
    hostLog('profile.detail failed reason=counts_unavailable ' + qqBundleErrorSummary(bundle));
    throw new Error('获取账号资料失败：关注与粉丝数据暂不可用，请稍后重试（' + qqBundleErrorSummary(bundle) + '）');
  }
  let userId = targetUid;
  if (!userId) {
    const uidStr = qqMergeField(bundle, 'qqUin', ['login', 'legacy', 'baseinfo']) || bundle.uin || (account && account.userId) || '';
    userId = toInt(toStr(uidStr).replace(/\D+/g, ''), 0);
  }
  const nickname = qqMergeField(bundle, 'nickname', profileOrder) ||
    (account && account.nickname && account.nickname !== 'QQ音乐用户' ? account.nickname : '') || '';
  const avatarUrl = qqMergeField(bundle, 'avatarUrl', profileOrder) ||
    (account && account.avatarUrl) || '';
  if (!nickname && !avatarUrl) {
    hostLog('profile.detail failed reason=empty_profile ' + qqBundleErrorSummary(bundle));
    throw new Error('获取账号资料失败：接口未返回昵称与头像，请稍后重试');
  }
  const signature = qqMergeField(bundle, 'signature', ['login', 'report', 'legacy', 'baseinfo', 'homepage']) || '';
  const followsVal = qqMergeField(bundle, 'follows', ['legacy', 'homepage']);
  const followedsVal = qqMergeField(bundle, 'followeds', ['legacy', 'homepage']);
  if (followsVal === undefined || followedsVal === undefined) {
    hostLog('profile.detail failed reason=counts_missing ' + qqBundleErrorSummary(bundle));
    throw new Error('获取账号资料失败：关注与粉丝数据暂不可用，请稍后重试');
  }
  const follows = followsVal;
  const followeds = followedsVal;
  const eventCount = qqMergeField(bundle, 'eventCount', ['homepage', 'legacy']) || 0;
  const birthdayMs = qqMergeField(bundle, 'birthdayMs', ['login', 'baseinfo', 'legacy', 'homepage']) || 0;
  const province = qqMergeField(bundle, 'province', ['login', 'baseinfo', 'legacy', 'homepage']) || 0;
  const city = qqMergeField(bundle, 'city', ['login', 'baseinfo', 'legacy', 'homepage']) || 0;
  let recentSongs = [];
  if (bundle.recent && bundle.recent.ok) {
    recentSongs = Array.isArray(bundle.recent.songs) ? bundle.recent.songs : [];
    hostLog('profile.recent mapped=' + recentSongs.length + ' rows=' + toInt(bundle.recent.count, 0));
    if (!recentSongs.length) hostLog('profile.recent empty reason=no_records');
  } else {
    hostLog('profile.recent empty reason=' + qqShortMsg((bundle.recent && bundle.recent.message) || 'request_failed'));
  }
  return {
    userId: userId,
    nickname: nickname,
    avatarUrl: avatarUrl,
    signature: signature,
    follows: follows,
    followeds: followeds,
    eventCount: eventCount,
    listenSongs: toInt(qqResolveListenSongs(bundle), 0),
    birthdayMs: birthdayMs,
    province: province,
    city: city,
    recentSongs: recentSongs,
  };
}

async function userLevel() {
  if (!hasLoginCookie()) throw new Error('获取账号等级失败：请先登录 QQ 音乐账号');
  const bundle = await fetchProfileBundle({ needRecent: false, needPower: true });
  if (bundle.notLoggedIn) throw new Error('获取账号等级失败：请先登录 QQ 音乐账号');
  if (bundle.login && bundle.login.invalid) throw new Error('获取账号等级失败：登录已失效，请重新登录 QQ 音乐账号');
  const powerOk = !!(bundle.power && bundle.power.ok && bundle.power.power);
  const p = powerOk ? bundle.power.power : null;
  const legacyLevel = bundle.legacy && bundle.legacy.ok ? bundle.legacy.fields.level : undefined;
  if (!powerOk && !(legacyLevel !== undefined && legacyLevel > 0)) {
    const summary = qqBundleErrorSummary(bundle);
    hostLog('profile.level failed ' + summary);
    throw new Error('获取账号等级失败：' + summary + '，请稍后重试');
  }
  const level = legacyLevel !== undefined && legacyLevel > 0 ? legacyLevel : (p ? p.level : 0);
  const progress = p ? (p.reachMaxLevel ? 1 : (p.nextValue > 0 ? Math.max(0, Math.min(1, p.currentValue / p.nextValue)) : 0)) : 0;
  if (!p) hostLog('profile.level degraded reason=' + qqShortMsg((bundle.power && bundle.power.message) || 'power_unavailable'));
  return {
    level: toInt(level, 0),
    progress: progress,
    listenSongs: toInt(qqResolveListenSongs(bundle), 0),
    nextPlayCount: p && p.nextValue > 0 ? p.nextValue : 0,
  };
}

function extractAccountFromLoginData(data, fallbackUin) {
  const fields = qqExtractFields(data);
  let uid = toStr(fields.qqUin || fallbackUin || fields.musicId || '');
  if (/^o\d+$/i.test(uid)) uid = uid.slice(1);
  uid = uid.replace(/\D+/g, '').replace(/^0+/, '');
  const vip = qqDetectVip(data).vip;
  return {
    loggedIn: true,
    userId: toInt(uid, 0),
    nickname: fields.nickname || '',
    avatarUrl: fields.avatarUrl || '',
    vip: vip,
  };
}

async function fetchAccountByCookie(candidateJar) {
  const r = await qqRequestUserInfo(candidateJar);
  if (!r.ok) return r;
  const acc = extractAccountFromLoginData(r.data, r.uin);
  try {
    await qqEnrichAccount(acc, r.data, candidateJar, r.uin);
  } catch (e) {
    hostLog('auth.enrich failed error=' + qqShortMsg(msgOf(e)));
  }
  if (!acc.nickname) acc.nickname = 'QQ音乐用户';
  return { ok: true, account: acc };
}

async function authAccount() {
  if (!hasLoginCookie()) return emptyAccount();
  let r;
  try {
    r = await fetchAccountByCookie(cookieJar);
  } catch (e) {
    // 网络异常时保留本地 Cookie（离线态），交给宿主区分「未登录」与「会话仍在」。
    throw e;
  }
  if (r.ok) {
    const acc = normalizeAccount(r.account);
    // 登录接口或兜底接口暂未返回昵称 / 头像时，不要用默认占位覆盖已缓存的真实资料。
    if (account && toInt(account.userId, 0) === acc.userId) {
      if ((!acc.nickname || acc.nickname === 'QQ音乐用户') &&
          account.nickname && account.nickname !== 'QQ音乐用户') {
        acc.nickname = account.nickname;
      }
      if (!acc.avatarUrl && account.avatarUrl) acc.avatarUrl = account.avatarUrl;
    }
    if (!acc.nickname) acc.nickname = 'QQ音乐用户';
    if (!acc.avatarUrl && acc.userId > 0) acc.avatarUrl = qlogoAvatar(acc.userId);
    if (!account || account.userId !== acc.userId || account.nickname !== acc.nickname ||
        account.avatarUrl !== acc.avatarUrl || account.vip !== acc.vip || account.loggedIn !== true) {
      account = acc;
      saveState();
    }
    return acc;
  }
  if (r.invalid) {
    cookieJar = {};
    account = null;
    saveState();
    return emptyAccount();
  }
  throw new Error('验证 QQ 音乐登录状态失败：' + (r.message || '请稍后重试'));
}

function authCookieHelp() {
  return {
    mode: 'multi',
    type: 'multi',
    summary: '需要整串 Cookie · 必须包含 uin 和 qm_keyst',
    steps: [
      '登录 y.qq.com',
      'F12',
      '网络 / Network',
      '刷新页面',
      '点「文档 / Doc」请求',
      '标头 / Headers',
      '请求标头 / Request Headers',
      '复制 / Copy Cookie 的整串值',
    ],
    placeholder: '整串 Cookie，包含 uin 和 qm_keyst',
  };
}

function authCookieExport() {
  if (!hasLoginCookie()) throw new Error('当前未登录，无法导出 Cookie');
  const cookie = cookieHeaderFromJar(cookieJar);
  if (!cookie) throw new Error('当前未登录，无法导出 Cookie');
  hostLog('cookie.export ok');
  return { cookie: cookie };
}

async function loginWithCookie(raw) {
  const text = toStr(raw);
  if (!text) throw new Error('请填写 Cookie，可粘贴完整 Cookie 或填写 uin=QQ号; qm_keyst=完整值');
  const candidateJar = parseCookieText(text);
  const key = loginKeyFromJar(candidateJar);
  const uin = loginUinFromJar(candidateJar);
  hostLog('auth.login.cookie uinPresent=' + (uin ? 'true' : 'false') + ' keyPresent=' + (key ? 'true' : 'false'));
  if (!key) {
    throw new Error('Cookie 中缺少 qm_keyst 或 qqmusic_key，请粘贴完整 Cookie，或填写 uin=QQ号; qm_keyst=完整值');
  }
  if (!uin) {
    throw new Error('Cookie 缺少 uin，请粘贴完整 Cookie，或填写 uin=QQ号; qm_keyst=完整值\n可用路径：网络 / Network → 文档 / Doc → 标头 / Headers → 请求标头 / Request Headers → 复制 / Copy Cookie 整串值');
  }
  const r = await fetchAccountByCookie(candidateJar);
  if (!r.ok) {
    if (r.missingUin) {
      throw new Error('Cookie 缺少 uin，请粘贴完整 Cookie，或填写 uin=QQ号; qm_keyst=完整值\n可用路径：网络 / Network → 文档 / Doc → 标头 / Headers → 请求标头 / Request Headers → 复制 / Copy Cookie 整串值');
    }
    throw new Error(r.message || 'Cookie 无效或已过期，未验证到 QQ 音乐账号信息，请重新复制');
  }
  // 校验通过后才替换并落盘，绝不把无效凭证写进 state.json。
  cookieJar = candidateJar;
  account = normalizeAccount(r.account);
  if (account.userId > 0 && !account.avatarUrl) account.avatarUrl = qlogoAvatar(account.userId);
  saveState();
  hostLog('login verified');
  return account;
}

async function logoutAccount() {
  cookieJar = {};
  account = null;
  qrSessions = {};
  delete state[STATE_COOKIE_KEY];
  delete state[STATE_ACCOUNT_KEY];
  saveState();
  hostLog('logged out');
  return { ok: true };
}

// ---------------------------------------------------------------------------
// 协议分发
// ---------------------------------------------------------------------------

function unsupportedEmptyPage() {
  return pageResult([], 0, false);
}

async function dispatch(method, params) {
  const m = toStr(method);
  const p = asMap(params);
  switch (m) {
    case 'handshake':
      return {
        protocol: PROTOCOL_VERSION,
        plugin: { id: PLUGIN_ID, name: PLUGIN_NAME, version: PLUGIN_VERSION },
        capabilities: CAPABILITIES,
      };
    case 'shutdown':
      return { ok: true };

    // 搜索
    case 'search.tracks':
      return await searchTracks(p);
    case 'search.artists':
      return await searchArtists(p);
    case 'search.albums':
      return await searchAlbums(p);
    case 'search.users':
      return await searchUsers(p);
    case 'search.playlists':
      return await searchPlaylists(p);
    case 'search.podcastShows':
      throw new Error('QQ 音乐插件暂不支持搜索播客节目');

    // 曲目 / 取流 / 歌词
    case 'track.detail':
      return await trackDetail(p);
    case 'stream.resolve':
      return await streamResolve(p);
    case 'lyric.get':
      return await lyricGet(p);

    // 歌单 / 推荐 / 榜单 / 私人 FM
    case 'playlist.get':
      return await playlistGet(p);
    case 'playlist.hot':
      return await playlistHot(p);
    case 'playlist.user':
      return await playlistUser(p);
    case 'playlist.likedIds':
      return await playlistLikedIds(p);
    case 'playlist.tracks':
      return await playlistTracks(p);
    case 'playlist.create':
      return await playlistCreate(p);
    case 'playlist.update':
      return await playlistUpdate(p);
    case 'playlist.delete':
      return await playlistDelete(p);
    case 'playlist.reorder':
      return await playlistReorder(p);
    case 'playlist.subscribe':
      return await playlistSubscribe(p);
    case 'like.set':
      return await likeSet(p);
    case 'recommend.playlists':
      return await recommendPlaylists();
    case 'recommend.daily':
      return await recommendDaily();
    case 'recommend.fm':
      return await recommendFm();
    case 'fm.trash':
      return await fmTrash(p);
    case 'charts.list':
      return await chartsList();

    // 艺人 / 专辑 / MV
    case 'artist.detail':
      return await artistDetail(p);
    case 'artist.songs':
      return await artistSongs(p);
    case 'album.detail':
      return await albumDetail(p);
    case 'mv.detail':
      return await mvDetail(p);

    // 评论
    case 'comments.get':
      return await commentsGet(p);
    case 'comments.add':
      return await commentsAdd(p);
    case 'comments.delete':
      return await commentsDelete(p);

    // 账号
    case 'auth.state':
      return { hasSession: hasLoginCookie(), loggedIn: hasLoginCookie() };
    case 'auth.account':
      return await authAccount();
    case 'user.detail':
      return await userDetail(p);
    case 'user.level':
      return await userLevel();
    case 'user.follows':
      return await userFollows(p);
    case 'user.followers':
      return await userFollowers(p);
    case 'user.subscribedArtists':
      return await subscribedArtists(p);
    case 'user.subscribedAlbums':
      return await subscribedAlbums(p);
    case 'user.events':
      hostLog('social.events unsupported reason=no_reliable_api');
      throw new Error('QQ 音乐暂不支持查看用户动态');
    case 'auth.cookie.help':
      return authCookieHelp();
    case 'auth.cookie.export':
      return authCookieExport();
    case 'auth.login.cookie':
      return { ok: true, account: await loginWithCookie(toStr(p.raw || p.cookie)) };
    case 'auth.logout':
      return await logoutAccount();
    case 'auth.qr.create':
      return await authQrCreate(p);
    case 'auth.qr.poll':
      return await authQrPoll(p);
    case 'auth.login.phone':
    case 'auth.login.sms':
    case 'auth.sms.send':
      throw new Error('QQ 音乐插件不支持手机号或短信验证码登录，请使用扫码或 Cookie 登录');

    // 未声明能力：宿主已隐藏入口；直接调用抛出明确的不支持错误，不返回假空结构。
    case 'podcast.recommend':
    case 'podcast.episodes':
    case 'podcast.subscribed':
    case 'podcast.recentVoices':
    case 'recommendPodcasts':
      throw new Error('QQ 音乐插件暂不支持播客功能');
    case 'track.wiki':
      throw new Error('QQ 音乐插件暂不支持歌曲百科');

    default:
      throw new Error('QQ 音乐插件不支持的方法：' + (m || '(空)'));
  }
}

loadState();

module.exports = { dispatch: dispatch };