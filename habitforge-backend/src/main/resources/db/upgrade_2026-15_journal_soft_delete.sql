-- ============================================================
-- 增量升级: 日记 P0 修复 —— 软删除
-- 日期: 2026-12-09
-- 适用: 已存在 journals 表的存量库（upgrade_2026-08_journal.sql 之后）
--
-- 内容:
--   1. journals 增加 deleted_at（哨兵值 '1970-01-01' = 未删除）
--   2. 唯一键 uk_user_date → uk_user_date_alive(user_id, journal_date, deleted_at)
--   3. 新增 idx_user_alive_date，覆盖「本人 + 未删除 + 日期区间」这条主查询
--
-- 为什么用哨兵值而不是 NULL:
--   MySQL 唯一索引不对 NULL 去重。若 deleted_at 可空、活跃行为 NULL，
--   同一 user+date 就能插入任意多行，「一天一篇」静默失效 ——
--   而 JournalServiceImpl.create() 是靠捕获 DuplicateKeyException 返回 4002 的。
--
-- 本脚本可重复执行：每步都先查 information_schema，已存在则跳过。
--
-- 回滚(如需撤销本次升级):
--   -- 先物理删除已软删的行，否则旧唯一键建不起来
--   DELETE FROM journals WHERE deleted_at <> '1970-01-01 00:00:00.000';
--   ALTER TABLE journals DROP INDEX idx_user_alive_date;
--   ALTER TABLE journals ADD UNIQUE KEY uk_user_date (user_id, journal_date);
--   ALTER TABLE journals DROP INDEX uk_user_date_alive;
--   ALTER TABLE journals DROP COLUMN deleted_at;
-- ============================================================

USE habitforge;

-- 1. deleted_at 列
SET @stmt := (SELECT IF(COUNT(*) = 0,
    'ALTER TABLE journals ADD COLUMN deleted_at DATETIME(3) NOT NULL DEFAULT ''1970-01-01 00:00:00.000'' COMMENT ''软删时间; 1970-01-01 = 未删除'' AFTER content',
    'SELECT ''[skip] journals.deleted_at 已存在''')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'journals' AND COLUMN_NAME = 'deleted_at');
PREPARE s FROM @stmt; EXECUTE s; DEALLOCATE PREPARE s;

-- 2. 新唯一键。先加后删：uk_user_date 是 user_id 外键赖以存在的索引，
--    顺序反了 MySQL 会报 "there is no index associated with the foreign key"。
--    此刻所有行 deleted_at 都是哨兵值，(user_id, journal_date, deleted_at) 与旧键等价，不会冲突。
SET @stmt := (SELECT IF(COUNT(*) = 0,
    'ALTER TABLE journals ADD UNIQUE KEY uk_user_date_alive (user_id, journal_date, deleted_at)',
    'SELECT ''[skip] uk_user_date_alive 已存在''')
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'journals' AND INDEX_NAME = 'uk_user_date_alive');
PREPARE s FROM @stmt; EXECUTE s; DEALLOCATE PREPARE s;

-- 3. 删旧唯一键
SET @stmt := (SELECT IF(COUNT(*) > 0,
    'ALTER TABLE journals DROP INDEX uk_user_date',
    'SELECT ''[skip] uk_user_date 已删除''')
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'journals' AND INDEX_NAME = 'uk_user_date');
PREPARE s FROM @stmt; EXECUTE s; DEALLOCATE PREPARE s;

-- 4. 查询索引（user_id 等值 + deleted_at 等值 + journal_date 范围）
SET @stmt := (SELECT IF(COUNT(*) = 0,
    'ALTER TABLE journals ADD INDEX idx_user_alive_date (user_id, deleted_at, journal_date)',
    'SELECT ''[skip] idx_user_alive_date 已存在''')
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'journals' AND INDEX_NAME = 'idx_user_alive_date');
PREPARE s FROM @stmt; EXECUTE s; DEALLOCATE PREPARE s;
