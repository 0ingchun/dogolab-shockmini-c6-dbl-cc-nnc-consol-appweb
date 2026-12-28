# 原始芯片控制协议 v1

## board-14 / Web 1.11.0

HELLO 增加 lead_live=1，协议号保持 1。BEGIN 后的限时托管输出默认跟随本次启动通道检测，只上报脱落。LEAD 成功后改用手动掩码，0 为禁用。LEADSTOP 0|1 仅在初始化后的空闲状态设置脱落是否停机，默认 0。重新 BEGIN 恢复默认。选择 1 后，脱落停机仍须手动处理和重新启动，不自动重启输出。低压停机与此开关无关。单参数连续 DC 和专家 RAW 不自动启用检测。

每 20 ms 读取一次状态。仅报警时记录并清除芯片脱落中断，保留当前报警。重复触发延长同一次报警。连续未再报警的窗口为至少 250 ms 或最慢通道标称周期 × max(4, 计数阈值 + 2) + 40 ms，取较长者。中断清除失败进入关断。该窗口是软件去抖策略，尚未完成实板标定。

USB 和 BLE 串口在检测范围或报警变化时发送 id=0, event=lead_live。HB、STATUS 和此事件均含 lead_live 对象。channels 顺序为 CH1、CH2，0 未检测、1 单路报警、2 检测中未报脱落、3 双路报警来源未定。active 为当前报警，mask 为配置掩码，stop 为停机开关，auto 为自动选择通道，quiet_ms 为恢复观察窗口。trips、last_mask、last_ms 分别为本次开机累计次数、最近报警时检测范围和开机毫秒数。原 STATUS.lead 为芯片原始寄存器，清除中断后可能与当前报警不同。网页每 350 ms 通过原有心跳同步。未报警不能证明负载接通。

## board-13 / NNC6521 0.5.0

`HELLO.lead_low=true` 时，LEAD 在原 9 个参数后增加可选的低阈值（0–4095），旧参数顺序不变。高检测固定写入低阈值 0；双检测缺省为 16；仅低检测缺省为原数字阈值。两通道共享 G31/G32（高）和 G33/G34（低），低字节在前。只把布尔 true 视为支持。未声明时网页只发九参数高检测或关闭检测、跳过后两个地址。读回不改变编辑值。

受管波形拒绝仅正相放电且计数为零的组合（W26/W66 = 0x80）。W22/W24 等缩放寄存器中 0x80 的含义不受此规则影响。板上引脚、原始协议身份、心跳和停止行为不变。

## board-12 / NNC6521 0.4.0 增量

HELLO 新能力：current_pipeline=1、calibrated_current=true、continuous_dc=true、pin_info=true、pin_config=false、manual_boost=true。旧指令含义保留，新增：

| 命令 | 参数与响应 |
|---|---|
| CALINFO | 停止且已初始化时读取 layout、trim_source、valid1/2、source1/2、repaired1/2；不烧写 OTP |
| CALAPPLY | channel count target_uA [policy allowClipping]；target 1000–100000，policy 0=仅有效出厂系数、1=明确兼容回退；默认不允许截顶。需要先 WRESET/WAVE/DATA，正负移位/偏移须0 |
| DCSTART | 单参数 channel：启动已上传的单点、单相、无间隔/放电波形，要求 ARM 且脱落检测关闭；无正常时长截止。两参数调用仍是旧的有界固定电流接口 |
| PININFO | 读取固定接线与 BOOST 状态；pin_configurable=false |
| PINSET | 本整机明确拒绝重分配引脚 |
| BOOST | 0/1；1只在非RAW、没有运行输出时手动打开升压，不启动 NNC；0停止并关闭升压 |

CALAPPLY 返回 channel、peak_ua、coefficient_na、gain、samples、source（1出厂、2修复、3默认）、calibrated、clipped、modeled_peak_na。calibrated=true 只对应 source=1；不表示通过外部仪表校准。失败会清除本通道 applied、fixed 状态与 ARM。不会自动开始输出。

