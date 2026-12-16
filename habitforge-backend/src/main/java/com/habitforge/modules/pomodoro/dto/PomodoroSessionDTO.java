package com.habitforge.modules.pomodoro.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

/** 番茄计时会话视图 */
@Data
@Builder
public class PomodoroSessionDTO {

    private String id;
    private String habitId;
    private String habitName;
    private Integer durationMinutes;
    private LocalDateTime startedAt;
    private LocalDateTime endedAt;
    /** RUNNING / COMPLETED / ABANDONED */
    private String status;
    /** 剩余秒数（服务端按自己的时钟计算，前端不依赖本地时区解析时间） */
    private Long remainingSeconds;
}
