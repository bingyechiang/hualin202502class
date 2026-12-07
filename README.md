# 六七日报

上海市华林中学初一二班（星火中队）的班级日报。

线上地址：<https://hualin202502class.vercel.app>（Vercel 从 `main` 自动部署，推上去就发布）。

- `/`　封面：报头、三个入口
- `/daily/`　日报：今日头版 + 往期存档 + 投稿指南
- `/calendar/`　日历：本月日历（含校历周次）、课表、倒计时
- `/class/`　同学：座位表、班委、课代表
- `/preview/`　排版预览：左边写稿，右边看版（草稿只存在本机）

## 结构

```
index.html              封面
daily/index.html        日报（头版 + 往期）
calendar/index.html     日历（日历 / 课表 / 倒计时）
class/index.html        同学（座位表 / 班委 / 课代表）
preview/index.html      排版预览（只写稿，不上传）
assets/style.css        全部版式
assets/app.js           读目录、解析稿子、排成报纸
assets/board.js         日历、课表、倒计时
assets/class.js         座位表与名单
assets/cover.js         封面上的期数与天数
assets/compose.css      排版预览的版式
assets/compose.js       排版预览：实时渲染、保存、发送
data/board.json         倒计时、课表、班级事项、开学日
data/class.json         座位表、班委、课代表
papers/YYYY-MM-DD.txt   一天的稿子（一天一个文件）
papers/index.json       目录缓存，由脚本生成
scripts/build-index.mjs 扫描 papers/*.txt 重新生成目录
```

## 加一期

在 `papers/` 放一个 `2026-12-08.txt`，推送即可。不用改导航栏，也不用改代码：日报页会读仓库目录，发现新文件自动上架。

`papers/index.json` 不用手动改：只要 `papers/` 里有增删改，GitHub Actions 会自动跑一遍 `scripts/build-index.mjs` 并提交更新（`.github/workflows/papers-index.yml`）。网页上删稿、改名也算，目录会跟着变。

日报页打开时还会逐条确认文件真的在，目录里残留的旧条目会被跳过、不显示卡片，所以不用担心删了稿还挂在列表上。

想在本地手动生成，跑一次：

```bash
node scripts/build-index.mjs
```

## 稿子格式

报头用「键：值」，正文用 wiki 语法。完整说明（格式 / 写什么 / 示范，三节可折叠）在日报页的「投稿指南」里，也可以直接打开 `/preview/` 边写边看。这里只列速查：

```
标题：队旗挂上后墙的那天下午
引题：星火中队主题队会
副题：四十分钟，三件事，一面旗
记者：蒋秉烨
日期：2026-12-05
期号：001
天气：晴　4℃ ~ 12℃
农历：十月廿七

正文，空行分段。

== 小标题 ==
'''加粗'''　''斜体''
* 圆点列表
# 编号列表
> 引文
----
{{编者按|一段话}}
[[2026-12-04]]

== 简讯 ==
* 标题｜内容
```

## 改名单

`data/class.json` 里 `students` 每条一个人：`name` 是名字，`gender` 取 `m` / `f`（决定名字颜色），`g` 是第几组、`r` 是第几排。座位空着就不写，图上会留白（现在只有六组六排是空的）。

`"vip": true` 那一条要同时写 `g` / `r`（现在是 `g: 3, r: 1`），表示讲台正前方、跨三组四组的那张桌子。它占掉的三组四组第一排不要再放人，这两组从第二排开始坐。`committee` 是班委（`note` 填变动，空着显示「未变动」），`reps` 是课代表。

## 排版预览

`/preview/` 是一个纯前端的小编辑器：左边 textarea 写稿，右边用同一套 `parsePaper` / `renderSheet` 实时排版，所以看到的就是发出来的样子。

- 草稿自动存在 `localStorage`，不上传
- 「保存」下载 `YYYY-MM-DD.txt`，然后弹窗问要不要发邮件（`mailto:`）或微信（`wechat://`）
- 手机上是「编辑 / 预览」两个 tab，预览按屏宽重排，不是整版缩小

## 维护

蒋秉烨 · qx@mcdirt.cc.cd
