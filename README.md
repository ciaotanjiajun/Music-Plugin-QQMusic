# QQ音乐插件 | Music-Plugin-QQMusic

**「音乐」播放器的 QQ音乐在线源插件仓库**：与主程序仓库 [`ciaotanjiajun/Music`](https://github.com/ciaotanjiajun/Music) 完全分离，只维护「`qqmusic`」这一个在线源，源码位于 `plugins/qqmusic/plugin.js`。单文件 JavaScript，同一份脚本在 Windows 与 Android 宿主「QuickJS 运行时」上运行，联网统一通过宿主提供的 `musicHost.request`，不依赖任何平台专属二进制。

其他在线源不在本仓库 | 每个在线源独立一个插件仓库，互不牵连。

> [!IMPORTANT]
> ### 免责与分发来源声明
>
> 1. **零中转服务器**：本仓库只分发 JavaScript 插件脚本，**不设立、不运营、不持有任何用于存储、托管或分发音频流、歌词、封面或元数据的服务器**。
> 2. **数据源直连**：插件在运行时由用户本机**直接向 QQ音乐公开网页接口请求**曲目信息、封面、歌词与音频流；用户通过 Cookie 或扫码登录取得的账号凭证只保存在用户本机「宿主数据目录 `<数据根>/plugins/qqmusic/state.json`」，插件日志不会输出 Cookie 或凭证。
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

- **免登录可用 + 可选账号登录**：无需账号即可搜索曲目 / 歌手 / 专辑、查看曲目详情、取流播放免费歌曲、获取逐词歌词、行级歌词与翻译、浏览热门歌单 / 推荐歌单 / 每日推荐 / 排行榜、收听私人 FM、查看歌手与专辑、查看和发表评论、播放 MV；账号登录支持 **Cookie 登录**、**微信扫码登录** 与 **QQ 扫码登录**，均先校验登录态有效后再落盘 `state.json`，登出清理凭证。Cookie 登录要求整串 Cookie 同时包含 `uin` 与 `qm_keyst` 或 `qqmusic_key`；`auth.cookie.help` 返回获取步骤，`auth.cookie.export` 在已登录时导出可重新登录的完整 Cookie，未登录返回明确错误。手机号 / 短信验证码登录没有稳定公开 Web 接口，未实现也未在 `@capabilities` 中声明。
- **扫码登录说明**：`auth.qr.create` / `auth.qr.poll` 支持微信扫码与 QQ 扫码两种方式，`auth.qr.create` 可选传入 `{ "channel": "wechat" | "qq" }`，未传时默认保持微信通道；传入未知通道会返回明确错误，不静默回退。返回值在 `key` / `url` 之外补充 `hint`（微信「请使用微信扫码登录」、QQ「请使用 QQ 扫码登录」）、`channel` 与固定顺序的 `channels`（`[{"id":"wechat","label":"微信扫码"},{"id":"qq","label":"QQ 扫码"}]`），旧宿主忽略新增字段时仍保持微信扫码可用。微信通道沿用 QQ音乐网页登录使用的微信开放平台二维码接口；QQ 通道通过 QQ 音乐网页登录使用的 QQ Connect 网页扫码接口申请可直接编码渲染的二维码链接并轮询，扫码确认后使用 `QQConnectLogin.LoginServer/QQLogin` 换取 QQ 音乐登录凭证，再走与 Cookie 登录相同的 `GetLoginUserInfo` 校验与 `state.json` 持久化流程。轮询会话按 `key` 隔离，过期、取消、拒绝、风控与网络异常返回可读错误；二维码 5 分钟内有效，过期后需重新生成。
- **在线搜索**：`search.tracks` / `search.artists` / `search.albums` / `search.users` / `search.playlists` 通过 `music.search.SearchCgiService` 请求，优先 `DoSearchForQQMusicMobile` 并兼容 `DoSearchForQQMusicDesktop` 响应回退；歌曲 / 歌手 / 专辑分别映射 `item_song`、`singer`、`item_album`，用户搜索（`search_type=8`）映射 `item_user`（`uin → userId`、`title → nickname`、`pic → avatarUrl`、`subtitle → signature`，行内未下发的统计字段填 0，不伪造昵称头像），歌单搜索（`search_type=3`）映射 `item_songlist`（`dissid`、`dissname`、`logo`、`songnum`、`nickname`），返回完整曲目、歌手、专辑、用户与歌单。分页按 `offset` / `limit` 换算页码并支持任意偏移，`total` 取自响应 `meta.sum`，`hasMore` 按已消费条数与 `total` 计算；匿名搜索遇到 QIMEI36 空页会更换 QIMEI36 重试，IP 限流（业务码 2001）返回明确可读错误并提示稍后重试或登录，登录态下 `comm.uid` 与 Cookie 数字 uin 保持一致以使用账号配额；`search.podcastShows` 没有稳定公开的播客搜索接口，直接调用抛出明确不支持错误。
- **曲目详情**：`track.detail` 通过 `fcg_play_single_song.fcg` 批量拉取完整曲目信息，失败时仅对小批量走 `music.pf_song_detail_svr/get_song_detail_yqq` 后备；缺失的曲目跳过，不阻塞其余结果。
- **播放取流**：`stream.resolve` 按音质优先级「`br>=999000` 且有无损资源时 `F000` 无损 → `M800` 320k → `M500` 128k → `C400` AAC；`br>=320000` 时 `M800` → `M500` → `C400`；否则 `M500` → `C400`」逐个请求 `vkey.GetVkeyServer/CgiGetVkey`，拿到非空 `purl` 立即返回 `{ "<id>": { url, headers } }`，自动附带 `User-Agent` 与 `Referer: https://y.qq.com/`。`filename` 使用曲目真实 `file.media_mid`（旧榜单接口缺失时补查完整详情），避免拿到不可播地址。
- **版权 / VIP 失败提示**：不绕过付费、会员或 DRM 限制。未登录遇到 VIP / 付费歌曲提示「该歌曲为 VIP/付费歌曲，请先登录 QQ 音乐账号后再试」；已登录但无权益提示「该歌曲受版权或会员权益限制，当前账号暂无播放权限（需 VIP 或购买）」；其余受版权或暂不提供播放的歌曲返回可读错误，而不是空地址。
- **逐词歌词 + 翻译 + 音译**：`lyric.get` 优先走 `music.musichallSong.PlayLyricInfo/GetPlayLyricInfo`，请求 `qrc:1` 获取 QRC 格式内容，内置纯 JavaScript 私有 3DES 解密、zlib inflate 与 Base64 → UTF-8 解码；主歌词、翻译、罗马音只要拿到 QRC 内容，即分别转换为 `yrc`、`ytlrc`、`yromalrc`，保留行起始 / 时长、每个词的原始绝对毫秒起始 / 时长与标记，输出格式为 `[行起始ms,行时长ms](词起始ms,词时长ms,标记)词文本`；同时继续输出行级 `lrc`、`translated`、`romaji` 作为回退和无逐词数据时的兜底。`getTrackRaw` 失败或缺少 `mid` 时会重新查询曲目详情再取歌词。`roma` 音译仅在 `withRomaji:true` 时返回 `romaji` 与 `yromalrc`，`withRomaji:false` 严格返回空字符串；QRC 内容为空、字段缺失、解密失败或格式异常时对应逐词字段返回空字符串，不抛出异常，不影响现有歌词获取逻辑。已登录请求返回空歌词或异常时先自动重试无 Cookie 请求，仍为空再回退 `fcg_query_lyric_new.fcg` 且备用请求不携带 Cookie，避免被失效登录态连带拒绝；备用接口没有 `roma` 时不伪造音译。每次尝试都会写设备日志，记录 `id`、`mid`、状态码、HTTP 状态、响应长度与解析结果，不打印完整响应正文、Cookie、密钥或密文；接口失败、HTTP 非 200、空歌词与解析失败分别归类，仍为空或音译解密失败时保留明确 `message` 而不是空串，宿主「重试歌词」会重新拉取而不缓存空结果。
- **歌单 / 推荐 / 每日推荐 / 私人 FM**：`playlist.get` 使用 `music.srfDissInfo.DissInfo/CgiGetDiss` 分页拉取歌单详情与曲目（旧 `fcg_ucc_getcdinfo_byids_cp` 作为后备）；`playlist.hot` 取音乐馆热门歌单；`recommend.playlists` 取推荐歌单广场并带热门推荐后备；`recommend.daily` 取推荐流歌曲卡片并批量补齐详情，免费可播曲目优先排列，登录态下随账号个性化，匿名也可用「声明 `recommend.public`」。`recommend.fm` 使用 `music.recommend.TrackRelationServer/GetRadarSong` 分页并跨页去重，免费可播曲目优先排列，整页均为 VIP 曲目时自动翻页寻找可播内容，实现「下一首」持续换歌；登录态下空结果回退 `get_radio_track`。`fm.trash` 通过 `music.feedback.FeedbackBlack/AddDislike` 标记不喜欢，需要登录。
- **歌单管理与收藏**：`playlist.user` 读取用户自建歌单（含「我喜欢」），`playlist.likedIds` 分页读取红心歌曲；登录后支持 `playlist.tracks` 增删歌曲、`playlist.create` 新建歌单、`playlist.update` 改名 / 改简介（按 `mask=95` 原样回传封面、标签与公开状态）、`playlist.delete` 删除歌单、`playlist.subscribe` 收藏 / 取消收藏歌单、`like.set` 红心 / 取消红心。`playlist.reorder` 没有稳定的公开网页接口，直接调用会返回明确不支持错误，不做有数据风险的删后重加。
- **排行榜**：`charts.list` 返回 QQ音乐官方榜单，并映射为伪歌单 ID「`2000000000 + topid`」；宿主打开榜单时调用 `playlist.get` 自动识别伪 ID 并返回 `{ info, tracks }`，曲目详情与播放取流链路同普通歌曲。
- **歌手 / 专辑 / MV**：`artist.detail` / `artist.songs` 走 `music.web_singer_info_svr/get_singer_detail_info` 返回歌手资料、热门歌曲与分页歌曲列表；`album.detail` 一次请求同时取专辑信息与完整曲目列表。`mv.detail` 使用曲目信息缓存的 `mvId → vid` 映射，调用 `video.VideoDataServer/get_video_info_batch` 与 `music.stream.MvUrlProxy/GetMvUrls` 解析当前可用的最高清晰度直链及多清晰度地址。
- **评论读写**：`comments.get` 展示热门评论与分页评论，字段映射为协议 `SourceComment`；登录后支持 `comments.add` 发表评论与 `comments.delete` 删除评论，未登录时返回可读的登录提示。
- **账号体系**：声明 `auth / auth.cookie / auth.qr`——`auth.cookie.help` 返回整串 Cookie 获取说明与占位文案；`auth.login.cookie` 必须同时包含 `uin` 或 `qqmusic_uin` / `p_uin` 与 `qm_keyst` 或 `qqmusic_key`，缺少 `uin` 时直接报错且不发送校验请求；**先调用 `GetLoginUserInfo` 校验登录态有效后再落盘 `state.json`**，校验日志仅记录 `req_0.code`、顶层 `code` 与是否缺 `uin`，不打印 key 或 Cookie，校验失败不覆盖旧凭证；`auth.cookie.export` 在已登录时返回当前账号完整 Cookie 供重新登录，未登录返回「当前未登录，无法导出 Cookie」；`auth.qr.create` / `auth.qr.poll` 完成微信扫码与 QQ 扫码（`auth.qr.create` 可选 `channel`，默认微信，返回 `hint` / `channel` / `channels`）、换取凭证并同样校验后持久化 Cookie；`auth.account` 在 Cookie 失效时清理本地登录态，网络异常时保留本地会话供宿主显示离线态；`auth.logout` 清理 Cookie、账号缓存与二维码会话，导出随即报未登录。账号资料由 `user.detail` / `user.level` 读取：`GetLoginUserInfo` 完整解析 `data.info` 中的昵称、头像、VIP、QQ 号与音乐 UID，`GetLoginUserInfo` 缺昵称时用 `get_user_baseinfo_v2` / 旧主页接口兜底，已有缓存昵称不会被「QQ音乐用户」覆盖；`user.detail` 传入他人 `uid`（或未登录查询公开用户）时通过 `GetHomepageHeader` 返回真实昵称、头像、签名、关注 / 粉丝 / 动态计数，查询本人且已登录时聚合 `fcg_get_profile_homepage`、`GetHomepageHeader`、`GetProfileReport`、`GetPlayRecentlyInfo`，返回真实签名、关注 / 粉丝 / 动态 / 听歌量、生日、6 位省市区代码与最多 30 首带可播字段的最近在听歌曲，最近在听按歌曲 id 去重并保持接口返回的最近播放顺序；未登录返回明确登录错误，Cookie 失效返回登录失效错误，资料源全部失败或关注 / 粉丝计数缺失时返回明确重试错误，不再用空对象或全 0 伪装失败，最近在听接口失败或确实无记录时返回空数组并记录日志，不导致 `user.detail` 整体失败；`user.level` 使用 `QueryLevelDetailPage` 与旧资料接口返回等级、听歌量、升级进度与下一等级所需听歌量，并与 `user.detail` 保持同一听歌量口径，未登录、Cookie 失效或等级源全部不可用时返回明确错误，不再返回全 0。
- **社交关系与收藏**：登录后声明 `user.follows` / `user.followers`。`user.follows` 通过 `music.concern.RelationList/GetFollowSingerList` 与 `GetFollowUserList` 分页拉取关注歌手和关注用户，按旧主页资料中的 `followsingernum` / `followusernum` 分项计数换算 `From` / `Size` 并合并去重保序，返回与 `SourceUserInfo` 对齐的条目，条目带稳定去重 id，缺少的统计字段填 0，不伪造昵称头像；`user.followers` 使用 `GetFansList` 返回真实粉丝列表，不再调用已返回 HTTP 404 的旧 `friend_follow_or_listen_list.fcg`；接口返回空列表但与总计数矛盾时抛出明确错误，不静默返回截断后的空数组。`user.subscribedArtists` 使用 `GetFollowSingerList`，对缺少数字 SingerID 的行通过 `GetHomepageHeader`（按 `MID`）解析真实歌手数字 ID（仅接受明确的 `SingerID`，不使用 `Uin` 或泛型 `id` 兜底），去重后在返回前补齐真实 `albumCount` / `mvCount`：优先使用列表行明确返回的有效计数，缺失时按每批 4 个受控并发调用 `get_singer_detail_info`（`fetchSingerData(id, 0, 1)`，固定传 `num=1` 避免部分歌手在 `num=0` 时返回错误码 `500013`）读取 `data.total_album` / `data.total_mv` 并按歌手 ID 缓存；对 `500013`、超时与临时网络错误最多重试 2 次并带短间隔退避，重试后仍失败、响应缺少统计字段时抛出可重试的明确错误，不把未知数量伪装成 0；返回可打开 `artist.detail` / `artist.songs` 的 `SourceArtist`；`user.subscribedAlbums` 优先使用 `music.musicasset.AlbumFavRead/GetAlbumFavInfo_v2`，对仅含 `mid` 的条目通过 `GetAlbumDetail`（按 `albumMid`）解析真实数字 `albumID`，失败时回退 `fcg_get_profile_order_asset.fcg` 并返回可打开 `album.detail` 的 `SourceAlbum`；解析不到真实数字 ID 时抛出明确错误，不再生成合成哈希 ID，也不会被旧接口的空列表掩盖。网络失败、未登录、Cookie 失效、解析失败与隐私锁定均抛出明确错误，只有接口成功且确实没有数据时才返回空数组；`user.events` 目前没有可靠的公开动态列表接口，不声明能力并抛出明确不支持错误。
- **纯 JavaScript**：脚本内置 Base64 / UTF-8 解码与 HTML 实体清理工具，无任何宿主扩展依赖；不使用 `fetch`、Node API 或平台专属二进制，联网统一走 `musicHost.request`，可在 QuickJS 宿主运行。

## 支持能力

当前源码：[`plugins/qqmusic/plugin.js`](plugins/qqmusic/plugin.js)。

`@capabilities`：`search, track, stream, lyric, recommend, recommend.public, recommend.daily, fm, playlist, artist, album, chart, mv, comment, auth, auth.cookie, auth.qr, user, user.follows, user.followers`

| 能力 | 协议方法 | 状态 | 说明 |
|---|---|---|---|
| 搜索 | `search.tracks`、`search.artists`、`search.albums`、`search.users`、`search.playlists` | ✅ 已实现 | 走 `music.search.SearchCgiService`（Mobile 为主、Desktop 兼容回退），支持任意 `offset` 分页与 `total` / `hasMore`；歌曲 / 歌手 / 专辑 / 用户 / 歌单均返回真实映射；`search.podcastShows` 明确提示不支持 |
| 曲目 | `track.detail` | ✅ 已实现 | 批量获取完整曲目 DTO（含封面、时长、歌手 / 专辑 ID、标签、MV ID） |
| 取流 | `stream.resolve` | ✅ 已实现 | 按音质优先级降级；VIP / 版权限制返回可读错误，不绕过付费或 DRM |
| 歌词 | `lyric.get` | ✅ 已实现 | 请求 `qrc:1` 获取 QRC，主歌词 / 翻译 / 罗马音分别输出逐词 `yrc / ytlrc / yromalrc`，保留行与词的绝对毫秒时间；同时保留行级 `lrc / translated / romaji` 作为回退；QRC 解密与 XML 提取纯 JS 实现；详情重查、空响应无 Cookie 重试、备用接口、设备日志与明确错误文案 |
| 推荐 | `recommend.daily`、`recommend.playlists` | ✅ 已实现 | 声明 `recommend.public` 与 `recommend.daily`，匿名可用；免费可播曲目优先排序，每日推荐随登录态个性化 |
| 私人 FM | `recommend.fm`、`fm.trash` | ✅ 已实现 | 声明的 `fm`；雷达推荐分页去重，免费可播曲目优先，匿名可听；`fm.trash` 需登录 |
| 榜单 | `charts.list`、`playlist.get`（伪歌单 ID） | ✅ 已实现 | 伪歌单 ID 为 `2000000000 + topid` |
| 歌单浏览 | `playlist.get`、`playlist.hot`、`playlist.user`、`playlist.likedIds` | ✅ 已实现 | 浏览歌单详情与热门歌单；登录后可读自建歌单与「我喜欢」ID 列表 |
| 歌单管理 / 收藏 | `playlist.tracks`、`playlist.create`、`playlist.update`、`playlist.delete`、`playlist.subscribe`、`like.set` | ✅ 已实现（需登录） | 声明的 `playlist`；仅管理本人自建歌单，`playlist.reorder` 明确返回不支持 |
| 歌手 / 专辑 | `artist.detail`、`artist.songs`、`album.detail` | ✅ 已实现 | 歌手热门歌曲、分页歌曲、专辑详情与完整曲目 |
| MV | `mv.detail` | ✅ 已实现 | 声明 `mv`；由搜索 / 详情缓存的 `mvId → vid` 解析可用清晰度直链 |
| 评论 | `comments.get`、`comments.add`、`comments.delete` | ✅ 已实现 | 声明 `comment`；发表 / 删除评论需登录 |
| 账号 | `auth.state`、`auth.account`、`auth.cookie.help`、`auth.login.cookie`、`auth.cookie.export`、`auth.logout`、`auth.qr.create`、`auth.qr.poll` | ✅ 已实现 | Cookie 登录需同时含 `uin` 与 `qm_keyst` 或 `qqmusic_key`；`auth.cookie.help` 返回多步指引，`auth.cookie.export` 已登录返回完整 Cookie、未登录报错；支持微信扫码与 QQ 扫码登录（`auth.qr.create` 默认微信通道，返回提示与固定顺序通道列表）；校验有效后落盘，登出清理 |
| 账号资料 | `user.detail`、`user.level` | ✅ 已实现（需登录；公开用户资料除外） | 声明 `user`；`user.detail` 支持传入 `uid` 查询公开主页资料，本人资料返回真实签名、关注 / 粉丝 / 动态、6 位省市区、生日毫秒时间戳与最多 30 首可播 recentSongs；`user.level` 返回与 `SourceUserLevel` 对齐的等级、听歌量、升级进度与下一等级阈值；未登录、Cookie 失效、资料源全部失败或关注 / 粉丝计数缺失时均抛出明确错误，不再返回空对象或全 0；最近在听失败或确实无记录时返回空数组并记录日志，不导致详情整体失败 |
| 社交关系 | `user.follows`、`user.followers`、`user.subscribedArtists`、`user.subscribedAlbums` | ✅ 已实现（需登录） | 声明 `user.follows`、`user.followers`；`user.follows` 合并关注歌手与关注用户并分页去重保序，映射 `SourceUserInfo`；`user.followers` 读取真实粉丝列表；`user.subscribedArtists` / `user.subscribedAlbums` 返回真实收藏歌手与专辑（分别映射 `SourceArtist` / `SourceAlbum`），缺少数字 ID 时分别通过 `GetHomepageHeader` / `GetAlbumDetail` 解析真实数字 ID，确保返回 id 可打开详情；`user.subscribedArtists` 仅接受真实 `SingerID`，返回前补齐真实 `albumCount` / `mvCount`（列表行有效值优先，缺失时按歌手 ID 缓存并每批 4 个调用详情接口读取 `total_album` / `total_mv`，单个歌手失败时抛可重试错误而不伪装 0），解析失败或接口失败抛出明确错误，仅成功且确实为空时返回 `[]` |
| 用户动态 | `user.events` | ⛔ 未实现 | 未找到可靠的 QQ 音乐公开动态列表接口，不声明 `user.events`；直接调用抛出明确不支持错误，不用 `[]` 伪装成「没有动态」 |
| 短信登录 | `auth.sms.send`、`auth.login.sms`、`auth.login.phone` | ⛔ 未实现 | 没有稳定的公开 Web 接口，未声明 `auth.sms`，调用返回明确提示 |
| 其他 | `track.wiki`、`podcast.*`、`playlist.reorder` | ⛔ 未实现 | 不声明 `podcast`、`wiki` 等能力，直接调用抛出明确不支持错误，不返回空结构或空数组 |

说明：

- 插件通过 GitHub Release 发布，`@version` 与对应 Release tag 一一对应；宿主「设置 → 更新渠道」按 GitHub 的 `Pre-release` 标记决定可见范围。
- 当前 QQ音乐公开接口对匿名用户可播放的曲目有限；实际可用音质与曲目范围取决于歌曲版权、账号登录态与会员权益，本插件不会绕过这些限制。
- 逐词歌词 `yrc / ytlrc / yromalrc` 由主歌词、翻译、罗马音的 QRC 内容转换生成，保留行与词的原始绝对毫秒时间；没有对应 QRC 或格式异常时这些字段为空字符串，宿主将自动回退行级歌词线性进度。音译 `romaji` 与 `yromalrc` 需宿主以 `withRomaji:true` 请求才返回，无音译歌曲正常返回原文歌词。

## 安装

- 应用内「设置 → 插件管理」或插件页的「官方插件」卡片一键安装 | 更新：主程序 `official_plugins.json` 已登记本仓库，宿主会从本仓库最新 Release 下载 `qqmusic.js` 并比较 `@version`。
- 手动安装地址：<https://github.com/ciaotanjiajun/Music-Plugin-QQMusic/releases/latest/download/qqmusic.js>
- 也可以在播放器插件页「＋」里「从地址导入」或「从文件导入」该 `.js`（Android 走 SAF）。
- 安装后落盘在宿主数据目录 `<数据根>/plugins/qqmusic/`（`plugin.js` | `manifest.json` | `state.json`）；Windows 与 Android 完全同构。

> [!NOTE]
> 主程序 `official_plugins.json` 已登记五个官方插件：`netease`（网易云音乐）、`bilibili`（哔哩哔哩）、`qqmusic`（QQ音乐）、`kugou`（酷狗音乐）、`ytmusic`（YouTube Music）；可直接在「设置 → 插件管理」或插件页的「官方插件」卡片安装与更新。Cookie 登录请粘贴 QQ音乐网页版登录后的完整 Cookie，必须同时包含 `uin` 与 `qm_keyst` 或 `qqmusic_key`；只粘贴单个 `qm_keyst` / `qqmusic_key` 会直接报缺少 `uin` 且不会发送请求，也可以填写 `uin=QQ号; qm_keyst=完整值`。获取路径：登录 y.qq.com → F12 → 网络 / Network → 刷新页面 → 点「文档 / Doc」请求 → 标头 / Headers → 请求标头 / Request Headers → 复制 / Copy Cookie 的整串值，或调用 `auth.cookie.help` 查看。扫码登录支持微信扫码与 QQ 扫码两种方式：未传 `channel` 时默认微信通道，支持通道切换的宿主可根据 `channels` 与 `hint` 展示并切换；旧宿主忽略新增字段时仍可使用微信扫码。QQ 扫码请使用手机 QQ 扫描二维码并在手机上确认，微信扫码请使用微信扫描二维码并在手机上确认。

## 插件协议

- 单文件 UTF-8 JavaScript，头部 JSDoc 声明 `@id` | `@name` | `@version` | `@description` | `@author` | `@capabilities` | `@updateUrl`；
- 导出 `module.exports = { dispatch(method, params) }`，实现协议 v1 的 `handshake` 与 `shutdown`；
- `auth.qr.create` 可选参数 `{ "channel": "wechat" | "qq" }`，返回 `key`、`url`、`hint`、`channel` 与固定顺序的 `channels`；`auth.qr.poll` 按 `key` 隔离微信与 QQ 会话，等待 / 已扫码 / 授权成功 / 过期状态语义一致；
- 当前 `qqmusic` 插件实现的方法：`handshake`、`search.tracks` | `search.artists` | `search.albums` | `search.users` | `search.playlists`（`search.podcastShows` 明确提示不支持）、`track.detail`、`stream.resolve`、`lyric.get`、`playlist.get` | `playlist.hot` | `playlist.user` | `playlist.likedIds` | `playlist.tracks` | `playlist.create` | `playlist.update` | `playlist.delete` | `playlist.subscribe` | `playlist.reorder`（明确不支持）、`like.set`、`recommend.playlists` | `recommend.daily` | `recommend.fm`、`fm.trash`、`charts.list`、`artist.detail` | `artist.songs`、`album.detail`、`mv.detail`、`comments.get` | `comments.add` | `comments.delete`、`auth.state` | `auth.account` | `auth.cookie.help` | `auth.login.cookie` | `auth.cookie.export` | `auth.qr.create` | `auth.qr.poll` | `auth.logout`、`user.detail` | `user.level` | `user.follows` | `user.followers` | `user.subscribedArtists` | `user.subscribedAlbums`（`user.events` | `track.wiki` | `podcast.*` | `auth.login.phone` | `auth.login.sms` | `auth.sms.send` 明确提示不支持）、`shutdown` 等；
- 写操作（歌单管理、红心、发表 / 删除评论、`fm.trash`）与个人数据读取（`playlist.user` / `playlist.likedIds` / `user.follows` / `user.followers` / `user.subscribedArtists` / `user.subscribedAlbums`）需要登录；未登录时返回明确登录错误（`auth.login.cookie` 缺字段直接报错且不发送校验请求），不伪造成功或返回空列表；社交读取失败、Cookie 失效、解析失败或接口空列表与总数矛盾时一律抛出明确错误，只有接口成功且确实没有数据时才返回空数组；
- 未声明能力或未支持方法（`track.wiki`、`podcast.*`、`search.podcastShows`、`user.events`、`playlist.reorder` 等）直接调用抛出明确不支持错误，不返回空结构或空数组；`user.detail` 查询公开用户资料可匿名，其余账号与社交方法需要当前 Cookie 登录态，未登录、失效或失败时返回明确错误；
- 完整协议与宿主 API 见主程序仓库的 [`docs/PLUGIN_PROTOCOL.md`](https://github.com/ciaotanjiajun/Music/blob/main/docs/PLUGIN_PROTOCOL.md)；
- 第三方可以按同一协议自写在线源插件，通过宿主插件页导入即可运行。

## 发布与 CI

推送 `main` 后由 GitHub Actions 自动发布，产物为 `qqmusic.js`（内容与 `plugins/qqmusic/plugin.js` 完全一致，由工作流复制并校验版本号与 SHA-256）。沿用与主程序一致的版本与发布标记约定：

| `@version` 格式 | Git Tag | GitHub 发布标记 |
|---|---|---|
| `YYYY.MM.DD` | `qqmusic-vYYYY.MM.DD` | GitHub Release，设为 **Latest**，随 `qqmusic.js` 发布 |
| `YYYY.MM.DD.N`（`N` 为当天第 N 版） | `qqmusic-vYYYY.MM.DD.N` | GitHub **Pre-release**，不影响 Latest，仅供手动下载验收 |

- 工作流文件：`.github/workflows/release-qqmusic.yml`；触发路径 `plugins/qqmusic/plugin.js` 与工作流自身，也支持 `workflow_dispatch` 手动触发。
- 工作流会校验：`@version` 格式、版本日期等于发布当天（Asia/Shanghai，禁止未来日期或提前日期）、`plugin.js` 与 `PLUGIN_VERSION` 一致、`@id` / `@name` / `@updateUrl` 元数据完整、JavaScript 语法检查、`qqmusic.js` 的 SHA-256。
- 同一 tag 已存在时禁止覆盖：若已上传资产摘要与本次不同，工作流直接失败；必须递增 `@version` 后重新发布。
- 宿主的「检查更新」与「一键更新」仅处理 `YYYY.MM.DD` 格式版本；带 `YYYY.MM.DD.N` 格式的 Release 为 **Pre-release**，不影响 Latest，也不进入该更新流程，仅供手动下载验收。

### 版本说明

- **`2026.12.31.1`**：补齐 QQ 音乐 QRC 逐词歌词输出。`GetPlayLyricInfo` 请求改为 `qrc:1`，新增 `qrcContentToYrc` 将 QRC 原文转换为标准 YRC 格式 `[行起始ms,行时长ms](词起始ms,词时长ms,标记)词文本`，保留每一行与每个词的原始绝对毫秒时间与标记，并兼容 QQ 原始 QRC 的 `词(start,dur)` 后缀格式与 `(start,dur,mark)词` 前缀格式；主歌词、翻译、罗马音只要拿到 QRC 内容即分别输出到 `yrc`、`ytlrc`、`yromalrc`，同时保持 `lrc`、`translated`、`romaji` 行级字段不变作为回退。继续复用内置纯 JavaScript 私有 3DES 解密与 zlib inflate 处理接口返回的加密 QRC 数据；QRC 为空、字段缺失、解密失败或格式异常时对应逐词字段返回空字符串且不抛出异常，不影响现有歌词获取逻辑。新增 `tests/qqmusic_yrc_lyric_test.js` 覆盖 QRC 绝对时间与词文本、两种词序、翻译 / 罗马音 QRC、`withRomaji` 门控、请求 `qrc:1`、加密 QRC 解密、异常降级与行级后备；真实联网验证《晴天》与《Lemon》返回真实逐词时间轴。
- **`2026.12.28.1`**：补齐 QQ 扫码登录，与微信扫码并行支持。`auth.qr.create` 支持可选 `channel`（`wechat` | `qq`，未传默认 `wechat`，未知值明确报错），返回 `key`、`url`、`hint`、`channel` 与固定顺序 `channels`；QQ 通道走 QQ 音乐网页登录使用的 QQ Connect 网页扫码接口申请二维码并轮询，授权确认后通过 `QQConnectLogin.LoginServer/QQLogin` 换取并规范化 `qm_keyst` / `uin` / `psrf_*` 等登录凭证，再按既有流程校验并写入 `state.json`，`auth.account`、`auth.state`、Cookie 导出与登出保持一致；微信与 QQ 会话按 `key` 隔离，过期、取消、拒绝、风控、网络异常返回可读错误，日志不输出完整 Cookie、token 或凭证。新增 `tests/qqmusic_qr_login_test.js` 覆盖默认微信通道、提示字段、`channels` 顺序、通道隔离、轮询状态、授权后凭证校验与持久化、登录后搜索 / 取流 / 歌单 / 账号资料调用、过期与失败分支及日志脱敏；README 同步更新微信扫码与 QQ 扫码说明及官方插件目录已登记五个插件的现状。
- **`2026.12.26.2`**：修复收藏歌手「初音未来 (初音ミク)」等歌手在补齐统计时触发 `get_singer_detail_info` 错误码 `500013` 导致整页失败的问题。`qqFetchArtistStats` 改为固定传 `num=1`（`fetchSingerData(id, 0, 1)`）只读取 `total_album` / `total_mv`，不再使用 `num=0`，避免触发 `500013`；对 `500013`、超时与临时网络错误最多重试 2 次（短间隔退避），并发仍为每批 4 个，成功结果继续按歌手 ID 缓存，重试后仍失败才抛出明确可重试错误，仍禁止用 0 或空数组冒充真实数据。离线回归测试覆盖 `num>=1` 断言、模拟 `num=0` 返回 `500013`、`num=1` 返回真实计数、初音未来 `14504` 真实 `total_album=9934` / `total_mv=1509`、临时 `500013` 重试后成功并缓存、持续 `500013` 有限重试后报错、超时重试，以及 8 位收藏歌手进入 `artist.detail` / `artist.songs` 的 ID 正确性。
- **`2026.12.26.1`**：修复「收藏的歌手」全部显示「专辑 0 | MV 0」的问题。`user.subscribedArtists` 返回前为每位歌手补齐真实 `albumCount` / `mvCount`：列表行明确返回的有效值优先，缺失时调用 `get_singer_detail_info` 读取 `data.total_album` / `data.total_mv`，按歌手数字 ID 缓存，并以每批 4 个受控并发执行；单个歌手详情请求失败、响应缺少统计字段或网络失败时抛出可重试的明确错误，不把未知数量填成 0，只有接口明确返回 0 时才输出 0。收藏歌手数字 ID 仅接受明确的 `SingerID` 字段，移除 `Uin` / `uin` / 泛型 `id` 兜底，缺少 `SingerID` 时按 `MID` 通过 `GetHomepageHeader` 解析并实际触发 `needsId` 分支；返回的歌手 ID 可正常打开 `artist.detail` 热门歌曲与 `artist.songs` 全部歌曲。新增 `tests/qqmusic_subscribed_artists_test.js` 离线回归测试，覆盖 8 位收藏歌手无 `AlbumNum` / `MvNum`、真实计数、缓存、并发上限、单个失败不伪装 0 与重试、字段缺失、显式 0、空态及进入详情链路。
- **`2026.12.24.6`**：全量功能巡检与修复。`search.users`（`search_type=8`）与 `search.playlists`（`search_type=3`）接入 `music.search.SearchCgiService` 真实映射并支持分页、总数与 `hasMore`；`search.podcastShows`、`podcast.*`、`track.wiki` 改为明确不支持错误，不再返回空分页或空结构。`user.subscribedArtists` / `user.subscribedAlbums` 不再生成合成哈希 ID：分别通过 `GetHomepageHeader`（按 `MID`）与 `GetAlbumDetail`（按 `albumMid`）解析真实数字 `SingerID` / `albumID`，失败时抛明确错误，确保返回的 id 可打开 `artist.detail` / `artist.songs` 与 `album.detail`；`subscribedAlbums` 现代接口返回条目但解析失败时不再被旧接口的空列表掩盖。`user.detail` 支持按 `uid` 查询公开用户主页资料；本人资料缺失关注 / 粉丝计数或全部资料源失败时抛出明确重试错误，未登录 / Cookie 失效返回明确登录错误；`user.level` 无可用等级源时抛错，不再返回全 0；`playlist.likedIds` / `playlist.user` 未登录或接口失败抛明确错误；`playlist.subscribe` 改为 `uin + v_playlistId` 正确参数；`playlist.tracks` / `like.set` 补充 `tid` 与 `bFmtUtf8`；社交列表接口返回空但总计数不一致时抛错，不再静默截断；关注、粉丝、收藏歌手 / 专辑的真实空态与失败状态严格区分。验证覆盖真实公开接口与协议级模拟测试，账号私有写操作与社交列表以模拟协议验证为限。
- **`2026.12.24.5`**：搜索链路迁移到 `music.search.SearchCgiService`（`DoSearchForQQMusicMobile` 为主，`DoSearchForQQMusicDesktop` 兼容回退），替换已返回 HTTP 500 空响应的 `client_search_cp`；完整映射歌曲 `item_song`、歌手 `singer`、专辑 `item_album` 字段，支持任意 `offset` 分页、`meta.sum` 总数与 `hasMore`，QIMEI36 空页自动重试、2001 限流给出明确错误，登录态复用 Cookie 数字 uin 走账号配额。同步复核歌词、曲目详情、推荐歌单 / 每日推荐 / 私人 FM、热门歌单 / 歌单详情、排行榜、歌手 / 专辑 / 评论 / MV、二维码登录与未登录错误路径；账号歌单、喜欢、红心等需要有效登录 Cookie 的成功路径仍以宿主真实账号返回为准。覆盖真实响应字段解析、分页、桌面端回退、空页重试、2001 限流与网络失败分支验证。
- **`2026.12.24.4`**：补全社交关系与收藏能力，`@capabilities` 增加 `user.follows`、`user.followers`。`user.follows` 通过 `music.concern.RelationList/GetFollowSingerList` 与 `GetFollowUserList` 拉取关注歌手和关注用户，结合旧主页分项计数换算分页，按 id / mid / EncUin 去重保序合并，返回真实 `SourceUserInfo`；`user.followers` 使用 `GetFansList` 返回真实粉丝列表（旧 `friend_follow_or_listen_list.fcg` 已返回 HTTP 404，不再使用）；`user.subscribedArtists` 返回真实关注歌手（`SourceArtist`），`user.subscribedAlbums` 优先走 `music.musicasset.AlbumFavRead/GetAlbumFavInfo_v2` 并支持旧收藏专辑接口回退（`SourceAlbum`）；未登录、Cookie 失效、网络失败、解析失败与隐私锁定均抛出明确错误，只有接口成功且确实为空才返回 `[]`；`user.events` 没有可靠公开接口，未声明能力并抛出明确不支持错误。新增 `qq_social_test.js` 覆盖关注 11 条合并分页、粉丝 4 条、收藏歌手 / 专辑、空态与全部错误分支。
- **`2026.12.24.3`**：补齐账号资料、等级与最近在听，`@capabilities` 增加 `user`。`auth.account` 支持解析 `GetLoginUserInfo` 的 `data.info` 昵称 / 头像 / VIP / QQ 号与音乐 UID，缺昵称时用基础资料与旧主页接口兜底，已缓存昵称不被默认文案覆盖；实现 `user.detail`（真实签名、关注、粉丝、动态、听歌量、生日毫秒、6 位省市区、最近在听可播歌曲）与 `user.level`（真实等级、听歌量、升级进度、下一等级阈值）。最近在听最多返回 30 首，按歌曲 id 去重并保持最近播放顺序；接口失败、未登录或无记录时返回空数组并写日志，不使 `user.detail` 整体失败；无法获取的等级字段使用真实 0 并记录降级日志。日志不输出 Cookie、key 或响应正文。
- **`2026.12.24.2`**：保留 QRC 音译歌词解密功能，修正错误未来版本号并统一使用发布当天日期 `2026.12.24`。内置纯 JavaScript 私有 3DES 解密与 zlib inflate，将主接口返回的十六进制 QRC 密文还原为 UTF-8 音译文本，逐字格式转换为带逐行时间轴的 LRC 并与原文歌词时间轴对齐；严格按 `withRomaji` 返回，备用接口无 `roma` 时不伪造，解密失败不返回密文或乱码并给出明确 `message`。新增离线夹具与真实联网测试覆盖《大哥》《海阔天空》《Lemon》、无音译歌曲、备用接口与坏密文场景。

## 已知限制

- **扫码登录通道**：`auth.qr.create` / `auth.qr.poll` 支持微信扫码与 QQ 扫码两种方式。`auth.qr.create` 未传 `channel` 时默认 `wechat`，返回固定的 `channels`（微信扫码、QQ 扫码）与当前通道 `hint`；未知通道直接报错，不静默回退。QQ 通道使用 QQ 音乐网页登录的 QQ Connect 扫码接口返回可直接编码渲染的二维码链接并轮询，扫码确认后换取并校验 QQ 音乐登录凭证，再落盘 `state.json`；未完成凭证校验前不会返回授权成功。微信与 QQ 会话按 `key` 隔离，过期、取消、拒绝、风控与网络异常返回可读错误，日志不输出完整 Cookie、token 或凭证。二维码 5 分钟内有效，过期后需重新生成。宿主登录页若尚未支持通道切换，会忽略新增字段并继续默认微信扫码；支持后可按 `channels` / `hint` 展示并切换。
- **不支持手机号 / 短信登录**：QQ音乐没有稳定公开的网页短信登录接口，未声明 `auth.sms`，`auth.sms.send` / `auth.login.sms` / `auth.login.phone` 返回明确提示。Cookie 登录必须使用同时包含 `uin` 与 `qm_keyst` 或 `qqmusic_key` 的完整 Cookie，支持 `uin` / `qqmusic_uin` / `p_uin` 与 `qm_keyst` / `qqmusic_key`；只粘贴单个 key 且缺 `uin` 会直接报错且不发送请求。可调用 `auth.cookie.help` 查看获取路径：登录 y.qq.com → F12 → 网络 / Network → 刷新页面 → 点「文档 / Doc」请求 → 标头 / Headers → 请求标头 / Request Headers → 复制 / Copy Cookie 的整串值；登录成功后可用 `auth.cookie.export` 导出当前完整 Cookie。若宿主登录页仍显示 `MUSIC_U` 提示文字，请忽略该提示，直接粘贴 QQ音乐整串 Cookie。
- **登录态校验依赖公开接口**：`GetLoginUserInfo` 返回失效（如 `1000`）时清理本地 Cookie；网络异常时保留本地 Cookie，由宿主区分「离线」与「未登录」。没有真实账号 Cookie 时只能通过匿名接口与模拟登录响应验证拒绝逻辑、持久化与写请求结构，无法在仓库 CI 中覆盖真实账号下的写操作结果。
- **账号资料接口与降级**：`user.detail` / `user.level` 复用当前 Cookie，聚合 `GetLoginUserInfo`、`get_user_baseinfo_v2`、旧主页 `fcg_get_profile_homepage.fcg`、`GetHomepageHeader`、`GetProfileReport`、`QueryLevelDetailPage` 与 `GetPlayRecentlyInfo`；传入他人 `uid` 或匿名查询公开用户时 `user.detail` 走 `GetHomepageHeader` 公共主页资料，返回真实昵称、头像、关注 / 粉丝 / 动态计数，用户不存在或资料不可见时抛出明确错误。`GetHomepageHeader` 可能返回 `10000` 空壳，此时本人关注 / 粉丝 / 动态由旧主页接口兜底；昵称头像缺失时使用登录信息或 `auth.account` 缓存兜底。本人资料源全部失败或无法取得关注 / 粉丝计数时抛出明确重试错误，未登录与 Cookie 失效分别返回明确登录错误，不再返回空对象或全 0 伪装失败；最近在听接口失败或确实无记录时返回 `recentSongs: []` 并记录日志，不导致 `user.detail` 整体失败；`user.level` 无可用等级源时抛出明确错误。QQ 音乐未公开稳定的「动态数」独立字段，优先读取主页 Header 返回的事件计数（含 `DzNum`）字段，没有该字段时 `eventCount` 为 `0`；省市区若接口返回名称会按内置行政区划表转为 6 位代码，生日按本地日期转为毫秒时间戳。真实登录态下的字段可用性仍以账号实际返回为准。
- **社交关系接口边界**：旧关注用户接口 `friend_follow_or_listen_list.fcg` 已返回 HTTP 404，旧关注歌手接口 `fcg_order_singer_getlist.fcg` 匿名返回 `code:1000` 且公开实现反馈登录后也常被收紧，因此现代接口 `music.concern.RelationList/GetFollowSingerList`、`GetFollowUserList`、`GetFansList` 为主数据源，旧关注歌手接口仅作非鉴权失败时的后备。现代接口要求登录 Cookie 与加密账号标识 `euin`，以 `HostUin` 传目标账号的加密标识；旧主页返回的 `follownum = followusernum + followsingernum`，`user.follows` 按「关注歌手在前、关注用户在后」合并并去重。列表行通常只有 `MID`（歌手）或 `EncUin`（用户），若接口未提供数字 ID，会用 `OtherInfo.SingerID` 优先，否则以 `EncUin` / `MID` 生成稳定正整数 ID 用于去重与展示，不伪造昵称或头像；`user.subscribedArtists` 缺少数字 SingerID 时通过 `GetHomepageHeader` 按 `MID` 解析真实 `SingerID`，解析失败直接抛错而不是返回合成 ID。接口失败、未登录、Cookie 失效、解析失败与隐私锁定都抛出明确错误，接口空列表与总计数不一致时也抛出明确错误，只有成功且确实为空才返回 `[]`。`user.events` 未发现可靠的公开动态列表接口，不声明能力并抛出明确不支持错误；查看他人账号时若无法取得其加密标识会提示无法查看，不会回退成自己的列表。
- **社交关系接口与收藏专辑取数**：`user.subscribedArtists` 复用 `GetFollowSingerList` 映射 `SourceArtist`，数字 ID 只接受明确的 `SingerID` 或由 `MID` 通过 `GetHomepageHeader` 解析，不使用 `Uin` / 泛型 `id` 兜底；返回前为缺少统计字段的歌手调用 `get_singer_detail_info` 读取 `total_album` / `total_mv` 补齐 `albumCount` / `mvCount`，按歌手 ID 缓存并以每批 4 个受控并发执行，单个失败、缺字段或网络异常均抛出可重试错误而不伪装 0；`user.subscribedAlbums` 优先调用 `music.musicasset.AlbumFavRead/GetAlbumFavInfo_v2` 读取 `v_list`，对仅含 `mid` 的条目通过 `GetAlbumDetail` 解析真实数字 `albumID`，失败时回退旧 `fav/fcgi-bin/fcg_get_profile_order_asset.fcg?reqtype=2` 读取 `albumlist`（`sin` / `ein` 分页）；现代接口与旧接口都失败，或现代接口返回条目但解析失败且旧接口只返回空列表时，抛出明确错误，不会用空数组掩盖失败。当前项目 CI 与本地自动化测试使用模拟账号响应与真实公开解析接口覆盖关注 11 条、粉丝 4 条、动态不支持、收藏歌手 / 专辑 ID 解析并真实打开详情、空态与失败分支、分页去重、鉴权失效、网络失败、解析失败和日志脱敏；真实账号的在线字段仍以宿主登录 Cookie 实际返回为准。
- **私人 FM**：`recommend.fm` 匿名使用雷达推荐接口分页去重，免费可播曲目优先排列；若某页均为 VIP / 付费曲目会自动翻页寻找可播内容，保证匿名也能从列表直接播放；接口返回空或需要登录时，登录态下回退 `get_radio_track`。`fm.trash`（不喜欢）需要登录。推荐内容由 QQ音乐接口决定，可能随账号状态与风控变化。
- **歌单管理边界**：`playlist.tracks` / `playlist.update` / `playlist.delete` 只能管理当前账号本人创建的歌单（`dirId < 200`），收藏或他人歌单会返回明确错误；`playlist.subscribe` 使用 `uin + v_playlistId` 参数，`playlist.tracks` / `like.set` 的 `AddSonglist` / `DelSonglist` 使用 `dirId + tid + bFmtUtf8 + v_songInfo` 参数；`playlist.reorder` 没有稳定公开接口，直接调用返回明确不支持错误，不会用「删除后重加」冒险改写用户数据。`playlist.likedIds` / `playlist.user` 需要登录，未登录、接口失败或分页中途失败均抛出明确错误，不再返回空数组或部分结果；`playlist.likedIds` 最多读取前 1000 首红心歌曲。
- **评论与 MV**：`comments.add` / `comments.delete` 需要登录；评论内容上限 300 字。`mv.detail` 依赖此前搜索、榜单或曲目详情缓存的 `mvId → vid` 映射；若插件进程重启后直接调用 `mv.detail`，需要先重新打开对应歌曲详情以恢复映射。MV 是否可播与清晰度取决于版权、账号权益与接口返回。
- **逐词歌词与歌词异常处理**：主歌词、翻译、罗马音拿到 QRC 内容时分别输出到 `yrc / ytlrc / yromalrc`，保留行起始 / 时长与每个词的原始绝对毫秒起始 / 时长及标记，格式为 `[行起始ms,行时长ms](词起始ms,词时长ms,标记)词文本`；无 QRC 或格式异常时这些字段为空字符串，原有 `lrc / translated / romaji` 行级字段继续作为回退，宿主自动按行线性进度展示。部分歌曲无翻译或音译为正常情况。音译 `roma` 若为主接口的 QRC 加密数据，已内置纯 JavaScript 解密并同时输出行级 `romaji` 与逐词 `yromalrc`，仅 `withRomaji:true` 时输出，`withRomaji:false` 严格为空；备用接口没有 `roma` 时不伪造，解密失败时返回明确 `message` 且不会输出原始十六进制、密文或乱码；无音译歌曲仍正常返回原文歌词。`lyric.get` 在设备日志中记录曲目 `id`、`mid`、主备接口状态 / 错误码、HTTP 状态码、响应长度与解析结果，不打印完整响应正文、Cookie、密钥或密文；请求失败、HTTP 非 200、空歌词与解析失败分别归类，空歌词会先重试无 Cookie 请求再走备用接口，仍为空或接口异常时返回明确 `message`，宿主「重试歌词」可重新拉取。
- **取流与音质限制**：能否播放及最高音质取决于歌曲版权、地区、账号登录态与会员权益；匿名只能播放免费歌曲的标准音质，VIP / 付费歌曲会返回可读错误而不会绕过限制。取流 URL 由 QQ音乐动态签发并带时效，需使用 `stream.resolve` 返回的 `headers`（`User-Agent`、`Referer`）播放。
- **每日推荐与匿名可用性**：`recommend.daily` 声明 `recommend.public` 与 `recommend.daily`，匿名也可获取推荐流歌曲，免费可播曲目优先排列；登录后随账号个性化。每日推荐内容与歌单可用性由 QQ音乐接口决定，接口调整时可能变化；没有结果时返回明确错误，不伪造数据。
- **专辑 / 歌手 / 榜单字段**：榜单 `updateFrequency` 暂为空字符串（列表接口不下发，避免编造更新频率）；部分热门歌单接口不返回创建者昵称时 `creatorName` 为空字符串。
- **平台接口变动**：使用 QQ音乐公开网页接口（`c.y.qq.com` / `u.y.qq.com` / `y.gtimg.cn` / `graph.qq.com` / `open.weixin.qq.com`），不保证接口长期稳定；接口变更时可能需要更新插件版本适配。匿名搜索按 IP 限流，短时间高频请求超限时 `music.search.SearchCgiService` 返回业务码 `2001`，插件会给出「稍后重试或登录」的明确错误；登录态下搜索使用 Cookie 数字 uin 走账号配额，但账号配额与接口可用性仍由 QQ音乐决定。
- **宿主登记与登录页**：主程序 `official_plugins.json` 已登记 `netease`、`bilibili`、`qqmusic`、`kugou`、`ytmusic` 五个官方插件，官方插件卡片可直接发现与一键安装；本仓库不改主程序。宿主登录页的通道切换与提示展示由主程序控制，本插件按协议返回 `key`、`url`、`hint`、`channel`、`channels` 与 Cookie 登录结果；旧宿主忽略新增字段时默认微信扫码仍可用。

## 免责声明

1. **用途限制**：本仓库及插件仅供技术研究学习及交流使用，严禁用于任何商业用途或非法牟利行为。
2. **无官方隶属关系**：文中提及的「QQ音乐」等商标及产品名称，其商标权与著作权均归腾讯音乐娱乐集团及其关联公司所有；本插件是「音乐」播放器的第三方在线源插件，与 QQ音乐官方无任何隶属、授权、赞助或合作关系。
3. **第三方实现**：在线接口为个人学习实现，不保证可用性与持续兼容，使用风险由使用者自行承担；插件不提供任何绕过付费、版权、会员或 DRM 限制的能力。
4. **数据与隐私**：用户 Cookie 仅保存在本机宿主数据目录的 `state.json`，不会上传到本仓库或任何中转服务器；请勿在公开渠道分享自己的 Cookie。