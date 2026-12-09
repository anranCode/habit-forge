package com.habitforge.service;

import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mock.env.MockEnvironment;

import java.io.IOException;
import java.time.Duration;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 生产配置级护栏（application-prod.yml）。
 *
 * `spring.data.redis.timeout` 缺失属于「配置写了但等于没写」的典型事故——在 2026-09-13 的
 * 部署就绪审计中被确认过，特征是**不会导致启动失败、冒烟检查全绿**，只有真正用了才发现：
 *
 * 不配则 Lettuce 用默认 **60s** 命令超时。Redis 进程挂掉会立即拒绝连接、fail-open 照常生效；
 * 但 6379 被安全组 DROP/网络悬挂时 TCP 会**悬挂**，于是每个已登录请求都要先卡满 60s 才走进
 * catch 里的 fail-open（JWT 过滤器每个请求都查一次黑名单，打卡/日记/上传还各有一次限流）。
 * 前端 axios 默认只等 15s，用户看到的是「网络异常」，而后端 healthcheck 只探 8080 端口、
 * 容器仍 healthy —— 表现成「站点能打开、点任何按钮都转圈失败」，排查时根本不会指向 Redis。
 * dev 有 5s，prod 原先什么都没有。
 */
class ProdConfigGuardrailTest {

    /** 真实 application-prod.yml 装进 Environment —— 走 Environment 才能解析 ${VAR:...} 占位符 */
    private static MockEnvironment prodEnv() throws IOException {
        MockEnvironment env = new MockEnvironment();
        List<PropertySource<?>> sources = new YamlPropertySourceLoader()
                .load("application-prod", new ClassPathResource("application-prod.yml"));
        for (PropertySource<?> ps : sources) {
            env.getPropertySources().addFirst(ps);
        }
        return env;
    }

    @Test
    void redisTimeoutMustBeSubSecondScaleInProd() throws IOException {
        Duration timeout = Binder.get(prodEnv())
                .bind("spring.data.redis.timeout", Bindable.of(Duration.class))
                .orElse(null);

        assertNotNull(timeout,
                "必须显式配置 spring.data.redis.timeout：不配则 Lettuce 默认 60s，"
                        + "Redis 网络悬挂时每个请求卡满 60s 才 fail-open，前端 15s 就已超时");
        assertTrue(timeout.getSeconds() <= 5,
                "Redis 命令超时必须压到秒级（当前 " + timeout + "）：它只是黑名单/限流的旁路依赖，"
                        + "不值得让每个请求等它");
    }
}
