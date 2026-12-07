# LLM 应用设计 —— 全栈项目

- 姓名：张涛
- 学号：24001010104
- 班级：计算机24001
- 项目名称：LLM 智能应用平台
- 项目类别：AI 应用（LLM 应用设计，综合基础 AI 聊天 / RAG 知识库 / Harness 商业评论情感分析）

## 环境要求

- Node.js 24 及以上（推荐安装 cnpm）
- MySQL 8.0（用户名 root、密码 root）
- Chrome / Edge 浏览器

## 启动步骤

1. 双击根目录 `start.bat`（自动安装依赖、启动后端、打开浏览器 http://localhost:104）
2. 或手动：进入 `backend/` 执行 `cnpm i`（失败则 `npm i`），再执行 `node app.js`
3. 数据库凭据与大模型密钥配置在 `backend/.env`（已加入 .gitignore）

## 功能清单

| 页面 | 说明 |
| --- | --- |
| 首页 index.html | Canvas 粒子背景动画 + 全部页面导航入口 |
| database.html | 数据库连接测试（输入用户名/密码，成功与失败均有提示） |
| news.html | 科技新闻列表（MySQL 持久化） |
| chat.html | 基础 AI 聊天（多轮上下文 + 超长历史自动压缩） |
| kb_upload.html | 知识库文件上传（TXT/PDF 解析、分块、TF-IDF 索引） |
| kb_chat.html | 基于知识库的专属自动客服（RAG 检索 + 引用来源） |
| review.html | 商业评论情感分析（上传 Excel，LLM 判定好评/中评/差评，饼状图 + 精选评论） |

## 目录结构

```
frontend/   原生 HTML/CSS/JS（无第三方库/CDN）
backend/    Node.js + Express（RESTful + MVC，端口 104，/api/ 前缀）
zhangtao_comments_demo.xlsx   根目录商业评论 Excel 模拟数据
```
