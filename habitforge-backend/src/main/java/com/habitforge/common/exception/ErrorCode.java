package com.habitforge.common.exception;

import lombok.Getter;

/**
 * 业务错误码
 */
@Getter
public enum ErrorCode {

    // 通用
    SUCCESS(200, "success"),
    BAD_REQUEST(400, "请求参数错误"),
    UNAUTHORIZED(401, "未登录或登录已过期"),
    FORBIDDEN(403, "无权访问该资源"),
    NOT_FOUND(404, "资源不存在"),
    TOO_MANY_REQUESTS(429, "操作过于频繁，请稍后再试"),
    INTERNAL_ERROR(500, "服务器内部错误"),

    // 认证 1xxx
    USER_NOT_FOUND(1001, "用户不存在"),
    PASSWORD_WRONG(1002, "用户名或密码错误"),
    USERNAME_EXISTS(1003, "用户名已被占用"),
    EMAIL_EXISTS(1004, "邮箱已被注册"),
    TOKEN_INVALID(1005, "登录已过期，请重新登录"),

    // 习惯 2xxx
    HABIT_NOT_FOUND(2001, "习惯不存在"),
    HABIT_ARCHIVED(2002, "习惯已归档，无法操作"),
    HABIT_VARIANT_NOT_FOUND(2003, "完成版本不存在"),
    HABIT_VARIANT_REQUIRED(2004, "请选择要完成的版本"),
    HABIT_TYPE_IMMUTABLE(2005, "习惯类型创建后不可修改"),

    // 打卡 3xxx
    CHECKIN_DUPLICATE(3001, "该习惯今天已经打过卡啦"),
    CHECKIN_NOT_FOUND(3002, "打卡记录不存在"),
    CHECKIN_DATE_INVALID(3003, "打卡日期无效（不能是未来的日子）"),
    BAD_HABIT_REQUIRED(3004, "仅戒断类习惯支持每日出现记录"),
    BAD_HABIT_TIMES_INVALID(3005, "发生时间格式不正确或数量超过出现次数"),

    // 番茄计时 6xxx
    POMODORO_NOT_ENABLED(6001, "该习惯未开启番茄计时器"),
    POMODORO_SESSION_NOT_FOUND(6002, "番茄计时记录不存在"),
    POMODORO_NOT_FINISHED(6003, "番茄计时尚未结束"),
    POMODORO_NOT_RUNNING(6004, "番茄计时已结束或已放弃"),

    // 日记 4xxx
    JOURNAL_NOT_FOUND(4001, "日记不存在"),
    JOURNAL_DUPLICATE(4002, "这一天已经写过日记啦"),
    JOURNAL_DATE_INVALID(4003, "日记日期无效（不能是未来的日子）"),
    IMAGE_NOT_FOUND(4004, "图片不存在"),
    IMAGE_TYPE_INVALID(4005, "仅支持 jpeg/png/webp/gif 图片"),
    IMAGE_SIZE_EXCEEDED(4006, "图片大小不能超过 5MB"),
    STORAGE_ERROR(4007, "图片存储失败，请稍后再试"),

    // 习惯心得 5xxx
    REFLECTION_NOT_FOUND(5001, "心得不存在"),
    REFLECTION_DUPLICATE(5002, "这条心得已经记录过啦");

    private final int code;
    private final String message;

    ErrorCode(int code, String message) {
        this.code = code;
        this.message = message;
    }
}