BEGIN 新库读取 OTP 的期间保持 BOOST 关闭，独立配置窗口最长4秒；预计超过3500ms的延时组合拒绝。主循环输出保护仍为300ms，心跳1500ms。WIRQ 样点地址范围0–127。

目标固件：`dogolab-c6-raw-1.0`，PIO环境 `esp32c6_raw_console`。
这是NNC6521调试协议，不是DG-LAB 3.0/Paw协议。board-12 以 NNC6521 0.4.0 驱动支持范围为准，早期修订基于0.2.2。

## board-10/11 固定电流长时运行（沿用的历史接口）

board-11继承本节命令、能力及上限，HELLO revision改为board-11。物理长按开机并松手前不受理USB/BLE命令；关机停止输出、断开BLE并关闭广播，USB仍供电时串口可能存在但不处理命令。长按850ms后松手开机，开机后长按1500ms关机；开机时的持续按住不会触发关机。关机后再启动仍需重新连接、初始化和明确许可，不恢复旧会话。

Web1.8.0 / `HELLO.revision=board-10`。继承 board-9 命令语法与配置/启动分离。

- HELLO 新增 `dc_continuous:1`、`fixed_max_duration_ms:600000`、`dc_continuity_verified:false`。DCSTATUS 新增 `dc_continuous:1`、`dc_continuity_verified:false`；有效配置时钟下 `max_duration_ms=600000`，不再表示一段平台的时钟预算。
- DCSTART 或 RUN 选择的通道**全部为已应用的固定电流**时，允许1–600000ms；普通波形及普通/固定混合仍为1–30000ms。超过上限在 ARM 后也不会调用输出启动；网页预检在 ARM 前拒绝。START仍不接受固定类型。
- 不修改样点、方向、倍率或时钟：DCLOAD保留时钟，DCSET仍为÷128。芯片持续运行恒定样点，固件不在波形周期内重新START、STOP或重置计时；运行到期才停止。不能将此能力字段理解为已经测得无断流。
- 原1500ms心跳、独立截止、故障停机、STOP/END、默认零设定保留。RAWARM仍限100–30000ms；不提供长时RAW输出许可。
- 新网页对未声明完整长时能力的旧固件仍使用旧时长预算。独立模式长时启动额外检查DCSTATUS的 `dc_continuous` 和上限；无能力或读回不符不会启动。系统设置文件 `duration_ms` 最大600000，但导入不授予输出许可，普通/混合模式启动仍限30000。

仅已做编译与模拟设备回归，未实测芯片循环边界或10分钟电流连续性。

## board-9 统一波形控制（历史修订）

Web 1.7.0 只调整提示文字和错误解释，协议命令、响应、时序计算和保护行为均不变。界面错误可附中文解释，通信记录仍保留原始固件应答；未知结果或通信超时不等于已执行或已停止。

HELLO revision=`board-9`，增加 `wave_unified:1`，保留 `dc_api:1` 和 `dc_polarity:1`。Web1.6.0用每路类型选择与公共运行控制，不再有独立固定电流操作面板。

Web1.6.1将该选择移入“零样点 / 双相脉冲 / 固定电流”等共用预设列表；这只是入口布局调整，协议及固件不变。

Web1.6.2在保留预设入口的同时，恢复独立DCSET/DCSTART面板。独立面板自动/128，启动前重新读INFO/DCSTATUS，校验明确配置的通道、电流、方向和分频；1–30000ms。与普通/预设入口共享芯片，不代表有额外时钟。DCSET让网页上方上传标记失效；同通道经DCLOAD或普通波形上传后，独立确认标记失效。STOP保留；完整关闭/重初始化/CLOCK使确认失效。独立入口不自动执行网页动态LEAD策略，保留旧版行为。

