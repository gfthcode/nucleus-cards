# 用户行为统计

网站支持通过环境变量启用 Google Analytics 4 和 Microsoft Clarity。默认留空，不加载任何第三方统计脚本。

如需启用，请在部署项目的环境变量中填写对应的 ID。

```text
NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
NEXT_PUBLIC_CLARITY_ID=xxxxxxxxxx
```

重新部署后即可使用：

- GA4：Reports → Realtime / Engagement → Events
- Clarity：Dashboard → Recordings / Heatmaps

已埋点事件包括 `search_used`、`advanced_filter_toggled`、`card_viewed`、`watchlist_toggled`、`portfolio_draft_toggled` 和 `github_clicked`。事件不包含用户输入的完整搜索内容，只记录页面路径和控件标签。

Netlify 自带的 Logs & Metrics → Analytics 可查看页面浏览量、独立访客、热门页面和来源，但不提供按钮级事件统计。

## GitHub 入口

只有已配置 GA4 的环境才会发送 `github_clicked`。标签 `header`、`footer` 和 `example` 区分点击位置。此事件只记录用户打开 GitHub 入口的动作，不能证明用户完成了 Star。仓库访问量和来源可在 [GitHub Traffic](https://github.com/gfthcode/nucleus-cards/graphs/traffic) 单独查看。
