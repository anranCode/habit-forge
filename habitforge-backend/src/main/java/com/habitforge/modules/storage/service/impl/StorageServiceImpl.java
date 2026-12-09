package com.habitforge.modules.storage.service.impl;

import com.habitforge.common.exception.BusinessException;
import com.habitforge.common.exception.ErrorCode;
import com.habitforge.modules.storage.config.MinioProperties;
import com.habitforge.modules.storage.service.StorageService;
import io.minio.BucketExistsArgs;
import io.minio.DeleteBucketPolicyArgs;
import io.minio.GetPresignedObjectUrlArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.RemoveObjectArgs;
import io.minio.http.Method;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.util.concurrent.TimeUnit;

/**
 * MinIO 对象存储实现
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StorageServiceImpl implements StorageService {

    private final MinioClient minioClient;
    private final MinioProperties properties;

    /**
     * 启动时确保桶存在并保持私有（图片只能凭后端签发的预签名 URL 访问）
     * MinIO 不可用时不阻断应用启动，上传时才会报错
     */
    @EventListener(ApplicationReadyEvent.class)
    public void initBucket() {
        try {
            String bucket = properties.getBucket();
            boolean exists = minioClient.bucketExists(BucketExistsArgs.builder().bucket(bucket).build());
            if (!exists) {
                minioClient.makeBucket(MakeBucketArgs.builder().bucket(bucket).build());
                log.info("MinIO 桶已创建: {}", bucket);
            }
            // 主动清掉桶策略：2026-08 版本曾把 s3:GetObject 开给 Principal "*"，
            // 日记配图于是变成「拿到 objectKey 就能永久公开访问」。这里每次启动都删一遍，
            // 存量部署升级后自动收口；删一个不存在的策略 MinIO 返回 204，不报错。
            minioClient.deleteBucketPolicy(DeleteBucketPolicyArgs.builder().bucket(bucket).build());
            log.info("MinIO 桶就绪: {} (private, 图片走预签名 URL)", bucket);
        } catch (Exception e) {
            log.error("MinIO 初始化失败（不阻断启动，上传时将报错）: {}", e.getMessage());
        }
    }

    @Override
    public void putObject(String objectKey, InputStream stream, long size, String contentType) {
        try {
            minioClient.putObject(PutObjectArgs.builder()
                    .bucket(properties.getBucket())
                    .object(objectKey)
                    .stream(stream, size, -1)
                    .contentType(contentType)
                    .build());
        } catch (Exception e) {
            log.error("MinIO 上传失败 objectKey={}", objectKey, e);
            throw new BusinessException(ErrorCode.STORAGE_ERROR);
        }
    }

    @Override
    public void deleteObjectQuietly(String objectKey) {
        try {
            minioClient.removeObject(RemoveObjectArgs.builder()
                    .bucket(properties.getBucket())
                    .object(objectKey)
                    .build());
        } catch (Exception e) {
            log.warn("MinIO 删除失败（孤儿对象，可后续清理）objectKey={}: {}", objectKey, e.getMessage());
        }
    }

    @Override
    public String presignGet(String objectKey, int ttlSeconds) {
        try {
            return minioClient.getPresignedObjectUrl(GetPresignedObjectUrlArgs.builder()
                    .method(Method.GET)
                    .bucket(properties.getBucket())
                    .object(objectKey)
                    .expiry(ttlSeconds, TimeUnit.SECONDS)
                    .build());
        } catch (Exception e) {
            // 纯本地签名，走到这里通常是 endpoint/凭据配置有问题
            log.error("MinIO 预签名失败 objectKey={}", objectKey, e);
            throw new BusinessException(ErrorCode.STORAGE_ERROR);
        }
    }
}
