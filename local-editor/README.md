# 博客本地编辑器

双击桌面上的「博客编辑器」即可打开。

## 能做什么

- 写 / 改 / 删文章（左侧列表 + 右侧编辑 + 实时预览）
- 改主题配置（色相、壁纸、首页标题、各种开关）
- 「保存并上线」= 保存 → hexo generate → git commit → git push，Netlify 自动发布
- Ctrl+S 快捷保存并上线，Ctrl+N 新建

## 启动

- 桌面快捷方式「博客编辑器」
- 或双击 `start-editor.cmd`
- 或命令行 `node local-editor/server.js`

启动后访问 http://127.0.0.1:4111

## 说明

- 仅监听 127.0.0.1，不对局域网或公网开放
- 删除文章会先备份到 `backups/deleted/`
- 关闭启动时弹出的黑色窗口即停止服务
