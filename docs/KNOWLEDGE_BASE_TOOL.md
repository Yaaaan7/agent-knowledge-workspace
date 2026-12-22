# 一次检索怎样变成可引用的证据

[项目首页](../README.md) · [配置指南](self-hosting.md)

## 三条路径

| 来源 | 路由与决策 | 结果 |
| --- | --- | --- |
| 项目文档 | [searchProjectKnowledge](../apps/web/src/lib/agentset/retrieval.ts) 结合凭据、项目归属与后端配置选择 Agentset 或本地搜索 | 统一为带内容和分数的 RetrievalSource |
| 项目记忆 | [buildProjectRetrievalPrompt](../apps/web/src/lib/project-brain/retrieve-for-chat.ts) 在开关检查后并发查询项目资料、记忆、状态、关系 | 向量与全文列表按排名融合，文档另行筛选 |
| Agent 绑定 | [buildAgentKnowledgeRetrievalPrompt](../apps/web/src/lib/agentset/agent-knowledge.ts) 校验知识库与项目访问范围，合并授权命名空间 | 证据正文和来源索引 |

项目文档的后端选择发生在请求前。托管服务出错时不保证自动改查本地。独立知识库依赖 Agentset。项目记忆关闭不会停用用户显式选择的工具或其他知识库。

## 为什么先去重再截断

假设请求两条证据，候选为 A 的片段 7（0.91）、同一片段副本（0.87）和 B 的片段 2（0.74）。若直接截取两条，模型只能看到 A。本次在多命名空间合并时先用 [rankSources](../apps/web/src/lib/agentset/rank-sources.ts) 选出 A 的高分副本，再保留 B。示例分数是测试输入。

只在具有文档标识与片段标识时去重。缺少标识时宁可保留两条，也不按同名文件猜测。单一命名空间的服务端候选截断仍可能影响召回。`AGENTSET_RETRIEVAL_MIN_SCORE` 默认 0.35，`AGENTSET_RETRIEVAL_RERANK_LIMIT` 默认 5，配置上限 10。[相关性过滤](../apps/web/src/lib/agentset/filter-relevant-results.ts) 沿用上游判定，首条低于 0.5 且与次条差值小于 0.05 时放弃这一组低置信度结果。

## 排名融合与引用

[rrfFuse](../apps/web/src/lib/project-brain/rank-fusion.ts) 对某条项目记忆累加各召回列表中的 `weight / (60 + rank)`，名次从 1 开始。这一步用来合并不同评分体系的有序结果。上面的文档相似度阈值不用于 RRF 分数。

[引用格式](../apps/web/src/lib/agentset/citation-context.ts) 让模型看到带编号的片段与文件名、文档 ID、页码、片段 ID。编号与筛选后的顺序一致。引用是否真正支持答案，需要逐条对照原文。

## 复核建议

用同名的两份不同文档、重复返回的同一片段、缺失页码、关闭记忆、设置读取失败和部分服务超时构造用例。已有[离线排序测试](../tests/offline/rank-sources.test.mjs)和[项目检索测试](../apps/web/src/lib/project-brain/retrieve-for-chat.test.ts)。后者依赖 Vitest。
