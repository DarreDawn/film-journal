# Film Journal

私人电影观影档案。首页使用 Supabase 邮箱登录及私人云端档案。`demo.html` 是独立的本机试用入口。使用 React、TypeScript 和 Vite。

## 本地开发

安装 Node.js 22 后，在项目目录执行 `npm ci` 和 `npm run dev`。打开终端打印的地址。使用 `npm run build` 进行类型检查和静态构建，`npm run preview` 检查构建结果。静态资源使用相对路径，页面由 hash 定位。

## 试用

从 New Entry 手工录入片名、观影日期和影评，可选填中文名、上映年份、导演、题材和海报 URL。已收录的电影可以直接选用。保存后回到相应月份。记录菜单支持重看、编辑共享电影信息、收藏和删除观影记录。后记拥有独立日期，月度和年度各自按电影 ID 去重，同一部电影在同一统计周期内只计一部。Gallery 按电影去重，Search 可检索本机影评与后记。Settings 允许调整五项正文排版参数。

试用档案写入该浏览器当前来源的 IndexedDB；草稿和阅读偏好保存在 localStorage。清除网站数据或切换浏览器、地址会影响可见数据。请使用测试内容。演示数据不会自动导入正式账户。

## Supabase 初始化与验证

1. 在项目的 Authentication 设置内关闭 Allow new users to sign up。在 Users 中手动创建自己的邮箱账户，确认邮箱。
2. 在新库的 SQL Editor 中按文件名顺序各执行一次 `supabase/migrations/202612010001_archive.sql` 和 `supabase/migrations/202612010002_cloud_archive.sql`。通过 CLI 管理的项目也可用迁移命令按序应用。
3. 首页已配置此项目的 URL 和 publishable key。切换项目时复制 `.env.example` 为 `.env.local` 并填入新的公开配置；重新启动或构建即可生效。
4. 登录并保存一条记录，刷新并在另一台设备登录同一账户，检查观影日期、正文与后记。退出后应回到登录页。
5. 正式档案存于关系表。保存通过一条 PostgreSQL 事务提交，检查被修改行是否过期。冲突时草稿保留在当前设备。阅读偏好和草稿按项目与账户在本机隔离。
6. 已有本机演示数据继续从 demo.html 读取。TMDB、云端海报、完整备份与恢复将在后续阶段接入。

## GitHub Pages

在仓库 Settings → Pages 中将 Source 设为 GitHub Actions。推送到 main 会触发安装依赖、类型检查、构建和部署；也可在 Actions 中手动运行 Deploy Film Journal to Pages。工作流只发布 dist。正式入口为 https://darredawn.github.io/film-journal/ 。在手机浏览器用相同的 Film Journal 账户登录，即可读取已保存的云端记录。

## TMDB 搜索

在现有项目的 SQL Editor 中执行一次 `supabase/migrations/202612010003_tmdb.sql`。此迁移扩展现有电影资料与保存函数，保留已有记录。
在 Supabase 的 Edge Function Secrets 添加 `TMDB_READ_ACCESS_TOKEN`，值为 TMDB 的 API Read Access Token。将 `supabase/functions/tmdb/index.ts` 部署为名为 `tmdb` 的 Edge Function。使用 Dashboard 编辑器时关闭 Verify JWT with legacy secret；函数在发起 TMDB 请求前会用 Supabase Auth 核验用户。使用已登录的 CLI 时可执行：

```sh
supabase functions deploy tmdb --project-ref pdbjlikjltdhmtcfivfr
```

登录网站后，在 New Entry 中按片名搜索。已关联的 TMDB ID 将直接复用电影资料。以前手动录入的电影，可以在选片后通过关联下拉框指定；已有译名等资料优先保留。保存只增加本次观影。接口不可用时仍可手动录入。
