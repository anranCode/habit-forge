package com.habitforge.modules.ai.dto;

import lombok.Builder;
import lombok.Data;

import java.util.List;

/**
 * 周报客观数据快照（同源两用: ①拼进 prompt 供 AI 分析 ②原样存 reviews.stats_snapshot 供审计）
 *
 * <p>学习中心已移除: 原「学习时长 / 闪卡复习 / 错题 / 科目进度」四节整节删除,
 * 现在的客观证据是「习惯打卡 + 日记心情 + 习惯心得 + 手机节制」。
 * <p>日期一律用字符串, 避免 JSON 序列化对 LocalDate 的格式分歧。
 */
@Data
@Builder
public class WeeklyStatsSnapshot {

    private String periodStart;
    private String periodEnd;

    private HabitStats habits;
    private JournalStats journals;
    private ReflectionStats reflections;
    /** 没有注意力记录的周该节整体为空 */
    private FocusStats focus;

    /** 习惯打卡 */
    @Data
    @Builder
    public static class HabitStats {
        private Integer activeHabitCount;
        private Integer checkinTotal;
        /** 本周至少打卡一次的习惯占比 */
        private Integer habitHitRatePercent;
        private List<HabitItem> items;
    }

    @Data
    @Builder
    public static class HabitItem {
        private String name;
        private String category;
        /** GOOD 好习惯 / BAD 坏习惯戒断 */
        private String habitType;
        /** 本周打卡天数 */
        private Integer weekCheckedDays;
        private Integer currentStreak;
        private Integer longestStreak;
        private Boolean missedYesterday;
    }

    /** 日记与心情 */
    @Data
    @Builder
    public static class JournalStats {
        private Integer count;
        private Integer moodGood;
        private Integer moodNormal;
        private Integer moodTired;
    }

    /** 习惯心得 */
    @Data
    @Builder
    public static class ReflectionStats {
        private Integer count;
        private Integer doneCount;
        private Integer undoneCount;
    }

    /** 手机节制（注意力日志） */
    @Data
    @Builder
    public static class FocusStats {
        private Integer limitMinutes;
        private Integer recordedDays;
        private Integer compliantDays;
        private Integer avgEntertainmentMinutes;
        private Integer totalEntertainmentMinutes;
        private Integer urgeTotal;
        private Integer urgeResisted;
        private Integer resistRatePercent;
    }
}
