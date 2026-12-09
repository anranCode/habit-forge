package com.habitforge.modules.journal.service;

import com.habitforge.modules.journal.dto.JournalCreateRequest;
import com.habitforge.modules.journal.dto.JournalDetailResponse;
import com.habitforge.modules.journal.dto.JournalSummaryResponse;
import com.habitforge.modules.journal.dto.JournalUpdateRequest;
import com.habitforge.modules.journal.entity.Journal;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.List;

public interface JournalService {

    /** 创建日记（habitIds=null 时自动关联当日已打卡习惯） */
    JournalDetailResponse create(String userId, JournalCreateRequest request);

    /**
     * 某天的日记，未写返回 null。
     *
     * @param date 客户端认定的「今天」；null 时退回服务端当天。必须由调用方传：
     *             服务端时区（Asia/Shanghai）和设备时区不一致时，两边的「今天」会差一天。
     */
    JournalDetailResponse getToday(String userId, LocalDate date);

    /** 按日期范围查询摘要列表（journalDate 倒序） */
    List<JournalSummaryResponse> listByRange(String userId, LocalDate from, LocalDate to);

    /** 详情（含关联习惯 + 图片） */
    JournalDetailResponse getDetail(String userId, String id);

    /** 近 N 个自然日含正文的日记（AI 上下文只读; journalDate 倒序, 截断由调用方做） */
    List<Journal> listRecentWithContent(String userId, int days);

    /** 指定区间含正文的日记（周报上下文用; journalDate 升序, 截断由调用方做） */
    List<Journal> listByRangeWithContent(String userId, LocalDate from, LocalDate to);

    JournalDetailResponse update(String userId, String id, JournalUpdateRequest request);

    /**
     * 软删除：置 journals.deleted_at，子表与 MinIO 对象一律保留，可用 restore 恢复。
     * 日记是十年尺度的数据，误删不该不可逆。
     */
    void delete(String userId, String id);

    /** 恢复一篇软删除的日记；目标日期已有活跃日记时抛 JOURNAL_DUPLICATE(4002) */
    JournalDetailResponse restore(String userId, String id);

    /** 关联习惯（双归属校验，重复关联幂等） */
    JournalDetailResponse addHabit(String userId, String journalId, String habitId);

    /** 取消关联（幂等） */
    void removeHabit(String userId, String journalId, String habitId);

    /** 某习惯关联的日记（摘要列表） */
    List<JournalSummaryResponse> listByHabit(String userId, String habitId);

    /** 上传图片：验类型→验大小→传 MinIO→存表 */
    JournalDetailResponse.ImageInfo uploadImage(String userId, String journalId, MultipartFile file);

    /** 删除图片（先删 DB 行，MinIO best-effort） */
    void deleteImage(String userId, String journalId, String imageId);

    /** 归属校验后的实体查询，不存在/非本人抛 JOURNAL_NOT_FOUND（供心得模块复用） */
    Journal getOwned(String userId, String journalId);
}