| 命令/字段 | 行为 |
| --- | --- |
| `DCLOAD 通道 整数µA [方向]` | 与DCSET相同的128点固定配置，但**不改共享时钟或另一通道**。需BEGIN、停止、非RAW；只配置、取消ARM，不启动。方向省略默认0 |
| `RUN 模式 时长ms` | 模式1/2/3/4同START，可选普通、固定或混合类型。所选通道必须已应用，需ARM，无故障；保留原心跳、独立截止与保护逻辑 |
| `INFO.source_hz` / `INFO.divider` | 当前配置的源频率Hz和分频编码0–7（除以2的编码次方），不是测得频率；initialized=0时仅历史配置 |
| `DCSTATUS.max_duration_ms` | 按当前共享时钟计算的固定段时长上限，单位ms，所有受管启动均检查被选中的固定通道 |

固定段时长预算：`min(30000, max(0, floor(128*65535*2^divider*100000/(source_hz*105))-100))`。
使用配置频率上浮5%的时钟裕量，再预留100ms；默认2MHz、divider=0时3894ms，divider=3时30000ms，10MHz、divider=0时698ms。这是软件预算，不是振荡器测量或输出连续性保证；时钟参数必须与实际硬件相符。

网页上传及启动前读INFO校验时钟，指纹包含类型、波形/电流/方向以及时钟；编辑后不能用旧上传状态启动。超过固定段预算，先缩短公共时长，或显式CLOCK并重新上传两路；不自动修改分频。普通通道不受固定段预算限制，但混合双路启动按固定通道预算检查。

向后兼容：`DCSET`仍主动设置divider=7，改变时钟时清除两路旧应用；旧两参数默认正向。`START`仍只接受普通通道，两参数 `DCSTART`仍只接受固定通道，二者不允许混合；混合用RUN。CLOCK成功使两路配置失效，WRESET/WAVE/DATA/APPLY使对应路退出固定模式。STOP保留配置，END/完整关断后需重新初始化。

Web动态阈值从确认已上传的有效配置计算：固定模式为量化后128个相同样点和所选半周，普通模式为原配置。LEAD成功后才ARM/RUN；手动检测模式不会额外写LEAD。固件本身不会自动校准或推导动态检测阈值。

固定文件：`{"schema":1,"kind":"nnc6521-fixed-current","microamps":1000,"polarity":1}`；普通波形文件格式不变。导入仅更新草稿，不发送命令；文件不包含输出许可或共享时钟，使用当前明确配置的时钟。

## board-8 固定电流方向（已继承）

本节为board-8引入的方向语义，board-9继承；下方旧网页操作说明只对应Web1.5.1。

revision为 `board-8`，HELLO保留 `dc_api:1` 并增加 `dc_polarity:1`。
`DCSET 通道 目标整数µA [方向]`：方向0=正向（仅正半周），1=反向（仅负半周）。两参数旧调用明确默认为正向，不沿用上次反向。大小仍为0或26–100000µA，不接受负数字符串；方向和大小分开设置。

`DCSTATUS`追加 `polarity1` / `polarity2`，各0/1；`nominal_na1/2`仍是非负大小，方向由polarity解释。configured=0时方向/大小可能为历史值。每路可独立选择，支持同向或相反方向双路启动；不是自动交替的双相脉冲。

正向波形CONFIG为0x40，反向为0xC2：只选一个半周、Source B关闭，其余死区/静默/AM/放电仍关闭，两种半周点间隔均65535。外部CN端子的正负对应关系和实际电流反向仍待假负载仪器验证，不能把寄存器读回当作电气极性测量。

运行中DCSET仍由idle检查拒绝，不写寄存器、不自动停止或重新启动；必须先STOP，再DCSET和ARM/DCSTART。网页修改方向立即使当前草稿无法启动，直到重新配置并读回一致；旧board-7允许正向操作，反向在任何写入前明确拒绝。

## board-7 固定电流（原始实现，后续继承并扩展方向）

HELLO / BOARD revision为 `board-7`，HELLO追加 `dc_api:1`。USB/BLE命令相同；不是郊狼协议扩展。

