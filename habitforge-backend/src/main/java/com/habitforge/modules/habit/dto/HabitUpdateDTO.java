package com.habitforge.modules.habit.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

/**
 * 更新习惯（字段均可选，传哪个改哪个）
 */
@Data
public class HabitUpdateDTO {

    @Size(max = 100, message = "习惯名称最长 100 字")
    private String name;

    @Size(max = 100, message = "身份标签最长 100 字")
    private String identityTag;

    /** GOOD 好习惯 / BAD 坏习惯戒断（见 HabitCreateDTO.habitType） */
    @Pattern(regexp = "^(GOOD|BAD)?$", message = "习惯类型取值不合法")
    private String habitType;

    @Pattern(regexp = "^(HEALTH|LEARNING|WORK|LIFE|OTHER)?$", message = "分类取值不合法")
    private String category;

    @Pattern(regexp = "^(DAILY|WEEKLY_DAYS|WEEKLY_COUNT)?$", message = "频率类型不合法")
    private String frequencyType;

    @Pattern(regexp = "^[1-7](,[1-7])*$", message = "频率星期格式应为 1-7 的逗号分隔列表")
    private String frequencyDays;

    private Integer frequencyTarget;

    @Size(max = 200, message = "两分钟版本最长 200 字")
    private String twoMinuteVersion;

    @Size(max = 50, message = "执行时间格式过长")
    private String execTime;

    @Size(max = 100, message = "执行地点最长 100 字")
    private String execPlace;

    @Size(max = 100, message = "习惯叠加描述最长 100 字")
    private String stackAfter;

    /**
     * 完成版本/子任务：传 null 表示不改；传数组（含空数组）表示整体替换。
     * 带 id 的项原地更新，不带 id 的新增，未出现的旧版本删除（历史打卡保留名称快照）。
     */
    @Valid
    @Size(max = 8, message = "最多设置 8 个完成版本")
    private List<HabitVariantDTO> variants;

    /** 是否开启番茄计时器（仅 LEARNING 分类可开启） */
    private Boolean pomodoroEnabled;

    /** 番茄默认时长（分钟），缺省 25 */
    @Min(value = 1, message = "番茄时长至少 1 分钟")
    @Max(value = 180, message = "番茄时长最长 180 分钟")
    private Integer pomodoroMinutes;

    /** 是否进行中（归档切换） */
    private Integer isActive;

    private Integer priority;
}
