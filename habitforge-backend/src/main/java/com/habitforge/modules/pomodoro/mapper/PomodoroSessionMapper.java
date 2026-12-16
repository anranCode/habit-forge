package com.habitforge.modules.pomodoro.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.habitforge.modules.pomodoro.dto.HabitCountDTO;
import com.habitforge.modules.pomodoro.dto.PomodoroStatsDTO;
import com.habitforge.modules.pomodoro.entity.PomodoroSession;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface PomodoroSessionMapper extends BaseMapper<PomodoroSession> {

    /** 按习惯聚合累计已完成番茄数（用于习惯列表附带展示） */
    @Select("SELECT habit_id AS habitId, COUNT(*) AS cnt FROM pomodoro_sessions " +
            "WHERE user_id = #{userId} AND status = 'COMPLETED' GROUP BY habit_id")
    List<HabitCountDTO> countCompletedByHabit(@Param("userId") String userId);

    /** 按习惯聚合某时间区间内完成的番茄数（今日） */
    @Select("SELECT habit_id AS habitId, COUNT(*) AS cnt FROM pomodoro_sessions " +
            "WHERE user_id = #{userId} AND status = 'COMPLETED' " +
            "AND ended_at >= #{dayStart} AND ended_at < #{dayEnd} GROUP BY habit_id")
    List<HabitCountDTO> countCompletedByHabitBetween(@Param("userId") String userId,
                                                     @Param("dayStart") LocalDateTime dayStart,
                                                     @Param("dayEnd") LocalDateTime dayEnd);

    /** 单习惯统计：今日完成数 / 累计完成数 / 累计分钟数 */
    @Select("SELECT COUNT(*) AS totalCompleted, " +
            "COALESCE(SUM(duration_minutes), 0) AS totalMinutes, " +
            "COALESCE(SUM(CASE WHEN ended_at >= #{dayStart} AND ended_at < #{dayEnd} THEN 1 ELSE 0 END), 0) AS todayCompleted " +
            "FROM pomodoro_sessions WHERE habit_id = #{habitId} AND status = 'COMPLETED'")
    PomodoroStatsDTO aggregateStats(@Param("habitId") String habitId,
                                    @Param("dayStart") LocalDateTime dayStart,
                                    @Param("dayEnd") LocalDateTime dayEnd);
}
