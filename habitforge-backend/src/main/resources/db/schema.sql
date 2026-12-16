-- ============================================================
-- 数据库: habitforge
-- 字符集: utf8mb4 (支持emoji)
-- ============================================================

CREATE DATABASE IF NOT EXISTS habitforge
    DEFAULT CHARACTER SET utf8mb4
    DEFAULT COLLATE utf8mb4_unicode_ci;

USE habitforge;

-- ============================================================
-- 1. 用户表
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id              VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    username        VARCHAR(50)     NOT NULL UNIQUE COMMENT '用户名',
    email           VARCHAR(100)    NOT NULL UNIQUE COMMENT '邮箱',
    password_hash   VARCHAR(255)    NOT NULL COMMENT '密码哈希(BCrypt)',
    identity_goal   VARCHAR(500)    NULL COMMENT '身份设定: 我想成为...',
    avatar_url      VARCHAR(500)    NULL COMMENT '头像URL',
    points          INT             DEFAULT 0 COMMENT '积分',
    level           INT             DEFAULT 1 COMMENT '等级',
    focus_daily_limit INT           NULL COMMENT '每日娱乐时长上限(分钟, NULL=用系统默认值)',
    is_active       TINYINT(1)      DEFAULT 1 COMMENT '是否启用',
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    last_login_at   DATETIME        NULL,
    INDEX idx_email (email),
    INDEX idx_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表';

