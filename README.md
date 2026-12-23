# QQ音乐插件 | Music-Plugin-QQMusic

**「音乐」播放器的 QQ音乐在线源插件仓库**：与主程序仓库 [`ciaotanjiajun/Music`](https://github.com/ciaotanjiajun/Music) 完全分离，只维护「`qqmusic`」这一个在线源，源码位于 `plugins/qqmusic/plugin.js`。单文件 JavaScript，同一份脚本在 Windows 与 Android 宿主「QuickJS 运行时」上运行，联网统一通过宿主提供的 `musicHost.request`，不依赖任何平台专属二进制。

其他在线源不在本仓库 | 每个在线源独立一个插件仓库，互不牵连。

> [!IMPORTANT]
> ### 免责与分发来源声明
>
> 1. **零中转服务器**：本仓库只分发 JavaScript 插件脚本，**不设立、不运营、不持有任何用于存储、托管或分发音频流、歌词、封面或元数据的服务器**。
> 2. **数据源直连**：插件在运行时由用户本机**直接向 QQ音乐公开网页接口请求**曲目信息、封面、歌词与音频流；用户自行填写的账号 Cookie「`qm_keyst` / `qqmusic_key` 等」只保存在用户本机「宿主数据目录 `<数据根>/plugins/qqmusic/state.json`」，插件日志不会输出 Cookie 或凭证。
> 3. **原包与安全**：插件不对在线源返回的任何内容做二次打包、注入或篡改，不内置任何账号、密钥或绕过付费、版权与 DRM 限制的逻辑。
> 4. **版权与合规**：所有音频、歌词、封面、商标的版权均归各自权利人所有。用户需自行判断使用场景的合法性，并遵守 QQ音乐的服务条款与版权规范。**本插件与 QQ音乐官方（腾讯音乐娱乐集团及其关联公司）无任何隶属、授权或合作关系。**
> 5. **用途限制**：本仓库及插件仅供技术研究学习及交流使用，严禁用于任何商业用途或非法牟利行为。

## 目录

- [QQ音乐插件 | Music-Plugin-QQMusic](#qq音乐插件--music-plugin-qqmusic)
  - [目录](#目录)
  - [特性概览](#特性概览)
  - [支持能力](#支持能力)
  - [安装](#安装)
  - [插件协议](#插件协议)
  - [发布与 CI](#发布与-ci)
  - [已知限制](#已知限制)
  - [免责声明](#免责声明)

## 特性概览

- **免登录可用 + 可选 Cookie 登录**：无需账号即可搜索曲目 / 歌手 / 专辑、查看曲目详情、取流播放免费歌曲、获取行级歌词与翻译、浏览热门歌单 / 推荐歌单 / 每日推荐 / 排行榜、查看歌手与专辑、浏览只读评论；登录采用 **Cookie（`qm_keyst` / `qqmusic_key`）**，扫码、手机号、短信验证码登录未实现，也未在 `@capabilities` 中声明。
- **在线搜索**：歌曲搜索走 `client_search_cp`「`cr=1&new_json=1`」，返回带封面、时长、歌手与专辑 ID 的完整曲目；歌手与专辑独立检索，支持分页；`search.users` / `search.playlists` / `search.podcastShows` 返回空分页结构，不伪造数据。
- **曲目详情**：`track.detail` 通过 `fcg_play_single_song.fcg` 批量拉取完整曲目信息，失败时仅对小批量走 `music.pf_song_detail_svr/get_song_detail_yqq` 后备；缺失的曲目跳过，不阻塞其余结果。
- **播放取流**：`stream.resolve` 按音质优先级「`br>=999000` 且有无损资源时 `F000` 无损 → `M800` 320k → `M500` 128k → `C400` AAC；`br>=320000` 时 `M800` → `M500` → `C400`；否则 `M500` → `C400`」逐个请求 `vkey.GetVkeyServer/CgiGetVkey`，拿到非空 `purl` 立即返回 `{ "<id>": { url, headers } }`，自动附带 `User-Agent` 与 `Referer: https://y.qq.com/`。`filename` 使用曲目真实 `file.media_mid`（旧榜单接口缺失时补查完整详情），避免拿到不可播地址。
- **版权 / VIP 失败提示**：不绕过付费、会员或 DRM 限制。未登录遇到 VIP / 付费歌曲提示「该歌曲为 VIP/付费歌曲，请先登录 QQ 音乐账号后再试」；已登录但无权益提示「该歌曲受版权或会员权益限制，当前账号暂无播放权限（需 VIP 或购买）」；其余受版权或暂不提供播放的歌曲返回可读错误，而不是空地址。
- **行级歌词 + 翻译**：`lyric.get` 走 `music.musichallSong.PlayLyricInfo/GetPlayLyricInfo` 取 Base64 的 `lyric / trans / roma`，内置纯 JavaScript Base64 → UTF-8 解码与 HTML 实体清理；接口失败时回退 `fcg_query_lyric_new.fcg`。QQ音乐当前不提供逐字歌词（YRC）给本插件，`yrc / ytlrc / yromalrc` **始终返回空字符串**，由宿主自动回退按行线性进度；音译 `roma` 若为二进制或不可读内容会被丢弃，不输出乱码。无歌词时返回空歌词与明确 `message`。
- **歌单 / 推荐 / 每日推荐**：`playlist.get` 使用 `music.srfDissInfo.DissInfo/CgiGetDiss` 分页拉取歌单详情与曲目（旧 `fcg_ucc_getcdinfo_byids_cp` 作为后备）；`playlist.hot` 取音乐馆热门歌单；`recommend.playlists` 取推荐歌单广场并带热门推荐后备；`recommend.daily` 取推荐流歌曲卡片并批量补齐详情，登录态下随账号个性化，匿名也可用「声明 `recommend.public`」，另保留 Mac 首页「今日私享 / 每日30首」歌单解析作为后备。
- **排行榜**：`charts.list` 返回 QQ音乐官方榜单，并映射为伪歌单 ID「`2000000000 + topid`」；宿主打开榜单时调用 `playlist.get` 自动识别伪 ID 并返回 `{ info, tracks }`，曲目详情与播放取流链路同普通歌曲。
- **歌手 / 专辑**：`artist.detail` / `artist.songs` 走 `music.web_singer_info_svr/get_singer_detail_info` 返回歌手资料、热门歌曲与分页歌曲列表；`album.detail` 一次请求同时取专辑信息与完整曲目列表。
- **只读评论**：`comments.get` 展示热门评论与分页评论，字段映射为协议 `SourceComment`；未声明 `comment` 能力，`comments.add` / `comments.delete` 明确提示「仅支持浏览评论」。
- **账号体系**：声明 `auth / auth.cookie`——`auth.login.cookie` 支持粘贴完整 Cookie 或仅 `qm_keyst` 字段值；**先调用 `GetLoginUserInfo` 校验登录态有效后再落盘 `state.json`**，校验失败不覆盖旧凭证；`auth.account` 在 Cookie 失效时清理本地登录态，网络异常时保留本地会话供宿主显示离线态；`auth.logout` 清理 Cookie 与账号缓存。
- **纯 JavaScript**：脚本内置 Base64 / UTF-8 解码与 HTML 实体清理工具，无任何宿主扩展依赖；不使用 `fetch`、Node API 或平台专属二进制，联网统一走 `musicHost.request`，可在 QuickJS 宿主运行。

## 支持能力

当前源码：[`plugins/qqmusic/plugin.js`](plugins/qqmusic/plugin.js)。

`@capabilities`：`search, track, stream, lyric, recommend, recommend.public, artist, album, chart, auth, auth.cookie`

| 能力 | 协议方法 | 状态 | 说明 |
|---|---|---|---|
| 搜索 | `search.tracks`、`search.artists`、`search.albums` | ✅ 已实现 | 支持分页；`search.users` / `search.playlists` / `search.podcastShows` 返回空结构 |
| 曲目 | `track.detail` | ✅ 已实现 | 批量获取完整曲目 DTO（含封面、时长、歌手 / 专辑 ID、标签） |
| 取流 | `stream.resolve` | ✅ 已实现 | 按音质优先级降级；VIP / 版权限制返回可读错误，不绕过付费或 DRM |
| 歌词 | `lyric.get` | ✅ 已实现 | 行级 LRC + 翻译；`yrc / ytlrc / yromalrc` 恒为空串，宿主回退线性进度 |
| 推荐 | `recommend.daily`、`recommend.playlists` | ✅ 已实现 | 声明 `recommend.public`，匿名可用；每日推荐随登录态个性化 |
| 榜单 | `charts.list`、`playlist.get`（伪歌单 ID） | ✅ 已实现 | 伪歌单 ID 为 `2000000000 + topid` |
| 歌单 | `playlist.get`、`playlist.hot` | ✅ 已实现 | 只读浏览歌单；旧接口隐私限制时走 `CgiGetDiss` |
| 歌手 / 专辑 | `artist.detail`、`artist.songs`、`album.detail` | ✅ 已实现 | 歌手热门歌曲、分页歌曲、专辑详情与完整曲目 |
| 评论 | `comments.get` | 👁 只读 | 未声明 `comment` 能力；`comments.add` / `comments.delete` 返回明确错误 |
| 账号 | `auth.state`、`auth.account`、`auth.login.cookie`、`auth.logout` | ✅ 已实现 | Cookie 登录；有效后落盘，登出清理；不声明 `auth.qr` |
| 歌单管理 / 收藏 | `playlist.tracks`、`playlist.create`、`playlist.update`、`playlist.delete`、`playlist.reorder`、`playlist.subscribe`、`like.set` | ⛔ 未实现 | 未声明 `playlist` 能力，宿主不展示对应入口；直接调用返回可读错误 |
| 其他 | `recommend.fm`、`auth.qr.*`、`user.*`、`track.wiki`、`podcast.*` | ⛔ 未实现 / 空结构 | 不声明 `fm`、`auth.qr`、`user`、`wiki`、`podcast` 能力，避免宿主出现入口后报错 |

说明：

- 插件分正式版 | 测试版双通道，随宿主「设置 → 更新渠道」切换；稳定版只接收正式版本，测试版可额外接收测试版更新。
- 当前 QQ音乐公开接口对匿名用户可播放的曲目有限；实际可用音质与曲目范围取决于歌曲版权、账号登录态与会员权益，本插件不会绕过这些限制。
- QQ音乐没有向本插件提供逐字歌词（YRC）；`yrc / ytlrc / yromalrc` 恒为空串，宿主将自动使用行级歌词的线性进度展示。

## 安装

- 应用内「设置 → 插件管理」或插件页的「官方插件」卡片一键安装 | 更新（需主程序 `official_plugins.json` 已登记本仓库）：宿主会从本仓库最新 Release 下载 `qqmusic.js` 并比较 `@version`。
- 手动安装地址：<https://github.com/ciaotanjiajun/Music-Plugin-QQMusic/releases/latest/download/qqmusic.js>
- 也可以在播放器插件页「＋」里「从地址导入」或「从文件导入」该 `.js`（Android 走 SAF）。
- 安装后落盘在宿主数据目录 `<数据根>/plugins/qqmusic/`（`plugin.js` | `manifest.json` | `state.json`）；Windows 与 Android 完全同构。

> [!NOTE]
> 目前主程序 `official_plugins.json` 仅登记了 `netease` 与 `bilibili`；在软件侧未加入 `qqmusic` 条目之前，请先使用「从地址导入」或「从文件导入」。Cookie 登录请粘贴 QQ音乐网页版登录后的完整 Cookie，或仅粘贴 `qm_keyst` / `qqmusic_key` 字段值。

## 插件协议

- 单文件 UTF-8 JavaScript，头部 JSDoc 声明 `@id` | `@name` | `@version` | `@description` | `@author` | `@capabilities` | `@updateUrl`；
- 导出 `module.exports = { dispatch(method, params) }`，实现协议 v1 的 `handshake` 与 `shutdown`；
- 当前 `qqmusic` 插件实现的方法：`handshake`、`search.tracks` | `search.artists` | `search.albums`（`search.users` | `search.playlists` | `search.podcastShows` 返回空）、`track.detail`、`stream.resolve`、`lyric.get`、`playlist.get` | `playlist.hot`、`recommend.playlists` | `recommend.daily`、`charts.list`、`artist.detail` | `artist.songs`、`album.detail`、`comments.get`（`comments.add` | `comments.delete` 明确提示不支持）、`auth.state` | `auth.account` | `auth.login.cookie` | `auth.logout`（`auth.qr.*` | `auth.login.phone` | `auth.login.sms` | `auth.sms.send` 明确提示仅支持 Cookie 登录）、`shutdown` 等；
- 未声明能力对应的只读方法返回空结构（如 `playlist.user`、`playlist.likedIds`、`track.wiki`、`user.detail`、`user.level` 等）；歌单增删改与收藏等 mutation 方法返回可读错误，不伪造成功；
- 完整协议与宿主 API 见主程序仓库的 [`docs/PLUGIN_PROTOCOL.md`](https://github.com/ciaotanjiajun/Music/blob/main/docs/PLUGIN_PROTOCOL.md)；
- 第三方可以按同一协议自写在线源插件，通过宿主插件页导入即可运行。

## 发布与 CI

推送 `main` 后由 GitHub Actions 自动发布，产物为 `qqmusic.js`（内容与 `plugins/qqmusic/plugin.js` 完全一致，由工作流复制并校验版本号与 SHA-256）。沿用与主程序一致的双通道口径：

| 通道 | `@version` 格式 | Git Tag | Release 类型 |
|---|---|---|---|
| 正式版 | `YYYY.MM.DD` | `qqmusic-vYYYY.MM.DD` | 普通 GitHub Release，设为 **Latest**，随 `qqmusic.js` 发布 |
| 测试版 | `YYYY.MM.DD.N`（`N` 为当天第 N 版） | `qqmusic-vYYYY.MM.DD.N` | **Pre-release**，不影响 Latest，仅供手动下载验收 |

- 工作流文件：`.github/workflows/release-qqmusic.yml`；触发路径 `plugins/qqmusic/plugin.js` 与工作流自身，也支持 `workflow_dispatch` 手动触发。
- 工作流会校验：`@version` 格式、`plugin.js` 与 `PLUGIN_VERSION` 一致、`@id` / `@name` / `@updateUrl` 元数据完整、JavaScript 语法检查、`qqmusic.js` 的 SHA-256。
- 同一 tag 已存在时禁止覆盖：若已上传资产摘要与本次不同，工作流直接失败；必须递增 `@version` 后重新发布。
- 宿主的「检查更新」与「一键更新」只接收正式版本；测试版仅供手动下载与测试，不进入正式版在线更新通道。

## 已知限制

- **仅 Cookie 登录**：未实现扫码、手机号、短信验证码登录，未声明 `auth.qr`；Cookie 登录需用户自行从已登录的 QQ音乐网页版获取，且必须包含 `qm_keyst` 或 `qqmusic_key`（支持只粘贴该字段值）。若宿主登录页仍显示 `MUSIC_U` 提示文字，请忽略该提示，直接粘贴 QQ音乐 Cookie 或 `qm_keyst` / `qqmusic_key` 字段值。
- **登录态校验依赖公开接口**：`GetLoginUserInfo` 返回失效（如 `1000`）时清理本地 Cookie；网络异常时保留本地 Cookie，由宿主区分「离线」与「未登录」。没有真实账号 Cookie 时只能验证无效 Cookie 拒绝与本地持久化逻辑，无法在仓库 CI 中覆盖有效账号路径。
- **歌单管理未实现**：未声明 `playlist` 能力，不支持新建 / 修改 / 删除歌单、歌单增删歌曲、收藏歌手 / 专辑或红心；`playlist.tracks` 属于歌单 mutation，直接调用返回可读错误。`playlist.user` / `playlist.likedIds` 返回空列表。
- **评论只读**：未声明 `comment` 能力，只支持 `comments.get` 浏览热门与分页评论，不支持发评论、删除评论。
- **无逐字歌词**：`yrc / ytlrc / yromalrc` 恒为空字符串，宿主自动回退按行线性进度；部分歌曲无翻译或音译为正常情况，`roma` 若为加密 / 二进制内容会被丢弃避免乱码。
- **取流与音质限制**：能否播放及最高音质取决于歌曲版权、地区、账号登录态与会员权益；匿名只能播放免费歌曲的标准音质，VIP / 付费歌曲会返回可读错误而不会绕过限制。取流 URL 由 QQ音乐动态签发并带时效，需使用 `stream.resolve` 返回的 `headers`（`User-Agent`、`Referer`）播放。
- **每日推荐与匿名可用性**：`recommend.daily` 声明 `recommend.public`，匿名也可获取推荐流歌曲；登录后随账号个性化。每日推荐内容与歌单可用性由 QQ音乐接口决定，接口调整时可能变化；没有结果时返回明确错误，不伪造数据。
- **专辑 / 歌手 / 榜单字段**：榜单 `updateFrequency` 暂为空字符串（列表接口不下发，避免编造更新频率）；部分热门歌单接口不返回创建者昵称时 `creatorName` 为空字符串。
- **平台接口变动**：使用 QQ音乐公开网页接口（`c.y.qq.com` / `u.y.qq.com` / `y.gtimg.cn`），不保证接口长期稳定；接口变更时可能需要更新插件版本适配。
- **宿主登记**：主程序 `official_plugins.json` 需由软件会话加入 `qqmusic` 条目后，官方插件卡片才可直接发现与一键安装；本仓库不改主程序。

## 免责声明

1. **用途限制**：本仓库及插件仅供技术研究学习及交流使用，严禁用于任何商业用途或非法牟利行为。
2. **无官方隶属关系**：文中提及的「QQ音乐」等商标及产品名称，其商标权与著作权均归腾讯音乐娱乐集团及其关联公司所有；本插件是「音乐」播放器的第三方在线源插件，与 QQ音乐官方无任何隶属、授权、赞助或合作关系。
3. **第三方实现**：在线接口为个人学习实现，不保证可用性与持续兼容，使用风险由使用者自行承担；插件不提供任何绕过付费、版权、会员或 DRM 限制的能力。
4. **数据与隐私**：用户 Cookie 仅保存在本机宿主数据目录的 `state.json`，不会上传到本仓库或任何中转服务器；请勿在公开渠道分享自己的 Cookie。