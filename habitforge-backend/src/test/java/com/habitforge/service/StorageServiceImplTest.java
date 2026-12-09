package com.habitforge.service;

import com.habitforge.modules.storage.config.MinioProperties;
import com.habitforge.modules.storage.service.impl.StorageServiceImpl;
import io.minio.MinioClient;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 预签名 URL 的契约测试。
 *
 * 这里钉死的是整个图片鉴权方案最容易被人「顺手改坏」的那个假设：
 * **签名绑定 Host**。SigV4 的规范请求把 host 算进去了（X-Amz-SignedHeaders=host），
 * 而 MinIO 校验时用的是它**收到**的 Host 头。所以 nginx 的 /images/ 必须把 Host
 * 设成 proxy_pass 的地址（$proxy_host），不能是用户访问的域名（$http_host）。
 * 一旦有人把 Host 改回 $http_host，URL 看起来完全正常，但全站图片 403 —— 极难排查。
 *
 * 预签名是纯本地计算，不访问 MinIO，所以这条测试不需要任何服务在线。
 */
class StorageServiceImplTest {

    private static final String ENDPOINT = "http://host.docker.internal:9000";
    private static final String BUCKET = "habitforge-images";

    private StorageServiceImpl service() {
        MinioProperties properties = new MinioProperties();
        properties.setEndpoint(ENDPOINT);
        properties.setAccessKey("minioadmin");
        properties.setSecretKey("minioadmin");
        properties.setBucket(BUCKET);

        MinioClient client = MinioClient.builder()
                .endpoint(ENDPOINT)
                // 与 MinioConfig 一致：不显式给 region，SDK 会为了探测它去访问服务端，
                // 这条测试就变成需要真正连得上 MinIO 了
                .region(properties.getRegion())
                .credentials(properties.getAccessKey(), properties.getSecretKey())
                .build();
        return new StorageServiceImpl(client, properties);
    }

    @Test
    void presignGet_producesSigV4UrlBoundToEndpointHost() {
        String key = "habitforge/journal/2026/12/09/abc.jpg";

        String url = service().presignGet(key, 1800);

        assertTrue(url.startsWith(ENDPOINT + "/" + BUCKET + "/" + key + "?"),
                "路径必须是「endpoint/桶/对象键」，前端再把它换成对外的 /images/ 前缀： " + url);
        assertTrue(url.contains("X-Amz-Signature="), "必须带签名查询串，否则私有桶直接 403");
        assertTrue(url.contains("X-Amz-Expires=1800"), "有效期要按传入的 TTL 走");
        assertTrue(url.contains("X-Amz-SignedHeaders=host"),
                "签名覆盖 host 头 —— nginx 的 proxy_set_header 必须与 endpoint 保持一致");
    }
}