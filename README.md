# 🔥 HabitForge — 习惯锻造

基于《掌控习惯》(Atomic Habits) 四大定律的习惯管理打卡系统。

> 微小的变化，显著的结果 —— 每天进步 1%，一年后进步 37 倍。

## 功能范围

当前版本聚焦**习惯打卡**与**今日记录**两条主线，其余模块（AI 今日安排、每周 AI 复盘、学习中心、注意力管理 / 手机节制 / 环境设计 / 习惯契约）已整体下线。

| 书中概念 | 系统实现 |
|---------|---------|
| 身份认同（第二层改变） | 注册时设定「我想成为…」，习惯可绑定身份标签 |
| 执行意图（第一定律） | 习惯设定执行时间 + 执行地点 |
| 习惯叠加（第一定律） | 「继[某习惯]之后」字段 |
| 两分钟规则（第三定律） | 每个习惯可设「两分钟微习惯版本」 |
| 灵活频率 | 每日 / 每周指定几天 / 每周 N 次 |
| 习惯追踪（第四定律） | 日历热力图、连续链 🔥、积分与等级 |
| 绝不错过两次（第四定律） | 昨日漏卡的习惯在首页提醒 |
| 里程碑奖励 | 连续 7/30/100 天自动解锁成就 + 额外积分 |
| 好习惯 / 戒断分开创建 | 新建先选类型再进专属表单（`/habits/new?type=GOOD|BAD`）；戒断模式聚焦高发时段 / 高发场景 / 替代行动，类型创建后不可互转 |
| 戒断每日记录与趋势 | `habit_type=BAD` 每日记录出现次数 + 发生时间（HH:mm）+ 备注；0 次=忍住了自动计入连续链，>0 次撤销当日打卡；详情页移动端趋势图 + 高发时段分布 |
| 习惯完成版本 / 子任务 | `habit_variants`：如腹肌训练拆成「完整训练 / 两分钟简化训练」，当天完成任一版本均计有效打卡，并记录实际版本（`checkins.variant_id` + `variant_name` 快照） |
| 番茄计时器 | 学习类（`LEARNING`）习惯可开启，默认 25 分钟；服务端保存会话，前端倒计时，到点校验后计入该习惯已完成番茄数（今日 / 累计 / 分钟） |
| 每日记录 | 日记（心情 / 正文 / 图片）+ 关联当日习惯 |
| 习惯心得 | 完成情况 / 感受 / 难度 / 原因 / 困难 / 收获 / 调整 |

## 技术栈

- **前端**: React 19 + TypeScript + Vite 8 + Ant Design 6 + React Router 7 + Axios + Day.js
- **后端**: Spring Boot 3.5 + Spring Security + JWT (jjwt 0.12) + MyBatis-Plus 3.5.5
- **存储**: MySQL 8.0 + Redis 7（打卡限流 + 登出 token 黑名单）+ MinIO（日记图片）
- **部署**: Docker Compose（开发：mysql + redis + backend + frontend/nginx；生产见 `deploy/`）

> 前端已于 v2.0 从 Vue 3 + Vant 重写为 React + Ant Design，桌面端优先。

## 目录结构

```
habit-forge/
├── habitforge-backend/     # Spring Boot 后端
│   └── src/main/
│       ├── java/com/habitforge/
│       │   ├── common/         # Result/异常/Jwt/Redis/频率工具/配置
│       │   └── modules/        # auth/user/habit/checkin/streak/achievement/journal/reflection/storage
│       └── resources/
│           ├── application*.yml
│           └── db/
│               ├── schema.sql              # 全量建库脚本（新库）
│               └── upgrade_*.sql           # 增量脚本（存量库手工执行，顺序见文件名）
├── habitforge-frontend/    # React 19 + Ant Design 6 前端
│   └── src/
│       ├── api/            # axios 客户端 + 各模块接口 + 全局提示桥
│       ├── auth/           # 登录态 Context（token + 用户信息）
│       ├── components/     # AppLayout / HabitCard / ReflectionModal / MonthHeatmap
│       ├── pages/          # Login / Register / Home / Habits / Checkins / Journals / Profile
│       ├── types/          # 与后端对齐的 DTO 类型
│       └── utils/          # 日期、格式化、token 存储
├── deploy/                 # 生产部署包（部署专用 compose + nginx + 部署说明）
│   └── README-部署说明.md   # ← 部署前必读
└── docker-compose.yml      # 本机开发编排
```

