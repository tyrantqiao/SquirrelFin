# 离线语音检测 0.1.0
独立包 com.squirrelfin.speechprobe，Android 12+，开发签名，仅麦克风权限，无 INTERNET 权限。只调用 createOnDeviceSpeechRecognizer，不回退普通识别、不下载模型、不保存录音文字。
安装后开启飞行模式并关闭 Wi-Fi，允许麦克风，点击开始并说测试句。结果仅在确认全程断网后作为离线成功证据。无端侧服务不代表不能内置离线模型。
验证：JDK17 编译通过；APK v3 签名校验通过；aapt2 确认包名、版本、启动入口和权限。未进行模拟器或手机运行及布局验证，Find X8 Ultra 中文能力待用户实测。
构建：powershell -File tools/speech-probe/build.ps1 -Jdk <JDK17路径>。复用项目本地 SDK 和开发签名文件；不提交 APK 或密钥。
