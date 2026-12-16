package com.habitforge.modules.badhabit.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.habitforge.common.constant.AppConstant;
import com.habitforge.common.enums.HabitTypeEnum;
import com.habitforge.common.exception.BusinessException;
import com.habitforge.common.exception.ErrorCode;
import com.habitforge.common.util.OccurrenceTimeUtil;
import com.habitforge.modules.badhabit.dto.BadHabitDayDTO;
import com.habitforge.modules.badhabit.dto.BadHabitLogRequest;
import com.habitforge.modules.badhabit.dto.BadHabitLogResponse;
import com.habitforge.modules.badhabit.dto.BadHabitTrendDTO;
import com.habitforge.modules.badhabit.entity.BadHabitLog;
import com.habitforge.modules.badhabit.mapper.BadHabitLogMapper;
import com.habitforge.modules.badhabit.service.BadHabitService;
import com.habitforge.modules.checkin.dto.CheckinRequest;
import com.habitforge.modules.checkin.dto.CheckinResponse;
import com.habitforge.modules.checkin.entity.Checkin;
import com.habitforge.modules.checkin.service.CheckinService;
import com.habitforge.modules.habit.entity.Habit;
import com.habitforge.modules.habit.mapper.HabitMapper;
import com.habitforge.modules.streak.entity.Streak;
import com.habitforge.modules.streak.service.StreakService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * 戒断习惯每日记录：
 * <ul>
 *   <li>每日记录出现次数 + 发生时间（HH:mm）</li>
 *   <li>0 次 = 当天忍住了 → 同步 checkins 打卡，计入连续链并加积分</li>
 *   <li>&gt;0 次 = 当天出现 → 撤销当日打卡（若存在），不产生连续天数</li>
 * </ul>
 * 复用 CheckinService 的打卡/撤销能力，保证连续链、里程碑成就、积分规则与好习惯一致。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BadHabitServiceImpl implements BadHabitService {

    private final HabitMapper habitMapper;
    private final BadHabitLogMapper badHabitLogMapper;
    private final CheckinService checkinService;
    private final StreakService streakService;

    @Override
    @Transactional(rollbackFor = Exception.class)
    public BadHabitLogResponse saveLog(String userId, String habitId, BadHabitLogRequest request) {
        Habit habit = loadOwnedBadHabit(userId, habitId);
        if (habit.getIsActive() != null && habit.getIsActive() == 0) {
            throw new BusinessException(ErrorCode.HABIT_ARCHIVED);
        }

        LocalDate today = LocalDate.now();
        LocalDate logDate = request.getLogDate() != null ? request.getLogDate() : today;
        if (logDate.isAfter(today)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "记录日期不能是未来");
        }

        int count = request.getCount() == null ? 0 : request.getCount();
        if (count < 0 || count > AppConstant.BAD_HABIT_MAX_COUNT) {
            throw new BusinessException(ErrorCode.BAD_REQUEST,
                    "单日出现次数需在 0-" + AppConstant.BAD_HABIT_MAX_COUNT + " 之间");
        }

        // 规整发生时间：逐个校验 HH:mm，数量不能超过出现次数；0 次时清空
        List<String> times = new ArrayList<>();
        if (count > 0 && request.getTimes() != null) {
            for (String raw : request.getTimes()) {
                if (raw == null || raw.isBlank()) {
                    continue;
                }
                String t = raw.trim();
                if (!OccurrenceTimeUtil.isValid(t)) {
                    throw new BusinessException(ErrorCode.BAD_HABIT_TIMES_INVALID);
                }
                times.add(t);
            }
        }
        if (times.size() > count) {
            throw new BusinessException(ErrorCode.BAD_HABIT_TIMES_INVALID, "发生时间数量不能超过出现次数");
        }
        times.sort(Comparator.naturalOrder());
        String note = request.getNote() == null ? null : request.getNote().trim();
        if (note != null && note.isEmpty()) {
            note = null;
        }

        // upsert 当日记录（唯一键 habit_id + log_date）
        BadHabitLog logRow = badHabitLogMapper.selectOne(new LambdaQueryWrapper<BadHabitLog>()
                .eq(BadHabitLog::getHabitId, habitId)
                .eq(BadHabitLog::getLogDate, logDate)
                .last("LIMIT 1"));
        if (logRow == null) {
            logRow = new BadHabitLog();
            logRow.setHabitId(habitId);
            logRow.setLogDate(logDate);
            logRow.setOccurrenceCount(count);
            logRow.setOccurrenceTimes(OccurrenceTimeUtil.join(times));
            logRow.setNote(note);
            badHabitLogMapper.insert(logRow);
        } else {
            logRow.setOccurrenceCount(count);
            logRow.setOccurrenceTimes(OccurrenceTimeUtil.join(times));
            logRow.setNote(note);
            badHabitLogMapper.updateById(logRow);
        }

        // 同步打卡：0 次 = 忍住了 → 应有当日打卡；>0 次 = 出现 → 不应有当日打卡
        int pointsDelta = 0;
        Checkin checkin = checkinService.getByHabitAndDate(habitId, logDate);
        if (count == 0) {
            if (checkin == null) {
                CheckinRequest req = new CheckinRequest();
                req.setHabitId(habitId);
                req.setCheckDate(logDate);
                CheckinResponse resp = checkinService.checkin(userId, req);
                pointsDelta = resp.getPointsEarned() == null ? 0 : resp.getPointsEarned();
            }
        } else if (checkin != null) {
            checkinService.cancelCheckin(userId, checkin.getId());
            pointsDelta = -AppConstant.POINTS_PER_CHECKIN;
        }

        Streak streak = streakService.getByHabitId(habitId);
        log.info("戒断记录 user={}, habit={}, date={}, count={}, times={}",
                userId, habit.getName(), logDate, count, times);

        return BadHabitLogResponse.builder()
                .habitId(habitId)
                .logDate(logDate)
                .count(count)
                .times(times)
                .note(note)
                .checked(count == 0)
                .currentStreak(streak.getCurrentStreak() == null ? 0 : streak.getCurrentStreak())
                .longestStreak(streak.getLongestStreak() == null ? 0 : streak.getLongestStreak())
                .pointsDelta(pointsDelta)
                .build();
    }

    @Override
    public BadHabitTrendDTO getTrend(String userId, String habitId, Integer days) {
        Habit habit = loadOwnedBadHabit(userId, habitId);
        int requested = days == null ? AppConstant.BAD_HABIT_TREND_DEFAULT_DAYS : days;
        if (requested < 1 || requested > AppConstant.BAD_HABIT_TREND_MAX_DAYS) {
            throw new BusinessException(ErrorCode.BAD_REQUEST,
                    "统计天数需在 1-" + AppConstant.BAD_HABIT_TREND_MAX_DAYS + " 之间");
        }

        LocalDate today = LocalDate.now();
        LocalDate windowStart = today.minusDays(requested - 1L);
        LocalDate createdDate = habit.getCreatedAt() == null ? null : habit.getCreatedAt().toLocalDate();
        // 不把习惯创建之前的日子算进统计（否则新建习惯一上来就是「连续 30 天 0 次」）
        LocalDate start = createdDate != null && createdDate.isAfter(windowStart) ? createdDate : windowStart;
        if (start.isAfter(today)) {
            start = today;
        }

        long windowSize = ChronoUnit.DAYS.between(start, today) + 1;
        LocalDate prevEnd = start.minusDays(1);
        LocalDate prevStart = start.minusDays(windowSize);
        if (createdDate != null && createdDate.isAfter(prevStart)) {
            prevStart = createdDate;
        }
        boolean hasPrev = !prevStart.isAfter(prevEnd);

        LocalDate queryStart = hasPrev ? prevStart : start;
        List<BadHabitLog> logs = badHabitLogMapper.selectList(new LambdaQueryWrapper<BadHabitLog>()
                .eq(BadHabitLog::getHabitId, habitId)
                .ge(BadHabitLog::getLogDate, queryStart)
                .le(BadHabitLog::getLogDate, today));
        Map<LocalDate, BadHabitLog> byDate = logs.stream()
                .collect(Collectors.toMap(BadHabitLog::getLogDate, l -> l, (a, b) -> a));

        List<BadHabitDayDTO> daily = new ArrayList<>();
        int totalCount = 0;
        int cleanDays = 0;
        int recordedDays = 0;
        int maxCount = 0;
        for (LocalDate d = start; !d.isAfter(today); d = d.plusDays(1)) {
            BadHabitLog row = byDate.get(d);
            int c = row == null || row.getOccurrenceCount() == null ? 0 : row.getOccurrenceCount();
            daily.add(BadHabitDayDTO.builder()
                    .date(d)
                    .count(c)
                    .times(row == null ? List.of() : OccurrenceTimeUtil.parse(row.getOccurrenceTimes()))
                    .note(row == null ? null : row.getNote())
                    .recorded(row != null)
                    .build());
            totalCount += c;
            if (c == 0) {
                cleanDays++;
            }
            if (row != null) {
                recordedDays++;
            }
            maxCount = Math.max(maxCount, c);
        }

        Integer prevTotal = null;
        if (hasPrev) {
            int sum = 0;
            for (LocalDate d = prevStart; !d.isAfter(prevEnd); d = d.plusDays(1)) {
                BadHabitLog row = byDate.get(d);
                sum += row == null || row.getOccurrenceCount() == null ? 0 : row.getOccurrenceCount();
            }
            prevTotal = sum;
        }
        double avg = daily.isEmpty() ? 0.0 : Math.round(totalCount * 10.0 / daily.size()) / 10.0;

        return BadHabitTrendDTO.builder()
                .habitId(habitId)
                .days(daily.size())
                .daily(daily)
                .totalCount(totalCount)
                .avgPerDay(avg)
                .cleanDays(cleanDays)
                .recordedDays(recordedDays)
                .maxCount(maxCount)
                .prevTotalCount(prevTotal)
                .build();
    }

    private Habit loadOwnedBadHabit(String userId, String habitId) {
        Habit habit = habitMapper.selectById(habitId);
        if (habit == null || !habit.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.HABIT_NOT_FOUND);
        }
        if (!HabitTypeEnum.BAD.name().equals(habit.getHabitType())) {
            throw new BusinessException(ErrorCode.BAD_HABIT_REQUIRED);
        }
        return habit;
    }
}
