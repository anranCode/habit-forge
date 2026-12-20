package com.habitforge.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.habitforge.common.exception.BusinessException;
import com.habitforge.modules.badhabit.entity.BadHabitLog;
import com.habitforge.modules.badhabit.mapper.BadHabitLogMapper;
import com.habitforge.modules.checkin.entity.Checkin;
import com.habitforge.modules.checkin.mapper.CheckinMapper;
import com.habitforge.modules.streak.entity.Streak;
import com.habitforge.modules.habit.dto.HabitCreateDTO;
import com.habitforge.modules.habit.dto.HabitResponseDTO;
import com.habitforge.modules.habit.dto.HabitVariantDTO;
import com.habitforge.modules.habit.entity.Habit;
import com.habitforge.modules.habit.entity.HabitVariant;
import com.habitforge.modules.habit.mapper.HabitMapper;
import com.habitforge.modules.habit.mapper.HabitVariantMapper;
import com.habitforge.modules.habit.service.impl.HabitServiceImpl;
import com.habitforge.modules.pomodoro.entity.PomodoroSession;
import com.habitforge.modules.pomodoro.mapper.PomodoroSessionMapper;
import com.habitforge.modules.streak.mapper.StreakMapper;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * 习惯创建：完成版本拆分与番茄开关的规则校验
 */
@ExtendWith(MockitoExtension.class)
class HabitServiceImplTest {

    @Mock
    private HabitMapper habitMapper;
    @Mock
    private StreakMapper streakMapper;
    @Mock
    private CheckinMapper checkinMapper;
    @Mock
    private HabitVariantMapper habitVariantMapper;
    @Mock
    private BadHabitLogMapper badHabitLogMapper;
    @Mock
    private PomodoroSessionMapper pomodoroSessionMapper;

    @InjectMocks
    private HabitServiceImpl service;

    /**
     * 纯 Mockito 单测不会启动 MyBatis-Plus，服务里的 LambdaQueryWrapper 解析列名需要实体元数据缓存。
     * 这里手动注册一次表信息，避免 "can not find lambda cache for this entity"。
     */
    @BeforeAll
    static void initTableInfo() {
        MapperBuilderAssistant assistant = new MapperBuilderAssistant(new MybatisConfiguration(), "");
        TableInfoHelper.initTableInfo(assistant, Habit.class);
        TableInfoHelper.initTableInfo(assistant, HabitVariant.class);
        TableInfoHelper.initTableInfo(assistant, Checkin.class);
        TableInfoHelper.initTableInfo(assistant, Streak.class);
        TableInfoHelper.initTableInfo(assistant, BadHabitLog.class);
        TableInfoHelper.initTableInfo(assistant, PomodoroSession.class);
    }

    private HabitVariantDTO variant(String name, String desc, Integer minutes) {
        HabitVariantDTO v = new HabitVariantDTO();
        v.setName(name);
        v.setDescription(desc);
        v.setDurationMinutes(minutes);
        return v;
    }

    @Test
    void create_learningHabitWithVariantsAndPomodoro() {
        HabitCreateDTO dto = new HabitCreateDTO();
        dto.setName("腹肌训练");
        dto.setCategory("LEARNING");
        dto.setHabitType("GOOD");
        dto.setFrequencyType("DAILY");
        dto.setVariants(List.of(
                variant("完整训练", "全套 8 个动作", 20),
                variant("两分钟简化训练", "只做平板支撑", 2)));
        dto.setPomodoroEnabled(true);

        when(habitVariantMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of());
        when(streakMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of());
        when(checkinMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of());
        when(pomodoroSessionMapper.countCompletedByHabit(any())).thenReturn(List.of());
        when(pomodoroSessionMapper.countCompletedByHabitBetween(any(), any(), any())).thenReturn(List.of());
        when(pomodoroSessionMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of());

        HabitResponseDTO resp = service.create("u1", dto);

        ArgumentCaptor<Habit> habitCaptor = ArgumentCaptor.forClass(Habit.class);
        verify(habitMapper).insert(habitCaptor.capture());
        Habit saved = habitCaptor.getValue();
        assertEquals("GOOD", saved.getHabitType());
        assertEquals(1, saved.getPomodoroEnabled());
        assertEquals(25, saved.getPomodoroMinutes()); // 缺省 25 分钟

        ArgumentCaptor<HabitVariant> variantCaptor = ArgumentCaptor.forClass(HabitVariant.class);
        verify(habitVariantMapper, times(2)).insert(variantCaptor.capture());
        assertEquals("完整训练", variantCaptor.getAllValues().get(0).getName());
        assertEquals(0, variantCaptor.getAllValues().get(0).getSortOrder());
        assertEquals("两分钟简化训练", variantCaptor.getAllValues().get(1).getName());
        assertEquals(1, variantCaptor.getAllValues().get(1).getSortOrder());

        assertTrue(resp.getPomodoroEnabled());
        assertEquals(25, resp.getPomodoroMinutes());
    }

    @Test
    void create_pomodoroOnNonLearningCategory_throws() {
        HabitCreateDTO dto = new HabitCreateDTO();
        dto.setName("每天喝水");
        dto.setCategory("HEALTH");
        dto.setPomodoroEnabled(true);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.create("u1", dto));
        assertEquals(400, ex.getCode());
        assertTrue(ex.getMessage().contains("学习类"));
        verify(habitMapper, never()).insert(any(Habit.class));
    }

    @Test
    void create_badHabitWithVariants_throws() {
        HabitCreateDTO dto = new HabitCreateDTO();
        dto.setName("少刷短视频");
        dto.setCategory("LIFE");
        dto.setHabitType("BAD");
        dto.setVariants(List.of(variant("完整训练", null, null)));

        BusinessException ex = assertThrows(BusinessException.class, () -> service.create("u1", dto));
        assertTrue(ex.getMessage().contains("戒断习惯"));
        verify(habitMapper, never()).insert(any(Habit.class));
    }

    @Test
    void create_duplicateVariantNames_throws() {
        HabitCreateDTO dto = new HabitCreateDTO();
        dto.setName("腹肌训练");
        dto.setCategory("HEALTH");
        dto.setVariants(List.of(variant("简化版", null, null), variant("简化版", null, null)));

        BusinessException ex = assertThrows(BusinessException.class, () -> service.create("u1", dto));
        assertTrue(ex.getMessage().contains("重复"));
    }

    @Test
    void create_badHabit_defaultsToGoodOff() {
        HabitCreateDTO dto = new HabitCreateDTO();
        dto.setName("不喝含糖饮料");
        dto.setCategory("HEALTH");
        dto.setHabitType("BAD");
        dto.setFrequencyType("DAILY");

        when(habitVariantMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of());
        when(streakMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of());
        when(checkinMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of());
        when(badHabitLogMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of());

        HabitResponseDTO resp = service.create("u1", dto);

        assertEquals("BAD", resp.getHabitType());
        assertFalse(resp.getPomodoroEnabled());
        assertEquals(25, resp.getPomodoroMinutes());
        ArgumentCaptor<Habit> captor = ArgumentCaptor.forClass(Habit.class);
        verify(habitMapper).insert(captor.capture());
        assertEquals(25, captor.getValue().getPomodoroMinutes());
        assertEquals(0, captor.getValue().getPomodoroEnabled());
        verify(habitVariantMapper, never()).insert(any(HabitVariant.class));
    }
}
