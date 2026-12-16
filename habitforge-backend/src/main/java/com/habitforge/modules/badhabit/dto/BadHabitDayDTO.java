package com.habitforge.modules.badhabit.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;

/** 戒断习惯单日数据点（趋势图/明细用，未记录的日期也会以 0 补齐） */
@Data
@Builder
public class BadHabitDayDTO {

    private LocalDate date;

    /** 出现次数，未记录/0 次均为 0 */
    private Integer count;

    /** 发生时间列表（HH:mm） */
    private List<String> times;

    private String note;

    /** 当日是否有记录 */
    private Boolean recorded;
}
