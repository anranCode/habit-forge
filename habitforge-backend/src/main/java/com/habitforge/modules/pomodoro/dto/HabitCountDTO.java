package com.habitforge.modules.pomodoro.dto;

import lombok.Data;

/** 按习惯聚合的已完成番茄数（Mapper 聚合查询结果） */
@Data
public class HabitCountDTO {

    private String habitId;

    private Integer cnt;
}
