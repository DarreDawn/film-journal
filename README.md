# Film Journal

私人电影观影档案。当前交付为第一个本机试用版本。首次打开是空档案，页面标明演示模式。使用 React、TypeScript 和 Vite。

## 本地开发

安装 Node.js 22 后，在项目目录执行 `npm install` 和 `npm run dev`。打开终端打印的地址。使用 `npm run build` 进行类型检查和静态构建，`npm run preview` 检查构建结果。静态资源使用相对路径，页面由 hash 定位。

## 试用

从 New Entry 手工录入片名、观影日期和影评，可选填中文名、上映年份、导演、题材和海报 URL。已收录的电影可以直接选用。保存后回到相应月份。记录菜单支持重看、编辑共享电影信息、收藏和删除观影记录。后记拥有独立日期，月度和年度数量只计算观影。Gallery 按电影去重，Search 可检索本机影评与后记。Settings 允许调整五项正文排版参数。

试用档案写入该浏览器当前来源的 IndexedDB；草稿和阅读偏好保存在 localStorage。清除网站数据或切换浏览器、地址会影响可见数据。请使用测试内容。演示数据不会自动导入正式账户。

## 下一阶段

正式版本将接入 Supabase Auth、PostgreSQL、Storage、跨设备草稿同步和 RLS，并用 Edge Function 调用 TMDB。当前没有填写密钥的步骤。TMDB 搜索、图片上传、完整备份与恢复、高级筛选、内部电影链接及正式发布仍待接入。GitHub Pages 的部署在正式联调时配置。

## Supabase 数据库准备

新项目的首个迁移位于 `supabase/migrations/202612010001_archive.sql`。通过 Supabase CLI 的迁移工作流应用，或在新项目的 SQL Editor 中执行一次。它建立电影、观影和后记三张核心表、所有者约束、索引和 RLS。设置 Auth 时关闭公开注册，在管理后台创建自己的用户。项目 URL 与 publishable key 可用于未来的前端配置；数据库密码和服务端 key 仅留在服务端。当前网页继续使用独立的本机档案，填写环境变量不会自动启用云端模式。
