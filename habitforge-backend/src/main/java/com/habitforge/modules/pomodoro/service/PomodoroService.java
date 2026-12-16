package com.habitforge.modules.pomodoro.service;

import com.habitforge.modules.pomodoro.dto.PomodoroSessionDTO;
import com.habitforge.modules.pomodoro.dto.PomodoroStartRequest;
import com.habitforge.modules.pomodoro.dto.PomodoroStatsDTO;

public interface PomodoroService {

    /** 开始一个番茄（同一用户其它未完成的 RUNNING 会被放弃，已到点的自动记为完成） */
    PomodoroSessionDTO start(String userId, PomodoroStartRequest request);

    /** 当前进行中的番茄；已到点未完成的会自动结算为完成并返回 null */
    PomodoroSessionDTO getActive(String userId);

    /** 完成番茄：服务端校验确实已到时长才计为完成 */
    PomodoroStatsDTO complete(String userId, String sessionId);

    /** 放弃进行中的番茄 */
    PomodoroStatsDTO abandon(String userId, String sessionId);

    /** 按习惯统计今日/累计完成番茄数与累计分钟数 */
    PomodoroStatsDTO stats(String userId, String habitId);
}
