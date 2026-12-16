package com.habitforge.common.util;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.regex.Pattern;

/**
 * 戒断习惯「发生时间」列表工具。
 * <p>数据库 bad_habit_logs.occurrence_times 用逗号分隔的 HH:mm 串存储（如 "14:30,22:10"），
 * 与 habits.frequency_days 的存储风格保持一致，避免为单个列表引入 JSON 类型处理器。
 */
public final class OccurrenceTimeUtil {

    private static final Pattern HHMM = Pattern.compile("^([01]\\d|2[0-3]):[0-5]\\d$");

    private OccurrenceTimeUtil() {
    }

    /** 是否为合法的 24 小时制 HH:mm */
    public static boolean isValid(String hhmm) {
        return hhmm != null && HHMM.matcher(hhmm).matches();
    }

    /** 解析逗号串为列表（保持原顺序） */
    public static List<String> parse(String csv) {
        if (csv == null || csv.isBlank()) {
            return List.of();
        }
        String[] parts = csv.split(",");
        List<String> out = new ArrayList<>(parts.length);
        for (String p : parts) {
            String s = p == null ? "" : p.trim();
            if (!s.isEmpty()) {
                out.add(s);
            }
        }
        return out;
    }

    /** 排序拼接为库内存储串；空集合返回 null（库里存 NULL 而非空串） */
    public static String join(List<String> times) {
        if (times == null || times.isEmpty()) {
            return null;
        }
        List<String> sorted = new ArrayList<>(times);
        Collections.sort(sorted);
        return String.join(",", sorted);
    }
}
