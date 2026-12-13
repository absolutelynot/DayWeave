# 构建、调试与发布

日循采用 Android Java 外壳和包内 HTML、CSS、JavaScript。WebView 只提供本地资源与应用内图片。Android 部分处理原子写入、文件选择、图片管理、ML Kit 中文识别、通知和运动提示音。没有运行时网页服务。

## 准备环境

- Git、JDK 17、Android SDK Platform 36、Build Tools 35.0.0 和 Platform Tools。Gradle Wrapper 使用 8.11.1，首次安装依赖时需要联网。
- Node.js 24 用于运行不依赖第三方包的测试。Android Studio 可直接打开包含 `settings.gradle` 的目录。
- Windows 使用 PowerShell 5.1 或以上版本。在 `JAVA_HOME` 和 `ANDROID_HOME` 指定 JDK 与 SDK。也可放在仓库旁的 `DayWeave-Local\jdk` 和 `DayWeave-Local\sdk`，工具会自动识别。用 `DAYWEAVE_HOME` 可指定其他本地根目录。此目录应在仓库外。
- 开发者可用自己的设备、Android Studio 模拟器或 LDPlayer。启用本机 ADB 调试后运行 `adb devices -l` 查看设备序列号。不要开放公网调试端口。

### 日常调试

在仓库根目录执行下列命令。默认脚本构建后使用 `adb install -r` 安装并启动日循调试版。多台设备时请指定序列号。

```powershell
.\debug.cmd
.\debug.cmd -Serial emulator-5554 -Log
.\debug.cmd -Offline
```

如需固定 LDPlayer 实例，在本地根目录创建 `machine.json`。请先在多开器中新建指定名称的实例，配置本地 ADB，并按实际安装位置改路径。

```json
{
  "ldHome": "D:\\Apps\\LDPlayer9",
  "instance": "DayWeave"
}
```

脚本只选择指定名称的实例，必要时启动它。传入 `-Serial` 优先。`-NoBuild` 复用上一次构建产物，`-Offline` 仅对已缓存的依赖生效。遇到模拟器在线但不响应，检查对应实例并单独重启它。应用的两种包可以并存，调试版包名为 `app.dayweave.mobile.debug`，正式版为 `app.dayweave.mobile`。

