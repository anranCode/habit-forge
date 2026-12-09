package com.habitforge.modules.storage.service;

import java.io.InputStream;

/**
 * 对象存储服务（MinIO）：MySQL 只存 objectKey，字节落 MinIO
 */
public interface StorageService {

    /** 上传对象，失败抛 BusinessException(STORAGE_ERROR) */
    void putObject(String objectKey, InputStream stream, long size, String contentType);

    /** 删除对象，失败仅记录日志（best-effort，不阻断业务） */
    void deleteObjectQuietly(String objectKey);

    /**
     * 生成对象的 GET 预签名 URL（SigV4，签名放在查询串里），失败抛 BusinessException(STORAGE_ERROR)。
     *
     * 桶是私有的，这是前端能取到日记图片的唯一途径 —— `<img src>` 带不了 Authorization 头，
     * 所以鉴权只能靠签名本身。签名是本地计算，不访问 MinIO，因此 MinIO 挂了也不影响签发。
     *
     * 注意：签名把 endpoint 的 host 算进了规范请求，MinIO 校验时用的是它**收到的** Host 头。
     * 反代必须把 Host 设成同一个值（nginx 用 `$proxy_host`、vite 用 `changeOrigin: true`），
     * 否则一律 SignatureDoesNotMatch。
     */
    String presignGet(String objectKey, int ttlSeconds);
}
