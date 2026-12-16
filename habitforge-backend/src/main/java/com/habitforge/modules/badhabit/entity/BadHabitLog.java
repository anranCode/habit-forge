package com.habitforge.modules.badhabit.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 戒断习惯每日出现记录。
 * <p>occurrenceCount = 0 表示当天「忍住了」，会同步一条 checkins 记录计入连续链；
 * 大于 0 表示当天出现/复犯，不产生打卡记录。
 */
@Data
@TableName("bad_habit_logs")
public class BadHabitLog {

    @TableId(type = IdType.ASSIGN_UUID)
    private String id;

    private String habitId;

    private LocalDate logDate;

    /** 当日出现次数，0 = 忍住了 */
    private Integer occurrenceCount;

    /** 发生时间列表，逗号分隔的 HH:mm，如 "14:30,22:10" */
    private String occurrenceTimes;

    /** 诱因/情境备注 */
    private String note;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