- WebView 调试可在电脑 Chrome 打开 `chrome://inspect/#devices` 并选择日循调试版。正式版关闭 WebView 调试。
- Android 代码可在 Android Studio 中附加调试器。避免把包含健康记录或设备信息的日志贴进公开 Issue。
- 业务逻辑在 `app/src/main/assets`。`core.js` 处理日历、训练起点和统计，`strength.js` 处理逐项实绩与进阶，`program.js` 处理模板、周计划与单日替换，`growth.js` 从记录重算经验与徽章，`coachlogic.js` 处理跟练与计时，`fitdays.js` 将文字框转换为待核对的字段，`storage.js` 负责输入校验与计划合并。Android 源码在 `app/src/main/java/app/dayweave/mobile`。
- 使用[内置版 ML Kit 中文文字识别](https://developers.google.com/ml-kit/vision/text-recognition/v2/android)。模板匹配依赖几何位置、标签和范围校验。新增布局时请使用虚构的测试数据。

### 计划数据兼容性

- 旧数据无需迁移。可选的 `settings.program` 保存偏好和模板，周期力量日程按 `template` 引用模板。单日覆盖保存在 `days[date].swaps[ruleId]`。改周计划会分割日程的生效区间，原记录中的 `workout` 保存当时的目标及实绩。
- `growth.js` 按天调用 `strength.js` 的 `readDay`。`ability.js` 建立同项目基线，`standards.js` 提供成人参照和体育成绩，`trail.js` 计算 30 级的经验和能力条件，`medals.js` 保存徽章系列定义。可选的 `settings.medalPins` 只存最多三个徽章 ID，`days[date].norm` 只存用户核对过的成人测定结果及分组。计划合并保留本机同日成绩和本机选择。
- `node tools/decade.cjs` 验证 520 周不同频率的虚构记录，含固定负荷和长期维持的对照。Android 端按 UTF-8 字节限制数据文件到 32 MiB。保存前流式检查 JSON 外层结构，前端校验具体字段，导入数据由 WebView 一次领取，避免将整个文件作为脚本编译。
- 经验与等级按本地记录重新计算，无独立计数器。修改模板、恢复备份和重新打开页面都不会重复发放经验。测试使用虚构数据。调试时要确认包名以 `.debug` 结尾。

### 学习、测试与运动记录

- `study.js` 生成学习日程及汇总。`study.mode` 为 `with`、`free` 或 `clock`。关联项由 `core.js` 按当天实际存在的非学习日程定位，找不到时按随时项处理。内部排序时间不用于提醒。完成后用条目中的主题快照和 `amount`、`minutes` 汇总。导入计划时避免与本机的同类学习习惯重复。
- `assessment.js` 定义 12 组协议，`assessment-ui.js` 负责选择、前台计时与单项历史。只记录填写过的值。`0` 和缺失值不同，辅助测试不替代原动作的起步依据。
- `FitReader.workout` 分段解码运动长图，重叠区按文字框中线归属分段。`MediaBridge` 只将本次识别结果送给页面，跳过体测照片的暂存目录。`watch-ocr.js` 按标签、几何位置和单位选值。`activity.js` 对可保存字段做白名单及范围检查。识别错误可在确认页修改。测试只使用合成文字框，不能提交原图、定位信息或真实 OCR 输出。
- `wear` 可附属于快走、有氧条目或体测的步行部分。只有 `walk` 能写入快走与体测，`run`、`cycle`、`swim`、`boxing` 和 `other` 归入有氧。旧版未分类型的有氧在历史中归入其他有氧。`elapsed` 精确到秒，日统计仍读取四舍五入后的分钟数，最少计 1 分钟。平均心率和每公里配速与外层字段一致。游泳单独保存 `meters` 与 `swimPace`，骑行踏频单独用 `rpm`。同一次运动可合并，防止重复计时。见[录入、重复判定与比较说明](activity.md)。
- 新版可以读取旧版备份。新版专有字段可能超出旧版本的白名单，回退前请保留相应版本的独立备份。

### 排便记录兼容性

- 每个日期下新增可选的 `bowel` 数组。字段缺失表示没记录，空数组表示用户主动标记未排便。每条记录有全库唯一编号、本地开始时间和至少一个观察字段。时长 0 表示不到一分钟，121 表示超过 120 分钟，两者都不纳入时长均值。
- 新记录按所选日期和时间回看最近一次，跳过未排便标记。回填示例和手动改动只保存在草稿，旧记录进入编辑页时不补值。分数按原四项和记录时长重算，就医提示优先。
- 备份只保存原记录，不持久化分数和建议。恢复完整备份采用替换，导入计划按编号合并且本机优先，校正日期后不会从旧计划重复引入。已标记未排便的日期保持本机选择。数据格式和选项校验见 `bowel.js`、`storage.js` 和 `tests/bowel.test.cjs`。
- 调试版用虚构数据验证同日多次、跨日与夏令时、部分填写、缺失与零次、就医提示优先级、时段分布、删除与撤销、备份恢复。公开示例图仅使用合成数据。[使用和计分说明](bowel.md)需随规则调整同步更新。

### 点选数值

- `number-pick.js` 和 `number-pick.css` 为原生数字框加上点选入口。动作模式改变后，重新读取当前的次数或秒数单位。配速显示为分和秒，计时动作仍按整数秒保存。健康记录的参考值按表单所选日期向前查找，保留零次，跳过空项和未完成的活动。
- 选择器只写回当前父表单并触发输入与变更事件。返回只放弃选择器内未填入的修改，最终仍由各原表单校验并保存。哑铃档位与训练负重共用原来的重量单位和校验规则，选中的档位仍需用户单独确认。
- 测试覆盖动态单位、带符号小数、各指标取值范围、跨日回看、未保存状态、模板名去重和单只或双只配重筛选。修改页面后，在调试版测试从「改本组」、模板、围度和已识别报告往返，确认取消操作不会写入数据。

### 饮食数据兼容性

- `market.js` 与 `cookbook.js` 提供搭配搜索、家用做法及采购估量。`settings.nutrition.cart` 保存选择时的配方快照、份数和勾选项。采购换算值不回写摄入量，购物不触发用餐打卡。食材和菜单数量及全部做法在 `tests/market.test.cjs` 中验证。
- `foods.js` 提供版本 1 食材表及通用配方。`nutrition.js` 负责推荐、份量、维持能量、分餐和记录汇总。`food-goal.js`、`food-log.js`、`food-picker.js` 和 `food-order.js` 分别处理资料与汇总、餐次、食材选择和点单备注。计算依据和估算边界见[点餐和份量说明](food.md)。
- `settings.nutrition` 可选，支持 `profile`、`prefs` 和 `stars`。目标只在资料确认后启用。固定体重优先于有日期的晨重。常吃最多 32 份，按食材与克数去重。合并计划时保留已有饮食设置，恢复完整备份时使用备份中的设置。
- 饮食记录内可选的 `plate` 含版本号、示例配方编号（自选可留空）和 1–32 个不同食材的最终可食克数。每项 0.1–3000 g，保留到 0.1 g。同餐修改替换原记录，只有已完成且有份量的餐计入摄入。仅打卡的旧记录可补录。保存的是最终克数，变更手掌单位和宏量目标不改写旧的量。
- 估算时使用对应版本的食物表，不从配方重新生成已记食材。升级成分表时应保留旧版本计算逻辑和标识符，避免改变已有记录。测试使用合成资料，包含目标方程、兼容性、油酱分拆、回避、餐次排重、份量精度、记录回读与渲染。
- 复制操作经 Android 的 `ClipboardManager.setPrimaryClip` 写入用户点选的短词或预览短句。不会读取剪贴板或连接点餐服务。[Android 13 及以上由系统显示反馈](https://developer.android.com/develop/ui/views/touch-and-input/copy-paste)，更早版本由应用提示。

## 运行检查

```powershell
$files = (Get-ChildItem .\tests\*.test.cjs).FullName
node --test $files
.\gradlew.bat :app:lintDebug :app:lintRelease :app:assembleDebug :app:assembleRelease
```

Windows 便携环境可在 PowerShell 中先执行 `. .\tools\environment.ps1`，仅对当次会话生效。Linux 和 macOS 改用 `./gradlew`。GitHub Actions 在两个时区运行用例，检查 Wrapper 摘要、Lint、双版本构建、离线权限与 APK 16 KB 对齐。CI 不持有发布私钥。

## 维护正式版

项目已经有签名身份。[证书 SHA-256](../release-certificate.sha256) 用于验证同一签名。GitHub 的 APK 文件校验值则随版本变化。请阅读 [Android 应用签名说明](https://developer.android.com/studio/publish/app-signing.html)。

### 备份与恢复签名

本机根目录下的 `signing` 保存 PKCS#12 私钥和由当前 Windows 用户的 DPAPI 保护的口令。换机或重装系统前，务必在原 Windows 用户下导出加密的可移植副本，并把口令保存在另一个安全位置。

```powershell
.\tools\backup-key.ps1 -Destination 'E:\Offline\dayweave-backup.p12'
```

选择已存在的安全目录和全新的文件名。按提示输入至少 16 个字符的新口令。新机器上先准备开发环境、原仓库和可移植副本，再运行下列命令。恢复脚本会核对证书指纹，并拒绝覆盖已有签名目录。

```powershell
.\tools\restore-key.ps1 -Backup 'E:\Offline\dayweave-backup.p12'
```

已发布应用不能随意换签名。`-InitializeKey` 只用于尚未设置签名的新项目。请勿删除项目中已固定的证书指纹。私钥、口令、私人计划、个人照片和任何登录凭证都不得进入 Git。

### 发布下一版

1. 递增 `version.txt` 中的版本号，例如 `1.2.1`，三段数字各小于 1000。创建对应的 `releases/v1.2.1.md`。应用的版本代码由主版本 × 1000000 + 次版本 × 1000 + 修订号生成。
2. 完成测试，提交并推送至 `main`。核对 GitHub 上的 Android checks。正式包使用同一台可信电脑和原私钥构建。
3. 本机安装 GitHub CLI 并使用 `gh auth login` 登录有仓库发布权限的账号。脚本也会查找本地根目录下的 `gh\bin\gh.exe`。Git 推送使用 Git 自己的凭据管理器。
4. 在干净的已提交工作区执行签名和发布预检。签名脚本不会上传任何内容。

```powershell
.\tools\sign.ps1
.\tools\publish.ps1
```

5. 在带有测试记录的设备上用 `adb -s <序列号> install -r <新版 APK 路径>` 验证升级和数据保留。预检会检查仓库、提交、标签、版本、签名、权限和文件摘要。确认预检输出后再执行发布。

```powershell
.\tools\publish.ps1 -Publish
```

发布文件位于本地根目录 `releases\<版本号>\`。GitHub Release 只附带 `DayWeave.apk` 与 `SHA256SUMS.txt`，GitHub 另行生成源码归档。脚本拒绝替换已发布的同名版本。发布后请下载资产核对 SHA-256，并确认「我的 → 版本与更新」指向正确的仓库。
