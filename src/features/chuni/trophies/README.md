# CHUNITHM 版本称号

只按日服 Mate PLUS（2.55）统计。玩家选择的是称号所属的收录代，页面不切换历史曲库。首版基准为 2026-12-21 的 RinNET DB 386 和 2026-12-10 更新的 [SEGA 日服曲目表](https://chunithm.sega.jp/music/)。

## 数据和判定

- `mate-plus.json` 按普通谱面收录代列出现役 ID。1,713 首现役普通曲中有 27 首属于 Mate PLUS，按[官方规则](https://info-chunithm.sega.jp/8930/)要等下一次更新才有这一代的称号。22 代共 1,686 首，每档 6,744 张谱面。解禁曲计入，删除曲不计，复活后重新计入。
- `supplement.json` 为 DB 386 缺少的 9 首 [Mate 后期乐曲](https://info-chunithm.sega.jp/13043/)提供详情。ID 242 的普通谱面属于 Mate，不能沿用 WORLD’S END 条目 8024 的初出代。3078 的 [ULTIMA 15.6](https://critlog.me/ja/chunithm/songs/3078)只出现在详情中。
- `level-changes.json` 每行依次为曲目 ID、难度、旧定数、新定数。只在新页内替换仍与旧值相同的定数，不改 IndexedDB。定数不参与称号判定。
- 一次读取当前卡的 RinNET 导出，只保留成绩和称号 ID。若导出缺少物品列表，回退到现有的 `item/3` 接口。原始导出不写入浏览器存储，不传给其他服务。
- Spirit 要求 S，Tribute 要求 SSS，Legend 要求 AJ，FOREVER 要求[金色及以上 FULL CHAIN](https://info-chunithm.sega.jp/13399/)。AJ 和 FULL CHAIN 独立判断。
- 「获得」统计 BASIC 至 MASTER 共四个难度。「确认」只统计 MASTER，每档共 1,686 张。两种模式使用同一次读取的成绩。总览、各代进度、待确认数和筛选范围随模式一起切换。
- 标记按优先级显示。有效持有记录显示「已获得」，其余在该档所有 MASTER 达成时显示「已确认」。尚未达成且已知未持有时显示「未获得」，缺少称号 ID 或持有数据时保留「持有未知」。切换模式不改变持有状态。
- 静态曲库缺曲时，完整导出中任一普通难度的记录可以确认服务器已收录该曲。此时该曲其余已启用、无记录的普通难度按未游玩处理。若曲库和导出均无该曲，或缺少目标需要的判定字段，仍标为待确认。已游玩但最高分为 0 的谱面保留为未达成。

## 曲绘

中二节奏各页优先加载 RinNET 的 WebP。若失败，按需加载 `../jacket-files.json`，用曲目 ID 对应的文件名请求 CHUNITHM-NET 的公开 JPEG。索引覆盖官方目录的 1,778 条记录，包括当代新曲和 WORLD’S END，仓库不存放图片。两处都不可用时显示音符。关闭图片时不请求曲绘。

## 核对和更新

在仓库根目录用 Node 22 运行以下命令。工具只读取本地输入。请勿将原始曲库或个人存档提交到仓库。

```sh
node scripts/chuni-trophies.mjs rinnet-music.json sega-music.json history-snapshots.json
```

三个参数分别取自 RinNET 的 `/api/game/chuni/v2/data/music` 静态响应、[SEGA 官方目录](https://chunithm.sega.jp/storage/json/music.json)和 [DeepChuni 公开版本快照](https://github.com/QiMuSiiii/DeepChuni/blob/d8fb73ee991e15d3720e3998ee5ab7f774827ba5/src/history-snapshots.json)。首版用公开快照的日服 25500 档核对现役 ID，并提取少量缺失定数与变更值。原始游戏资料归 SEGA 等权利人所有，社区数据归相应维护者所有，见 [DeepChuni 第三方资料说明](https://github.com/QiMuSiiii/DeepChuni/blob/d8fb73ee991e15d3720e3998ee5ab7f774827ba5/THIRD_PARTY_NOTICES.md)。

默认核对结果与提交文件，出现差异时返回非零退出码。确认两份日服资料属于同一时期后，在命令末尾追加 `--write` 更新三份称号数据和曲绘索引。复查删除、复活及跨代的普通谱面，并运行 `npm run test:features -- chuni-trophies.spec.ts`。大版本变化时同步更新脚本的当前版本号、收录代映射和按代测试基准。仅更新 RinNET 数据库时，已有同 ID 元数据会自动优先使用，无需改动服务器或清除玩家存档。
