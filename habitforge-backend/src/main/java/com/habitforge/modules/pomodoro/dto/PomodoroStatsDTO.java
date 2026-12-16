package com.habitforge.modules.pomodoro.dto;

import lombok.Data;

/** 单个习惯的番茄统计 */
@Data
public class PomodoroStatsDTO {

    private String habitId;

    /** 今日已完成的番茄数 */
    private Integer todayCompleted;

    /** 累计已完成的番茄数 */
    private Integer totalCompleted;

    /** 累计专注分钟数（所有已完成番茄时长之和） */
    private Integer totalMinutes;
}