## 快速开始

### 方式一：Docker Compose（一键启动）

```bash
docker compose up -d --build
# 前端: http://localhost    后端: http://localhost:8080
```

首次启动 MySQL 会自动执行 `schema.sql` 建表。

> 存量库升级：按文件名顺序手工执行 `habitforge-backend/src/main/resources/db/upgrade_*.sql`。本次习惯增强对应 `upgrade_2026-16_habit_enhance.sql`（幂等，可重复执行）。

### 方式二：本地开发

**1. 准备 MySQL 8 与 Redis**（或直接用已有实例），导入建表脚本：

```bash
mysql -h <host> -uroot -p < habitforge-backend/src/main/resources/db/schema.sql
```

**2. 启动后端**（修改 `application-dev.yml` 中的数据库/Redis 地址）：

```bash
cd habitforge-backend
mvn spring-boot:run
# http://localhost:8080
```

**3. 启动前端**：

```bash
cd habitforge-frontend
npm install
npm run dev
# http://localhost:5173 （/api 已代理到 8080，/images 代理到 MinIO）
```

其他脚本：`npm run build`（tsc 类型检查 + 生产构建）、`npm run typecheck`。

## 核心 API（/api/v1）

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/auth/register` | 注册（返回 token） |
| POST | `/auth/login` | 登录 |
| POST | `/auth/logout` | 登出（token 进黑名单） |
| GET | `/auth/me` | 当前用户信息 |
| PUT | `/user/profile` | 更新身份目标 / 头像 |
| GET/POST | `/habits` · `/habits/{id}` | 习惯 CRUD；创建/更新支持 `variants`（完成版本，最多 8 个）、`pomodoroEnabled`、`pomodoroMinutes`（默认 25） |
| GET | `/habits/today` | 今日待打卡（按频率过滤，附带今日完成版本 / 戒断今日摘要 / 番茄统计） |
| GET | `/habits/stats` | 统计（累计 / 本月完成率 / 最长连续） |
| PUT | `/habits/{habitId}/bad-logs` | 戒断习惯保存某天出现次数 + 发生时间（0 次自动打卡计连续，>0 次撤销当日打卡） |
| GET | `/habits/{habitId}/bad-logs/trend?days=30` | 戒断习惯近 N 天趋势（零填充、日均、0 次天数、上周期对比） |
| POST | `/checkins` | 打卡（幂等防重、重算链、发积分；有完成版本的习惯需传 `variantId`） |
| DELETE | `/checkins/{id}` | 撤销打卡 |
| GET | `/checkins/month?month=2026-08` | 月度打卡日期（热力图） |
| GET | `/checkins/habit/{habitId}` | 某习惯的打卡历史 |
| GET | `/streaks/top` | 习惯链排行 |
| GET/POST | `/journals` · `/journals/{id}` | 日记 CRUD（`GET /journals` 需 `date` 或 `from`+`to`；`DELETE` 是软删） |
| GET | `/journals/today?date=YYYY-MM-DD` | 某天日记（未写时 `data=null`）；`date` 缺省为服务端当天，客户端应传自己的今天 |
| POST | `/journals/{id}/restore` | 恢复软删除的日记（暂无前端入口） |
| POST/DELETE | `/journals/{id}/images` | 日记图片上传 / 删除（桶私有，响应里带 `url` 预签名地址） |
| GET/POST | `/reflections` · `/reflections/{id}` | 心得 CRUD（`GET /journal/{id}`、`/habit/{id}` 按来源查） |
| POST | `/pomodoros/start` | 开始番茄（时长取习惯 `pomodoroMinutes`，缺省 25 分钟；同用户其它未完成番茄自动放弃） |
| GET | `/pomodoros/active` | 当前进行中的番茄（到点未完成的自动结算为已完成） |
| POST | `/pomodoros/{id}/complete` · `/abandon` | 到点完成（服务端校验已到时长）/ 放弃番茄 |
| GET | `/pomodoros/stats?habitId=` | 按习惯统计今日 / 累计已完成番茄数与累计专注分钟 |

统一响应格式：`{ code, message, data, timestamp }`，code=200 成功，401 未登录，3001 今日已打卡等业务码见 `ErrorCode.java`。

> 注意：同一天只能有一篇活跃日记（`4002`）。唯一键是 `(user_id, journal_date, deleted_at)`，软删掉的那天可以重新写一篇。
> 前端在「写今日记录」入口会先查今日是否已有记录，有则直接跳到那篇的编辑页，避免用户填完才被打回。

## 设计要点

1. **链计算采用全量重算**：单用户数据量小，每次打卡/撤销后从全部打卡记录按频率重算 current/longest，避免增量算法在撤销、漏卡、周频率下的边界 bug（`StreakServiceImpl`）。
2. **打卡幂等**：`uk_habit_date` 唯一键 + 捕获 `DuplicateKeyException` 返回友好错误。
3. **打卡事务**：写 checkins、重算 streaks、发积分在同一 `@Transactional`。
4. **频率模型**：DAILY / WEEKLY_DAYS（如周一三五）/ WEEKLY_COUNT（每周 N 次，链按「周」计）。
5. **积分体系**：打卡 +10，里程碑 7/30/100 天分别 +50/+200/+500（写入 achievements），每 100 分升 1 级。
6. **提示不落到静态方法上**：请求层在模块作用域，拿不到 antd 的 ConfigProvider 上下文，所以 `api/feedback.ts` 暴露一个可注入的提示桥，由根组件的 `ToastBridge` 注入 `App.useApp()` 的实例 —— 这样登录失败这种「布局还没挂载」的场景也能正确弹出错误。
7. **戒断记录与打卡联动**：戒断习惯每日记录 `occurrence_count` + `occurrence_times`（逗号分隔 HH:mm）；保存时若为 0 次则复用 `CheckinService.checkin` 生成当日打卡（连续链 / 积分 / 里程碑一致），>0 次则撤销当日打卡。趋势接口按 `max(创建日, 今天-N+1)` 裁剪窗口，避免新建习惯被算成「连续 30 天 0 次」。
8. **版本拆分与快照**：`habit_variants` 归习惯所有，更新时带 id 原地改、不带 id 新增、缺失的删除；`checkins.variant_id` 外键 `ON DELETE SET NULL`，同时冗余 `variant_name` 快照，删版本/改版本名后历史打卡仍可追溯。
9. **番茄以服务端时钟为准**：会话存 `pomodoro_sessions`（RUNNING/COMPLETED/ABANDONED），前端用服务端返回的 `remainingSeconds` 做倒计时（不解析本地时区）；`complete` 校验已到时长（容忍 2 秒偏差），刷新、切后台、关闭弹窗都不丢计时。

## 环境变量

两份 compose 用的变量名**不同**，别混：根 `docker-compose.yml`（本机开发，自带 mysql/redis 容器）用
`MYSQL_ROOT_PASSWORD`；`deploy/docker-compose.yml`（生产，连宿主机 3306 上独立运行的 `mysql8` 容器）用 `MYSQL_USER`/`MYSQL_PASSWORD`。

| 变量 | 说明 |
|------|------|
| `MYSQL_ROOT_PASSWORD` | 根 compose：自带 MySQL 容器的 root 密码（必填） |
| `MYSQL_USER` / `MYSQL_PASSWORD` | deploy compose：宿主机 MySQL 账号（`MYSQL_USER` 默认 root）/ 密码（必填） |
| `JWT_SECRET` | JWT 签名密钥（务必使用强随机值，如 `openssl rand -hex 32`） |
| `MINIO_ENDPOINT` / `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` | MinIO 对象存储（日记图片）。桶是**私有**的，图片由后端签发 30 分钟有效的预签名 URL。⚠️ 签名把 `MINIO_ENDPOINT` 的 host 算进了规范请求，而 MinIO 校验时用的是它收到的 `Host` 头 —— nginx 的 `location /images/` 用 `proxy_set_header Host $proxy_host`（自动取自 `proxy_pass`），所以 `proxy_pass` 里的地址必须和 `MINIO_ENDPOINT` 一致，否则一律 `SignatureDoesNotMatch`，表现为「上传成功、图片全裂」。vite dev 的 `changeOrigin: true` 已经处理了这一点 |
| `SPRING_DATA_REDIS_PASSWORD` | 仅当 Redis 设了 `requirepass` 时填（默认空=不鉴权）。必须写进 compose 的 `environment` 才进得了容器，写在 `.env` 却不转发会静默无效 |
| `APP_CORS_ALLOWED_ORIGIN_PATTERNS` | CORS 允许来源（deploy compose 必填） |

## Android App（Capacitor）

前端是 React SPA，用 Capacitor 套一层 WebView 壳即可打成 APK，业务代码零改动。

```
habitforge-frontend/android/   # Capacitor 生成的原生工程（com.habitforge.app）
```

**构建步骤**

```bash
cd habitforge-frontend
npm run build:app          # 产出 dist/（mode=app）
npx cap sync android       # 拷贝 dist 到 android/app/src/main/assets/public
cd android
./gradlew.bat assembleDebug
# 产物：android/app/build/outputs/apk/debug/app-debug.apk
```

**两个必须知道的点**

1. **JDK 21**：Capacitor 8 的 android 模块以 Java 21 编译，本机默认 JDK 17 会报「无效的源发行版：21」。`android/gradle.properties` 里的 `org.gradle.java.home` 已指向本地 JDK 21，换机器时改这一行或删除后改用 `JAVA_HOME`。
2. **后端地址**：APK 里页面由 `https://localhost` 提供，相对路径 `/api/v1` 打不到后端，必须用绝对地址。地址写在 `.env.app` 的 `VITE_API_BASE_URL`（当前指向线上服务器 `http://43.167.210.80:8081/api/v1`），打包时直接内置，装完即可登录。换服务器只改这一行再重新构建。运行期仍可在**登录页 →「服务器地址」**覆盖，值存在 localStorage 的 `habitforge.apiBase`（升级安装若沿用旧地址，需到这里清空或改写）。注意：截至 2026-12-20，`43.167.210.80:8081` 上运行的后端仍是旧版本，可登录与常规打卡，但不含戒断趋势/完成版本/番茄接口（请求返回 404），完整使用新功能需将本仓库最新后端部署到服务器。

