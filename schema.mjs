// Field order and register catalogue adapted from NNC6521-ardlib ESP32C6Bringup, 2026-12-02.
// Notes are reference annotations, not certification of this board's physical behaviour.
export const schema = {
  "wave": [
    [
      "asymmetric",
      "非对称 64+64",
      0,
      0,
      1
    ],
    [
      "positiveEnabled",
      "正半周使能",
      1,
      0,
      1
    ],
    [
      "negativeEnabled",
      "负半周使能",
      1,
      0,
      1
    ],
    [
      "sourceBEnabled",
      "Source B 使能",
      1,
      0,
      1
    ],
    [
      "positiveTicks",
      "正点间隔 ticks",
      200,
      1,
      65535
    ],
    [
      "negativeTicks",
      "负点间隔 ticks",
      200,
      1,
      65535
    ],
    [
      "restTicks",
      "死区 ticks",
      20,
      0,
      65535
    ],
    [
      "silentTicks",
      "静默 ticks",
      19180,
      0,
      16777215
    ],
    [
      "phaseDelayTicks",
      "相位延时 ticks",
      0,
      0,
      65535
    ],
    [
      "positiveShift",
      "正半周右移位数",
      0,
      0,
      8
    ],
    [
      "negativeShift",
      "负半周右移位数",
      0,
      0,
      8
    ],
    [
      "positiveOffset",
      "正偏移码",
      0,
      0,
      255
    ],
    [
      "negativeOffset",
      "负偏移码",
      0,
      0,
      255
    ],
    [
      "gain",
      "倍率 1/2/4/8/16",
      1,
      1,
      16
    ],
    [
      "maxCurrentMicroamps",
      "标称电流上限 µA",
      100000,
      1,
      100000
    ],
    [
      "alternating",
      "交变 AM 使能",
      0,
      0,
      1
    ],
    [
      "alternatingPeriodTicks",
      "交变周期 ticks",
      0,
      0,
      65535
    ],
    [
      "alternatingSilentTicks",
      "交变间隔 ticks",
      0,
      0,
      65535
    ],
    [
      "dischargeTicks",
      "放电 ticks",
      0,
      0,
      63
    ],
    [
      "dischargePositive",
      "正半周放电",
      0,
      0,
      1
    ],
    [
      "dischargeNegative",
      "负半周放电",
      0,
      0,
      1
    ]
  ],
  "begin": [
    [
      "spiHz",
      "SPI Hz",
      1000000,
      100000,
      16000000
    ],
    [
      "sourceHz",
      "源时钟 Hz",
      2000000,
      1,
      10000000
    ],
    [
      "readDelay",
      "读等待 µs",
      100,
      0,
      16000
    ],
    [
      "startup",
      "启动等待 ms",
      20,
      0,
      1000
    ],
    [
      "reset",
      "复位低电平 ms",
      5,
      1,
      1000
    ]
  ],
  "lead": [
    [
      "mask",
      "检测通道掩码 0..3",
      0,
      0,
      3
    ],
    [
      "threshold",
      "高阈值 G31/G32",
      240,
      0,
      4095
    ],
    [
      "delay",
      "延时原始计数",
      240,
      0,
      4294967295
    ],
    [
      "count",
      "计数阈值",
      2,
      1,
      255
    ],
    [
      "vdac1",
      "CH1 VDAC 码",
      2,
      0,
      1023
    ],
    [
      "vdac2",
      "CH2 VDAC 码",
      2,
      0,
      1023
    ],
    [
      "mode",
      "检测模式",
      1,
      0,
      2
    ],
    [
      "delayEn",
      "延时使能",
      1,
      0,
      1
    ],
    [
      "irq",
      "检测中断使能",
      1,
      0,
      1
    ],
    [
      "low",
      "低阈值 G33/G34（实验）",
      16,
      0,
      4095
    ]
  ],
  "registers": [
    {
      "bank": 0,
      "address": 1,
      "name": "PMU / 休眠 / 模块复位",
      "fields": [
        [
          "脱落模块复位",
          7,
          1,
          1
        ],
        [
          "关闭脱落时钟",
          6,
          1,
          1
        ],
        [
          "波形模块复位",
          5,
          1,
          1
        ],
        [
          "关闭波形时钟",
          4,
          1,
          1
        ],
        [
          "唤醒请求",
          2,
          1,
          1
        ],
        [
          "休眠",
          1,
          1,
          1
        ],
        [
          "PMU使能",
          0,
          1,
          1
        ]
      ],
      "note": "复位位应先置1再清0；休眠/时钟关闭可能中断SPI，使用END或硬件复位恢复。",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 2,
      "name": "时钟控制",
      "fields": [
        [
          "时钟输出",
          3,
          1,
          1
        ],
        [
          "分频指数 /2^n",
          0,
          3,
          7
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 3,
      "name": "全局同步使能",
      "fields": [
        [
          "同时启动两路",
          0,
          1,
          1
        ]
      ],
      "note": "输出操作受固件输出锁控制。",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 35,
      "name": "比较器输出映射2",
      "fields": [
        [
          "选择COMP2",
          1,
          1,
          1
        ],
        [
          "输出使能",
          0,
          1,
          1
        ]
      ],
      "note": "A/3修订记录删除输出管脚，但p22保留寄存器；映射未验证。",
      "experimental": true
    },
    {
      "bank": 0,
      "address": 48,
      "name": "脱落检测控制",
      "fields": [
        [
          "CH2 VDAC上电",
          5,
          1,
          1
        ],
        [
          "CH1 VDAC上电",
          4,
          1,
          1
        ],
        [
          "检测0双/1高/2低/3双",
          2,
          2,
          3
        ],
        [
          "禁用延时",
          0,
          1,
          1
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 49,
      "name": "脱落高阈值低8位",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 50,
      "name": "脱落高阈值高4位",
      "fields": [
        [
          "高4位",
          0,
          4,
          15
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 51,
      "name": "脱落低阈值低字节",
      "fields": [["值",0,8,255]],
      "note": "仅适用于支持独立低阈值的固件。",
      "experimental": true
    },
    {
      "bank": 0,
      "address": 52,
      "name": "脱落低阈值高字节",
      "fields": [["值",0,8,255]],
      "note": "位宽和判定方式待确认，不能按高阈值换算电流。",
      "experimental": true
    },
    {
      "bank": 0,
      "address": 53,
      "name": "脱落延时[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 54,
      "name": "脱落延时[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 55,
      "name": "脱落延时[23:16]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 56,
      "name": "脱落延时[31:24]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 57,
      "name": "脱落计数阈值",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 58,
      "name": "脱落中断",
      "fields": [
        [
          "中断使能",
          4,
          1,
          1
        ]
      ],
      "note": "bit0状态只读；清除使用bit1的0→1→0序列，见脚本模板。",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 64,
      "name": "HSI / LVD",
      "fields": [
        [
          "内部2MHz使能",
          1,
          1,
          1
        ],
        [
          "低压检测使能",
          0,
          1,
          1
        ]
      ],
      "note": "当前CLKSEL接地。关闭HSI可能丢失通信；不得把源频率输入框当作外部时钟。",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 65,
      "name": "CH1 模拟单元",
      "fields": [
        [
          "VDAC使能",
          4,
          1,
          1
        ],
        [
          "IDAC使能",
          3,
          1,
          1
        ],
        [
          "比较器使能",
          2,
          1,
          1
        ],
        [
          "检测运放使能",
          1,
          1,
          1
        ],
        [
          "驱动放大器使能",
          0,
          1,
          1
        ]
      ],
      "note": "正式启动同时使能IDAC和驱动放大器；输出操作需要解锁。",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 66,
      "name": "CH2 模拟单元",
      "fields": [
        [
          "VDAC使能",
          4,
          1,
          1
        ],
        [
          "IDAC使能",
          3,
          1,
          1
        ],
        [
          "比较器使能",
          2,
          1,
          1
        ],
        [
          "检测运放使能",
          1,
          1,
          1
        ],
        [
          "驱动放大器使能",
          0,
          1,
          1
        ]
      ],
      "note": "正式启动同时使能IDAC和驱动放大器；输出操作需要解锁。",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 67,
      "name": "比较器输出映射1",
      "fields": [
        [
          "映射码13=COMP1",
          1,
          4,
          15
        ],
        [
          "输出使能",
          0,
          1,
          1
        ]
      ],
      "note": "A/3删除了相关输出管脚，此项仅供核查寄存器，不承诺管脚存在。",
      "experimental": true
    },
    {
      "bank": 0,
      "address": 68,
      "name": "低压阈值原始码",
      "fields": [
        [
          "阈值码0..4（电压映射待核验）",
          0,
          3,
          4
        ]
      ],
      "note": "本板3.3V下码0/1不触发，码2/3/4触发，与A/3标称映射矛盾；必须扫电源电压验证后用于保护。",
      "experimental": true
    },
    {
      "bank": 0,
      "address": 69,
      "name": "CH1 VDAC低8位",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 70,
      "name": "CH1 VDAC / 比较器",
      "fields": [
        [
          "缓冲运放",
          4,
          1,
          1
        ],
        [
          "比较对象来自外部",
          3,
          1,
          1
        ],
        [
          "斩波运放",
          2,
          1,
          1
        ],
        [
          "VDAC高2位",
          0,
          2,
          3
        ]
      ],
      "note": "VDAC为原始码；外部比较对象接法需依据具体芯片管脚资料确认。",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 71,
      "name": "CH2 VDAC低8位",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 72,
      "name": "CH2 VDAC / 比较器",
      "fields": [
        [
          "缓冲运放",
          4,
          1,
          1
        ],
        [
          "比较对象来自外部",
          3,
          1,
          1
        ],
        [
          "斩波运放",
          2,
          1,
          1
        ],
        [
          "VDAC高2位",
          0,
          2,
          3
        ]
      ],
      "note": "VDAC为原始码；外部比较对象接法需依据具体芯片管脚资料确认。",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 82,
      "name": "模拟中断使能",
      "fields": [
        [
          "CH2直接比较器中断",
          2,
          1,
          1
        ],
        [
          "CH1直接比较器中断",
          1,
          1,
          1
        ],
        [
          "低压中断",
          0,
          1,
          1
        ]
      ],
      "note": "启用计数后的脱落中断时，应关闭对应直接比较器中断。",
      "experimental": false
    },
    {
      "bank": 0,
      "address": 83,
      "name": "模拟中断状态",
      "fields": [
        [
          "低压状态写1清除",
          0,
          1,
          1
        ]
      ],
      "note": "bit2/1分别为CH2/CH1比较器只读状态；不可通过写值制造硬件故障。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 0,
      "name": "CH1 波形配置",
      "fields": [
        [
          "禁用正半周",
          7,
          1,
          1
        ],
        [
          "多电极必须为1",
          6,
          1,
          1
        ],
        [
          "AM交变",
          4,
          1,
          1
        ],
        [
          "Source B",
          3,
          1,
          1
        ],
        [
          "静默",
          2,
          1,
          1
        ],
        [
          "负半周",
          1,
          1,
          1
        ],
        [
          "死区",
          0,
          1,
          1
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 1,
      "name": "CH1 波形控制/内部预置",
      "fields": [
        [
          "参考AM辅助位[待核验]",
          7,
          1,
          1
        ],
        [
          "非对称64+64[本板实测]",
          6,
          1,
          1
        ],
        [
          "0内部正弦/1脉冲/2三角/3自定义",
          1,
          2,
          3
        ],
        [
          "AWG启动",
          0,
          1,
          1
        ]
      ],
      "note": "本板非对称使用bit6：0x47运行、0x46停止；A/3的bit7说明与实物不符。内部预置已被手册修订删除，仍属实验。",
      "experimental": true
    },
    {
      "bank": 1,
      "address": 2,
      "name": "CH1 样点数量",
      "fields": [
        [
          "点数0..128",
          0,
          8,
          128
        ]
      ],
      "note": "常规配置只用1..128；0的实际语义未明确。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 3,
      "name": "CH1 样点写地址",
      "fields": [
        [
          "地址0..127",
          0,
          7,
          127
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 4,
      "name": "CH1 样点数据",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "波形存储阵列读回机制未定义。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 5,
      "name": "CH1 死区[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 6,
      "name": "CH1 死区[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 7,
      "name": "CH1 静默[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 8,
      "name": "CH1 静默[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 9,
      "name": "CH1 静默[23:16]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 10,
      "name": "CH1 正点间隔[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 11,
      "name": "CH1 正点间隔[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 12,
      "name": "CH1 负点间隔[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 13,
      "name": "CH1 负点间隔[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 32,
      "name": "CH1 相位偏移[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 33,
      "name": "CH1 相位偏移[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 34,
      "name": "CH1 负缩放",
      "fields": [
        [
          "右移模式",
          7,
          1,
          1
        ],
        [
          "系数/右移次数",
          0,
          4,
          8
        ]
      ],
      "note": "不缩放写0x01，写0抑制输出；高层右移0自动映射为1。本板CH1正相右移1/2/3/8已测，其他组合仍需验收。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 35,
      "name": "CH1 负偏移",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 36,
      "name": "CH1 正缩放",
      "fields": [
        [
          "右移模式",
          7,
          1,
          1
        ],
        [
          "系数/右移次数",
          0,
          4,
          8
        ]
      ],
      "note": "不缩放写0x01，写0抑制输出；高层右移0自动映射为1。本板CH1正相右移1/2/3/8已测，其他组合仍需验收。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 37,
      "name": "CH1 正偏移",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 38,
      "name": "CH1 放电",
      "fields": [
        [
          "正放电",
          7,
          1,
          1
        ],
        [
          "负放电",
          6,
          1,
          1
        ],
        [
          "放电ticks",
          0,
          6,
          63
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 39,
      "name": "CH1 波形中断计数",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 40,
      "name": "CH1 波形中断状态/使能",
      "fields": [
        [
          "中断使能",
          0,
          1,
          1
        ]
      ],
      "note": "写bit0使能，读bit3为使能反馈；读bit2:0是通道标识。bit5/4为第二/第一命中，写bit2/1清除。字段编辑与MASK已做读写转换。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 41,
      "name": "CH1 第一中断地址",
      "fields": [
        [
          "地址",
          0,
          8,
          127
        ]
      ],
      "note": "样点地址0–127；128为点数，不是有效地址。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 42,
      "name": "CH1 第二中断地址",
      "fields": [
        [
          "地址",
          0,
          8,
          127
        ]
      ],
      "note": "样点地址0–127；128为点数，不是有效地址。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 43,
      "name": "CH1 AM周期[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 44,
      "name": "CH1 AM周期[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 45,
      "name": "CH1 AM间隔[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 46,
      "name": "CH1 AM间隔[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 49,
      "name": "CH1 电流倍率",
      "fields": [
        [
          "0=X16/1=X8/2=X4/3=X2/4=X1",
          4,
          3,
          4
        ]
      ],
      "note": "实际电流必须用仪器测量；原始操作不执行标称幅值限制。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 64,
      "name": "CH2 波形配置",
      "fields": [
        [
          "禁用正半周",
          7,
          1,
          1
        ],
        [
          "多电极必须为1",
          6,
          1,
          1
        ],
        [
          "AM交变",
          4,
          1,
          1
        ],
        [
          "Source B",
          3,
          1,
          1
        ],
        [
          "静默",
          2,
          1,
          1
        ],
        [
          "负半周",
          1,
          1,
          1
        ],
        [
          "死区",
          0,
          1,
          1
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 65,
      "name": "CH2 波形控制/内部预置",
      "fields": [
        [
          "参考AM辅助位[待核验]",
          7,
          1,
          1
        ],
        [
          "非对称64+64[本板实测]",
          6,
          1,
          1
        ],
        [
          "0内部正弦/1脉冲/2三角/3自定义",
          1,
          2,
          3
        ],
        [
          "AWG启动",
          0,
          1,
          1
        ]
      ],
      "note": "本板非对称使用bit6：0x47运行、0x46停止；A/3的bit7说明与实物不符。内部预置已被手册修订删除，仍属实验。",
      "experimental": true
    },
    {
      "bank": 1,
      "address": 66,
      "name": "CH2 样点数量",
      "fields": [
        [
          "点数0..128",
          0,
          8,
          128
        ]
      ],
      "note": "常规配置只用1..128；0的实际语义未明确。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 67,
      "name": "CH2 样点写地址",
      "fields": [
        [
          "地址0..127",
          0,
          7,
          127
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 68,
      "name": "CH2 样点数据",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "波形存储阵列读回机制未定义。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 69,
      "name": "CH2 死区[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 70,
      "name": "CH2 死区[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 71,
      "name": "CH2 静默[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 72,
      "name": "CH2 静默[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 73,
      "name": "CH2 静默[23:16]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 74,
      "name": "CH2 正点间隔[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 75,
      "name": "CH2 正点间隔[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 76,
      "name": "CH2 负点间隔[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 77,
      "name": "CH2 负点间隔[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 96,
      "name": "CH2 相位偏移[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 97,
      "name": "CH2 相位偏移[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 98,
      "name": "CH2 负缩放",
      "fields": [
        [
          "右移模式",
          7,
          1,
          1
        ],
        [
          "系数/右移次数",
          0,
          4,
          8
        ]
      ],
      "note": "不缩放写0x01，写0抑制输出；高层右移0自动映射为1。本板CH1正相右移1/2/3/8已测，其他组合仍需验收。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 99,
      "name": "CH2 负偏移",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 100,
      "name": "CH2 正缩放",
      "fields": [
        [
          "右移模式",
          7,
          1,
          1
        ],
        [
          "系数/右移次数",
          0,
          4,
          8
        ]
      ],
      "note": "不缩放写0x01，写0抑制输出；高层右移0自动映射为1。本板CH1正相右移1/2/3/8已测，其他组合仍需验收。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 101,
      "name": "CH2 正偏移",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 102,
      "name": "CH2 放电",
      "fields": [
        [
          "正放电",
          7,
          1,
          1
        ],
        [
          "负放电",
          6,
          1,
          1
        ],
        [
          "放电ticks",
          0,
          6,
          63
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 103,
      "name": "CH2 波形中断计数",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 104,
      "name": "CH2 波形中断状态/使能",
      "fields": [
        [
          "中断使能",
          0,
          1,
          1
        ]
      ],
      "note": "写bit0使能，读bit3为使能反馈；读bit2:0是通道标识。bit5/4为第二/第一命中，写bit2/1清除。字段编辑与MASK已做读写转换。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 105,
      "name": "CH2 第一中断地址",
      "fields": [
        [
          "地址",
          0,
          8,
          127
        ]
      ],
      "note": "样点地址0–127；128为点数，不是有效地址。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 106,
      "name": "CH2 第二中断地址",
      "fields": [
        [
          "地址",
          0,
          8,
          127
        ]
      ],
      "note": "样点地址0–127；128为点数，不是有效地址。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 107,
      "name": "CH2 AM周期[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 108,
      "name": "CH2 AM周期[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 109,
      "name": "CH2 AM间隔[7:0]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 110,
      "name": "CH2 AM间隔[15:8]",
      "fields": [
        [
          "值",
          0,
          8,
          255
        ]
      ],
      "note": "小端；单位为PCLK ticks。零点间隔仅供手册边界实验。",
      "experimental": false
    },
    {
      "bank": 1,
      "address": 113,
      "name": "CH2 电流倍率",
      "fields": [
        [
          "0=X16/1=X8/2=X4/3=X2/4=X1",
          4,
          3,
          4
        ]
      ],
      "note": "实际电流必须用仪器测量；原始操作不执行标称幅值限制。",
      "experimental": false
    }
  ],
  "recipes": {
    "时钟读写（无输出）": "READ 0 0x02\nWRITE 0 0x02 3\nREAD 0 0x02\nEXPECT 0 0x02 3\nWRITE 0 0x02 0",
    "PMU休眠→唤醒（实验）": "MASK 0 0x01 0x06 0x02\nWAIT 100\nMASK 0 0x01 0x06 0x04\nWAIT 100\nMASK 0 0x01 0x06 0\nREAD 0 0x01",
    "波形模块独立复位": "MASK 0 0x01 0x20 0x20\nWAIT 10\nMASK 0 0x01 0x20 0\nREAD 1 0x01\nREAD 1 0x41",
    "脱落模块独立复位": "MASK 0 0x01 0x80 0x80\nWAIT 10\nMASK 0 0x01 0x80 0\nREAD 0 0x3A",
    "波形模块时钟门控": "MASK 0 0x01 0x10 0x10\nREAD 0 0x01\nWAIT 100\nMASK 0 0x01 0x10 0\nREAD 0 0x01",
    "脱落模块时钟门控": "MASK 0 0x01 0x40 0x40\nREAD 0 0x01\nWAIT 100\nMASK 0 0x01 0x40 0\nREAD 0 0x01",
    "清脱落中断": "MASK 0 0x3A 0x02 0\nMASK 0 0x3A 0x02 2\nMASK 0 0x3A 0x02 0\nREAD 0 0x3A",
    "直接比较器中断使能（不使能IDAC）": "MASK 0 0x3A 0x10 0\nMASK 0 0x52 0x06 0x06\nREAD 0 0x53\nWAIT 100\nIRQ 0",
    "低压原始码0/INTB观察[电压未校准]": "MASK 0 0x40 1 1\nWRITE 0 0x44 0\nMASK 0 0x52 1 1\nWAIT 200\nREAD 0 0x53\nIRQ 0\nWRITE 0 0x53 1",
    "低压原始码4/INTB观察[电压未校准]": "MASK 0 0x40 1 1\nWRITE 0 0x44 4\nMASK 0 0x52 1 1\nWAIT 200\nREAD 0 0x53\nIRQ 0"
  },
  "selftest": [
    {
      "command": "END",
      "args": [],
      "expect": null
    },
    {
      "command": "BEGIN",
      "args": [
        1000000,
        2000000,
        100,
        20,
        5
      ],
      "expect": null
    },
    {
      "command": "CLOCK",
      "args": [
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        2
      ],
      "expect": {
        "value": 0
      }
    },
    {
      "command": "TICKS",
      "args": [
        64
      ],
      "expect": {
        "ticks": 128
      }
    },
    {
      "command": "CLOCK",
      "args": [
        1,
        0
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        2
      ],
      "expect": {
        "value": 1
      }
    },
    {
      "command": "TICKS",
      "args": [
        64
      ],
      "expect": {
        "ticks": 64
      }
    },
    {
      "command": "CLOCK",
      "args": [
        2,
        0
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        2
      ],
      "expect": {
        "value": 2
      }
    },
    {
      "command": "TICKS",
      "args": [
        64
      ],
      "expect": {
        "ticks": 32
      }
    },
    {
      "command": "CLOCK",
      "args": [
        3,
        0
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        2
      ],
      "expect": {
        "value": 3
      }
    },
    {
      "command": "TICKS",
      "args": [
        64
      ],
      "expect": {
        "ticks": 16
      }
    },
    {
      "command": "CLOCK",
      "args": [
        4,
        0
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        2
      ],
      "expect": {
        "value": 4
      }
    },
    {
      "command": "TICKS",
      "args": [
        64
      ],
      "expect": {
        "ticks": 8
      }
    },
    {
      "command": "CLOCK",
      "args": [
        5,
        0
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        2
      ],
      "expect": {
        "value": 5
      }
    },
    {
      "command": "TICKS",
      "args": [
        64
      ],
      "expect": {
        "ticks": 4
      }
    },
    {
      "command": "CLOCK",
      "args": [
        6,
        0
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        2
      ],
      "expect": {
        "value": 6
      }
    },
    {
      "command": "TICKS",
      "args": [
        64
      ],
      "expect": {
        "ticks": 2
      }
    },
    {
      "command": "CLOCK",
      "args": [
        7,
        0
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        2
      ],
      "expect": {
        "value": 7
      }
    },
    {
      "command": "TICKS",
      "args": [
        64
      ],
      "expect": {
        "ticks": 1
      }
    },
    {
      "command": "CLOCK",
      "args": [
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "WRESET",
      "args": [
        1
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        1,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        1,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        0,
        0,
        40
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        1,
        2
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        1
      ],
      "expect": {
        "value": 6
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        2
      ],
      "expect": {
        "value": 2
      }
    },
    {
      "command": "WRESET",
      "args": [
        1
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        1,
        0,
        1,
        1,
        1,
        8,
        8,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        1,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        0,
        0,
        2,
        4,
        6,
        8,
        10,
        12,
        14,
        16,
        17,
        19,
        21,
        23,
        24,
        26,
        27
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        16,
        29,
        30,
        31,
        32,
        34,
        35,
        36,
        36,
        37,
        38,
        39,
        39,
        39,
        40,
        40,
        40
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        32,
        40,
        40,
        40,
        39,
        39,
        39,
        38,
        37,
        36,
        36,
        35,
        34,
        32,
        31,
        30,
        29
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        48,
        27,
        26,
        24,
        23,
        21,
        19,
        17,
        16,
        14,
        12,
        10,
        8,
        6,
        4,
        2,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        1,
        64
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        1
      ],
      "expect": {
        "value": 6
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        2
      ],
      "expect": {
        "value": 64
      }
    },
    {
      "command": "WRESET",
      "args": [
        1
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        1,
        0,
        1,
        1,
        1,
        8,
        8,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        1,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        0,
        0,
        1,
        3,
        4,
        5,
        6,
        8,
        9,
        10,
        11,
        13,
        14,
        15,
        17,
        18,
        19
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        16,
        20,
        22,
        23,
        24,
        25,
        27,
        28,
        29,
        30,
        32,
        33,
        34,
        36,
        37,
        38,
        39
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        32,
        39,
        38,
        37,
        36,
        34,
        33,
        32,
        30,
        29,
        28,
        27,
        25,
        24,
        23,
        22,
        20
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        48,
        19,
        18,
        17,
        15,
        14,
        13,
        11,
        10,
        9,
        8,
        6,
        5,
        4,
        3,
        1,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        1,
        64
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        1
      ],
      "expect": {
        "value": 6
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        2
      ],
      "expect": {
        "value": 64
      }
    },
    {
      "command": "WRESET",
      "args": [
        1
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        1,
        1,
        1,
        1,
        1,
        4,
        8,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        1,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        0,
        0,
        0,
        0,
        0,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        16,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        32,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        48,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        64,
        0,
        0,
        0,
        0,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        80,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        96,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        112,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        1,
        128
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        1
      ],
      "expect": {
        "value": 70
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        2
      ],
      "expect": {
        "value": 64
      }
    },
    {
      "command": "WRESET",
      "args": [
        1
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        1,
        0,
        1,
        0,
        1,
        2000,
        200,
        0,
        2000,
        0,
        0,
        0,
        0,
        0,
        1,
        100000,
        1,
        200,
        20,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        0,
        0,
        10,
        20,
        30,
        40,
        30,
        20,
        10
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        1,
        8
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        1
      ],
      "expect": {
        "value": 6
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        2
      ],
      "expect": {
        "value": 8
      }
    },
    {
      "command": "WRESET",
      "args": [
        1
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        1,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        1,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        1,
        1
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        49
      ],
      "expect": {
        "value": 64
      }
    },
    {
      "command": "WRESET",
      "args": [
        1
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        1,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        2,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        1,
        1
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        49
      ],
      "expect": {
        "value": 48
      }
    },
    {
      "command": "WRESET",
      "args": [
        1
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        1,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        4,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        1,
        1
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        49
      ],
      "expect": {
        "value": 32
      }
    },
    {
      "command": "WRESET",
      "args": [
        1
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        1,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        8,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        1,
        1
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        49
      ],
      "expect": {
        "value": 16
      }
    },
    {
      "command": "WRESET",
      "args": [
        1
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        1,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        16,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        1,
        1
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        49
      ],
      "expect": {
        "value": 0
      }
    },
    {
      "command": "WRESET",
      "args": [
        1
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        1,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        123,
        1,
        2,
        1,
        2,
        1,
        100000,
        0,
        0,
        0,
        3,
        1,
        1
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        1,
        0,
        0,
        20
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        1,
        2
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        32
      ],
      "expect": {
        "value": 123
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        34
      ],
      "expect": {
        "value": 130
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        35
      ],
      "expect": {
        "value": 2
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        36
      ],
      "expect": {
        "value": 129
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        37
      ],
      "expect": {
        "value": 1
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        38
      ],
      "expect": {
        "value": 195
      }
    },
    {
      "command": "WIRQ",
      "args": [
        1,
        1,
        1,
        127,
        2
      ],
      "expect": null
    },
    {
      "command": "CLEAR",
      "args": [
        2,
        1,
        1,
        1
      ],
      "expect": null
    },
    {
      "command": "WRESET",
      "args": [
        2
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        2,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        1,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        0,
        0,
        40
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        2,
        2
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        65
      ],
      "expect": {
        "value": 6
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        66
      ],
      "expect": {
        "value": 2
      }
    },
    {
      "command": "WRESET",
      "args": [
        2
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        2,
        0,
        1,
        1,
        1,
        8,
        8,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        1,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        0,
        0,
        2,
        4,
        6,
        8,
        10,
        12,
        14,
        16,
        17,
        19,
        21,
        23,
        24,
        26,
        27
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        16,
        29,
        30,
        31,
        32,
        34,
        35,
        36,
        36,
        37,
        38,
        39,
        39,
        39,
        40,
        40,
        40
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        32,
        40,
        40,
        40,
        39,
        39,
        39,
        38,
        37,
        36,
        36,
        35,
        34,
        32,
        31,
        30,
        29
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        48,
        27,
        26,
        24,
        23,
        21,
        19,
        17,
        16,
        14,
        12,
        10,
        8,
        6,
        4,
        2,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        2,
        64
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        65
      ],
      "expect": {
        "value": 6
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        66
      ],
      "expect": {
        "value": 64
      }
    },
    {
      "command": "WRESET",
      "args": [
        2
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        2,
        0,
        1,
        1,
        1,
        8,
        8,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        1,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        0,
        0,
        1,
        3,
        4,
        5,
        6,
        8,
        9,
        10,
        11,
        13,
        14,
        15,
        17,
        18,
        19
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        16,
        20,
        22,
        23,
        24,
        25,
        27,
        28,
        29,
        30,
        32,
        33,
        34,
        36,
        37,
        38,
        39
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        32,
        39,
        38,
        37,
        36,
        34,
        33,
        32,
        30,
        29,
        28,
        27,
        25,
        24,
        23,
        22,
        20
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        48,
        19,
        18,
        17,
        15,
        14,
        13,
        11,
        10,
        9,
        8,
        6,
        5,
        4,
        3,
        1,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        2,
        64
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        65
      ],
      "expect": {
        "value": 6
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        66
      ],
      "expect": {
        "value": 64
      }
    },
    {
      "command": "WRESET",
      "args": [
        2
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        2,
        1,
        1,
        1,
        1,
        4,
        8,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        1,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        0,
        0,
        0,
        0,
        0,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        16,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        32,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        48,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40,
        40
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        64,
        0,
        0,
        0,
        0,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        80,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        96,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        112,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20,
        20
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        2,
        128
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        65
      ],
      "expect": {
        "value": 70
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        66
      ],
      "expect": {
        "value": 64
      }
    },
    {
      "command": "WRESET",
      "args": [
        2
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        2,
        0,
        1,
        0,
        1,
        2000,
        200,
        0,
        2000,
        0,
        0,
        0,
        0,
        0,
        1,
        100000,
        1,
        200,
        20,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        0,
        0,
        10,
        20,
        30,
        40,
        30,
        20,
        10
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        2,
        8
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        65
      ],
      "expect": {
        "value": 6
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        66
      ],
      "expect": {
        "value": 8
      }
    },
    {
      "command": "WRESET",
      "args": [
        2
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        2,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        1,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        2,
        1
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        113
      ],
      "expect": {
        "value": 64
      }
    },
    {
      "command": "WRESET",
      "args": [
        2
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        2,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        2,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        2,
        1
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        113
      ],
      "expect": {
        "value": 48
      }
    },
    {
      "command": "WRESET",
      "args": [
        2
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        2,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        4,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        2,
        1
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        113
      ],
      "expect": {
        "value": 32
      }
    },
    {
      "command": "WRESET",
      "args": [
        2
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        2,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        8,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        2,
        1
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        113
      ],
      "expect": {
        "value": 16
      }
    },
    {
      "command": "WRESET",
      "args": [
        2
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        2,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        0,
        0,
        0,
        0,
        0,
        16,
        100000,
        0,
        0,
        0,
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        2,
        1
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        113
      ],
      "expect": {
        "value": 0
      }
    },
    {
      "command": "WRESET",
      "args": [
        2
      ],
      "expect": null
    },
    {
      "command": "WAVE",
      "args": [
        2,
        0,
        1,
        1,
        1,
        200,
        200,
        20,
        19180,
        123,
        1,
        2,
        1,
        2,
        1,
        100000,
        0,
        0,
        0,
        3,
        1,
        1
      ],
      "expect": null
    },
    {
      "command": "DATA",
      "args": [
        2,
        0,
        0,
        20
      ],
      "expect": null
    },
    {
      "command": "APPLY",
      "args": [
        2,
        2
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        1,
        96
      ],
      "expect": {
        "value": 123
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        98
      ],
      "expect": {
        "value": 130
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        99
      ],
      "expect": {
        "value": 2
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        100
      ],
      "expect": {
        "value": 129
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        101
      ],
      "expect": {
        "value": 1
      }
    },
    {
      "command": "READ",
      "args": [
        1,
        102
      ],
      "expect": {
        "value": 195
      }
    },
    {
      "command": "WIRQ",
      "args": [
        2,
        1,
        1,
        127,
        2
      ],
      "expect": null
    },
    {
      "command": "CLEAR",
      "args": [
        2,
        2,
        1,
        1
      ],
      "expect": null
    },
    {
      "command": "LEAD",
      "args": [
        3,
        240,
        240,
        2,
        2,
        2,
        1,
        1,
        1
      ],
      "expect": null
    },
    {
      "command": "CLEAR",
      "args": [
        1
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        65
      ],
      "expect": {
        "value": 22
      }
    },
    {
      "command": "READ",
      "args": [
        0,
        66
      ],
      "expect": {
        "value": 22
      }
    },
    {
      "command": "LVD",
      "args": [
        0,
        0,
        0
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        68
      ],
      "expect": {
        "value": 0
      }
    },
    {
      "command": "LVD",
      "args": [
        0,
        1,
        0
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        68
      ],
      "expect": {
        "value": 1
      }
    },
    {
      "command": "LVD",
      "args": [
        0,
        2,
        0
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        68
      ],
      "expect": {
        "value": 2
      }
    },
    {
      "command": "LVD",
      "args": [
        0,
        3,
        0
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        68
      ],
      "expect": {
        "value": 3
      }
    },
    {
      "command": "LVD",
      "args": [
        0,
        4,
        0
      ],
      "expect": null
    },
    {
      "command": "READ",
      "args": [
        0,
        68
      ],
      "expect": {
        "value": 4
      }
    },
    {
      "command": "CLEAR",
      "args": [
        0
      ],
      "expect": null
    },
    {
      "command": "STATUS",
      "args": [],
      "expect": null
    },
    {
      "command": "END",
      "args": [],
      "expect": null
    }
  ]
};
