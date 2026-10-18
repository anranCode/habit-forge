package com.habitforge.modules.ai.dto;

import java.util.List;

/**
 * LLM 结构化输出草稿（BeanOutputConverter 目标类型; 字段即 prompt schema）
 * 时间格式 HH:mm; habitId 只能来自上下文清单, 否则 null（学习中心已移除, 不再有科目/章节引用）
 */
public record PlanDraft(List<PlanDraftBlock> blocks) {

    public record PlanDraftBlock(
            String start,
            String end,
            String title,
            String type,
            String habitId) {
    }
}
