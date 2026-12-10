// src/shared/catalog.ts
/** 腾讯美股代码带交易所后缀（如 BRK.A.N / NVDA.OQ），Yahoo 使用 BRK-A / NVDA。 */
function normalizeUsSymbol(raw) {
	return raw.trim().replace(/^US:/i, "").toUpperCase().replace(/\.(N|OQ|AM|PS|P)$/i, "").replace(/^([A-Z][A-Z0-9]*)\.([A-Z])$/, "$1-$2");
}
/** 仅将旧的腾讯美股 id 规范化为当前 id，避免迁移时误改其他市场。 */
function canonicalInstrumentId(id) {
	if (!/^US:/i.test(id)) return id;
	return `US:${normalizeUsSymbol(id)}`;
}
/** 预置全球大盘指数与黄金原油等大宗商品 */
const GLOBAL_INSTRUMENTS = [
	{
		id: "CN:sh000300",
		code: "000300",
		name: "沪深300",
		market: "INDEX",
		tencentSymbol: "sh000300",
		eastmoneySecId: "1.000300",
		yahooSymbol: "000300.SS",
		currency: "CNY",
		region: "APAC"
	},
	{
		id: "CN:sh000001",
		code: "000001",
		name: "上证指数",
		market: "INDEX",
		tencentSymbol: "sh000001",
		eastmoneySecId: "1.000001",
		yahooSymbol: "000001.SS",
		currency: "CNY",
		region: "APAC"
	},
	{
		id: "CN:sz399006",
		code: "399006",
		name: "创业板指",
		market: "INDEX",
		tencentSymbol: "sz399006",
		eastmoneySecId: "0.399006",
		yahooSymbol: "399006.SZ",
		currency: "CNY",
		region: "APAC"
	},
	{
		id: "CN:sh000688",
		code: "000688",
		name: "科创50",
		market: "INDEX",
		tencentSymbol: "sh000688",
		eastmoneySecId: "1.000688",
		yahooSymbol: "000688.SS",
		currency: "CNY",
		region: "APAC"
	},
	{
		id: "CN:sh000016",
		code: "000016",
		name: "上证50",
		market: "INDEX",
		tencentSymbol: "sh000016",
		eastmoneySecId: "1.000016",
		yahooSymbol: "000016.SS",
		currency: "CNY",
		region: "APAC"
	},
	{
		id: "CN:sz399001",
		code: "399001",
		name: "深证成指",
		market: "INDEX",
		tencentSymbol: "sz399001",
		eastmoneySecId: "0.399001",
		yahooSymbol: "399001.SZ",
		currency: "CNY",
		region: "APAC"
	},
	{
		id: "CN:sh000905",
		code: "000905",
		name: "中证500",
		market: "INDEX",
		tencentSymbol: "sh000905",
		eastmoneySecId: "1.000905",
		yahooSymbol: "000905.SS",
		currency: "CNY",
		region: "APAC"
	},
	{
		id: "CN:bj899050",
		code: "899050",
		name: "北证50",
		market: "INDEX",
		tencentSymbol: "bj899050",
		eastmoneySecId: "0.899050",
		yahooSymbol: "899050.BJ",
		currency: "CNY",
		region: "APAC"
	},
	{
		id: "IDX:^HSI",
		code: "HSI",
		name: "恒生指数",
		market: "INDEX",
		tencentSymbol: "hkHSI",
		yahooSymbol: "^HSI",
		currency: "HKD",
		region: "APAC"
	},
	{
		id: "IDX:^N225",
		code: "N225",
		name: "日经225",
		market: "INDEX",
		yahooSymbol: "^N225",
		currency: "JPY",
		region: "APAC"
	},
	{
		id: "IDX:^KS11",
		code: "KOSPI",
		name: "韩国KOSPI",
		market: "INDEX",
		yahooSymbol: "^KS11",
		currency: "KRW",
		region: "APAC"
	},
	{
		id: "IDX:^GSPC",
		code: "SPX",
		name: "标普500",
		market: "INDEX",
		yahooSymbol: "^GSPC",
		currency: "USD",
		region: "AMERICAS"
	},
	{
		id: "IDX:^IXIC",
		code: "IXIC",
		name: "纳斯达克",
		market: "INDEX",
		yahooSymbol: "^IXIC",
		currency: "USD",
		region: "AMERICAS"
	},
	{
		id: "IDX:^DJI",
		code: "DJI",
		name: "道琼斯",
		market: "INDEX",
		yahooSymbol: "^DJI",
		currency: "USD",
		region: "AMERICAS"
	},
	{
		id: "IDX:^GDAXI",
		code: "DAX",
		name: "德国DAX",
		market: "INDEX",
		yahooSymbol: "^GDAXI",
		currency: "EUR",
		region: "EUROPE"
	},
	{
		id: "IDX:^FTSE",
		code: "FTSE",
		name: "富时100",
		market: "INDEX",
		yahooSymbol: "^FTSE",
		currency: "GBP",
		region: "EUROPE"
	},
	{
		id: "COMMODITY:GC=F",
		code: "XAU/GC",
		name: "COMEX黄金",
		market: "COMMODITY",
		yahooSymbol: "GC=F",
		currency: "USD",
		region: "COMMODITY"
	},
	{
		id: "COMMODITY:CL=F",
		code: "WTI",
		name: "WTI原油",
		market: "COMMODITY",
		yahooSymbol: "CL=F",
		currency: "USD",
		region: "COMMODITY"
	},
	{
		id: "COMMODITY:BZ=F",
		code: "BRENT",
		name: "布伦特原油",
		market: "COMMODITY",
		yahooSymbol: "BZ=F",
		currency: "USD",
		region: "COMMODITY"
	},
	{
		id: "COMMODITY:SI=F",
		code: "SILVER",
		name: "COMEX白银",
		market: "COMMODITY",
		yahooSymbol: "SI=F",
		currency: "USD",
		region: "COMMODITY"
	},
	{
		id: "IDX:^VIX",
		code: "VIX",
		name: "恐慌指数VIX",
		market: "INDEX",
		yahooSymbol: "^VIX",
		currency: "USD",
		region: "MACRO"
	},
	{
		id: "IDX:DX-Y.NYB",
		code: "DXY",
		name: "美元指数",
		market: "INDEX",
		yahooSymbol: "DX-Y.NYB",
		currency: "USD",
		region: "MACRO"
	}
];
/** 仅用于 ETF 标的解析的指数（腾讯行情 [39] 有 PE）；不在全球看板展示。 */
function trackingIndex(id, code, name, tencentSymbol, eastmoneySecId, yahooSymbol) {
	return {
		id,
		code,
		name,
		market: "INDEX",
		tencentSymbol,
		eastmoneySecId,
		yahooSymbol,
		currency: "CNY",
		region: "APAC"
	};
}
const ETF_TRACKING_INDEX_BY_ID = {
	"CN:sh000300": trackingIndex("CN:sh000300", "000300", "沪深300", "sh000300", "1.000300", "000300.SS"),
	"CN:sh000016": trackingIndex("CN:sh000016", "000016", "上证50", "sh000016", "1.000016", "000016.SS"),
	"CN:sh000905": trackingIndex("CN:sh000905", "000905", "中证500", "sh000905", "1.000905", "000905.SS"),
	"CN:sh000852": trackingIndex("CN:sh000852", "000852", "中证1000", "sh000852", "1.000852", "000852.SS"),
	"CN:sz399006": trackingIndex("CN:sz399006", "399006", "创业板指", "sz399006", "0.399006", "399006.SZ"),
	"CN:sz399673": trackingIndex("CN:sz399673", "399673", "创业板50", "sz399673", "0.399673", "399673.SZ"),
	"CN:sh000688": trackingIndex("CN:sh000688", "000688", "科创50", "sh000688", "1.000688", "000688.SS"),
	"CN:sh000685": trackingIndex("CN:sh000685", "000685", "科创芯片", "sh000685", "1.000685", "000685.SS"),
	"CN:sz399001": trackingIndex("CN:sz399001", "399001", "深证成指", "sz399001", "0.399001", "399001.SZ"),
	"CN:sh000001": trackingIndex("CN:sh000001", "000001", "上证指数", "sh000001", "1.000001", "000001.SS")
};
/** 已知宽基 ETF 代码 -> 跟踪指数 id。主题/商品 ETF 不臆测映射。 */
const ETF_TRACKING_INDEX_BY_CODE = {
	"510300": "CN:sh000300",
	"159919": "CN:sh000300",
	"510050": "CN:sh000016",
	"510500": "CN:sh000905",
	"512100": "CN:sh000852",
	"159915": "CN:sz399006",
	"159949": "CN:sz399673",
	"588000": "CN:sh000688"
};
/** 名称关键词顺序敏感：先匹配更具体的「创业板50/上证50」，再匹配「创业板/上证指数」。 */
const ETF_TRACKING_INDEX_BY_NAME = [
	["沪深300", "CN:sh000300"],
	["上证50", "CN:sh000016"],
	["中证500", "CN:sh000905"],
	["中证1000", "CN:sh000852"],
	["创业板50", "CN:sz399673"],
	["科创50", "CN:sh000688"],
	["科创芯片", "CN:sh000685"],
	["深证成指", "CN:sz399001"],
	["创业板", "CN:sz399006"],
	["上证指数", "CN:sh000001"]
];
/**
* 解析 ETF 的跟踪标的指数（宽基）。优先按 ETF 代码、其次按名称关键词。
* 未知主题/商品 ETF 返回 null，调用方不得把估值臆测填充到基金自身。
*/
function resolveEtfTrackingIndex(instrument) {
	if (instrument.market !== "ETF") return null;
	const code = instrument.code.replace(/\D/g, "");
	const byCode = ETF_TRACKING_INDEX_BY_CODE[code];
	if (byCode) return ETF_TRACKING_INDEX_BY_ID[byCode] ?? null;
	for (const [keyword, indexId] of ETF_TRACKING_INDEX_BY_NAME) if (instrument.name.includes(keyword)) return ETF_TRACKING_INDEX_BY_ID[indexId] ?? null;
	return null;
}
/** 默认自选股（涵盖 A股 / 港股 / 美股 / 黄金 / 原油） */
const DEFAULT_WATCHLIST = [
	{
		id: "CN:sh600519",
		code: "600519",
		name: "贵州茅台",
		market: "CN",
		tencentSymbol: "sh600519",
		eastmoneySecId: "1.600519",
		yahooSymbol: "600519.SS",
		currency: "CNY"
	},
	{
		id: "CN:sz300750",
		code: "300750",
		name: "宁德时代",
		market: "CN",
		tencentSymbol: "sz300750",
		eastmoneySecId: "0.300750",
		yahooSymbol: "300750.SZ",
		currency: "CNY"
	},
	{
		id: "HK:00700",
		code: "00700",
		name: "腾讯控股",
		market: "HK",
		tencentSymbol: "hk00700",
		yahooSymbol: "0700.HK",
		currency: "HKD"
	},
	{
		id: "US:NVDA",
		code: "NVDA",
		name: "英伟达",
		market: "US",
		yahooSymbol: "NVDA",
		currency: "USD"
	},
	{
		id: "US:AAPL",
		code: "AAPL",
		name: "苹果",
		market: "US",
		yahooSymbol: "AAPL",
		currency: "USD"
	},
	GLOBAL_INSTRUMENTS.find((item) => item.id === "COMMODITY:GC=F"),
	GLOBAL_INSTRUMENTS.find((item) => item.id === "COMMODITY:CL=F")
];
/**
* 将用户输入的快捷代码解析为标准化 Instrument。
* 支持示例：
* - A股: 600519, sh600519, 000001, sz300750
* - 港股: 00700, 0700.HK, hk09988
* - 美股: AAPL, NVDA, TSLA
* - 黄金/原油/指数: GC=F, CL=F, BZ=F, ^GSPC, ^IXIC
*/
function parseUserSymbol(rawInput, customName) {
	const input = rawInput.trim();
	if (!input) return null;
	const upper = input.toUpperCase();
	const lower = input.toLowerCase();
	const builtIn = [...GLOBAL_INSTRUMENTS, ...DEFAULT_WATCHLIST].find((item) => item.id.toUpperCase() === upper || item.code.toUpperCase() === upper || item.yahooSymbol.toUpperCase() === upper || item.name === input);
	if (builtIn) return builtIn;
	const etfMatch = lower.match(/^(sh|sz)?((?:5[1-8]\d{4})|(?:159\d{3}))$/);
	if (etfMatch) {
		const code = etfMatch[2];
		const prefix = etfMatch[1] || (code.startsWith("159") ? "sz" : "sh");
		return {
			id: `CN:${prefix}${code}`,
			code,
			name: customName?.trim() || `${prefix.toUpperCase()}${code}`,
			market: "ETF",
			tencentSymbol: `${prefix}${code}`,
			eastmoneySecId: `${prefix === "sh" ? "1" : "0"}.${code}`,
			yahooSymbol: `${code}${prefix === "sh" ? ".SS" : ".SZ"}`,
			currency: "CNY"
		};
	}
	const cnMatch = lower.match(/^(sh|sz|bj)?(\d{6})$/);
	if (cnMatch) {
		const code = cnMatch[2];
		const prefix = cnMatch[1] || (code.startsWith("6") ? "sh" : code.startsWith("8") || code.startsWith("4") ? "bj" : "sz");
		const yahooSuffix = prefix === "sh" ? ".SS" : ".SZ";
		const emMarket = prefix === "sh" ? "1" : "0";
		return {
			id: `CN:${prefix}${code}`,
			code,
			name: customName?.trim() || `${prefix.toUpperCase()}${code}`,
			market: "CN",
			tencentSymbol: `${prefix}${code}`,
			eastmoneySecId: `${emMarket}.${code}`,
			yahooSymbol: `${code}${yahooSuffix}`,
			currency: "CNY"
		};
	}
	const hkMatch = upper.match(/^(?:HK)?(\d{4,5})(?:\.HK)?$/);
	if (hkMatch) {
		const padded5 = hkMatch[1].padStart(5, "0");
		const yahoo4 = padded5.replace(/^0/, "");
		return {
			id: `HK:${padded5}`,
			code: padded5,
			name: customName?.trim() || `HK:${padded5}`,
			market: "HK",
			tencentSymbol: `hk${padded5}`,
			yahooSymbol: `${yahoo4}.HK`,
			currency: "HKD"
		};
	}
	if (upper.endsWith("=F") || upper.endsWith("=X")) return {
		id: `COMMODITY:${upper}`,
		code: upper.replace(/=[FX]$/, ""),
		name: customName?.trim() || upper,
		market: "COMMODITY",
		yahooSymbol: upper,
		currency: "USD",
		region: "COMMODITY"
	};
	if (upper.startsWith("^")) return {
		id: `IDX:${upper}`,
		code: upper.slice(1),
		name: customName?.trim() || upper,
		market: "INDEX",
		yahooSymbol: upper,
		currency: "USD"
	};
	if (/^[A-Z][A-Z0-9.-]{0,9}$/.test(upper)) {
		const code = normalizeUsSymbol(upper);
		return {
			id: `US:${code}`,
			code,
			name: customName?.trim() || upper,
			market: "US",
			yahooSymbol: code,
			currency: "USD"
		};
	}
	return null;
}
// src/shared/indicators.ts
function calculateSMA(values, period) {
	const result = new Array(values.length).fill(null);
	if (period <= 0 || values.length < period) return result;
	let rollingSum = 0;
	for (let i = 0; i < values.length; i++) {
		rollingSum += values[i];
		if (i >= period) rollingSum -= values[i - period];
		if (i >= period - 1) result[i] = Number((rollingSum / period).toFixed(4));
	}
	return result;
}
function calculateEMA(values, period) {
	if (values.length === 0) return [];
	const k = 2 / (period + 1);
	const result = [values[0]];
	for (let i = 1; i < values.length; i++) result.push(values[i] * k + result[i - 1] * (1 - k));
	return result;
}
/** 标准 MACD(12, 26, 9)，柱状图采用国内常见 2 * (DIF - DEA) */
function calculateMACD(closes, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
	if (closes.length === 0) return [];
	const emaFast = calculateEMA(closes, fastPeriod);
	const emaSlow = calculateEMA(closes, slowPeriod);
	const difSeries = closes.map((_, i) => emaFast[i] - emaSlow[i]);
	const deaSeries = calculateEMA(difSeries, signalPeriod);
	return closes.map((_, i) => {
		const dif = difSeries[i];
		const dea = deaSeries[i];
		return {
			dif: Number(dif.toFixed(4)),
			dea: Number(dea.toFixed(4)),
			hist: Number((2 * (dif - dea)).toFixed(4))
		};
	});
}
/** 标准 KDJ(9, 3, 3) */
function calculateKDJ(bars, period = 9, kSmooth = 3, dSmooth = 3) {
	if (bars.length === 0) return [];
	const result = [];
	let prevK = 50;
	let prevD = 50;
	for (let i = 0; i < bars.length; i++) {
		const start = Math.max(0, i - period + 1);
		let lowN = Infinity;
		let highN = -Infinity;
		for (let j = start; j <= i; j++) {
			if (bars[j].low < lowN) lowN = bars[j].low;
			if (bars[j].high > highN) highN = bars[j].high;
		}
		const close = bars[i].close;
		const rsv = highN === lowN ? 50 : (close - lowN) / (highN - lowN) * 100;
		const k = ((kSmooth - 1) * prevK + rsv) / kSmooth;
		const d = ((dSmooth - 1) * prevD + k) / dSmooth;
		const j = 3 * k - 2 * d;
		prevK = k;
		prevD = d;
		result.push({
			k: Number(k.toFixed(2)),
			d: Number(d.toFixed(2)),
			j: Number(j.toFixed(2))
		});
	}
	return result;
}
/** 汇总最新一根 K 线的均线、MACD、KDJ 数值及交易信号标签 */
function summarizeIndicators(bars) {
	if (bars.length === 0) return {
		ma5: null,
		ma10: null,
		ma20: null,
		ma60: null,
		macd: null,
		kdj: null,
		trendLabel: "暂无数据"
	};
	const closes = bars.map((b) => b.close);
	const lastIdx = bars.length - 1;
	const prevIdx = Math.max(0, lastIdx - 1);
	const ma5 = calculateSMA(closes, 5)[lastIdx];
	const ma10 = calculateSMA(closes, 10)[lastIdx];
	const ma20 = calculateSMA(closes, 20)[lastIdx];
	const ma60 = calculateSMA(closes, 60)[lastIdx];
	const macdSeries = calculateMACD(closes);
	const currMacd = macdSeries[lastIdx];
	const prevMacd = macdSeries[prevIdx];
	let macdSignal = "NEUTRAL";
	if (bars.length >= 2) {
		if (prevMacd.dif <= prevMacd.dea && currMacd.dif > currMacd.dea) macdSignal = "GOLDEN_CROSS";
		else if (prevMacd.dif >= prevMacd.dea && currMacd.dif < currMacd.dea) macdSignal = "DEAD_CROSS";
		else if (currMacd.dif > currMacd.dea && currMacd.hist > 0) macdSignal = "BULLISH";
		else if (currMacd.dif < currMacd.dea && currMacd.hist < 0) macdSignal = "BEARISH";
	}
	const kdjSeries = calculateKDJ(bars);
	const currKdj = kdjSeries[lastIdx];
	const prevKdj = kdjSeries[prevIdx];
	let kdjSignal = "NEUTRAL";
	if (bars.length >= 2) {
		if (prevKdj.k <= prevKdj.d && currKdj.k > currKdj.d) kdjSignal = "GOLDEN_CROSS";
		else if (prevKdj.k >= prevKdj.d && currKdj.k < currKdj.d) kdjSignal = "DEAD_CROSS";
		else if (currKdj.j >= 80 && currKdj.k >= 80) kdjSignal = "OVERBOUGHT";
		else if (currKdj.j <= 20 && currKdj.k <= 20) kdjSignal = "OVERSOLD";
	}
	let trendLabel = "震荡整理";
	if (ma5 !== null && ma10 !== null && ma20 !== null) {
		if (ma5 > ma10 && ma10 > ma20) trendLabel = "均线多头排列";
		else if (ma5 < ma10 && ma10 < ma20) trendLabel = "均线空头排列";
	}
	return {
		ma5,
		ma10,
		ma20,
		ma60,
		macd: {
			...currMacd,
			signal: macdSignal
		},
		kdj: {
			...currKdj,
			signal: kdjSignal
		},
		trendLabel
	};
}
// src/shared/settings.ts
const DEFAULT_SETTINGS = {
	refreshIntervalSec: 5,
	colorScheme: "cn",
	statusBarMode: "multiple",
	stealthMode: false
};
function normalizeSettings(raw) {
	const interval = Number(raw.refreshIntervalSec);
	return {
		refreshIntervalSec: Number.isFinite(interval) ? Math.max(3, Math.min(60, interval)) : DEFAULT_SETTINGS.refreshIntervalSec,
		colorScheme: raw.colorScheme === "global" ? "global" : "cn",
		statusBarMode: raw.statusBarMode === "rotate" ? "rotate" : "multiple",
		stealthMode: typeof raw.stealthMode === "boolean" ? raw.stealthMode : DEFAULT_SETTINGS.stealthMode
	};
}
// src/shared/search.ts
const SEARCH_URL = "https://smartbox.gtimg.cn/s3/";
function decodeUnicodeEscapes(value) {
	return value.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)));
}
function decodeName(value) {
	return decodeUnicodeEscapes(value).replace(/\s+/g, " ").trim();
}
function exchangeLabel(marketType, market) {
	if (marketType === "us_med") return "美股";
	if (marketType === "ZS") return "指数";
	if (marketType === "KJ" || marketType === "KJ-CX") return "基金";
	if (marketType.startsWith("GP-A")) return "A股";
	switch (market) {
		case "CN": return "A股";
		case "HK": return "港股";
		case "US": return "美股";
		case "COMMODITY": return "商品";
		default: return "指数";
	}
}
function marketFromTencent(type, code) {
	if (type === "zs") return "INDEX";
	if (type === "us" || type === "us_med") return "US";
	if (type === "hk") return "HK";
	if (type === "sh" || type === "sz" || type === "bj") return "CN";
	if (/^[a-z]{1,5}$/i.test(code) && /\.(N|OQ|AM|PS|P)$/i.test(code)) return "US";
	return "CN";
}
function normalizeSymbol(marketType, code) {
	if (marketType === "sh" || marketType === "sz" || marketType === "bj") return `${marketType}${code}`;
	if (marketType === "hk") return `hk${code}`;
	return code;
}
function marketTypeLabel(marketType, fallback) {
	if (marketType === "sh") return "上交所";
	if (marketType === "sz") return "深交所";
	if (marketType === "bj") return "北交所";
	if (marketType === "hk") return "港股";
	if (marketType === "us") return "美股";
	if (marketType === "us_med") return "美股";
	if (marketType === "zs") return "指数";
	return fallback;
}
function parseTencentSearch(payload) {
	const match = decodeUnicodeEscapes(payload).match(/v_hint="([^"]*)"/);
	if (!match?.[1]) return [];
	const suggestions = [];
	for (const raw of match[1].split("^")) {
		const fields = raw.split("~");
		if (fields.length < 4) continue;
		const [marketType, code, rawName] = fields;
		const name = decodeName(rawName);
		if (!code || !name) continue;
		if (marketType === "jj") continue;
		const market = marketFromTencent(marketType, code);
		const isEtf = fields[4] === "ETF";
		suggestions.push({
			symbol: normalizeSymbol(marketType, code),
			name: marketType === "us_med" ? `${name} (${exchangeLabel(marketType, market)})` : name,
			market: isEtf ? "ETF" : market,
			exchange: isEtf ? "ETF" : marketTypeLabel(marketType, exchangeLabel(marketType, market)),
			source: "remote"
		});
	}
	return suggestions;
}
function localSuggestions(query) {
	const normalized = query.trim().toLowerCase();
	if (!normalized) return [];
	const all = [
		...DEFAULT_WATCHLIST,
		...GLOBAL_INSTRUMENTS,
		{
			id: "CN:sz002594",
			code: "002594",
			name: "比亚迪",
			market: "CN",
			tencentSymbol: "sz002594",
			eastmoneySecId: "0.002594",
			yahooSymbol: "002594.SZ",
			currency: "CNY",
			aliases: [
				"byd",
				"biyadi",
				"比亚"
			]
		}
	];
	const seen = /* @__PURE__ */ new Set();
	return all.filter((item) => {
		return `${item.code} ${item.name} ${item.id} ${(item.aliases ?? []).join(" ")}`.toLowerCase().includes(normalized);
	}).filter((item) => {
		if (seen.has(item.id)) return false;
		seen.add(item.id);
		return true;
	}).slice(0, 8).map((item) => ({
		symbol: item.id,
		name: item.name,
		market: item.market,
		exchange: item.market === "CN" ? "A股" : item.market === "ETF" ? "ETF" : item.market === "HK" ? "港股" : item.market === "US" ? "美股" : item.market === "COMMODITY" ? "商品" : "指数",
		source: "local"
	}));
}
async function searchInstruments(query) {
	const trimmed = query.trim();
	if (!trimmed) return [];
	const local = localSuggestions(trimmed);
	const url = `${SEARCH_URL}?v=2&q=${encodeURIComponent(trimmed)}&t=all&c=1&s=0`;
	let remote = [];
	try {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), 5e3);
		const response = await fetch(url, {
			signal: controller.signal,
			headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36" }
		}).finally(() => clearTimeout(timer));
		if (response.ok) remote = parseTencentSearch(await response.text());
	} catch {}
	const seen = /* @__PURE__ */ new Set();
	const merged = [];
	for (const item of [...local, ...remote]) {
		const key = `${item.market}:${item.symbol}`.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		merged.push(item);
		if (merged.length >= 12) break;
	}
	return merged;
}
function suggestionToInstrument(suggestion) {
	if (suggestion.market === "ETF") {
		const prefixed = suggestion.symbol.match(/^(sh|sz)(\d{5,6})$/i);
		if (prefixed) {
			const prefix = prefixed[1].toLowerCase();
			const code = prefixed[2];
			return {
				id: `CN:${prefix}${code}`,
				code,
				name: suggestion.name,
				market: "ETF",
				tencentSymbol: `${prefix}${code}`,
				eastmoneySecId: `${prefix === "sh" ? "1" : "0"}.${code}`,
				yahooSymbol: `${code}${prefix === "sh" ? ".SS" : ".SZ"}`,
				currency: "CNY"
			};
		}
		const code = suggestion.symbol.match(/^\d{5,6}$/)?.[0];
		if (code) {
			const prefix = code.startsWith("159") ? "sz" : "sh";
			return {
				id: `CN:${prefix}${code}`,
				code,
				name: suggestion.name,
				market: "ETF",
				tencentSymbol: `${prefix}${code}`,
				eastmoneySecId: `${prefix === "sh" ? "1" : "0"}.${code}`,
				yahooSymbol: `${code}${prefix === "sh" ? ".SS" : ".SZ"}`,
				currency: "CNY"
			};
		}
	}
	const canonicalPrefix = suggestion.symbol.match(/^(CN|HK|US|IDX|COMMODITY):(.+)$/i);
	if (canonicalPrefix) {
		const prefix = canonicalPrefix[1].toUpperCase();
		if (prefix === "CN") {
			const parsed = parseUserSymbol(canonicalPrefix[2], suggestion.name);
			if (parsed) return parsed;
		}
		if (prefix === "HK") {
			const parsed = parseUserSymbol(canonicalPrefix[2], suggestion.name);
			if (parsed) return parsed;
		}
		if (prefix === "US") {
			const code = normalizeUsSymbol(canonicalPrefix[2]);
			return {
				id: `US:${code}`,
				code,
				name: suggestion.name,
				market: "US",
				yahooSymbol: code,
				currency: "USD"
			};
		}
	}
	const canonical = parseUserSymbol(suggestion.symbol, suggestion.name);
	if (canonical) return canonical;
	if (suggestion.market === "CN") {
		const prefixed = suggestion.symbol.match(/^(sh|sz|bj)(\d{6})$/i);
		if (prefixed) return {
			id: `CN:${prefixed[1].toLowerCase()}${prefixed[2]}`,
			code: prefixed[2],
			name: suggestion.name,
			market: "CN",
			tencentSymbol: `${prefixed[1].toLowerCase()}${prefixed[2]}`,
			eastmoneySecId: `${prefixed[1].toLowerCase() === "sh" ? "1" : "0"}.${prefixed[2]}`,
			yahooSymbol: `${prefixed[2]}${prefixed[1].toLowerCase() === "sh" ? ".SS" : ".SZ"}`,
			currency: "CNY"
		};
	}
	if (suggestion.market === "HK") {
		const prefixed = suggestion.symbol.match(/^hk(\d{4,5})$/i);
		if (prefixed) {
			const code = prefixed[1].padStart(5, "0");
			return {
				id: `HK:${code}`,
				code,
				name: suggestion.name,
				market: "HK",
				tencentSymbol: `hk${code}`,
				yahooSymbol: `${code.replace(/^0/, "")}.HK`,
				currency: "HKD"
			};
		}
	}
	const parsed = parseUserSymbol(suggestion.symbol, suggestion.name);
	if (parsed) return parsed;
	if (suggestion.market === "US") {
		const code = normalizeUsSymbol(suggestion.symbol);
		return {
			id: `US:${code}`,
			code,
			name: suggestion.name,
			market: "US",
			yahooSymbol: code,
			currency: "USD"
		};
	}
	return {
		id: `${suggestion.market}:${suggestion.symbol}`,
		code: suggestion.symbol,
		name: suggestion.name,
		market: suggestion.market,
		yahooSymbol: suggestion.symbol,
		currency: "USD"
	};
}
/** Use the resolved Instrument id so local Chinese hits and remote pinyin hits do not repeat. */
function dedupeSuggestions(items) {
	const seen = /* @__PURE__ */ new Set();
	return items.filter((item) => {
		const key = suggestionToInstrument(item).id;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}
// src/shared/session.ts
const dateFormatters = /* @__PURE__ */ new Map();
function resolveMarketTimeZone(inst) {
	if (inst.id.startsWith("CN:") || inst.market === "CN" || inst.market === "ETF") return "Asia/Shanghai";
	if (inst.yahooSymbol === "^HSI") return "Asia/Hong_Kong";
	if (inst.market === "US" || inst.market === "COMMODITY") return "America/New_York";
	if (inst.yahooSymbol === "^N225") return "Asia/Tokyo";
	if (inst.yahooSymbol === "^KS11") return "Asia/Seoul";
	if (inst.yahooSymbol === "^GDAXI") return "Europe/Berlin";
	if (inst.yahooSymbol === "^FTSE") return "Europe/London";
	if (inst.market === "HK" || inst.yahooSymbol.endsWith(".HK")) return "Asia/Hong_Kong";
	if (inst.yahooSymbol.endsWith(".SS") || inst.yahooSymbol.endsWith(".SZ") || inst.yahooSymbol.endsWith(".BJ")) return "Asia/Shanghai";
	if (inst.yahooSymbol.startsWith("^") || inst.yahooSymbol === "DX-Y.NYB") return "America/New_York";
	return "UTC";
}
function sessionDateKey(timestamp, timeZone) {
	if (!Number.isFinite(timestamp)) return "";
	let formatter = dateFormatters.get(timeZone);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat("en-US", {
			timeZone,
			year: "numeric",
			month: "2-digit",
			day: "2-digit"
		});
		dateFormatters.set(timeZone, formatter);
	}
	let year = "";
	let month = "";
	let day = "";
	for (const part of formatter.formatToParts(new Date(timestamp))) if (part.type === "year") year = part.value;
	else if (part.type === "month") month = part.value;
	else if (part.type === "day") day = part.value;
	return year && month && day ? `${year}-${month}-${day}` : "";
}
/** 只保留最新交易日的分钟线；多个数据源返回多日数据时也不会混入前一交易日。 */
function filterLatestTradingDay(bars, timeZone) {
	const ordered = bars.filter((bar) => Number.isFinite(bar.timestamp)).slice();
	if (ordered.length === 0) return [];
	const latestDate = sessionDateKey(ordered[ordered.length - 1].timestamp, timeZone);
	if (!latestDate) return ordered;
	return ordered.filter((bar) => sessionDateKey(bar.timestamp, timeZone) === latestDate);
}
// src/worker/providers/klines.ts
const FETCH_TIMEOUT_MS$3 = 1e4;
const USER_AGENT$3 = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
const klineCache = /* @__PURE__ */ new Map();
const INTRADAY_INTERVALS = /* @__PURE__ */ new Set([
	"5m",
	"15m",
	"60m"
]);
/** 把非标准板块代码映射到东方财富 secid，便于直接分析行业指数/板块走势。 */
function resolveEastmoneyKlineSecId(inst) {
	if (inst.eastmoneySecId) return inst.eastmoneySecId;
	const boardCode = inst.id.match(/^BK:(\d+)$/)?.[1] ?? inst.code.match(/^BK\d+$/i)?.[0];
	return boardCode ? `90.${boardCode}` : void 0;
}
function getCacheTtlMs(interval) {
	if (interval === "5m") return 15e3;
	if (interval === "15m") return 3e4;
	if (interval === "60m") return 6e4;
	return 18e4;
}
async function fetchWithTimeout$3(url) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS$3);
	try {
		return await fetch(url, {
			signal: controller.signal,
			headers: { "User-Agent": USER_AGENT$3 }
		});
	} finally {
		clearTimeout(timer);
	}
}
const EASTMONEY_KLT = {
	"5m": 5,
	"15m": 15,
	"60m": 60,
	"1d": 101,
	"1wk": 102,
	"1mo": 103
};
const YAHOO_RANGE = {
	"5m": "5d",
	"15m": "1mo",
	"60m": "3mo",
	"1d": "1y",
	"1wk": "5y",
	"1mo": "10y"
};
/** 东方财富 A 股历史 K 线（前复权，精准支持分钟/日/周/月） */
async function fetchEastmoneyKline(inst, interval) {
	const secId = resolveEastmoneyKlineSecId(inst);
	if (!secId) return [];
	const klt = EASTMONEY_KLT[interval];
	const res = await fetchWithTimeout$3(`https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${encodeURIComponent(secId)}&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57,f58&klt=${klt}&fqt=1&end=20500101&lmt=260`);
	if (!res.ok) throw new Error(`Eastmoney kline HTTP ${res.status}`);
	const lines = (await res.json())?.data?.klines;
	if (!Array.isArray(lines) || lines.length === 0) return [];
	const bars = [];
	for (const row of lines) {
		const parts = row.split(",");
		if (parts.length < 6) continue;
		const dateStr = parts[0];
		const iso = dateStr.includes(" ") ? `${dateStr.replace(" ", "T")}:00+08:00` : `${dateStr}T00:00:00+08:00`;
		const timestamp = Date.parse(iso);
		const open = Number.parseFloat(parts[1]);
		const close = Number.parseFloat(parts[2]);
		const high = Number.parseFloat(parts[3]);
		const low = Number.parseFloat(parts[4]);
		const volume = Number.parseFloat(parts[5]);
		if (!Number.isFinite(timestamp) || !Number.isFinite(close)) continue;
		bars.push({
			timestamp,
			open,
			high,
			low,
			close,
			volume: Number.isFinite(volume) ? volume : 0
		});
	}
	return bars;
}
/** Yahoo Finance 历史 K 线（港股 / 美股 / 全球指数 / 黄金原油通用） */
async function fetchYahooKline(inst, interval) {
	const params = `range=${YAHOO_RANGE[interval]}&interval=${interval}`;
	let res = null;
	for (const host of ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]) {
		const candidate = await fetchWithTimeout$3(`https://${host}/v8/finance/chart/${encodeURIComponent(inst.yahooSymbol)}?${params}`);
		if (candidate.ok) {
			res = candidate;
			break;
		}
		if (candidate.status === 401 || candidate.status === 403) break;
	}
	if (!res) throw new Error("Yahoo kline unavailable");
	const result = (await res.json())?.chart?.result?.[0];
	const timestamps = result?.timestamp;
	const quote = result?.indicators?.quote?.[0];
	if (!timestamps || !quote) return [];
	const bars = [];
	for (let i = 0; i < timestamps.length; i++) {
		const close = quote.close?.[i];
		const open = quote.open?.[i];
		const high = quote.high?.[i];
		const low = quote.low?.[i];
		const volume = quote.volume?.[i] ?? 0;
		if (typeof close !== "number" || typeof open !== "number" || typeof high !== "number" || typeof low !== "number") continue;
		bars.push({
			timestamp: timestamps[i] * 1e3,
			open: Number(open.toFixed(4)),
			high: Number(high.toFixed(4)),
			low: Number(low.toFixed(4)),
			close: Number(close.toFixed(4)),
			volume: typeof volume === "number" ? volume : 0
		});
	}
	return bars;
}
/** 腾讯美股日 K，作为 Yahoo 历史数据不可用时的兜底。 */
async function fetchTencentUsKline(inst) {
	if (inst.market !== "US") return [];
	const symbol = `us${inst.yahooSymbol.replace(/-/g, ".")}`;
	const res = await fetchWithTimeout$3(`https://web.ifzq.gtimg.cn/appstock/app/usfqkline/get?param=${encodeURIComponent(`${symbol},day,,,260,qfq`)}`);
	if (!res.ok) throw new Error(`Tencent US kline HTTP ${res.status}`);
	const json = await res.json();
	const entry = Object.values(json.data ?? {})[0];
	const rows = entry?.qfqday ?? entry?.day;
	if (!Array.isArray(rows)) return [];
	const bars = [];
	for (const row of rows) {
		if (!Array.isArray(row) || row.length < 6) continue;
		const timestamp = Date.parse(`${row[0]}T00:00:00-05:00`);
		const open = Number.parseFloat(row[1]);
		const close = Number.parseFloat(row[2]);
		const high = Number.parseFloat(row[3]);
		const low = Number.parseFloat(row[4]);
		const volume = Number.parseFloat(row[5]);
		if (!Number.isFinite(timestamp) || !Number.isFinite(open) || !Number.isFinite(close) || !Number.isFinite(high) || !Number.isFinite(low)) continue;
		bars.push({
			timestamp,
			open,
			high,
			low,
			close,
			volume: Number.isFinite(volume) ? volume : 0
		});
	}
	return bars;
}
async function fetchKlineBars(inst, interval, forceRefresh = false) {
	const cacheKey = `${inst.id}::${interval}`;
	const cached = klineCache.get(cacheKey);
	if (!forceRefresh && cached && cached.expiresAt > Date.now()) return {
		bars: cached.bars,
		source: cached.source
	};
	let bars = [];
	let source = "yahoo";
	if (resolveEastmoneyKlineSecId(inst)) try {
		bars = await fetchEastmoneyKline(inst, interval);
		if (bars.length > 0) source = "eastmoney";
	} catch {}
	if (bars.length === 0) try {
		bars = await fetchYahooKline(inst, interval);
		source = "yahoo";
	} catch {}
	if (bars.length === 0 && inst.market === "US" && interval === "1d") {
		bars = await fetchTencentUsKline(inst);
		source = "tencent";
	}
	if (INTRADAY_INTERVALS.has(interval) && bars.length > 0) bars = filterLatestTradingDay(bars, resolveMarketTimeZone(inst));
	if (bars.length > 0) klineCache.set(cacheKey, {
		bars,
		source,
		expiresAt: Date.now() + getCacheTtlMs(interval)
	});
	return {
		bars,
		source
	};
}
// src/worker/providers/quotes.ts
const FETCH_TIMEOUT_MS$2 = 8e3;
const USER_AGENT$2 = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
async function fetchWithTimeout$2(url, init = {}) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS$2);
	try {
		return await fetch(url, {
			...init,
			signal: controller.signal,
			headers: {
				"User-Agent": USER_AGENT$2,
				...init.headers || {}
			}
		});
	} finally {
		clearTimeout(timer);
	}
}
function toNumber(raw, fallback = 0) {
	if (typeof raw === "number") return Number.isFinite(raw) ? raw : fallback;
	if (typeof raw === "string") {
		const n = Number.parseFloat(raw);
		return Number.isFinite(n) ? n : fallback;
	}
	return fallback;
}
/** Orca 的 plugin.request 会按严格 JSON schema 校验 worker 返回值；可选字段缺失时必须省略。 */
function optionalPositive(value) {
	return Number.isFinite(value) && value > 0 ? value : void 0;
}
function withOptionalQuoteMetrics(quote, parts) {
	const trailingPE = optionalPositive(toNumber(parts[39], 0));
	const priceToBook = optionalPositive(toNumber(parts[46], 0));
	if (trailingPE !== void 0) quote.trailingPE = trailingPE;
	if (priceToBook !== void 0) quote.priceToBook = priceToBook;
	return quote;
}
function inferMarketState(instrument, rawState) {
	if (rawState) {
		const u = rawState.toUpperCase();
		if (u === "REGULAR") return "OPEN";
		if (u === "PRE" || u === "PREPRE") return "PRE";
		if (u === "POST" || u === "POSTPOST") return "POST";
		if (u === "CLOSED") return "CLOSED";
	}
	const now = /* @__PURE__ */ new Date();
	const utcDay = now.getUTCDay();
	if (utcDay === 0 || utcDay === 6) return "CLOSED";
	const bjMinutes = (now.getUTCHours() + 8) % 24 * 60 + now.getUTCMinutes();
	if (instrument.market === "CN" || instrument.market === "ETF" || instrument.market === "INDEX" && instrument.currency === "CNY") return bjMinutes >= 570 && bjMinutes <= 690 || bjMinutes >= 780 && bjMinutes <= 900 ? "OPEN" : "CLOSED";
	if (instrument.market === "HK" || instrument.currency === "HKD") return bjMinutes >= 570 && bjMinutes <= 720 || bjMinutes >= 780 && bjMinutes <= 960 ? "OPEN" : "CLOSED";
	if (instrument.market === "US") return inferUsMarketState();
	return "OPEN";
}
/**
* 腾讯财经批量实时快照（免 Key，国内直连快，适合 A 股 / 港股）
*/
async function fetchTencentQuotes(instruments) {
	const valid = instruments.filter((i) => i.tencentSymbol);
	if (valid.length === 0) return {};
	const symbols = valid.map((i) => i.tencentSymbol).join(",");
	const res = await fetchWithTimeout$2(`https://qt.gtimg.cn/q=${encodeURIComponent(symbols)}`);
	if (!res.ok) throw new Error(`Tencent quote HTTP ${res.status}`);
	const buf = await res.arrayBuffer();
	let text;
	try {
		text = new TextDecoder("gbk").decode(buf);
	} catch {
		text = new TextDecoder("utf-8").decode(buf);
	}
	const byTencent = /* @__PURE__ */ new Map();
	for (const item of valid) byTencent.set(item.tencentSymbol.toLowerCase(), item);
	const out = {};
	const lines = text.split(";").map((l) => l.trim()).filter(Boolean);
	for (const line of lines) {
		const match = line.match(/^v_([^=]+)="([^"]*)"$/);
		if (!match) continue;
		const key = match[1].toLowerCase();
		const payload = match[2];
		const inst = byTencent.get(key);
		if (!inst || !payload) continue;
		const parts = payload.split("~");
		if (parts.length < 35) continue;
		const name = parts[1]?.trim() || inst.name;
		const price = toNumber(parts[3]);
		const prevClose = toNumber(parts[4]);
		const open = toNumber(parts[5]);
		const volume = toNumber(parts[6]);
		const change = toNumber(parts[31], price - prevClose);
		const changePercent = toNumber(parts[32], prevClose > 0 ? (price - prevClose) / prevClose * 100 : 0);
		const high = toNumber(parts[33], price);
		const low = toNumber(parts[34], price);
		if (price <= 0 && prevClose <= 0) continue;
		const quote = {
			id: inst.id,
			code: inst.code,
			name: inst.name.startsWith("SH") || inst.name.startsWith("SZ") || inst.name.startsWith("HK:") ? name : inst.name,
			market: inst.market,
			price: price > 0 ? price : prevClose,
			prevClose,
			change: Number(change.toFixed(4)),
			changePercent: Number(changePercent.toFixed(2)),
			open: open > 0 ? open : prevClose,
			high: high > 0 ? high : price,
			low: low > 0 ? low : price,
			volume,
			marketCap: toNumber(parts[45], 0) * 1e8,
			currency: inst.currency,
			marketState: inferMarketState(inst),
			updatedAt: Date.now(),
			source: "tencent"
		};
		out[inst.id] = withOptionalQuoteMetrics(quote, parts);
	}
	return out;
}
/**
* Yahoo Finance v8 Chart 接口单标的快照（免 Key，覆盖美股、全球指数、黄金原油）
*/
async function fetchYahooSingleQuote(inst) {
	const params = "range=1d&interval=5m";
	let res = null;
	for (const host of ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]) {
		const candidate = await fetchWithTimeout$2(`https://${host}/v8/finance/chart/${encodeURIComponent(inst.yahooSymbol)}?${params}`);
		if (candidate.ok) {
			res = candidate;
			break;
		}
	}
	if (!res) return null;
	const meta = (await res.json())?.chart?.result?.[0]?.meta;
	if (!meta) return null;
	const price = toNumber(meta.regularMarketPrice);
	const prevClose = toNumber(meta.previousClose ?? meta.chartPreviousClose, price);
	if (price <= 0 && prevClose <= 0) return null;
	const effectivePrice = price > 0 ? price : prevClose;
	const change = effectivePrice - prevClose;
	const changePercent = prevClose > 0 ? change / prevClose * 100 : 0;
	return {
		id: inst.id,
		code: inst.code,
		name: inst.name,
		market: inst.market,
		price: Number(effectivePrice.toFixed(4)),
		prevClose: Number(prevClose.toFixed(4)),
		change: Number(change.toFixed(4)),
		changePercent: Number(changePercent.toFixed(2)),
		open: toNumber(meta.regularMarketOpen, effectivePrice),
		high: toNumber(meta.regularMarketDayHigh, effectivePrice),
		low: toNumber(meta.regularMarketDayLow, effectivePrice),
		volume: toNumber(meta.regularMarketVolume, 0),
		currency: meta.currency || inst.currency,
		marketState: inferMarketState(inst, meta.marketState),
		updatedAt: Date.now(),
		source: "yahoo"
	};
}
/** 腾讯美股快照，作为 Yahoo 限流/符号不可用时的备用源。 */
async function fetchTencentUsQuotes(instruments) {
	const valid = instruments.filter((i) => i.market === "US");
	if (valid.length === 0) return {};
	const symbolToInstrument = /* @__PURE__ */ new Map();
	const symbols = [];
	for (const inst of valid) {
		const symbol = `us${inst.yahooSymbol.replace(/-/g, ".")}`;
		symbols.push(symbol);
		symbolToInstrument.set(symbol.toLowerCase(), inst);
	}
	const res = await fetchWithTimeout$2(`https://qt.gtimg.cn/q=${symbols.join(",")}`);
	if (!res.ok) throw new Error(`Tencent US quote HTTP ${res.status}`);
	const buf = await res.arrayBuffer();
	let text;
	try {
		text = new TextDecoder("gbk").decode(buf);
	} catch {
		text = new TextDecoder("utf-8").decode(buf);
	}
	const out = {};
	for (const line of text.split(";").map((l) => l.trim()).filter(Boolean)) {
		const match = line.match(/^v_([^=]+)="([^"]*)"$/);
		if (!match) continue;
		const inst = symbolToInstrument.get(match[1].toLowerCase());
		if (!inst || !match[2]) continue;
		const parts = match[2].split("~");
		if (parts.length < 35) continue;
		const price = toNumber(parts[3]);
		const prevClose = toNumber(parts[4]);
		const open = toNumber(parts[5]);
		const change = toNumber(parts[31], price - prevClose);
		const changePercent = toNumber(parts[32], prevClose > 0 ? (price - prevClose) / prevClose * 100 : 0);
		if (price <= 0 && prevClose <= 0) continue;
		const effectivePrice = price > 0 ? price : prevClose;
		const quote = {
			id: inst.id,
			code: inst.code,
			name: inst.name,
			market: inst.market,
			price: Number(effectivePrice.toFixed(4)),
			prevClose: Number(prevClose.toFixed(4)),
			change: Number(change.toFixed(4)),
			changePercent: Number(changePercent.toFixed(2)),
			open: Number((open > 0 ? open : effectivePrice).toFixed(4)),
			high: Number(toNumber(parts[33], effectivePrice).toFixed(4)),
			low: Number(toNumber(parts[34], effectivePrice).toFixed(4)),
			volume: toNumber(parts[6]),
			marketCap: toNumber(parts[45], 0) * 1e8,
			currency: parts[35] || inst.currency,
			marketState: inferUsMarketState(parts[30]),
			updatedAt: Date.now(),
			source: "tencent"
		};
		out[inst.id] = withOptionalQuoteMetrics(quote, parts);
	}
	return out;
}
/** 美股报价时间使用纽约当地时间；没有有效时间时按美东常规交易时段推断。 */
function inferUsMarketState(rawTime) {
	const timeMatch = rawTime?.match(/(\d{1,2}):(\d{2})/);
	if (timeMatch) {
		const minutes = Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
		if (minutes >= 240 && minutes < 570) return "PRE";
		if (minutes >= 570 && minutes <= 960) return "OPEN";
		if (minutes > 960 && minutes <= 1200) return "POST";
		return "CLOSED";
	}
	const now = /* @__PURE__ */ new Date();
	const nyParts = new Intl.DateTimeFormat("en-US", {
		timeZone: "America/New_York",
		weekday: "short",
		hour: "2-digit",
		minute: "2-digit",
		hour12: false
	}).formatToParts(now);
	const weekday = nyParts.find((part) => part.type === "weekday")?.value;
	if (weekday === "Sat" || weekday === "Sun") return "CLOSED";
	const hour = Number(nyParts.find((part) => part.type === "hour")?.value ?? 0);
	const minute = Number(nyParts.find((part) => part.type === "minute")?.value ?? 0);
	const minutes = hour * 60 + minute;
	if (minutes >= 240 && minutes < 570) return "PRE";
	if (minutes >= 570 && minutes <= 960) return "OPEN";
	if (minutes > 960 && minutes <= 1200) return "POST";
	return "CLOSED";
}
/** 带并发控制的批量抓取 */
async function mapWithConcurrency(items, limit, worker) {
	const results = new Array(items.length);
	let nextIdx = 0;
	const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (nextIdx < items.length) {
			const idx = nextIdx++;
			results[idx] = await worker(items[idx]);
		}
	});
	await Promise.all(runners);
	return results;
}
/**
* 统一多市场实时行情拉取入口：
* - A 股 / 港股优先走腾讯财经批量接口
* - 美股 / 全球指数 / 黄金原油（以及腾讯未命中的标的）走 Yahoo Finance
*/
async function fetchAllQuotes(instruments) {
	const dedup = /* @__PURE__ */ new Map();
	for (const inst of instruments) dedup.set(inst.id, inst);
	const uniqueList = Array.from(dedup.values());
	const quotes = {};
	const tencentTargets = uniqueList.filter((i) => i.tencentSymbol);
	const yahooTargets = uniqueList.filter((i) => !i.tencentSymbol);
	if (tencentTargets.length > 0) try {
		const tQuotes = await fetchTencentQuotes(tencentTargets);
		Object.assign(quotes, tQuotes);
		for (const inst of tencentTargets) if (!quotes[inst.id]) yahooTargets.push(inst);
	} catch {
		yahooTargets.push(...tencentTargets);
	}
	if (yahooTargets.length > 0) {
		const yahooResults = await mapWithConcurrency(yahooTargets, 6, async (inst) => {
			try {
				return await fetchYahooSingleQuote(inst);
			} catch {
				return null;
			}
		});
		for (const q of yahooResults) if (q) quotes[q.id] = q;
		const missingUs = yahooTargets.filter((inst) => inst.market === "US" && !quotes[inst.id]);
		if (missingUs.length > 0) try {
			Object.assign(quotes, await fetchTencentUsQuotes(missingUs));
		} catch {}
	}
	return quotes;
}
// src/worker/providers/profile.ts
const FETCH_TIMEOUT_MS$1 = 8e3;
const MAX_NEWS = 6;
const USER_AGENT$1 = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
const cache = /* @__PURE__ */ new Map();
function asObject(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value) ? value : null;
}
function asArray(value) {
	return Array.isArray(value) ? value : [];
}
function readString(value) {
	if (typeof value !== "string") return null;
	const text = value.trim();
	return text ? text : null;
}
function readNumber(value) {
	if (typeof value === "number") return Number.isFinite(value) ? value : null;
	if (typeof value !== "string") return null;
	let text = value.trim();
	if (!text || /^(?:--?|n\/?a|none|null|undefined)$/i.test(text)) return null;
	let sign = 1;
	if (/^\(.*\)$/.test(text)) {
		sign = -1;
		text = text.slice(1, -1);
	} else if (text.endsWith(")") && text.includes("(")) {
		const lastOpen = text.lastIndexOf("(");
		if (lastOpen > 0) {
			sign = -1;
			text = `${text.slice(0, lastOpen)}${text.slice(lastOpen + 1, -1)}`;
		}
	}
	let multiplier = 1;
	if (text.endsWith("万亿")) multiplier = 0xe8d4a51000;
	else if (text.endsWith("亿元") || text.endsWith("亿")) multiplier = 1e8;
	else if (text.endsWith("万元") || text.endsWith("万")) multiplier = 1e4;
	const cleaned = text.replace(/[^0-9,.-]/g, "").replace(/,/g, "");
	if (!cleaned || cleaned === "." || cleaned === "-" || cleaned === "+") return null;
	const parsed = Number(cleaned);
	return Number.isFinite(parsed) ? sign * parsed * multiplier : null;
}
/** Eastmoney 资本字段以万元返回，其余财务比例字段已是百分比。 */
function readWanAmount(value) {
	const amount = readNumber(value);
	return amount === null ? null : amount * 1e4;
}
/** Nasdaq 报表金额以千元/千美元展示，换算为基础货币单位。 */
function readThousandAmount(value) {
	const amount = readNumber(value);
	return amount === null ? null : amount * 1e3;
}
function readModuleValue(payload, key) {
	return readString(asObject(payload?.[key])?.value);
}
function firstEastmoneyRow(payload) {
	return asObject(asArray(asObject(asObject(payload)?.result)?.data)[0]);
}
function decodeHtmlEntities(value) {
	const named = {
		amp: "&",
		apos: "'",
		gt: ">",
		lt: "<",
		nbsp: " ",
		quot: "\""
	};
	return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, body) => {
		if (body.startsWith("#x") || body.startsWith("#X")) {
			const codePoint = Number.parseInt(body.slice(2), 16);
			return codePoint >= 0 && codePoint <= 1114111 ? String.fromCodePoint(codePoint) : entity;
		}
		if (body.startsWith("#")) {
			const codePoint = Number.parseInt(body.slice(1), 10);
			return codePoint >= 0 && codePoint <= 1114111 ? String.fromCodePoint(codePoint) : entity;
		}
		return named[body.toLowerCase()] ?? entity;
	});
}
function sanitizeText(value) {
	const raw = readString(value);
	if (!raw) return null;
	return decodeHtmlEntities(raw.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ").replace(/<\/?(?:em|strong|b|i|mark|span)\b[^>]*>/gi, "").replace(/<[^>]*>/g, " ")).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() || null;
}
function normalizeHttpUrl(value, base) {
	const raw = readString(value);
	if (!raw) return null;
	try {
		const url = new URL(raw, base);
		if (url.protocol !== "http:" && url.protocol !== "https:") return null;
		url.protocol = "https:";
		return url.toString();
	} catch {
		return null;
	}
}
function normalizeWebsite(value) {
	const raw = readString(value);
	if (!raw) return null;
	if (raw.startsWith("//")) return normalizeHttpUrl(`https:${raw}`);
	if (/^https?:\/\//i.test(raw)) return normalizeHttpUrl(raw);
	return normalizeHttpUrl(`https://${raw}`);
}
function toIsoDate(value) {
	const raw = readString(value);
	if (!raw) return null;
	const ymd = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
	if (ymd) {
		const month = ymd[2].padStart(2, "0");
		const day = ymd[3].padStart(2, "0");
		return `${ymd[1]}-${month}-${day}`;
	}
	const mdy = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
	if (mdy) return `${mdy[3]}-${mdy[1].padStart(2, "0")}-${mdy[2].padStart(2, "0")}`;
	const timestamp = Date.parse(raw);
	if (!Number.isFinite(timestamp)) return null;
	return new Date(timestamp).toISOString().slice(0, 10);
}
function toTimestamp(value, source) {
	if (typeof value === "number") return Number.isFinite(value) ? value : null;
	const raw = readString(value);
	if (!raw) return null;
	if (source === "eastmoney") {
		const local = raw.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/);
		if (local) {
			const timestamp = Date.parse(`${local[1]}T${local[2]}+08:00`);
			return Number.isFinite(timestamp) ? timestamp : null;
		}
	}
	const text = source === "nasdaq" && /^[a-z]{3}\s+\d{1,2},\s+\d{4}$/i.test(raw) ? `${raw} 00:00:00 UTC` : raw;
	const timestamp = Date.parse(text);
	return Number.isFinite(timestamp) ? timestamp : null;
}
function emptyProfileDetails() {
	return {
		legalName: null,
		description: null,
		industry: null,
		sector: null,
		region: null,
		address: null,
		phone: null,
		website: null,
		employees: null,
		listingDate: null
	};
}
function parseEastmoneyProfileRow(row) {
	if (!row) return emptyProfileDetails();
	const industry = readString(row.EM2016) ?? readString(row.INDUSTRYCSRC1);
	return {
		legalName: readString(row.ORG_NAME) ?? readString(row.SECURITY_NAME_ABBR),
		description: sanitizeText(row.ORG_PROFILE) ?? sanitizeText(row.MAIN_BUSINESS) ?? sanitizeText(row.BUSINESS_SCOPE),
		industry,
		sector: industry?.split(/[-/>]/)[0]?.trim() || null,
		region: readString(row.PROVINCE) ?? readString(row.TRADE_MARKET),
		address: readString(row.REG_ADDRESS) ?? readString(row.ADDRESS),
		phone: readString(row.ORG_TEL),
		website: normalizeWebsite(row.ORG_WEB),
		employees: readNumber(row.EMP_NUM),
		listingDate: toIsoDate(row.LISTING_DATE)
	};
}
function parseNasdaqProfilePayload(payload) {
	const data = asObject(asObject(payload)?.data);
	if (!data) return null;
	return {
		legalName: readModuleValue(data, "CompanyName"),
		description: sanitizeText(readModuleValue(data, "CompanyDescription")),
		industry: readModuleValue(data, "Industry"),
		sector: readModuleValue(data, "Sector"),
		region: readModuleValue(data, "Region"),
		address: readModuleValue(data, "Address"),
		phone: readModuleValue(data, "Phone"),
		website: normalizeWebsite(readModuleValue(data, "CompanyUrl")),
		employees: null,
		listingDate: null
	};
}
function parseEastmoneyFundamentalsRow(row, currency, marketCapInWan = false) {
	if (!row) return null;
	return {
		reportDate: toIsoDate(row.REPORT_DATE),
		reportLabel: readString(row.REPORT_TYPE),
		currency,
		eps: readNumber(row.EPSJB),
		epsTtm: readNumber(row.EPS_TTM),
		bookValuePerShare: readNumber(row.BPS),
		roe: readNumber(row.ROEJQ) ?? readNumber(row.ROE_AVG),
		revenueGrowth: readNumber(row.TOTALOPERATEREVETZ) ?? readNumber(row.OPERATE_INCOME_YOY),
		profitGrowth: readNumber(row.PARENTNETPROFITTZ) ?? readNumber(row.HOLDER_PROFIT_YOY),
		grossMargin: readNumber(row.XSMLL) ?? readNumber(row.GROSS_PROFIT_RATIO),
		netMargin: readNumber(row.XSJLL) ?? readNumber(row.NET_PROFIT_RATIO),
		debtToAsset: readNumber(row.ZCFZL) ?? readNumber(row.DEBT_ASSET_RATIO),
		marketCap: marketCapInWan ? readWanAmount(row.TOTAL_MARKET_CAP) : readNumber(row.TOTAL_MARKET_CAP),
		peTtm: readNumber(row.PE_TTM),
		pbTtm: readNumber(row.PB_TTM),
		dividendYield: readNumber(row.DIVIDEND_RATE),
		totalRevenue: readNumber(row.TOTALOPERATEREVE) ?? readNumber(row.OPERATE_INCOME),
		netIncome: readNumber(row.PARENTNETPROFIT) ?? readNumber(row.HOLDER_PROFIT),
		totalEquity: null
	};
}
function findNasdaqRow(table, label) {
	const rows = asArray(asObject(table)?.rows);
	const wanted = label.toLowerCase().replace(/\s+/g, " ").trim();
	return rows.map(asObject).find((item) => readString(item?.value1)?.toLowerCase().replace(/\s+/g, " ").trim() === wanted) ?? null;
}
function parseNasdaqFundamentalsPayload(payload) {
	const data = asObject(asObject(payload)?.data);
	if (!data) return null;
	const ratiosTable = asObject(data.financialRatiosTable);
	const balanceTable = asObject(data.balanceSheetTable);
	const incomeTable = asObject(data.incomeStatementTable);
	const period = readString((asObject(incomeTable?.headers) ?? asObject(ratiosTable?.headers))?.value2);
	return {
		reportDate: toIsoDate(period),
		reportLabel: period,
		currency: "USD",
		eps: null,
		epsTtm: null,
		bookValuePerShare: null,
		roe: readNumber(findNasdaqRow(ratiosTable, "After Tax ROE")?.value2),
		revenueGrowth: null,
		profitGrowth: null,
		grossMargin: readNumber(findNasdaqRow(ratiosTable, "Gross Margin")?.value2),
		netMargin: readNumber(findNasdaqRow(ratiosTable, "Profit Margin")?.value2),
		debtToAsset: null,
		marketCap: null,
		peTtm: null,
		pbTtm: null,
		dividendYield: null,
		totalRevenue: readThousandAmount(findNasdaqRow(incomeTable, "Total Revenue")?.value2),
		netIncome: readThousandAmount(findNasdaqRow(incomeTable, "Net Income")?.value2),
		totalEquity: readThousandAmount(findNasdaqRow(balanceTable, "Total Equity")?.value2)
	};
}
function parseNasdaqSummaryPayload(payload) {
	const summary = asObject(asObject(asObject(payload)?.data)?.summaryData);
	const marketCap = asObject(summary?.MarketCap);
	const yieldModule = asObject(summary?.Yield);
	return {
		marketCap: readNumber(marketCap?.value),
		dividendYield: readNumber(yieldModule?.value)
	};
}
function decodeJsonp(value) {
	if (typeof value !== "string") return value;
	const text = value.trim();
	if (!text) return null;
	try {
		return JSON.parse(text);
	} catch {
		const start = text.indexOf("(");
		const end = text.lastIndexOf(")");
		if (!/^[a-zA-Z_$][\w$]*\s*\(/.test(text) || start < 0 || end <= start) return null;
		try {
			return JSON.parse(text.slice(start + 1, end));
		} catch {
			return null;
		}
	}
}
function normalizeCompanyKey(value) {
	return value.toLowerCase().replace(/\s+/g, "");
}
function companyNameVariants(instrument, legalName) {
	const variants = /* @__PURE__ */ new Set();
	for (const base of [instrument.name, legalName ?? ""]) {
		const name = base.trim();
		if (!name) continue;
		variants.add(name);
		const withoutParenthetical = name.replace(/\([^)]*\)|（[^）]*）/g, "").trim();
		if (withoutParenthetical) variants.add(withoutParenthetical);
		const stripped = withoutParenthetical.replace(/(?:股份有限公司|有限责任公司|有限公司|控股|集团|公司)$/, "").replace(/\b(?:inc|corp|corporation|company|co|ltd|limited|plc)\b\.?/gi, "").trim();
		if (stripped.length >= 2) variants.add(stripped);
		const firstWord = stripped.split(/\s+/)[0];
		if (firstWord && firstWord.length >= 2) variants.add(firstWord);
	}
	return [...variants].filter((item) => item.length >= 2);
}
function isGenericEtfTitle(title, instrument) {
	if (instrument.market === "ETF") return false;
	return /\bETF\b|交易型开放式|指数基金|联接基金/i.test(title);
}
function isGenericHkFlowTitle(title, instrument) {
	return instrument.market === "HK" && /南向资金|港股通.*净(?:买入|卖出)|北水/.test(title);
}
function eastmoneyArticleScore(title, summary, instrument, legalName) {
	const titleKey = normalizeCompanyKey(title);
	const textKey = normalizeCompanyKey(`${title} ${summary ?? ""}`);
	let score = 0;
	for (const variant of companyNameVariants(instrument, legalName)) {
		const key = normalizeCompanyKey(variant);
		if (!key) continue;
		if (titleKey.includes(key)) score += key.length >= 3 ? 4 : 3;
		else if (textKey.includes(key)) score += 1;
	}
	const code = instrument.code.replace(/^0+/, "");
	if (code.length >= 3 && titleKey.includes(normalizeCompanyKey(code))) score += 1;
	return score;
}
function parseEastmoneyNewsItems(payload, instrument, legalName) {
	const decoded = decodeJsonp(payload);
	const result = asObject(asObject(decoded)?.result);
	const singular = asObject(result?.cmsArticleWebOld);
	const articles = Array.isArray(decoded) ? decoded : Array.isArray(result?.cmsArticleWebOld) ? asArray(result?.cmsArticleWebOld) : asArray(singular?.list);
	const news = [];
	for (const item of articles) {
		const row = asObject(item);
		if (!row) continue;
		const title = sanitizeText(row.title);
		const summary = sanitizeText(row.content);
		const url = normalizeHttpUrl(row.url);
		if (!title || !url || isGenericEtfTitle(title, instrument) || isGenericHkFlowTitle(title, instrument)) continue;
		if (eastmoneyArticleScore(title, summary, instrument, legalName) <= 0) continue;
		news.push({
			title,
			summary,
			source: sanitizeText(row.mediaName) ?? "东方财富",
			url,
			publishedAt: toTimestamp(row.date, "eastmoney")
		});
	}
	return news;
}
function parseNasdaqNewsItems(payload, instrument, legalName) {
	const rows = asArray(asObject(asObject(payload)?.data)?.rows);
	const tickerKey = nasdaqTickerFromYahooSymbol(instrument.yahooSymbol)?.replace(/\./g, "/").toLowerCase() ?? null;
	const variants = companyNameVariants(instrument, legalName).map(normalizeCompanyKey);
	const tickerName = tickerKey?.split(/[./]/)[0] ?? null;
	const news = [];
	for (const item of rows) {
		const row = asObject(item);
		if (!row) continue;
		const title = sanitizeText(row.title);
		const summary = sanitizeText(row.description);
		const url = normalizeHttpUrl(row.url, "https://www.nasdaq.com");
		if (!title || !url) continue;
		const related = [...asArray(row.related_symbols), row.primarysymbol].map(readString).filter((symbol) => Boolean(symbol)).map((symbol) => symbol.toLowerCase());
		const relatedToTicker = tickerKey ? related.some((symbol) => symbol === `${tickerKey}|stocks` || symbol === tickerKey || symbol.startsWith(`${tickerKey}|`)) : false;
		const primaryKey = readString(row.primarysymbol)?.toLowerCase() ?? "";
		const primaryToTicker = Boolean(tickerKey) && primaryKey.replace(/\./g, "/") === tickerKey;
		const textKey = normalizeCompanyKey(`${title} ${summary ?? ""} ${readString(row.primarysymbol) ?? ""}`);
		const titleMatches = variants.some((variant) => textKey.includes(variant));
		const tickerMatches = Boolean(tickerName && new RegExp(`\\b${escapeRegExp(tickerName)}\\b`).test(textKey));
		if (!primaryToTicker && !titleMatches && !tickerMatches) continue;
		if (!primaryToTicker && !titleMatches && !relatedToTicker) continue;
		news.push({
			title,
			summary,
			source: sanitizeText(row.publisher) ?? "Nasdaq",
			url,
			publishedAt: toTimestamp(row.created, "nasdaq")
		});
	}
	return news;
}
function escapeRegExp(value) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function mergeNews(items) {
	const seen = /* @__PURE__ */ new Set();
	const unique = [];
	for (const item of items) {
		const key = `${normalizeCompanyKey(item.title)}::${item.url}`;
		if (seen.has(key)) continue;
		seen.add(key);
		unique.push(item);
	}
	unique.sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0));
	return unique.slice(0, MAX_NEWS);
}
function hasFundamentals(fundamentals) {
	if (!fundamentals) return false;
	return Object.entries(fundamentals).some(([key, value]) => key !== "currency" && key !== "reportDate" && key !== "reportLabel" && value !== null);
}
/**
* 把各数据源的原始响应聚合为可渲染的公司资料。该函数不发网络请求。
*/
function parseCompanyProfile(instrument, raw) {
	let details = emptyProfileDetails();
	let profileSource = null;
	if (instrument.market === "CN" || instrument.market === "ETF") {
		const row = firstEastmoneyRow(raw.eastmoneyProfile);
		if (row) {
			details = parseEastmoneyProfileRow(row);
			profileSource = "eastmoney";
		}
	} else if (instrument.market === "US") {
		const parsed = parseNasdaqProfilePayload(raw.nasdaqProfile);
		if (parsed) {
			details = parsed;
			profileSource = "nasdaq";
		}
	}
	let fundamentals = null;
	let fundamentalsSource = null;
	if (instrument.market === "CN" || instrument.market === "ETF") {
		fundamentals = parseEastmoneyFundamentalsRow(firstEastmoneyRow(raw.eastmoneyFundamentals), instrument.currency, true);
		if (hasFundamentals(fundamentals)) fundamentalsSource = "eastmoney";
	} else if (instrument.market === "HK") {
		fundamentals = parseEastmoneyFundamentalsRow(firstEastmoneyRow(raw.eastmoneyFundamentals), instrument.currency);
		if (hasFundamentals(fundamentals)) fundamentalsSource = "eastmoney";
	} else if (instrument.market === "US") {
		fundamentals = parseNasdaqFundamentalsPayload(raw.nasdaqFundamentals);
		const summary = parseNasdaqSummaryPayload(raw.nasdaqSummary);
		if (fundamentals) {
			fundamentals.marketCap ??= summary.marketCap;
			fundamentals.dividendYield ??= summary.dividendYield;
		}
		if (hasFundamentals(fundamentals)) fundamentalsSource = "nasdaq";
	}
	if (raw.quoteValuation && (raw.quoteValuation.marketCap !== null || raw.quoteValuation.peTtm !== null || raw.quoteValuation.pbTtm !== null)) {
		fundamentals ??= {
			reportDate: null,
			reportLabel: null,
			currency: instrument.currency,
			eps: null,
			epsTtm: null,
			bookValuePerShare: null,
			roe: null,
			revenueGrowth: null,
			profitGrowth: null,
			grossMargin: null,
			netMargin: null,
			debtToAsset: null,
			marketCap: null,
			peTtm: null,
			pbTtm: null,
			dividendYield: null,
			totalRevenue: null,
			netIncome: null,
			totalEquity: null
		};
		fundamentals.marketCap ??= raw.quoteValuation.marketCap;
		fundamentals.peTtm ??= raw.quoteValuation.peTtm;
		fundamentals.pbTtm ??= raw.quoteValuation.pbTtm;
		if (!fundamentals.pbTtm && raw.quotePrice && fundamentals.bookValuePerShare && raw.quotePrice > 0 && fundamentals.bookValuePerShare > 0) fundamentals.pbTtm = raw.quotePrice / fundamentals.bookValuePerShare;
		if (!fundamentalsSource) fundamentalsSource = "tencent";
	}
	if (fundamentals && !fundamentals.pbTtm && raw.quoteValuation?.totalShares && typeof fundamentals.totalEquity === "number" && raw.quoteValuation.totalShares > 0 && fundamentals.totalEquity > 0) {
		fundamentals.bookValuePerShare ??= fundamentals.totalEquity / raw.quoteValuation.totalShares;
		fundamentals.pbTtm = (fundamentals.marketCap ?? 0) / (raw.quoteValuation.totalShares * fundamentals.bookValuePerShare);
	}
	if (!fundamentals?.peTtm && raw.quotePrice && fundamentals?.epsTtm && fundamentals.epsTtm > 0) fundamentals.peTtm = raw.quotePrice / fundamentals.epsTtm;
	const eastmoneyNews = parseEastmoneyNewsItems(raw.eastmoneyNews, instrument, details.legalName);
	const nasdaqNews = instrument.market === "US" ? parseNasdaqNewsItems(raw.nasdaqNews, instrument, details.legalName) : [];
	const news = mergeNews([...eastmoneyNews, ...nasdaqNews]);
	const newsSources = /* @__PURE__ */ new Set();
	if (eastmoneyNews.length > 0) newsSources.add("eastmoney");
	if (nasdaqNews.length > 0) newsSources.add("nasdaq");
	return {
		id: instrument.id,
		code: instrument.code,
		name: instrument.name,
		market: instrument.market,
		currency: instrument.currency,
		profile: details,
		fundamentals: hasFundamentals(fundamentals) ? fundamentals : null,
		underlying: instrument.market === "ETF" && raw.etfUnderlying ? raw.etfUnderlying : null,
		news,
		updatedAt: typeof raw.fetchedAt === "number" && Number.isFinite(raw.fetchedAt) ? raw.fetchedAt : Date.now(),
		sources: {
			profile: profileSource,
			fundamentals: fundamentalsSource,
			news: [...newsSources]
		}
	};
}
/** Nasdaq 使用 BRK.A 这类点号类别股代码；指数与期货符号不适用。 */
function nasdaqTickerFromYahooSymbol(symbol) {
	const value = symbol.trim().toUpperCase();
	if (!/^[A-Z](?:[A-Z0-9]*|[A-Z0-9]*[.-][A-Z])$/.test(value)) return null;
	return value.replace("-", ".");
}
function aShareSecuCodeCandidates(instrument) {
	const [marketId, secIdCode] = readString(instrument.eastmoneySecId)?.split(".") ?? [];
	const code = (secIdCode || instrument.code).replace(/\D/g, "");
	if (!code) return [];
	if (marketId === "1") return [`${code}.SH`, `${code}.SS`];
	if (marketId === "0") return [`${code}.SZ`, `${code}.BJ`];
	if (/^(?:5|6|9)/.test(code)) return [`${code}.SH`, `${code}.SS`];
	if (/^(?:4|8)/.test(code)) return [`${code}.BJ`, `${code}.SZ`];
	return [`${code}.SZ`];
}
function hkSecuCode(instrument) {
	const digits = (instrument.tencentSymbol?.match(/^hk(\d+)$/i)?.[1] ?? instrument.code).replace(/\D/g, "");
	if (!digits) return null;
	return `${digits.padStart(5, "0").slice(-5)}.HK`;
}
async function fetchWithTimeout$1(url, headers) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS$1);
	try {
		const response = await fetch(url, {
			signal: controller.signal,
			headers: {
				"User-Agent": USER_AGENT$1,
				Accept: "application/json, text/plain, */*",
				...headers
			}
		});
		return response.ok ? response : null;
	} catch {
		return null;
	} finally {
		clearTimeout(timer);
	}
}
async function fetchJson(url, referer) {
	const response = await fetchWithTimeout$1(url, { Referer: referer });
	if (!response) return null;
	try {
		return await response.json();
	} catch {
		return null;
	}
}
async function fetchText(url, referer) {
	const response = await fetchWithTimeout$1(url, { Referer: referer });
	if (!response) return null;
	try {
		return await response.text();
	} catch {
		return null;
	}
}
async function fetchEastmoneyF10(instrument, options) {
	for (const secuCode of options.candidates) {
		const params = new URLSearchParams({
			reportName: options.reportName,
			columns: options.columns,
			filter: `(SECUCODE="${secuCode}")`,
			pageNumber: "1",
			pageSize: String(options.pageSize)
		});
		if (options.sort) {
			params.set("sortColumns", "REPORT_DATE");
			params.set("sortTypes", "-1");
		}
		const payload = await fetchJson(`https://datacenter.eastmoney.com/securities/api/data/v1/get?${params}`, "https://data.eastmoney.com/");
		if (firstEastmoneyRow(payload)) return payload;
	}
	return null;
}
async function fetchEastmoneyNews(instrument) {
	const param = JSON.stringify({
		uid: "",
		keyword: instrument.name,
		type: ["cmsArticleWebOld"],
		client: "web",
		clientType: "web",
		clientVersion: "curr",
		param: { cmsArticleWebOld: {
			searchScope: "default",
			sort: "time",
			pageIndex: 1,
			pageSize: 5
		} }
	});
	return fetchText(`https://search-api-web.eastmoney.com/search/jsonp?cb=x&param=${encodeURIComponent(param)}`, "https://so.eastmoney.com/");
}
async function fetchNasdaqNews(ticker) {
	return fetchJson(`https://api.nasdaq.com/api/news/topic/articlebysymbol?q=${encodeURIComponent(`${ticker}|STOCKS`)}&offset=0&limit=5&fallback=true`, "https://www.nasdaq.com/");
}
async function fetchNasdaqSummary(ticker) {
	return fetchJson(`https://api.nasdaq.com/api/quote/${encodeURIComponent(ticker)}/summary?assetclass=stocks`, "https://www.nasdaq.com/");
}
async function fetchTencentValuation(instrument) {
	const symbol = instrument.tencentSymbol ?? (instrument.market === "US" ? `us${instrument.yahooSymbol.replace(/-/g, ".")}` : null);
	if (!symbol) return void 0;
	const response = await fetchWithTimeout$1(`https://qt.gtimg.cn/q=${encodeURIComponent(symbol)}`, {});
	if (!response) return void 0;
	try {
		const payload = new TextDecoder("gbk").decode(await response.arrayBuffer()).match(/="([^"]*)"/)?.[1];
		if (!payload) return void 0;
		const parts = payload.split("~");
		const read = (index, scale = 1) => {
			const value = Number.parseFloat(parts[index] ?? "");
			return Number.isFinite(value) ? value * scale : null;
		};
		const marketCap = read(45, 1e8);
		const equityBookValue = read(46);
		const price = read(3);
		const totalShares = marketCap && price && price > 0 ? marketCap / price : null;
		return {
			marketCap,
			peTtm: read(39),
			pbTtm: instrument.market === "CN" || instrument.market === "ETF" ? equityBookValue : null,
			price,
			totalShares
		};
	} catch {
		return;
	}
}
/**
* 获取公司简介、最新财务指标与近期新闻。任何单一数据源失败都不会抛错。
*/
async function fetchCompanyProfile(instrument) {
	const cached = cache.get(instrument.id);
	if (cached && cached.expiresAt > Date.now()) return cached.value;
	const raw = {};
	const isAShare = instrument.market === "CN" || instrument.market === "ETF";
	const isCompany = [
		"CN",
		"ETF",
		"HK",
		"US"
	].includes(instrument.market);
	const ticker = instrument.market === "US" ? nasdaqTickerFromYahooSymbol(instrument.yahooSymbol) : null;
	const aShareCandidates = isAShare ? aShareSecuCodeCandidates(instrument) : [];
	const hkCode = instrument.market === "HK" ? hkSecuCode(instrument) : null;
	const eastmoneyCandidates = isAShare ? aShareCandidates : hkCode ? [hkCode] : [];
	const profileTask = isAShare && eastmoneyCandidates.length > 0 ? fetchEastmoneyF10(instrument, {
		reportName: "RPT_F10_BASIC_ORGINFO",
		columns: "ALL",
		candidates: eastmoneyCandidates,
		pageSize: 1
	}) : instrument.market === "US" && ticker ? fetchJson(`https://api.nasdaq.com/api/company/${encodeURIComponent(ticker)}/company-profile`, "https://www.nasdaq.com/") : Promise.resolve(null);
	const fundamentalsTask = isAShare && eastmoneyCandidates.length > 0 ? fetchEastmoneyF10(instrument, {
		reportName: "RPT_F10_FINANCE_MAINFINADATA",
		columns: "SECUCODE,SECURITY_NAME_ABBR,REPORT_DATE,REPORT_TYPE,EPSJB,BPS,ROEJQ,TOTALOPERATEREVETZ,PARENTNETPROFITTZ,XSMLL,XSJLL,ZCFZL",
		candidates: eastmoneyCandidates,
		pageSize: 1,
		sort: true
	}) : hkCode ? fetchEastmoneyF10(instrument, {
		reportName: "RPT_HKF10_FN_MAININDICATOR",
		columns: "SECUCODE,SECURITY_NAME_ABBR,REPORT_DATE,REPORT_TYPE,BASIC_EPS,EPS_TTM,BPS,ROE_AVG,OPERATE_INCOME,OPERATE_INCOME_YOY,HOLDER_PROFIT,HOLDER_PROFIT_YOY,GROSS_PROFIT_RATIO,NET_PROFIT_RATIO,DEBT_ASSET_RATIO,TOTAL_MARKET_CAP,PE_TTM,PB_TTM,DIVIDEND_RATE",
		candidates: eastmoneyCandidates,
		pageSize: 1,
		sort: true
	}) : instrument.market === "US" && ticker ? fetchJson(`https://api.nasdaq.com/api/company/${encodeURIComponent(ticker)}/financials?frequency=1`, "https://www.nasdaq.com/") : Promise.resolve(null);
	const trackingIndex = instrument.market === "ETF" ? resolveEtfTrackingIndex(instrument) : null;
	const [eastmoneyProfile, eastmoneyFundamentals, eastmoneyNews, nasdaqNews, nasdaqSummary, quoteValuation, underlyingValuation] = await Promise.all([
		profileTask,
		fundamentalsTask,
		isCompany ? fetchEastmoneyNews(instrument) : Promise.resolve(null),
		ticker ? fetchNasdaqNews(ticker) : Promise.resolve(null),
		ticker ? fetchNasdaqSummary(ticker) : Promise.resolve(null),
		fetchTencentValuation(instrument),
		trackingIndex ? fetchTencentValuation(trackingIndex) : Promise.resolve(void 0)
	]);
	if (instrument.market === "US") {
		raw.nasdaqProfile = eastmoneyProfile;
		raw.nasdaqFundamentals = eastmoneyFundamentals;
		raw.nasdaqNews = nasdaqNews;
		raw.nasdaqSummary = nasdaqSummary;
	} else {
		raw.eastmoneyProfile = eastmoneyProfile;
		raw.eastmoneyFundamentals = eastmoneyFundamentals;
	}
	raw.eastmoneyNews = eastmoneyNews;
	raw.quoteValuation = quoteValuation;
	raw.quotePrice = quoteValuation?.price ?? null;
	raw.etfUnderlying = trackingIndex ? {
		name: trackingIndex.name,
		code: trackingIndex.code,
		tencentSymbol: trackingIndex.tencentSymbol,
		peTtm: underlyingValuation?.peTtm ?? null,
		price: underlyingValuation?.price ?? null
	} : null;
	raw.fetchedAt = Date.now();
	const profile = parseCompanyProfile(instrument, raw);
	if (profile.fundamentals || profile.underlying?.peTtm || profile.profile.description || profile.news.length > 0) cache.set(instrument.id, {
		expiresAt: Date.now() + 6e5,
		value: profile
	});
	return profile;
}
// src/worker/providers/boards.ts
const FETCH_TIMEOUT_MS = 4e3;
const USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
const EASTMONEY_LIST_URL = "https://push2.eastmoney.com/api/qt/clist/get";
const BOARD_FIELDS = "f2,f3,f5,f6,f8,f12,f14,f62";
const STOCK_FIELDS = "f2,f3,f5,f6,f8,f12,f13,f14";
const INDUSTRY_FS = "m:90+t:2";
const BOARD_CACHE_TTL_MS = 3e4;
const STOCK_CACHE_TTL_MS = 45e3;
const BOARD_STALE_TTL_MS = 9e5;
let boardCache = null;
let boardRefreshInFlight = null;
let persistBoards = null;
const boardStockCache = /* @__PURE__ */ new Map();
const boardStockRefreshInFlight = /* @__PURE__ */ new Map();
async function fetchWithTimeout(url) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
	try {
		return await fetch(url, {
			signal: controller.signal,
			cache: "no-store",
			redirect: "follow",
			headers: {
				"User-Agent": USER_AGENT,
				Accept: "application/json,text/plain,*/*",
				Referer: "https://quote.eastmoney.com/"
			}
		});
	} finally {
		clearTimeout(timer);
	}
}
function eastmoneyHosts() {
	return [
		"https://push2.eastmoney.com",
		"https://17.push2.eastmoney.com",
		"https://82.push2.eastmoney.com",
		"https://push2delay.eastmoney.com"
	];
}
async function fetchWithRetry(url) {
	let lastError = null;
	for (const host of eastmoneyHosts()) {
		const candidate = url.replace("https://push2.eastmoney.com", host);
		try {
			const res = await fetchWithTimeout(candidate);
			if (res.ok) return res;
			lastError = /* @__PURE__ */ new Error(`Eastmoney board HTTP ${res.status}`);
		} catch (err) {
			lastError = err;
		}
	}
	throw lastError instanceof Error ? lastError : /* @__PURE__ */ new Error("Eastmoney board unavailable");
}
function finiteNumber(value, fallback = 0) {
	return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
function isValidRow(row) {
	return typeof row.f12 === "string" && row.f12.length > 0 && typeof row.f14 === "string";
}
function parseBoard(row) {
	if (!isValidRow(row) || !row.f12.startsWith("BK")) return null;
	const price = finiteNumber(row.f2);
	if (price <= 0) return null;
	return {
		code: row.f12,
		name: row.f14,
		price,
		changePercent: finiteNumber(row.f3),
		volume: finiteNumber(row.f5),
		amount: finiteNumber(row.f6),
		turnoverRate: finiteNumber(row.f8),
		netInflow: finiteNumber(row.f62)
	};
}
function parseStock(row) {
	if (!isValidRow(row) || row.f12.startsWith("BK")) return null;
	const price = finiteNumber(row.f2);
	if (price <= 0) return null;
	const market = finiteNumber(row.f13);
	return {
		code: row.f12,
		name: row.f14,
		secId: `${market === 1 ? 1 : 0}.${row.f12}`,
		price,
		changePercent: finiteNumber(row.f3),
		volume: finiteNumber(row.f5),
		amount: finiteNumber(row.f6),
		turnoverRate: finiteNumber(row.f8)
	};
}
async function fetchEastmoneyRows(query, count) {
	const params = new URLSearchParams({
		pn: "1",
		pz: String(count),
		po: "1",
		np: "1",
		fltt: "2",
		invt: "2",
		fid: "f6",
		fs: query,
		fields: query === INDUSTRY_FS ? BOARD_FIELDS : STOCK_FIELDS,
		ut: "bd1d9ddb04089700cf9c27f6f7426281"
	});
	const res = await fetchWithRetry(`${EASTMONEY_LIST_URL}?${params}`);
	if (!res.ok) throw new Error(`Eastmoney board HTTP ${res.status}`);
	const json = await res.json();
	return Array.isArray(json.data?.diff) ? json.data.diff : [];
}
const INDEX_TOTAL_SECIDS = [
	"1.000001",
	"0.399001",
	"0.899050"
];
/**
* 全市场当日累计成交额/成交量：上证指数+深证成指+北证50 的指数成交额（f48）/成交量（f47）之和。
* 行业板块共 496 个且含一、二、三级嵌套（如 电子⊃半导体⊃数字芯片设计），板块求和会重复计算，
* 实测会高估到约 2.3 倍，故合计必须走指数口径。任一指数失败则整体放弃，避免半截合计误导。
*/
async function fetchIndexTotals() {
	try {
		const results = await Promise.all(INDEX_TOTAL_SECIDS.map(async (secid) => {
			const json = await (await fetchWithRetry(`https://push2.eastmoney.com/api/qt/stock/get?secid=${secid}&fields=f47,f48&ut=bd1d9ddb04089700cf9c27f6f7426281`)).json();
			const amount = finiteNumber(json.data?.f48);
			const volume = finiteNumber(json.data?.f47);
			return amount > 0 && volume > 0 ? {
				amount,
				volume
			} : null;
		}));
		if (results.some((item) => !item)) return null;
		return {
			totalAmount: results.reduce((sum, item) => sum + (item?.amount ?? 0), 0),
			totalVolume: results.reduce((sum, item) => sum + (item?.volume ?? 0), 0)
		};
	} catch {
		return null;
	}
}
async function loadBoards() {
	const [rows, totals] = await Promise.all([fetchEastmoneyRows(INDUSTRY_FS, 100), fetchIndexTotals()]);
	const boards = rows.map(parseBoard).filter((board) => Boolean(board));
	if (boards.length === 0) throw new Error("No A-share industry boards returned");
	const payload = {
		boards,
		updatedAt: Date.now(),
		source: "eastmoney",
		...totals ? {
			totalAmount: totals.totalAmount,
			totalVolume: totals.totalVolume
		} : {}
	};
	persistBoards?.(payload);
	return payload;
}
/** A 股行业板块行情：电子、半导体、计算机等。多主机重试 + 短 TTL + 最近一次成功数据兜底。 */
async function fetchAShareBoards(forceRefresh = false, fallback) {
	if (!forceRefresh && boardCache && boardCache.expiresAt > Date.now()) return boardCache.value;
	if (boardRefreshInFlight) return await boardRefreshInFlight;
	if (!forceRefresh && boardCache && boardCache.value.boards.length > 0) {
		const lastUpdated = boardCache.value.updatedAt;
		if (Date.now() - lastUpdated < BOARD_STALE_TTL_MS) {
			boardRefreshInFlight = loadBoards().then((payload) => {
				boardCache = {
					expiresAt: Date.now() + BOARD_CACHE_TTL_MS,
					value: payload
				};
				return payload;
			}).catch(() => boardCache.value).finally(() => {
				boardRefreshInFlight = null;
			});
			return boardCache.value;
		}
	}
	if (fallback) boardCache = {
		expiresAt: Date.now() + BOARD_CACHE_TTL_MS,
		value: fallback
	};
	boardRefreshInFlight = loadBoards().then((payload) => {
		boardCache = {
			expiresAt: Date.now() + BOARD_CACHE_TTL_MS,
			value: payload
		};
		return payload;
	}).catch((err) => {
		if (boardCache?.value) return boardCache.value;
		throw err;
	}).finally(() => {
		boardRefreshInFlight = null;
	});
	return await boardRefreshInFlight;
}
function setAShareBoardsPersistence(persistence) {
	persistBoards = persistence;
}
async function loadBoardStocks(code, knownBoard) {
	const stocks = (await fetchEastmoneyRows(`b:${code}`, 500)).map(parseStock).filter((stock) => Boolean(stock));
	if (stocks.length === 0) throw new Error(`No constituents returned for ${code}`);
	const cachedBoard = boardCache?.value.boards.find((board) => board.code === code);
	const boardSummary = knownBoard || cachedBoard;
	return {
		board: {
			code,
			name: boardSummary?.name || code,
			price: boardSummary?.price ?? 0,
			changePercent: boardSummary?.changePercent ?? 0,
			volume: boardSummary?.volume ?? stocks.reduce((sum, stock) => sum + stock.volume, 0),
			amount: boardSummary?.amount ?? stocks.reduce((sum, stock) => sum + stock.amount, 0),
			turnoverRate: boardSummary?.turnoverRate ?? stocks.reduce((sum, stock) => sum + stock.turnoverRate, 0),
			netInflow: boardSummary?.netInflow ?? 0
		},
		stocks,
		updatedAt: Date.now(),
		source: "eastmoney"
	};
}
async function fetchAShareBoardStocks(code, forceRefresh = false, knownBoard) {
	if (!/^BK\d+$/i.test(code)) throw new Error(`Invalid board code: ${code}`);
	const cached = boardStockCache.get(code);
	if (!forceRefresh && cached && cached.expiresAt > Date.now()) return cached.value;
	const inFlight = boardStockRefreshInFlight.get(code);
	if (inFlight) return await inFlight;
	const refresh = loadBoardStocks(code, knownBoard).then((payload) => {
		boardStockCache.set(code, {
			expiresAt: Date.now() + STOCK_CACHE_TTL_MS,
			value: payload
		});
		return payload;
	}).finally(() => {
		boardStockRefreshInFlight.delete(code);
	});
	boardStockRefreshInFlight.set(code, refresh);
	return await refresh;
}
function rotatePinnedIds(pinnedIds, candidates) {
	const tradableIds = new Set(candidates.map((item) => item.id));
	const pinnedTradable = pinnedIds.filter((id) => tradableIds.has(id));
	if (pinnedTradable.length < 2) return pinnedIds;
	const rotated = [...pinnedTradable.slice(1), pinnedTradable[0]];
	const hidden = pinnedIds.filter((id) => !pinnedTradable.includes(id));
	return [...rotated, ...hidden];
}
function limitText(value, maxLength) {
	const chars = Array.from(value);
	if (chars.length <= maxLength) return value;
	return `${chars.slice(0, maxLength - 1).join("")}…`;
}
function formatPrice(price) {
	if (!Number.isFinite(price)) return "--";
	if (price >= 1e3) return price.toFixed(1);
	if (price >= 10) return price.toFixed(2);
	return price.toFixed(3);
}
function formatPct(pct) {
	if (!Number.isFinite(pct)) return "--";
	return `${pct > 0 ? "+" : ""}${pct.toFixed(2)}%`;
}
/**
* 构建底部状态栏：仅显示实际钉选的标的；若尚未钉选则回退到自选列表。
* 低调模式（stealthMode）下：纯中性灰、无涨跌箭头、仅显示代码与数字。
*/
function buildStatusBars(watchlist, pinnedIds, quotes, settings, cursorIndex) {
	const candidates = watchlist.filter((item) => item.market !== "INDEX" && item.market !== "COMMODITY");
	const pinnedCandidates = pinnedIds.filter((id, index, all) => all.indexOf(id) === index).map((id) => candidates.find((item) => item.id === id)).filter((item) => Boolean(item));
	const slots = (pinnedCandidates.length > 0 ? pinnedCandidates : candidates).slice(0, 3);
	if (slots.length === 0) return { items: [{
		id: "finpulse-slot-1",
		text: settings.stealthMode ? "metrics: idle" : "FinPulse · 暂无自选",
		tooltip: "打开 FinPulse 面板添加自选标的",
		tone: "neutral",
		visible: true
	}] };
	if (pinnedCandidates.length === 0) return { items: [{
		id: "finpulse-slot-1",
		text: settings.stealthMode ? "metrics: unpinned" : "FinPulse · 未钉选标的",
		tooltip: "在 FinPulse 面板中点击图钉，将标的显示到底部状态栏",
		tone: "neutral",
		visible: true
	}] };
	if (settings.statusBarMode === "rotate" && candidates.length > 0) {
		const start = cursorIndex % candidates.length;
		return { items: [buildCombinedBar([...candidates.slice(start), ...candidates.slice(0, start)].slice(0, 3), quotes, settings)] };
	}
	return { items: [buildCombinedBar(slots, quotes, settings)] };
}
function buildCombinedBar(instruments, quotes, settings) {
	const segments = instruments.map((inst) => {
		const quote = quotes[inst.id];
		if (!quote) return settings.stealthMode ? `${inst.code} --` : `${inst.name} --`;
		if (settings.stealthMode) return `${inst.code} ${formatPrice(quote.price)} ${formatPct(quote.changePercent)}`;
		return `${inst.name} ${formatPrice(quote.price)} ${formatPct(quote.changePercent)}`;
	});
	const lines = [
		settings.stealthMode ? "Metrics Snapshot" : "FinPulse 底部自选",
		"",
		...instruments.map((inst) => {
			const quote = quotes[inst.id];
			return quote ? `${settings.stealthMode ? inst.code : inst.name} (${inst.code}) ${formatPrice(quote.price)} ${formatPct(quote.changePercent)}` : `${inst.name} (${inst.code}) 行情加载中…`;
		})
	];
	return {
		id: "finpulse-slot-1",
		text: limitText(segments.join(" · "), 64),
		tooltip: fitTooltip(lines),
		tone: "neutral",
		visible: true
	};
}
function fitTooltip(headerAndEntries) {
	const [rawFirst = "", second = "", ...entries] = headerAndEntries;
	const first = limitText(rawFirst, 254);
	const header = second === "" ? [first, ""] : [first, second];
	const lines = [...header];
	for (const line of entries) {
		const candidate = [...lines, line].join("\n");
		if (Array.from(candidate).length > 256) break;
		lines.push(line);
	}
	const shown = Math.max(0, lines.length - header.length);
	if (shown < entries.length) {
		const remaining = `…另有 ${entries.length - shown} 项`;
		while (lines.length > header.length) {
			const candidate = [...lines, remaining].join("\n");
			if (Array.from(candidate).length <= 256) return candidate;
			lines.pop();
		}
	}
	return limitText(lines.join("\n"), 256);
}
// src/worker/main.ts
const STORAGE_WATCHLIST_KEY = "finpulse.watchlist.v1";
const STORAGE_BOARDS_KEY = "finpulse:a-share-boards:v1";
const DEFAULT_WATCHLIST_STATE = {
	items: DEFAULT_WATCHLIST,
	pinnedIds: [
		"CN:sh600519",
		"US:NVDA",
		"HK:00700"
	],
	selectedId: "CN:sh600519"
};
let pollTimer = null;
let rotateCursor = 0;
const GLOBAL_QUOTE_REFRESH_MS = 2e4;
function mergeQuotes(current, fresh) {
	const next = { ...current };
	for (const [id, quote] of Object.entries(fresh)) if (!next[id] || quote.updatedAt >= next[id].updatedAt) next[id] = quote;
	return next;
}
function boardInstrumentFromId(id, name) {
	const match = id.match(/^BK:(\d+)$/);
	if (!match) return void 0;
	const code = `BK${match[1]}`;
	return {
		id,
		code,
		name: name || code,
		market: "CN",
		eastmoneySecId: `90.${code}`,
		yahooSymbol: code,
		currency: "CNY"
	};
}
async function activate(orca) {
	const log = (msg) => {
		try {
			orca.log?.(`[finpulse] ${msg}`);
		} catch {}
	};
	let watchlistState = { ...DEFAULT_WATCHLIST_STATE };
	let settings = { ...DEFAULT_SETTINGS };
	let quotes = {};
	let lastUpdatedAt = 0;
	let globalQuotesUpdatedAt = 0;
	let refreshInFlight = null;
	let lastGoodBoards = null;
	async function loadPersistedState() {
		if (orca.settings) try {
			settings = normalizeSettings(await orca.settings.get());
		} catch {
			log("using default settings");
		}
		try {
			const savedWatchlist = await orca.host.call("storage.get", { key: STORAGE_WATCHLIST_KEY });
			if (savedWatchlist?.value && Array.isArray(savedWatchlist.value.items) && savedWatchlist.value.items.length > 0) {
				const saved = savedWatchlist.value;
				let migrated = false;
				const migratedItems = saved.items.map((item) => {
					const id = canonicalInstrumentId(item.id);
					if (id === item.id) return item;
					migrated = true;
					const code = id.slice(3);
					return {
						...item,
						id,
						code,
						yahooSymbol: code
					};
				});
				watchlistState = {
					...saved,
					items: migratedItems,
					pinnedIds: [...new Set(saved.pinnedIds.map((id) => canonicalInstrumentId(id)))],
					selectedId: canonicalInstrumentId(saved.selectedId)
				};
				if (migrated) await saveWatchlist();
			}
			if (savedWatchlist?.value && Array.isArray(savedWatchlist.value.items) && savedWatchlist.value.items.length === 0) {
				log("recovering empty watchlist with defaults");
				watchlistState = { ...DEFAULT_WATCHLIST_STATE };
			}
		} catch {
			log("using default watchlist state");
		}
		try {
			const savedBoards = await orca.host.call("storage.get", { key: STORAGE_BOARDS_KEY });
			if (savedBoards?.value && Array.isArray(savedBoards.value.boards) && savedBoards.value.boards.length > 0) lastGoodBoards = savedBoards.value;
		} catch {
			log("no cached A-share boards");
		}
	}
	async function saveWatchlist() {
		try {
			await orca.host.call("storage.set", {
				key: STORAGE_WATCHLIST_KEY,
				value: watchlistState
			});
		} catch (err) {
			log(`saveWatchlist failed: ${String(err)}`);
		}
	}
	setAShareBoardsPersistence((payload) => {
		lastGoodBoards = payload;
		orca.host.call("storage.set", {
			key: STORAGE_BOARDS_KEY,
			value: payload
		}).catch((err) => log(`saveBoards failed: ${String(err)}`));
	});
	async function writeSettings(next) {
		if (!orca.settings) {
			log("settings.set is unavailable on this Orca version");
			return;
		}
		for (const [key, value] of Object.entries(next)) try {
			await orca.settings.set(key, value);
		} catch (err) {
			log(`settings.set(${key}) failed: ${String(err)}`);
		}
		settings = normalizeSettings({
			...settings,
			...next
		});
		restartPolling();
		await updateStatusBars();
	}
	async function pushStatusBar(payload) {
		try {
			if (orca.host.has && !orca.host.has("statusBar.update")) return;
			await orca.host.call("statusBar.update", {
				id: payload.id,
				text: payload.text,
				tooltip: payload.tooltip.slice(0, 256),
				tone: payload.tone,
				visible: payload.visible
			});
		} catch (err) {
			log(`statusBar.update(${payload.id}) skipped: ${String(err)}`);
		}
	}
	async function hideStatusBar(id) {
		try {
			if (orca.host.has && !orca.host.has("statusBar.update")) return;
			await orca.host.call("statusBar.update", {
				id,
				visible: false
			});
		} catch {}
	}
	async function updateStatusBars() {
		const batch = buildStatusBars(watchlistState.items, watchlistState.pinnedIds, quotes, settings, rotateCursor);
		const calls = [];
		for (let index = 0; index < 3; index += 1) {
			const id = `finpulse-slot-${index + 1}`;
			const item = batch.items.find((candidate) => candidate.id === id);
			calls.push(item ? pushStatusBar(item) : hideStatusBar(id));
		}
		calls.push(hideStatusBar("finpulse-ticker"), hideStatusBar("finpulse-macro"));
		await Promise.all(calls);
	}
	function buildSnapshot() {
		return {
			watchlist: watchlistState,
			quotes,
			globalInstruments: GLOBAL_INSTRUMENTS,
			settings,
			lastUpdatedAt
		};
	}
	function findInstrument(id) {
		return watchlistState.items.find((i) => i.id === id) || GLOBAL_INSTRUMENTS.find((i) => i.id === id) || (id.startsWith("BK:") ? boardInstrumentFromId(id, quotes[id]?.name) : void 0);
	}
	async function fetchFullSnapshot(forceGlobal = false) {
		const includeGlobal = forceGlobal || Date.now() - globalQuotesUpdatedAt >= GLOBAL_QUOTE_REFRESH_MS;
		const fresh = await fetchAllQuotes(includeGlobal ? [...watchlistState.items, ...GLOBAL_INSTRUMENTS] : watchlistState.items);
		quotes = mergeQuotes(quotes, fresh);
		if (includeGlobal) globalQuotesUpdatedAt = Date.now();
		lastUpdatedAt = Date.now();
		let renamed = false;
		watchlistState.items = watchlistState.items.map((item) => {
			const q = quotes[item.id];
			if (q && q.name && q.name !== item.name && (item.name.startsWith("SH") || item.name.startsWith("SZ") || item.name.startsWith("HK:"))) {
				renamed = true;
				return {
					...item,
					name: q.name
				};
			}
			return item;
		});
		if (renamed) await saveWatchlist();
		if (settings.statusBarMode === "rotate") rotateCursor = (rotateCursor + 1) % Math.max(1, watchlistState.items.length);
		await updateStatusBars();
		try {
			orca.panels?.post?.("finpulse.quotesUpdated", buildSnapshot());
		} catch {}
		return buildSnapshot();
	}
	async function refreshQuotes(forceGlobal = false) {
		if (refreshInFlight) return await refreshInFlight;
		refreshInFlight = fetchFullSnapshot(forceGlobal).finally(() => {
			refreshInFlight = null;
		});
		return await refreshInFlight;
	}
	async function refreshAddedInstrument(instrument) {
		try {
			const quote = (await fetchAllQuotes([instrument]))[instrument.id];
			if (!quote) return;
			quotes = mergeQuotes(quotes, { [instrument.id]: quote });
			lastUpdatedAt = Date.now();
			let renamed = false;
			watchlistState.items = watchlistState.items.map((item) => {
				if (item.id === instrument.id && quote.name !== item.name && (item.name.startsWith("SH") || item.name.startsWith("SZ") || item.name.startsWith("BJ") || item.name.startsWith("HK:"))) {
					renamed = true;
					return {
						...item,
						name: quote.name
					};
				}
				return item;
			});
			if (renamed) await saveWatchlist();
			orca.panels?.post?.("finpulse.quotesUpdated", buildSnapshot());
			await updateStatusBars();
		} catch (err) {
			log(`quote refresh for ${instrument.id} failed: ${String(err)}`);
		}
	}
	function restartPolling() {
		if (pollTimer) clearInterval(pollTimer);
		const ms = Math.max(3, Math.min(60, settings.refreshIntervalSec || 5)) * 1e3;
		pollTimer = setInterval(() => {
			refreshQuotes().catch((err) => log(`poll error: ${String(err)}`));
		}, ms);
	}
	function registerHandler(name, handler) {
		orca.panels?.handle?.(name, (raw) => handler(raw || {}));
	}
	registerHandler("finpulse.getSnapshot", async () => {
		if (lastUpdatedAt === 0) refreshQuotes(true).catch((err) => log(`initial snapshot refresh failed: ${String(err)}`));
		return buildSnapshot();
	});
	registerHandler("finpulse.refreshNow", async () => {
		return await refreshQuotes(true);
	});
	registerHandler("finpulse.getKline", async (input) => {
		const id = String(input.id || watchlistState.selectedId);
		const interval = String(input.interval || "1d");
		const force = Boolean(input.force);
		const inst = findInstrument(id);
		if (!inst) throw new Error(`Unknown instrument: ${id}`);
		const { bars, source } = await fetchKlineBars(inst, interval, force);
		return {
			instrument: inst,
			interval,
			bars,
			summary: summarizeIndicators(bars),
			source
		};
	});
	registerHandler("finpulse.getAShareBoards", async (input) => {
		return await fetchAShareBoards(Boolean(input.force), lastGoodBoards ?? void 0);
	});
	registerHandler("finpulse.getAShareBoard", async (input) => {
		return await fetchAShareBoardStocks(String(input.code || ""), Boolean(input.force));
	});
	registerHandler("finpulse.getBoardKline", async (input) => {
		const code = String(input.code || "");
		const interval = String(input.interval || "1d");
		if (!/^BK\d+$/i.test(code)) throw new Error(`Invalid board code: ${code}`);
		const payload = await fetchAShareBoardStocks(code, false);
		quotes[`BK:${code.slice(2)}`] = {
			id: `BK:${code.slice(2)}`,
			code,
			name: payload.board.name,
			market: "CN",
			price: payload.board.price,
			prevClose: payload.board.changePercent === -100 ? 0 : payload.board.price / (1 + payload.board.changePercent / 100),
			change: payload.board.changePercent === -100 ? 0 : payload.board.price - payload.board.price / (1 + payload.board.changePercent / 100),
			changePercent: payload.board.changePercent,
			open: payload.board.price,
			high: payload.board.price,
			low: payload.board.price,
			volume: payload.board.volume,
			currency: "CNY",
			marketState: "CLOSED",
			updatedAt: payload.updatedAt,
			source: "fallback"
		};
		const inst = {
			id: `BK:${code.slice(2)}`,
			code,
			name: payload.board.name,
			market: "CN",
			eastmoneySecId: `90.${code}`,
			yahooSymbol: code,
			currency: "CNY"
		};
		const { bars, source } = await fetchKlineBars(inst, interval, Boolean(input.force));
		return {
			instrument: inst,
			interval,
			bars,
			summary: summarizeIndicators(bars),
			board: {
				...payload.board,
				name: inst.name
			},
			stocks: payload.stocks,
			source
		};
	});
	registerHandler("finpulse.getCompany", async (input) => {
		const id = String(input.id || watchlistState.selectedId);
		const inst = findInstrument(id);
		if (!inst) throw new Error(`Unknown instrument: ${id}`);
		return await fetchCompanyProfile(inst);
	});
	registerHandler("finpulse.addSymbol", async (input) => {
		const raw = String(input.symbol || "");
		const parsed = parseUserSymbol(raw, typeof input.name === "string" ? input.name : void 0);
		if (!parsed) throw new Error(`无法识别的代码格式：${raw}（示例：600519、00700、NVDA、GC=F、CL=F）`);
		if (!watchlistState.items.some((i) => i.id === parsed.id)) watchlistState.items = [parsed, ...watchlistState.items];
		watchlistState.selectedId = parsed.id;
		await saveWatchlist();
		const next = buildSnapshot();
		refreshAddedInstrument(parsed);
		return next;
	});
	registerHandler("finpulse.searchSymbols", async (input) => {
		return { suggestions: dedupeSuggestions(await searchInstruments(String(input.query || ""))) };
	});
	registerHandler("finpulse.addSuggestion", async (input) => {
		const suggestion = input.suggestion;
		if (!suggestion || typeof suggestion !== "object") throw new Error("缺少搜索候选");
		const parsed = suggestionToInstrument(suggestion);
		if (!watchlistState.items.some((item) => item.id === parsed.id)) watchlistState.items = [parsed, ...watchlistState.items];
		watchlistState.selectedId = parsed.id;
		await saveWatchlist();
		const next = buildSnapshot();
		refreshAddedInstrument(parsed);
		return next;
	});
	registerHandler("finpulse.removeSymbol", async (input) => {
		const id = String(input.id || "");
		watchlistState.items = watchlistState.items.filter((i) => i.id !== id);
		watchlistState.pinnedIds = watchlistState.pinnedIds.filter((pid) => pid !== id);
		if (watchlistState.selectedId === id) watchlistState.selectedId = watchlistState.items[0]?.id || GLOBAL_INSTRUMENTS[0].id;
		await saveWatchlist();
		await updateStatusBars();
		return buildSnapshot();
	});
	registerHandler("finpulse.togglePin", async (input) => {
		const id = String(input.id || "");
		if (watchlistState.pinnedIds.includes(id)) watchlistState.pinnedIds = watchlistState.pinnedIds.filter((pid) => pid !== id);
		else {
			watchlistState.pinnedIds = [id, ...watchlistState.pinnedIds].slice(0, 3);
			rotateCursor = 0;
		}
		await saveWatchlist();
		await updateStatusBars();
		return buildSnapshot();
	});
	registerHandler("finpulse.selectSymbol", async (input) => {
		const id = String(input.id || "");
		if (findInstrument(id)) {
			watchlistState.selectedId = id;
			await saveWatchlist();
		}
		return buildSnapshot();
	});
	registerHandler("finpulse.updateSettings", async (input) => {
		await writeSettings(input);
		return buildSnapshot();
	});
	orca.commands?.register("finpulse.refresh", async () => {
		await refreshQuotes();
		return {
			ok: true,
			updatedAt: lastUpdatedAt
		};
	});
	orca.commands?.register("finpulse.next-ticker", async () => {
		if (settings.statusBarMode === "rotate") {
			rotateCursor += 1;
			await updateStatusBars();
			return {
				ok: true,
				cursor: rotateCursor
			};
		}
		const candidates = watchlistState.items.filter((item) => item.market !== "INDEX" && item.market !== "COMMODITY");
		const nextPinned = rotatePinnedIds(watchlistState.pinnedIds, candidates);
		if (nextPinned === watchlistState.pinnedIds || nextPinned.join("\0") === watchlistState.pinnedIds.join("\0")) return {
			ok: true,
			pinned: watchlistState.pinnedIds.length
		};
		watchlistState.pinnedIds = nextPinned;
		await saveWatchlist();
		await updateStatusBars();
		return {
			ok: true,
			pinned: watchlistState.pinnedIds.length
		};
	});
	orca.commands?.register("finpulse.toggle-stealth", async () => {
		await writeSettings({ stealthMode: !settings.stealthMode });
		return {
			ok: true,
			stealthMode: settings.stealthMode
		};
	});
	await loadPersistedState();
	orca.settings?.onDidChange?.((change) => {
		(async () => {
			try {
				settings = normalizeSettings(await orca.settings.get());
				restartPolling();
				await updateStatusBars();
				orca.panels?.post?.("finpulse.quotesUpdated", buildSnapshot());
			} catch (err) {
				log(`settings.onDidChange failed (${change.key}): ${String(err)}`);
			}
		})();
	});
	await updateStatusBars();
	refreshQuotes(true).catch((err) => log(`initial fetch failed: ${String(err)}`));
	restartPolling();
	log("FinPulse worker activated");
}
async function deactivate() {
	if (pollTimer) {
		clearInterval(pollTimer);
		pollTimer = null;
	}
}
export { deactivate, activate as default };
