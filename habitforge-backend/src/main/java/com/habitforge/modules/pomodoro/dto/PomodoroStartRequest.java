package com.habitforge.modules.pomodoro.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class PomodoroStartRequest {

    @NotBlank(message = "习惯ID不能为空")
    private String habitId;

    /** 自定义本次时长（分钟）；不传则使用习惯的番茄时长（默认 25 分钟） */
    @Min(value = 1, message = "番茄时长至少 1 分钟")
    @Max(value = 180, message = "番茄时长最长 180 分钟")
    private Integer durationMinutes;
}
