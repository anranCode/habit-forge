-- ============================================================
-- 增量升级: 习惯能力增强 —— 完成版本 / 戒断每日记录 / 番茄计时器
-- 日期: 2026-12-16
-- 适用: 存量库（schema.sql 之前创建的库；新库直接执行 schema.sql 即可）
--
-- 内容:
--   1. habits 增加 pomodoro_enabled / pomodoro_minutes（仅学习类习惯可开启）
--   2. 新增 habit_variants 表（习惯完成版本/子任务）
--   3. checkins 增加 variant_id / variant_name（实际完成版本，名称冗余快照）
--      并补外键 variant_id -> habit_variants(id) ON DELETE SET NULL
--   4. 新增 bad_habit_logs 表（戒断习惯每日出现次数 + 发生时间）
--   5. 新增 pomodoro_sessions 表（番茄计时记录）
--
-- 说明:
--   - 本脚本可重复执行：列/外键先查 information_schema，表用 IF NOT EXISTS。
--   - 历史习惯若填过 two_minute_version，无需数据迁移：前端编辑时会自动
--     带入为「两分钟版本」完成版本；未编辑前详情/卡片仍按旧字段展示。
--
-- 回滚(如需撤销本次升级，先确认已备份):
--   DROP TABLE IF EXISTS pomodoro_sessions;
--   DROP TABLE IF EXISTS bad_habit_logs;
--   ALTER TABLE checkins DROP FOREIGN KEY fk_checkins_variant;
--   ALTER TABLE checkins DROP COLUMN variant_name, DROP COLUMN variant_id;
--   DROP TABLE IF EXISTS habit_variants;
--   ALTER TABLE habits DROP COLUMN pomodoro_minutes, DROP COLUMN pomodoro_enabled;
-- ============================================================

USE habitforge;

-- 1. habits.pomodoro_enabled
SET @stmt := (SELECT IF(COUNT(*) = 0,
    'ALTER TABLE habits ADD COLUMN pomodoro_enabled TINYINT(1) NOT NULL DEFAULT 0 COMMENT ''是否开启番茄计时器(仅学习类习惯)'' AFTER stack_after',
    'SELECT ''[skip] habits.pomodoro_enabled 已存在''')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'habits' AND COLUMN_NAME = 'pomodoro_enabled');
PREPARE s FROM @stmt; EXECUTE s; DEALLOCATE PREPARE s;

-- 2. habits.pomodoro_minutes
SET @stmt := (SELECT IF(COUNT(*) = 0,
    'ALTER TABLE habits ADD COLUMN pomodoro_minutes INT NOT NULL DEFAULT 25 COMMENT ''番茄默认时长(分钟)'' AFTER pomodoro_enabled',
    'SELECT ''[skip] habits.pomodoro_minutes 已存在''')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'habits' AND COLUMN_NAME = 'pomodoro_minutes');
PREPARE s FROM @stmt; EXECUTE s; DEALLOCATE PREPARE s;

-- 3. habit_variants（必须先于 checkins 外键创建）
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

-- 4. checkins.variant_id
SET @stmt := (SELECT IF(COUNT(*) = 0,
    'ALTER TABLE checkins ADD COLUMN variant_id VARCHAR(36) NULL COMMENT ''实际完成的版本/子任务ID'' AFTER is_completed',
    'SELECT ''[skip] checkins.variant_id 已存在''')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'checkins' AND COLUMN_NAME = 'variant_id');
PREPARE s FROM @stmt; EXECUTE s; DEALLOCATE PREPARE s;

-- 5. checkins.variant_name
SET @stmt := (SELECT IF(COUNT(*) = 0,
    'ALTER TABLE checkins ADD COLUMN variant_name VARCHAR(50) NULL COMMENT ''实际完成版本名称快照(版本删除后仍可追溯)'' AFTER variant_id',
    'SELECT ''[skip] checkins.variant_name 已存在''')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'checkins' AND COLUMN_NAME = 'variant_name');
PREPARE s FROM @stmt; EXECUTE s; DEALLOCATE PREPARE s;

-- 6. checkins.variant_id 外键（版本删除时置空，快照名保留）
SET @stmt := (SELECT IF(COUNT(*) = 0,
    'ALTER TABLE checkins ADD CONSTRAINT fk_checkins_variant FOREIGN KEY (variant_id) REFERENCES habit_variants(id) ON DELETE SET NULL',
    'SELECT ''[skip] fk_checkins_variant 已存在''')
    FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'checkins' AND CONSTRAINT_NAME = 'fk_checkins_variant');
PREPARE s FROM @stmt; EXECUTE s; DEALLOCATE PREPARE s;

-- 7. bad_habit_logs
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

-- 8. pomodoro_sessions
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