| 命令 | 参数 / 行为 |
| --- | --- |
| `DCSET` | `通道1/2 目标整数µA`；0或26–100000。需BEGIN、停止、非RAW。只配置，不升压、不启动，取消已有ARM |
| `DCSTATUS` | 无参数；返回共享divider及两路configured、target_ua、nominal_na、code、gain、running（字段名后缀1/2）。无需BEGIN；configured=0时设定字段可能为历史值，不代表已应用 |
| `DCSTART` | `模式 时长ms`；模式1=CH1、2=CH2、3=同步双路、4=依次独立双路；1–30000ms。所选通道必须DCSET成功，并显式ARM。故障检查/心跳/独立截止与普通START相同 |
| `STOP` / `END` | STOP停止并保留配置，END完整关闭。保护事件沿用board-2停止保留策略，不自动重启 |

实现为受管AWG的单极性恒定段，不是独立IDAC直写：128个相同样点、正相、Source B关闭、负相/AM/死区/静默/放电关闭，点间隔65535ticks；共享时钟改为/128（时钟输出关闭）。在源时钟参数上限10MHz时，整段标称约107.37秒，2MHz时约536.86秒，均长于现有30秒窗口；按手册时序设计在整段末尾前停机。**段启动相位、重复启停、样点边沿纹波、电流精度及负载调整率仍需示波器实测，不能宣称已验证连续无毛刺直流。** 仅用于无人体电阻台架。

量化遍历倍率1/2/4/8/16，选择不超过请求的最大 `code × gain × 25500 nA`，同值优先较小倍率。例如1000µA得到994500nA，100000µA得到99960000nA；这是标称参数，不是实测限流/输出能力。

DCSET首次改变分频时两路旧配置均失效；已处于/128时配置第二路保留第一路固定配置。网页为避免混用会清除普通波形上传标记。CLOCK成功使两路applied及固定配置失效；WRESET/WAVE/DATA/APPLY使对应通道退出固定模式。普通START拒绝选择固定通道，两参数DCSTART拒绝混用普通通道。重新BEGIN、END、RAW或故障完整关断后不能使用旧固定配置启动。

固定模式不自动写LEAD或沿用网页“普通波形动态阈值”计算结果；已显式写入芯片的检测设置继续有效，但在/128时其ticks对应物理延时也变化，需重新核对。本模式不会自动校准检测。修改网页目标值不改变正在运行的电流，必须停止后重新DCSET。

## board-6 SDK USB 传输与连接消抖（已继承）

HELLO / BOARD 的 `revision` 为 `board-6`；原命令、UUID、协议版本及能力标志不变。
RAW独占SDK USB-Serial/JTAG驱动，禁用Arduino HWCDC自动启动，避免两个ISR操作同一外设。
读写等待为0 ticks，单次最多写64字节；未写完的内容保留在原发送队列，仍受其1秒发送截止约束。
不延长网页超时；BLE分片、NNC控制、输出截止、心跳、保护和两颗LED灯效未改。
网页仍是Web 1.4.1，无需改网页版本；旧镜像不会因为刷新网页而获得USB驱动修改。
USB SOF连接读数经50ms消抖，实际收到数据也视为在线证据；持续无SOF且无RX达到50ms才按断线处理。单个瞬时false不会清除发送中的JSON帧。心跳1500ms、3秒无接收会话回收、发送队列1秒截止和其他输出保护未改。
INFO追加 `usb_sof_misses`（连接仍判为在线时观察到SOF false的采样次数，不是掉线次数）和 `usb_link_losses`（消抖后的在线→离线次数）；从启动累计，不随RELEASE清零。物理插拔可能令后者增加，零负载稳定性测试要求每轮不增加。
board-4曾试验仅补HWCDC结束ZLP，但实机仍发生整条应答延迟；board-5仅切SDK驱动仍保留瞬时断线判定，测试中出现截断帧。两者均弃用，不作为稳定发布版本。

## board-3 充电指示（已继承）

board-3 当时的 HELLO / BOARD `revision` 为 `board-3`，追加 `charge_api:1`；协议版本、身份及 `board_api:1` 不变。后续修订更新revision并保留此能力，继承 board-2 的保护停止行为。
BOARD 追加下列字段，不要求 BEGIN，不操作 NNC/BOOST，不改变灯效或估算电量：

