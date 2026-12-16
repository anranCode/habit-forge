package com.habitforge.modules.badhabit.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;

/** 保存戒断每日记录后的结果（含同步打卡/连续链/积分变化） */
@Data
@Builder
public class BadHabitLogResponse {

    private String habitId;

    private LocalDate logDate;

    private Integer count;

    private List<String> times;

    private String note;

    /** 当日是否计为「忍住了」（count == 0） */
    private Boolean checked;

    private Integer currentStreak;

    private Integer longestStreak;

    /** 本次保存带来的积分变化：新增打卡时为正（含里程碑奖励），撤销打卡时为负，否则为 0 */
    private Integer pointsDelta;
}
