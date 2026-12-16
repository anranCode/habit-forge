package com.habitforge.modules.pomodoro.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.habitforge.common.constant.AppConstant;
import com.habitforge.common.enums.CategoryEnum;
import com.habitforge.common.enums.HabitTypeEnum;
import com.habitforge.common.exception.BusinessException;
import com.habitforge.common.exception.ErrorCode;
import com.habitforge.modules.habit.entity.Habit;
import com.habitforge.modules.habit.mapper.HabitMapper;
import com.habitforge.modules.pomodoro.dto.PomodoroSessionDTO;
import com.habitforge.modules.pomodoro.dto.PomodoroStartRequest;
import com.habitforge.modules.pomodoro.dto.PomodoroStatsDTO;
import com.habitforge.modules.pomodoro.entity.PomodoroSession;
import com.habitforge.modules.pomodoro.mapper.PomodoroSessionMapper;
import com.habitforge.modules.pomodoro.service.PomodoroService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 番茄计时：服务端保存会话与起止时间，前端只做倒计时展示。
 * <p>好处：刷新/切后台/重新打开 App 后能恢复剩余时间；
 * 是否完成以服务端时钟为准，避免前端改本地时间刷番茄数。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PomodoroServiceImpl implements PomodoroService {

    private final PomodoroSessionMapper pomodoroSessionMapper;
    private final HabitMapper habitMapper;

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PomodoroSessionDTO start(String userId, PomodoroStartRequest request) {
        Habit habit = loadOwnedHabit(userId, request.getHabitId());
        if (habit.getIsActive() != null && habit.getIsActive() == 0) {
            throw new BusinessException(ErrorCode.HABIT_ARCHIVED);
        }
        if (!isPomodoroAvailable(habit)) {
            throw new BusinessException(ErrorCode.POMODORO_NOT_ENABLED);
        }

        int duration = request.getDurationMinutes() != null
                ? request.getDurationMinutes()
                : (habit.getPomodoroMinutes() == null
                ? AppConstant.POMODORO_DEFAULT_MINUTES : habit.getPomodoroMinutes());
        if (duration < 1 || duration > AppConstant.POMODORO_MAX_MINUTES) {
            throw new BusinessException(ErrorCode.BAD_REQUEST,
                    "番茄时长需在 1-" + AppConstant.POMODORO_MAX_MINUTES + " 分钟之间");
        }

        LocalDateTime now = LocalDateTime.now().withNano(0);
        // 同一用户同时只保留一个进行中的番茄：到点的结算为完成，没到点的放弃
        settleRunningSessions(userId, now);

        PomodoroSession session = new PomodoroSession();
        session.setUserId(userId);
        session.setHabitId(habit.getId());
        session.setDurationMinutes(duration);
        session.setStartedAt(now);
        session.setStatus(PomodoroSession.STATUS_RUNNING);
        pomodoroSessionMapper.insert(session);

        log.info("开始番茄 user={}, habit={}, minutes={}", userId, habit.getName(), duration);
        return toDto(session, habit.getName(), now);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PomodoroSessionDTO getActive(String userId) {
        List<PomodoroSession> running = pomodoroSessionMapper.selectList(new LambdaQueryWrapper<PomodoroSession>()
                .eq(PomodoroSession::getUserId, userId)
                .eq(PomodoroSession::getStatus, PomodoroSession.STATUS_RUNNING)
                .orderByDesc(PomodoroSession::getStartedAt));
        if (running.isEmpty()) {
            return null;
        }
        LocalDateTime now = LocalDateTime.now();
        PomodoroSession alive = null;
        for (PomodoroSession s : running) {
            LocalDateTime plannedEnd = s.getStartedAt().plusMinutes(s.getDurationMinutes());
            if (!now.isBefore(plannedEnd)) {
                // 已经到点但用户没回来点「完成」：到点即完成，把统计补上
                s.setStatus(PomodoroSession.STATUS_COMPLETED);
                s.setEndedAt(plannedEnd.withNano(0));
                pomodoroSessionMapper.updateById(s);
                log.info("番茄到点自动结算完成 user={}, habit={}", userId, s.getHabitId());
            } else if (alive == null) {
                alive = s;
            } else {
                // 理论上最多一条 RUNNING，异常多出来的直接放弃
                s.setStatus(PomodoroSession.STATUS_ABANDONED);
                s.setEndedAt(now.withNano(0));
                pomodoroSessionMapper.updateById(s);
            }
        }
        if (alive == null) {
            return null;
        }
        Habit habit = habitMapper.selectById(alive.getHabitId());
        return toDto(alive, habit == null ? null : habit.getName(), now);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PomodoroStatsDTO complete(String userId, String sessionId) {
        PomodoroSession session = loadOwnedSession(userId, sessionId);
        if (!PomodoroSession.STATUS_RUNNING.equals(session.getStatus())) {
            throw new BusinessException(ErrorCode.POMODORO_NOT_RUNNING);
        }
        LocalDateTime now = LocalDateTime.now().withNano(0);
        LocalDateTime plannedEnd = session.getStartedAt().plusMinutes(session.getDurationMinutes());
        // 容忍极小的时钟/网络偏差；未到时长不允许提前完成
        if (now.isBefore(plannedEnd.minusSeconds(AppConstant.POMODORO_COMPLETE_TOLERANCE_SECONDS))) {
            throw new BusinessException(ErrorCode.POMODORO_NOT_FINISHED);
        }
        session.setStatus(PomodoroSession.STATUS_COMPLETED);
        session.setEndedAt(now);
        pomodoroSessionMapper.updateById(session);
        log.info("番茄完成 user={}, habit={}, minutes={}", userId, session.getHabitId(), session.getDurationMinutes());
        return stats(userId, session.getHabitId());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PomodoroStatsDTO abandon(String userId, String sessionId) {
        PomodoroSession session = loadOwnedSession(userId, sessionId);
        if (!PomodoroSession.STATUS_RUNNING.equals(session.getStatus())) {
            throw new BusinessException(ErrorCode.POMODORO_NOT_RUNNING);
        }
        session.setStatus(PomodoroSession.STATUS_ABANDONED);
        session.setEndedAt(LocalDateTime.now().withNano(0));
        pomodoroSessionMapper.updateById(session);
        log.info("放弃番茄 user={}, habit={}", userId, session.getHabitId());
        return stats(userId, session.getHabitId());
    }

    @Override
    public PomodoroStatsDTO stats(String userId, String habitId) {
        loadOwnedHabit(userId, habitId);
        LocalDate today = LocalDate.now();
        PomodoroStatsDTO stats = pomodoroSessionMapper.aggregateStats(
                habitId, today.atStartOfDay(), today.plusDays(1).atStartOfDay());
        if (stats == null) {
            stats = new PomodoroStatsDTO();
        }
        stats.setHabitId(habitId);
        stats.setTodayCompleted(stats.getTodayCompleted() == null ? 0 : stats.getTodayCompleted());
        stats.setTotalCompleted(stats.getTotalCompleted() == null ? 0 : stats.getTotalCompleted());
        stats.setTotalMinutes(stats.getTotalMinutes() == null ? 0 : stats.getTotalMinutes());
        return stats;
    }

    // ================= 私有方法 =================

    private Habit loadOwnedHabit(String userId, String habitId) {
        Habit habit = habitMapper.selectById(habitId);
        if (habit == null || !habit.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.HABIT_NOT_FOUND);
        }
        return habit;
    }

    private PomodoroSession loadOwnedSession(String userId, String sessionId) {
        PomodoroSession session = pomodoroSessionMapper.selectById(sessionId);
        if (session == null || !session.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.POMODORO_SESSION_NOT_FOUND);
        }
        return session;
    }

    /** 仅学习类、且开启番茄计时器的好习惯可用 */
    private boolean isPomodoroAvailable(Habit habit) {
        return !HabitTypeEnum.BAD.name().equals(habit.getHabitType())
                && CategoryEnum.LEARNING.name().equals(habit.getCategory())
                && habit.getPomodoroEnabled() != null && habit.getPomodoroEnabled() == 1;
    }

    private void settleRunningSessions(String userId, LocalDateTime now) {
        List<PomodoroSession> running = pomodoroSessionMapper.selectList(new LambdaQueryWrapper<PomodoroSession>()
                .eq(PomodoroSession::getUserId, userId)
                .eq(PomodoroSession::getStatus, PomodoroSession.STATUS_RUNNING));
        for (PomodoroSession s : running) {
            LocalDateTime plannedEnd = s.getStartedAt().plusMinutes(s.getDurationMinutes());
            if (!now.isBefore(plannedEnd)) {
                s.setStatus(PomodoroSession.STATUS_COMPLETED);
                s.setEndedAt(plannedEnd.withNano(0));
            } else {
                s.setStatus(PomodoroSession.STATUS_ABANDONED);
                s.setEndedAt(now);
            }
            pomodoroSessionMapper.updateById(s);
        }
    }

    private PomodoroSessionDTO toDto(PomodoroSession s, String habitName, LocalDateTime now) {
        LocalDateTime plannedEnd = s.getStartedAt().plusMinutes(s.getDurationMinutes());
        long remainingMs = Math.max(0, Duration.between(now, plannedEnd).toMillis());
        long remainingSeconds = (remainingMs + 999) / 1000; // 向上取整：刚满 25:00 时返回 1500 而不是 1499
        return PomodoroSessionDTO.builder()
                .id(s.getId())
                .habitId(s.getHabitId())
                .habitName(habitName)
                .durationMinutes(s.getDurationMinutes())
                .startedAt(s.getStartedAt())
                .endedAt(s.getEndedAt())
                .status(s.getStatus())
                .remainingSeconds(remainingSeconds)
                .build();
    }
}
