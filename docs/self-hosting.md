# 本地启动与服务边界

[项目首页](../README.md) · [环境变量](../.env.example) · [Compose](../docker/compose.yml)

## 数据库和登录

在仓库根目录复制 `.env.example` 为 `.env` 后再安装依赖。用 `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` 分别生成独立的认证密钥与数据库密码，保留在本机。

- `BETTER_AUTH_SECRET` 用于会话。开发环境可设置 `BETTER_AUTH_URL=http://localhost:3000`、`NEXT_PUBLIC_BASE_URL=http://localhost:3000` 和 `NO_HTTPS=1`。正式环境改用自己的 HTTPS 来源。
- `POSTGRES_URL` 使用 `postgres://USER:PASSWORD@127.0.0.1:5432/DB` 的格式。自带数据库默认用户为 `postgres`，库名为 `better_chatbot`。将 `POSTGRES_PASSWORD` 设置成随机十六进制值，并替换连接串中的密码。已有持久卷不会因修改变量而自动更换密码。
- `AI_GATEWAY_API_KEY` 用于本地网关调用。配置另一个聊天模型不代表向量模型可用。先确认嵌入模型支持 1536 维。
- 安装时会尝试把 `apps/web/.env` 链接到根目录。若系统仅支持复制，修改根目录后检查 Web 副本是否同步。不要提交其中的任何一个。

## 启动路径

只使用数据库容器时，在根目录运行 `pnpm docker:pg`。数据库就绪后执行 `pnpm db:migrate` 和 `pnpm dev`。首次迁移应面向全新的开发库。使用独立数据库时先确认 pgvector 可用。

构建全套容器的命令为 `docker compose --env-file .env -f docker/compose.yml up -d --build`。Compose 使用内部主机名 `postgres`，端口默认只绑定本机。Docker 构建上下文排除真实环境文件，`NEXT_PUBLIC_*` 值可能需要在构建阶段另行注入。此路径未部署验证。

## Storage

上传需要 `SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_URL` 和 `SUPABASE_SERVICE_ROLE_KEY`。检查附件、头像、生成内容对应的存储桶权限。服务角色密钥只能在服务端使用。

## 其他可选集成

| 变量 | 启用前检查 |
| --- | --- |
| `AGENTSET_API_KEY` | 托管命名空间归属、文档同步状态和对外发送的查询 |
| `REDIS_URL` | 恢复流与共享缓存，容器内地址与宿主机地址不同 |
| `E2B_API_KEY` | 沙箱模板、资源限额和执行权限 |
| `EXA_API_KEY` | 网页搜索额度与出站访问 |
| `COMPOSIO_API_KEY` | 用户授权和第三方应用的数据访问范围 |
| `INNGEST_SIGNING_KEY`、`INNGEST_EVENT_KEY` | 后台任务和项目记忆生成 |
| `NOT_ALLOW_ADD_MCP_SERVERS` | 共享实例可设为 1，限制通过界面增加服务 |

桌面外壳会使用单独的 Web 地址。自托管时检查 `KEINSAAS_WEB_URL`。未在本次维护中验证桌面端和远程服务。
