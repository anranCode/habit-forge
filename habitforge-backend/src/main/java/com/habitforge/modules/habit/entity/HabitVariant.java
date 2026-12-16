package com.habitforge.modules.habit.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 习惯完成版本/子任务。
 * <p>如「腹肌训练」可拆为「完整训练」「两分钟简化训练」；当天完成任一版本均计为有效打卡。
 */
@Data
@TableName("habit_variants")
public class HabitVariant {

    @TableId(type = IdType.ASSIGN_UUID)
    private String id;

    private String habitId;

    /** 版本名称，如「完整训练」 */
    private String name;

    /** 版本说明（可选） */
    private String description;

    /** 预计时长（分钟，可选） */
    private Integer durationMinutes;

    /** 排序（越小越靠前） */
    private Integer sortOrder;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
