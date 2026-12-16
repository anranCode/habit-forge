package com.habitforge.common.constant;

/**
 * 全局常量
 */
public final class AppConstant {

    private AppConstant() {
    }

    /** 每次打卡获得积分 */
    public static final int POINTS_PER_CHECKIN = 10;

    /** 章节首次完成（非DONE→DONE）获得积分 */
    public static final int POINTS_PER_CHAPTER_DONE = 20;

    /** 每日复习达标获得积分（当日累计复习满 REVIEW_REWARD_MIN_CARDS 张奖励一次） */
    public static final int POINTS_PER_DAILY_REVIEW = 10;

    /** 触发每日复习积分奖励的最小当日复习张数 */
    public static final int REVIEW_REWARD_MIN_CARDS = 5;

    /** 错题连对该次数自动标记掌握（mastered=1） */
    public static final int WRONG_MASTER_STREAK = 2;

    /** 到期复习队列默认上限 */
    public static final int REVIEW_QUEUE_DEFAULT_LIMIT = 50;

    /** 单段学习计时上限（分钟）: 12 小时, 防挂机把一条记录撑成整天 */
    public static final int STUDY_SESSION_MAX_MINUTES = 12 * 60;

    /** 学习计时写入限流：同一用户每分钟最多 30 次（开始/结束/补录共用, 正常人远够） */
    public static final int STUDY_SESSION_RATE_LIMIT = 30;

    /** 学习时长按日聚合查询区间上限（天） */
    public static final int STUDY_TIME_MAX_RANGE_DAYS = 366;

    // ================= 习惯增强：完成版本 / 戒断记录 / 番茄计时 =================

    /** 单个习惯最多可设置的完成版本/子任务数 */
    public static final int HABIT_VARIANT_MAX = 8;

    /** 番茄默认时长（分钟） */
    public static final int POMODORO_DEFAULT_MINUTES = 25;

    /** 番茄自定义时长上限（分钟） */
    public static final int POMODORO_MAX_MINUTES = 180;

    /** 番茄完成判定容差（秒）：客户端到点发起完成请求，容忍极小的时钟/网络偏差 */
    public static final int POMODORO_COMPLETE_TOLERANCE_SECONDS = 2;

    /** 戒断习惯单日出现次数上限 */
    public static final int BAD_HABIT_MAX_COUNT = 99;

    /** 戒断趋势默认统计天数 */
    public static final int BAD_HABIT_TREND_DEFAULT_DAYS = 30;

    /** 戒断趋势最多查询天数 */
    public static final int BAD_HABIT_TREND_MAX_DAYS = 90;

    // ================= P2 手机节制 =================

    /** 用户未设置上限时的每日娱乐时长上限（分钟） */
    public static final int FOCUS_DEFAULT_LIMIT_MINUTES = 60;

    /** 单日娱乐时长录入上限（分钟, 24 小时） */
    public static final int FOCUS_ENTERTAINMENT_MAX_MINUTES = 24 * 60;

    /** 单日拿起手机次数上限（防手滑输入天文数字） */
    public static final int FOCUS_PICKUPS_MAX = 1000;

    /** 节制达标（当日娱乐时长不超上限）奖励积分; 从不达标改回达标同样发, 反向扣 */
    public static final int POINTS_PER_FOCUS_COMPLIANT = 10;

    /** 注意力写入限流：同一用户每分钟最多 30 次 */
    public static final int FOCUS_RATE_LIMIT = 30;

    /** 注意力趋势查询区间上限（天） */
    public static final int FOCUS_MAX_RANGE_DAYS = 366;

    /** 环境设计清单条数上限（每用户） */
    public static final int ENV_SETTING_MAX = 50;

    /** 问责契约条数上限（每用户） */
    public static final int CONTRACT_MAX = 20;

    /** 等级阈值：每满 100 分升 1 级 */
    public static final int POINTS_PER_LEVEL = 100;

    /** 里程碑天数 */
    public static final int[] MILESTONE_DAYS = {7, 30, 100};

    /** 里程碑额外积分（与 MILESTONE_DAYS 一一对应） */
    public static final int[] MILESTONE_POINTS = {50, 200, 500};

    /** 里程碑成就名称模板 */
    public static final String MILESTONE_ACHIEVEMENT_NAME = "连续打卡%d天";

    /** 打卡限流：同一用户每秒最多 5 次（允许多习惯连打，防脚本刷数据） */
    public static final int CHECKIN_RATE_LIMIT = 5;

    /** 日记创建限流：同一用户每秒最多 5 次 */
    public static final int JOURNAL_RATE_LIMIT = 5;

    /** 图片上传限流：同一用户每分钟最多 10 张 */
    public static final int UPLOAD_RATE_LIMIT = 10;

    /** 单张图片大小上限（5MB） */
    public static final long IMAGE_MAX_SIZE = 5L * 1024 * 1024;

    /** 允许上传的图片 MIME 类型 */
    public static final java.util.Set<String> IMAGE_CONTENT_TYPES =
            java.util.Set.of("image/jpeg", "image/png", "image/webp", "image/gif");

    /**
     * 日记图片对外路径前缀：nginx 与 vite 都把 /images/ 反代到 MinIO 桶路径。
     * 桶是私有的，所以这个前缀后面必须跟预签名查询串才取得到图。
     */
    public static final String IMAGE_URL_PREFIX = "/images/";

    /**
     * 图片预签名 URL 有效期（秒）。够一次浏览 + 放大预览；
     * 过期后图片会 403，重新拉一次详情即可换到新签名。
     */
    public static final int IMAGE_PRESIGN_TTL_SECONDS = 30 * 60;

    /**
     * journals.deleted_at 的「未删除」哨兵值。
     *
     * 不能用 NULL：MySQL 唯一索引不对 NULL 去重，若活跃行的 deleted_at 为 NULL，
     * uk_user_date_alive(user_id, journal_date, deleted_at) 就允许同一天插入任意多行，
     * 「一天一篇」静默失效 —— 而 create() 是靠 DuplicateKeyException 返回 4002 的。
     */
    public static final java.time.LocalDateTime JOURNAL_ALIVE =
            java.time.LocalDateTime.of(1970, 1, 1, 0, 0);

    /**
     * 日记日期允许的「未来」容差（天）。
     *
     * 服务端按 TZ=Asia/Shanghai 算今天，客户端按设备时区算今天。用户在新西兰（UTC+13）
     * 写日记时，他的「今天」比服务端早一天，零容差会被 4003 直接打回。
     */
    public static final int JOURNAL_FUTURE_TOLERANCE_DAYS = 1;
}
