# 一键修图

本地照片编辑器。打开照片后可预览、套用和调节预设，也可手动调光调色、对比原片、撤销或重做。全程免登录。

- 支持 JPEG、PNG 和 WebP。高清 4K 的长边最高为 4096 像素。照片总像素不超过 4096 × 4096、长边不超过 8192 像素时可按原始分辨率保存。
- 网页版使用浏览器下载。
- Android 10 及以上保存到系统相册中的「一键修图」目录。较早的 Android 版本使用系统文件保存界面。
- 原图只用于本次编辑。导出会生成新文件，去除源文件的 EXIF 元数据。

## 预设

日常、黑白、人像、胶片、风景、电影和美食七类，共有 24 个风格。黑白包括清冷、高反差、柔灰和亮调。每个缩略图以当前照片生成，切换分类只更换可浏览的预设。

分类与风格参考公开资料，实际调色参数为本项目制作。 [Adobe Lightroom 预设分类](https://helpx.adobe.com/au/lightroom/web/edit-photos/use-presets/apply-presets.html) · [VSCO 常用风格](https://vsco.co/vsco/journal/your-free-vsco-presets) · [Snapseed 黑白说明](https://support.google.com/snapseed/answer/3113627?hl=en)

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
