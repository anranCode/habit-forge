package com.habitforge.modules.journal.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.habitforge.common.constant.AppConstant;
import com.habitforge.common.exception.BusinessException;
import com.habitforge.common.exception.ErrorCode;
import com.habitforge.common.util.RedisUtil;
import com.habitforge.modules.checkin.service.CheckinService;
import com.habitforge.modules.habit.entity.Habit;
import com.habitforge.modules.habit.mapper.HabitMapper;
import com.habitforge.modules.journal.dto.JournalCreateRequest;
import com.habitforge.modules.journal.dto.JournalDetailResponse;
import com.habitforge.modules.journal.dto.JournalSummaryResponse;
import com.habitforge.modules.journal.dto.JournalUpdateRequest;
import com.habitforge.modules.journal.entity.Journal;
import com.habitforge.modules.journal.entity.JournalHabit;
import com.habitforge.modules.journal.entity.JournalImage;
import com.habitforge.modules.journal.mapper.JournalHabitMapper;
import com.habitforge.modules.journal.mapper.JournalImageMapper;
import com.habitforge.modules.journal.mapper.JournalMapper;
import com.habitforge.modules.journal.service.JournalService;
import com.habitforge.modules.storage.service.StorageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.URI;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class JournalServiceImpl implements JournalService {

    private static final DateTimeFormatter PATH_FMT = DateTimeFormatter.ofPattern("yyyy/MM/dd");

    private final JournalMapper journalMapper;
    private final JournalHabitMapper journalHabitMapper;
    private final JournalImageMapper journalImageMapper;
    private final HabitMapper habitMapper;
    private final CheckinService checkinService;
    private final StorageService storageService;
    private final RedisUtil redisUtil;

    // ================= 创建 / 查询 =================

    @Override
    @Transactional(rollbackFor = Exception.class)
    public JournalDetailResponse create(String userId, JournalCreateRequest request) {
        // 简单限流：Redis 异常时放行（fail-open）
        try {
            if (!redisUtil.tryAcquire("journal:" + userId, AppConstant.JOURNAL_RATE_LIMIT, Duration.ofSeconds(1))) {
                throw new BusinessException(ErrorCode.TOO_MANY_REQUESTS);
            }
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.warn("限流组件不可用，放行: {}", e.getMessage());
        }

        LocalDate date = request.getJournalDate() != null ? request.getJournalDate() : LocalDate.now();
        // 容差 1 天：日期由客户端按设备时区算，服务端按 Asia/Shanghai 算。
        // 用户在 UTC+13（如新西兰）写日记时他的「今天」领先服务端一天，零容差会直接 4003。
        if (date.isAfter(LocalDate.now().plusDays(AppConstant.JOURNAL_FUTURE_TOLERANCE_DAYS))) {
            throw new BusinessException(ErrorCode.JOURNAL_DATE_INVALID);
        }

        Journal journal = new Journal();
        journal.setUserId(userId);
        journal.setJournalDate(date);
        journal.setTitle(blankToNull(request.getTitle()));
        journal.setMood(zeroToNull(request.getMood()));
        journal.setContent(blankToNull(request.getContent()));
        journal.setDeletedAt(AppConstant.JOURNAL_ALIVE);
        try {
            journalMapper.insert(journal);
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.JOURNAL_DUPLICATE);
        }

        // 关联习惯：null = 自动播种当日已打卡习惯；空列表 = 不关联
        List<String> habitIds = request.getHabitIds() != null
                ? request.getHabitIds()
                : checkinService.listCheckedHabitIds(userId, date);
        for (String habitId : habitIds) {
            linkHabitInternal(userId, journal.getId(), habitId);
        }

        log.info("日记创建成功 user={}, date={}", userId, date);
        return getDetail(userId, journal.getId());
    }

    @Override
    public JournalDetailResponse getToday(String userId, LocalDate date) {
        LocalDate day = date != null ? date : LocalDate.now();
        Journal journal = journalMapper.selectOne(new LambdaQueryWrapper<Journal>()
                .eq(Journal::getUserId, userId)
                .eq(Journal::getJournalDate, day)
                .eq(Journal::getDeletedAt, AppConstant.JOURNAL_ALIVE)
                .last("LIMIT 1"));
        return journal == null ? null : buildDetail(journal);
    }

    @Override
    public List<JournalSummaryResponse> listByRange(String userId, LocalDate from, LocalDate to) {
        if (from.isAfter(to)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "开始日期不能晚于结束日期");
        }
        if (Duration.between(from.atStartOfDay(), to.atStartOfDay()).toDays() > 366) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "查询区间最长 366 天");
        }
        List<Journal> journals = journalMapper.selectList(new LambdaQueryWrapper<Journal>()
                .eq(Journal::getUserId, userId)
                .eq(Journal::getDeletedAt, AppConstant.JOURNAL_ALIVE)
                .between(Journal::getJournalDate, from, to)
                .orderByDesc(Journal::getJournalDate));
        return buildSummaries(journals);
    }

    @Override
    public JournalDetailResponse getDetail(String userId, String id) {
        return buildDetail(getOwned(userId, id));
    }

    @Override
    public List<Journal> listRecentWithContent(String userId, int days) {
        if (days <= 0) {
            return List.of();
        }
        // AI 上下文只读: 近 N 个自然日含正文, journalDate 倒序
        return journalMapper.selectList(new LambdaQueryWrapper<Journal>()
                .eq(Journal::getUserId, userId)
                .eq(Journal::getDeletedAt, AppConstant.JOURNAL_ALIVE)
                .ge(Journal::getJournalDate, LocalDate.now().minusDays(days - 1L))
                .orderByDesc(Journal::getJournalDate));
    }

    @Override
    public List<Journal> listByRangeWithContent(String userId, LocalDate from, LocalDate to) {
        if (from == null || to == null || from.isAfter(to)) {
            return List.of();
        }
        // 周报上下文只读: 落在统计区间内的日记, journalDate 升序（叙事顺序）
        return journalMapper.selectList(new LambdaQueryWrapper<Journal>()
                .eq(Journal::getUserId, userId)
                .eq(Journal::getDeletedAt, AppConstant.JOURNAL_ALIVE)
                .between(Journal::getJournalDate, from, to)
                .orderByAsc(Journal::getJournalDate));
    }

    // ================= 更新 / 删除 =================

    @Override
    public JournalDetailResponse update(String userId, String id, JournalUpdateRequest request) {
        Journal journal = getOwned(userId, id);

        // 用 LambdaUpdateWrapper 而不是 updateById：MyBatis-Plus 的非空更新策略会跳过 null 字段，
        // 那样「把正文清空」这个正常操作永远写不进库。这里显式 set，null 就是要写的值。
        LambdaUpdateWrapper<Journal> update = new LambdaUpdateWrapper<Journal>()
                .eq(Journal::getId, journal.getId())
                .eq(Journal::getUserId, userId);
        boolean changed = false;

        if (request.getJournalDate() != null) {
            LocalDate target = request.getJournalDate();
            if (target.isAfter(LocalDate.now().plusDays(AppConstant.JOURNAL_FUTURE_TOLERANCE_DAYS))) {
                throw new BusinessException(ErrorCode.JOURNAL_DATE_INVALID);
            }
            update.set(Journal::getJournalDate, target);
            changed = true;
        }
        if (request.getTitle() != null) {
            update.set(Journal::getTitle, blankToNull(request.getTitle()));
            changed = true;
        }
        if (request.getMood() != null) {
            update.set(Journal::getMood, zeroToNull(request.getMood()));
            changed = true;
        }
        if (request.getContent() != null) {
            update.set(Journal::getContent, blankToNull(request.getContent()));
            changed = true;
        }
        if (!changed) {
            return buildDetail(journal);
        }
        try {
            journalMapper.update(null, update);
        } catch (DuplicateKeyException e) {
            // 改日期撞上了那一天已有的活跃日记
            throw new BusinessException(ErrorCode.JOURNAL_DUPLICATE);
        }
        // 回读：set 过的字段在实体上还是旧值，直接 buildDetail(journal) 会返回修改前的内容
        return buildDetail(journalMapper.selectById(journal.getId()));
    }

    @Override
    public void delete(String userId, String id) {
        Journal journal = getOwned(userId, id);
        // 软删：子表行与 MinIO 对象一律保留，restore 才能原样恢复。
        // 日记是十年尺度的数据，误删不该不可逆；真要清理另做归档任务。
        journalMapper.update(null, new LambdaUpdateWrapper<Journal>()
                .eq(Journal::getId, journal.getId())
                .eq(Journal::getUserId, userId)
                .eq(Journal::getDeletedAt, AppConstant.JOURNAL_ALIVE)
                .set(Journal::getDeletedAt, LocalDateTime.now()));
        log.info("日记软删除 user={}, journalId={}", userId, id);
    }

    @Override
    public JournalDetailResponse restore(String userId, String id) {
        Journal journal = journalMapper.selectById(id);
        if (journal == null || !journal.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.JOURNAL_NOT_FOUND);
        }
        if (AppConstant.JOURNAL_ALIVE.equals(journal.getDeletedAt())) {
            return buildDetail(journal); // 本来就是活跃状态，幂等
        }
        try {
            journalMapper.update(null, new LambdaUpdateWrapper<Journal>()
                    .eq(Journal::getId, journal.getId())
                    .eq(Journal::getUserId, userId)
                    .set(Journal::getDeletedAt, AppConstant.JOURNAL_ALIVE));
        } catch (DuplicateKeyException e) {
            // 那一天之后又另写了一篇活跃日记，恢复会变成一天两篇
            throw new BusinessException(ErrorCode.JOURNAL_DUPLICATE);
        }
        log.info("日记已恢复 user={}, journalId={}", userId, id);
        return buildDetail(journalMapper.selectById(id));
    }

    // ================= 习惯关联 =================

    @Override
    @Transactional(rollbackFor = Exception.class)
    public JournalDetailResponse addHabit(String userId, String journalId, String habitId) {
        Journal journal = getOwned(userId, journalId);
        linkHabitInternal(userId, journal.getId(), habitId);
        return buildDetail(journal);
    }

    @Override
    public void removeHabit(String userId, String journalId, String habitId) {
        getOwned(userId, journalId);
        journalHabitMapper.delete(new LambdaQueryWrapper<JournalHabit>()
                .eq(JournalHabit::getJournalId, journalId)
                .eq(JournalHabit::getHabitId, habitId));
    }

    @Override
    public List<JournalSummaryResponse> listByHabit(String userId, String habitId) {
        Habit habit = habitMapper.selectById(habitId);
        if (habit == null || !habit.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.HABIT_NOT_FOUND);
        }
        List<String> journalIds = journalHabitMapper.selectList(new LambdaQueryWrapper<JournalHabit>()
                        .eq(JournalHabit::getHabitId, habitId)
                        .select(JournalHabit::getJournalId))
                .stream().map(JournalHabit::getJournalId).toList();
        if (journalIds.isEmpty()) {
            return List.of();
        }
        List<Journal> journals = journalMapper.selectList(new LambdaQueryWrapper<Journal>()
                .in(Journal::getId, journalIds)
                // journal_habits 的行不随日记软删而消失，这里必须自己滤掉已删的
                .eq(Journal::getDeletedAt, AppConstant.JOURNAL_ALIVE)
                .orderByDesc(Journal::getJournalDate));
        return buildSummaries(journals);
    }

    // ================= 图片 =================

    @Override
    public JournalDetailResponse.ImageInfo uploadImage(String userId, String journalId, MultipartFile file) {
        try {
            if (!redisUtil.tryAcquire("upload:" + userId, AppConstant.UPLOAD_RATE_LIMIT, Duration.ofMinutes(1))) {
                throw new BusinessException(ErrorCode.TOO_MANY_REQUESTS);
            }
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.warn("限流组件不可用，放行: {}", e.getMessage());
        }

        Journal journal = getOwned(userId, journalId);

        if (file == null || file.isEmpty()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "请选择要上传的图片");
        }
        // MIME 一律小写归一：它来自客户端，大小写不可信，后面还要拿它做 switch
        String contentType = file.getContentType() == null ? null : file.getContentType().toLowerCase();
        if (contentType == null || !AppConstant.IMAGE_CONTENT_TYPES.contains(contentType)) {
            throw new BusinessException(ErrorCode.IMAGE_TYPE_INVALID);
        }
        if (file.getSize() > AppConstant.IMAGE_MAX_SIZE) {
            throw new BusinessException(ErrorCode.IMAGE_SIZE_EXCEEDED);
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            log.error("读取上传文件失败", e);
            throw new BusinessException(ErrorCode.STORAGE_ERROR);
        }

        // 光看 Content-Type 不够：那是浏览器报的，随便一个请求就能把任意字节声明成 image/jpeg。
        // 桶现在已经私有，风险不再是「被当脚本执行」，但仍要保证库里存的确实是图片。
        if (!magicMatches(bytes, contentType)) {
            log.warn("上传文件头与声明的 MIME 不符 user={}, declared={}", userId, contentType);
            throw new BusinessException(ErrorCode.IMAGE_TYPE_INVALID);
        }

        // 宽高：ImageIO 尝试读取，webp 等读不出置 null
        Integer width = null;
        Integer height = null;
        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(bytes));
            if (img != null) {
                width = img.getWidth();
                height = img.getHeight();
            }
        } catch (Exception ignored) {
            // 读不出宽高不影响上传
        }

        String ext = switch (contentType) {
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            case "image/gif" -> "gif";
            default -> "jpg";
        };
        String objectKey = "habitforge/journal/" + LocalDate.now().format(PATH_FMT) + "/" + UUID.randomUUID() + "." + ext;

        // 先传 MinIO 再落库，落库失败则回收对象
        storageService.putObject(objectKey, new ByteArrayInputStream(bytes), bytes.length, contentType);
        JournalImage image = new JournalImage();
        image.setJournalId(journal.getId());
        image.setObjectKey(objectKey);
        image.setOriginalName(file.getOriginalFilename());
        image.setContentType(contentType);
        image.setFileSize((int) file.getSize());
        image.setWidth(width);
        image.setHeight(height);
        image.setSortOrder(journalImageMapper.selectCount(new LambdaQueryWrapper<JournalImage>()
                .eq(JournalImage::getJournalId, journal.getId())).intValue());
        try {
            journalImageMapper.insert(image);
        } catch (Exception e) {
            storageService.deleteObjectQuietly(objectKey);
            throw e;
        }
        log.info("图片上传成功 user={}, journalId={}, objectKey={}", userId, journalId, objectKey);

        return toImageInfo(image);
    }

    @Override
    public void deleteImage(String userId, String journalId, String imageId) {
        getOwned(userId, journalId);
        JournalImage image = journalImageMapper.selectById(imageId);
        if (image == null || !image.getJournalId().equals(journalId)) {
            throw new BusinessException(ErrorCode.IMAGE_NOT_FOUND);
        }
        journalImageMapper.deleteById(imageId);
        storageService.deleteObjectQuietly(image.getObjectKey());
    }

    // ================= 内部方法 =================

    @Override
    public Journal getOwned(String userId, String journalId) {
        Journal journal = journalMapper.selectById(journalId);
        // 软删的日记对外等同不存在（restore 走自己的查询，不经这里）
        if (journal == null || !journal.getUserId().equals(userId)
                || !AppConstant.JOURNAL_ALIVE.equals(journal.getDeletedAt())) {
            throw new BusinessException(ErrorCode.JOURNAL_NOT_FOUND);
        }
        return journal;
    }

    /** 空串/纯空白 → null，让「清空标题/正文」和「不填」在库里是同一种状态 */
    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }

    /** 心情 0 = 清除（1-3 才是有效取值，0 只是 DTO 上表达「置空」的哨兵） */
    private static Integer zeroToNull(Integer mood) {
        return mood == null || mood == 0 ? null : mood;
    }

    /** 关联习惯（校验习惯归属，唯一键防重复） */
    private void linkHabitInternal(String userId, String journalId, String habitId) {
        Habit habit = habitMapper.selectById(habitId);
        if (habit == null || !habit.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.HABIT_NOT_FOUND);
        }
        JournalHabit link = new JournalHabit();
        link.setJournalId(journalId);
        link.setHabitId(habitId);
        try {
            journalHabitMapper.insert(link);
        } catch (DuplicateKeyException ignored) {
            // 重复关联幂等
        }
    }

    private JournalDetailResponse buildDetail(Journal journal) {
        // 关联习惯
        List<String> habitIds = journalHabitMapper.selectList(new LambdaQueryWrapper<JournalHabit>()
                        .eq(JournalHabit::getJournalId, journal.getId())
                        .select(JournalHabit::getHabitId))
                .stream().map(JournalHabit::getHabitId).toList();
        List<JournalDetailResponse.HabitBrief> habits = habitIds.isEmpty() ? List.of()
                : habitMapper.selectBatchIds(habitIds).stream()
                .map(h -> JournalDetailResponse.HabitBrief.builder()
                        .id(h.getId())
                        .name(h.getName())
                        .category(h.getCategory())
                        .identityTag(h.getIdentityTag())
                        .build())
                .toList();

        // 图片列表
        List<JournalDetailResponse.ImageInfo> images = journalImageMapper.selectList(new LambdaQueryWrapper<JournalImage>()
                        .eq(JournalImage::getJournalId, journal.getId())
                        .orderByAsc(JournalImage::getSortOrder))
                .stream().map(this::toImageInfo).toList();

        return JournalDetailResponse.builder()
                .id(journal.getId())
                .journalDate(journal.getJournalDate())
                .title(journal.getTitle())
                .mood(journal.getMood())
                .content(journal.getContent())
                .createdAt(journal.getCreatedAt())
                .updatedAt(journal.getUpdatedAt())
                .habits(habits)
                .images(images)
                .build();
    }

    private List<JournalSummaryResponse> buildSummaries(List<Journal> journals) {
        if (journals.isEmpty()) {
            return List.of();
        }
        List<String> ids = journals.stream().map(Journal::getId).toList();
        // 两次聚合查询统计图片数/习惯数，避免 N+1
        Map<String, Long> imageCounts = journalImageMapper.selectList(new LambdaQueryWrapper<JournalImage>()
                        .in(JournalImage::getJournalId, ids)
                        .select(JournalImage::getJournalId))
                .stream().collect(Collectors.groupingBy(JournalImage::getJournalId, Collectors.counting()));
        Map<String, Long> habitCounts = journalHabitMapper.selectList(new LambdaQueryWrapper<JournalHabit>()
                        .in(JournalHabit::getJournalId, ids)
                        .select(JournalHabit::getJournalId))
                .stream().collect(Collectors.groupingBy(JournalHabit::getJournalId, Collectors.counting()));
        return journals.stream()
                .map(j -> JournalSummaryResponse.builder()
                        .id(j.getId())
                        .journalDate(j.getJournalDate())
                        .title(j.getTitle())
                        .mood(j.getMood())
                        .hasContent(j.getContent() != null && !j.getContent().isBlank())
                        .imageCount(imageCounts.getOrDefault(j.getId(), 0L).intValue())
                        .habitCount(habitCounts.getOrDefault(j.getId(), 0L).intValue())
                        .build())
                .sorted(Comparator.comparing(JournalSummaryResponse::getJournalDate).reversed())
                .toList();
    }

    private JournalDetailResponse.ImageInfo toImageInfo(JournalImage image) {
        return JournalDetailResponse.ImageInfo.builder()
                .id(image.getId())
                .objectKey(image.getObjectKey())
                .url(publicImageUrl(image.getObjectKey()))
                .originalName(image.getOriginalName())
                .contentType(image.getContentType())
                .fileSize(image.getFileSize())
                .width(image.getWidth())
                .height(image.getHeight())
                .sortOrder(image.getSortOrder())
                .build();
    }

    /**
     * objectKey → 浏览器能直接放进 &lt;img src&gt; 的短期预签名地址。
     *
     * 桶是私有的，签名只能放在查询串里（`<img>` 发不出 Authorization 头）。这里保留签名查询串、
     * 把路径换成对外的 /images/ 前缀 —— nginx 与 vite 都会把 /images/ 反代回桶路径。
     * 返回相对路径：Web 走同源；APK 的页面源是 https://localhost，由前端补上后端 origin。
     *
     * 签发失败返回 null 而不是抛异常：一篇日记的详情不该因为一张图签不出来就整个打不开。
     */
    private String publicImageUrl(String objectKey) {
        try {
            String presigned = storageService.presignGet(objectKey, AppConstant.IMAGE_PRESIGN_TTL_SECONDS);
            String query = URI.create(presigned).getRawQuery();
            return AppConstant.IMAGE_URL_PREFIX + objectKey + (query == null || query.isBlank() ? "" : "?" + query);
        } catch (Exception e) {
            log.warn("图片预签名失败，前端将拿不到这张图 objectKey={}: {}", objectKey, e.getMessage());
            return null;
        }
    }

    /**
     * 文件头是否与声明的 MIME 一致。只看魔术字节，不做完整解码
     * （5MB 的图全量 decode 一遍只为验类型，代价太高）。
     */
    private static boolean magicMatches(byte[] b, String contentType) {
        if (b == null || b.length < 12) {
            return false;
        }
        return switch (contentType) {
            case "image/jpeg" -> (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF;
            case "image/png" -> (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G'
                    && b[4] == 0x0D && b[5] == 0x0A && b[6] == 0x1A && b[7] == 0x0A;
            case "image/gif" -> b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8'
                    && (b[4] == '7' || b[4] == '9') && b[5] == 'a';
            case "image/webp" -> b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                    && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P';
            default -> false;
        };
    }
}
