# Antigravity Desktop 中文汉化

下载便携包，完整解压后运行其中的一键操作入口。两种编译包均内置对应平台的 Node.js，无需额外安装运行环境。

## 下载

- [Windows x64](https://github.com/chenmo00000/antigravity-desktop-zhcn/releases/latest/download/antigravity-desktop-zhcn-portable-win-x64.zip)
- [macOS Apple Silicon ARM64（v0.3.3 试用版）](https://github.com/chenmo00000/antigravity-desktop-zhcn/releases/download/v0.3.3/antigravity-desktop-zhcn-portable-mac-arm64.zip)
- [版本说明和历史下载](https://github.com/chenmo00000/antigravity-desktop-zhcn/releases)

请下载 Releases 中的便携 ZIP。对应 `.zip.sha256` 文件可用于校验完整性。历史 Windows ZIP 由对应的原始版本重新编译，校验值随附件更新。

## 一键操作

| Windows（`.bat`）及 Mac（`.command`） | 功能 |
| --- | --- |
| 一键检查兼容性 | 检查客户端版本和指纹 |
| 生成汉化预览 | 生成本地中文界面预览 |
| 一键汉化 | 验证并备份原版后安装中文补丁 |
| 一键恢复英文 | 验证原版备份后恢复 |
| 清理缓存 | 删除可再生成的预览及缓存 |
| 完全卸载 | 必要时恢复英文，清理工具数据 |

Windows 10/11 x64 用户双击 `.bat`。安装时按提示彻底关闭 Antigravity，完成后重新打开。

Mac 仅支持 Apple Silicon（M 系列芯片），目前试用适配 Antigravity Desktop 2.42.0。双击 `.command`；若 Finder 限制启动，可按 [Apple 官方说明](https://support.apple.com/zh-cn/102445) 对可信文件单独授权，或在终端输入 `bash ` 后拖入 `scripts/create-mac-launchers.sh` 并回车，生成六个本地启动入口。请整体移动解压目录。

遇到未知版本或指纹不匹配时，请运行兼容性检查并附上版本、指纹和错误信息提交 Issue。工具只允许已验证的兼容构建。已发布包仍可从原地址读取经 Ed25519 签名的远程兼容清单。

本工具仅适用于独立版 Antigravity Desktop，不包含 Google 客户端或专有资源，与 Google 无隶属关系。
