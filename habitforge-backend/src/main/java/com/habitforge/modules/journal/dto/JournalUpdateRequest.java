package com.habitforge.modules.journal.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;

/**
 * 更新日记请求。
 *
 * 三态语义（缺一不可，否则「把今天写的正文删掉」这种正常操作做不到）：
 * - 字段缺省 / null  → 不修改
 * - title、content 传 ""  → 清空
 * - mood 传 0  → 清除心情
 */
@Data
public class JournalUpdateRequest {

    /** 改日期：补写时选错了日子不必删了重建（会连带丢掉图片和心得）；撞唯一键返 4002 */
    private LocalDate journalDate;

    @Size(max = 200, message = "标题最长 200 字")
    private String title;

    /** 心情: 1好 2一般 3疲惫；0 = 清除 */
    @Min(value = 0, message = "心情取值 0-3（0 表示清除）")
    @Max(value = 3, message = "心情取值 0-3（0 表示清除）")
    private Integer mood;

    @Size(max = 10000, message = "正文最长 10000 字")
    private String content;
}
