package com.habitforge.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.habitforge.common.exception.BusinessException;
import com.habitforge.modules.habit.entity.Habit;
import com.habitforge.modules.habit.mapper.HabitMapper;
import com.habitforge.modules.pomodoro.dto.PomodoroSessionDTO;
import com.habitforge.modules.pomodoro.dto.PomodoroStartRequest;
import com.habitforge.modules.pomodoro.dto.PomodoroStatsDTO;
import com.habitforge.modules.pomodoro.entity.PomodoroSession;
import com.habitforge.modules.pomodoro.mapper.PomodoroSessionMapper;
import com.habitforge.modules.pomodoro.service.impl.PomodoroServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/**
 * 番茄计时：默认 25 分钟、到点才能完成、仅学习类且开启番茄的习惯可用
 */
@ExtendWith(MockitoExtension.class)
class PomodoroServiceImplTest {

    @Mock
    private PomodoroSessionMapper pomodoroSessionMapper;
    @Mock
    private HabitMapper habitMapper;

    @InjectMocks
    private PomodoroServiceImpl service;

    private Habit habit(String type, String category, int enabled, Integer minutes) {
        Habit h = new Habit();
        h.setId("h1");
        h.setUserId("u1");
        h.setName("背单词");
        h.setHabitType(type);
        h.setCategory(category);
        h.setPomodoroEnabled(enabled);
        h.setPomodoroMinutes(minutes);
        h.setIsActive(1);
        return h;
    }

    private PomodoroSession running(int minutes, LocalDateTime startedAt) {
        PomodoroSession s = new PomodoroSession();
        s.setId("s1");
        s.setUserId("u1");
        s.setHabitId("h1");
        s.setDurationMinutes(minutes);
        s.setStartedAt(startedAt);
        s.setStatus(PomodoroSession.STATUS_RUNNING);
        return s;
    }

    @Test
    void start_defaultsTo25MinutesWhenHabitHasNoSetting() {
        when(habitMapper.selectById("h1")).thenReturn(habit("GOOD", "LEARNING", 1, null));
        when(pomodoroSessionMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of());

        PomodoroStartRequest req = new PomodoroStartRequest();
        req.setHabitId("h1");
        PomodoroSessionDTO dto = service.start("u1", req);

        assertEquals(25, dto.getDurationMinutes());
        assertEquals(PomodoroSession.STATUS_RUNNING, dto.getStatus());
        assertEquals(1500L, dto.getRemainingSeconds());
        verify(pomodoroSessionMapper).insert(any(PomodoroSession.class));
    }

    @Test
    void start_abandonsOtherRunningSession() {
        when(habitMapper.selectById("h1")).thenReturn(habit("GOOD", "LEARNING", 1, 25));
        PomodoroSession other = running(25, LocalDateTime.now().minusMinutes(3));
        when(pomodoroSessionMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of(other));

        PomodoroStartRequest req = new PomodoroStartRequest();
        req.setHabitId("h1");
        service.start("u1", req);

        assertEquals(PomodoroSession.STATUS_ABANDONED, other.getStatus());
        assertNotNull(other.getEndedAt());
        verify(pomodoroSessionMapper).updateById(other);
        verify(pomodoroSessionMapper).insert(any(PomodoroSession.class));
    }

    @Test
    void start_notEnabled_throws() {
        when(habitMapper.selectById("h1")).thenReturn(habit("GOOD", "LEARNING", 0, 25));
        PomodoroStartRequest req = new PomodoroStartRequest();
        req.setHabitId("h1");

        BusinessException ex = assertThrows(BusinessException.class, () -> service.start("u1", req));
        assertEquals(6001, ex.getCode());
    }

    @Test
    void complete_beforeTimeUp_throws() {
        PomodoroSession s = running(25, LocalDateTime.now().minusMinutes(5));
        when(pomodoroSessionMapper.selectById("s1")).thenReturn(s);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.complete("u1", "s1"));
        assertEquals(6003, ex.getCode());
        assertEquals(PomodoroSession.STATUS_RUNNING, s.getStatus());
    }

    @Test
    void complete_afterTimeUp_marksCompletedAndReturnsStats() {
        PomodoroSession s = running(25, LocalDateTime.now().minusMinutes(26));
        when(pomodoroSessionMapper.selectById("s1")).thenReturn(s);
        when(habitMapper.selectById("h1")).thenReturn(habit("GOOD", "LEARNING", 1, 25));
        PomodoroStatsDTO agg = new PomodoroStatsDTO();
        agg.setTodayCompleted(1);
        agg.setTotalCompleted(3);
        agg.setTotalMinutes(75);
        when(pomodoroSessionMapper.aggregateStats(eq("h1"), any(LocalDateTime.class), any(LocalDateTime.class)))
                .thenReturn(agg);

        PomodoroStatsDTO stats = service.complete("u1", "s1");

        assertEquals(PomodoroSession.STATUS_COMPLETED, s.getStatus());
        assertNotNull(s.getEndedAt());
        verify(pomodoroSessionMapper).updateById(s);
        assertEquals("h1", stats.getHabitId());
        assertEquals(1, stats.getTodayCompleted());
        assertEquals(3, stats.getTotalCompleted());
        assertEquals(75, stats.getTotalMinutes());
    }

    @Test
    void complete_alreadyAbandoned_throws() {
        PomodoroSession s = running(25, LocalDateTime.now().minusMinutes(30));
        s.setStatus(PomodoroSession.STATUS_ABANDONED);
        when(pomodoroSessionMapper.selectById("s1")).thenReturn(s);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.complete("u1", "s1"));
        assertEquals(6004, ex.getCode());
    }

    @Test
    void abandon_marksAbandoned() {
        PomodoroSession s = running(25, LocalDateTime.now().minusMinutes(2));
        when(pomodoroSessionMapper.selectById("s1")).thenReturn(s);
        when(habitMapper.selectById("h1")).thenReturn(habit("GOOD", "LEARNING", 1, 25));
        when(pomodoroSessionMapper.aggregateStats(eq("h1"), any(LocalDateTime.class), any(LocalDateTime.class)))
                .thenReturn(null); // 聚合返回 null 时兜底为 0

        PomodoroStatsDTO stats = service.abandon("u1", "s1");

        assertEquals(PomodoroSession.STATUS_ABANDONED, s.getStatus());
        verify(pomodoroSessionMapper).updateById(s);
        assertEquals(0, stats.getTodayCompleted());
        assertEquals(0, stats.getTotalCompleted());
    }

    @Test
    void active_autoCompletesExpiredSession() {
        PomodoroSession expired = running(25, LocalDateTime.now().minusMinutes(30));
        when(pomodoroSessionMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of(expired));

        PomodoroSessionDTO active = service.getActive("u1");

        assertNull(active);
        assertEquals(PomodoroSession.STATUS_COMPLETED, expired.getStatus());
        verify(pomodoroSessionMapper).updateById(expired);
    }

    @Test
    void active_returnsRunningSessionWithRemaining() {
        PomodoroSession s = running(25, LocalDateTime.now().minusMinutes(10));
        when(pomodoroSessionMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of(s));
        when(habitMapper.selectById("h1")).thenReturn(habit("GOOD", "LEARNING", 1, 25));

        PomodoroSessionDTO active = service.getActive("u1");

        assertNotNull(active);
        assertEquals("s1", active.getId());
        assertTrue(active.getRemainingSeconds() > 800 && active.getRemainingSeconds() <= 900);
    }
}
