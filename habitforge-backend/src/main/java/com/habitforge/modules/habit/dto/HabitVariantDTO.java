package com.habitforge.modules.habit.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 习惯完成版本/子任务 DTO（创建/更新入参与响应共用）。
 */
@Data
public class HabitVariantDTO {

    /** 已有版本回传 id（更新时保留 id 以维持历史打卡的版本关联）；新增不传 */
    private String id;

    @NotBlank(message = "版本名称不能为空")
    @Size(max = 50, message = "版本名称最长 50 字")
    private String name;

    @Size(max = 200, message = "版本说明最长 200 字")
    private String description;

    /** 预计时长（分钟，可选） */
    @Min(value = 1, message = "预计时长至少 1 分钟")
    @Max(value = 1440, message = "预计时长最长 1440 分钟")
    private Integer durationMinutes;

    /** 排序（越小越靠前，响应附带） */
    private Integer sortOrder;
}
