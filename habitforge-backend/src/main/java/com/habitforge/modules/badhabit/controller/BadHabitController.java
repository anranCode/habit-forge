package com.habitforge.modules.badhabit.controller;

import com.habitforge.common.result.Result;
import com.habitforge.common.util.SecurityUtils;
import com.habitforge.modules.badhabit.dto.BadHabitLogRequest;
import com.habitforge.modules.badhabit.dto.BadHabitLogResponse;
import com.habitforge.modules.badhabit.dto.BadHabitTrendDTO;
import com.habitforge.modules.badhabit.service.BadHabitService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/habits/{habitId}/bad-logs")
@RequiredArgsConstructor
public class BadHabitController {

    private final BadHabitService badHabitService;

    /** 保存某天的出现次数与发生时间（0 次 = 忍住了，自动计入打卡） */
    @PutMapping
    public Result<BadHabitLogResponse> save(@PathVariable String habitId,
                                            @Valid @RequestBody BadHabitLogRequest request) {
        BadHabitLogResponse resp = badHabitService.saveLog(SecurityUtils.getCurrentUserId(), habitId, request);
        return Result.success(resp, Boolean.TRUE.equals(resp.getChecked()) ? "已记录：今天忍住了" : "已保存今日记录");
    }

    /** 近 N 天出现趋势（默认 30 天，最多 90 天） */
    @GetMapping("/trend")
    public Result<BadHabitTrendDTO> trend(@PathVariable String habitId,
                                          @RequestParam(required = false) Integer days) {
        return Result.success(badHabitService.getTrend(SecurityUtils.getCurrentUserId(), habitId, days));
    }
}
