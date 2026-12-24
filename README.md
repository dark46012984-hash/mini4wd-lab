# MINI 4WD LAB · 四驱车底盘方案库（个人免费联网版 MVP）

面向田宫 TAMIYA Mini 4WD 模型四驱车玩家的 iPhone 网页工具：输入底盘型号、配件或改装需求，检索公开互联网上的安装/改装方案，保留原始来源链接；支持分类筛选、收藏和搜索历史。本版按「个人使用、不花钱」设计，搜索源选免绑卡的免费额度接口。

**线上地址（Cloudflare Pages，长期免费子域）：** https://mini4wd-lab.pages.dev
备用：EdgeOne Pages 默认域名为 3 小时签名预览制，仅作临时入口。

## 一、文件清单

```
.
├── index.html              # 前端页面：首页 / 搜索 / 底盘库 / 收藏 / 我的
├── manifest.webmanifest    # PWA 基础清单（名称、主题色、图标、standalone）
├── assets/
│   └── icon.svg            # 主屏幕图标（SVG，iOS 可后续替换为 PNG）
└── functions/
    └── api/
        └── search.js       # 后端代理：转发 Serper，密钥走环境变量
```

- 路由：`functions/api/search.js` → `https://站点域名/api/search?q=关键词&lang=zh|en|ja|all`
- 前端代码中不出现任何 API Key；密钥只保存在托管平台环境变量（Secret），EdgeOne 与 Cloudflare Pages 均兼容。

## 二、费用与免费额度（2026-12 核实，政策可能调整）

- 搜索源：**Serper**（Google 结果 JSON）。
- 注册即赠 **2500 次查询，无需绑银行卡**；这是一次性额度，用完后为预付费套餐，不充值就不会扣费。
- 托管：EdgeOne Pages / Cloudflare Pages 等静态托管免费额度即可承载个人使用；后端函数同样走免费额度。
- 注意：Serper 属于非官方 Google 结果接口，存在接口变动或结果覆盖有限的风险；本站不复制受版权保护的图片、视频，只引用原始来源链接。

## 三、MVP 已实现

1. 五个底部导航：首页、搜索、底盘库、收藏、我的。
2. 联网搜索：前端请求 `/api/search`，后端代理 Serper；支持中文 / English / 日本語 / 全部语言。
3. 结果卡片：标题、来源站点、摘要、底盘型号（自动识别）、语言/地区、发布时间、原文链接、收藏按钮。
4. 筛选：底盘型号、改装方向、资料语言；搜索历史与收藏保存在本机浏览器 localStorage。
5. 兜底：后端未配置、额度耗尽或网络失败时，提示原因并展示内置示例资料，不白屏、不造假结果。
6. 内容红线：摘要与链接必须来自真实搜索返回；未提供的字段标「资料未提供」；不编造零件型号、尺寸、步骤和链接；AI 推测内容标为参考方案。

## 四、部署

### A. Cloudflare Pages（当前主用，长期子域）

用 Wrangler CLI 直连部署（控制台人机验证在自动化浏览器不可用时，走 API 令牌）：

1. 在真机 Cloudflare 控制台创建自定义 API 令牌，权限 **Account · Cloudflare Pages · Edit**，账户资源选自己的账户。
2. 本机/云端配置环境变量后部署：
   ```bash
   export CLOUDFLARE_API_TOKEN="<令牌>"
   export CLOUDFLARE_ACCOUNT_ID="<账户 ID>"
   npx wrangler pages deploy <静态资源目录> --project-name mini4wd-lab --branch main
   ```
3. 配置密钥（Secret，仅一次）：
   ```bash
   echo "<SERPER_API_KEY>" | npx wrangler pages secret put SERPER_API_KEY --project-name mini4wd-lab
   ```
   密钥配好后需**重新部署一次**，函数运行时才能读到。
4. 验证：打开站点切到「搜索」，输入 `MS 底盘 双轴承`、`mini 4wd tire`、`ミニ四駆 セッティング` 测试；收藏、历史刷新后保留，外链可跳转。

### B. EdgeOne Pages（备用，3 小时预览）

- 提交到 main 分支；仓库关联 EdgeOne Pages 后自动触发部署。
- 控制台 → 项目 → 设置 → 环境变量，新增 `SERPER_API_KEY`（Secret），保存后重新部署生效。

## 五、Serper 免费 Key 获取

1. 打开 `https://serper.dev/` 注册账号，进入后台创建 API Key。
2. 复制令牌填入环境变量 `SERPER_API_KEY`。
3. 免费额度为一次性 2500 次；个人日常查阅一般够用，额度用完后可选择不充值，工具回退到本地示例资料。

## 六、分期规划

**第一阶段（当前 MVP）**：移动端网页、真实联网搜索、底盘/改装方向筛选、收藏与历史、兜底不造假。

**第二阶段（MVP 稳定后）**
- 多语言关键词自动扩展；图片与视频结果（YouTube / Bilibili 链接与封面，不转载版权内容）。
- 方案结构化整理：零件、安装位置、步骤、难度、注意事项；跨来源归并并保留各自链接。
- 底盘库 / 配件库静态资料页。

**第三阶段（依赖额外 API 或数据库，需单独评估成本）**
- 上传底盘照片，AI 识别底盘与配件；多方案横向对比；收藏与资料云端同步。

## 七、技术与成本

- 搜索接口设计成可替换，避免绑定单一服务；免费额度耗尽时界面明确提示，不显示虚假结果。
- 后端内置：结果缓存 10 分钟、同 IP 每分钟 20 次限流、每次最多 10 条、8 秒超时。
- 前端优先单文件原生 HTML/CSS/JS；数据库按需在第二、三阶段引入。

## 八、故障排查

| 现象 | 原因与处理 |
| --- | --- |
| 联网搜索提示「未启用：请配置 SERPER_API_KEY」 | 环境变量没配，或配完没重新部署 |
| 上游返回 401 / 403 | Key 无效、过期或额度用尽；去 Serper 后台核对 |
| 提示「请求过于频繁」 | 触发本站限流（同 IP 20 次/分钟），稍等再试 |
| 联网搜索连接失败 | 页面必须部署在已配置 Functions 的站点；本地文件 `file://` 打开连不到后端属正常 |
| 搜不到结果 | 换更短关键词或切换语言；接口未收录不等于网站不存在 |

## 九、安全与隐私

- 令牌（Serper Key、Cloudflare API Token）只写进平台环境变量，不要贴进 HTML、聊天记录或公开仓库；部署完成后可在 Cloudflare 令牌页删除临时 API Token。
- 收藏与历史仅存本机浏览器，不上传服务器。
- 后端缓存与限流只保存在边缘实例内存中，实例重启即清空。
