# 六七日报

上海市华林中学初一二班（星火中队）的班级日报。全部版面由 CSS 排印，没有图片素材。

- `/`　封面：报头、两个入口
- `/daily/`　日报：今日头版 + 往期存档
- `/calendar/`　日历：本月日历、课表、倒计时

## 结构

```
index.html              封面
daily/index.html        日报（头版 + 往期）
calendar/index.html     日历（日历 / 课表 / 倒计时）
assets/style.css        全部版式
assets/app.js           读目录、解析稿子、排成报纸
assets/board.js         日历与课表
assets/cover.js         封面上的期数与天数
data/board.json         倒计时、课表、班级事项
papers/YYYY-MM-DD.txt   一天的稿子（一天一个文件）
papers/index.json       目录缓存，由脚本生成
scripts/build-index.mjs 扫描 papers/*.txt 重新生成目录
```

## 加一期

在 `papers/` 放一个 `2026-12-08.txt`，推送即可。不用改导航栏，也不用改代码：日报页会读仓库目录，发现新文件自动上架。

想让缓存也同步，跑一次：

```bash
node scripts/build-index.mjs
```

## 稿子格式

报头用「键：值」，正文用 wiki 语法。完整说明在日报页底部的「投稿指南」里，这里只列速查：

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

## 维护

蒋秉烨 · qx@mcdirt.cc.cd
