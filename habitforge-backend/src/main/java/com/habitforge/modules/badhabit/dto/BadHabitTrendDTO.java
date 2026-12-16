package com.habitforge.modules.badhabit.dto;

import lombok.Builder;
import lombok.Data;

import java.util.List;

/** 戒断习惯趋势数据（移动端趋势图 + 统计摘要） */
@Data
@Builder
public class BadHabitTrendDTO {

    private String habitId;

    /** 实际返回的天数（从 max(创建日, 今天-days+1) 到今天） */
    private Integer days;

    /** 按日期升序，连续无缺口 */
    private List<BadHabitDayDTO> daily;

    /** 区间内出现总次数 */
    private Integer totalCount;

    /** 日均出现次数（保留 1 位小数） */
    private Double avgPerDay;

    /** 区间内 0 次的天数（含未记录日） */
    private Integer cleanDays;

    /** 区间内有记录的天数 */
    private Integer recordedDays;

    /** 单日最多出现次数 */
    private Integer maxCount;

    /** 上一个等长周期的出现总次数；无可比周期（习惯创建不足两倍窗口）时为 null */
    private Integer prevTotalCount;
}
