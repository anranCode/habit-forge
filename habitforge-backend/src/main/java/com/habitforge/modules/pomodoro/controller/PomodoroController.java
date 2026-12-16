package com.habitforge.modules.pomodoro.controller;

import com.habitforge.common.result.Result;
import com.habitforge.common.util.SecurityUtils;
import com.habitforge.modules.pomodoro.dto.PomodoroSessionDTO;
import com.habitforge.modules.pomodoro.dto.PomodoroStartRequest;
import com.habitforge.modules.pomodoro.dto.PomodoroStatsDTO;
import com.habitforge.modules.pomodoro.service.PomodoroService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/pomodoros")
@RequiredArgsConstructor
public class PomodoroController {

    private final PomodoroService pomodoroService;

    /** 开始番茄（默认时长取习惯设置，未设置时 25 分钟） */
    @PostMapping("/start")
    public Result<PomodoroSessionDTO> start(@Valid @RequestBody PomodoroStartRequest request) {
        return Result.success(pomodoroService.start(SecurityUtils.getCurrentUserId(), request), "番茄计时开始");
    }

    /** 当前进行中的番茄（无则 data 为 null） */
    @GetMapping("/active")
    public Result<PomodoroSessionDTO> active() {
        return Result.success(pomodoroService.getActive(SecurityUtils.getCurrentUserId()));
    }

    /** 到点完成番茄，返回该习惯最新的完成统计 */
    @PostMapping("/{id}/complete")
    public Result<PomodoroStatsDTO> complete(@PathVariable String id) {
        return Result.success(pomodoroService.complete(SecurityUtils.getCurrentUserId(), id), "番茄完成！");
    }

    /** 放弃进行中的番茄 */
    @PostMapping("/{id}/abandon")
    public Result<PomodoroStatsDTO> abandon(@PathVariable String id) {
        return Result.success(pomodoroService.abandon(SecurityUtils.getCurrentUserId(), id), "已放弃本次番茄");
    }

    /** 按习惯统计今日/累计完成番茄 */
    @GetMapping("/stats")
    public Result<PomodoroStatsDTO> stats(@RequestParam String habitId) {
        return Result.success(pomodoroService.stats(SecurityUtils.getCurrentUserId(), habitId));
    }
}
