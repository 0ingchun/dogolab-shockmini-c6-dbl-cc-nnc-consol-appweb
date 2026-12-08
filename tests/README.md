# 无硬件测试

运行 `npm test`，覆盖协议、波形数学、自定义编辑、固定电流、动态检测、IMU、板载状态及 UI 状态机。
测试使用模拟通信或纯函数，不打开串口和蓝牙。

`static_site.test.mjs` 检查部署资源、仓库子路径及基础隐私标记。
`nnc_wave_reference.py` 为可选 Python 算法对照入口，不包含外部参考库。
设置 `NNC_BRINGUP_PC` 指向自己授权使用的参考库 `pc` 目录，`PYTHON` 指向 Python 解释器。
没有设置时两项对照测试明确跳过；本地路径不得硬编码到源码或工作流。
