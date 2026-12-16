package com.habitforge.modules.badhabit.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.habitforge.modules.badhabit.entity.BadHabitLog;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface BadHabitLogMapper extends BaseMapper<BadHabitLog> {
}
