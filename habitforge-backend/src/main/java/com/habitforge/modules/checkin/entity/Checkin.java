package com.habitforge.modules.checkin.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@TableName("checkins")
public class Checkin {

    @TableId(type = IdType.ASSIGN_UUID)
    private String id;

    private String habitId;

    private LocalDate checkDate;

    private Integer isCompleted;

    /** 实际完成的版本/子任务ID（仅拆分了版本的习惯有值） */
    private String variantId;

    /** 实际完成版本的名称快照（版本被删除后仍可追溯） */
    private String variantName;

    private String note;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