3. **CORS**：WebView 的页面源是 `https://localhost`，请求后端属跨域。服务器只放行特定来源时，预检会直接 403（实测 `43.167.210.80:8081` 就是 403）。所以 `capacitor.config.ts` 开启了 `plugins.CapacitorHttp.enabled`，由 Capacitor 在网络层用原生连接转发请求，绕开浏览器同源策略。若改为服务端放行，需要把 `https://localhost` 加进 `APP_CORS_ALLOWED_ORIGIN_PATTERNS` 并重启后端。

4. **安卓返回手势**：Capacitor 8 默认不拦截系统返回键，右滑会直接退出 App。已在 `src/App.tsx` 注册 `@capacitor/app` 的 `backButton` 监听：按 React Router 的 `history.state.idx` 判断层级，非根页面右滑/返回键回到上一级；根页面调用 `minimizeApp()` 退到后台而不是杀掉进程。新增原生插件后必须执行 `npx cap sync android` 再构建。

**明文流量**：内网后端没有 HTTPS，`AndroidManifest.xml` 已加 `android:usesCleartextTraffic="true"`，否则 Android 9+ 会直接拦掉请求。

**签名**：当前产出的是 **debug 包**，可直接侧载安装，但无法上架应用商店、也不能覆盖升级正式包。要发版请生成自己的 keystore 并配置 `signingConfigs.release`（keystore 务必妥善备份，丢失后无法对已安装用户升级）。

## AI 辅助开发：antd MCP / CLI

前端重写后接入了 Ant Design 官方工具链，让 AI 在写页面前能查到准确的组件 API，而不是凭记忆猜：

```bash
npm i -g @ant-design/cli        # 需要 Node >= 20

antd list                       # 全部组件
antd info Table                 # Props / 默认值 / 引入版本
antd demo DatePicker basic      # 可运行示例源码
antd token Button               # Design Token
antd semantic Card              # classNames / styles 钩子结构
antd lint ./src                 # 废弃 API 与最佳实践检查
```

MCP 服务（把上面这些能力暴露给 AI 助手）：

```bash
antd mcp                        # 启动 stdio 服务
antd setup --client cursor --mode both   # 或让 CLI 写入 IDE 配置
```

项目内已配置 `.vscode/mcp.json`；WorkBuddy 侧配置在 `~/.workbuddy/mcp.json`，新增后需在连接器管理页点「信任」才生效。

## Roadmap

- [ ] 补卡保护卡（每月 1 次）
- [ ] 打卡提醒推送
- [ ] 记录按月归档与检索
- [ ] 移动端适配（当前为桌面优先）

## 📄 License

MIT
