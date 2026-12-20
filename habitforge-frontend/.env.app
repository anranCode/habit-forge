# APK 构建配置（npm run build:app 会加载这个文件）
# 必须写绝对地址：APK 里页面由 https://localhost 提供，相对路径打不到后端
# 换服务器时只改这一行，重新 build:app + cap sync + assembleDebug 即可
# 当前默认指向线上服务器（43.167.210.80:8081）；登录页「服务器地址」也可随时改
VITE_API_BASE_URL=http://43.167.210.80:8081/api/v1
VITE_APP_TITLE=HabitForge
