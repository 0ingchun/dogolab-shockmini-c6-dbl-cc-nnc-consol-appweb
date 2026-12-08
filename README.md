# dogolab-shockmini-c6-dbl-cc-nnc-consol-appweb

Dogolab Shockmini ESP32-C6 / NNC6521 双通道恒流芯片工作台。纯静态网页，通过 USB 串口或 BLE GATT 直接与兼容 RAW 固件通信，无服务器或 CDN 依赖。

[在线上位机](https://0ingchun.github.io/dogolab-shockmini-c6-dbl-cc-nnc-consol-appweb/) · [源码](https://github.com/0ingchun/dogolab-shockmini-c6-dbl-cc-nnc-consol-appweb)

## 功能

- 双通道普通波形、自定义绘图、非对称 64+64、按物理量生成及预览。
- 正向／反向固定电流：预设入口保留共享时钟；独立入口自动配置 ÷128，共享同一芯片时钟。
- 电极脱落、低压、检测中断；数字阈值与 VDAC 动态计算，未标定参数不会冒充实测。
- BMI270 初始化、配置和曲线，电量、充电状态、按钮及指示灯读写。
- 寄存器说明、原始命令和脚本、波形及系统配置导入导出。

这是原始芯片工作台，不是官方 DG-LAB App，不使用郊狼强度映射，也不提供 C3 固件升级功能。

## 使用

推荐支持 Web Serial / Web Bluetooth 的桌面 Chrome / Edge。在线站点使用 HTTPS；本地双击 [start.cmd](start.cmd) 或运行 `python serve.py`，访问 http://127.0.0.1:8768/ 。本地启动需要 Python 3；不要用 `file://` 直接打开。

1. 选择 USB 串口，或蓝牙 `NNC6521-C6-RAW` 设备，读取固件信息。
2. 在“初始化与校验”中初始化；连接本身不初始化、不启动输出。
3. 设置通道并上传，核对共享时钟与参数。导入、预览和上传不自动启动。
4. 确认使用合适的无人体假负载后，手动许可并启动；停止保留配置，END 关闭芯片并使上传确认失效。

后台页面可能影响心跳；断线或超时不等于已收到停止确认。错误操作不会自动复位芯片，仍须核对设备状态。
操作细节见 [网页帮助](help.html)，命令见 [PROTOCOL.md](PROTOCOL.md)。

## 版本和边界

Web **1.8.0**，原始协议 **1**，目标固件 `dogolab-c6-raw-1.0`，以 HELLO 能力和 revision 判断支持范围。
工程改名不改变固件识别、GATT UUID 或配置文件格式。

- board-9 及以后支持统一波形入口的固定电流和混合通道。
- board-10 及以后声明纯固定电流 1–600000 ms；普通或混合输出仍限 30000 ms。旧固件按其能力和时钟预算限制。
- board-11 保留上述协议，并有长按开关机；按住约 850 ms 后松手开机，运行中长按约 1500 ms 关机。
- 电流、时序和预览为标称参数，不是电气实测。固件的 `dc_continuity_verified:false` 不代表已验证十分钟无断流。

该工具用于开发台架。参数范围合法不等于电源、负载、散热和实际电路都允许；请勿用于人体试验。

## 开发和测试

Node.js 22+，无 npm 依赖，无需 `npm install`：

```powershell
npm test
npm run build
```

默认测试不连接硬件。两项可选 Python 对照测试需要外部 NNC6521 Bringup 参考代码：设置 `NNC_BRINGUP_PC` 为其 `pc` 目录，必要时设置 `PYTHON`；不提供时明确跳过，不把跳过算作通过。参考库不随本仓库发布。

`build.mjs` 只把白名单网页文件输出到 `dist/`；拒绝发布目录中的额外文件，不复制日志、密钥、缓存、固件或原理图。

## GitHub Pages

本目录作为独立仓库根目录，使用 `main` 分支，在 Settings → Pages 选择 **GitHub Actions**。
[工作流](.github/workflows/pages.yml) 自动测试、构建并部署 `dist/`，支持仓库子路径。
参见 [GitHub 官方流程](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。

## 目录

| 文件 | 用途 |
| --- | --- |
| `index.html`、`app.mjs`、CSS | 界面与运行控制 |
| `model.mjs`、`schema.mjs`、`transport.mjs` | 协议、寄存器和通信 |
| `wave-*`、`fixed-model.mjs`、`channel-model.mjs`、`legacy-fixed-ui.mjs` | 波形与两种固定电流入口 |
| `lead-*`、`board-panel.mjs`、`imu-chart.mjs`、`messages.mjs` | 检测、板载硬件、曲线和提示 |
| [tests](tests/README.md) | 无硬件回归与隐私检查 |
| [.github](.github/README.md) | 发布配置 |

部分字段、算法和寄存器说明移植自 NNC6521-ardlib 的 ESP32C6Bringup，源码中保留来源说明。
仓库公开不代表任意再分发授权；项目开源许可证尚未选定。个人配置与日志只在本地处理，托管方仍接收正常网页访问请求。
