package com.habitforge.modules.badhabit.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;

/** 戒断习惯每日出现记录入参 */
@Data
public class BadHabitLogRequest {

    /** 记录日期，缺省为今天；不能是未来 */
    private LocalDate logDate;

    /** 当日出现/复犯次数，0 = 今天忍住了 */
    @NotNull(message = "请填写出现次数")
    @Min(value = 0, message = "出现次数不能为负数")
    @Max(value = 99, message = "单日出现次数最多记录 99 次")
    private Integer count;

    /** 发生时间列表（HH:mm），可选；数量不能超过 count */
    @Size(max = 20, message = "发生时间条数过多")
    private List<String> times;

    @Size(max = 200, message = "备注最长 200 字")
    private String note;
}
