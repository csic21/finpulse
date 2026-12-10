# FinPulse（Orca 多市场金融插件）

**FinPulse**（插件 ID：`finpulse`）是一款运行在 [Orca](https://github.com/stablyai/orca) 中的轻量级金融行情插件，覆盖 **A 股、港股、美股、全球主要大盘指数，以及黄金、白银、WTI/布伦特原油**。

## 核心功能

* **宽屏看板**：从 Orca 标签栏的 `+` 菜单或命令面板新建 `FinPulse 宽屏看板`，在编辑器整页查看自选、K 线与全球市场；与右侧栏、底部状态栏共享同一份自选和设置。
* **底部状态栏实时盯盘**：同一个底部状态项内并排显示实际钉选的标的（最多 3 个；未钉选时回退到自选列表），也可切换为自动轮播。
* **高密度自选与智能搜索**：自选标的以紧凑行情行展示，支持代码、中文名称和拼音联想（如 `by` / `比亚` / `byd`），点选候选即可加入并切换。
* **K 线图与技术指标**：基于 [TradingView Lightweight Charts](https://www.tradingview.com/lightweight-charts/)，支持 `5分 / 15分 / 60分 / 日K / 周K / 月K`；分钟周期只展示最新一个交易日，不会混入前一交易日。内置 **MA(5/10/20/60)**、**VOL**、**MACD(12,26,9)**、**KDJ(9,3,3)** 与实时技术面信号速读。成交量叠在主图底部，与 K 线共用同一时间轴；滚轮以光标为中心缩放、拖动平移、横向双指滑动都会同步主图、成交量和副图。右侧栏高度较小时会自动收起公司资料，优先保证主 K 线可操作。
* **多市场自选管理与 ETF**：支持 A 股、港股、美股和沪深 ETF（如 `588170`、`159915`、`510300`），也支持黄金原油、全球指数与中文/拼音联想。个股可在右侧栏查看 PE-TTM/PB/ROE 与财务摘要；ETF 本身无公司财报，宽基 ETF（如 `510300`/`159915`/`588000`）会映射跟踪标的指数、展示标的 PE-TTM 与 ETF 规模，指数标的本身也直接展示指数 PE（主题/商品/美股 ETF 暂无标的 PE 口径）。
* **全球大盘 & 黄金原油看板**：分块展示黄金/原油、亚太/美洲/欧洲指数、VIX 恐慌指数与美元指数。
* **A 股行业热力**：独立的 `A 股` 页签，按成交额/成交量/换手率绘制真实面积热力图，并按涨跌幅分级着色。点击板块在右侧展开成分股热力，再点个股直接进入 K 线；目录较长时可保持板块上下文继续下钻。同页可切换「排行·100」量化表：按所选指标看全部行业板块前 100 的涨跌幅、成交量、成交额、换手率与主力净流入，页脚给出全 A 合计成交量/成交额（上证+深证+北证指数口径；行业板块含嵌套分级，直接求和会重复计算约 2 倍），并可导出 CSV 到本地做量化分析。
* **紧凑指数卡**：右侧栏顶栏显示 **上证 / 沪深300 / 科创50** 三张指数卡，点击可直接切入对应 K 线；低调、配色和刷新操作独立成行。
* **原生主题与双配色习惯**：右侧栏面板继承 Orca 明暗主题；宽屏看板使用深色终端皮肤。两者都支持 **红涨绿跌 / 绿涨红跌** 与 **极简低调模式**。

## 目录结构

```text
finpulse/
├── orca-plugin.json          # Orca Manifest v2 插件清单 (id: finpulse)
├── vite.config.ts            # Vite+ (Rolldown / tsdown) 打包配置
├── .github/workflows/ci.yml  # 类型检查、单测、构建、清单校验
├── src/
│   ├── shared/               # 共享类型、多市场预置目录与代码解析、MA/MACD/KDJ 引擎
│   ├── worker/               # Node Worker：行情/K线适配器、底部状态栏调度、RPC 处理
│   └── panel/                # 沙箱面板逻辑与 Orca 通信桥接
├── panel/
│   ├── index.html            # 右侧栏紧凑面板入口（零外部 CDN）
│   ├── board.html            # 宽屏看板自定义编辑器入口
│   ├── templates/            # 新建宽屏看板文件模板
│   └── styles.css            # 融合 --orca-* CSS 变量的金融终端样式
└── tests/finpulse.test.mjs   # 单元测试
```

## 本地构建与在 Orca 中加载

```bash
# 构建和单测使用 Node.js 24；Worker 产物保持 Node.js 20 兼容
# 1. 安装依赖（lightweight-charts / vite-plus / tsrs）
pnpm install

# 2. 使用 Vite+ (Rolldown) 构建 Worker 与沙箱面板
pnpm run build

# 3. 使用 tsrs 进行极速类型检查并运行单元测试
pnpm run typecheck
pnpm test

# 4. 在 Orca 中以开发模式热重载加载
#    首次加载会列出它申请的执行权限与能力，确认后再批准
orca plugin dev watch .

# 在右侧栏打开紧凑面板 / 检查底部状态栏截图
orca plugin open csic21.finpulse --panel market-board
orca plugin shot csic21.finpulse --status-bar
```

> 脱离 Orca 时，直接用浏览器打开 `panel/index.html`（需先执行 `pnpm run build`）即可进入内置演示数据预览界面，方便调整 UI 样式。该模式使用模拟行情，不连接真实接口。

## 从 Git 仓库安装

FinPulse 是 Orca 的 `trusted-worker` 插件：它会运行自己的 Node.js 代码，在本机按你的用户权限访问公开行情接口，并使用自己的存储空间。Orca 首次安装时会显示申请的执行权限与能力，确认后才会启用。

1. 打开 **Settings → Plugins**。
2. 在 Git 安装入口填写：

   ```text
   csic21/finpulse
   ```

   或在终端执行：

   ```bash
   orca plugin install csic21/finpulse@v0.5.0
   ```

3. 安装结果应显示 publisher `csic21` 与仓库 `finpulse`。如果提示 `approval_required`（退出码 3），按 Orca 给出的 `--approve <fingerprint>` 命令重新执行；这个指纹绑定当前版本、文件与权限，不能预先写死。
4. 打开 **Settings → Plugins** 中的 FinPulse，先确认设置，再点击 **显示 FinPulse 面板**（或运行 `orca plugin open csic21.finpulse --panel market-board`）。需要整页看板时，用标签栏 `+` 菜单新建 **FinPulse 宽屏看板**。
5. 需要底部盯盘时，在命令面板运行 `FinPulse: 切换底部显示标的`，或直接在面板或宽屏看板内钉选标的。

安装走 Git Tag，Orca 会固定安装到 `v0.5.0` 对应的精确 commit。插件打包产物 `dist/worker/main.mjs`、`panel/panel.bundle.iife.js` 与宽屏看板资源已随 Tag 提交，因此不需要在 Orca 里先执行 `pnpm install` 或构建。

## 发布新版本

1. 修改 `orca-plugin.json` 与 `package.json` 中的版本号，保证一致。
2. 运行 `pnpm run typecheck && pnpm test && pnpm run build`。
3. 运行 `orca plugin validate .`，通过后提交并推送主分支。
4. 创建并推送标签：

   ```bash
   git tag -a v0.5.0 -m v0.5.0
   git push origin main v0.5.0
   ```

5. 在 GitHub 仓库设置中确认 topic 为 `orca-plugin`。Orca 默认安装最新的 `vX.Y.Z` Tag；重新安装/更新时仍会要求你确认权限指纹。

## 流水线

GitHub Actions 的 `CI` 会在每次 push 到 `main` 和提交 PR 时：

- 用 Node.js 24 与 `pnpm install --frozen-lockfile` 安装依赖；
- 运行 `pnpm run typecheck` 与 `pnpm test`；
- 运行 `pnpm run build`，并检查构建产物确实存在；
- 检查插件目录的入口、symlink、文件数与总大小；
- 校验 `orca-plugin.json` 与 `package.json` 的版本号一致。

CI 不安装 Orca，也不执行官方 `orca plugin validate`。改清单后请在 Orca 所在机器上运行 `orca plugin validate .`，通过后再发布。CI 只验证源码、构建和包结构，不会替你创建 Tag；发布 Tag 必须对应一个实际提交，否则 Orca 无法按版本安装。
