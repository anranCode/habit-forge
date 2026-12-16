package com.habitforge.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.habitforge.common.exception.BusinessException;
import com.habitforge.modules.badhabit.dto.BadHabitLogRequest;
import com.habitforge.modules.badhabit.dto.BadHabitLogResponse;
import com.habitforge.modules.badhabit.dto.BadHabitTrendDTO;
import com.habitforge.modules.badhabit.entity.BadHabitLog;
import com.habitforge.modules.badhabit.mapper.BadHabitLogMapper;
import com.habitforge.modules.badhabit.service.impl.BadHabitServiceImpl;
import com.habitforge.modules.checkin.dto.CheckinRequest;
import com.habitforge.modules.checkin.dto.CheckinResponse;
import com.habitforge.modules.checkin.entity.Checkin;
import com.habitforge.modules.checkin.service.CheckinService;
import com.habitforge.modules.habit.entity.Habit;
import com.habitforge.modules.habit.mapper.HabitMapper;
import com.habitforge.modules.streak.entity.Streak;
import com.habitforge.modules.streak.service.StreakService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/**
 * 戒断习惯每日出现记录：打卡同步、时间校验、趋势零填充与统计
 */
@ExtendWith(MockitoExtension.class)
class BadHabitServiceImplTest {

    @Mock
    private HabitMapper habitMapper;
    @Mock
    private BadHabitLogMapper badHabitLogMapper;
    @Mock
    private CheckinService checkinService;
    @Mock
    private StreakService streakService;

    @InjectMocks
    private BadHabitServiceImpl service;

    private Habit habit(String type) {
        Habit h = new Habit();
        h.setId("h1");
        h.setUserId("u1");
        h.setName("少刷短视频");
        h.setHabitType(type);
        h.setIsActive(1);
        h.setCreatedAt(LocalDateTime.now().minusDays(10));
        return h;
    }

    private Streak streak(int current, int longest) {
        Streak s = new Streak();
        s.setHabitId("h1");
        s.setCurrentStreak(current);
        s.setLongestStreak(longest);
        return s;
    }

    @Test
    void saveLog_zeroCount_createsCleanDayCheckin() {
        LocalDate date = LocalDate.now();
        when(habitMapper.selectById("h1")).thenReturn(habit("BAD"));
        when(badHabitLogMapper.selectOne(any(LambdaQueryWrapper.class))).thenReturn(null);
        when(checkinService.getByHabitAndDate("h1", date)).thenReturn(null);
        when(checkinService.checkin(eq("u1"), any(CheckinRequest.class)))
                .thenReturn(CheckinResponse.builder().pointsEarned(10).build());
        when(streakService.getByHabitId("h1")).thenReturn(streak(1, 1));

        BadHabitLogRequest req = new BadHabitLogRequest();
        req.setLogDate(date);
        req.setCount(0);
        req.setTimes(List.of("08:00")); // 0 次时忽略并清空

        BadHabitLogResponse resp = service.saveLog("u1", "h1", req);

        assertTrue(resp.getChecked());
        assertEquals(0, resp.getCount());
        assertTrue(resp.getTimes().isEmpty());
        assertEquals(10, resp.getPointsDelta());
        assertEquals(1, resp.getCurrentStreak());

        ArgumentCaptor<BadHabitLog> captor = ArgumentCaptor.forClass(BadHabitLog.class);
        verify(badHabitLogMapper).insert(captor.capture());
        assertEquals(0, captor.getValue().getOccurrenceCount());
        assertNull(captor.getValue().getOccurrenceTimes());
        verify(checkinService).checkin(eq("u1"), any(CheckinRequest.class));
    }

