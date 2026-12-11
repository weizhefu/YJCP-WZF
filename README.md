# 一键修图

本地照片编辑器。打开照片即可自动修正、对比原图、调色或套用滤镜，也可以导出 JPEG、PNG 和 WebP。全程免登录。

- 网页版使用浏览器下载。
- Android 10 及以上保存到系统相册中的「一键修图」目录。较早的 Android 版本使用系统文件保存界面。
- 原图只用于本次编辑。导出会生成新文件，去除源文件的 EXIF 元数据。

## 开发

使用 Node.js 24 或更高版本。

```sh
npm ci
npm run dev
npm run build
```

开发预览默认监听 `http://127.0.0.1:5173/`。

## Android 调试构建

安装 JDK 17、Android SDK 34 和 Build Tools 35.0.0，然后为 Gradle 配置本机 SDK 路径。Windows 下运行：

```powershell
npm run cap:sync
Set-Location android
.\gradlew.bat :app:assembleDebug
```

生成的调试 APK 位于 `android/app/build/outputs/apk/debug/`。
