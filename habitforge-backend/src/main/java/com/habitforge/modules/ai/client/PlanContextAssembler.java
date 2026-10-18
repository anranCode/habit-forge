package com.habitforge.modules.ai.client;

import com.habitforge.common.constant.AppConstant;
import com.habitforge.modules.ai.config.AiProperties;
import com.habitforge.modules.ai.dto.PlanFreeSlotResponse;
import com.habitforge.modules.ai.entity.PlanFreeSlot;
import com.habitforge.modules.focus.dto.FocusLogResponse;
import com.habitforge.modules.focus.service.FocusService;
import com.habitforge.modules.habit.dto.HabitResponseDTO;
import com.habitforge.modules.habit.service.HabitService;
import com.habitforge.modules.journal.entity.Journal;
import com.habitforge.modules.journal.service.JournalService;
import com.habitforge.modules.reflection.dto.ReflectionResponse;
import com.habitforge.modules.reflection.service.ReflectionService;
import com.habitforge.modules.user.service.UserService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.format.TextStyle;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * user prompt 分节拼装（无数据的节整节省略; 总长超预算时日记节按 N→N-1→…→1 天降档）
 *
 * <p>学习中心已移除: 原「学习任务」一节（科目/章节/到期卡）整节删除,
 * 候选 ID 白名单也只剩 habitId —— 计划块不再挂科目/章节。
 * 手机节制数据补充进来, 让排程能反映"今天已经刷过头了"这种状态。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PlanContextAssembler {

    private final AiProperties aiProperties;
    private final UserService userService;
    private final HabitService habitService;
    private final JournalService journalService;
    private final ReflectionService reflectionService;
    private final FocusService focusService;

    /** 拼装结果：user prompt 正文 + 候选 habitId（供 PlanJsonParser 防幻觉白名单） */
    public record Context(String userPrompt, Set<String> habitIds) {
    }

    public Context assemble(String userId, LocalDate date, List<PlanFreeSlot> slots) {
        Set<String> habitIds = new LinkedHashSet<>();

        String header = buildHeader(userId, date, slots);
        String habits = buildHabits(userId, habitIds);
        String focus = buildFocus(userId);
        String reflections = buildReflections(userId);

        // 日记是唯一可降档的节: 从配置天数逐降到 1, 仍超预算则接受最后(最小)版本
        String journals = "";
        for (int days = aiProperties.getJournalDays(); days >= 1; days--) {
            journals = buildJournals(userId, days);
            String prompt = join(header, habits, focus, journals, reflections);
            if (prompt.length() <= AppConstant.AI_CONTEXT_CHAR_BUDGET) {
                return new Context(prompt, habitIds);
            }
        }
        return new Context(join(header, habits, focus, journals, reflections), habitIds);
    }

    // ================= 各节拼装 =================

    private String buildHeader(String userId, LocalDate date, List<PlanFreeSlot> slots) {
        StringBuilder sb = new StringBuilder();
        sb.append("## 今天\n").append(date).append(" ")
                .append(date.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.CHINA)).append("\n");
        String goal = userService.getIdentityGoal(userId);
        if (goal != null && !goal.isBlank()) {
            sb.append("身份目标: 我想成为 ").append(goal.trim()).append("\n");
        }
        sb.append("\n## 今日空闲时段（时间块只能排在以下区间内）\n");
        for (PlanFreeSlot s : slots) {
            sb.append("- ").append(PlanFreeSlotResponse.fmt(s.getStartTime())).append("-")
                    .append(PlanFreeSlotResponse.fmt(s.getEndTime()));
            if (s.getLabel() != null && !s.getLabel().isBlank()) {
                sb.append("（").append(s.getLabel()).append("）");
            }
            sb.append("\n");
        }
        return sb.toString();
    }

    /** 直接复用 HabitService.listToday 的 HabitResponseDTO（已含 execTime/currentStreak/checkedToday, 零新查询） */
    private String buildHabits(String userId, Set<String> habitIds) {
        List<HabitResponseDTO> habits = habitService.listToday(userId);
        if (habits.isEmpty()) {
            return "";
        }
        StringBuilder sb = new StringBuilder("\n## 今日待打卡习惯（habitId 只能从这里挑选）\n");
        for (HabitResponseDTO h : habits) {
            habitIds.add(h.getId());
            sb.append("- habitId=").append(h.getId()).append(" | ").append(h.getName());
            if (h.getExecTime() != null && !h.getExecTime().isBlank()) {
                sb.append(" | 惯常执行时间=").append(h.getExecTime());
            }
            if (h.getCategory() != null && !h.getCategory().isBlank()) {
                sb.append(" | 分类=").append(h.getCategory());
            }
            if (h.getCurrentStreak() != null && h.getCurrentStreak() > 0) {
                sb.append(" | 已连续").append(h.getCurrentStreak()).append("天");
            }
            if (Boolean.TRUE.equals(h.getCheckedToday())) {
                sb.append(" | 今日已打卡");
            }
            sb.append("\n");
        }
        return sb.toString();
    }

    /** 手机节制：娱乐时长已超标时提示排程避开"低质地放松"，改排需要专注的块 */
    private String buildFocus(String userId) {
        FocusLogResponse today;
        try {
            today = focusService.today(userId);
        } catch (Exception e) {
            log.debug("读取今日注意力数据失败, 跳过该节: {}", e.getMessage());
            return "";
        }
        if (today == null || today.getEntertainmentMinutes() == null) {
            return "";
        }
        StringBuilder sb = new StringBuilder("\n## 今日手机节制\n");
        sb.append("- 娱乐/短视频已用 ").append(today.getEntertainmentMinutes())
                .append(" 分钟（每日上限 ").append(today.getLimitMinutes()).append(" 分钟）");
        if (Boolean.TRUE.equals(today.getCompliant())) {
            sb.append("，目前在限度内");
        } else {
            sb.append("，已超标");
        }
        sb.append("\n");
        if (today.getUrgeTotal() != null && today.getUrgeTotal() > 0) {
            sb.append("- 今日想刷手机 ").append(today.getUrgeTotal()).append(" 次，忍住 ")
                    .append(today.getUrgeResisted()).append(" 次\n");
        }
        return sb.toString();
    }

    private String buildJournals(String userId, int days) {
        List<Journal> journals = journalService.listRecentWithContent(userId, days);
        if (journals.isEmpty()) {
            return "";
        }
        StringBuilder sb = new StringBuilder("\n## 近期日记（心情与状态的信号）\n");
        for (Journal j : journals) {
            sb.append("- ").append(j.getJournalDate());
            if (j.getMood() != null) {
                sb.append(" 心情=").append(moodText(j.getMood()));
            }
            String content = truncate(j.getContent(), aiProperties.getJournalCharsPerDay());
            if (!content.isEmpty()) {
                sb.append("：").append(content);
            }
            sb.append("\n");
        }
        return sb.toString();
    }

    private String buildReflections(String userId) {
        List<ReflectionResponse> reflections = reflectionService.listRecentByUser(userId, aiProperties.getReflectionLimit());
        if (reflections.isEmpty()) {
            return "";
        }
        int chars = aiProperties.getReflectionChars();
        StringBuilder sb = new StringBuilder("\n## 最近习惯心得\n");
        for (ReflectionResponse r : reflections) {
            sb.append("- ").append(r.getHabitName() == null ? "习惯" : r.getHabitName());
            if (r.getResult() != null) {
                sb.append(" | ").append(r.getResult() == 1 ? "完成" : "未完成");
            }
            appendIfPresent(sb, "原因", truncate(r.getReason(), chars));
            appendIfPresent(sb, "困难", truncate(r.getObstacle(), chars));
            appendIfPresent(sb, "学到", truncate(r.getLearning(), chars));
            appendIfPresent(sb, "调整", truncate(r.getAdjustment(), chars));
            sb.append("\n");
        }
        return sb.toString();
    }

    // ================= 小工具 =================

    private String join(String... sections) {
        return java.util.Arrays.stream(sections)
                .filter(s -> s != null && !s.isBlank())
                .collect(Collectors.joining("\n"));
    }

    private void appendIfPresent(StringBuilder sb, String label, String value) {
        if (!value.isEmpty()) {
            sb.append(" | ").append(label).append("=").append(value);
        }
    }

    /** null 安全截断, 超长截到 max 字 */
    static String truncate(String text, int max) {
        if (text == null || text.isBlank() || max <= 0) {
            return "";
        }
        String t = text.strip();
        return t.length() <= max ? t : t.substring(0, max);
    }

    private String moodText(Integer mood) {
        if (mood == null) {
            return "";
        }
        return Map.of(1, "好", 2, "一般", 3, "疲惫").getOrDefault(mood, "");
    }
}