| 字段 | 含义 |
| --- | --- |
| `det_charge_pin:20`, `det_ok_pin:23` | V1.0 板接线 |
| `det_charge_level`, `det_ok_level` | GPIO 数字输入原始值，0低 / 1高；不是电压测量 |
| `charge_state` | 由本次两个输入读数解码，见下表 |

| DET_CHARGE | DET_OK | charge_state | 页面含义 |
| --- | --- | --- | --- |
| 0 | 1 | `charging` | 充电中指示 |
| 1 | 0 | `done` | 充满 / 待机指示 |
| 1 | 1 | `no_indication` | 两路无指示，不判断 USB 是否插入 |
| 0 | 0 | `both_active` | 两路同时有效，待核对；不直接断言故障 |

依据 设备 V1.0 的充电检测电路 和 [TP4059 厂商数据手册 REV2.3](https://toppwr.com/uploadfile/file/20240913/66e3a531c9012.pdf)：/CHRG 与 STDBY 为低有效开漏输出。无电池时可能有周期闪烁，不能只据 OK 判断电池存在或准确充满。
固件配置 GPIO20/23 为 INPUT_PULLUP，只读取，不主动驱动。BOARD 连续读取两路数字值，没有消抖/闪烁识别；网页默认手动读取，可选1Hz刷新，可能漏掉状态变化。
原理图指示 LED 支路来自 VBUS，经 R13 与 LED 接到状态网，没有明确的3.3V电平转换；内部弱上拉也不是过压钳位。实板输入高电平与电气兼容性仍需测量确认，本次软件测试不构成硬件验收。
旧固件缺少 `charge_api:1` 时客户端显示未知，不用电池电压推断充电状态。字段缺失、引脚不符、状态与电平不一致时也显示未知；断线或读取失败使旧指示失效。

## board-2 至 board-13 保护停止（历史版本）

board-2 当时的 HELLO / BOARD `revision` 为 `board-2`，`board_api:1` 和原协议身份保持不变；后续修订更换 revision，保留以下行为。
普通输出运行时约每20ms检查状态。脱落、低压或两者同时发生时，先关闭BOOST，再执行两路 `stopAll()`；成功后清除 ARM/运行状态并撤销输出时限，保留 EN、初始化、已上传波形和故障标志。不调用 END/复位、不自动恢复输出。
设备上报 `event:stopped`，reason 分别为 `lead_off` / `low_voltage` / `low_voltage_and_lead_off`，附 `configuration_preserved:true`、`running1:0,running2:0` 和 `fault` 快照。
恢复流程：处理触发原因，`CLEAR 1` 清脱落或 `CLEAR 0` 清低压（两种故障需分别清），读取 STATUS 确认，再手动 ARM / START；网页启动按钮自动执行其正常 ARM / START 流程。不必重新 BEGIN / 上传。启动前仍检查故障，不会自动清除或忽略故障。
停止寄存器操作失败则升级为 `shutdown / protection_stop_failed` 并附故障快照。状态读取失败、断线/心跳超时、显式 END/RESET、RAW到期等仍关闭 EN/BOOST 并使配置失效。RAW寄存器模式仍不进行普通检测轮询；本次未改变专家模式。
这不是断点续播：再次 START 从波形开始执行。board-1 及更早固件的检测故障仍走 shutdown。

## 传输和会话

### board-1 板载接口扩展

协议版本仍为1，HELLO 的 `firmware` 仍为 `dogolab-c6-raw-1.0`；新修订附加 `revision:"board-1", board_api:1`。仅声明此能力时客户端才启用板载页面，旧固件不支持下列命令。

| 请求（不含 ID） | 成功应答的附加字段 / 行为 |
| --- | --- |
| `BOARD` | `adc_mv`, `battery_mv`, `battery_percent`, `battery_estimated:true`, `imu_ready`(0/1), `imu_address`, `sda:4`, `scl:5`, `led1`, `led2`, `led_auto:true`, `key_down`(0/1), `revision`, `board_api` |
| `IMUINIT` | 探测 I²C 0x68/0x69 并初始化 BMI270，返回下列4个配置字段；不初始化 NNC、不启动输出 |
| `IMU` | `accel_g:[x,y,z]`, `gyro_dps:[x,y,z]`, `sensor_ms`, `uptime_ms`；须先成功 IMUINIT |
| `IMUCONFIG` | 读取 `acc_range`, `acc_odr`, `gyro_range`, `gyro_odr` |
| `IMUCONFIG acc_range acc_odr gyro_range gyro_odr` | 写入并读回上述4字段；读回不一致、库操作失败则报错，写入失败后需重新 IMUINIT |

`BOARD` 电池取8次校准 ADC 毫伏均值，`battery_mv = adc_mv ×2`；百分比为截断整数 `(battery_mv−3200)/10`，限制0–100，仅作未标定估算。`led1/led2` 是十进制24位 `0xRRGGBB` 请求颜色，不是光学读回。BOARD 不要求 BEGIN / IMUINIT。

IMU 配置编码（无符号整数）：

- acc_range：0/1/2/3 → ±2/4/8/16 g。
- acc_odr：1…12 → 0.78125、1.5625、3.125、6.25、12.5、25、50、100、200、400、800、1600 Hz。
- gyro_range：0/1/2/3/4 → ±2000/1000/500/250/125 °/s。
- gyro_odr：6…13 → 25、50、100、200、400、800、1600、3200 Hz。

这是 Bosch 枚举范围；滤波和性能模式沿用初始化默认值，不保证所有枚举组合被接受。错误通过 `ok:false,error` 返回，库错误可能附加 `imu_error`。没有任意 IMU 寄存器写命令。

IMUINIT 会加载配置块，仅允许停止、未 ARM、非 RAW 且 NNC EN14 为低时执行；已 BEGIN 时请由用户显式 END，不自动结束会话。IMUCONFIG 写入仅允许停止、未 ARM、非 RAW。这类拒绝不会发出 shutdown；不修改原输出截止、心跳或断线关断规则。初始化完成后若需要 NNC，请重新 BEGIN/上传。

IMUCONFIG/IMU 数据不持久化到 NVS；重新上电需重新初始化。Web 每秒轮询是显示刷新率，不是传感器 ODR，也不是连续无丢样采集。

### 传输参数

USB CDC：115200、8N1，无硬件流控；本板是原生USB/JTAG，打开时DTR=true、RTS=false，避免意外复位。

BLE设备名 `NNC6521-C6-RAW`，NUS式字节流：

| 项目 | UUID | 属性 |
| --- | --- | --- |
| 服务 | `6e400001-b5a3-f393-e0a9-e50e24dcca9e` | 广播主包包含服务UUID |
| RX（主机→设备） | `6e400002-b5a3-f393-e0a9-e50e24dcca9e` | Write with response |
| TX（设备→主机） | `6e400003-b5a3-f393-e0a9-e50e24dcca9e` | Notify |

先订阅TX再写RX。客户端按20字节分片写入可兼容MTU23；设备通知也按最多20字节分片。
分片边界不是命令边界，必须累积至换行。连接参数与硬件地址不应作为固定协议字段。
无配对鉴权，限受控台架使用。

USB/BLE共用一个控制拥有者；先发数据的一方获得会话，另一方的命令不会交叉执行，可能无应答超时。
结束发送END，然后RELEASE，再关闭连接。RELEASE先关机、排出应答后回收会话；BLE断开立即请求关断。
USB COM关闭不能可靠从原生USB连接标志判断，异常退出依靠HB超时关机、3秒无接收回收控制权。

## 编码与状态

```text
请求ID COMMAND 无符号十进制参数 ...\n
```

ID为1–4294967295，命令大写，最多24个参数；整行最多255字节，不含LF，允许CRLF。
设备不接受`0x`文本、负数或小数；Web先将十六进制输入转换成十进制。
响应为JSON行，按ID匹配，不按先后位置匹配。ID0是事件或无法确定ID的帧错误。

```json
{"id":1,"ok":true,"protocol":1,"firmware":"dogolab-c6-raw-1.0","max_samples":128,"watchdog_ms":1500}
{"id":2,"ok":false,"error":"BEGIN required"}
{"id":0,"event":"stopped","reason":"lead_off","running1":0,"running2":0,"configuration_preserved":true,"fault":{"analog":0,"lead":17,"wave1":0,"wave2":1}}
```

HELLO不初始化。BEGIN后才能配置；暂存WAVE/DATA不启动，APPLY验证并上传。
修改波形后applied失效，重新APPLY才能START。普通输出到期或STOP保留初始化/波形配置；
END、RESET、RAW会话到期、不可确认停止的故障和失联会使配置失效；board-2检测类保护停止保留配置，详见上文。RAW写不能与普通配置状态混用。
HB至少每1500ms内成功到达一次，建议350ms，并穿插于批量上传；任何其他命令不代替HB。
Web 1.0.2：本地参数错误或设备拒绝命令只中止本次操作并提示，不因此自动 END。
已成功执行的步骤不回滚；部分上传使对应通道需要重传。通知丢失/响应超时由客户端关闭故障链路，设备保留自身失联截止。
明确 END、断开或撤销输出许可仍执行关闭；不自动重试 START 或原始写入。

## 基础与输出命令

| 命令 | 参数 / 行为 |
| --- | --- |
| HELLO | 返回protocol、firmware、max_samples、watchdog_ms |
| INFO | 返回SPI速率、板级引脚、initialized/raw/armed、en_level/reset_level/boost、transport（1 USB / 2 BLE） |
| HB | 刷新心跳 |
| BEGIN | SPI Hz、源时钟Hz、SPI读等待µs、上电等待ms、复位低电平ms；范围100000–16000000、1–10000000、0–16000、0–1000、1–1000；实际SPI必须可生成 |
| END | 停止、EN低、BOOST低、配置失效 |
| RELEASE | END语义并在应答排出后释放传输拥有权 |
| RESET | END并触发NNC硬件复位，不重启ESP |
| ARM | 0关闭；1在已初始化且空闲状态允许显式启动 |
| START | 模式1 CH1 / 2 CH2 / 3同步双路 / 4依次独立双路；时长1–30000ms。需ARM和相关通道APPLY |
| STOP | 0全部 / 1 CH1 / 2 CH2；RAW模式等同关机。同步模式的停机语义由驱动处理 |
| STATUS | analog、lead、wave1/2原始状态，running1/2、applied1/2；仅普通已初始化状态 |
| CLOCK | 分频指数0–7、时钟输出0/1；不产生外部时钟 |
| TICKS | 微秒，按驱动当前时钟换算ticks |

BEGIN不打开BOOST。START先升压20ms；普通输出停止关闭BOOST但可保留EN与配置。
所有电流为标称量，不是软件采集的实测值。原始幅值码及倍率不会被转换为郊狼强度。

## 波形命令

`WRESET 通道`：清空该通道暂存标记，恢复默认配置。
`DATA 通道 起始地址 样点...`：地址0–127，每条1–16个0–255样点。
`APPLY 通道 点数`：1–128点，所有样点必须已到齐；非对称模式需128点。

`WAVE 通道` 后21个参数按下表顺序排列（通道为1/2）：

| 顺序 | 字段 | 范围 |
| --- | --- | --- |
| 1–4 | asymmetric、positiveEnabled、negativeEnabled、sourceBEnabled | 各0/1 |
| 5–6 | positiveTicks、negativeTicks | 1–65535，单样点间隔 |
| 7 | restTicks | 0–65535 |
| 8 | silentTicks | 0–16777215 |
| 9 | phaseDelayTicks | 0–65535 |
| 10–11 | positiveShift、negativeShift | 0–8，右移位数 |
| 12–13 | positiveOffset、negativeOffset | 0–255，右移后加偏移 |
| 14 | gain | 1 / 2 / 4 / 8 / 16 |
| 15 | maxCurrentMicroamps | 1–100000，参数校验上限，不是硬件测量反馈 |
| 16 | alternating | 0/1 |
| 17–18 | alternatingPeriodTicks、alternatingSilentTicks | 0–65535 |
| 19 | dischargeTicks | 0–63 |
| 20–21 | dischargePositive、dischargeNegative | 各0/1 |

至少启用一个半周；AM需正相、Source B、非零AM周期，关闭负相和非对称。
普通标称电流换算：`((sample >> shift) + offset) × gain × 25.5µA`；变换后的码不得超过255。
参数范围合法不等于36V、当前负载或散热条件下均可用。不得将100000µA检查上限理解为本板已验证100mA。

## 检测 / 中断

| 命令 | 参数 |
| --- | --- |
| LEAD | 通道掩码0–3、高阈值0–4095、延时ticks（uint32）、计数1–255、VDAC1/2各0–1023、模式0双/1高/2低、延时使能0/1、中断使能0/1、可选低阈值0–4095（需 lead_low=true） |
| LVD | 电路使能0/1、阈值原始码0–4、中断使能0/1 |
| WIRQ | 通道、使能0/1、第一地址0–127、第二地址0–127、计数0–255 |
| CLEAR | `0`低压；`1`脱落；`2 通道 清第一0/1 清第二0/1`波形中断 |
| IRQ | 0读取INTB电平及上升/下降边沿计数；1读取并清计数 |

LEAD/LVD/WIRQ只在普通初始化、空闲状态配置。默认BEGIN未开启LEAD/LVD。
检测状态为原始寄存器值；不将VDAC码称为mV，不将数字阈值称为接触电阻。

Web 1.2.0 的动态设置是上位机策略，未增加固件命令：普通运行按钮在启动前可发送 `LEAD → ARM → START`。
数字阈值按已上传波形标称峰值计算，检测mask与本次启动通道取交集；max/min/指定通道决定共享阈值来源。
VDAC只有填写各路可靠mV/码及零码标定值后才能自动换算；SR/标定/比例只保存在上位机系统设置JSON，不作为独立协议字段发送。
参数或计算无效时不发送启动序列；LEAD失败不继续ARM/START，不因此自动END。运行中不逐点更新，手工终端/RAW不自动注入此策略。
`threshold/32` mA是数字阈值的参考电流，不是模拟门槛或实测负载电流。

## 专家寄存器与OTP

| 命令 | 参数 / 行为 |
| --- | --- |
| READ | bank0通用 / 1波形、地址0–255；驱动拒绝保留地址；返回value |
| RAWARM | 无参数默认2000ms/不允许输出；或`时长100–30000ms 允许输出0/1`；后者为1时还需ARM |
| WRITE | bank、地址、字节0–255；必须RAW会话，按原始语义写入 |
| MASK | bank、地址、mask0–255、value0–255；只改mask位；W28/W68和G3A做已知读写位转换 |
| OTP | 通道1/2、索引0–24；普通初始化且空闲状态只读16位工厂原始值 |

RAWARM停止普通AWG并使两路applied失效。窗口不能通过WRITE/HB延长；到期EN/BOOST关闭。
无输出RAW会话拒绝G03 bit0、G41/G42 bit3及W01/W41 bit0输出使能位。
允许RAW输出时不执行高层幅值校验或普通故障轮询；必须自行理解寄存器作用，限假负载调试。
OTP接口不提供烧写、擦除或自动应用校准。

Web脚本的WAIT与EXPECT是主机功能，不是固件命令；EXPECT转换为READ并在主机比较。
页面脚本结束自动END。脚本WAIT期间仍发送HB，页面取消任务后不再执行剩余命令。

## 截止与事件

普通运行每20ms读取已配置的低压/脱落状态；board-2触发时停止输出、保留配置，发送stopped及停机前fault快照。只有停止失败才升级为shutdown；旧修订直接shutdown。
RAW模式沿用原例程的手动控制，不执行该轮询。心跳、传输错误和截止始终生效。
普通到期发送`event:stopped, reason:duration_elapsed`；RAW到期发送shutdown。
另有5ms周期定时器，在主循环超过300ms未服务或输出超过截止+25ms余量时拉低EN/BOOST，
之后发送`independent_cutoff`。软件/MCU故障仍可能令保护失效，不能代替硬件保护。
配置读回错误、非法长帧、传输缓冲溢出、BLE断开也关闭输出。
