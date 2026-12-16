package com.habitforge.modules.habit.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.habitforge.common.constant.AppConstant;
import com.habitforge.common.enums.CategoryEnum;
import com.habitforge.common.enums.FrequencyTypeEnum;
import com.habitforge.common.enums.HabitTypeEnum;
import com.habitforge.common.exception.BusinessException;
import com.habitforge.common.exception.ErrorCode;
import com.habitforge.common.util.FrequencyUtil;
import com.habitforge.common.util.OccurrenceTimeUtil;
import com.habitforge.modules.badhabit.entity.BadHabitLog;
import com.habitforge.modules.badhabit.mapper.BadHabitLogMapper;
import com.habitforge.modules.checkin.entity.Checkin;
import com.habitforge.modules.checkin.mapper.CheckinMapper;
import com.habitforge.modules.habit.dto.*;
import com.habitforge.modules.habit.entity.Habit;
import com.habitforge.modules.habit.entity.HabitVariant;
import com.habitforge.modules.habit.mapper.HabitMapper;
import com.habitforge.modules.habit.mapper.HabitVariantMapper;
import com.habitforge.modules.habit.service.HabitService;
import com.habitforge.modules.pomodoro.dto.HabitCountDTO;
import com.habitforge.modules.pomodoro.entity.PomodoroSession;
import com.habitforge.modules.pomodoro.mapper.PomodoroSessionMapper;
import com.habitforge.modules.streak.entity.Streak;
import com.habitforge.modules.streak.mapper.StreakMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class HabitServiceImpl implements HabitService {

    private final HabitMapper habitMapper;
    private final StreakMapper streakMapper;
    private final CheckinMapper checkinMapper;
    private final HabitVariantMapper habitVariantMapper;
    private final BadHabitLogMapper badHabitLogMapper;
    private final PomodoroSessionMapper pomodoroSessionMapper;

    @Override
    @Transactional(rollbackFor = Exception.class)
    public HabitResponseDTO create(String userId, HabitCreateDTO dto) {
        validateFrequency(dto.getFrequencyType(), dto.getFrequencyDays(), dto.getFrequencyTarget());

        String habitType = normalizeHabitType(dto.getHabitType());
        String category = orOther(dto.getCategory());
        List<HabitVariantDTO> variants = normalizeVariants(dto.getVariants(), habitType);
        boolean pomodoroEnabled = resolvePomodoroEnabled(habitType, category, dto.getPomodoroEnabled());
        int pomodoroMinutes = validatePomodoroMinutes(dto.getPomodoroMinutes());

        Habit habit = new Habit();
        habit.setUserId(userId);
        habit.setName(dto.getName());
        habit.setIdentityTag(dto.getIdentityTag());
        habit.setCategory(category);
        habit.setHabitType(habitType);
        habit.setFrequencyType(dto.getFrequencyType() == null ? FrequencyTypeEnum.DAILY.name() : dto.getFrequencyType());
        habit.setFrequencyDays(dto.getFrequencyDays());
        habit.setFrequencyTarget(dto.getFrequencyTarget() == null ? 1 : dto.getFrequencyTarget());
        habit.setTwoMinuteVersion(dto.getTwoMinuteVersion());
        habit.setExecTime(dto.getExecTime());
        habit.setExecPlace(dto.getExecPlace());
        habit.setStackAfter(dto.getStackAfter());
        habit.setPomodoroEnabled(pomodoroEnabled ? 1 : 0);
        habit.setPomodoroMinutes(pomodoroMinutes);
        habit.setIsActive(1);
        habit.setDeleted(0);
        habit.setPriority(0);
        habitMapper.insert(habit);

        // 完成版本/子任务（仅好习惯）
        for (int i = 0; i < variants.size(); i++) {
            insertVariant(habit.getId(), variants.get(i), i);
        }

        // 初始化空链
        Streak streak = new Streak();
        streak.setHabitId(habit.getId());
        streak.setCurrentStreak(0);
        streak.setLongestStreak(0);
        streakMapper.insert(streak);

        log.info("创建习惯 user={}, name={}, type={}, variants={}, pomodoro={}",
                userId, habit.getName(), habitType, variants.size(), pomodoroEnabled);
        HabitResponseDTO out = HabitResponseDTO.from(habit);
        fillVariants(List.of(out));
        enrich(userId, List.of(out), habitMapOf(habit));
        return out;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public HabitResponseDTO update(String userId, String habitId, HabitUpdateDTO dto) {
        Habit habit = loadOwned(userId, habitId);
        validateFrequency(dto.getFrequencyType(), dto.getFrequencyDays(), dto.getFrequencyTarget());

        String habitType = habit.getHabitType() == null || habit.getHabitType().isBlank()
                ? HabitTypeEnum.GOOD.name() : habit.getHabitType();
        // 好习惯与戒断习惯的记录模型不同（版本 vs 每日出现记录），创建后不允许互转
        if (dto.getHabitType() != null && !dto.getHabitType().isBlank() && !habitType.equals(dto.getHabitType())) {
            throw new BusinessException(ErrorCode.HABIT_TYPE_IMMUTABLE);
        }
        String category = dto.getCategory() != null && !dto.getCategory().isBlank()
                ? orOther(dto.getCategory()) : orOther(habit.getCategory());

        if (dto.getName() != null && !dto.getName().isBlank()) {
            habit.setName(dto.getName());
        }
        if (dto.getIdentityTag() != null) {
            habit.setIdentityTag(dto.getIdentityTag());
        }
        if (dto.getCategory() != null && !dto.getCategory().isBlank()) {
            habit.setCategory(category);
        }
        if (dto.getFrequencyType() != null && !dto.getFrequencyType().isBlank()) {
            habit.setFrequencyType(dto.getFrequencyType());
        }
        if (dto.getFrequencyDays() != null) {
            habit.setFrequencyDays(dto.getFrequencyDays());
        }
        if (dto.getFrequencyTarget() != null) {
            habit.setFrequencyTarget(dto.getFrequencyTarget());
        }
        if (dto.getTwoMinuteVersion() != null) {
            habit.setTwoMinuteVersion(dto.getTwoMinuteVersion());
        }
        if (dto.getExecTime() != null) {
            habit.setExecTime(dto.getExecTime());
        }
        if (dto.getExecPlace() != null) {
            habit.setExecPlace(dto.getExecPlace());
        }
        if (dto.getStackAfter() != null) {
            habit.setStackAfter(dto.getStackAfter());
        }

        // 版本：传了才同步（null 表示本次不改）
        if (dto.getVariants() != null) {
            syncVariants(habitId, normalizeVariants(dto.getVariants(), habitType));
        }

        // 番茄：仅学习类习惯可开启；分类改成非学习类且未显式传值时自动关闭
        boolean currentlyEnabled = habit.getPomodoroEnabled() != null && habit.getPomodoroEnabled() == 1;
        if (dto.getPomodoroEnabled() != null) {
            boolean enabled = resolvePomodoroEnabled(habitType, category, dto.getPomodoroEnabled());
            habit.setPomodoroEnabled(enabled ? 1 : 0);
        } else if (currentlyEnabled && !CategoryEnum.LEARNING.name().equals(category)) {
            habit.setPomodoroEnabled(0);
        }
        if (dto.getPomodoroMinutes() != null) {
            habit.setPomodoroMinutes(validatePomodoroMinutes(dto.getPomodoroMinutes()));
        }
        if (dto.getIsActive() != null) {
            habit.setIsActive(dto.getIsActive());
        }
        if (dto.getPriority() != null) {
            habit.setPriority(dto.getPriority());
        }
        habitMapper.updateById(habit);

        HabitResponseDTO out = HabitResponseDTO.from(habit);
        fillVariants(List.of(out));
        enrich(userId, List.of(out), habitMapOf(habit));
        return out;
    }

    @Override
    public void delete(String userId, String habitId) {
        Habit habit = loadOwned(userId, habitId);
        habitMapper.deleteById(habit.getId()); // @TableLogic 逻辑删除
        log.info("删除习惯 user={}, habit={}", userId, habit.getName());
    }

    @Override
    public HabitResponseDTO getDetail(String userId, String habitId) {
        Habit habit = loadOwned(userId, habitId);
        HabitResponseDTO dto = HabitResponseDTO.from(habit);
        fillVariants(List.of(dto));
        enrich(userId, List.of(dto), habitMapOf(habit));
        return dto;
    }

    @Override
    public List<HabitResponseDTO> listMine(String userId, Boolean activeOnly) {
        LambdaQueryWrapper<Habit> qw = new LambdaQueryWrapper<Habit>()
                .eq(Habit::getUserId, userId)
                .orderByDesc(Habit::getPriority)
                .orderByAsc(Habit::getCreatedAt);
        if (Boolean.TRUE.equals(activeOnly)) {
            qw.eq(Habit::getIsActive, 1);
        }
        List<Habit> habits = habitMapper.selectList(qw);
        List<HabitResponseDTO> dtos = habits.stream().map(HabitResponseDTO::from).toList();
        fillVariants(dtos);
        enrich(userId, dtos, habitMapOf(habits.toArray(new Habit[0])));
        return dtos;
    }

    @Override
    public List<HabitResponseDTO> listToday(String userId) {
        LocalDate today = LocalDate.now();
        List<Habit> habits = habitMapper.selectList(new LambdaQueryWrapper<Habit>()
                .eq(Habit::getUserId, userId)
                .eq(Habit::getIsActive, 1)
                .orderByDesc(Habit::getPriority)
                .orderByAsc(Habit::getExecTime));
        List<Habit> scheduled = habits.stream()
                .filter(h -> FrequencyUtil.isScheduledDate(h.getFrequencyType(), h.getFrequencyDays(), today))
                .toList();
        List<HabitResponseDTO> dtos = scheduled.stream().map(HabitResponseDTO::from).toList();
        fillVariants(dtos);
        enrich(userId, dtos, habitMapOf(scheduled.toArray(new Habit[0])));
        return dtos;
    }

    @Override
    public HabitStatsDTO getStats(String userId) {
        LocalDate today = LocalDate.now();
        List<Habit> habits = habitMapper.selectList(new LambdaQueryWrapper<Habit>()
                .eq(Habit::getUserId, userId));
        List<String> habitIds = habits.stream().map(Habit::getId).toList();

        List<Checkin> allCheckins = habitIds.isEmpty() ? List.of()
                : checkinMapper.selectList(new LambdaQueryWrapper<Checkin>()
                .in(Checkin::getHabitId, habitIds)
                .select(Checkin::getCheckDate, Checkin::getHabitId));

        YearMonth thisMonth = YearMonth.from(today);
        long monthCheckins = allCheckins.stream()
                .filter(c -> YearMonth.from(c.getCheckDate()).equals(thisMonth))
                .count();

        // 应打卡数：各习惯从 max(创建日, 本月1日) 到今天的应打卡日之和
        LocalDate monthStart = thisMonth.atDay(1);
        int monthScheduled = 0;
        for (Habit h : habits) {
            if (h.getIsActive() != null && h.getIsActive() == 0) {
                continue;
            }
            LocalDate start = h.getCreatedAt() != null && h.getCreatedAt().toLocalDate().isAfter(monthStart)
                    ? h.getCreatedAt().toLocalDate() : monthStart;
            monthScheduled += countScheduled(h, start, today);
        }
        double rate = monthScheduled == 0 ? 0.0
                : Math.min(100.0, Math.round(monthCheckins * 1000.0 / monthScheduled) / 10.0);

        List<Streak> streaks = habitIds.isEmpty() ? List.of()
                : streakMapper.selectList(new LambdaQueryWrapper<Streak>().in(Streak::getHabitId, habitIds));
        int longestOverall = streaks.stream().mapToInt(s -> s.getLongestStreak() == null ? 0 : s.getLongestStreak()).max().orElse(0);
        int currentMax = streaks.stream().mapToInt(s -> s.getCurrentStreak() == null ? 0 : s.getCurrentStreak()).max().orElse(0);

        return HabitStatsDTO.builder()
                .totalHabits(habits.size())
                .activeHabits((int) habits.stream().filter(h -> h.getIsActive() != null && h.getIsActive() == 1).count())
                .totalCheckins(allCheckins.size())
                .monthCheckins((int) monthCheckins)
                .monthScheduled(monthScheduled)
                .monthCompletionRate(rate)
                .longestStreakOverall(longestOverall)
                .currentStreakMax(currentMax)
                .build();
    }

    // ================= 私有方法 =================

    private Habit loadOwned(String userId, String habitId) {
        Habit habit = habitMapper.selectById(habitId);
        if (habit == null || !habit.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.HABIT_NOT_FOUND);
        }
        return habit;
    }

    private Map<String, Habit> habitMapOf(Habit... habits) {
        return Arrays.stream(habits).collect(Collectors.toMap(Habit::getId, h -> h, (a, b) -> a));
    }

    private String orOther(String category) {
        return (category == null || category.isBlank()) ? "OTHER" : category;
    }

    private String normalizeHabitType(String raw) {
        if (raw == null || raw.isBlank()) {
            return HabitTypeEnum.GOOD.name();
        }
        if (!HabitTypeEnum.GOOD.name().equals(raw) && !HabitTypeEnum.BAD.name().equals(raw)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "习惯类型取值不合法");
        }
        return raw;
    }

    /**
     * 规整完成版本入参：仅好习惯可拆分；名称去空格、不允许重复，最多 8 个。
     */
    private List<HabitVariantDTO> normalizeVariants(List<HabitVariantDTO> raw, String habitType) {
        if (raw == null || raw.isEmpty()) {
            return List.of();
        }
        if (HabitTypeEnum.BAD.name().equals(habitType)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "戒断习惯不支持拆分完成版本");
        }
        if (raw.size() > AppConstant.HABIT_VARIANT_MAX) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "最多设置 " + AppConstant.HABIT_VARIANT_MAX + " 个完成版本");
        }
        List<HabitVariantDTO> out = new ArrayList<>(raw.size());
        Set<String> names = new HashSet<>();
        for (HabitVariantDTO v : raw) {
            if (v == null || v.getName() == null || v.getName().isBlank()) {
                throw new BusinessException(ErrorCode.BAD_REQUEST, "版本名称不能为空");
            }
            String name = v.getName().trim();
            if (name.length() > 50) {
                throw new BusinessException(ErrorCode.BAD_REQUEST, "版本名称最长 50 字");
            }
            if (!names.add(name)) {
                throw new BusinessException(ErrorCode.BAD_REQUEST, "版本名称不能重复：" + name);
            }
            String desc = v.getDescription() == null ? null : v.getDescription().trim();
            if (desc != null && desc.isEmpty()) {
                desc = null;
            }
            if (desc != null && desc.length() > 200) {
                throw new BusinessException(ErrorCode.BAD_REQUEST, "版本说明最长 200 字");
            }
            Integer duration = v.getDurationMinutes();
            if (duration != null && (duration < 1 || duration > 1440)) {
                throw new BusinessException(ErrorCode.BAD_REQUEST, "预计时长需在 1-1440 分钟之间");
            }
            HabitVariantDTO item = new HabitVariantDTO();
            item.setId(v.getId());
            item.setName(name);
            item.setDescription(desc);
            item.setDurationMinutes(duration);
            out.add(item);
        }
        return out;
    }

    private void insertVariant(String habitId, HabitVariantDTO dto, int sortOrder) {
        HabitVariant v = new HabitVariant();
        v.setHabitId(habitId);
        v.setName(dto.getName());
        v.setDescription(dto.getDescription());
        v.setDurationMinutes(dto.getDurationMinutes());
        v.setSortOrder(sortOrder);
        habitVariantMapper.insert(v);
    }

    /**
     * 同步习惯版本：带 id 且属于该习惯的原地更新，其余新增，未出现的旧版本删除。
     * 删除版本时 checkins.variant_id 由外键 SET NULL，variant_name 快照保留可追溯。
     */
    private void syncVariants(String habitId, List<HabitVariantDTO> incoming) {
        List<HabitVariant> existing = habitVariantMapper.selectList(new LambdaQueryWrapper<HabitVariant>()
                .eq(HabitVariant::getHabitId, habitId));
        Map<String, HabitVariant> existingById = existing.stream()
                .collect(Collectors.toMap(HabitVariant::getId, v -> v, (a, b) -> a));
        Set<String> kept = new HashSet<>();
        int order = 0;
        for (HabitVariantDTO dto : incoming) {
            HabitVariant current = dto.getId() == null ? null : existingById.get(dto.getId());
            if (current != null) {
                // 只更新属于本习惯的版本，防止传别人的版本 id 越权改数据
                current.setName(dto.getName());
                current.setDescription(dto.getDescription());
                current.setDurationMinutes(dto.getDurationMinutes());
                current.setSortOrder(order++);
                habitVariantMapper.updateById(current);
                kept.add(current.getId());
            } else {
                HabitVariant v = new HabitVariant();
                v.setHabitId(habitId);
                v.setName(dto.getName());
                v.setDescription(dto.getDescription());
                v.setDurationMinutes(dto.getDurationMinutes());
                v.setSortOrder(order++);
                habitVariantMapper.insert(v);
                kept.add(v.getId());
            }
        }
        for (HabitVariant old : existing) {
            if (!kept.contains(old.getId())) {
                habitVariantMapper.deleteById(old.getId());
            }
        }
    }

    private boolean resolvePomodoroEnabled(String habitType, String category, Boolean requested) {
        if (!Boolean.TRUE.equals(requested)) {
            return false;
        }
        if (HabitTypeEnum.BAD.name().equals(habitType) || !CategoryEnum.LEARNING.name().equals(category)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "仅学习类习惯可开启番茄计时器");
        }
        return true;
    }

    private int validatePomodoroMinutes(Integer minutes) {
        if (minutes == null) {
            return AppConstant.POMODORO_DEFAULT_MINUTES;
        }
        if (minutes < 1 || minutes > AppConstant.POMODORO_MAX_MINUTES) {
            throw new BusinessException(ErrorCode.BAD_REQUEST,
                    "番茄时长需在 1-" + AppConstant.POMODORO_MAX_MINUTES + " 分钟之间");
        }
        return minutes;
    }

    private void validateFrequency(String type, String days, Integer target) {
        if (type == null || type.isBlank()) {
            return;
        }
        FrequencyTypeEnum t = FrequencyTypeEnum.fromName(type);
        if (t == FrequencyTypeEnum.WEEKLY_DAYS) {
            if (days == null || FrequencyUtil.parseDays(days).isEmpty()) {
                throw new BusinessException(ErrorCode.BAD_REQUEST, "每周指定几天模式需选择至少一个星期几");
            }
        }
        if (t == FrequencyTypeEnum.WEEKLY_COUNT && (target == null || target < 1)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "每周N次模式需设置目标次数（≥1）");
        }
    }

    private static HabitVariantDTO toVariantDto(HabitVariant v) {
        HabitVariantDTO dto = new HabitVariantDTO();
        dto.setId(v.getId());
        dto.setName(v.getName());
        dto.setDescription(v.getDescription());
        dto.setDurationMinutes(v.getDurationMinutes());
        dto.setSortOrder(v.getSortOrder());
        return dto;
    }

    /** 为响应批量填充完成版本列表（一次查询，避免 N+1） */
    private void fillVariants(List<HabitResponseDTO> dtos) {
        if (dtos.isEmpty()) {
            return;
        }
        List<String> ids = dtos.stream().map(HabitResponseDTO::getId).toList();
        List<HabitVariant> variants = habitVariantMapper.selectList(new LambdaQueryWrapper<HabitVariant>()
                .in(HabitVariant::getHabitId, ids)
                .orderByAsc(HabitVariant::getSortOrder)
                .orderByAsc(HabitVariant::getCreatedAt));
        Map<String, List<HabitVariantDTO>> byHabit = variants.stream().collect(Collectors.groupingBy(
                HabitVariant::getHabitId,
                Collectors.mapping(HabitServiceImpl::toVariantDto, Collectors.toList())));
        for (HabitResponseDTO dto : dtos) {
            dto.setVariants(byHabit.getOrDefault(dto.getId(), List.of()));
        }
    }

    /**
     * 为列表附带：链信息、今日打卡状态与完成版本、昨日漏卡提醒、本周进度、
     * 戒断习惯今日出现记录、番茄完成统计与进行中状态
     */
    private void enrich(String userId, List<HabitResponseDTO> dtos, Map<String, Habit> habitMap) {
        if (dtos.isEmpty()) {
            return;
        }
        LocalDate today = LocalDate.now();
        LocalDate yesterday = today.minusDays(1);
        List<String> ids = dtos.stream().map(HabitResponseDTO::getId).toList();

        Map<String, Streak> streakMap = streakMapper.selectList(new LambdaQueryWrapper<Streak>()
                        .in(Streak::getHabitId, ids))
                .stream().collect(Collectors.toMap(Streak::getHabitId, s -> s));

        // 今天 + 昨天 + 本周的打卡记录一次查出（含版本名称，用于展示今日完成版本）
        LocalDate weekStart = FrequencyUtil.weekStart(today);
        List<Checkin> recent = checkinMapper.selectList(new LambdaQueryWrapper<Checkin>()
                .in(Checkin::getHabitId, ids)
                .ge(Checkin::getCheckDate, weekStart.isBefore(yesterday) ? weekStart : yesterday)
                .select(Checkin::getHabitId, Checkin::getCheckDate, Checkin::getVariantName));
        Map<String, Set<LocalDate>> recentMap = recent.stream().collect(Collectors.groupingBy(
                Checkin::getHabitId,
                Collectors.mapping(Checkin::getCheckDate, Collectors.toSet())));
        Map<String, String> todayVariantMap = new HashMap<>();
        for (Checkin c : recent) {
            if (today.equals(c.getCheckDate()) && c.getVariantName() != null) {
                todayVariantMap.put(c.getHabitId(), c.getVariantName());
            }
        }

        // 戒断习惯：今日出现记录
        List<String> badIds = dtos.stream()
                .filter(d -> HabitTypeEnum.BAD.name().equals(d.getHabitType()))
                .map(HabitResponseDTO::getId)
                .toList();
        Map<String, BadHabitLog> badLogMap;
        if (badIds.isEmpty()) {
            badLogMap = Map.of();
        } else {
            badLogMap = badHabitLogMapper.selectList(new LambdaQueryWrapper<BadHabitLog>()
                            .in(BadHabitLog::getHabitId, badIds)
                            .eq(BadHabitLog::getLogDate, today))
                    .stream().collect(Collectors.toMap(BadHabitLog::getHabitId, l -> l, (a, b) -> a));
        }

        // 番茄统计：只对开启番茄的习惯查询（两次聚合 + 一次进行中）
        List<String> pomoIds = dtos.stream()
                .filter(d -> Boolean.TRUE.equals(d.getPomodoroEnabled()))
                .map(HabitResponseDTO::getId)
                .toList();
        Map<String, Integer> pomoToday = new HashMap<>();
        Map<String, Integer> pomoTotal = new HashMap<>();
        Set<String> pomoRunning = new HashSet<>();
        if (!pomoIds.isEmpty()) {
            LocalDateTime dayStart = today.atStartOfDay();
            LocalDateTime dayEnd = today.plusDays(1).atStartOfDay();
            for (HabitCountDTO c : pomodoroSessionMapper.countCompletedByHabit(userId)) {
                pomoTotal.put(c.getHabitId(), c.getCnt() == null ? 0 : c.getCnt());
            }
            for (HabitCountDTO c : pomodoroSessionMapper.countCompletedByHabitBetween(userId, dayStart, dayEnd)) {
                pomoToday.put(c.getHabitId(), c.getCnt() == null ? 0 : c.getCnt());
            }
            LocalDateTime now = LocalDateTime.now();
            List<PomodoroSession> running = pomodoroSessionMapper.selectList(new LambdaQueryWrapper<PomodoroSession>()
                    .eq(PomodoroSession::getUserId, userId)
                    .eq(PomodoroSession::getStatus, PomodoroSession.STATUS_RUNNING)
                    .select(PomodoroSession::getHabitId, PomodoroSession::getStartedAt, PomodoroSession::getDurationMinutes));
            for (PomodoroSession s : running) {
                if (s.getStartedAt() != null && s.getDurationMinutes() != null
                        && now.isBefore(s.getStartedAt().plusMinutes(s.getDurationMinutes()))) {
                    pomoRunning.add(s.getHabitId());
                }
            }
        }

        for (HabitResponseDTO dto : dtos) {
            Streak s = streakMap.get(dto.getId());
            dto.setCurrentStreak(s == null || s.getCurrentStreak() == null ? 0 : s.getCurrentStreak());
            dto.setLongestStreak(s == null || s.getLongestStreak() == null ? 0 : s.getLongestStreak());

            Set<LocalDate> dates = recentMap.getOrDefault(dto.getId(), Set.of());
            dto.setCheckedToday(dates.contains(today));
            dto.setTodayVariantName(todayVariantMap.get(dto.getId()));

            Habit h = habitMap.get(dto.getId());
            boolean missed = false;
            // 漏卡判定仅对"昨天已存在"的习惯生效：
            // 习惯是今天才创建的（如注册当天新建），昨天它还不存在，不能算漏卡
            boolean existedYesterday = h != null && h.getCreatedAt() != null
                    && !h.getCreatedAt().toLocalDate().isAfter(yesterday);
            if (existedYesterday && !"WEEKLY_COUNT".equals(h.getFrequencyType())
                    && FrequencyUtil.isScheduledDate(h.getFrequencyType(), h.getFrequencyDays(), yesterday)) {
                missed = !dates.contains(yesterday);
            }
            dto.setMissedYesterday(missed);

            // 本周已打卡数对所有频率都给出（详情页会展示）；WEEKLY_COUNT 还用它显示「本周 N/M」
            if (h != null) {
                dto.setWeekCheckedCount((int) dates.stream()
                        .filter(d -> !d.isBefore(weekStart) && !d.isAfter(today)).count());
            }

            if (HabitTypeEnum.BAD.name().equals(dto.getHabitType())) {
                BadHabitLog logRow = badLogMap.get(dto.getId());
                if (logRow == null) {
                    dto.setTodayBadCount(null);
                    dto.setTodayBadTimes(List.of());
                } else {
                    dto.setTodayBadCount(logRow.getOccurrenceCount() == null ? 0 : logRow.getOccurrenceCount());
                    dto.setTodayBadTimes(OccurrenceTimeUtil.parse(logRow.getOccurrenceTimes()));
                }
            } else {
                dto.setTodayBadCount(null);
                dto.setTodayBadTimes(null);
            }

            if (Boolean.TRUE.equals(dto.getPomodoroEnabled())) {
                dto.setPomodoroTodayCount(pomoToday.getOrDefault(dto.getId(), 0));
                dto.setPomodoroTotalCount(pomoTotal.getOrDefault(dto.getId(), 0));
                dto.setPomodoroRunning(pomoRunning.contains(dto.getId()));
            } else {
                dto.setPomodoroTodayCount(0);
                dto.setPomodoroTotalCount(0);
                dto.setPomodoroRunning(false);
            }
        }
    }

    /** 统计习惯在 [start, end] 内的应打卡日数量 */
    private int countScheduled(Habit h, LocalDate start, LocalDate end) {
        FrequencyTypeEnum type = FrequencyTypeEnum.fromName(h.getFrequencyType());
        return switch (type) {
            case DAILY -> (int) (end.toEpochDay() - start.toEpochDay() + 1);
            case WEEKLY_DAYS -> {
                int count = 0;
                for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
                    if (FrequencyUtil.isScheduledDate(h.getFrequencyType(), h.getFrequencyDays(), d)) {
                        count++;
                    }
                }
                yield count;
            }
            case WEEKLY_COUNT -> {
                int target = h.getFrequencyTarget() == null || h.getFrequencyTarget() < 1 ? 1 : h.getFrequencyTarget();
                LocalDate w = FrequencyUtil.weekStart(start);
                LocalDate thisWeek = FrequencyUtil.weekStart(end);
                int count = 0;
                for (; w.isBefore(thisWeek); w = w.plusWeeks(1)) {
                    count += target;
                }
                // 当前周按已过天数分摊（不超过 target）
                int elapsed = end.getDayOfWeek().getValue(); // 周一=1
                count += Math.min(target, elapsed);
                yield count;
            }
        };
    }
}
