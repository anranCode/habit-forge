package com.habitforge.modules.badhabit.service;

import com.habitforge.modules.badhabit.dto.BadHabitLogRequest;
import com.habitforge.modules.badhabit.dto.BadHabitLogResponse;
import com.habitforge.modules.badhabit.dto.BadHabitTrendDTO;

public interface BadHabitService {

    /** 保存某天（默认今天）的出现次数与发生时间；0 次自动计为忍住并同步打卡，>0 自动撤销当日打卡 */
    BadHabitLogResponse saveLog(String userId, String habitId, BadHabitLogRequest request);

    /** 近 N 天出现趋势（含零填充、摘要与上一周期对比） */
    BadHabitTrendDTO getTrend(String userId, String habitId, Integer days);
}