    @Test
    void saveLog_relapse_updatesLogAndCancelsCheckin() {
        LocalDate date = LocalDate.now();
        when(habitMapper.selectById("h1")).thenReturn(habit("BAD"));

        BadHabitLog existing = new BadHabitLog();
        existing.setId("log1");
        existing.setHabitId("h1");
        existing.setLogDate(date);
        existing.setOccurrenceCount(1);
        when(badHabitLogMapper.selectOne(any(LambdaQueryWrapper.class))).thenReturn(existing);

        Checkin checkin = new Checkin();
        checkin.setId("c1");
        checkin.setHabitId("h1");
        checkin.setCheckDate(date);
        when(checkinService.getByHabitAndDate("h1", date)).thenReturn(checkin);
        when(streakService.getByHabitId("h1")).thenReturn(streak(0, 3));

        BadHabitLogRequest req = new BadHabitLogRequest();
        req.setLogDate(date);
        req.setCount(2);
        req.setTimes(List.of("22:10", "14:30"));
        req.setNote(" 加班后 ");

        BadHabitLogResponse resp = service.saveLog("u1", "h1", req);

        assertFalse(resp.getChecked());
        assertEquals(2, resp.getCount());
        assertEquals(List.of("14:30", "22:10"), resp.getTimes());
        assertEquals("加班后", resp.getNote());
        assertEquals(-10, resp.getPointsDelta());
        assertEquals(0, resp.getCurrentStreak());
        assertEquals(3, resp.getLongestStreak());

        verify(badHabitLogMapper).updateById(existing);
        verify(badHabitLogMapper, never()).insert(any(BadHabitLog.class));
        assertEquals("14:30,22:10", existing.getOccurrenceTimes());
        verify(checkinService).cancelCheckin("u1", "c1");
        verify(checkinService, never()).checkin(any(), any());
    }

    @Test
    void saveLog_tooManyTimes_throws() {
        when(habitMapper.selectById("h1")).thenReturn(habit("BAD"));
        BadHabitLogRequest req = new BadHabitLogRequest();
        req.setCount(1);
        req.setTimes(List.of("14:30", "22:10"));

        BusinessException ex = assertThrows(BusinessException.class, () -> service.saveLog("u1", "h1", req));
        assertEquals(3005, ex.getCode());
        verify(badHabitLogMapper, never()).insert(any(BadHabitLog.class));
    }

    @Test
    void saveLog_invalidTimeFormat_throws() {
        when(habitMapper.selectById("h1")).thenReturn(habit("BAD"));
        BadHabitLogRequest req = new BadHabitLogRequest();
        req.setCount(1);
        req.setTimes(List.of("25:00"));

        BusinessException ex = assertThrows(BusinessException.class, () -> service.saveLog("u1", "h1", req));
        assertEquals(3005, ex.getCode());
    }

    @Test
    void saveLog_goodHabit_throws() {
        when(habitMapper.selectById("h1")).thenReturn(habit("GOOD"));
        BadHabitLogRequest req = new BadHabitLogRequest();
        req.setCount(0);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.saveLog("u1", "h1", req));
        assertEquals(3004, ex.getCode());
    }

    @Test
    void getTrend_zeroFillsMissingDaysAndComparesPrevWindow() {
        LocalDate today = LocalDate.now();
        when(habitMapper.selectById("h1")).thenReturn(habit("BAD"));

        BadHabitLog d0 = new BadHabitLog();
        d0.setHabitId("h1");
        d0.setLogDate(today);
        d0.setOccurrenceCount(2);
        d0.setOccurrenceTimes("08:15,20:40");
        d0.setNote("压力大");

        BadHabitLog d2 = new BadHabitLog();
        d2.setHabitId("h1");
        d2.setLogDate(today.minusDays(2));
        d2.setOccurrenceCount(0);

        BadHabitLog prev = new BadHabitLog();
        prev.setHabitId("h1");
        prev.setLogDate(today.minusDays(4));
        prev.setOccurrenceCount(4);

        when(badHabitLogMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of(d0, d2, prev));

        BadHabitTrendDTO trend = service.getTrend("u1", "h1", 3);

        assertEquals(3, trend.getDays());
        assertEquals(3, trend.getDaily().size());
        assertEquals(today.minusDays(2), trend.getDaily().get(0).getDate());
        assertEquals(0, trend.getDaily().get(0).getCount());
        assertTrue(trend.getDaily().get(0).getRecorded());
        assertEquals(0, trend.getDaily().get(1).getCount());
        assertFalse(trend.getDaily().get(1).getRecorded());
        assertEquals(2, trend.getDaily().get(2).getCount());
        assertEquals(List.of("08:15", "20:40"), trend.getDaily().get(2).getTimes());
        assertEquals("压力大", trend.getDaily().get(2).getNote());

        assertEquals(2, trend.getTotalCount());
        assertEquals(0.7, trend.getAvgPerDay());
        assertEquals(2, trend.getCleanDays());
        assertEquals(2, trend.getRecordedDays());
        assertEquals(2, trend.getMaxCount());
        assertEquals(4, trend.getPrevTotalCount());
    }

    @Test
    void getTrend_goodHabit_throws() {
        when(habitMapper.selectById("h1")).thenReturn(habit("GOOD"));
        BusinessException ex = assertThrows(BusinessException.class, () -> service.getTrend("u1", "h1", 7));
        assertEquals(3004, ex.getCode());
    }
}
