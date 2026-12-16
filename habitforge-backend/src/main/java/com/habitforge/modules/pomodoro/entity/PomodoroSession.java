package com.habitforge.modules.pomodoro.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 番茄计时记录。
 * <p>由服务端记录开始/结束时间与状态，前端倒计时只负责展示；
 * 到点后调用 complete，服务端校验确实已过时长才计为完成，避免刷新/切后台丢计时。
 */
@Data
@TableName("pomodoro_sessions")
public class PomodoroSession {

    public static final String STATUS_RUNNING = "RUNNING";
    public static final String STATUS_COMPLETED = "COMPLETED";
    public static final String STATUS_ABANDONED = "ABANDONED";

    @TableId(type = IdType.ASSIGN_UUID)
    private String id;

    private String userId;

    private String habitId;

    /** 本次番茄时长（分钟） */
    private Integer durationMinutes;

    private LocalDateTime startedAt;

    private LocalDateTime endedAt;

    /** RUNNING / COMPLETED / ABANDONED */
    private String status;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
