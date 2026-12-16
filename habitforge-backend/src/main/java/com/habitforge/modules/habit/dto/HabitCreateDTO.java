package com.habitforge.modules.habit.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
public class HabitCreateDTO {

    @NotBlank(message = "习惯名称不能为空")
    @Size(max = 100, message = "习惯名称最长 100 字")
    private String name;

    @Size(max = 100, message = "身份标签最长 100 字")
    private String identityTag;

    /**
     * 习惯类型: GOOD 好习惯（要做到）/ BAD 坏习惯戒断（要忍住）。
     * BAD 的打卡语义是「今天忍住了」, 链同样按连续天数计算。
     */
    @Pattern(regexp = "^(GOOD|BAD)?$", message = "习惯类型取值不合法")
    private String habitType;

    @Pattern(regexp = "^(HEALTH|LEARNING|WORK|LIFE|OTHER)?$", message = "分类取值不合法")
    private String category;

    @Pattern(regexp = "^(DAILY|WEEKLY_DAYS|WEEKLY_COUNT)?$", message = "频率类型不合法")
    private String frequencyType;

    /** 如 "1,3,5"（1=周一） */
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
     * 完成版本/子任务（可选，最多 8 个）。
     * 有版本的习惯打卡时必须选择一个版本，任一版本均计为有效打卡并记录实际完成版本。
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
}
