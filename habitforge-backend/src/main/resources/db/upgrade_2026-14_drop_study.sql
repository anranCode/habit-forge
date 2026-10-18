-- ============================================================
-- 增量升级: 移除学习中心（DROP 9 张表 + 摘除 plan_blocks 的科目/章节外键与列）
-- 日期: 2026-10-18
-- 适用: 已存在 26 张表（至 focus_logs）的存量库
--
-- ⚠️ 本脚本会**删除数据**，且不可恢复。执行前请先备份：
--      docker exec mysql8 mysqldump -u<user> -p<pass> --databases habitforge > habitforge_$(date +%F).sql
--
-- 幂等说明:
--   DROP TABLE IF EXISTS 本身可重跑；plan_blocks 的外键名是 MySQL 自动生成的
--   (plan_blocks_ibfk_N)，不能写死，因此先查 information_schema.KEY_COLUMN_USAGE
--   拿到真实约束名，再用 PREPARE 动态执行；列的存在性也用 information_schema.COLUMNS 判断。
--   于是「已升级过」与「从未升级」两种库都能安全执行，符合部署文档「把所有 upgrade 都跑一遍」的用法。
--
-- 删除顺序（按外键依赖，子表在前；父表仍有引用时 MySQL 会拒绝 DROP）:
--   card_review_logs → wrong_questions → note_images → notes → flashcards
--   → study_sessions → questions → chapters → subjects
--
-- 回滚: 无法回滚（数据已删除）。只能从备份恢复。
-- ============================================================

USE habitforge;

SET @hf_db := DATABASE();

-- ---------- 1) plan_blocks: 先摘掉指向 subjects/chapters 的外键 ----------
SET @hf_fk := (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
               WHERE TABLE_SCHEMA = @hf_db AND TABLE_NAME = 'plan_blocks'
                 AND COLUMN_NAME = 'subject_id' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @hf_ddl := IF(@hf_fk IS NULL, 'DO 0', CONCAT('ALTER TABLE plan_blocks DROP FOREIGN KEY `', @hf_fk, '`'));
PREPARE hf_stmt FROM @hf_ddl;
EXECUTE hf_stmt;
DEALLOCATE PREPARE hf_stmt;

SET @hf_fk := (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
               WHERE TABLE_SCHEMA = @hf_db AND TABLE_NAME = 'plan_blocks'
                 AND COLUMN_NAME = 'chapter_id' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @hf_ddl := IF(@hf_fk IS NULL, 'DO 0', CONCAT('ALTER TABLE plan_blocks DROP FOREIGN KEY `', @hf_fk, '`'));
PREPARE hf_stmt FROM @hf_ddl;
EXECUTE hf_stmt;
DEALLOCATE PREPARE hf_stmt;

-- ---------- 2) plan_blocks: 再摘列（索引若存在也一并摘） ----------
SET @hf_col := (SELECT COUNT(*) FROM information_schema.COLUMNS
                WHERE TABLE_SCHEMA = @hf_db AND TABLE_NAME = 'plan_blocks' AND COLUMN_NAME = 'subject_id');
SET @hf_ddl := IF(@hf_col = 0, 'DO 0', 'ALTER TABLE plan_blocks DROP COLUMN subject_id');
PREPARE hf_stmt FROM @hf_ddl;
EXECUTE hf_stmt;
DEALLOCATE PREPARE hf_stmt;

SET @hf_col := (SELECT COUNT(*) FROM information_schema.COLUMNS
                WHERE TABLE_SCHEMA = @hf_db AND TABLE_NAME = 'plan_blocks' AND COLUMN_NAME = 'chapter_id');
SET @hf_ddl := IF(@hf_col = 0, 'DO 0', 'ALTER TABLE plan_blocks DROP COLUMN chapter_id');
PREPARE hf_stmt FROM @hf_ddl;
EXECUTE hf_stmt;
DEALLOCATE PREPARE hf_stmt;

-- ---------- 3) 删除学习中心 9 张表（子表在前） ----------
DROP TABLE IF EXISTS card_review_logs;
DROP TABLE IF EXISTS wrong_questions;
DROP TABLE IF EXISTS note_images;
DROP TABLE IF EXISTS notes;
DROP TABLE IF EXISTS flashcards;
DROP TABLE IF EXISTS study_sessions;
DROP TABLE IF EXISTS questions;
DROP TABLE IF EXISTS chapters;
DROP TABLE IF EXISTS subjects;

-- 执行后应为 17 张表：
--   users, habits, checkins, streaks, environment_settings, contracts, reviews,
--   achievements, journals, journal_habits, journal_images, habit_reflections,
--   daily_plans, plan_blocks, plan_free_slots, plan_generations, focus_logs