-- ============================================================
-- 2. 习惯表（新增: habit_type / frequency_* / deleted）
-- ============================================================
CREATE TABLE IF NOT EXISTS habits (
    id                  VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    user_id             VARCHAR(36)     NOT NULL COMMENT '所属用户',
    name                VARCHAR(100)    NOT NULL COMMENT '习惯名称',
    identity_tag        VARCHAR(100)    NULL COMMENT '身份标签(如: 读者,跑步者)',
    category            VARCHAR(20)     DEFAULT 'OTHER' COMMENT '分类: HEALTH/LEARNING/WORK/LIFE/OTHER',
    habit_type          VARCHAR(20)     DEFAULT 'GOOD' COMMENT 'GOOD好习惯/BAD坏习惯(预留)',
    frequency_type      VARCHAR(20)     DEFAULT 'DAILY' COMMENT '频率: DAILY每日/WEEKLY_DAYS每周指定几天/WEEKLY_COUNT每周N次',
    frequency_days      VARCHAR(20)     NULL COMMENT 'WEEKLY_DAYS时每周哪几天,如1,3,5(1=周一)',
    frequency_target    INT             DEFAULT 1 COMMENT 'WEEKLY_COUNT时每周目标次数',
    two_minute_version  VARCHAR(200)    NULL COMMENT '两分钟微习惯版本',
    exec_time           VARCHAR(50)     NULL COMMENT '执行时间(如: 07:00)',
    exec_place          VARCHAR(100)    NULL COMMENT '执行地点(如: 客厅)',
    stack_after         VARCHAR(100)    NULL COMMENT '习惯叠加: 继[某习惯]之后',
    pomodoro_enabled    TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '是否开启番茄计时器(仅学习类习惯)',
    pomodoro_minutes    INT             NOT NULL DEFAULT 25 COMMENT '番茄默认时长(分钟)',
    is_active           TINYINT(1)      DEFAULT 1 COMMENT '是否进行中',
    deleted             TINYINT(1)      DEFAULT 0 COMMENT '逻辑删除: 0正常 1已删除',
    priority            INT             DEFAULT 0 COMMENT '优先级(数字越大越靠前)',
    created_at          DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at          DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_category (category),
    INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='习惯表';

-- ============================================================
-- 2.1 习惯完成版本/子任务表（如腹肌训练: 完整训练 / 两分钟简化训练）
--     当天完成任一版本均计为有效打卡，checkins 记录实际完成版本
-- ============================================================
CREATE TABLE IF NOT EXISTS habit_variants (
    id                  VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    habit_id            VARCHAR(36)     NOT NULL COMMENT '所属习惯',
    name                VARCHAR(50)     NOT NULL COMMENT '版本/子任务名称',
    description         VARCHAR(200)    NULL COMMENT '版本说明(可选)',
    duration_minutes    INT             NULL COMMENT '预计时长(分钟, 可选)',
    sort_order          INT             DEFAULT 0 COMMENT '排序(越小越靠前)',
    created_at          DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at          DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE,
    INDEX idx_variant_habit (habit_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='习惯完成版本表';

-- ============================================================
-- 3. 打卡记录表
-- ============================================================
CREATE TABLE IF NOT EXISTS checkins (
    id              VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    habit_id        VARCHAR(36)     NOT NULL COMMENT '习惯ID',
    check_date      DATE            NOT NULL COMMENT '打卡日期',
    is_completed    TINYINT(1)      DEFAULT 1 COMMENT '是否完成',
    variant_id      VARCHAR(36)     NULL COMMENT '实际完成的版本/子任务ID',
    variant_name    VARCHAR(50)     NULL COMMENT '实际完成版本名称快照(版本删除后仍可追溯)',
    note            VARCHAR(500)    NULL COMMENT '备注/感想',
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE,
    FOREIGN KEY (variant_id) REFERENCES habit_variants(id) ON DELETE SET NULL,
    UNIQUE KEY uk_habit_date (habit_id, check_date),
    INDEX idx_habit_id (habit_id),
    INDEX idx_check_date (check_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='打卡记录表';

-- ============================================================
-- 3.1 戒断习惯每日出现记录表（0 次 = 当天忍住了 → 同步 checkins 计入连续链）
--     occurrence_times 为逗号分隔的 HH:mm，如 "14:30,22:10"
-- ============================================================
CREATE TABLE IF NOT EXISTS bad_habit_logs (
    id                VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    habit_id          VARCHAR(36)     NOT NULL COMMENT '戒断习惯ID',
    log_date          DATE            NOT NULL COMMENT '记录日期',
    occurrence_count  INT             NOT NULL DEFAULT 0 COMMENT '当日出现/复犯次数, 0=忍住了',
    occurrence_times  VARCHAR(600)    NULL COMMENT '发生时间列表(HH:mm 逗号分隔)',
    note              VARCHAR(200)    NULL COMMENT '诱因/情境备注',
    created_at        DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE,
    UNIQUE KEY uk_bad_habit_date (habit_id, log_date),
    INDEX idx_bad_habit_date (habit_id, log_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='戒断习惯每日出现记录表';

-- ============================================================
-- 3.2 番茄计时记录表（按习惯统计已完成番茄次数）
--     status: RUNNING 进行中 / COMPLETED 已完成 / ABANDONED 已放弃
-- ============================================================
CREATE TABLE IF NOT EXISTS pomodoro_sessions (
    id                VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    user_id           VARCHAR(36)     NOT NULL COMMENT '所属用户',
    habit_id          VARCHAR(36)     NOT NULL COMMENT '关联习惯',
    duration_minutes  INT             NOT NULL DEFAULT 25 COMMENT '本次番茄时长(分钟)',
    started_at        DATETIME        NOT NULL COMMENT '开始时间',
    ended_at          DATETIME        NULL COMMENT '结束时间(完成/放弃)',
    status            VARCHAR(20)     NOT NULL DEFAULT 'RUNNING' COMMENT 'RUNNING/COMPLETED/ABANDONED',
    created_at        DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE,
    INDEX idx_pomodoro_habit_status (habit_id, status),
    INDEX idx_pomodoro_user_status (user_id, status),
    INDEX idx_pomodoro_ended (habit_id, ended_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='番茄计时记录表';

-- ============================================================
-- 4. 习惯链表
-- ============================================================
CREATE TABLE IF NOT EXISTS streaks (
    id                  VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    habit_id            VARCHAR(36)     NOT NULL COMMENT '习惯ID',
    current_streak      INT             DEFAULT 0 COMMENT '当前连续天数',
    longest_streak      INT             DEFAULT 0 COMMENT '最长连续天数',
    last_check_date     DATE            NULL COMMENT '最后打卡日期',
    updated_at          DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE,
    UNIQUE KEY uk_habit_id (habit_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='习惯链表';

-- ============================================================
-- 5. 环境设置表
-- ============================================================
CREATE TABLE IF NOT EXISTS environment_settings (
    id              VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    user_id         VARCHAR(36)     NOT NULL COMMENT '所属用户',
    type            VARCHAR(20)     NOT NULL COMMENT '类型: PROMPT/RESISTANCE/COMMITMENT',
    category        VARCHAR(20)     DEFAULT 'OTHER' COMMENT '类别: PHONE手机节制/HABIT习惯环境/OTHER其他',
    description     VARCHAR(500)    NOT NULL COMMENT '设置描述',
    target_habit_id VARCHAR(36)     NULL COMMENT '关联的习惯ID',
    is_active       TINYINT(1)      DEFAULT 1 COMMENT '是否生效',
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='环境设置表';

-- ============================================================
-- 6. 习惯契约表（单用户场景: 问责伙伴改为手填姓名）
-- ============================================================
CREATE TABLE IF NOT EXISTS contracts (
    id              VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    user_id         VARCHAR(36)     NOT NULL COMMENT '发起用户',
    habit_id        VARCHAR(36)     NOT NULL COMMENT '关联习惯',
    partner_name    VARCHAR(100)    NOT NULL COMMENT '问责伙伴姓名',
    penalty         VARCHAR(500)    NOT NULL COMMENT '违约代价描述',
    is_public       TINYINT(1)      DEFAULT 0 COMMENT '是否公开',
    status          VARCHAR(20)     DEFAULT 'ACTIVE' COMMENT '状态: ACTIVE/COMPLETED/BROKEN',
    signed_at       DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='习惯契约表';

-- ============================================================
-- 7. 复盘记录表
-- ============================================================
CREATE TABLE IF NOT EXISTS reviews (
    id              VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    user_id         VARCHAR(36)     NOT NULL COMMENT '所属用户',
    type            VARCHAR(20)     NOT NULL COMMENT '类型: DAILY/WEEKLY/MONTHLY/QUARTERLY',
    title           VARCHAR(200)    NULL COMMENT '标题',
    good_things     TEXT            NULL COMMENT '做得好的事',
    bad_things      TEXT            NULL COMMENT '做得不好的事',
    learnings       TEXT            NULL COMMENT '学到的东西',
    suggestions     TEXT            NULL COMMENT '改进建议(P0 周报: AI 生成后用户可编辑)',
    score           TINYINT         NULL COMMENT '综合评分 0-100(AI 生成, 用户可改)',
    period_start    DATE            NULL COMMENT '统计区间起(WEEKLY=周一)',
    period_end      DATE            NULL COMMENT '统计区间止(WEEKLY=周日)',
    stats_snapshot  TEXT            NULL COMMENT '客观数据快照 JSON(供审计/复现, 与喂给 AI 的同源)',
    ai_generated    TINYINT(1)      DEFAULT 0 COMMENT '内容是否由 AI 生成(生成后仍可编辑)',
    model           VARCHAR(100)    NULL COMMENT '生成所用模型',
    total_tokens    INT             NULL COMMENT '本次生成 token 用量',
    review_date     DATE            NOT NULL COMMENT '复盘日期(周报=生成当天)',
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_user_type_period (user_id, type, period_start),
    INDEX idx_user_id (user_id),
    INDEX idx_review_date (review_date),
    INDEX idx_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='复盘记录表';

-- ============================================================
-- 8. 成就表（链里程碑: 7/30/100天）
-- ============================================================
CREATE TABLE IF NOT EXISTS achievements (
    id              VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    user_id         VARCHAR(36)     NOT NULL COMMENT '所属用户',
    name            VARCHAR(100)    NOT NULL COMMENT '成就名称',
    icon            VARCHAR(50)     NULL COMMENT '成就图标',
    description     VARCHAR(500)    NULL COMMENT '成就描述',
    achieved_at     DATETIME        DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_user_name (user_id, name),
    INDEX idx_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='成就表';

-- ============================================================
-- 9. 日记表（每日记录: user × day 一天一篇, journal_date 可补写过去）
-- ============================================================
CREATE TABLE IF NOT EXISTS journals (
    id              VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    user_id         VARCHAR(36)     NOT NULL COMMENT '所属用户',
    journal_date    DATE            NOT NULL COMMENT '日记日期(区别于created_at,允许补写)',
    title           VARCHAR(200)    NULL COMMENT '标题',
    mood            TINYINT         NULL COMMENT '心情: 1😊好 2😐一般 3😫疲惫',
    content         TEXT            NULL COMMENT '正文(自由文本)',
    deleted_at      DATETIME(3)     NOT NULL DEFAULT '1970-01-01 00:00:00.000' COMMENT '软删时间; 1970-01-01 = 未删除',
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    -- 唯一键带上 deleted_at: 软删掉的那天可以重新写一篇。
    -- deleted_at 用哨兵值而非 NULL —— MySQL 唯一索引不对 NULL 去重,
    -- 可空的话「一天一篇」会静默失效(create 靠 DuplicateKeyException 返 4002)。
    UNIQUE KEY uk_user_date_alive (user_id, journal_date, deleted_at),
    INDEX idx_journal_date (journal_date),
    INDEX idx_user_alive_date (user_id, deleted_at, journal_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='日记表';

-- ============================================================
-- 10. 日记-习惯关联表（一篇日记关联多个习惯, 防重复）
-- ============================================================
CREATE TABLE IF NOT EXISTS journal_habits (
    id              VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    journal_id      VARCHAR(36)     NOT NULL COMMENT '日记ID',
    habit_id        VARCHAR(36)     NOT NULL COMMENT '习惯ID',
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (journal_id) REFERENCES journals(id) ON DELETE CASCADE,
    FOREIGN KEY (habit_id)   REFERENCES habits(id)   ON DELETE CASCADE,
    UNIQUE KEY uk_journal_habit (journal_id, habit_id),
    INDEX idx_habit_id (habit_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='日记-习惯关联表';

-- ============================================================
-- 11. 日记图片表（MySQL 只存 objectKey+元数据, 字节在 MinIO）
-- ============================================================
CREATE TABLE IF NOT EXISTS journal_images (
    id              VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    journal_id      VARCHAR(36)     NOT NULL COMMENT '日记ID',
    object_key      VARCHAR(255)    NOT NULL COMMENT 'MinIO对象键: habitforge/journal/{yyyy}/{MM}/{dd}/{uuid}.{ext}',
    original_name   VARCHAR(255)    NULL COMMENT '上传时原始文件名',
    content_type    VARCHAR(50)     NOT NULL COMMENT 'MIME类型',
    file_size       INT             DEFAULT 0 COMMENT '字节数',
    width           INT             NULL COMMENT '图片宽度(读不出为NULL)',
    height          INT             NULL COMMENT '图片高度(读不出为NULL)',
    sort_order      INT             DEFAULT 0 COMMENT '排序(越小越靠前)',
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (journal_id) REFERENCES journals(id) ON DELETE CASCADE,
    INDEX idx_journal_id (journal_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='日记图片表';

-- ============================================================
-- 12. 习惯心得表（每个 Journal × Habit 至多一条; 关联当日打卡）
-- ============================================================
CREATE TABLE IF NOT EXISTS habit_reflections (
    id              VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    journal_id      VARCHAR(36)     NOT NULL COMMENT '所属日记ID',
    habit_id        VARCHAR(36)     NOT NULL COMMENT '习惯ID',
    checkin_id      VARCHAR(36)     NULL COMMENT '关联打卡记录(未完成时为NULL)',
    result          TINYINT         NOT NULL COMMENT '完成情况: 1完成 0未完成',
    feeling         TINYINT         NULL COMMENT '今日感受: 1😊好 2😐一般 3😫糟糕',
    difficulty      TINYINT         NULL COMMENT '难度: 1-5星',
    reason          VARCHAR(500)    NULL COMMENT '为什么今天能做到/没做到',
    obstacle        VARCHAR(500)    NULL COMMENT '遇到了什么困难',
    learning        VARCHAR(500)    NULL COMMENT '今天学到了什么',
    adjustment      VARCHAR(500)    NULL COMMENT '明天准备怎么调整',
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (journal_id) REFERENCES journals(id) ON DELETE CASCADE,
    FOREIGN KEY (habit_id)   REFERENCES habits(id)   ON DELETE CASCADE,
    FOREIGN KEY (checkin_id) REFERENCES checkins(id) ON DELETE SET NULL,
    UNIQUE KEY uk_journal_habit (journal_id, habit_id),
    INDEX idx_habit_id (habit_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='习惯心得表';

-- ============================================================
-- 学习中心相关表已移除（refactor/drop-study）
--   原 13-20 节: subjects / chapters / flashcards / card_review_logs /
--                notes / note_images / questions / wrong_questions
--   原 25 节:    study_sessions
--   存量库请执行 upgrade_2026-14_drop_study.sql
--   （其中含 plan_blocks 的 subject_id/chapter_id 外键与列摘除）
-- ============================================================

-- ============================================================
-- 21. 每日计划表（P2 AI 今日安排: 一天一份 uk_user_date; 懒创建: 首次存时段或生成时建行）
-- ============================================================
CREATE TABLE IF NOT EXISTS daily_plans (
    id              VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    user_id         VARCHAR(36)     NOT NULL COMMENT '所属用户',
    plan_date       DATE            NOT NULL COMMENT '计划日期(服务端 LocalDate)',
    gen_count       INT             DEFAULT 0 COMMENT '当日生成次数(冗余计数, 限流真值在 Redis)',
    last_model      VARCHAR(100)    NULL COMMENT '最近一次生成所用模型',
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_user_date (user_id, plan_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='每日计划表';

-- ============================================================
-- 22. 计划块表（时间块; 引用列 FK SET NULL: 习惯/科目删了不连删块; 状态机 PROPOSED→ADOPTED→DONE→SKIPPED）
-- ============================================================
CREATE TABLE IF NOT EXISTS plan_blocks (
    id              VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    plan_id         VARCHAR(36)     NOT NULL COMMENT '所属每日计划',
    habit_id        VARCHAR(36)     NULL COMMENT '关联习惯(AI 只能从候选清单挑选, 防幻觉白名单校验)',
    block_type      VARCHAR(20)     NOT NULL COMMENT '类型: HABIT习惯/STUDY学习/REST休息/OTHER其他',
    title           VARCHAR(100)    NOT NULL COMMENT '标题(中文≤30字由 prompt+校验约束)',
    start_time      TIME            NOT NULL COMMENT '开始时间',
    end_time        TIME            NOT NULL COMMENT '结束时间',
    sort_order      INT             DEFAULT 0 COMMENT '排序(越小越靠前)',
    status          VARCHAR(20)     DEFAULT 'PROPOSED' COMMENT '状态: PROPOSED待采纳/ADOPTED已采纳/DONE已完成/SKIPPED已跳过',
    source          VARCHAR(10)     DEFAULT 'AI' COMMENT '来源: AI生成/MANUAL手动(手动块创建即 ADOPTED)',
    completed_at    DATETIME        NULL COMMENT '完成时间(仅 DONE 非空)',
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (plan_id)    REFERENCES daily_plans(id) ON DELETE CASCADE,
    FOREIGN KEY (habit_id)   REFERENCES habits(id)      ON DELETE SET NULL,
    INDEX idx_plan (plan_id),
    INDEX idx_habit (habit_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='计划块表';

-- ============================================================
-- 23. 计划空闲时段表（PUT 整体覆盖式保存: 事务内先删后插）
-- ============================================================
CREATE TABLE IF NOT EXISTS plan_free_slots (
    id              VARCHAR(36)     PRIMARY KEY DEFAULT (UUID()),
    plan_id         VARCHAR(36)     NOT NULL COMMENT '所属每日计划',
    start_time      TIME            NOT NULL COMMENT '开始时间',
    end_time        TIME            NOT NULL COMMENT '结束时间',
    label           VARCHAR(50)     NULL COMMENT '标签(如: 午休/晚间, 纯前端快捷标签预设)',
    sort_order      INT             DEFAULT 0 COMMENT '排序(越小越靠前)',
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (plan_id) REFERENCES daily_plans(id) ON DELETE CASCADE,
    INDEX idx_plan (plan_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='计划空闲时段表';

-- ============================================================
-- 24. AI 生成流水表（成本审计+排障; raw_output 定期裁剪留 30 天）
-- ============================================================
CREATE TABLE IF NOT EXISTS plan_generations (
    id                VARCHAR(36)   PRIMARY KEY DEFAULT (UUID()),
    user_id           VARCHAR(36)   NOT NULL COMMENT '所属用户',
    plan_id           VARCHAR(36)   NULL COMMENT '目标计划(懒创建失败时可空; 周报流行为空)',
    kind              VARCHAR(20)   DEFAULT 'PLAN' COMMENT '类型: PLAN今日安排/WEEKLY_REPORT周报',
    model             VARCHAR(100)  NULL COMMENT '模型名',
    prompt_tokens     INT           NULL COMMENT '输入 token 用量',
    completion_tokens INT           NULL COMMENT '输出 token 用量',
    total_tokens      INT           NULL COMMENT '总 token 用量',
    success           TINYINT(1)    NOT NULL COMMENT '本次生成是否成功',
    error             VARCHAR(500)  NULL COMMENT '失败原因摘要',
    raw_output        MEDIUMTEXT    NULL COMMENT '模型原始输出(排障留痕)',
    created_at        DATETIME      DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME      DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)      ON DELETE CASCADE,
    FOREIGN KEY (plan_id) REFERENCES daily_plans(id) ON DELETE SET NULL,
    INDEX idx_user_time (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI 生成流水表';


-- ============================================================
-- 26. 注意力日志表（P2 手机节制: user × day 一天一行, 与 journals 同构）
--     娱乐时长 ≤ 用户上限 记为「节制达标」, 达标/撤销按差量结算积分
-- ============================================================
CREATE TABLE IF NOT EXISTS focus_logs (
    id                    VARCHAR(36)  PRIMARY KEY DEFAULT (UUID()),
    user_id               VARCHAR(36)  NOT NULL COMMENT '所属用户',
    log_date              DATE         NOT NULL COMMENT '日志日期(不允许未来)',
    entertainment_minutes INT          NULL COMMENT '娱乐/短视频时长(分钟; NULL=当日尚未录入, 不算达标)',
    pickups               INT          NULL COMMENT '拿起手机次数(可选)',
    urge_total            INT          NOT NULL DEFAULT 0 COMMENT '当日冲动次数(想刷的瞬间)',
    urge_resisted         INT          NOT NULL DEFAULT 0 COMMENT '其中忍住没刷的次数',
    note                  VARCHAR(200) NULL COMMENT '备注',
    created_at            DATETIME     DEFAULT CURRENT_TIMESTAMP,
    updated_at            DATETIME     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_user_date (user_id, log_date),
    INDEX idx_user_date (user_id, log_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='注意力日志表(手机节制)';
