# Agent Knowledge Workspace · 项目知识问答工作台

把项目文档、对话记录和可调用的工具放在同一个工作区。用户提问时，系统根据项目记忆设置检索资料，把相关片段和出处交给模型，再将答案与工具调用过程流式返回。

**开源二次开发**，基于 [keinsaasforever/better-chatbot](https://github.com/keinsaasforever/better-chatbot/tree/6f4183566bc48616303cb84055f11f79578c82fe) 的 Navigator Community Edition，源自 [cgoinglove/better-chatbot](https://github.com/cgoinglove/better-chatbot)。保留原 [MIT 许可证](LICENSE) 和署名。上游已实现聊天、Agent、工具、项目记忆与 RAG。本次维护聚焦检索开关、证据去重、引用排序和本地配置。

[检索实现](docs/KNOWLEDGE_BASE_TOOL.md) · [配置指南](docs/self-hosting.md) · [维护记录](docs/maintenance.md) · [文档索引](docs/README.md) · [本次代码差异](https://github.com/Yaaaan7/agent-knowledge-workspace/compare/1ac69ec...main)

## 适用场景

例如团队维护了多版产品规格书，成员想知道「导出数量上限由哪一版调整，原文在哪一页？」。系统可以从已索引的资料中筛选证据，并把文件名、页码和片段标识交给模型。缺少页码时保留已有元数据。回答仍需对照原文复核。

| 能力 | 实现入口 |
| --- | --- |
| 多轮对话、模型选择与流式工具调用 | [聊天路由](apps/web/src/app/api/chat/route.ts) · [模型映射](apps/web/src/lib/ai/models.ts) |
| 项目资料、知识库绑定和来源索引 | [项目检索](apps/web/src/lib/agentset/retrieval.ts) · [Agent 知识](apps/web/src/lib/agentset/agent-knowledge.ts) |
| 项目记忆的关键词与向量检索 | [检索编排](apps/web/src/lib/project-brain/retrieve-for-chat.ts) · [排名融合](apps/web/src/lib/project-brain/rank-fusion.ts) |
| 工具与扩展 | [工具实现](apps/web/src/lib/ai/tools) · [MCP](apps/web/src/lib/ai/mcp) · [桌面端](apps/desktop) |

## 系统架构

```mermaid
flowchart LR
  UI[Next.js 对话界面] --> Chat[聊天 API]
  Chat --> Auth[Better Auth 与会话归属检查]
  Auth --> Context[本轮上下文]
  Context --> History[历史消息窗口]
  Context --> Memory[项目记忆]
  Context --> Bindings[Agent 绑定的知识库]
  Memory --> PG[(PostgreSQL 与 pgvector)]
  Memory --> Hosted[Agentset 可选]
  Bindings --> Hosted
  Context --> Loop[AI SDK 流式调用]
  Loop <--> Model[AI Gateway 或自定义模型]
  Loop <--> Tools[内置工具和 MCP]
  Loop --> UI
```

Web 主链路使用 TypeScript、Next.js 15、React、AI SDK 7、Better Auth、Drizzle ORM 与 PostgreSQL。工作区由 pnpm 和 Turborepo 管理。Redis 可用于恢复流，Supabase 用于附件，Agentset 提供托管检索，均需按使用场景配置。Electron 桌面端和本地 stdio 服务为可选入口。

## 一次提问的处理流程

```mermaid
flowchart TD
  Ask[新消息] --> Check[验证身份和请求结构并检查线程归属]
  Check --> Gate{需要检索且项目记忆开启}
  Gate -->|否| History[组装历史和本轮上下文]
  Gate -->|是| Docs[项目文档检索]
  Gate -->|是| Brain[向量与全文召回]
  Brain --> RRF[按排名融合并补充关联内容]
  Docs --> Rank[筛选证据并重排引用]
  Rank --> History
  RRF --> History
  History --> Stream[流式生成]
  Stream --> Choose{需要工具且允许继续}
  Choose -->|是| Call[执行工具或等待确认]
  Call --> Stream
  Choose -->|否| Save[返回回答并保存消息]
```

### 核心实现

1. **项目记忆开关**　问候语等简单输入先跳过检索。读取项目设置后才并行请求文档、向量片段、全文片段、状态和图关系。关闭、项目不存在或读取失败时，本次不注入项目记忆。显式绑定的 Agent 知识库有独立的访问与检索逻辑。
2. **两类检索结果分别处理**　项目记忆中的向量与全文列表按 RRF 融合。文档结果使用相似度阈值和低置信度判断。多命名空间合并时，先过滤空文本和非有限分数，再按文档与片段标识保留高分副本，最后截取 Top-K、连续编号。详见 [rankSources](apps/web/src/lib/agentset/rank-sources.ts)。
3. **上下文与工具**　仓库层使用 [50 条历史消息窗口](apps/web/src/lib/const.ts)。[本轮资料](apps/web/src/app/api/chat/chat/retrieval-context.ts) 在缓存断点后附加，避免把动态证据写入固定系统提示词。聊天路由使用 `streamText` 和 `stepCountIs(10)` 约束单次工具循环。
4. **模型与向量**　[模型注册表](apps/web/src/lib/ai/models.ts) 区分网关与自定义提供商。本地文档向量列固定为 1536 维，[嵌入入口](apps/web/src/lib/ai/rag/embed-rag.ts) 校验维度。更换嵌入模型前需要规划重建索引。

## 代码布局

```text
apps/web/src/
  app/api/        对话、项目、文档和知识库路由
  lib/ai/         模型、工具、MCP、嵌入
  lib/agentset/   托管检索、片段元数据、引用
  lib/project-brain/  项目记忆、排名融合与图关系
  lib/db/         Drizzle 表、仓库与迁移
apps/desktop/     Electron 外壳
packages/         共享的认证和 MCP 契约
servers/mcp-stdio/ 本地工具服务
docker/           本地 Compose 配置
tests/            离线样例和端到端测试
```

## 本地使用

建议使用 Node.js 24、pnpm 10.2.1 和启用 pgvector 的 PostgreSQL。在项目根目录操作。以下命令使用 PowerShell。

```powershell
git clone https://github.com/Yaaaan7/agent-knowledge-workspace.git
cd agent-knowledge-workspace
Copy-Item .env.example .env
```

先编辑 [环境模板](.env.example) 的本地副本。为 `BETTER_AUTH_SECRET` 设置随机值，配置 `AI_GATEWAY_API_KEY` 和本机数据库连接 `POSTGRES_URL`。使用自带 Compose 数据库时还需设置 `POSTGRES_PASSWORD`，保持与连接串一致。详见[本地启动与可选服务](docs/self-hosting.md)。

```powershell
pnpm install --frozen-lockfile
pnpm docker:pg
pnpm db:migrate
pnpm dev
```

已有独立数据库时跳过 `pnpm docker:pg`。数据库就绪后再执行迁移。打开 `http://localhost:3000`，注册本地账号，选择可用模型。验证知识问答还需要完成文档入库与嵌入。只看排序逻辑可直接运行以下命令，无需数据库和密钥。

```sh
node --test tests/offline/rank-sources.test.mjs
```

## 维护状态和限制

2026-12-22 整理。4 项离线排序测试通过。项目记忆开关的 Vitest 用例已补充，未运行。依赖未装齐，完整检查、迁移、远端模型、MCP、桌面端和端到端对话未验证。这里没有检索质量或响应延迟的实测指标。

生产环境需要复核身份、来源域名、上传权限和外部工具授权。即使使用本地向量数据库，嵌入与生成也可能请求远程模型。请先使用可公开的样例资料。
