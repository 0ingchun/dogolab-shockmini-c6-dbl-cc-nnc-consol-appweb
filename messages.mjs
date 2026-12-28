// Presentation only. Keep firmware responses and transport errors unchanged in logs.
const errors = [
 [/Initialization exceeds 3500ms budget/, '初始化等待参数过大，无法在本板有界配置窗口内完成；请降低SPI读等待、上电等待或复位脉宽后重试。本次未初始化。'],
 [/Invalid calibration|Calibration unavailable|factory calibration/i, '此通道没有可用的出厂系数，严格模式拒绝配置。可核对 CALINFO，或明确选择兼容回退；回退不代表已校准。'],
 [/Calibrated peak/, '系数目标须为1000–100000整数µA且不超过配置上限；正负移位/偏移须为0。'],
 [/DC requires lead-off disabled/, '单点连续模式要求关闭芯片电极脱落检测。请停止后到检测页明确设置通道掩码0并写入；页面不会自动替你关闭。'],
 [/DC requires one nonzero sample/, '单点连续模式需要1个非零样点、仅正相或仅负相、Source B开启，且无静默、死区、放电或AM。请使用“填入单点草稿”并重新上传。'],
 [/Fixed wired board/, '本整机引脚固定，不能通过PINSET改线；请用PININFO核对EN14、BOOST22等实际接线。'],
 [/Duration exceeds mode limit/, '运行时长超过当前模式上限：纯固定电流最长 600000 ms，普通波形或混合运行最长 30000 ms。请缩短时长或核对本次启动通道的类型。'],
 [/Call begin\(\) first/, '芯片尚未初始化。请到“初始化与校验”初始化后，再配置波形。'],
 [/Stop output before reconfiguration/, '芯片正在输出，不能重新配置。请先停止对应输出，再写入配置；此错误不会自动关闭芯片。'],
 [/Configure waveform before start/, '芯片尚未配置波形。请先上传要运行的通道，再启动。'],
 [/SPI register readback mismatch/, 'SPI 寄存器写入与读回不一致，库报告输出已禁用。请检查芯片供电、连线和 SPI 速率，保存通信记录后排查；不能把本次配置视为成功。'],
 [/固件不匹配/, '当前设备不是兼容的 NNC RAW 协议固件，页面已拒绝操作。请连接 NNC6521-C6-RAW；完整郊狼设备固件不能使用此控制台。'],
 [/USB已断开|BLE已断开/, '设备连接已断开，旧状态已失效。请检查供电与连接，重新连接后先读取状态；页面不自动恢复输出。'],
 [/BEGIN required/, '芯片尚未初始化，或处于 RAW 会话。请到“初始化与校验”初始化；若处于 RAW 会话，先明确点击 END 关闭。'],
 [/Stop output first/, '设备正在输出或处于 RAW 会话，不能修改此配置。普通输出请先停止；RAW 会话请明确点击 END 关闭后再操作。'],
 [/Output locked: ARM required/, '设备尚未获得输出许可。请确认假负载并勾选输出许可，然后使用对应的启动按钮。'],
 [/Apply waveform first|Missing sample data/, '设备没有完整的已上传波形。请重新上传本次要运行的通道，再启动。'],
 [/DCSET required/, '所选通道尚未配置独立固定电流。请在“独立固定电流”面板配置对应通道，再使用该面板的启动按钮。'],
 [/Fixed current configured/, '该通道当前是固定电流配置。请使用对应固定电流启动按钮；要改成普通波形，请先重新上传普通波形。'],
 [/Fixed plateau too short/, '运行时长超过当前时钟允许的固定段长度。请缩短时长，或使用下方“独立固定电流”模式；独立模式会把两路共享时钟改为 ÷128。'],
 [/Chip fault present/, '芯片仍报告故障，或状态读取失败，本次启动被拒绝。请读取状态，检查低压、负载和通信；处理原因后清除对应故障标志，再手动启动。'],
 [/SPI rate cannot be generated/, '当前 SPI 速率无法生成。请在“初始化与校验”将 SPI 频率设为 100000–1000000 Hz，再初始化。'],
 [/IMU init requires explicit END first/, '初始化 IMU 前需关闭 NNC 芯片。请明确点击“停止并关闭 END”，再点“初始化 IMU”；页面不会自动关闭芯片。'],
 [/Stop\/disarm output before IMU configuration/, 'IMU 配置要求停止输出、撤销 ARM 许可并退出 RAW 会话。请先关闭会话，再修改 IMU 配置。'],
 [/IMUINIT required/, 'IMU 尚未初始化。请到“板载硬件”点击“初始化 IMU”，再读取或修改配置。'],
 [/IMU range\/ODR/, 'IMU 量程或采样率不受支持。请从下拉列表重新选择，并检查写入后的读回结果。'],
 [/Open a RAWARM session first/, '寄存器写入需要 RAW 会话。请在“寄存器与脚本”明确开启 RAW 会话后操作。'],
 [/Raw output locked/, '当前 RAW 会话不允许写入输出使能位。若确需输出，请先确认假负载和两项输出许可，再明确开启允许输出的 RAW 会话。'],
 [/Raw duration/, 'RAW 会话时长须为 100–30000 ms；输出许可只能为 0（关闭）或 1（允许）。'],
 [/Register byte range/, '寄存器参数超出范围：寄存器组为 0/1，地址、字节值和掩码为 0–255。请核对原始命令。'],
 [/Tick conversion overflow/, '该时间换算后的时钟计数超出范围。请缩短换算时间，并核对当前源时钟和分频。'],
 [/Sample range/, '样点必须是 0–255 的整数。请修正样点后重新上传。'],
 [/Wave parameter range|Invalid gain or interval/, '波形参数超出芯片范围。请检查每点时间至少为 1 tick，倍率为 1、2、4、8、16，并重新上传。'],
 [/Begin parameter range/, '初始化参数超出固件范围。请核对“初始化与校验”中的频率、超时和延时参数。'],
 [/Nonzero current must be/, '芯片无法表示这么小的非零固定电流：输入 0 可配置零输出，非零输入至少为 26 µA。'],
 [/DCSET channel/, '固定电流命令参数不正确：通道为 1/2，标称电流为 0–100000 µA，方向为 0（正向）或 1（反向）。'],
 [/Unknown command|Invalid argument|Missing command|Invalid request id/, '命令名称、参数数量或取值不正确，也可能是固件不支持该命令。请核对协议和固件版本；原始应答见通信记录。'],
 [/Line too long|invalid byte|响应行过长|响应缓冲溢出/, '收到过长或不完整的通信帧。请保存通信记录、检查 USB/蓝牙连接，再重新连接并读取状态。'],
 [/连接已断开或操作已取消|操作已取消/, '本次操作已取消或连接已断开。请检查连接并读取设备状态；不要把取消提示当成已停止输出的确认。'],
 [/超时/, '未在规定时间内确认命令完成，不能确定设备是否已执行。请检查连接并读取状态，不要直接重复启动；原始命令和超时位置见通信记录。'],
 [/写入失败|GATT|NetworkError|Failed to open|Access denied|Port is already open/i, '通信失败。请检查设备供电与距离，并关闭占用同一串口或蓝牙连接的其他程序；重新连接后先读取状态。'],
 [/NotFoundError|No port selected|User cancelled|User canceled|cancelled the request/i, '没有选择设备，或已取消选择。需要连接时请再次点击 USB/蓝牙按钮，并选择目标设备。'],
 [/SecurityError|NotAllowedError|Permission denied/i, '浏览器没有设备访问权限。请使用 HTTPS 或 localhost 页面，检查站点的串口/蓝牙权限，再手动连接。'],
 [/Unexpected token|Expected .*JSON|JSON at position|JSON input|JSON\.parse/i, '文件不是有效的 JSON。请使用本上位机导出的对应配置文件，不要选择通信日志或残缺文本。'],
 [/文件过大/, '文件超过 100000 字节。请导入单路波形或系统设置 JSON，不要选择固件或整份通信日志。'],
 [/不是兼容的波形文件/, '文件不是本上位机支持的波形/固定电流配置。请在对应通道导入波形 JSON；系统设置请到“检测与中断”导入。'],
 [/不支持的系统设置格式或版本/, '系统设置文件格式或版本不兼容。请导入本上位机或兼容 Bringup 导出的系统设置 JSON。'],
 [/字段值超范围/, '寄存器字段值超出允许范围。请按该字段输入框显示的最小值、最大值修正后再写入。'],
];
export function userError(error){
 const raw=String(error?.message??error??'未知错误');
 const rule=errors.find(([pattern])=>pattern.test(raw));
 if(rule)return `${rule[1]}\n技术信息：${raw}`;
 if(/[\u3400-\u9fff]/.test(raw))return raw;
 return `操作未完成。请查看通信记录中的原始错误并读取设备状态；本提示不表示输出已停止。\n技术信息：${raw}`;
}
export function eventReason(reason){
 return ({host_end:'已收到停止并关闭请求（END）',duration_elapsed:'设定运行时长已到',host_stop:'已收到停止请求',watchdog:'通信心跳中断',heartbeat_timeout:'通信心跳超时',raw_stop:'停止 RAW 会话',stop_failed:'普通停止失败，已执行完整关断',start_failed:'启动失败，已执行完整关断',protection_stop_failed:'保护停止未完成，已执行完整关断',lead_clear_failed:'脱落中断复位失败，已关闭设备',status_read_failed:'无法读取芯片状态，已执行完整关断',release:'已关闭并释放控制权',output_disarmed:'已撤销输出许可',hardware_reset:'已请求硬件复位',transport_lost:'通信连接丢失',usb_disconnect:'USB 连接断开',ble_disconnect:'蓝牙连接断开',invalid_frame:'通信帧无效',raw_timeout:'RAW 会话时长已到',lead_off:'电极脱落',low_voltage:'低压',low_voltage_and_lead_off:'低压及电极脱落'})[reason]??`固件事件 ${reason}（具体原因请查通信记录）`;
}
