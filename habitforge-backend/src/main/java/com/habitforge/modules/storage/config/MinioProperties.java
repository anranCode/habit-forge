package com.habitforge.modules.storage.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * MinIO 连接配置（endpoint/凭据由 profile 或环境变量提供）
 */
@Data
@ConfigurationProperties(prefix = "minio")
public class MinioProperties {

    /** 如 http://localhost:9000 或 http://minio-host:9000 */
    private String endpoint;

    private String accessKey;

    private String secretKey;

    /** 存储桶名称 */
    private String bucket;

    /**
     * 签名 region。MinIO 默认 us-east-1。
     *
     * 必须显式给：SDK 在 region 为空时，每次 getPresignedObjectUrl 都会先向服务端
     * 发一次 GetBucketLocation 去探测 —— 预签名就不再是纯本地计算，MinIO 抖动会
     * 连带把日记详情页拖慢／拖挂。
     */
    private String region = "us-east-1";
}
