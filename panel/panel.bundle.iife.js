(function() {
	// node_modules/.pnpm/fancy-canvas@2.1.0/node_modules/fancy-canvas/size.mjs
	function size(_a) {
		var width = _a.width, height = _a.height;
		if (width < 0) throw new Error("Negative width is not allowed for Size");
		if (height < 0) throw new Error("Negative height is not allowed for Size");
		return {
			width,
			height
		};
	}
	function equalSizes(first, second) {
		return first.width === second.width && first.height === second.height;
	}
	// node_modules/.pnpm/fancy-canvas@2.1.0/node_modules/fancy-canvas/device-pixel-ratio.mjs
	var Observable = function() {
		function Observable(win) {
			var _this = this;
			this._resolutionListener = function() {
				return _this._onResolutionChanged();
			};
			this._resolutionMediaQueryList = null;
			this._observers = [];
			this._window = win;
			this._installResolutionListener();
		}
		Observable.prototype.dispose = function() {
			this._uninstallResolutionListener();
			this._window = null;
		};
		Object.defineProperty(Observable.prototype, "value", {
			get: function() {
				return this._window.devicePixelRatio;
			},
			enumerable: false,
			configurable: true
		});
		Observable.prototype.subscribe = function(next) {
			var _this = this;
			var observer = { next };
			this._observers.push(observer);
			return { unsubscribe: function() {
				_this._observers = _this._observers.filter(function(o) {
					return o !== observer;
				});
			} };
		};
		Observable.prototype._installResolutionListener = function() {
			if (this._resolutionMediaQueryList !== null) throw new Error("Resolution listener is already installed");
			var dppx = this._window.devicePixelRatio;
			this._resolutionMediaQueryList = this._window.matchMedia("all and (resolution: ".concat(dppx, "dppx)"));
			this._resolutionMediaQueryList.addListener(this._resolutionListener);
		};
		Observable.prototype._uninstallResolutionListener = function() {
			if (this._resolutionMediaQueryList !== null) {
				this._resolutionMediaQueryList.removeListener(this._resolutionListener);
				this._resolutionMediaQueryList = null;
			}
		};
		Observable.prototype._reinstallResolutionListener = function() {
			this._uninstallResolutionListener();
			this._installResolutionListener();
		};
		Observable.prototype._onResolutionChanged = function() {
			var _this = this;
			this._observers.forEach(function(observer) {
				return observer.next(_this._window.devicePixelRatio);
			});
			this._reinstallResolutionListener();
		};
		return Observable;
	}();
	function createObservable(win) {
		return new Observable(win);
	}
	// node_modules/.pnpm/fancy-canvas@2.1.0/node_modules/fancy-canvas/canvas-element-bitmap-size.mjs
	var DevicePixelContentBoxBinding = function() {
		function DevicePixelContentBoxBinding(canvasElement, transformBitmapSize, options) {
			var _a;
			this._canvasElement = null;
			this._bitmapSizeChangedListeners = [];
			this._suggestedBitmapSize = null;
			this._suggestedBitmapSizeChangedListeners = [];
			this._devicePixelRatioObservable = null;
			this._canvasElementResizeObserver = null;
			this._canvasElement = canvasElement;
			this._canvasElementClientSize = size({
				width: this._canvasElement.clientWidth,
				height: this._canvasElement.clientHeight
			});
			this._transformBitmapSize = transformBitmapSize !== null && transformBitmapSize !== void 0 ? transformBitmapSize : (function(size) {
				return size;
			});
			this._allowResizeObserver = (_a = options === null || options === void 0 ? void 0 : options.allowResizeObserver) !== null && _a !== void 0 ? _a : true;
			this._chooseAndInitObserver();
		}
		DevicePixelContentBoxBinding.prototype.dispose = function() {
			var _a, _b;
			if (this._canvasElement === null) throw new Error("Object is disposed");
			(_a = this._canvasElementResizeObserver) === null || _a === void 0 || _a.disconnect();
			this._canvasElementResizeObserver = null;
			(_b = this._devicePixelRatioObservable) === null || _b === void 0 || _b.dispose();
			this._devicePixelRatioObservable = null;
			this._suggestedBitmapSizeChangedListeners.length = 0;
			this._bitmapSizeChangedListeners.length = 0;
			this._canvasElement = null;
		};
		Object.defineProperty(DevicePixelContentBoxBinding.prototype, "canvasElement", {
			get: function() {
				if (this._canvasElement === null) throw new Error("Object is disposed");
				return this._canvasElement;
			},
			enumerable: false,
			configurable: true
		});
		Object.defineProperty(DevicePixelContentBoxBinding.prototype, "canvasElementClientSize", {
			get: function() {
				return this._canvasElementClientSize;
			},
			enumerable: false,
			configurable: true
		});
		Object.defineProperty(DevicePixelContentBoxBinding.prototype, "bitmapSize", {
			get: function() {
				return size({
					width: this.canvasElement.width,
					height: this.canvasElement.height
				});
			},
			enumerable: false,
			configurable: true
		});
		/**
		* Use this function to change canvas element client size until binding is disposed
		* @param clientSize New client size for bound HTMLCanvasElement
		*/
		DevicePixelContentBoxBinding.prototype.resizeCanvasElement = function(clientSize) {
			this._canvasElementClientSize = size(clientSize);
			this.canvasElement.style.width = "".concat(this._canvasElementClientSize.width, "px");
			this.canvasElement.style.height = "".concat(this._canvasElementClientSize.height, "px");
			this._invalidateBitmapSize();
		};
		DevicePixelContentBoxBinding.prototype.subscribeBitmapSizeChanged = function(listener) {
			this._bitmapSizeChangedListeners.push(listener);
		};
		DevicePixelContentBoxBinding.prototype.unsubscribeBitmapSizeChanged = function(listener) {
			this._bitmapSizeChangedListeners = this._bitmapSizeChangedListeners.filter(function(l) {
				return l !== listener;
			});
		};
		Object.defineProperty(DevicePixelContentBoxBinding.prototype, "suggestedBitmapSize", {
			get: function() {
				return this._suggestedBitmapSize;
			},
			enumerable: false,
			configurable: true
		});
		DevicePixelContentBoxBinding.prototype.subscribeSuggestedBitmapSizeChanged = function(listener) {
			this._suggestedBitmapSizeChangedListeners.push(listener);
		};
		DevicePixelContentBoxBinding.prototype.unsubscribeSuggestedBitmapSizeChanged = function(listener) {
			this._suggestedBitmapSizeChangedListeners = this._suggestedBitmapSizeChangedListeners.filter(function(l) {
				return l !== listener;
			});
		};
		DevicePixelContentBoxBinding.prototype.applySuggestedBitmapSize = function() {
			if (this._suggestedBitmapSize === null) return;
			var oldSuggestedSize = this._suggestedBitmapSize;
			this._suggestedBitmapSize = null;
			this._resizeBitmap(oldSuggestedSize);
			this._emitSuggestedBitmapSizeChanged(oldSuggestedSize, this._suggestedBitmapSize);
		};
		DevicePixelContentBoxBinding.prototype._resizeBitmap = function(newSize) {
			var oldSize = this.bitmapSize;
			if (equalSizes(oldSize, newSize)) return;
			this.canvasElement.width = newSize.width;
			this.canvasElement.height = newSize.height;
			this._emitBitmapSizeChanged(oldSize, newSize);
		};
		DevicePixelContentBoxBinding.prototype._emitBitmapSizeChanged = function(oldSize, newSize) {
			var _this = this;
			this._bitmapSizeChangedListeners.forEach(function(listener) {
				return listener.call(_this, oldSize, newSize);
			});
		};
		DevicePixelContentBoxBinding.prototype._suggestNewBitmapSize = function(newSize) {
			var oldSuggestedSize = this._suggestedBitmapSize;
			var finalNewSize = size(this._transformBitmapSize(newSize, this._canvasElementClientSize));
			var newSuggestedSize = equalSizes(this.bitmapSize, finalNewSize) ? null : finalNewSize;
			if (oldSuggestedSize === null && newSuggestedSize === null) return;
			if (oldSuggestedSize !== null && newSuggestedSize !== null && equalSizes(oldSuggestedSize, newSuggestedSize)) return;
			this._suggestedBitmapSize = newSuggestedSize;
			this._emitSuggestedBitmapSizeChanged(oldSuggestedSize, newSuggestedSize);
		};
		DevicePixelContentBoxBinding.prototype._emitSuggestedBitmapSizeChanged = function(oldSize, newSize) {
			var _this = this;
			this._suggestedBitmapSizeChangedListeners.forEach(function(listener) {
				return listener.call(_this, oldSize, newSize);
			});
		};
		DevicePixelContentBoxBinding.prototype._chooseAndInitObserver = function() {
			var _this = this;
			if (!this._allowResizeObserver) {
				this._initDevicePixelRatioObservable();
				return;
			}
			isDevicePixelContentBoxSupported().then(function(isSupported) {
				return isSupported ? _this._initResizeObserver() : _this._initDevicePixelRatioObservable();
			});
		};
		DevicePixelContentBoxBinding.prototype._initDevicePixelRatioObservable = function() {
			var _this = this;
			if (this._canvasElement === null) return;
			var win = canvasElementWindow(this._canvasElement);
			if (win === null) throw new Error("No window is associated with the canvas");
			this._devicePixelRatioObservable = createObservable(win);
			this._devicePixelRatioObservable.subscribe(function() {
				return _this._invalidateBitmapSize();
			});
			this._invalidateBitmapSize();
		};
		DevicePixelContentBoxBinding.prototype._invalidateBitmapSize = function() {
			var _a, _b;
			if (this._canvasElement === null) return;
			var win = canvasElementWindow(this._canvasElement);
			if (win === null) return;
			var ratio = (_b = (_a = this._devicePixelRatioObservable) === null || _a === void 0 ? void 0 : _a.value) !== null && _b !== void 0 ? _b : win.devicePixelRatio;
			var canvasRects = this._canvasElement.getClientRects();
			var newSize = canvasRects[0] !== void 0 ? predictedBitmapSize(canvasRects[0], ratio) : size({
				width: this._canvasElementClientSize.width * ratio,
				height: this._canvasElementClientSize.height * ratio
			});
			this._suggestNewBitmapSize(newSize);
		};
		DevicePixelContentBoxBinding.prototype._initResizeObserver = function() {
			var _this = this;
			if (this._canvasElement === null) return;
			this._canvasElementResizeObserver = new ResizeObserver(function(entries) {
				var entry = entries.find(function(entry) {
					return entry.target === _this._canvasElement;
				});
				if (!entry || !entry.devicePixelContentBoxSize || !entry.devicePixelContentBoxSize[0]) return;
				var entrySize = entry.devicePixelContentBoxSize[0];
				var newSize = size({
					width: entrySize.inlineSize,
					height: entrySize.blockSize
				});
				_this._suggestNewBitmapSize(newSize);
			});
			this._canvasElementResizeObserver.observe(this._canvasElement, { box: "device-pixel-content-box" });
		};
		return DevicePixelContentBoxBinding;
	}();
	function bindTo(canvasElement, target) {
		if (target.type === "device-pixel-content-box") return new DevicePixelContentBoxBinding(canvasElement, target.transform, target.options);
		throw new Error("Unsupported binding target");
	}
	function canvasElementWindow(canvasElement) {
		return canvasElement.ownerDocument.defaultView;
	}
	function isDevicePixelContentBoxSupported() {
		return new Promise(function(resolve) {
			var ro = new ResizeObserver(function(entries) {
				resolve(entries.every(function(entry) {
					return "devicePixelContentBoxSize" in entry;
				}));
				ro.disconnect();
			});
			ro.observe(document.body, { box: "device-pixel-content-box" });
		}).catch(function() {
			return false;
		});
	}
	function predictedBitmapSize(canvasRect, ratio) {
		return size({
			width: Math.round(canvasRect.left * ratio + canvasRect.width * ratio) - Math.round(canvasRect.left * ratio),
			height: Math.round(canvasRect.top * ratio + canvasRect.height * ratio) - Math.round(canvasRect.top * ratio)
		});
	}
	// node_modules/.pnpm/fancy-canvas@2.1.0/node_modules/fancy-canvas/canvas-rendering-target.mjs
	/**
	* @experimental
	*/
	var CanvasRenderingTarget2D = function() {
		function CanvasRenderingTarget2D(context, mediaSize, bitmapSize) {
			if (mediaSize.width === 0 || mediaSize.height === 0) throw new TypeError("Rendering target could only be created on a media with positive width and height");
			this._mediaSize = mediaSize;
			if (bitmapSize.width === 0 || bitmapSize.height === 0) throw new TypeError("Rendering target could only be created using a bitmap with positive integer width and height");
			this._bitmapSize = bitmapSize;
			this._context = context;
		}
		CanvasRenderingTarget2D.prototype.useMediaCoordinateSpace = function(f) {
			try {
				this._context.save();
				this._context.setTransform(1, 0, 0, 1, 0, 0);
				this._context.scale(this._horizontalPixelRatio, this._verticalPixelRatio);
				return f({
					context: this._context,
					mediaSize: this._mediaSize
				});
			} finally {
				this._context.restore();
			}
		};
		CanvasRenderingTarget2D.prototype.useBitmapCoordinateSpace = function(f) {
			try {
				this._context.save();
				this._context.setTransform(1, 0, 0, 1, 0, 0);
				return f({
					context: this._context,
					mediaSize: this._mediaSize,
					bitmapSize: this._bitmapSize,
					horizontalPixelRatio: this._horizontalPixelRatio,
					verticalPixelRatio: this._verticalPixelRatio
				});
			} finally {
				this._context.restore();
			}
		};
		Object.defineProperty(CanvasRenderingTarget2D.prototype, "_horizontalPixelRatio", {
			get: function() {
				return this._bitmapSize.width / this._mediaSize.width;
			},
			enumerable: false,
			configurable: true
		});
		Object.defineProperty(CanvasRenderingTarget2D.prototype, "_verticalPixelRatio", {
			get: function() {
				return this._bitmapSize.height / this._mediaSize.height;
			},
			enumerable: false,
			configurable: true
		});
		return CanvasRenderingTarget2D;
	}();
	/**
	* @experimental
	*/
	function tryCreateCanvasRenderingTarget2D(binding, contextOptions) {
		var mediaSize = binding.canvasElementClientSize;
		if (mediaSize.width === 0 || mediaSize.height === 0) return null;
		var bitmapSize = binding.bitmapSize;
		if (bitmapSize.width === 0 || bitmapSize.height === 0) return null;
		var context = binding.canvasElement.getContext("2d", contextOptions);
		if (context === null) return null;
		return new CanvasRenderingTarget2D(context, mediaSize, bitmapSize);
	}
	// node_modules/.pnpm/lightweight-charts@5.3.0/node_modules/lightweight-charts/dist/lightweight-charts.production.mjs
	/*!
	* @license
	* TradingView Lightweight Charts™ v5.3.0
	* Copyright (c) 2026 TradingView, Inc.
	* Licensed under Apache License 2.0 https://www.apache.org/licenses/LICENSE-2.0
	*/
	const e = {
		title: "",
		visible: !0,
		hitTestTolerance: 3,
		lastValueVisible: !0,
		priceLineVisible: !0,
		priceLineSource: 0,
		priceLineWidth: 1,
		priceLineColor: "",
		priceLineStyle: 2,
		baseLineVisible: !0,
		baseLineWidth: 1,
		baseLineColor: "#B2B5BE",
		baseLineStyle: 0,
		priceFormat: {
			type: "price",
			precision: 2,
			minMove: .01
		}
	};
	var r;
	var h;
	function a(t, i) {
		const n = function(t, i) {
			switch (t) {
				case 0:
				default: return [];
				case 1: return [i, i];
				case 2: return [2 * i, 2 * i];
				case 3: return [6 * i, 6 * i];
				case 4: return [i, 4 * i];
			}
		}(i, t.lineWidth);
		return t.setLineDash(n), n;
	}
	function l(t, i, n, s) {
		t.beginPath();
		const e = t.lineWidth % 2 ? .5 : 0;
		t.moveTo(n, i + e), t.lineTo(s, i + e), t.stroke();
	}
	function o(t, i) {
		if (!t) throw new Error("Assertion failed" + (i ? ": " + i : ""));
	}
	function _(t) {
		if (void 0 === t) throw new Error("Value is undefined");
		return t;
	}
	function u(t) {
		if (null === t) throw new Error("Value is null");
		return t;
	}
	function c(t) {
		return u(_(t));
	}
	(function(t) {
		t[t.Simple = 0] = "Simple", t[t.WithSteps = 1] = "WithSteps", t[t.Curved = 2] = "Curved";
	})(r || (r = {})), function(t) {
		t[t.Solid = 0] = "Solid", t[t.Dotted = 1] = "Dotted", t[t.Dashed = 2] = "Dashed", t[t.LargeDashed = 3] = "LargeDashed", t[t.SparseDotted = 4] = "SparseDotted";
	}(h || (h = {}));
	var d = class {
		constructor() {
			this.t = [];
		}
		i(t, i, n) {
			const s = {
				h: t,
				l: i,
				o: !0 === n
			};
			this.t.push(s);
		}
		_(t) {
			const i = this.t.findIndex((i) => t === i.h);
			i > -1 && this.t.splice(i, 1);
		}
		u(t) {
			this.t = this.t.filter((i) => i.l !== t);
		}
		p(t, i, n) {
			const s = [...this.t];
			this.t = this.t.filter((t) => !t.o), s.forEach((s) => s.h(t, i, n));
		}
		v() {
			return this.t.length > 0;
		}
		m() {
			this.t = [];
		}
	};
	function f(t, ...i) {
		for (const n of i) for (const i in n) void 0 !== n[i] && Object.prototype.hasOwnProperty.call(n, i) && ![
			"__proto__",
			"constructor",
			"prototype"
		].includes(i) && ("object" != typeof n[i] || null === n[i] || void 0 === t[i] || Array.isArray(n[i]) ? t[i] = n[i] : f(t[i], n[i]));
		return t;
	}
	function p(t) {
		return "number" == typeof t && isFinite(t);
	}
	function v(t) {
		return "number" == typeof t && t % 1 == 0;
	}
	function m(t) {
		return "string" == typeof t;
	}
	function w(t) {
		return "boolean" == typeof t;
	}
	function M(t) {
		const i = t;
		if (!i || "object" != typeof i) return i;
		let n, s, e;
		for (s in n = Array.isArray(i) ? [] : {}, i) Object.prototype.hasOwnProperty.call(i, s) && (e = i[s], n[s] = e && "object" == typeof e ? M(e) : e);
		return n;
	}
	function g(t) {
		return null !== t;
	}
	function b(t) {
		return null === t ? void 0 : t;
	}
	const S = "-apple-system, BlinkMacSystemFont, 'Trebuchet MS', Roboto, Ubuntu, sans-serif";
	function x(t, i, n) {
		return void 0 === i && (i = S), `${n = void 0 !== n ? `${n} ` : ""}${t}px ${i}`;
	}
	var C = class {
		constructor(t) {
			this.M = {
				S: 1,
				C: 5,
				P: NaN,
				k: "",
				T: "",
				R: "",
				D: "",
				I: 0,
				V: 0,
				B: 0,
				A: 0,
				L: 0
			}, this.O = t;
		}
		N() {
			const t = this.M, i = this.F(), n = this.W();
			return t.P === i && t.T === n || (t.P = i, t.T = n, t.k = x(i, n), t.A = 2.5 / 12 * i, t.I = t.A, t.V = i / 12 * t.C, t.B = i / 12 * t.C, t.L = 0), t.R = this.H(), t.D = this.U(), this.M;
		}
		H() {
			return this.O.N().layout.textColor;
		}
		U() {
			return this.O.$();
		}
		F() {
			return this.O.N().layout.fontSize;
		}
		W() {
			return this.O.N().layout.fontFamily;
		}
	};
	function y(t) {
		return t < 0 ? 0 : t > 255 ? 255 : Math.round(t) || 0;
	}
	function P(t) {
		return .199 * t[0] + .687 * t[1] + .114 * t[2];
	}
	var k = class {
		constructor(t, i) {
			this.j = /* @__PURE__ */ new Map(), this.q = t, i && (this.j = i);
		}
		Y(t, i) {
			if ("transparent" === t) return t;
			const n = this.K(t), s = n[3];
			return `rgba(${n[0]}, ${n[1]}, ${n[2]}, ${i * s})`;
		}
		Z(t) {
			const i = this.K(t);
			return {
				G: `rgb(${i[0]}, ${i[1]}, ${i[2]})`,
				X: P(i) > 160 ? "black" : "white"
			};
		}
		J(t) {
			return P(this.K(t));
		}
		tt(t, i, n) {
			const [s, e, r, h] = this.K(t), [a, l, o, _] = this.K(i), u = [
				y(s + n * (a - s)),
				y(e + n * (l - e)),
				y(r + n * (o - r)),
				(c = h + n * (_ - h), c <= 0 || c > 1 ? Math.min(Math.max(c, 0), 1) : Math.round(1e4 * c) / 1e4)
			];
			var c;
			return `rgba(${u[0]}, ${u[1]}, ${u[2]}, ${u[3]})`;
		}
		K(t) {
			const i = this.j.get(t);
			if (i) return i;
			const s = function(t) {
				const i = document.createElement("div");
				i.style.display = "none", document.body.appendChild(i), i.style.color = t;
				const n = window.getComputedStyle(i).color;
				return document.body.removeChild(i), n;
			}(t).match(/^rgba?\s*\((\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d*\.?\d+))?\)$/);
			if (!s) {
				if (this.q.length) for (const i of this.q) {
					const n = i(t);
					if (n) return this.j.set(t, n), n;
				}
				throw new Error(`Failed to parse color: ${t}`);
			}
			const e = [
				parseInt(s[1], 10),
				parseInt(s[2], 10),
				parseInt(s[3], 10),
				s[4] ? parseFloat(s[4]) : 1
			];
			return this.j.set(t, e), e;
		}
	};
	var T = class {
		constructor() {
			this.it = [];
		}
		nt(t) {
			this.it = t;
		}
		st(t, i, n) {
			this.it.forEach((s) => {
				s.st(t, i, n);
			});
		}
	};
	var R = class {
		st(t, i, n) {
			t.useBitmapCoordinateSpace((t) => this.et(t, i, n));
		}
	};
	var D = class extends R {
		constructor() {
			super(...arguments), this.rt = null;
		}
		ht(t) {
			this.rt = t;
		}
		et({ context: t, horizontalPixelRatio: i, verticalPixelRatio: n }) {
			if (null === this.rt || null === this.rt.lt) return;
			const s = this.rt.lt, e = this.rt, r = Math.max(1, Math.floor(i)) % 2 / 2, h = (h) => {
				t.beginPath();
				for (let a = s.to - 1; a >= s.from; --a) {
					const s = e.ot[a], l = Math.round(s._t * i) + r, o = s.ut * n, _ = h * n + r;
					t.moveTo(l, o), t.arc(l, o, _, 0, 2 * Math.PI);
				}
				t.fill();
			};
			e.ct > 0 && (t.fillStyle = e.dt, h(e.ft + e.ct)), t.fillStyle = e.vt, h(e.ft);
		}
	};
	function I() {
		return {
			ot: [{
				_t: 0,
				ut: 0,
				wt: 0,
				Mt: 0
			}],
			vt: "",
			dt: "",
			ft: 0,
			ct: 0,
			lt: null
		};
	}
	const V = {
		from: 0,
		to: 1
	};
	var B = class {
		constructor(t, i, n) {
			this.gt = new T(), this.bt = [], this.St = [], this.xt = !0, this.O = t, this.Ct = i, this.yt = n, this.gt.nt(this.bt);
		}
		Pt(t) {
			this.kt(), this.xt = !0;
		}
		Tt() {
			return this.xt && (this.Rt(), this.xt = !1), this.gt;
		}
		kt() {
			const t = this.yt.Dt();
			t.length !== this.bt.length && (this.St = t.map(I), this.bt = this.St.map((t) => {
				const i = new D();
				return i.ht(t), i;
			}), this.gt.nt(this.bt));
		}
		Rt() {
			const t = 2 === this.Ct.N().mode || !this.Ct.It(), i = this.yt.Vt(), n = this.Ct.Bt(), s = this.O.Et();
			this.kt(), i.forEach((i, e) => {
				const r = this.St[e], h = i.At(n), a = i.Lt();
				!t && null !== h && i.It() && null !== a ? (r.vt = h.zt, r.ft = h.ft, r.ct = h.Ot, r.ot[0].Mt = h.Mt, r.ot[0].ut = i.Ft().Nt(h.Mt, a.Wt), r.dt = h.Ht ?? this.O.Ut(r.ot[0].ut / i.Ft().$t()), r.ot[0].wt = n, r.ot[0]._t = s.jt(n), r.lt = V) : r.lt = null;
			});
		}
	};
	var E = class extends R {
		constructor(t) {
			super(), this.qt = t;
		}
		et({ context: t, bitmapSize: i, horizontalPixelRatio: n, verticalPixelRatio: s }) {
			if (null === this.qt) return;
			const e = this.qt.Yt.It, r = this.qt.Kt.It;
			if (!e && !r) return;
			const h = Math.round(this.qt._t * n), o = Math.round(this.qt.ut * s);
			t.lineCap = "butt", e && h >= 0 && (t.lineWidth = Math.floor(this.qt.Yt.ct * n), t.strokeStyle = this.qt.Yt.R, t.fillStyle = this.qt.Yt.R, a(t, this.qt.Yt.Zt), function(t, i, n, s) {
				t.beginPath();
				const e = t.lineWidth % 2 ? .5 : 0;
				t.moveTo(i + e, n), t.lineTo(i + e, s), t.stroke();
			}(t, h, 0, i.height)), r && o >= 0 && (t.lineWidth = Math.floor(this.qt.Kt.ct * s), t.strokeStyle = this.qt.Kt.R, t.fillStyle = this.qt.Kt.R, a(t, this.qt.Kt.Zt), l(t, o, 0, i.width));
		}
	};
	var A = class {
		constructor(t, i) {
			this.xt = !0, this.Gt = {
				Yt: {
					ct: 1,
					Zt: 0,
					R: "",
					It: !1
				},
				Kt: {
					ct: 1,
					Zt: 0,
					R: "",
					It: !1
				},
				_t: 0,
				ut: 0
			}, this.Xt = new E(this.Gt), this.Jt = t, this.yt = i;
		}
		Pt() {
			this.xt = !0;
		}
		Tt(t) {
			return this.xt && (this.Rt(), this.xt = !1), this.Xt;
		}
		Rt() {
			const t = this.Jt.It(), i = this.yt.Qt().N().crosshair, n = this.Gt;
			if (2 === i.mode) return n.Kt.It = !1, void (n.Yt.It = !1);
			n.Kt.It = t && this.Jt.ti(this.yt), n.Yt.It = t && this.Jt.ii(), n.Kt.ct = i.horzLine.width, n.Kt.Zt = i.horzLine.style, n.Kt.R = i.horzLine.color, n.Yt.ct = i.vertLine.width, n.Yt.Zt = i.vertLine.style, n.Yt.R = i.vertLine.color, n._t = this.Jt.ni(), n.ut = this.Jt.si();
		}
	};
	function L(t, i, n, s, e, r) {
		t.fillRect(i + r, n, s - 2 * r, r), t.fillRect(i + r, n + e - r, s - 2 * r, r), t.fillRect(i, n, r, e), t.fillRect(i + s - r, n, r, e);
	}
	function z(t, i, n, s, e, r) {
		t.save(), t.globalCompositeOperation = "copy", t.fillStyle = r, t.fillRect(i, n, s, e), t.restore();
	}
	function O(t, i, n, s, e, r) {
		t.beginPath(), t.roundRect ? t.roundRect(i, n, s, e, r) : (t.lineTo(i + s - r[1], n), 0 !== r[1] && t.arcTo(i + s, n, i + s, n + r[1], r[1]), t.lineTo(i + s, n + e - r[2]), 0 !== r[2] && t.arcTo(i + s, n + e, i + s - r[2], n + e, r[2]), t.lineTo(i + r[3], n + e), 0 !== r[3] && t.arcTo(i, n + e, i, n + e - r[3], r[3]), t.lineTo(i, n + r[0]), 0 !== r[0] && t.arcTo(i, n, i + r[0], n, r[0]));
	}
	function N(t, i, n, s, e, r, h = 0, a = [
		0,
		0,
		0,
		0
	], l = "") {
		if (t.save(), !h || !l || l === r) return O(t, i, n, s, e, a), t.fillStyle = r, t.fill(), void t.restore();
		const o = h / 2;
		var _;
		O(t, i + o, n + o, s - h, e - h, (_ = -o, a.map((t) => 0 === t ? t : t + _))), "transparent" !== r && (t.fillStyle = r, t.fill()), "transparent" !== l && (t.lineWidth = h, t.strokeStyle = l, t.closePath(), t.stroke()), t.restore();
	}
	function F(t, i, n, s, e, r, h) {
		t.save(), t.globalCompositeOperation = "copy";
		const a = t.createLinearGradient(0, 0, 0, e);
		a.addColorStop(0, r), a.addColorStop(1, h), t.fillStyle = a, t.fillRect(i, n, s, e), t.restore();
	}
	var W = class {
		constructor(t, i) {
			this.ht(t, i);
		}
		ht(t, i) {
			this.qt = t, this.ei = i;
		}
		$t(t, i) {
			return this.qt.It ? t.P + t.A + t.I : 0;
		}
		st(t, i, n, s) {
			if (!this.qt.It || 0 === this.qt.ri.length) return;
			const e = this.qt.R, r = this.ei.G, h = t.useBitmapCoordinateSpace((t) => {
				const h = t.context;
				h.font = i.k;
				const a = this.hi(t, i, n, s), l = a.ai;
				return a.li ? N(h, l.oi, l._i, l.ui, l.ci, r, l.di, [
					l.ft,
					0,
					0,
					l.ft
				], r) : N(h, l.fi, l._i, l.ui, l.ci, r, l.di, [
					0,
					l.ft,
					l.ft,
					0
				], r), this.qt.pi && (h.fillStyle = e, h.fillRect(l.fi, l.mi, l.wi - l.fi, l.Mi)), this.qt.gi && (h.fillStyle = i.D, h.fillRect(a.li ? l.bi - l.di : 0, l._i, l.di, l.Si - l._i)), a;
			});
			t.useMediaCoordinateSpace(({ context: t }) => {
				const n = h.xi;
				t.font = i.k, t.textAlign = h.li ? "right" : "left", t.textBaseline = "middle", t.fillStyle = e, t.fillText(this.qt.ri, n.Ci, (n._i + n.Si) / 2 + n.yi);
			});
		}
		hi(t, i, n, s) {
			const { context: e, bitmapSize: r, mediaSize: h, horizontalPixelRatio: a, verticalPixelRatio: l } = t, o = this.qt.pi || !this.qt.Pi ? i.C : 0, _ = this.qt.ki ? i.S : 0, u = i.A + this.ei.Ti, c = i.I + this.ei.Ri, d = i.V, f = i.B, p = this.qt.ri, v = i.P, m = n.Di(e, p), w = Math.ceil(n.Ii(e, p)), M = v + u + c, g = i.S + d + f + w + o, b = Math.max(1, Math.floor(l));
			let S = Math.round(M * l);
			S % 2 != b % 2 && (S += 1);
			const x = _ > 0 ? Math.max(1, Math.floor(_ * a)) : 0, C = Math.round(g * a), y = Math.round(o * a), P = this.ei.Vi ?? this.ei.Bi ?? this.ei.Ei, k = Math.round(P * l) - Math.floor(.5 * l), T = Math.floor(k + b / 2 - S / 2), R = T + S, D = "right" === s, I = D ? h.width - _ : _, V = D ? r.width - x : x;
			let B, E, A;
			return D ? (B = V - C, E = V - y, A = I - o - d - _) : (B = V + C, E = V + y, A = I + o + d), {
				li: D,
				ai: {
					_i: T,
					mi: k,
					Si: R,
					ui: C,
					ci: S,
					ft: 2 * a,
					di: x,
					oi: B,
					fi: V,
					wi: E,
					Mi: b,
					bi: r.width
				},
				xi: {
					_i: T / l,
					Si: R / l,
					Ci: A,
					yi: m
				}
			};
		}
	};
	var H = class {
		constructor(t) {
			this.Ai = {
				Ei: 0,
				G: "#000",
				Ri: 0,
				Ti: 0
			}, this.Li = {
				ri: "",
				It: !1,
				pi: !0,
				Pi: !1,
				Ht: "",
				R: "#FFF",
				gi: !1,
				ki: !1
			}, this.zi = {
				ri: "",
				It: !1,
				pi: !1,
				Pi: !0,
				Ht: "",
				R: "#FFF",
				gi: !0,
				ki: !0
			}, this.xt = !0, this.Oi = new (t || W)(this.Li, this.Ai), this.Ni = new (t || W)(this.zi, this.Ai);
		}
		ri() {
			return this.Fi(), this.Li.ri;
		}
		Ei() {
			return this.Fi(), this.Ai.Ei;
		}
		Pt() {
			this.xt = !0;
		}
		$t(t, i = !1) {
			return Math.max(this.Oi.$t(t, i), this.Ni.$t(t, i));
		}
		Wi() {
			return this.Ai.Vi ?? null;
		}
		Hi() {
			return this.Ai.Vi ?? this.Ai.Bi ?? this.Ei();
		}
		Ui(t) {
			this.Ai.Bi = t ?? void 0;
		}
		$i() {
			return this.Fi(), this.Li.It || this.zi.It;
		}
		ji() {
			return this.Fi(), this.Li.It;
		}
		Tt(t) {
			return this.Fi(), this.Li.pi = this.Li.pi && t.N().ticksVisible, this.zi.pi = this.zi.pi && t.N().ticksVisible, this.Oi.ht(this.Li, this.Ai), this.Ni.ht(this.zi, this.Ai), this.Oi;
		}
		qi() {
			return this.Fi(), this.Oi.ht(this.Li, this.Ai), this.Ni.ht(this.zi, this.Ai), this.Ni;
		}
		Fi() {
			this.xt && (this.Li.pi = !0, this.zi.pi = !1, this.Yi(this.Li, this.zi, this.Ai));
		}
	};
	var U = class extends H {
		constructor(t, i, n) {
			super(), this.Jt = t, this.Ki = i, this.Zi = n;
		}
		Yi(t, i, n) {
			if (t.It = !1, 2 === this.Jt.N().mode) return;
			const s = this.Jt.N().horzLine;
			if (!s.labelVisible) return;
			const e = this.Ki.Lt();
			if (!this.Jt.It() || this.Ki.Gi() || null === e) return;
			const r = this.Ki.Xi().Z(s.labelBackgroundColor);
			n.G = r.G, t.R = r.X;
			const h = 2 / 12 * this.Ki.P();
			n.Ti = h, n.Ri = h;
			const a = this.Zi(this.Ki);
			n.Ei = a.Ei, t.ri = this.Ki.Ji(a.Mt, e), t.It = !0;
		}
	};
	const $ = /[1-9]/g;
	var j = class {
		constructor() {
			this.qt = null;
		}
		ht(t) {
			this.qt = t;
		}
		st(t, i) {
			if (null === this.qt || !1 === this.qt.It || 0 === this.qt.ri.length) return;
			const n = t.useMediaCoordinateSpace(({ context: t }) => (t.font = i.k, Math.round(i.Qi.Ii(t, u(this.qt).ri, $))));
			if (n <= 0) return;
			const s = i.tn, e = n + 2 * s, r = e / 2, h = this.qt.nn;
			let a = this.qt.Ei, l = Math.floor(a - r) + .5;
			l < 0 ? (a += Math.abs(0 - l), l = Math.floor(a - r) + .5) : l + e > h && (a -= Math.abs(h - (l + e)), l = Math.floor(a - r) + .5);
			const o = l + e, _ = Math.ceil(0 + i.S + i.C + i.A + i.P + i.I);
			t.useBitmapCoordinateSpace(({ context: t, horizontalPixelRatio: n, verticalPixelRatio: s }) => {
				const e = u(this.qt);
				t.fillStyle = e.G;
				const r = Math.round(l * n), h = Math.round(0 * s), a = Math.round(o * n), c = Math.round(_ * s), d = Math.round(2 * n);
				if (t.beginPath(), t.moveTo(r, h), t.lineTo(r, c - d), t.arcTo(r, c, r + d, c, d), t.lineTo(a - d, c), t.arcTo(a, c, a, c - d, d), t.lineTo(a, h), t.fill(), e.pi) {
					const r = Math.round(e.Ei * n), a = h, l = Math.round((a + i.C) * s);
					t.fillStyle = e.R;
					const o = Math.max(1, Math.floor(n)), _ = Math.floor(.5 * n);
					t.fillRect(r - _, a, o, l - a);
				}
			}), t.useMediaCoordinateSpace(({ context: t }) => {
				const n = u(this.qt), e = 0 + i.S + i.C + i.A + i.P / 2;
				t.font = i.k, t.textAlign = "left", t.textBaseline = "middle", t.fillStyle = n.R;
				const r = i.Qi.Di(t, "Apr0");
				t.translate(l + s, e + r), t.fillText(n.ri, 0, 0);
			});
		}
	};
	var q = class {
		constructor(t, i, n) {
			this.xt = !0, this.Xt = new j(), this.Gt = {
				It: !1,
				G: "#4c525e",
				R: "white",
				ri: "",
				nn: 0,
				Ei: NaN,
				pi: !0
			}, this.Ct = t, this.sn = i, this.Zi = n;
		}
		Pt() {
			this.xt = !0;
		}
		Tt() {
			return this.xt && (this.Rt(), this.xt = !1), this.Xt.ht(this.Gt), this.Xt;
		}
		Rt() {
			const t = this.Gt;
			if (t.It = !1, 2 === this.Ct.N().mode) return;
			const i = this.Ct.N().vertLine;
			if (!i.labelVisible) return;
			const n = this.sn.Et();
			if (n.Gi()) return;
			t.nn = n.nn();
			const s = this.Zi();
			if (null === s) return;
			t.Ei = s.Ei;
			const e = n.en(this.Ct.Bt());
			t.ri = n.rn(u(e)), t.It = !0;
			const r = this.sn.Xi().Z(i.labelBackgroundColor);
			t.G = r.G, t.R = r.X, t.pi = n.N().ticksVisible;
		}
	};
	var Y = class {
		constructor() {
			this.hn = null, this.an = 0;
		}
		ln() {
			return this.an;
		}
		_n(t) {
			this.an = t;
		}
		Ft() {
			return this.hn;
		}
		un(t) {
			this.hn = t;
		}
		cn(t) {
			return [];
		}
		dn() {
			return [];
		}
		It() {
			return !0;
		}
	};
	var K;
	(function(t) {
		t[t.Normal = 0] = "Normal", t[t.Magnet = 1] = "Magnet", t[t.Hidden = 2] = "Hidden", t[t.MagnetOHLC = 3] = "MagnetOHLC";
	})(K || (K = {}));
	var Z = class extends Y {
		constructor(t, i) {
			super(), this.yt = null, this.fn = NaN, this.pn = 0, this.vn = !1, this.mn = /* @__PURE__ */ new Map(), this.wn = !1, this.Mn = /* @__PURE__ */ new WeakMap(), this.gn = /* @__PURE__ */ new WeakMap(), this.bn = NaN, this.Sn = NaN, this.xn = NaN, this.Cn = NaN, this.sn = t, this.yn = i;
			this.Pn = ((t, i) => (n) => {
				const s = i(), e = t();
				if (n === u(this.yt).kn()) return {
					Mt: e,
					Ei: s
				};
				{
					const t = u(n.Lt());
					return {
						Mt: n.Tn(s, t),
						Ei: s
					};
				}
			})(() => this.fn, () => this.Sn);
			const n = ((t, i) => () => {
				const n = this.sn.Et().Rn(t()), s = i();
				return n && Number.isFinite(s) ? {
					wt: n,
					Ei: s
				} : null;
			})(() => this.pn, () => this.ni());
			this.Dn = new q(this, t, n);
		}
		N() {
			return this.yn;
		}
		In(t, i) {
			this.xn = t, this.Cn = i;
		}
		Vn() {
			this.xn = NaN, this.Cn = NaN;
		}
		Bn() {
			return this.xn;
		}
		En() {
			return this.Cn;
		}
		An(t, i, n) {
			this.wn || (this.wn = !0), this.vn = !0, this.Ln(t, i, n);
		}
		Bt() {
			return this.pn;
		}
		ni() {
			return this.bn;
		}
		si() {
			return this.Sn;
		}
		It() {
			return this.vn;
		}
		zn() {
			this.vn = !1, this.On(), this.fn = NaN, this.bn = NaN, this.Sn = NaN, this.yt = null, this.Vn(), this.Nn();
		}
		Fn(t) {
			if (!this.yn.doNotSnapToHiddenSeriesIndices) return t;
			const i = this.sn, n = i.Et();
			let s = null, e = null;
			for (const n of i.Wn()) {
				const i = n.Un().Hn(t, -1);
				if (i) {
					if (i.$n === t) return t;
					(null === s || i.$n > s) && (s = i.$n);
				}
				const r = n.Un().Hn(t, 1);
				if (r) {
					if (r.$n === t) return t;
					(null === e || r.$n < e) && (e = r.$n);
				}
			}
			const r = [s, e].filter(g);
			if (0 === r.length) return t;
			const h = n.jt(t), a = r.map((t) => Math.abs(h - n.jt(t)));
			return r[a.indexOf(Math.min(...a))];
		}
		jn(t) {
			let i = this.Mn.get(t);
			i || (i = new A(this, t), this.Mn.set(t, i));
			let n = this.gn.get(t);
			return n || (n = new B(this.sn, this, t), this.gn.set(t, n)), [i, n];
		}
		ti(t) {
			return t === this.yt && this.yn.horzLine.visible;
		}
		ii() {
			return this.yn.vertLine.visible;
		}
		qn(t, i) {
			this.vn && this.yt === t || this.mn.clear();
			const n = [];
			return this.yt === t && n.push(this.Yn(this.mn, i, this.Pn)), n;
		}
		dn() {
			return this.vn ? [this.Dn] : [];
		}
		Kn() {
			return this.yt;
		}
		Nn() {
			this.sn.Zn().forEach((t) => {
				this.Mn.get(t)?.Pt(), this.gn.get(t)?.Pt();
			}), this.mn.forEach((t) => t.Pt()), this.Dn.Pt();
		}
		Gn(t) {
			return t && !t.kn().Gi() ? t.kn() : null;
		}
		Ln(t, i, n) {
			this.Xn(t, i, n) && this.Nn();
		}
		Xn(t, i, n) {
			const s = this.bn, e = this.Sn, r = this.fn, h = this.pn, a = this.yt, l = this.Gn(n);
			this.pn = t, this.bn = isNaN(t) ? NaN : this.sn.Et().jt(t), this.yt = n;
			const o = null !== l ? l.Lt() : null;
			return null !== l && null !== o ? (this.fn = i, this.Sn = l.Nt(i, o)) : (this.fn = NaN, this.Sn = NaN), s !== this.bn || e !== this.Sn || h !== this.pn || r !== this.fn || a !== this.yt;
		}
		On() {
			const t = this.sn.Jn().map((t) => t.Un().Qn()).filter(g), i = 0 === t.length ? null : Math.max(...t);
			this.pn = null !== i ? i : NaN;
		}
		Yn(t, i, n) {
			let s = t.get(i);
			return void 0 === s && (s = new U(this, i, n), t.set(i, s)), s;
		}
	};
	function G(t) {
		return "left" === t || "right" === t;
	}
	var X = class X {
		constructor(t) {
			this.ts = /* @__PURE__ */ new Map(), this.ns = [], this.ss = t;
		}
		es(t, i) {
			const n = function(t, i) {
				return void 0 === t ? i : {
					rs: Math.max(t.rs, i.rs),
					hs: t.hs || i.hs
				};
			}(this.ts.get(t), i);
			this.ts.set(t, n);
		}
		ls() {
			return this.ss;
		}
		_s(t) {
			const i = this.ts.get(t);
			return void 0 === i ? { rs: this.ss } : {
				rs: Math.max(this.ss, i.rs),
				hs: i.hs
			};
		}
		us() {
			this.cs(), this.ns = [{ ds: 0 }];
		}
		fs(t) {
			this.cs(), this.ns = [{
				ds: 1,
				Wt: t
			}];
		}
		ps(t) {
			this.vs(), this.ns.push({
				ds: 5,
				Wt: t
			});
		}
		cs() {
			this.vs(), this.ns.push({ ds: 6 });
		}
		ws() {
			this.cs(), this.ns = [{ ds: 4 }];
		}
		Ms(t) {
			this.cs(), this.ns.push({
				ds: 2,
				Wt: t
			});
		}
		gs(t) {
			this.cs(), this.ns.push({
				ds: 3,
				Wt: t
			});
		}
		bs() {
			return this.ns;
		}
		Ss(t) {
			for (const i of t.ns) this.xs(i);
			this.ss = Math.max(this.ss, t.ss), t.ts.forEach((t, i) => {
				this.es(i, t);
			});
		}
		static Cs() {
			return new X(2);
		}
		static ys() {
			return new X(3);
		}
		xs(t) {
			switch (t.ds) {
				case 0:
					this.us();
					break;
				case 1:
					this.fs(t.Wt);
					break;
				case 2:
					this.Ms(t.Wt);
					break;
				case 3:
					this.gs(t.Wt);
					break;
				case 4:
					this.ws();
					break;
				case 5:
					this.ps(t.Wt);
					break;
				case 6: this.vs();
			}
		}
		vs() {
			const t = this.ns.findIndex((t) => 5 === t.ds);
			-1 !== t && this.ns.splice(t, 1);
		}
	};
	var J = class {
		formatTickmarks(t) {
			return t.map((t) => this.format(t));
		}
	};
	const Q = ".";
	function tt(t, i) {
		if (!p(t)) return "n/a";
		if (!v(i)) throw new TypeError("invalid length");
		if (i < 0 || i > 16) throw new TypeError("invalid length");
		if (0 === i) return t.toString();
		return ("0000000000000000" + t.toString()).slice(-i);
	}
	var it = class extends J {
		constructor(t, i) {
			if (super(), i || (i = 1), p(t) && v(t) || (t = 100), t < 0) throw new TypeError("invalid base");
			this.Ki = t, this.Ps = i, this.ks();
		}
		format(t) {
			const i = t < 0 ? "−" : "";
			return t = Math.abs(t), i + this.Ts(t);
		}
		ks() {
			if (this.Rs = 0, this.Ki > 0 && this.Ps > 0) {
				let t = this.Ki;
				for (; t > 1;) t /= 10, this.Rs++;
			}
		}
		Ts(t) {
			const i = this.Ki / this.Ps;
			let n = Math.floor(t), s = "";
			const e = void 0 !== this.Rs ? this.Rs : NaN;
			if (i > 1) {
				let r = +(Math.round(t * i) - n * i).toFixed(this.Rs);
				r >= i && (r -= i, n += 1), s = Q + tt(+r.toFixed(this.Rs) * this.Ps, e);
			} else n = Math.round(t * i) / i, e > 0 && (s = Q + tt(0, e));
			return n.toFixed(0) + s;
		}
	};
	var nt = class extends it {
		constructor(t = 100) {
			super(t);
		}
		format(t) {
			return `${super.format(t)}%`;
		}
	};
	var st = class extends J {
		constructor(t) {
			super(), this.Ds = t;
		}
		format(t) {
			let i = "";
			return t < 0 && (i = "-", t = -t), t < 995 ? i + this.Is(t) : t < 999995 ? i + this.Is(t / 1e3) + "K" : t < 999999995 ? (t = 1e3 * Math.round(t / 1e3), i + this.Is(t / 1e6) + "M") : (t = 1e6 * Math.round(t / 1e6), i + this.Is(t / 1e9) + "B");
		}
		Is(t) {
			let i;
			const n = Math.pow(10, this.Ds);
			return i = (t = Math.round(t * n) / n) >= 1e-15 && t < 1 ? t.toFixed(this.Ds).replace(/\.?0+$/, "") : String(t), i.replace(/(\.[1-9]*)0+$/, (t, i) => i);
		}
	};
	const et = /[2-9]/g;
	var rt = class {
		constructor(t = 50) {
			this.Vs = 0, this.Bs = 1, this.Es = 1, this.As = {}, this.Ls = /* @__PURE__ */ new Map(), this.zs = t;
		}
		Os() {
			this.Vs = 0, this.Ls.clear(), this.Bs = 1, this.Es = 1, this.As = {};
		}
		Ii(t, i, n) {
			return this.Ns(t, i, n).width;
		}
		Di(t, i, n) {
			const s = this.Ns(t, i, n);
			return ((s.actualBoundingBoxAscent || 0) - (s.actualBoundingBoxDescent || 0)) / 2;
		}
		Ns(t, i, n) {
			const s = n || et, e = String(i).replace(s, "0");
			if (this.Ls.has(e)) return _(this.Ls.get(e)).Fs;
			if (this.Vs === this.zs) {
				const t = this.As[this.Es];
				delete this.As[this.Es], this.Ls.delete(t), this.Es++, this.Vs--;
			}
			t.save(), t.textBaseline = "middle";
			const r = t.measureText(e);
			return t.restore(), 0 === r.width && i.length || (this.Ls.set(e, {
				Fs: r,
				Ws: this.Bs
			}), this.As[this.Bs] = e, this.Vs++, this.Bs++), r;
		}
	};
	var ht = class {
		constructor(t) {
			this.Hs = null, this.M = null, this.Us = "right", this.$s = t;
		}
		js(t, i, n) {
			this.Hs = t, this.M = i, this.Us = n;
		}
		st(t) {
			null !== this.M && null !== this.Hs && this.Hs.st(t, this.M, this.$s, this.Us);
		}
	};
	var at = class {
		constructor(t, i, n) {
			this.qs = t, this.$s = new rt(50), this.Ys = i, this.O = n, this.F = -1, this.Xt = new ht(this.$s);
		}
		Tt() {
			const t = this.O.Ks(this.Ys);
			if (null === t) return null;
			const i = t.Zs(this.Ys) ? t.Gs() : this.Ys.Ft();
			if (null === i) return null;
			const n = t.Xs(i);
			if ("overlay" === n) return null;
			const s = this.O.Js();
			return s.P !== this.F && (this.F = s.P, this.$s.Os()), this.Xt.js(this.qs.qi(), s, n), this.Xt;
		}
	};
	const lt = 7;
	var ot = class extends R {
		constructor() {
			super(...arguments), this.qt = null;
		}
		ht(t) {
			this.qt = t;
		}
		Qs(t, i) {
			if (!this.qt?.It) return null;
			const { ut: n, ct: s, te: e = lt, ie: r } = this.qt;
			return i >= n - s - e && i <= n + s + e ? {
				ne: this.qt,
				se: Math.abs(i - n),
				ee: 2,
				re: "price-line",
				ie: r
			} : null;
		}
		et({ context: t, bitmapSize: i, horizontalPixelRatio: n, verticalPixelRatio: s }) {
			if (null === this.qt) return;
			if (!1 === this.qt.It) return;
			const e = Math.round(this.qt.ut * s);
			e < 0 || e > i.height || (t.lineCap = "butt", t.strokeStyle = this.qt.R, t.lineWidth = Math.floor(this.qt.ct * n), a(t, this.qt.Zt), l(t, e, 0, i.width));
		}
	};
	var _t = class {
		constructor(t) {
			this.he = {
				ut: 0,
				R: "rgba(0, 0, 0, 0)",
				ct: 1,
				Zt: 0,
				It: !1
			}, this.ae = new ot(), this.xt = !0, this.le = t, this.oe = t.Qt(), this.ae.ht(this.he);
		}
		Pt() {
			this.xt = !0;
		}
		Tt() {
			return this.le.It() ? (this.xt && (this._e(), this.xt = !1), this.ae) : null;
		}
	};
	var ut = class extends _t {
		constructor(t) {
			super(t);
		}
		_e() {
			this.he.It = !1;
			const t = this.le.Ft(), i = t.ue().ue;
			if (2 !== i && 3 !== i) return;
			const n = this.le.N();
			if (!n.baseLineVisible || !this.le.It()) return;
			const s = this.le.Lt();
			null !== s && (this.he.It = !0, this.he.ut = t.Nt(s.Wt, s.Wt), this.he.R = n.baseLineColor, this.he.ct = n.baseLineWidth, this.he.Zt = n.baseLineStyle);
		}
	};
	var ct = class extends R {
		constructor() {
			super(...arguments), this.qt = null;
		}
		ht(t) {
			this.qt = t;
		}
		ce() {
			return this.qt;
		}
		et({ context: t, horizontalPixelRatio: i, verticalPixelRatio: n }) {
			const s = this.qt;
			if (null === s) return;
			const e = Math.max(1, Math.floor(i)), r = e % 2 / 2, h = Math.round(s.de.x * i) + r, a = s.de.y * n;
			t.fillStyle = s.fe, t.beginPath();
			const l = Math.max(2, 1.5 * s.pe) * i;
			t.arc(h, a, l, 0, 2 * Math.PI, !1), t.fill(), t.fillStyle = s.ve, t.beginPath(), t.arc(h, a, s.ft * i, 0, 2 * Math.PI, !1), t.fill(), t.lineWidth = e, t.strokeStyle = s.me, t.beginPath(), t.arc(h, a, s.ft * i + e / 2, 0, 2 * Math.PI, !1), t.stroke();
		}
	};
	const dt = [
		{
			we: 0,
			Me: .25,
			ge: 4,
			be: 10,
			Se: .25,
			xe: 0,
			Ce: .4,
			ye: .8
		},
		{
			we: .25,
			Me: .525,
			ge: 10,
			be: 14,
			Se: 0,
			xe: 0,
			Ce: .8,
			ye: 0
		},
		{
			we: .525,
			Me: 1,
			ge: 14,
			be: 14,
			Se: 0,
			xe: 0,
			Ce: 0,
			ye: 0
		}
	];
	var ft = class {
		constructor(t) {
			this.Xt = new ct(), this.xt = !0, this.Pe = !0, this.ke = performance.now(), this.Te = this.ke - 1, this.Re = t;
		}
		De() {
			this.Te = this.ke - 1, this.Pt();
		}
		Ie() {
			if (this.Pt(), 2 === this.Re.N().lastPriceAnimation) {
				const t = performance.now(), i = this.Te - t;
				if (i > 0) return void (i < 650 && (this.Te += 2600));
				this.ke = t, this.Te = t + 2600;
			}
		}
		Pt() {
			this.xt = !0;
		}
		Ve() {
			this.Pe = !0;
		}
		It() {
			return 0 !== this.Re.N().lastPriceAnimation;
		}
		Be() {
			switch (this.Re.N().lastPriceAnimation) {
				case 0: return !1;
				case 1: return !0;
				case 2: return performance.now() <= this.Te;
			}
		}
		Tt() {
			return this.xt ? (this.Rt(), this.xt = !1, this.Pe = !1) : this.Pe && (this.Ee(), this.Pe = !1), this.Xt;
		}
		Rt() {
			this.Xt.ht(null);
			const t = this.Re.Qt().Et(), i = t.Ae(), n = this.Re.Lt();
			if (null === i || null === n) return;
			const s = this.Re.Le(!0);
			if (s.ze || !i.Oe(s.$n)) return;
			const e = {
				x: t.jt(s.$n),
				y: this.Re.Ft().Nt(s.Mt, n.Wt)
			}, r = s.R, h = this.Re.N().lineWidth, a = this.Ne(this.Fe(), r);
			this.Xt.ht({
				fe: r,
				pe: h,
				ve: a.ve,
				me: a.me,
				ft: a.ft,
				de: e
			});
		}
		Ee() {
			const t = this.Xt.ce();
			if (null !== t) {
				const i = this.Ne(this.Fe(), t.fe);
				t.ve = i.ve, t.me = i.me, t.ft = i.ft;
			}
		}
		Fe() {
			return this.Be() ? performance.now() - this.ke : 2599;
		}
		We(t, i, n, s) {
			const e = n + (s - n) * i;
			return this.Re.Qt().Xi().Y(t, e);
		}
		Ne(t, i) {
			const n = t % 2600 / 2600;
			let s;
			for (const t of dt) if (n >= t.we && n <= t.Me) {
				s = t;
				break;
			}
			o(void 0 !== s, "Last price animation internal logic error");
			const e = (n - s.we) / (s.Me - s.we);
			return {
				ve: this.We(i, e, s.Se, s.xe),
				me: this.We(i, e, s.Ce, s.ye),
				ft: (r = e, h = s.ge, a = s.be, h + (a - h) * r)
			};
			var r, h, a;
		}
	};
	var pt = class extends _t {
		constructor(t) {
			super(t);
		}
		_e() {
			const t = this.he;
			t.It = !1;
			const i = this.le.N();
			if (!i.priceLineVisible || !this.le.It()) return;
			const n = this.le.Le(0 === i.priceLineSource);
			n.ze || (t.It = !0, t.ut = n.Ei, t.R = this.le.He(n.R), t.ct = i.priceLineWidth, t.Zt = i.priceLineStyle);
		}
	};
	var vt = class extends H {
		constructor(t) {
			super(), this.Jt = t;
		}
		Yi(t, i, n) {
			t.It = !1, i.It = !1;
			const s = this.Jt;
			if (!s.It()) return;
			const e = s.N(), r = e.lastValueVisible, h = "" !== s.Ue(), a = 0 === e.seriesLastValueMode, l = s.Le(!1);
			if (l.ze) return;
			r && (t.ri = this.$e(l, r, a), t.It = 0 !== t.ri.length), (h || a) && (i.ri = this.je(l, r, h, a), i.It = i.ri.length > 0);
			const o = s.He(l.R), _ = this.Jt.Qt().Xi().Z(o);
			n.G = _.G, n.Ei = l.Ei, i.Ht = s.Qt().Ut(l.Ei / s.Ft().$t()), t.Ht = o, t.R = _.X, i.R = _.X;
		}
		je(t, i, n, s) {
			let e = "";
			const r = this.Jt.Ue();
			return n && 0 !== r.length && (e += `${r} `), i && s && (e += this.Jt.Ft().qe() ? t.Ye : t.Ke), e.trim();
		}
		$e(t, i, n) {
			return i ? n ? this.Jt.Ft().qe() ? t.Ke : t.Ye : t.ri : "";
		}
	};
	function mt(t, i, n, s) {
		const e = Number.isFinite(i), r = Number.isFinite(n);
		return e && r ? t(i, n) : e || r ? e ? i : n : s;
	}
	var wt = class wt {
		constructor(t, i) {
			this.Ze = t, this.Ge = i;
		}
		Xe(t) {
			return null !== t && this.Ze === t.Ze && this.Ge === t.Ge;
		}
		Je() {
			return new wt(this.Ze, this.Ge);
		}
		Qe() {
			return this.Ze;
		}
		tr() {
			return this.Ge;
		}
		ir() {
			return this.Ge - this.Ze;
		}
		Gi() {
			return this.Ge === this.Ze || Number.isNaN(this.Ge) || Number.isNaN(this.Ze);
		}
		Ss(t) {
			return null === t ? this : new wt(mt(Math.min, this.Qe(), t.Qe(), -1 / 0), mt(Math.max, this.tr(), t.tr(), 1 / 0));
		}
		nr(t) {
			if (!p(t)) return;
			if (0 === this.Ge - this.Ze) return;
			const i = .5 * (this.Ge + this.Ze);
			let n = this.Ge - i, s = this.Ze - i;
			n *= t, s *= t, this.Ge = i + n, this.Ze = i + s;
		}
		sr(t) {
			p(t) && (this.Ge += t, this.Ze += t);
		}
		er() {
			return {
				minValue: this.Ze,
				maxValue: this.Ge
			};
		}
		static rr(t) {
			return null === t ? null : new wt(t.minValue, t.maxValue);
		}
	};
	var Mt = class Mt {
		constructor(t, i) {
			this.hr = t, this.ar = i || null;
		}
		lr() {
			return this.hr;
		}
		_r() {
			return this.ar;
		}
		er() {
			return {
				priceRange: null === this.hr ? null : this.hr.er(),
				margins: this.ar || void 0
			};
		}
		static rr(t) {
			return null === t ? null : new Mt(wt.rr(t.priceRange), t.margins);
		}
	};
	const gt = [
		2,
		4,
		8,
		16,
		32,
		64,
		128,
		256,
		512
	];
	const bt = "Custom series with conflation reducer must have a priceValueBuilder method";
	var St = class extends _t {
		constructor(t, i) {
			super(t), this.ur = i;
		}
		_e() {
			const t = this.he;
			t.It = !1;
			const i = this.ur.N();
			if (!this.le.It() || !i.lineVisible) return;
			const n = this.ur.cr();
			null !== n && (t.It = !0, t.ut = n, t.R = i.color, t.ct = i.lineWidth, t.Zt = i.lineStyle, t.te = i.hitTestTolerance, t.ie = this.ur.N().id);
		}
	};
	var xt = class extends H {
		constructor(t, i) {
			super(), this.Re = t, this.ur = i;
		}
		Yi(t, i, n) {
			t.It = !1, i.It = !1;
			const s = this.ur.N(), e = s.axisLabelVisible, r = "" !== s.title, h = this.Re;
			if (!e || !h.It()) return;
			const a = this.ur.cr();
			if (null === a) return;
			r && (i.ri = s.title, i.It = !0), i.Ht = h.Qt().Ut(a / h.Ft().$t()), t.ri = this.dr(s.price), t.It = !0;
			const l = this.Re.Qt().Xi().Z(s.axisLabelColor || s.color);
			n.G = l.G;
			const o = s.axisLabelTextColor || l.X;
			t.R = o, i.R = o, n.Ei = a;
		}
		dr(t) {
			const i = this.Re.Lt();
			return null === i ? "" : this.Re.Ft().Ji(t, i.Wt);
		}
	};
	var Ct = class {
		constructor(t, i) {
			this.Re = t, this.yn = i, this.pr = new St(t, this), this.qs = new xt(t, this), this.vr = new at(this.qs, t, t.Qt());
		}
		mr(t) {
			f(this.yn, t), this.Pt(), this.Re.Qt().wr();
		}
		N() {
			return this.yn;
		}
		Mr() {
			return this.pr;
		}
		gr() {
			return this.vr;
		}
		br() {
			return this.qs;
		}
		Pt() {
			this.pr.Pt(), this.qs.Pt();
		}
		cr() {
			const t = this.Re, i = t.Ft();
			if (t.Qt().Et().Gi() || i.Gi()) return null;
			const n = t.Lt();
			return null === n ? null : i.Nt(this.yn.price, n.Wt);
		}
	};
	var yt = class {
		constructor() {
			this.Sr = /* @__PURE__ */ new WeakMap();
		}
		Cr(t, i, n) {
			const s = 1 / i * n;
			if (t >= s) return 1;
			const e = s / t;
			return Math.min(Math.pow(2, Math.floor(Math.log2(e))), 512);
		}
		yr(t, i, n, s = !1, e) {
			if (0 === t.length || i <= 1) return t;
			const r = this.Pr(i);
			if (r <= 1) return t;
			const h = this.kr(t);
			let a = h.Tr.get(r);
			return void 0 !== a || (a = this.Rr(t, r, n, s, e, h.Tr), h.Tr.set(r, a)), a;
		}
		Dr(t, i, n, s, e = !1, r) {
			if (n < 1 || 0 === t.length) return t;
			const h = this.kr(t), a = h.Tr.get(n);
			if (!a) return this.yr(t, n, s, e, r);
			const l = this.Ir(t, i, n, a, e, s, r);
			return h.Tr.set(n, l), l;
		}
		Pr(t) {
			if (t <= 2) return 2;
			for (const i of gt) if (t <= i) return i;
			return 512;
		}
		Vr(t) {
			if (0 === t.length) return 0;
			const i = t[0], n = t[t.length - 1];
			return 31 * t.length + 17 * i.$n + 13 * n.$n;
		}
		Rr(t, i, n, s = !1, e, r = /* @__PURE__ */ new Map()) {
			if (2 === i) return this.Br(t, 2, n, s, e);
			const h = i / 2;
			let a = r.get(h);
			return a || (a = this.Rr(t, h, n, s, e, r), r.set(h, a)), this.Er(a, n, s, e);
		}
		Br(t, i, n, s = !1, e) {
			const r = this.Ar(t, i, n, s, e);
			return this.Lr(r, s);
		}
		Er(t, i, n = !1, s) {
			const e = this.Ar(t, 2, i, n, s);
			return this.Lr(e, n);
		}
		Ar(t, i, n, s = !1, e) {
			const r = [];
			for (let h = 0; h < t.length; h += i) if (t.length - h >= i) {
				const i = this.zr(t[h], t[h + 1], n, s, e);
				i.Or = !1, r.push(i);
			} else if (0 === r.length) r.push(this.Nr(t[h], !0));
			else {
				const i = r[r.length - 1];
				r[r.length - 1] = this.Fr(i, t[h], n, s, e);
			}
			return r;
		}
		Wr(t, i) {
			return (t ?? 1) + (i ?? 1);
		}
		zr(t, i, n, s = !1, e) {
			if (!s || !n || !e) {
				const n = t.Wt[1] > i.Wt[1] ? t.Wt[1] : i.Wt[1], s = t.Wt[2] < i.Wt[2] ? t.Wt[2] : i.Wt[2];
				return {
					Hr: t.$n,
					Ur: i.$n,
					$r: t.wt,
					jr: i.wt,
					qr: t.Wt[0],
					Yr: n,
					Kr: s,
					Zr: i.Wt[3],
					Gr: this.Wr(t.Gr, i.Gr),
					Xr: void 0,
					Or: !1
				};
			}
			const r = n(this.Jr(t, e), this.Jr(i, e)), h = e(r), a = h.length ? h[h.length - 1] : 0;
			return {
				Hr: t.$n,
				Ur: i.$n,
				$r: t.wt,
				jr: i.wt,
				qr: t.Wt[0],
				Yr: Math.max(t.Wt[1], a),
				Kr: Math.min(t.Wt[2], a),
				Zr: a,
				Gr: this.Wr(t.Gr, i.Gr),
				Xr: r,
				Or: !1
			};
		}
		Fr(t, i, n, s = !1, e) {
			if (!s || !n || !e) return {
				Hr: t.Hr,
				Ur: i.$n,
				$r: t.$r,
				jr: i.wt,
				qr: t.qr,
				Yr: t.Yr > i.Wt[1] ? t.Yr : i.Wt[1],
				Kr: t.Kr < i.Wt[2] ? t.Kr : i.Wt[2],
				Zr: i.Wt[3],
				Gr: t.Gr + (i.Gr ?? 1),
				Xr: t.Xr,
				Or: !1
			};
			const r = t.Xr, h = this.Jr(i, e), a = r ? {
				data: r,
				index: t.Hr,
				originalTime: t.$r,
				time: t.$r,
				priceValues: e(r)
			} : null, l = a ? n(a, h) : h.data, o = a ? e(l) : h.priceValues, _ = o.length ? o[o.length - 1] : 0;
			return {
				Hr: t.Hr,
				Ur: i.$n,
				$r: t.$r,
				jr: i.wt,
				qr: t.qr,
				Yr: Math.max(t.Yr, _),
				Kr: Math.min(t.Kr, _),
				Zr: _,
				Gr: t.Gr + (i.Gr ?? 1),
				Xr: l,
				Or: !1
			};
		}
		Qr(t, i, n, s, e, r, h = !1, a) {
			const l = i === s ? e : t[i];
			if (n - i === 1) return this.Nr(l, !0);
			const o = i + 1 === s ? e : t[i + 1];
			let _ = this.zr(l, o, r, h, a);
			for (let l = i + 2; l < n; l++) {
				const i = l === s ? e : t[l];
				_ = this.Fr(_, i, r, h, a);
			}
			return _;
		}
		Jr(t, i) {
			const n = t.ce ?? {};
			return {
				data: t.ce,
				index: t.$n,
				originalTime: t.th,
				time: t.wt,
				priceValues: i(n)
			};
		}
		ih(t, i = !1) {
			const n = !0 === i, s = !!t.Xr;
			return {
				$n: t.Hr,
				wt: t.$r,
				th: t.$r,
				Wt: [
					n ? t.Zr : t.qr,
					t.Yr,
					t.Kr,
					t.Zr
				],
				Gr: t.Gr,
				ce: n ? s ? t.Xr : { wt: t.$r } : void 0
			};
		}
		Lr(t, i = !1) {
			return t.map((t) => this.ih(t, i));
		}
		Ir(t, i, n, s, e = !1, r, h) {
			if (0 === s.length) return s;
			const a = t.length - 1, l = Math.floor(a / n) * n;
			if (Math.min(l + n, t.length) - l < n && t.length > n) {
				const s = t.slice();
				return s[s.length - 1] = i, this.yr(s, n, r, e, h);
			}
			if (Math.floor((a - 1) / n) === Math.floor(a / n) || 1 === s.length) {
				const o = Math.min(l + n, t.length), _ = o - l;
				if (_ <= 0) return s;
				const u = 1 === _ ? this.Nr(l === a ? i : t[l], !0) : this.Qr(t, l, o, a, i, r, e, h);
				return s[s.length - 1] = this.ih(u, e), s;
			}
			{
				const s = t.slice();
				return s[s.length - 1] = i, this.yr(s, n, r, e, h);
			}
		}
		Nr(t, i = !1) {
			return {
				Hr: t.$n,
				Ur: t.$n,
				$r: t.wt,
				jr: t.wt,
				qr: t.Wt[0],
				Yr: t.Wt[1],
				Kr: t.Wt[2],
				Zr: t.Wt[3],
				Gr: t.Gr ?? 1,
				Xr: t.ce,
				Or: i
			};
		}
		kr(t) {
			const i = this.nh(t), n = this.Vr(t);
			return i.sh !== n && (i.Tr.clear(), i.sh = n), i;
		}
		nh(t) {
			let i = this.Sr.get(t);
			return void 0 === i && (i = {
				sh: this.Vr(t),
				Tr: /* @__PURE__ */ new Map()
			}, this.Sr.set(t, i)), i;
		}
	};
	var Pt = class extends Y {
		constructor(t) {
			super(), this.sn = t;
		}
		Qt() {
			return this.sn;
		}
	};
	const kt = {
		Bar: (t, i, n, s) => {
			const e = i.upColor, r = i.downColor, h = u(t(n, s)), a = c(h.Wt[0]) <= c(h.Wt[3]);
			return { eh: h.R ?? (a ? e : r) };
		},
		Candlestick: (t, i, n, s) => {
			const e = i.upColor, r = i.downColor, h = i.borderUpColor, a = i.borderDownColor, l = i.wickUpColor, o = i.wickDownColor, _ = u(t(n, s)), d = c(_.Wt[0]) <= c(_.Wt[3]);
			return {
				eh: _.R ?? (d ? e : r),
				rh: _.Ht ?? (d ? h : a),
				hh: _.ah ?? (d ? l : o)
			};
		},
		Custom: (t, i, n, s) => ({ eh: u(t(n, s)).R ?? i.color }),
		Area: (t, i, n, s) => {
			const e = u(t(n, s));
			return {
				eh: e.vt ?? i.lineColor,
				vt: e.vt ?? i.lineColor,
				oh: e.oh ?? i.topColor,
				_h: e._h ?? i.bottomColor
			};
		},
		Baseline: (t, i, n, s) => {
			const e = u(t(n, s));
			return {
				eh: e.Wt[3] >= i.baseValue.price ? i.topLineColor : i.bottomLineColor,
				uh: e.uh ?? i.topLineColor,
				dh: e.dh ?? i.bottomLineColor,
				fh: e.fh ?? i.topFillColor1,
				ph: e.ph ?? i.topFillColor2,
				mh: e.mh ?? i.bottomFillColor1,
				wh: e.wh ?? i.bottomFillColor2
			};
		},
		Line: (t, i, n, s) => {
			const e = u(t(n, s));
			return {
				eh: e.R ?? i.color,
				vt: e.R ?? i.color
			};
		},
		Histogram: (t, i, n, s) => ({ eh: u(t(n, s)).R ?? i.color })
	};
	var Tt = class {
		constructor(t) {
			this.Mh = (t, i) => void 0 !== i ? i.Wt : this.Re.Un().gh(t), this.Re = t, this.bh = kt[t.Sh()];
		}
		xh(t, i) {
			return this.bh(this.Mh, this.Re.N(), t, i);
		}
	};
	function Rt(t, i, n, s, e = 0, r = i.length) {
		let h = r - e;
		for (; 0 < h;) {
			const r = h >> 1, a = e + r;
			s(i[a], n) === t ? (e = a + 1, h -= r + 1) : h = r;
		}
		return e;
	}
	const Dt = Rt.bind(null, !0);
	const It = Rt.bind(null, !1);
	var Vt;
	(function(t) {
		t[t.NearestLeft = -1] = "NearestLeft", t[t.None = 0] = "None", t[t.NearestRight = 1] = "NearestRight";
	})(Vt || (Vt = {}));
	const Bt = 30;
	var Et = class {
		constructor() {
			this.Ch = [], this.yh = /* @__PURE__ */ new Map(), this.Ph = /* @__PURE__ */ new Map(), this.kh = [];
		}
		Th() {
			return this.Rh() > 0 ? this.Ch[this.Ch.length - 1] : null;
		}
		Dh() {
			return this.Rh() > 0 ? this.Ih(0) : null;
		}
		Qn() {
			return this.Rh() > 0 ? this.Ih(this.Ch.length - 1) : null;
		}
		Rh() {
			return this.Ch.length;
		}
		Gi() {
			return 0 === this.Rh();
		}
		Oe(t) {
			return null !== this.Vh(t, 0);
		}
		gh(t) {
			return this.Hn(t);
		}
		Hn(t, i = 0) {
			const n = this.Vh(t, i);
			return null === n ? null : {
				...this.Bh(n),
				$n: this.Ih(n)
			};
		}
		Eh() {
			return this.Ch;
		}
		Ah(t, i, n) {
			if (this.Gi()) return null;
			let s = null;
			for (const e of n) s = At(s, this.Lh(t, i, e));
			return s;
		}
		ht(t) {
			this.Ph.clear(), this.yh.clear(), this.Ch = t, this.kh = t.map((t) => t.$n);
		}
		zh() {
			return this.kh;
		}
		Ih(t) {
			return this.Ch[t].$n;
		}
		Bh(t) {
			return this.Ch[t];
		}
		Vh(t, i) {
			const n = this.Oh(t);
			if (null === n && 0 !== i) switch (i) {
				case -1: return this.Nh(t);
				case 1: return this.Fh(t);
				default: throw new TypeError("Unknown search mode");
			}
			return n;
		}
		Nh(t) {
			let i = this.Wh(t);
			return i > 0 && (i -= 1), i !== this.Ch.length && this.Ih(i) < t ? i : null;
		}
		Fh(t) {
			const i = this.Hh(t);
			return i !== this.Ch.length && t < this.Ih(i) ? i : null;
		}
		Oh(t) {
			const i = this.Wh(t);
			return i === this.Ch.length || t < this.Ch[i].$n ? null : i;
		}
		Wh(t) {
			return Dt(this.Ch, t, (t, i) => t.$n < i);
		}
		Hh(t) {
			return It(this.Ch, t, (t, i) => t.$n > i);
		}
		Uh(t, i, n) {
			let s = null;
			for (let e = t; e < i; e++) {
				const t = this.Ch[e].Wt[n];
				Number.isNaN(t) || (null === s ? s = {
					$h: t,
					jh: t
				} : (t < s.$h && (s.$h = t), t > s.jh && (s.jh = t)));
			}
			return s;
		}
		Lh(t, i, n) {
			if (this.Gi()) return null;
			let s = null;
			const e = u(this.Dh()), r = u(this.Qn()), h = Math.max(t, e), a = Math.min(i, r), l = Math.ceil(h / Bt) * Bt, o = Math.max(l, Math.floor(a / Bt) * Bt);
			{
				const t = this.Wh(h), e = this.Hh(Math.min(a, l, i));
				s = At(s, this.Uh(t, e, n));
			}
			let _ = this.yh.get(n);
			void 0 === _ && (_ = /* @__PURE__ */ new Map(), this.yh.set(n, _));
			for (let t = Math.max(l + 1, h); t < o; t += Bt) {
				const i = Math.floor(t / Bt);
				let e = _.get(i);
				if (void 0 === e) {
					const t = this.Wh(i * Bt), s = this.Hh((i + 1) * Bt - 1);
					e = this.Uh(t, s, n), _.set(i, e);
				}
				s = At(s, e);
			}
			{
				const t = this.Wh(o), i = this.Hh(a);
				s = At(s, this.Uh(t, i, n));
			}
			return s;
		}
	};
	function At(t, i) {
		if (null === t) return i;
		if (null === i) return t;
		return {
			$h: Math.min(t.$h, i.$h),
			jh: Math.max(t.jh, i.jh)
		};
	}
	function Lt() {
		return new Et();
	}
	const zt = { setLineStyle: a };
	var Ot = class {
		constructor(t) {
			this.qh = t;
		}
		st(t, i, n) {
			this.qh.draw(t, zt);
		}
		Yh(t, i, n) {
			this.qh.drawBackground?.(t, zt);
		}
	};
	var Nt = class {
		constructor(t) {
			this.Ls = null, this.Kh = t;
		}
		Tt() {
			const t = this.Kh.renderer();
			if (null === t) return null;
			if (this.Ls?.Zh === t) return this.Ls.Gh;
			const i = new Ot(t);
			return this.Ls = {
				Zh: t,
				Gh: i
			}, i;
		}
		Xh() {
			return this.Kh.zOrder?.() ?? "normal";
		}
	};
	var Ft = class {
		constructor(t) {
			this.Jh = null, this.Qh = t;
		}
		ta() {
			return this.Qh;
		}
		Nn() {
			this.Qh.updateAllViews?.();
		}
		jn() {
			const t = this.Qh.paneViews?.() ?? [];
			if (this.Jh?.Zh === t) return this.Jh.Gh;
			const i = t.map((t) => new Nt(t));
			return this.Jh = {
				Zh: t,
				Gh: i
			}, i;
		}
		Qs(t, i) {
			return this.Qh.hitTest?.(t, i) ?? null;
		}
	};
	let Wt = class extends Ft {
		cn() {
			return [];
		}
	};
	var Ht = class {
		constructor(t) {
			this.qh = t;
		}
		st(t, i, n) {
			this.qh.draw(t, zt);
		}
		Yh(t, i, n) {
			this.qh.drawBackground?.(t, zt);
		}
	};
	var Ut = class {
		constructor(t) {
			this.Ls = null, this.Kh = t;
		}
		Tt() {
			const t = this.Kh.renderer();
			if (null === t) return null;
			if (this.Ls?.Zh === t) return this.Ls.Gh;
			const i = new Ht(t);
			return this.Ls = {
				Zh: t,
				Gh: i
			}, i;
		}
		Xh() {
			return this.Kh.zOrder?.() ?? "normal";
		}
	};
	function $t(t) {
		return {
			ri: t.text(),
			Ei: t.coordinate(),
			Vi: t.fixedCoordinate?.(),
			R: t.textColor(),
			G: t.backColor(),
			It: t.visible?.() ?? !0,
			pi: t.tickVisible?.() ?? !0
		};
	}
	var jt = class {
		constructor(t, i) {
			this.Xt = new j(), this.ia = t, this.na = i;
		}
		Tt() {
			return this.Xt.ht({
				nn: this.na.nn(),
				...$t(this.ia)
			}), this.Xt;
		}
	};
	var qt = class extends H {
		constructor(t, i) {
			super(), this.ia = t, this.Ki = i;
		}
		Yi(t, i, n) {
			const s = $t(this.ia);
			n.G = s.G, t.R = s.R;
			const e = 2 / 12 * this.Ki.P();
			n.Ti = e, n.Ri = e, n.Ei = s.Ei, n.Vi = s.Vi, t.ri = s.ri, t.It = s.It, t.pi = s.pi;
		}
	};
	var Yt = class extends Ft {
		constructor(t, i) {
			super(t), this.sa = null, this.ea = null, this.ra = null, this.ha = null, this.Re = i;
		}
		dn() {
			const t = this.Qh.timeAxisViews?.() ?? [];
			if (this.sa?.Zh === t) return this.sa.Gh;
			const i = this.Re.Qt().Et(), n = t.map((t) => new jt(t, i));
			return this.sa = {
				Zh: t,
				Gh: n
			}, n;
		}
		qn() {
			const t = this.Qh.priceAxisViews?.() ?? [];
			if (this.ea?.Zh === t) return this.ea.Gh;
			const i = this.Re.Ft(), n = t.map((t) => new qt(t, i));
			return this.ea = {
				Zh: t,
				Gh: n
			}, n;
		}
		aa() {
			const t = this.Qh.priceAxisPaneViews?.() ?? [];
			if (this.ra?.Zh === t) return this.ra.Gh;
			const i = t.map((t) => new Ut(t));
			return this.ra = {
				Zh: t,
				Gh: i
			}, i;
		}
		la() {
			const t = this.Qh.timeAxisPaneViews?.() ?? [];
			if (this.ha?.Zh === t) return this.ha.Gh;
			const i = t.map((t) => new Ut(t));
			return this.ha = {
				Zh: t,
				Gh: i
			}, i;
		}
		oa(t, i) {
			return this.Qh.autoscaleInfo?.(t, i) ?? null;
		}
	};
	function Kt(t, i, n, s) {
		t.forEach((t) => {
			i(t).forEach((t) => {
				t.Xh() === n && s.push(t);
			});
		});
	}
	function Zt(t) {
		return t.jn();
	}
	function Gt(t) {
		return t.aa();
	}
	function Xt(t) {
		return t.la();
	}
	const Jt = [
		"Area",
		"Line",
		"Baseline"
	];
	var Qt = class extends Pt {
		constructor(t, i, n, s, e) {
			super(t), this.qt = Lt(), this.pr = new pt(this), this._a = [], this.ua = new ut(this), this.ca = null, this.da = null, this.fa = null, this.pa = [], this.va = new yt(), this.ma = /* @__PURE__ */ new Map(), this.wa = null, this.yn = n, this.Ma = i;
			const r = new vt(this);
			if (this.mn = [r], this.vr = new at(r, this, t), Jt.includes(this.Ma) && (this.ca = new ft(this)), this.ga(), this.Kh = s(this, this.Qt(), e), "Custom" === this.Ma) {
				const t = this.Kh;
				t.ba && this.Sa(t.ba);
			}
		}
		m() {
			null !== this.fa && clearTimeout(this.fa);
		}
		He(t) {
			return this.yn.priceLineColor || t;
		}
		Le(t) {
			const i = { ze: !0 }, n = this.Ft();
			if (this.Qt().Et().Gi() || n.Gi() || this.qt.Gi()) return i;
			const s = this.Qt().Et().Ae(), e = this.Lt();
			if (null === s || null === e) return i;
			let r, h;
			if (t) {
				const t = this.qt.Th();
				if (null === t) return i;
				r = t, h = t.$n;
			} else {
				const t = this.qt.Hn(s.bi(), -1);
				if (null === t) return i;
				if (r = this.qt.gh(t.$n), null === r) return i;
				h = t.$n;
			}
			const a = r.Wt[3], l = this.xa().xh(h, { Wt: r }), o = n.Nt(a, e.Wt);
			return {
				ze: !1,
				Mt: a,
				ri: n.Ji(a, e.Wt),
				Ye: n.Ca(a),
				Ke: n.ya(a, e.Wt),
				R: l.eh,
				Ei: o,
				$n: h
			};
		}
		xa() {
			return null !== this.da || (this.da = new Tt(this)), this.da;
		}
		N() {
			return this.yn;
		}
		mr(t) {
			const i = this.Qt(), { priceScaleId: n, visible: s, priceFormat: e } = t;
			void 0 !== n && n !== this.yn.priceScaleId && i.Pa(this, n), void 0 !== s && s !== this.yn.visible && i.ka();
			const r = void 0 !== t.conflationThresholdFactor;
			f(this.yn, t), Object.prototype.hasOwnProperty.call(t, "autoscaleInfoProvider") && void 0 === t.autoscaleInfoProvider && (this.yn.autoscaleInfoProvider = void 0), r && (this.ma.clear(), this.Qt().wr()), void 0 !== e && (this.ga(), i.Ta()), i.Ra(this), i.Da(), this.Kh.Pt("options");
		}
		ht(t, i) {
			this.qt.ht(t), this.ma.clear();
			const n = this.Qt().Et().N();
			n.enableConflation && n.precomputeConflationOnInit && this.Ia(n.precomputeConflationPriority), this.Va(), null !== this.ca && (i && i.Ba ? this.ca.Ie() : 0 === t.length && this.ca.De());
			const s = this.Qt().Ks(this);
			this.Qt().Ea(s), this.Qt().Ra(this), this.Qt().Da(), this.Qt().wr();
		}
		Va() {
			this.Kh.Pt("data");
		}
		Aa(t) {
			const i = new Ct(this, t);
			return this._a.push(i), this.Qt().Ra(this), i;
		}
		La(t) {
			const i = this._a.indexOf(t);
			-1 !== i && this._a.splice(i, 1), this.Qt().Ra(this);
		}
		za() {
			return this._a;
		}
		Sh() {
			return this.Ma;
		}
		Lt() {
			const t = this.Oa();
			return null === t ? null : {
				Wt: t.Wt[3],
				Na: t.wt
			};
		}
		Oa() {
			const t = this.Qt().Et().Ae();
			if (null === t) return null;
			const i = t.Fa();
			return this.qt.Hn(i, 1);
		}
		Un() {
			return this.qt;
		}
		Sa(t) {
			this.wa = t, this.ma.clear();
		}
		Wa() {
			return !!this.Qt().Et().N().enableConflation && this.Ha() > 1;
		}
		Dr(t) {
			if (!this.Wa()) return;
			const i = this.Ha();
			if (!this.ma.has(i)) return;
			const n = "Custom" === this.Ma, s = n && this.wa || void 0, e = n && this.Kh.Ua ? (t) => {
				const i = t, n = this.Kh.Ua(i);
				return Array.isArray(n) ? n : ["number" == typeof n ? n : 0];
			} : void 0, r = this.va.Dr(this.qt.Eh(), t, i, s, n, e), h = Lt();
			h.ht(r), this.ma.set(i, h);
		}
		$a() {
			const t = this.Qt().Et().N().enableConflation;
			if ("Custom" === this.Ma && null === this.wa) return this.qt;
			if (!t) return this.qt;
			const i = this.Ha(), n = this.ma.get(i);
			if (n) return n;
			this.ja(i);
			return this.ma.get(i) ?? this.qt;
		}
		qa(t) {
			const i = this.qt.gh(t);
			return null === i ? null : "Bar" === this.Ma || "Candlestick" === this.Ma || "Custom" === this.Ma ? {
				qr: i.Wt[0],
				Yr: i.Wt[1],
				Kr: i.Wt[2],
				Zr: i.Wt[3]
			} : i.Wt[3];
		}
		Ya(t) {
			const i = [];
			Kt(this.pa, Zt, "top", i);
			const n = this.ca;
			return null !== n && n.It() ? (null === this.fa && n.Be() && (this.fa = setTimeout(() => {
				this.fa = null, this.Qt().Ka();
			}, 0)), n.Ve(), i.unshift(n), i) : i;
		}
		jn() {
			const t = [];
			this.Za() || t.push(this.ua), t.push(this.Kh, this.pr);
			const i = this._a.map((t) => t.Mr());
			return t.push(...i), Kt(this.pa, Zt, "normal", t), t;
		}
		Ga() {
			const t = this.Kh.Ga?.() ?? null;
			if (null === t) return null;
			const i = [];
			this.Za() || i.push(this.ua), i.push(...t.Xa), Kt(this.pa, Zt, "normal", i);
			const n = [];
			n.push(...t.Ya, this.pr);
			const s = this._a.map((t) => t.Mr());
			return n.push(...s), {
				Xa: i,
				Ya: n
			};
		}
		Ja() {
			return this.Qa(Zt, "bottom");
		}
		tl(t) {
			return this.Qa(Gt, t);
		}
		il(t) {
			return this.Qa(Xt, t);
		}
		nl(t, i) {
			return this.pa.map((n) => n.Qs(t, i)).filter((t) => null !== t);
		}
		cn() {
			return [this.vr, ...this._a.map((t) => t.gr())];
		}
		qn(t, i) {
			if (i !== this.hn && !this.Za()) return [];
			const n = [...this.mn];
			for (const t of this._a) n.push(t.br());
			return this.pa.forEach((t) => {
				n.push(...t.qn());
			}), n;
		}
		dn() {
			const t = [];
			return this.pa.forEach((i) => {
				t.push(...i.dn());
			}), t;
		}
		oa(t, i) {
			if (null != this.yn.autoscaleInfoProvider) {
				const n = this.yn.autoscaleInfoProvider(() => {
					const n = this.sl(t, i);
					return null === n ? null : n.er();
				});
				return Mt.rr(n);
			}
			return this.sl(t, i);
		}
		Zh() {
			const t = this.yn.priceFormat;
			return t.base ?? 1 / t.minMove;
		}
		el() {
			return this.rl;
		}
		Nn() {
			this.Kh.Pt();
			for (const t of this.mn) t.Pt();
			for (const t of this._a) t.Pt();
			this.pr.Pt(), this.ua.Pt(), this.ca?.Pt(), this.pa.forEach((t) => t.Nn());
		}
		Ft() {
			return u(super.Ft());
		}
		At(t) {
			if (!(("Line" === this.Ma || "Area" === this.Ma || "Baseline" === this.Ma) && this.yn.crosshairMarkerVisible)) return null;
			const i = this.qt.gh(t);
			if (null === i) return null;
			return {
				Mt: i.Wt[3],
				ft: this.hl(),
				Ht: this.al(),
				Ot: this.ll(),
				zt: this.ol(t)
			};
		}
		Ue() {
			return this.yn.title;
		}
		It() {
			return this.yn.visible;
		}
		_l(t) {
			this.pa.push(new Yt(t, this));
		}
		ul(t) {
			this.pa = this.pa.filter((i) => i.ta() !== t);
		}
		cl() {
			if ("Custom" === this.Ma) return (t) => this.Kh.Ua(t);
		}
		dl() {
			if ("Custom" === this.Ma) return (t) => this.Kh.fl(t);
		}
		pl() {
			return this.qt.zh();
		}
		Za() {
			return !G(this.Ft().vl());
		}
		sl(t, i) {
			if (!v(t) || !v(i) || this.qt.Gi()) return null;
			const n = "Line" === this.Ma || "Area" === this.Ma || "Baseline" === this.Ma || "Histogram" === this.Ma ? [3] : [2, 1], s = this.qt.Ah(t, i, n);
			let e = null !== s ? new wt(s.$h, s.jh) : null, r = null;
			if ("Histogram" === this.Sh()) {
				const t = this.yn.base, i = new wt(t, t);
				e = null !== e ? e.Ss(i) : i;
			}
			return this.pa.forEach((n) => {
				const s = n.oa(t, i);
				if (s?.priceRange) {
					const t = new wt(s.priceRange.minValue, s.priceRange.maxValue);
					e = null !== e ? e.Ss(t) : t;
				}
				s?.margins && (r = s.margins);
			}), new Mt(e, r);
		}
		hl() {
			switch (this.Ma) {
				case "Line":
				case "Area":
				case "Baseline": return this.yn.crosshairMarkerRadius;
			}
			return 0;
		}
		al() {
			switch (this.Ma) {
				case "Line":
				case "Area":
				case "Baseline": {
					const t = this.yn.crosshairMarkerBorderColor;
					if (0 !== t.length) return t;
				}
			}
			return null;
		}
		ll() {
			switch (this.Ma) {
				case "Line":
				case "Area":
				case "Baseline": return this.yn.crosshairMarkerBorderWidth;
			}
			return 0;
		}
		ol(t) {
			switch (this.Ma) {
				case "Line":
				case "Area":
				case "Baseline": {
					const t = this.yn.crosshairMarkerBackgroundColor;
					if (0 !== t.length) return t;
				}
			}
			return this.xa().xh(t).eh;
		}
		ga() {
			switch (this.yn.priceFormat.type) {
				case "custom": {
					const t = this.yn.priceFormat.formatter;
					this.rl = {
						format: t,
						formatTickmarks: this.yn.priceFormat.tickmarksFormatter ?? ((i) => i.map(t))
					};
					break;
				}
				case "volume":
					this.rl = new st(this.yn.priceFormat.precision);
					break;
				case "percent":
					this.rl = new nt(Math.pow(10, this.yn.priceFormat.precision));
					break;
				default: {
					const t = Math.pow(10, this.yn.priceFormat.precision);
					this.rl = new it(t, this.yn.priceFormat.minMove * t);
				}
			}
			null !== this.hn && this.hn.ml();
		}
		Qa(t, i) {
			const n = [];
			return Kt(this.pa, t, i, n), n;
		}
		Ha() {
			const { wl: t, Ml: i, gl: n } = this.bl();
			return this.va.Cr(t, i, n);
		}
		bl() {
			const t = this.Qt().Et(), i = t.wl(), n = window.devicePixelRatio || 1, s = t.N().conflationThresholdFactor;
			return {
				wl: i,
				Ml: n,
				gl: this.yn.conflationThresholdFactor ?? s ?? 1
			};
		}
		Sl(t) {
			const i = this.qt.Eh();
			let n;
			if ("Custom" === this.Ma && null !== this.wa) {
				const s = this.cl();
				if (!s) throw new Error(bt);
				n = this.va.yr(i, t, this.wa, !0, (t) => s(t));
			} else n = this.va.yr(i, t);
			const s = Lt();
			return s.ht(n), s;
		}
		ja(t) {
			const i = this.Sl(t);
			this.ma.set(t, i);
		}
		Ia(t) {
			if ("Custom" === this.Ma && (null === this.wa || !this.cl())) return;
			this.ma.clear();
			const i = this.Qt().Et().xl();
			for (const n of i) {
				const i = () => {
					this.Cl(n);
				}, s = "object" == typeof window && window || "object" == typeof self && self || void 0;
				s?.scheduler?.postTask ? s.scheduler.postTask(() => {
					i();
				}, { priority: t }) : Promise.resolve().then(() => i());
			}
		}
		Cl(t) {
			if (this.ma.has(t)) return;
			if (0 === this.qt.Eh().length) return;
			const i = this.Sl(t);
			this.ma.set(t, i);
		}
	};
	const ti = [3];
	const ii = [
		0,
		1,
		2,
		3
	];
	var ni = class {
		constructor(t) {
			this.yn = t;
		}
		yl(t, i, n) {
			let s = t;
			if (0 === this.yn.mode) return s;
			const e = n.kn(), r = e.Lt();
			if (null === r) return s;
			const h = e.Nt(t, r), a = n.Pl().filter((t) => t instanceof Qt).reduce((t, s) => {
				if (n.Zs(s) || !s.It()) return t;
				const e = s.Ft(), r = s.Un();
				if (e.Gi() || !r.Oe(i)) return t;
				const h = r.gh(i);
				if (null === h) return t;
				const a = c(s.Lt()), l = 3 === this.yn.mode ? ii : ti;
				return t.concat(l.map((t) => e.Nt(h.Wt[t], a.Wt)));
			}, []);
			if (0 === a.length) return s;
			a.sort((t, i) => Math.abs(t - h) - Math.abs(i - h));
			const l = a[0];
			return s = e.Tn(l, r), s;
		}
	};
	function si(t, i, n) {
		return Math.min(Math.max(t, i), n);
	}
	function ei(t, i, n) {
		return i - t <= n;
	}
	var hi = class extends R {
		constructor() {
			super(...arguments), this.qt = null;
		}
		ht(t) {
			this.qt = t;
		}
		et({ context: t, bitmapSize: i, horizontalPixelRatio: n, verticalPixelRatio: s }) {
			if (null === this.qt) return;
			const e = Math.max(1, Math.floor(n));
			t.lineWidth = e, function(t, i) {
				t.save(), t.lineWidth % 2 && t.translate(.5, .5), i(), t.restore();
			}(t, () => {
				const r = u(this.qt);
				if (r.kl) {
					t.strokeStyle = r.Tl, a(t, r.Rl), t.beginPath();
					for (const s of r.Dl) {
						const r = Math.round(s.Il * n);
						t.moveTo(r, -e), t.lineTo(r, i.height + e);
					}
					t.stroke();
				}
				if (r.Vl) {
					t.strokeStyle = r.Bl, a(t, r.El), t.beginPath();
					for (const n of r.Al) {
						const r = Math.round(n.Il * s);
						t.moveTo(-e, r), t.lineTo(i.width + e, r);
					}
					t.stroke();
				}
			});
		}
	};
	var ai = class {
		constructor(t) {
			this.Xt = new hi(), this.xt = !0, this.yt = t;
		}
		Pt() {
			this.xt = !0;
		}
		Tt() {
			if (this.xt) {
				const t = this.yt.Qt().N().grid, i = {
					Vl: t.horzLines.visible,
					kl: t.vertLines.visible,
					Bl: t.horzLines.color,
					Tl: t.vertLines.color,
					El: t.horzLines.style,
					Rl: t.vertLines.style,
					Al: this.yt.kn().Ll(),
					Dl: (this.yt.Qt().Et().Ll() || []).map((t) => ({ Il: t.coord }))
				};
				this.Xt.ht(i), this.xt = !1;
			}
			return this.Xt;
		}
	};
	var li = class {
		constructor(t) {
			this.Kh = new ai(t);
		}
		Mr() {
			return this.Kh;
		}
	};
	const oi = {
		zl: 4,
		Ol: 1e-4
	};
	function _i(t, i) {
		const n = 100 * (t - i) / i;
		return i < 0 ? -n : n;
	}
	function ui(t, i) {
		return new wt(_i(t.Qe(), i), _i(t.tr(), i));
	}
	function ci(t, i) {
		const n = 100 * (t - i) / i + 100;
		return i < 0 ? -n : n;
	}
	function di(t, i) {
		return new wt(ci(t.Qe(), i), ci(t.tr(), i));
	}
	function fi(t, i) {
		const n = Math.abs(t);
		if (n < 1e-15) return 0;
		const s = Math.log10(n + i.Ol) + i.zl;
		return t < 0 ? -s : s;
	}
	function pi(t, i) {
		const n = Math.abs(t);
		if (n < 1e-15) return 0;
		const s = Math.pow(10, n - i.zl) - i.Ol;
		return t < 0 ? -s : s;
	}
	function vi(t, i) {
		if (null === t) return null;
		return new wt(fi(t.Qe(), i), fi(t.tr(), i));
	}
	function mi(t, i) {
		if (null === t) return null;
		return new wt(pi(t.Qe(), i), pi(t.tr(), i));
	}
	function wi(t) {
		if (null === t) return oi;
		const i = Math.abs(t.tr() - t.Qe());
		if (i >= 1 || i < 1e-15) return oi;
		const n = Math.ceil(Math.abs(Math.log10(i))), s = oi.zl + n;
		return {
			zl: s,
			Ol: 1 / Math.pow(10, s)
		};
	}
	var Mi = class {
		constructor(t, i) {
			if (this.Nl = t, this.Fl = i, function(t) {
				if (t < 0) return !1;
				if (t > 0xde0b6b3a7640000) return !0;
				for (let i = t; i > 1; i /= 10) if (i % 10 != 0) return !1;
				return !0;
			}(this.Nl)) this.Wl = [
				2,
				2.5,
				2
			];
			else {
				this.Wl = [];
				for (let t = this.Nl; 1 !== t;) {
					if (t % 2 == 0) this.Wl.push(2), t /= 2;
					else {
						if (t % 5 != 0) throw new Error("unexpected base");
						this.Wl.push(2, 2.5), t /= 5;
					}
					if (this.Wl.length > 100) throw new Error("something wrong with base");
				}
			}
		}
		Hl(t, i, n) {
			const s = 0 === this.Nl ? 0 : 1 / this.Nl;
			let e = Math.pow(10, Math.max(0, Math.ceil(Math.log10(t - i)))), r = 0, h = this.Fl[0];
			for (;;) {
				const t = ei(e, s, 1e-14) && e > s + 1e-14, i = ei(e, n * h, 1e-14), a = ei(e, 1, 1e-14);
				if (!(t && i && a)) break;
				e /= h, h = this.Fl[++r % this.Fl.length];
			}
			if (e <= s + 1e-14 && (e = s), e = Math.max(1, e), this.Wl.length > 0 && (a = e, l = 1, o = 1e-14, Math.abs(a - l) < o)) for (r = 0, h = this.Wl[0]; ei(e, n * h, 1e-14) && e > s + 1e-14;) e /= h, h = this.Wl[++r % this.Wl.length];
			var a, l, o;
			return e;
		}
	};
	var gi = class {
		constructor(t, i, n, s) {
			this.Ul = [], this.Ki = t, this.Nl = i, this.$l = n, this.jl = s;
		}
		Hl(t, i) {
			if (t < i) throw new Error("high < low");
			const n = this.Ki.$t(), s = (t - i) * this.ql() / n, e = new Mi(this.Nl, [
				2,
				2.5,
				2
			]), r = new Mi(this.Nl, [
				2,
				2,
				2.5
			]), h = new Mi(this.Nl, [
				2.5,
				2,
				2
			]), a = [];
			return a.push(e.Hl(t, i, s), r.Hl(t, i, s), h.Hl(t, i, s)), function(t) {
				if (t.length < 1) throw Error("array is empty");
				let i = t[0];
				for (let n = 1; n < t.length; ++n) t[n] < i && (i = t[n]);
				return i;
			}(a);
		}
		Yl() {
			const t = this.Ki, i = t.Lt();
			if (null === i) return void (this.Ul = []);
			const n = t.$t(), s = this.$l(n - 1, i), e = this.$l(0, i), r = this.Ki.N().entireTextOnly ? this.Kl() / 2 : 0, h = r, a = n - 1 - r, l = Math.max(s, e), o = Math.min(s, e);
			if (l === o) return void (this.Ul = []);
			const _ = this.Hl(l, o);
			if (this.Zl(i, _, l, o, h, a), t.Gl() && this.Xl(_, o, l)) {
				const t = this.Ki.Jl();
				this.Ql(i, _, h, a, t, 2 * t);
			}
			const u = this.Ul.map((t) => t.io), c = this.Ki.no(u);
			for (let t = 0; t < this.Ul.length; t++) this.Ul[t].so = c[t];
		}
		Ll() {
			return this.Ul;
		}
		Kl() {
			return this.Ki.P();
		}
		ql() {
			return Math.ceil(this.Kl() * this.Ki.N().tickMarkDensity);
		}
		Zl(t, i, n, s, e, r) {
			const h = this.Ul, a = this.Ki;
			let l = n % i;
			l += l < 0 ? i : 0;
			const o = n >= s ? 1 : -1;
			let _ = null, u = 0;
			for (let c = n - l; c > s; c -= i) {
				const n = this.jl(c, t, !0);
				null !== _ && Math.abs(n - _) < this.ql() || n < e || n > r || (u < h.length ? (h[u].Il = n, h[u].so = a.eo(c), h[u].io = c) : h.push({
					Il: n,
					so: a.eo(c),
					io: c
				}), u++, _ = n, a.ro() && (i = this.Hl(c * o, s)));
			}
			h.length = u;
		}
		Ql(t, i, n, s, e, r) {
			const h = this.Ul, a = this.ho(t, n, e, r), l = this.ho(t, s, -r, -e), o = this.jl(0, t, !0) - this.jl(i, t, !0);
			h.length > 0 && h[0].Il - a.Il < o / 2 && h.shift(), h.length > 0 && l.Il - h[h.length - 1].Il < o / 2 && h.pop(), h.unshift(a), h.push(l);
		}
		ho(t, i, n, s) {
			const e = (n + s) / 2, r = this.$l(i + n, t), h = this.$l(i + s, t), a = Math.min(r, h), l = Math.max(r, h), o = Math.max(.1, this.Hl(l, a)), _ = this.$l(i + e, t), u = _ - _ % o, c = this.jl(u, t, !0);
			return {
				so: this.Ki.eo(u),
				Il: c,
				io: u
			};
		}
		Xl(t, i, n) {
			let s = c(this.Ki.lr());
			return this.Ki.ro() && (s = mi(s, this.Ki.ao())), s.Qe() - i < t && n - s.tr() < t;
		}
	};
	function bi(t) {
		return t.slice().sort((t, i) => u(t.ln()) - u(i.ln()));
	}
	var Si;
	(function(t) {
		t[t.Normal = 0] = "Normal", t[t.Logarithmic = 1] = "Logarithmic", t[t.Percentage = 2] = "Percentage", t[t.IndexedTo100 = 3] = "IndexedTo100";
	})(Si || (Si = {}));
	const xi = new nt();
	const Ci = new it(100, 1);
	function yi(t) {
		return {
			visible: !0,
			autoScale: !0,
			...M(t)
		};
	}
	var Pi = class {
		constructor(t, i, n, s, e) {
			this.lo = 0, this.oo = null, this.hr = null, this._o = null, this.uo = {
				co: !1,
				do: null
			}, this.fo = !1, this.po = 0, this.vo = 0, this.mo = new d(), this.wo = new d(), this.Mo = [], this.bo = null, this.So = null, this.xo = null, this.Co = null, this.yo = null, this.rl = Ci, this.Po = wi(null), this.ko = t, this.yn = i, this.To = n, this.Ro = s, this.Do = e, this.Io = new gi(this, 100, this.Vo.bind(this), this.Bo.bind(this));
		}
		vl() {
			return this.ko;
		}
		N() {
			return this.yn;
		}
		mr(t) {
			if (f(this.yn, t), this.ml(), void 0 !== t.mode && this.Eo({ ue: t.mode }), void 0 !== t.scaleMargins) {
				const i = _(t.scaleMargins.top), n = _(t.scaleMargins.bottom);
				if (i < 0 || i > 1) throw new Error(`Invalid top margin - expect value between 0 and 1, given=${i}`);
				if (n < 0 || n > 1) throw new Error(`Invalid bottom margin - expect value between 0 and 1, given=${n}`);
				if (i + n > 1) throw new Error(`Invalid margins - sum of margins must be less than 1, given=${i + n}`);
				this.Ao(), this.xo = null;
			}
		}
		Lo() {
			return this.yn.autoScale;
		}
		zo() {
			return this.fo;
		}
		ro() {
			return 1 === this.yn.mode;
		}
		qe() {
			return 2 === this.yn.mode;
		}
		Oo() {
			return 3 === this.yn.mode;
		}
		ao() {
			return this.Po;
		}
		ue() {
			return {
				hs: this.yn.autoScale,
				No: this.yn.invertScale,
				ue: this.yn.mode
			};
		}
		Eo(t) {
			const i = this.ue();
			let n = null;
			void 0 !== t.hs && (this.yn.autoScale = t.hs), void 0 !== t.ue && (this.yn.mode = t.ue, 2 !== t.ue && 3 !== t.ue || (this.yn.autoScale = !0), this.uo.co = !1), 1 === i.ue && t.ue !== i.ue && (!function(t, i) {
				if (null === t) return !1;
				const n = pi(t.Qe(), i), s = pi(t.tr(), i);
				return isFinite(n) && isFinite(s);
			}(this.hr, this.Po) ? this.yn.autoScale = !0 : (n = mi(this.hr, this.Po), null !== n && this.Fo(n))), 1 === t.ue && t.ue !== i.ue && (n = vi(this.hr, this.Po), null !== n && this.Fo(n));
			const s = i.ue !== this.yn.mode;
			s && (2 === i.ue || this.qe()) && this.ml(), s && (3 === i.ue || this.Oo()) && this.ml(), void 0 !== t.No && i.No !== t.No && (this.yn.invertScale = t.No, this.Wo()), this.wo.p(i, this.ue());
		}
		Ho() {
			return this.wo;
		}
		P() {
			return this.To.fontSize;
		}
		$t() {
			return this.lo;
		}
		Uo(t) {
			this.lo !== t && (this.lo = t, this.Ao(), this.xo = null);
		}
		$o() {
			if (this.oo) return this.oo;
			const t = this.$t() - this.jo() - this.qo();
			return this.oo = t, t;
		}
		lr() {
			return this.Yo(), this.hr;
		}
		Fo(t, i) {
			const n = this.hr;
			(i || null === n && null !== t || null !== n && !n.Xe(t)) && (this.xo = null, this.hr = t);
		}
		Ko(t) {
			this.Fo(t), this.Zo(null !== t);
		}
		Gi() {
			return this.Yo(), 0 === this.lo || !this.hr || this.hr.Gi();
		}
		Go(t) {
			return this.No() ? t : this.$t() - 1 - t;
		}
		Nt(t, i) {
			return this.qe() ? t = _i(t, i) : this.Oo() && (t = ci(t, i)), this.Bo(t, i);
		}
		Xo(t, i, n) {
			this.Yo();
			const s = this.qo(), e = u(this.lr()), r = e.Qe(), h = e.tr(), a = this.$o() - 1, l = this.No(), o = a / (h - r), _ = void 0 === n ? 0 : n.from, c = void 0 === n ? t.length : n.to, d = this.Jo();
			for (let n = _; n < c; n++) {
				const e = t[n], h = e.Mt;
				if (isNaN(h)) continue;
				let a = h;
				null !== d && (a = d(e.Mt, i));
				const _ = s + o * (a - r);
				e.ut = l ? _ : this.lo - 1 - _;
			}
		}
		Qo(t, i, n) {
			this.Yo();
			const s = this.qo(), e = u(this.lr()), r = e.Qe(), h = e.tr(), a = this.$o() - 1, l = this.No(), o = a / (h - r), _ = void 0 === n ? 0 : n.from, c = void 0 === n ? t.length : n.to, d = this.Jo();
			for (let n = _; n < c; n++) {
				const e = t[n];
				let h = e.qr, a = e.Yr, _ = e.Kr, u = e.Zr;
				null !== d && (h = d(e.qr, i), a = d(e.Yr, i), _ = d(e.Kr, i), u = d(e.Zr, i));
				let c = s + o * (h - r), f = l ? c : this.lo - 1 - c;
				e.t_ = f, c = s + o * (a - r), f = l ? c : this.lo - 1 - c, e.i_ = f, c = s + o * (_ - r), f = l ? c : this.lo - 1 - c, e.n_ = f, c = s + o * (u - r), f = l ? c : this.lo - 1 - c, e.s_ = f;
			}
		}
		Tn(t, i) {
			const n = this.Vo(t, i);
			return this.e_(n, i);
		}
		e_(t, i) {
			let n = t;
			return this.qe() ? n = function(t, i) {
				return i < 0 && (t = -t), t / 100 * i + i;
			}(n, i) : this.Oo() && (n = function(t, i) {
				return t -= 100, i < 0 && (t = -t), t / 100 * i + i;
			}(n, i)), n;
		}
		Pl() {
			return this.Mo;
		}
		Dt() {
			return this.So || (this.So = bi(this.Mo)), this.So;
		}
		r_(t) {
			-1 === this.Mo.indexOf(t) && (this.Mo.push(t), this.ml(), this.h_());
		}
		a_(t) {
			const i = this.Mo.indexOf(t);
			if (-1 === i) throw new Error("source is not attached to scale");
			this.Mo.splice(i, 1), 0 === this.Mo.length && (this.Eo({ hs: !0 }), this.Fo(null)), this.ml(), this.h_();
		}
		Lt() {
			let t = null;
			for (const i of this.Mo) {
				const n = i.Lt();
				null !== n && (null === t || n.Na < t.Na) && (t = n);
			}
			return null === t ? null : t.Wt;
		}
		No() {
			return this.yn.invertScale;
		}
		Ll() {
			const t = null === this.Lt();
			if (null !== this.xo && (t || this.xo.l_ === t)) return this.xo.Ll;
			this.Io.Yl();
			const i = this.Io.Ll();
			return this.xo = {
				Ll: i,
				l_: t
			}, this.mo.p(), i;
		}
		o_() {
			return this.mo;
		}
		__(t) {
			this.qe() || this.Oo() || null === this.Co && null === this._o && (this.Gi() || (this.Co = this.lo - t, this._o = u(this.lr()).Je()));
		}
		u_(t) {
			if (this.qe() || this.Oo()) return;
			if (null === this.Co) return;
			this.Eo({ hs: !1 }), (t = this.lo - t) < 0 && (t = 0);
			let i = (this.Co + .2 * (this.lo - 1)) / (t + .2 * (this.lo - 1));
			const n = u(this._o).Je();
			i = Math.max(i, .1), n.nr(i), this.Fo(n);
		}
		c_() {
			this.qe() || this.Oo() || (this.Co = null, this._o = null);
		}
		d_(t) {
			this.Lo() || null === this.yo && null === this._o && (this.Gi() || (this.yo = t, this._o = u(this.lr()).Je()));
		}
		f_(t) {
			if (this.Lo()) return;
			if (null === this.yo) return;
			const i = u(this.lr()).ir() / (this.$o() - 1);
			let n = t - this.yo;
			this.No() && (n *= -1);
			const s = n * i, e = u(this._o).Je();
			e.sr(s), this.Fo(e, !0), this.xo = null;
		}
		p_() {
			this.Lo() || null !== this.yo && (this.yo = null, this._o = null);
		}
		el() {
			return this.rl || this.ml(), this.rl;
		}
		Ji(t, i) {
			switch (this.yn.mode) {
				case 2: return this.v_(_i(t, i));
				case 3: return this.el().format(ci(t, i));
				default: return this.dr(t);
			}
		}
		eo(t) {
			switch (this.yn.mode) {
				case 2: return this.v_(t);
				case 3: return this.el().format(t);
				default: return this.dr(t);
			}
		}
		no(t) {
			switch (this.yn.mode) {
				case 2: return this.m_(t);
				case 3: return this.el().formatTickmarks(t);
				default: return this.w_(t);
			}
		}
		Ca(t) {
			return this.dr(t, u(this.bo).el());
		}
		ya(t, i) {
			return t = _i(t, i), this.v_(t, xi);
		}
		M_() {
			return this.Mo;
		}
		g_(t) {
			this.uo = {
				do: t,
				co: !1
			};
		}
		Nn() {
			this.Mo.forEach((t) => t.Nn());
		}
		Gl() {
			return this.yn.ensureEdgeTickMarksVisible && this.Lo();
		}
		Jl() {
			return this.P() / 2;
		}
		ml() {
			this.xo = null;
			let t = 1 / 0;
			this.bo = null;
			for (const i of this.Mo) i.ln() < t && (t = i.ln(), this.bo = i);
			let i = 100;
			null !== this.bo && (i = Math.round(this.bo.Zh())), this.rl = Ci, this.qe() ? (this.rl = xi, i = 100) : this.Oo() ? (this.rl = new it(100, 1), i = 100) : null !== this.bo && (this.rl = this.bo.el()), this.Io = new gi(this, i, this.Vo.bind(this), this.Bo.bind(this)), this.Io.Yl();
		}
		h_() {
			this.So = null;
		}
		b_() {
			return null === this.bo || this.qe() || this.Oo() ? 1 : 1 / this.bo.Zh();
		}
		Xi() {
			return this.Do;
		}
		Zo(t) {
			this.fo = t;
		}
		jo() {
			return this.No() ? this.yn.scaleMargins.bottom * this.$t() + this.vo : this.yn.scaleMargins.top * this.$t() + this.po;
		}
		qo() {
			return this.No() ? this.yn.scaleMargins.top * this.$t() + this.po : this.yn.scaleMargins.bottom * this.$t() + this.vo;
		}
		Yo() {
			this.uo.co || (this.uo.co = !0, this.S_());
		}
		Ao() {
			this.oo = null;
		}
		Bo(t, i) {
			if (this.Yo(), this.Gi()) return 0;
			t = this.ro() && t ? fi(t, this.Po) : t;
			const n = u(this.lr()), s = this.qo() + (this.$o() - 1) * (t - n.Qe()) / n.ir();
			return this.Go(s);
		}
		Vo(t, i) {
			if (this.Yo(), this.Gi()) return 0;
			const n = this.Go(t), s = u(this.lr()), e = s.Qe() + s.ir() * ((n - this.qo()) / (this.$o() - 1));
			return this.ro() ? pi(e, this.Po) : e;
		}
		Wo() {
			this.xo = null, this.Io.Yl();
		}
		S_() {
			if (this.zo() && !this.Lo()) return;
			const t = this.uo.do;
			if (null === t) return;
			let i = null;
			const n = this.M_();
			let s = 0, e = 0;
			for (const r of n) {
				if (!r.It()) continue;
				const n = r.Lt();
				if (null === n) continue;
				const h = r.oa(t.Fa(), t.bi());
				let a = h && h.lr();
				if (null !== a) {
					switch (this.yn.mode) {
						case 1:
							a = vi(a, this.Po);
							break;
						case 2:
							a = ui(a, n.Wt);
							break;
						case 3: a = di(a, n.Wt);
					}
					if (i = null === i ? a : i.Ss(u(a)), null !== h) {
						const t = h._r();
						null !== t && (s = Math.max(s, t.above), e = Math.max(e, t.below));
					}
				}
			}
			if (this.Gl() && (s = Math.max(s, this.Jl()), e = Math.max(e, this.Jl())), s === this.po && e === this.vo || (this.po = s, this.vo = e, this.xo = null, this.Ao()), null !== i) {
				if (i.Qe() === i.tr()) {
					this.ro() && (i = mi(i, this.Po));
					const t = this.ro() ? 1e-8 : 1e-14, n = Math.max(5 * this.b_(), Math.abs(i.Qe()) * t);
					i = new wt(i.Qe() - n, i.tr() + n), this.ro() && (i = vi(i, this.Po));
				}
				if (this.ro()) {
					const t = mi(i, this.Po), n = wi(t);
					if (r = n, h = this.Po, r.zl !== h.zl || r.Ol !== h.Ol) {
						const s = null !== this._o ? mi(this._o, this.Po) : null;
						this.Po = n, i = vi(t, n), null !== s && (this._o = vi(s, n));
					}
				}
				this.Fo(i);
			} else null === this.hr && (this.Fo(new wt(-.5, .5)), this.Po = wi(null));
			var r, h;
		}
		Jo() {
			return this.qe() ? _i : this.Oo() ? ci : this.ro() ? (t) => fi(t, this.Po) : null;
		}
		x_(t, i, n) {
			return null == i ? (void 0 === n && (n = this.el()), n.format(t)) : i(t);
		}
		C_(t, i, n) {
			return null == i ? (void 0 === n && (n = this.el()), n.formatTickmarks(t)) : i(t);
		}
		dr(t, i) {
			return this.x_(t, this.Ro.priceFormatter, i);
		}
		w_(t, i) {
			const n = this.Ro.priceFormatter;
			return this.C_(t, this.Ro.tickmarksPriceFormatter ?? (n ? (t) => t.map(n) : void 0), i);
		}
		v_(t, i) {
			return this.x_(t, this.Ro.percentageFormatter, i);
		}
		m_(t, i) {
			const n = this.Ro.percentageFormatter;
			return this.C_(t, this.Ro.tickmarksPercentageFormatter ?? (n ? (t) => t.map(n) : void 0), i);
		}
	};
	function ki(t) {
		return t instanceof Qt;
	}
	var Ti = class {
		constructor(t, i) {
			this.Mo = [], this.y_ = /* @__PURE__ */ new Map(), this.lo = 0, this.P_ = 0, this.k_ = 1, this.So = null, this.T_ = null, this.R_ = !1, this.D_ = new d(), this.pa = [], this.na = t, this.sn = i, this.I_ = new li(this);
			const n = i.N();
			this.V_ = this.B_("left", n.leftPriceScale), this.E_ = this.B_("right", n.rightPriceScale), this.V_.Ho().i(this.A_.bind(this, this.V_), this), this.E_.Ho().i(this.A_.bind(this, this.E_), this), this.L_(n);
		}
		L_(t) {
			if (t.leftPriceScale && this.V_.mr(t.leftPriceScale), t.rightPriceScale && this.E_.mr(t.rightPriceScale), t.localization && (this.V_.ml(), this.E_.ml()), t.overlayPriceScales) {
				const i = Array.from(this.y_.values());
				for (const n of i) {
					const i = u(n[0].Ft());
					i.mr(t.overlayPriceScales), t.localization && i.ml();
				}
			}
		}
		z_(t) {
			switch (t) {
				case "left": return this.V_;
				case "right": return this.E_;
			}
			return this.y_.has(t) ? _(this.y_.get(t))[0].Ft() : null;
		}
		m() {
			this.Qt().O_().u(this), this.V_.Ho().u(this), this.E_.Ho().u(this), this.Mo.forEach((t) => {
				t.m && t.m();
			}), this.pa = this.pa.filter((t) => {
				const i = t.ta();
				return i.detached && i.detached(), !1;
			}), this.D_.p();
		}
		N_() {
			return this.k_;
		}
		F_(t) {
			this.k_ = t;
		}
		Qt() {
			return this.sn;
		}
		nn() {
			return this.P_;
		}
		$t() {
			return this.lo;
		}
		W_(t) {
			this.P_ = t, this.H_();
		}
		Uo(t) {
			this.lo = t, this.V_.Uo(t), this.E_.Uo(t), this.Mo.forEach((i) => {
				if (this.Zs(i)) {
					const n = i.Ft();
					null !== n && n.Uo(t);
				}
			}), this.H_();
		}
		U_(t) {
			this.R_ = t;
		}
		j_() {
			return this.R_;
		}
		q_() {
			return this.Mo.filter(ki);
		}
		Pl() {
			return this.Mo;
		}
		Zs(t) {
			const i = t.Ft();
			return null === i || this.V_ !== i && this.E_ !== i;
		}
		r_(t, i, n) {
			this.Y_(t, i, n ? t.ln() : this.Mo.length);
		}
		a_(t, i) {
			const n = this.Mo.indexOf(t);
			o(-1 !== n, "removeDataSource: invalid data source"), this.Mo.splice(n, 1), i || this.Mo.forEach((t, i) => t._n(i));
			const s = u(t.Ft()).vl();
			if (this.y_.has(s)) {
				const i = _(this.y_.get(s)), n = i.indexOf(t);
				-1 !== n && (i.splice(n, 1), 0 === i.length && this.y_.delete(s));
			}
			const e = t.Ft();
			e && e.Pl().indexOf(t) >= 0 && (e.a_(t), this.K_(e)), this.Z_();
		}
		Xs(t) {
			return t === this.V_ ? "left" : t === this.E_ ? "right" : "overlay";
		}
		G_() {
			return this.V_;
		}
		X_() {
			return this.E_;
		}
		J_(t, i) {
			t.__(i);
		}
		Q_(t, i) {
			t.u_(i), this.H_();
		}
		tu(t) {
			t.c_();
		}
		iu(t, i) {
			t.d_(i);
		}
		nu(t, i) {
			t.f_(i), this.H_();
		}
		su(t) {
			t.p_();
		}
		H_() {
			this.Mo.forEach((t) => {
				t.Nn();
			});
		}
		kn() {
			const [t, i] = this.eu();
			let n = null;
			return t.N().visible && 0 !== t.Pl().length ? n = t : i.N().visible && 0 !== i.Pl().length ? n = i : 0 !== this.Mo.length && (n = this.Mo[0].Ft()), null === n && (n = this.Gs() ?? t), n;
		}
		Gs() {
			const [t, i] = this.eu();
			return t.N().visible ? t : i.N().visible ? i : null;
		}
		K_(t) {
			null !== t && t.Lo() && this.ru(t);
		}
		hu(t) {
			const i = this.na.Ae();
			t.Eo({ hs: !0 }), null !== i && t.g_(i), this.H_();
		}
		au() {
			this.ru(this.V_), this.ru(this.E_);
		}
		lu() {
			this.K_(this.V_), this.K_(this.E_), this.Mo.forEach((t) => {
				this.Zs(t) && this.K_(t.Ft());
			}), this.H_(), this.sn.wr();
		}
		Dt() {
			return null === this.So && (this.So = bi(this.Mo)), this.So;
		}
		ou() {
			const t = this.Dt(), i = this.sn.uu()?._u, n = this.sn.N().hoveredSeriesOnTop, s = this.T_;
			if (null !== s && s.Zh === t && s.cu === i && s.du === n) return s.fu;
			const e = function(t, i, n) {
				if (!n) return t;
				const s = t.indexOf(i);
				if (-1 === s || s === t.length - 1) return t;
				const e = [];
				for (let i = 0; i < t.length; i++) i !== s && e.push(t[i]);
				return e.push(t[s]), e;
			}(t, i, n);
			return this.T_ = {
				Zh: t,
				cu: i,
				du: n,
				fu: e
			}, e;
		}
		pu(t, i) {
			i = si(i, 0, this.Mo.length - 1);
			const n = this.Mo.indexOf(t);
			o(-1 !== n, "setSeriesOrder: invalid data source"), this.Mo.splice(n, 1), this.Mo.splice(i, 0, t), this.Mo.forEach((t, i) => t._n(i)), this.Z_();
			for (const t of [this.V_, this.E_]) t.h_(), t.ml();
			this.sn.wr();
		}
		Vt() {
			return this.Dt().filter(ki);
		}
		vu() {
			return this.D_;
		}
		mu() {
			return this.I_;
		}
		_l(t) {
			this.pa.push(new Wt(t));
		}
		ul(t) {
			this.pa = this.pa.filter((i) => i.ta() !== t), t.detached && t.detached(), this.sn.wr();
		}
		wu() {
			return this.pa;
		}
		nl(t, i) {
			return this.pa.map((n) => n.Qs(t, i)).filter((t) => null !== t);
		}
		ru(t) {
			const i = t.M_();
			if (i && i.length > 0 && !this.na.Gi()) {
				const i = this.na.Ae();
				null !== i && t.g_(i);
			}
			t.Nn();
		}
		Y_(t, i, n) {
			let s = this.z_(i);
			if (null === s && (s = this.B_(i, this.sn.N().overlayPriceScales)), this.Mo.splice(n, 0, t), !G(i)) {
				const n = this.y_.get(i) || [];
				n.push(t), this.y_.set(i, n);
			}
			t._n(n), s.r_(t), t.un(s), this.K_(s), this.Z_();
		}
		Z_() {
			this.So = null, this.T_ = null;
		}
		eu() {
			return "left" === this.sn.N().defaultVisiblePriceScaleId ? [this.V_, this.E_] : [this.E_, this.V_];
		}
		A_(t, i, n) {
			i.ue !== n.ue && this.ru(t);
		}
		B_(t, i) {
			const n = new Pi(t, yi(i), this.sn.N().layout, this.sn.N().localization, this.sn.Xi());
			return n.Uo(this.$t()), n;
		}
	};
	function Ri(t, i) {
		return null === i || 2 === t.ee && 2 !== i.ee || (2 !== i.ee || 2 === t.ee) && t.se !== i.se && t.se < i.se;
	}
	function Di(t) {
		return {
			ie: t.ie,
			ne: t.ne
		};
	}
	function Ii(t, i) {
		return !i || "top" === t && "top" !== i || "normal" === t && "bottom" === i;
	}
	function Vi(t) {
		return {
			se: t.distance ?? 0,
			ee: t.hitTestPriority ?? ("marker" === t.itemType ? 2 : 0),
			re: t.itemType ?? "primitive",
			Mu: t.cursorStyle,
			ie: t.externalId
		};
	}
	function Bi(t) {
		return {
			_u: t._u,
			gu: Di(t.bu),
			Mu: t.bu.Mu,
			re: t.bu.re ?? "primitive"
		};
	}
	function Ei(t, i, n, s) {
		let e = null;
		for (const r of t) {
			let t = r.Qs?.(i, n, s) ?? null;
			if (null === t) {
				const e = r.Tt(s);
				t = null !== e && e.Qs ? e.Qs(i, n) : null;
			}
			if (null !== t) {
				const i = {
					Su: r,
					bu: t
				};
				(null === e || Ri(i.bu, e.bu)) && (e = i);
			}
		}
		return e;
	}
	function Ai(t) {
		return void 0 !== t.jn;
	}
	function Li(t, i, n) {
		const s = [t, ...t.Dt()].reverse(), e = function(t, i, n) {
			let s, e, r;
			for (const h of t) {
				const t = h.nl?.(i, n) ?? [];
				for (const i of t) {
					const t = Vi(i);
					(Ii(i.zOrder, s?.zOrder) || i.zOrder === s?.zOrder && void 0 !== e && Ri(t, e) || i.zOrder === s?.zOrder && void 0 === e) && (s = i, e = t, r = h);
				}
			}
			return s && r && e ? {
				bu: e,
				xu: s,
				_u: r
			} : null;
		}(s, i, n);
		if ("top" === e?.xu.zOrder) return Bi(e);
		let r = null, h = null;
		for (const a of s) {
			if (e && e._u === a && "bottom" !== e.xu.zOrder && !e.xu.isBackground) return r ?? Bi(e);
			if (Ai(a)) {
				const s = Ei(a.jn(t), i, n, t);
				if (null !== s) {
					const t = {
						_u: a,
						Su: s.Su,
						gu: Di(s.bu),
						Mu: s.bu.Mu,
						re: s.bu.re ?? "primitive"
					};
					(null === r || Ri(s.bu, h)) && (r = t, h = s.bu);
				}
			}
			if (e && e._u === a && "bottom" !== e.xu.zOrder && e.xu.isBackground) return r ?? Bi(e);
		}
		return null !== r ? r : e?.xu ? Bi(e) : null;
	}
	var zi = class {
		constructor(t, i, n = 50) {
			this.Vs = 0, this.Bs = 1, this.Es = 1, this.Ls = /* @__PURE__ */ new Map(), this.As = /* @__PURE__ */ new Map(), this.Cu = t, this.yu = i, this.zs = n;
		}
		Pu(t) {
			const i = t.time, n = this.yu.cacheKey(i), s = this.Ls.get(n);
			if (void 0 !== s) return s.ku;
			if (this.Vs === this.zs) {
				const t = this.As.get(this.Es);
				this.As.delete(this.Es), this.Ls.delete(_(t)), this.Es++, this.Vs--;
			}
			const e = this.Cu(t);
			return this.Ls.set(n, {
				ku: e,
				Ws: this.Bs
			}), this.As.set(this.Bs, n), this.Vs++, this.Bs++, e;
		}
	};
	var Oi = class {
		constructor(t, i) {
			o(t <= i, "right should be >= left"), this.Tu = t, this.Ru = i;
		}
		Fa() {
			return this.Tu;
		}
		bi() {
			return this.Ru;
		}
		Du() {
			return this.Ru - this.Tu + 1;
		}
		Oe(t) {
			return this.Tu <= t && t <= this.Ru;
		}
		Xe(t) {
			return this.Tu === t.Fa() && this.Ru === t.bi();
		}
	};
	function Ni(t, i) {
		return null === t || null === i ? t === i : t.Xe(i);
	}
	var Fi = class {
		constructor() {
			this.Iu = /* @__PURE__ */ new Map(), this.Ls = null, this.Vu = !1;
		}
		Bu(t) {
			this.Vu = t, this.Ls = null;
		}
		Eu(t, i) {
			this.Au(i), this.Ls = null;
			for (let n = i; n < t.length; ++n) {
				const i = t[n];
				let s = this.Iu.get(i.timeWeight);
				void 0 === s && (s = [], this.Iu.set(i.timeWeight, s)), s.push({
					index: n,
					time: i.time,
					weight: i.timeWeight,
					originalTime: i.originalTime
				});
			}
		}
		Lu(t, i, n, s, e) {
			const r = Math.ceil(i / t);
			return null !== this.Ls && this.Ls.zu === r && e === this.Ls.Ou && n === this.Ls.Nu || (this.Ls = {
				Ou: e,
				Nu: n,
				Ll: this.Fu(r, n, s),
				zu: r
			}), this.Ls.Ll;
		}
		Au(t) {
			if (0 === t) return void this.Iu.clear();
			const i = [];
			this.Iu.forEach((n, s) => {
				t <= n[0].index ? i.push(s) : n.splice(Dt(n, t, (i) => i.index < t), 1 / 0);
			});
			for (const t of i) this.Iu.delete(t);
		}
		Fu(t, i, n) {
			let s = [];
			const e = (t) => !i || n.has(t.index);
			for (const i of Array.from(this.Iu.keys()).sort((t, i) => i - t)) {
				if (!this.Iu.get(i)) continue;
				const n = s;
				s = [];
				const r = n.length;
				let h = 0;
				const a = _(this.Iu.get(i)), l = a.length;
				let o = 1 / 0, u = -1 / 0;
				for (let i = 0; i < l; i++) {
					const l = a[i], _ = l.index;
					for (; h < r;) {
						const t = n[h], i = t.index;
						if (!(i < _ && e(t))) {
							o = i;
							break;
						}
						h++, s.push(t), u = i, o = 1 / 0;
					}
					if (o - _ >= t && _ - u >= t && e(l)) s.push(l), u = _;
					else if (this.Vu) return n;
				}
				for (; h < r; h++) e(n[h]) && s.push(n[h]);
			}
			return s;
		}
	};
	var Wi = class Wi {
		constructor(t) {
			this.Wu = t;
		}
		Hu() {
			return null === this.Wu ? null : new Oi(Math.floor(this.Wu.Fa()), Math.ceil(this.Wu.bi()));
		}
		Uu() {
			return this.Wu;
		}
		static $u() {
			return new Wi(null);
		}
	};
	function Hi(t, i) {
		return t.weight > i.weight ? t : i;
	}
	var Ui = class {
		constructor(t, i, n, s) {
			this.P_ = 0, this.ju = null, this.qu = [], this.yo = null, this.Co = null, this.Yu = new Fi(), this.Ku = /* @__PURE__ */ new Map(), this.Zu = Wi.$u(), this.Gu = !0, this.Xu = new d(), this.Ju = new d(), this.Qu = new d(), this.tc = null, this.nc = 0, this.sc = null, this.ec = /* @__PURE__ */ new Map(), this.rc = -1, this.hc = [], this.ac = 1, this.yn = i, this.Ro = n, this.lc = i.rightOffset, this.oc = i.barSpacing, this.sn = t, this._c(i), this.yu = s, this.uc(), this.Yu.Bu(i.uniformDistribution), this.cc(), this.dc();
		}
		N() {
			return this.yn;
		}
		fc(t) {
			f(this.Ro, t), this.vc(), this.uc();
		}
		mr(t) {
			f(this.yn, t), this.yn.fixLeftEdge && this.mc(), this.yn.fixRightEdge && this.wc(), void 0 !== t.barSpacing && this.sn.Ms(t.barSpacing), void 0 !== t.rightOffset && this.sn.gs(t.rightOffset), this._c(t), void 0 === t.minBarSpacing && void 0 === t.maxBarSpacing || this.sn.Ms(t.barSpacing ?? this.oc), void 0 !== t.ignoreWhitespaceIndices && t.ignoreWhitespaceIndices !== this.yn.ignoreWhitespaceIndices && this.dc(), this.vc(), this.uc(), void 0 === t.enableConflation && void 0 === t.conflationThresholdFactor || this.cc(), this.Qu.p();
		}
		Rn(t) {
			return this.qu[t]?.time ?? null;
		}
		en(t) {
			return this.qu[t] ?? null;
		}
		Mc(t, i) {
			if (this.qu.length < 1) return null;
			if (this.yu.key(t) > this.yu.key(this.qu[this.qu.length - 1].time)) return i ? this.qu.length - 1 : null;
			const n = Dt(this.qu, this.yu.key(t), (t, i) => this.yu.key(t.time) < i);
			return this.yu.key(t) < this.yu.key(this.qu[n].time) ? i ? n : null : n;
		}
		Gi() {
			return 0 === this.P_ || 0 === this.qu.length || null === this.ju;
		}
		gc() {
			return this.qu.length > 0;
		}
		Ae() {
			return this.bc(), this.Zu.Hu();
		}
		Sc() {
			return this.bc(), this.Zu.Uu();
		}
		xc() {
			const t = this.Ae();
			if (null === t) return null;
			const i = {
				from: t.Fa(),
				to: t.bi()
			};
			return this.Cc(i);
		}
		Cc(t) {
			const i = Math.round(t.from), n = Math.round(t.to), s = u(this.yc()), e = u(this.Pc());
			return {
				from: u(this.en(Math.max(s, i))),
				to: u(this.en(Math.min(e, n)))
			};
		}
		kc(t) {
			return {
				from: u(this.Mc(t.from, !0)),
				to: u(this.Mc(t.to, !0))
			};
		}
		nn() {
			return this.P_;
		}
		W_(t) {
			if (!isFinite(t) || t <= 0) return;
			if (this.P_ === t) return;
			const i = this.Sc(), n = this.P_;
			if (this.P_ = t, this.Gu = !0, this.yn.lockVisibleTimeRangeOnResize && 0 !== n) {
				const i = this.oc * t / n;
				this.oc = i;
			}
			if (this.yn.fixLeftEdge && null !== i && i.Fa() <= 0) {
				const i = n - t;
				this.lc -= Math.round(i / this.oc) + 1, this.Gu = !0;
			}
			this.Tc(), this.Rc();
		}
		jt(t) {
			if (this.Gi() || !v(t)) return 0;
			const i = this.Dc() + this.lc - t;
			return this.P_ - (i + .5) * this.oc - 1;
		}
		Ic(t, i) {
			const n = this.Dc(), s = void 0 === i ? 0 : i.from, e = void 0 === i ? t.length : i.to;
			for (let i = s; i < e; i++) {
				const s = t[i].wt, e = n + this.lc - s, r = this.P_ - (e + .5) * this.oc - 1;
				t[i]._t = r;
			}
		}
		Vc(t, i) {
			const n = Math.ceil(this.Bc(t));
			return i && this.yn.ignoreWhitespaceIndices && !this.Ec(n) ? this.Ac(n) : n;
		}
		gs(t) {
			this.Gu = !0, this.lc = t, this.Rc(), this.sn.Lc(), this.sn.wr();
		}
		zc(t) {
			null !== this.tc && (this.tc.Oc -= t);
			const i = this.lc;
			this.gs(i - t), this.nc += i - this.lc;
		}
		Nc() {
			return this.lc + this.nc;
		}
		wl() {
			return this.oc;
		}
		Ms(t) {
			const i = this.oc;
			if (this.Fc(t), void 0 !== this.yn.rightOffsetPixels && 0 !== i) {
				const t = this.lc * i / this.oc;
				this.lc = t;
			}
			this.Rc(), this.sn.Lc(), this.sn.wr();
		}
		Oc() {
			return this.lc;
		}
		Ll() {
			if (this.Gi()) return null;
			if (null !== this.sc) return this.sc;
			const t = this.oc, i = 5 * (this.sn.N().layout.fontSize + 4) / 8 * (this.yn.tickMarkMaxCharacterLength || 8), n = Math.round(i / t), s = u(this.Ae()), e = Math.max(s.Fa(), s.Fa() - n), r = Math.max(s.bi(), s.bi() - n), h = this.Yu.Lu(t, i, this.yn.ignoreWhitespaceIndices, this.ec, this.rc), a = this.yc() + n, l = this.Pc() - n, o = this.Wc(), _ = this.yn.fixLeftEdge || o, c = this.yn.fixRightEdge || o;
			let d = 0;
			for (const t of h) {
				if (!(e <= t.index && t.index <= r)) continue;
				let n;
				d < this.hc.length ? (n = this.hc[d], n.coord = this.jt(t.index), n.label = this.Hc(t), n.weight = t.weight) : (n = {
					needAlignCoordinate: !1,
					coord: this.jt(t.index),
					label: this.Hc(t),
					weight: t.weight
				}, this.hc.push(n)), this.oc > i / 2 && !o ? n.needAlignCoordinate = !1 : n.needAlignCoordinate = _ && t.index <= a || c && t.index >= l, d++;
			}
			return this.hc.length = d, this.sc = this.hc, this.hc;
		}
		Uc() {
			let t;
			this.Gu = !0, this.Ms(this.yn.barSpacing), t = void 0 !== this.yn.rightOffsetPixels ? this.yn.rightOffsetPixels / this.wl() : this.yn.rightOffset, this.gs(t);
		}
		$c(t) {
			this.Gu = !0, this.ju = t, this.Rc(), this.mc();
		}
		jc(t, i) {
			const n = this.Bc(t), s = this.wl(), e = s + i * (s / 10);
			this.Ms(e), this.yn.rightBarStaysOnScroll || this.gs(this.Oc() + (n - this.Bc(t)));
		}
		__(t) {
			this.yo && this.p_(), null === this.Co && null === this.tc && (this.Gi() || (this.Co = t, this.qc()));
		}
		u_(t) {
			if (null === this.tc) return;
			const i = si(this.P_ - t, 0, this.P_), n = si(this.P_ - u(this.Co), 0, this.P_);
			0 !== i && 0 !== n && this.Ms(this.tc.wl * i / n);
		}
		c_() {
			null !== this.Co && (this.Co = null, this.Yc());
		}
		d_(t) {
			null === this.yo && null === this.tc && (this.Gi() || (this.yo = t, this.qc()));
		}
		f_(t) {
			if (null === this.yo) return;
			const i = (this.yo - t) / this.wl();
			this.lc = u(this.tc).Oc + i, this.Gu = !0, this.Rc();
		}
		p_() {
			null !== this.yo && (this.yo = null, this.Yc());
		}
		Kc() {
			this.Zc(this.yn.rightOffset);
		}
		Zc(t, i = 400) {
			if (!isFinite(t)) throw new RangeError("offset is required and must be finite number");
			if (!isFinite(i) || i <= 0) throw new RangeError("animationDuration (optional) must be finite positive number");
			let n = this.lc;
			const s = performance.now();
			this.sn.ps({
				Gc: (t) => (t - s) / i >= 1,
				Xc: (e) => {
					const r = Math.max(0, (e - s) / i);
					return r >= 1 ? t : n + (t - n) * r;
				},
				sr: (t) => {
					const e = (performance.now() - s) / i;
					e < 1 && (n -= t / (1 - e));
				}
			});
		}
		Pt(t, i) {
			this.Gu = !0, this.qu = t, this.Yu.Eu(t, i), this.Rc();
		}
		Jc() {
			return this.Xu;
		}
		Qc() {
			return this.Ju;
		}
		td() {
			return this.Qu;
		}
		Dc() {
			return this.ju || 0;
		}
		nd(t, i) {
			const n = t.Du(), s = i && this.yn.rightOffsetPixels || 0;
			this.Fc((this.P_ - s) / n), this.lc = t.bi() - this.Dc(), i && (this.lc = s ? s / this.wl() : this.yn.rightOffset), this.Rc(), this.Gu = !0, this.sn.Lc(), this.sn.wr();
		}
		sd() {
			const t = this.yc(), i = this.Pc();
			if (null === t || null === i) return;
			const n = !this.yn.rightOffsetPixels && this.yn.rightOffset || 0;
			this.nd(new Oi(t, i + n), !0);
		}
		ed(t) {
			const i = new Oi(t.from, t.to);
			this.nd(i);
		}
		rn(t) {
			return null != this.Ro.timeFormatter ? this.Ro.timeFormatter(t.originalTime) : this.yu.formatHorzItem(t.time);
		}
		dc() {
			if (!this.yn.ignoreWhitespaceIndices) return;
			this.ec.clear();
			const t = this.sn.Jn();
			for (const i of t) for (const t of i.pl()) this.ec.set(t, !0);
			this.rc++;
		}
		rd() {
			return this.ac;
		}
		xl() {
			const t = 1 / (window.devicePixelRatio || 1), i = this.yn.minBarSpacing;
			if (i >= t) return [1];
			const n = [1];
			let s = 2;
			for (; s <= 512;) i < t / s && n.push(s), s *= 2;
			return n;
		}
		Wc() {
			const t = this.sn.N().handleScroll, i = this.sn.N().handleScale;
			return !(t.horzTouchDrag || t.mouseWheel || t.pressedMouseMove || t.vertTouchDrag || i.axisDoubleClickReset.time || i.axisPressedMouseMove.time || i.mouseWheel || i.pinch);
		}
		yc() {
			return 0 === this.qu.length ? null : 0;
		}
		Pc() {
			return 0 === this.qu.length ? null : this.qu.length - 1;
		}
		hd(t) {
			return (this.P_ - 1 - t) / this.oc;
		}
		Bc(t) {
			const i = this.hd(t), n = this.Dc() + this.lc - i;
			return Math.round(1e6 * n) / 1e6;
		}
		Fc(t) {
			const i = this.oc;
			this.oc = t, this.Tc(), i !== this.oc && (this.Gu = !0, this.ad(), this.cc());
		}
		bc() {
			if (!this.Gu) return;
			if (this.Gu = !1, this.Gi()) return void this.ld(Wi.$u());
			const t = this.Dc(), i = this.P_ / this.oc, n = this.lc + t, s = new Oi(n - i + 1, n);
			this.ld(new Wi(s));
		}
		Tc() {
			const t = si(this.oc, this.od(), this._d());
			this.oc !== t && (this.oc = t, this.Gu = !0);
		}
		_d() {
			return this.yn.maxBarSpacing > 0 ? this.yn.maxBarSpacing : .5 * this.P_;
		}
		od() {
			return this.yn.fixLeftEdge && this.yn.fixRightEdge && 0 !== this.qu.length ? this.P_ / this.qu.length : this.yn.minBarSpacing;
		}
		cc() {
			if (!this.yn.enableConflation) return void (this.ac = 1);
			const t = 1 / (window.devicePixelRatio || 1) * (this.yn.conflationThresholdFactor ?? 1);
			if (this.oc >= t) return void (this.ac = 1);
			const i = t / this.oc, n = Math.pow(2, Math.floor(Math.log2(i)));
			this.ac = Math.min(n, 512);
		}
		Rc() {
			const t = this.ud();
			null !== t && this.lc < t && (this.lc = t, this.Gu = !0);
			const i = this.dd();
			this.lc > i && (this.lc = i, this.Gu = !0);
		}
		ud() {
			const t = this.yc(), i = this.ju;
			if (null === t || null === i) return null;
			return t - i - 1 + (this.yn.fixLeftEdge ? this.P_ / this.oc : Math.min(2, this.qu.length, this.P_ / this.oc));
		}
		dd() {
			return this.yn.fixRightEdge ? 0 : this.P_ / this.oc - Math.min(2, this.qu.length, this.P_ / this.oc);
		}
		qc() {
			this.tc = {
				wl: this.wl(),
				Oc: this.Oc()
			};
		}
		Yc() {
			this.tc = null;
		}
		Hc(t) {
			let i = this.Ku.get(t.weight);
			return void 0 === i && (i = new zi((t) => this.fd(t), this.yu), this.Ku.set(t.weight, i)), i.Pu(t);
		}
		fd(t) {
			return this.yu.formatTickmark(t, this.Ro);
		}
		ld(t) {
			const i = this.Zu;
			this.Zu = t, Ni(i.Hu(), this.Zu.Hu()) || this.Xu.p(), Ni(i.Uu(), this.Zu.Uu()) || this.Ju.p(), this.ad();
		}
		ad() {
			this.sc = null;
		}
		vc() {
			this.ad(), this.Ku.clear();
		}
		uc() {
			this.yu.updateFormatter(this.Ro);
		}
		mc() {
			if (!this.yn.fixLeftEdge) return;
			const t = this.yc();
			if (null === t) return;
			const i = this.Ae();
			if (null === i) return;
			const n = i.Fa() - t;
			if (n < 0) {
				const t = this.lc - n - 1;
				this.gs(t);
			}
			this.Tc();
		}
		wc() {
			this.Rc(), this.Tc();
		}
		Ec(t) {
			return !this.yn.ignoreWhitespaceIndices || this.ec.get(t) || !1;
		}
		Ac(t) {
			const i = function* (t) {
				const i = Math.round(t), n = i < t;
				let s = 1;
				for (;;) n ? (yield i + s, yield i - s) : (yield i - s, yield i + s), s++;
			}(t), n = this.Pc();
			for (; n;) {
				const t = i.next().value;
				if (this.ec.get(t)) return t;
				if (t < 0 || t > n) break;
			}
			return t;
		}
		_c(t) {
			if (void 0 !== t.rightOffsetPixels) {
				const i = t.rightOffsetPixels / (t.barSpacing || this.oc);
				this.sn.gs(i);
			}
		}
	};
	var $i;
	var ji;
	var qi;
	var Yi;
	var Ki;
	(function(t) {
		t[t.OnTouchEnd = 0] = "OnTouchEnd", t[t.OnNextTap = 1] = "OnNextTap";
	})($i || ($i = {}));
	var Zi = class {
		constructor(t, i, n) {
			this.pd = null, this.vd = [], this.md = [], this.wd = null, this.P_ = 0, this.Md = null, this.gd = new d(), this.bd = new d(), this.Sd = null, this.xd = t, this.yn = i, this.yu = n, this.Do = new k(this.yn.layout.colorParsers), this.Cd = new C(this), this.na = new Ui(this, i.timeScale, this.yn.localization, n), this.Ct = new Z(this, i.crosshair), this.yd = new ni(i.crosshair), i.addDefaultPane && (this.Pd(0), this.vd[0].F_(2)), this.kd = this.Td(0), this.Rd = this.Td(1);
		}
		Ta() {
			this.Dd(X.ys());
		}
		wr() {
			this.Dd(X.Cs());
		}
		Ka() {
			this.Dd(new X(1));
		}
		Ra(t) {
			const i = this.Id(t);
			this.Dd(i);
		}
		uu() {
			return this.Md;
		}
		Vd(t) {
			if (this.Md?._u === t?._u && this.Md?.gu?.ie === t?.gu?.ie && this.Md?.gu?.ne === t?.gu?.ne && this.Md?.Mu === t?.Mu && this.Md?.re === t?.re) return;
			const i = this.Md;
			this.Md = t, null !== i && this.Ra(i._u), null !== t && t._u !== i?._u && this.Ra(t._u);
		}
		N() {
			return this.yn;
		}
		mr(t) {
			f(this.yn, t), this.vd.forEach((i) => i.L_(t)), void 0 !== t.timeScale && this.na.mr(t.timeScale), void 0 !== t.localization && this.na.fc(t.localization), (t.leftPriceScale || t.rightPriceScale) && this.gd.p(), this.kd = this.Td(0), this.Rd = this.Td(1), this.Ta();
		}
		Bd(t, i, n = 0) {
			const s = this.vd[n];
			if (void 0 === s) return;
			if ("left" === t) return f(this.yn, { leftPriceScale: i }), s.L_({ leftPriceScale: i }), this.gd.p(), void this.Ta();
			if ("right" === t) return f(this.yn, { rightPriceScale: i }), s.L_({ rightPriceScale: i }), this.gd.p(), void this.Ta();
			const e = this.Ed(t, n);
			null !== e && (e.Ft.mr(i), this.gd.p());
		}
		Ed(t, i) {
			const n = this.vd[i];
			if (void 0 === n) return null;
			const s = n.z_(t);
			return null !== s ? {
				Kn: n,
				Ft: s
			} : null;
		}
		Et() {
			return this.na;
		}
		Zn() {
			return this.vd;
		}
		Ad() {
			return this.Ct;
		}
		Ld() {
			return this.bd;
		}
		zd(t, i) {
			t.Uo(i), this.Lc();
		}
		W_(t) {
			this.P_ = t, this.na.W_(this.P_), this.vd.forEach((i) => i.W_(t)), this.Lc();
		}
		Od(t) {
			1 !== this.vd.length && (o(t >= 0 && t < this.vd.length, "Invalid pane index"), this.vd.splice(t, 1), this.Ta());
		}
		Nd(t, i) {
			if (this.vd.length < 2) return;
			o(t >= 0 && t < this.vd.length, "Invalid pane index");
			const n = this.vd[t], s = this.vd.reduce((t, i) => t + i.N_(), 0), e = this.vd.reduce((t, i) => t + i.$t(), 0), r = e - 30 * (this.vd.length - 1);
			i = Math.min(r, Math.max(30, i));
			const h = s / e, a = n.$t();
			n.F_(i * h);
			let l = i - a, _ = this.vd.length - 1;
			for (const t of this.vd) if (t !== n) {
				const i = Math.min(r, Math.max(30, t.$t() - l / _));
				l -= t.$t() - i, _ -= 1;
				const n = i * h;
				t.F_(n);
			}
			this.Ta();
		}
		Fd(t, i) {
			o(t >= 0 && t < this.vd.length && i >= 0 && i < this.vd.length, "Invalid pane index");
			const n = this.vd[t], s = this.vd[i];
			this.vd[t] = s, this.vd[i] = n, this.Ta();
		}
		Wd(t, i) {
			if (o(t >= 0 && t < this.vd.length && i >= 0 && i < this.vd.length, "Invalid pane index"), t === i) return;
			const [n] = this.vd.splice(t, 1);
			this.vd.splice(i, 0, n), this.Ta();
		}
		J_(t, i, n) {
			t.J_(i, n);
		}
		Q_(t, i, n) {
			t.Q_(i, n), this.Da(), this.Dd(this.Hd(t, 2));
		}
		tu(t, i) {
			t.tu(i), this.Dd(this.Hd(t, 2));
		}
		iu(t, i, n) {
			i.Lo() || t.iu(i, n);
		}
		nu(t, i, n) {
			i.Lo() || (t.nu(i, n), this.Da(), this.Dd(this.Hd(t, 2)));
		}
		su(t, i) {
			i.Lo() || (t.su(i), this.Dd(this.Hd(t, 2)));
		}
		hu(t, i) {
			t.hu(i), this.Dd(this.Hd(t, 2));
		}
		Ud(t) {
			this.na.__(t);
		}
		$d(t, i) {
			const n = this.Et();
			if (n.Gi() || 0 === i) return;
			const s = n.nn();
			t = Math.max(1, Math.min(t, s)), n.jc(t, i), this.Lc();
		}
		jd(t) {
			this.qd(0), this.Yd(t), this.Kd();
		}
		Zd(t) {
			this.na.u_(t), this.Lc();
		}
		Gd() {
			this.na.c_(), this.wr();
		}
		qd(t) {
			this.na.d_(t);
		}
		Yd(t) {
			this.na.f_(t), this.Lc();
		}
		Kd() {
			this.na.p_(), this.wr();
		}
		Jn() {
			return this.md;
		}
		Wn() {
			return null === this.wd && (this.wd = this.md.filter((t) => t.It())), this.wd;
		}
		ka() {
			this.wd = null;
		}
		Xd(t, i, n, s, e) {
			this.Ct.In(t, i);
			let r = NaN, h = this.na.Vc(t, !0);
			const a = this.na.Ae();
			null !== a && (h = Math.min(Math.max(a.Fa(), h), a.bi())), h = this.Ct.Fn(h);
			const l = s.kn(), o = l.Lt();
			if (null !== o && (r = l.Tn(i, o)), r = this.yd.yl(r, h, s), this.Ct.An(h, r, s), this.Ka(), !e) {
				const e = Li(s, t, i);
				this.Vd(e && {
					_u: e._u,
					gu: e.gu,
					Mu: e.Mu || null,
					re: e.re
				}), this.bd.p(this.Ct.Bt(), {
					x: t,
					y: i
				}, n);
			}
		}
		Jd(t, i, n) {
			const s = n.kn(), e = s.Lt(), r = s.Nt(t, u(e)), h = this.na.Mc(i, !0), a = this.na.jt(u(h));
			this.Xd(a, r, null, n, !0);
		}
		Qd(t) {
			this.Ad().zn(), this.Ka(), t || this.bd.p(null, null, null);
		}
		Da() {
			const t = this.Ct.Kn();
			if (null !== t) {
				const i = this.Ct.Bn(), n = this.Ct.En();
				this.Xd(i, n, null, t);
			}
			this.Ct.Nn();
		}
		tf(t, i, n) {
			const s = this.na.Rn(0);
			void 0 !== i && void 0 !== n && this.na.Pt(i, n);
			const e = this.na.Rn(0), r = this.na.Dc(), h = this.na.Ae();
			if (null !== h && null !== s && null !== e) {
				const i = h.Oe(r), a = this.yu.key(s) > this.yu.key(e), l = null !== t && t > r && !a, o = this.na.N().allowShiftVisibleRangeOnWhitespaceReplacement, _ = i && (!(void 0 === n) || o) && this.na.N().shiftVisibleRangeOnNewBar;
				if (l && !_) {
					const i = t - r;
					this.na.$c(t), this.na.zc(i), this.if(i);
					return;
				}
			}
			this.na.$c(t);
		}
		Ea(t) {
			null !== t && t.lu();
		}
		Ks(t) {
			if (function(t) {
				return t instanceof Ti;
			}(t)) return t;
			const i = this.vd.find((i) => i.Dt().includes(t));
			return void 0 === i ? null : i;
		}
		Lc() {
			this.vd.forEach((t) => t.lu()), this.Da();
		}
		m() {
			this.vd.forEach((t) => t.m()), this.vd.length = 0, this.yn.localization.priceFormatter = void 0, this.yn.localization.percentageFormatter = void 0, this.yn.localization.timeFormatter = void 0;
		}
		nf() {
			return this.Cd;
		}
		Js() {
			return this.Cd.N();
		}
		O_() {
			return this.gd;
		}
		sf(t, i) {
			const n = this.Pd(i);
			this.ef(t, n), this.md.push(t), this.ka(), 1 === this.md.length ? this.Ta() : this.wr();
		}
		rf(t) {
			const i = this.Ks(t), n = this.md.indexOf(t);
			o(-1 !== n, "Series not found");
			const s = u(i);
			this.md.splice(n, 1), s.a_(t), t.m && t.m(), this.ka(), this.na.dc(), this.hf(s);
		}
		Pa(t, i) {
			const n = u(this.Ks(t));
			n.a_(t, !0), n.r_(t, i, !0);
		}
		sd() {
			const t = X.Cs();
			t.us(), this.Dd(t);
		}
		af(t) {
			const i = X.Cs();
			i.fs(t), this.Dd(i);
		}
		ws() {
			const t = X.Cs();
			t.ws(), this.Dd(t);
		}
		Ms(t) {
			const i = X.Cs();
			i.Ms(t), this.Dd(i);
		}
		gs(t) {
			const i = X.Cs();
			i.gs(t), this.Dd(i);
		}
		ps(t) {
			this.pd = t;
			const i = X.Cs();
			i.ps(t), this.Dd(i);
		}
		cs() {
			this.pd = null;
			const t = X.Cs();
			t.cs(), this.Dd(t);
		}
		lf() {
			const t = this.yn.defaultVisiblePriceScaleId, i = this.yn.leftPriceScale.visible;
			return i !== this.yn.rightPriceScale.visible ? i ? "left" : "right" : t;
		}
		_f(t, i) {
			o(i >= 0, "Index should be greater or equal to 0");
			if (i === this.uf(t)) return;
			const n = u(this.Ks(t));
			n.a_(t);
			const s = this.Pd(i);
			this.ef(t, s);
			let e = !1;
			0 === n.Pl().length && (e = this.hf(n)), e || this.Ta();
		}
		cf() {
			return this.Rd;
		}
		$() {
			return this.kd;
		}
		Ut(t) {
			const i = this.Rd, n = this.kd;
			if (i === n) return i;
			if (t = Math.max(0, Math.min(100, Math.round(100 * t))), null === this.Sd || this.Sd.oh !== n || this.Sd._h !== i) this.Sd = {
				oh: n,
				_h: i,
				df: /* @__PURE__ */ new Map()
			};
			else {
				const i = this.Sd.df.get(t);
				if (void 0 !== i) return i;
			}
			const s = this.Do.tt(n, i, t / 100);
			return this.Sd.df.set(t, s), s;
		}
		ff(t) {
			return this.vd.indexOf(t);
		}
		Xi() {
			return this.Do;
		}
		pf() {
			return this.vf();
		}
		vf(t) {
			const i = new Ti(this.na, this);
			this.vd.push(i);
			const n = t ?? this.vd.length - 1, s = X.ys();
			return s.es(n, {
				rs: 0,
				hs: !0
			}), this.Dd(s), i;
		}
		Pd(t) {
			return o(t >= 0, "Index should be greater or equal to 0"), (t = Math.min(this.vd.length, t)) < this.vd.length ? this.vd[t] : this.vf(t);
		}
		uf(t) {
			return this.vd.findIndex((i) => i.q_().includes(t));
		}
		Hd(t, i) {
			const n = new X(i);
			if (null !== t) {
				const s = this.vd.indexOf(t);
				n.es(s, { rs: i });
			}
			return n;
		}
		Id(t, i) {
			return void 0 === i && (i = 2), this.Hd(this.Ks(t), i);
		}
		Dd(t) {
			this.xd && this.xd(t), this.vd.forEach((t) => t.mu().Mr().Pt());
		}
		ef(t, i) {
			const n = t.N().priceScaleId, s = void 0 !== n ? n : this.lf();
			i.r_(t, s), G(s) || t.mr(t.N());
		}
		Td(t) {
			const i = this.yn.layout;
			return "gradient" === i.background.type ? 0 === t ? i.background.topColor : i.background.bottomColor : i.background.color;
		}
		hf(t) {
			return !t.j_() && 0 === t.Pl().length && this.vd.length > 1 && (this.vd.splice(this.ff(t), 1), this.Ta(), !0);
		}
		if(t) {
			null !== this.pd && this.pd.sr(t);
		}
	};
	function Gi(t) {
		if (t >= 1) return 0;
		let i = 0;
		for (; i < 8; i++) {
			if (Math.abs(Math.round(t) - t) < 1e-8) return i;
			t *= 10;
		}
		return i;
	}
	function Xi(t) {
		return !p(t) && !m(t);
	}
	function Ji(t) {
		return p(t);
	}
	(function(t) {
		t[t.Disabled = 0] = "Disabled", t[t.Continuous = 1] = "Continuous", t[t.OnDataUpdate = 2] = "OnDataUpdate";
	})(ji || (ji = {})), function(t) {
		t[t.LastBar = 0] = "LastBar", t[t.LastVisible = 1] = "LastVisible";
	}(qi || (qi = {})), function(t) {
		t.Solid = "solid", t.VerticalGradient = "gradient";
	}(Yi || (Yi = {})), function(t) {
		t[t.Year = 0] = "Year", t[t.Month = 1] = "Month", t[t.DayOfMonth = 2] = "DayOfMonth", t[t.Time = 3] = "Time", t[t.TimeWithSeconds = 4] = "TimeWithSeconds";
	}(Ki || (Ki = {}));
	const Qi = (t) => t.getUTCFullYear();
	function tn(t, i, n) {
		return i.replace(/yyyy/g, ((t) => tt(Qi(t), 4))(t)).replace(/yy/g, ((t) => tt(Qi(t) % 100, 2))(t)).replace(/MMMM/g, ((t, i) => new Date(t.getUTCFullYear(), t.getUTCMonth(), 1).toLocaleString(i, { month: "long" }))(t, n)).replace(/MMM/g, ((t, i) => new Date(t.getUTCFullYear(), t.getUTCMonth(), 1).toLocaleString(i, { month: "short" }))(t, n)).replace(/MM/g, ((t) => tt(((t) => t.getUTCMonth() + 1)(t), 2))(t)).replace(/dd/g, ((t) => tt(((t) => t.getUTCDate())(t), 2))(t));
	}
	var nn = class {
		constructor(t = "yyyy-MM-dd", i = "default") {
			this.mf = t, this.wf = i;
		}
		Pu(t) {
			return tn(t, this.mf, this.wf);
		}
	};
	var sn = class {
		constructor(t) {
			this.Mf = t || "%h:%m:%s";
		}
		Pu(t) {
			return this.Mf.replace("%h", tt(t.getUTCHours(), 2)).replace("%m", tt(t.getUTCMinutes(), 2)).replace("%s", tt(t.getUTCSeconds(), 2));
		}
	};
	const en = {
		gf: "yyyy-MM-dd",
		bf: "%h:%m:%s",
		Sf: " ",
		xf: "default"
	};
	var rn = class {
		constructor(t = {}) {
			const i = {
				...en,
				...t
			};
			this.Cf = new nn(i.gf, i.xf), this.yf = new sn(i.bf), this.Pf = i.Sf;
		}
		Pu(t) {
			return `${this.Cf.Pu(t)}${this.Pf}${this.yf.Pu(t)}`;
		}
	};
	function hn(t) {
		return 60 * t * 60 * 1e3;
	}
	function an(t) {
		return 60 * t * 1e3;
	}
	const ln = [
		{
			kf: (on = 1, 1e3 * on),
			Tf: 10
		},
		{
			kf: an(1),
			Tf: 20
		},
		{
			kf: an(5),
			Tf: 21
		},
		{
			kf: an(30),
			Tf: 22
		},
		{
			kf: hn(1),
			Tf: 30
		},
		{
			kf: hn(3),
			Tf: 31
		},
		{
			kf: hn(6),
			Tf: 32
		},
		{
			kf: hn(12),
			Tf: 33
		}
	];
	var on;
	function _n(t, i) {
		if (t.getUTCFullYear() !== i.getUTCFullYear()) return 70;
		if (t.getUTCMonth() !== i.getUTCMonth()) return 60;
		if (t.getUTCDate() !== i.getUTCDate()) return 50;
		for (let n = ln.length - 1; n >= 0; --n) if (Math.floor(i.getTime() / ln[n].kf) !== Math.floor(t.getTime() / ln[n].kf)) return ln[n].Tf;
		return 0;
	}
	function un(t) {
		return t;
	}
	function cn(t) {
		let i = t;
		if (m(t) && (i = pn(t)), !Xi(i)) throw new Error("time must be of type BusinessDay");
		const n = new Date(Date.UTC(i.year, i.month - 1, i.day, 0, 0, 0, 0));
		return {
			Rf: Math.round(n.getTime() / 1e3),
			Df: i
		};
	}
	function dn(t) {
		if (!Ji(t)) throw new Error("time must be of type isUTCTimestamp");
		return { Rf: t };
	}
	const fn = /^\d\d\d\d-\d\d-\d\d$/;
	function pn(t) {
		if (!fn.test(t)) throw new Error(`Invalid date string=${t}, expected format=yyyy-mm-dd`);
		const i = new Date(t);
		if (isNaN(i.getTime())) throw new Error(`Invalid date string=${t}, expected format=yyyy-mm-dd`);
		return {
			day: i.getUTCDate(),
			month: i.getUTCMonth() + 1,
			year: i.getUTCFullYear()
		};
	}
	function vn(t) {
		m(t.time) && (t.time = pn(t.time));
	}
	var mn = class {
		options() {
			return this.yn;
		}
		setOptions(t) {
			this.yn = t, this.updateFormatter(t.localization);
		}
		preprocessData(t) {
			Array.isArray(t) ? function(t) {
				t.forEach(vn);
			}(t) : vn(t);
		}
		createConverterToInternalObj(t) {
			return u(function(t) {
				return 0 === t.length ? null : Xi(t[0].time) || m(t[0].time) ? cn : dn;
			}(t));
		}
		key(t) {
			return "object" == typeof t && "Rf" in t ? t.Rf : this.key(this.convertHorzItemToInternal(t));
		}
		cacheKey(t) {
			const i = t;
			return void 0 === i.Df ? (/* @__PURE__ */ new Date(1e3 * i.Rf)).getTime() : new Date(Date.UTC(i.Df.year, i.Df.month - 1, i.Df.day)).getTime();
		}
		convertHorzItemToInternal(t) {
			return Ji(i = t) ? dn(i) : Xi(i) ? cn(i) : cn(pn(i));
			var i;
		}
		updateFormatter(t) {
			if (!this.yn) return;
			const i = t.dateFormat;
			this.yn.timeScale.timeVisible ? this.If = new rn({
				gf: i,
				bf: this.yn.timeScale.secondsVisible ? "%h:%m:%s" : "%h:%m",
				Sf: "   ",
				xf: t.locale
			}) : this.If = new nn(i, t.locale);
		}
		formatHorzItem(t) {
			const i = t;
			return this.If.Pu(/* @__PURE__ */ new Date(1e3 * i.Rf));
		}
		formatTickmark(t, i) {
			const n = function(t, i, n) {
				switch (t) {
					case 0:
					case 10: return i ? n ? 4 : 3 : 2;
					case 20:
					case 21:
					case 22:
					case 30:
					case 31:
					case 32:
					case 33: return i ? 3 : 2;
					case 50: return 2;
					case 60: return 1;
					case 70: return 0;
				}
			}(t.weight, this.yn.timeScale.timeVisible, this.yn.timeScale.secondsVisible), s = this.yn.timeScale;
			if (void 0 !== s.tickMarkFormatter) {
				const e = s.tickMarkFormatter(t.originalTime, n, i.locale);
				if (null !== e) return e;
			}
			return function(t, i, n) {
				const s = { timeZone: "UTC" };
				switch (i) {
					case 0:
						s.year = "numeric";
						break;
					case 1:
						s.month = "short";
						break;
					case 2:
						s.day = "numeric";
						break;
					case 3:
						s.hour12 = !1, s.hour = "2-digit", s.minute = "2-digit";
						break;
					case 4: s.hour12 = !1, s.hour = "2-digit", s.minute = "2-digit", s.second = "2-digit";
				}
				return (void 0 === t.Df ? /* @__PURE__ */ new Date(1e3 * t.Rf) : new Date(Date.UTC(t.Df.year, t.Df.month - 1, t.Df.day))).toLocaleString(n, s);
			}(t.time, n, i.locale);
		}
		maxTickMarkWeight(t) {
			let i = t.reduce(Hi, t[0]).weight;
			return i > 30 && i < 50 && (i = 30), i;
		}
		fillWeightsForPoints(t, i) {
			(function(t, i = 0) {
				if (0 === t.length) return;
				let n = 0 === i ? null : t[i - 1].time.Rf, s = null !== n ? /* @__PURE__ */ new Date(1e3 * n) : null, e = 0;
				for (let r = i; r < t.length; ++r) {
					const i = t[r], h = /* @__PURE__ */ new Date(1e3 * un(i.time).Rf);
					null !== s && (i.timeWeight = _n(h, s)), e += un(i.time).Rf - (n || un(i.time).Rf), n = un(i.time).Rf, s = h;
				}
				if (0 === i && t.length > 1) {
					const i = Math.ceil(e / (t.length - 1)), n = /* @__PURE__ */ new Date(1e3 * (t[0].time.Rf - i));
					t[0].timeWeight = _n(/* @__PURE__ */ new Date(1e3 * t[0].time.Rf), n);
				}
			})(t, i);
		}
		static Vf(t) {
			return f({ localization: { dateFormat: "dd MMM 'yy" } }, t ?? {});
		}
	};
	const wn = "undefined" != typeof window;
	function Mn() {
		return !!wn && window.navigator.userAgent.toLowerCase().indexOf("firefox") > -1;
	}
	function gn() {
		return !!wn && /iPhone|iPad|iPod/.test(window.navigator.platform);
	}
	function bn(t, i) {
		switch (t) {
			case "custom": return void 0 !== i ? "custom-object" : "series";
			case "price-line": return "custom-price-line";
			case "marker": return "series-marker";
			case "primitive": return "primitive";
			default: return "series";
		}
	}
	function Sn(t) {
		return t + t % 2;
	}
	function xn(t) {
		wn && void 0 !== window.chrome && t.addEventListener("mousedown", (t) => {
			if (1 === t.button) return t.preventDefault(), !1;
		});
	}
	var Cn = class {
		constructor(t, i, n) {
			this.Bf = 0, this.Ef = null, this.Af = {
				_t: Number.NEGATIVE_INFINITY,
				ut: Number.POSITIVE_INFINITY
			}, this.Lf = 0, this.zf = null, this.Of = {
				_t: Number.NEGATIVE_INFINITY,
				ut: Number.POSITIVE_INFINITY
			}, this.Nf = null, this.Ff = !1, this.Wf = null, this.Hf = null, this.Uf = !1, this.$f = !1, this.jf = !1, this.qf = null, this.Yf = null, this.Kf = null, this.Zf = null, this.Gf = null, this.Xf = null, this.Jf = null, this.Qf = 0, this.tp = !1, this.ip = !1, this.np = !1, this.sp = 0, this.ep = null, this.rp = !gn(), this.hp = (t) => {
				this.ap(t);
			}, this.lp = (t) => {
				if (this.op(t)) {
					const i = this._p(t);
					if (++this.Lf, this.zf && this.Lf > 1) {
						const { up: n } = this.cp(kn(t), this.Of);
						n < 30 && !this.jf && this.dp(i, this.pp.fp), this.vp();
					}
				} else {
					const i = this._p(t);
					if (++this.Bf, this.Ef && this.Bf > 1) {
						const { up: n } = this.cp(kn(t), this.Af);
						n < 5 && !this.$f && this.mp(i, this.pp.wp), this.Mp();
					}
				}
			}, this.gp = t, this.pp = i, this.yn = n, this.bp();
		}
		m() {
			null !== this.qf && (this.qf(), this.qf = null), null !== this.Yf && (this.Yf(), this.Yf = null), null !== this.Zf && (this.Zf(), this.Zf = null), null !== this.Gf && (this.Gf(), this.Gf = null), null !== this.Xf && (this.Xf(), this.Xf = null), null !== this.Kf && (this.Kf(), this.Kf = null), this.Sp(), this.Mp();
		}
		xp(t) {
			this.Zf && this.Zf();
			const i = this.Cp.bind(this);
			if (this.Zf = () => {
				this.gp.removeEventListener("mousemove", i);
			}, this.gp.addEventListener("mousemove", i), this.op(t)) return;
			const n = this._p(t);
			this.mp(n, this.pp.yp), this.rp = !0;
		}
		Mp() {
			null !== this.Ef && clearTimeout(this.Ef), this.Bf = 0, this.Ef = null, this.Af = {
				_t: Number.NEGATIVE_INFINITY,
				ut: Number.POSITIVE_INFINITY
			};
		}
		vp() {
			null !== this.zf && clearTimeout(this.zf), this.Lf = 0, this.zf = null, this.Of = {
				_t: Number.NEGATIVE_INFINITY,
				ut: Number.POSITIVE_INFINITY
			};
		}
		Cp(t) {
			if (this.np || null !== this.Hf) return;
			if (this.op(t)) return;
			const i = this._p(t);
			this.mp(i, this.pp.Pp), this.rp = !0;
		}
		kp(t) {
			const i = Rn(t.changedTouches, u(this.ep));
			if (null === i) return;
			if (this.sp = Tn(t), null !== this.Jf) return;
			if (this.ip) return;
			this.tp = !0;
			const { Tp: s, Rp: e, up: r } = this.cp(kn(i), u(this.Hf));
			if (this.Uf || !(r < 5)) {
				if (!this.Uf) {
					const t = .5 * s, i = e >= t && !this.yn.Dp(), n = t > e && !this.yn.Ip();
					i || n || (this.ip = !0), this.Uf = !0, this.jf = !0, this.Sp(), this.vp();
				}
				if (!this.ip) {
					const n = this._p(t, i);
					this.dp(n, this.pp.Vp), Pn(t);
				}
			}
		}
		Bp(t) {
			if (0 !== t.button) return;
			const { up: n } = this.cp(kn(t), u(this.Wf));
			if (n >= 5 && (this.$f = !0, this.Mp()), this.$f) {
				const i = this._p(t);
				this.mp(i, this.pp.Ep);
			}
		}
		cp(t, i) {
			const n = Math.abs(i._t - t._t), s = Math.abs(i.ut - t.ut);
			return {
				Tp: n,
				Rp: s,
				up: n + s
			};
		}
		Ap(t) {
			let i = Rn(t.changedTouches, u(this.ep));
			if (null === i && 0 === t.touches.length && (i = t.changedTouches[0]), null === i) return;
			this.ep = null, this.sp = Tn(t), this.Sp(), this.Hf = null, this.Xf && (this.Xf(), this.Xf = null);
			const n = this._p(t, i);
			if (this.dp(n, this.pp.Lp), ++this.Lf, this.zf && this.Lf > 1) {
				const { up: t } = this.cp(kn(i), this.Of);
				t < 30 && !this.jf && this.dp(n, this.pp.fp), this.vp();
			} else this.jf || (this.dp(n, this.pp.zp), this.pp.zp && Pn(t));
			0 === this.Lf && Pn(t), 0 === t.touches.length && this.Ff && (this.Ff = !1, Pn(t));
		}
		ap(t) {
			if (0 !== t.button) return;
			const i = this._p(t);
			if (this.Wf = null, this.np = !1, this.Gf && (this.Gf(), this.Gf = null), Mn()) this.gp.ownerDocument.documentElement.removeEventListener("mouseleave", this.hp);
			if (!this.op(t)) if (this.mp(i, this.pp.Op), ++this.Bf, this.Ef && this.Bf > 1) {
				const { up: n } = this.cp(kn(t), this.Af);
				n < 5 && !this.$f && this.mp(i, this.pp.wp), this.Mp();
			} else this.$f || this.mp(i, this.pp.Np);
		}
		Sp() {
			null !== this.Nf && (clearTimeout(this.Nf), this.Nf = null);
		}
		Fp(t) {
			if (null !== this.ep) return;
			const i = t.changedTouches[0];
			this.ep = i.identifier, this.sp = Tn(t);
			const n = this.gp.ownerDocument.documentElement;
			this.jf = !1, this.Uf = !1, this.ip = !1, this.Hf = kn(i), this.Xf && (this.Xf(), this.Xf = null);
			{
				const i = this.kp.bind(this), s = this.Ap.bind(this);
				this.Xf = () => {
					n.removeEventListener("touchmove", i), n.removeEventListener("touchend", s);
				}, n.addEventListener("touchmove", i, { passive: !1 }), n.addEventListener("touchend", s, { passive: !1 }), this.Sp(), this.Nf = setTimeout(this.Wp.bind(this, t), 240);
			}
			const s = this._p(t, i);
			this.dp(s, this.pp.Hp), this.zf || (this.Lf = 0, this.zf = setTimeout(this.vp.bind(this), 500), this.Of = kn(i));
		}
		Up(t) {
			if (0 !== t.button) return;
			const i = this.gp.ownerDocument.documentElement;
			Mn() && i.addEventListener("mouseleave", this.hp), this.$f = !1, this.Wf = kn(t), this.Gf && (this.Gf(), this.Gf = null);
			{
				const t = this.Bp.bind(this), n = this.ap.bind(this);
				this.Gf = () => {
					i.removeEventListener("mousemove", t), i.removeEventListener("mouseup", n);
				}, i.addEventListener("mousemove", t), i.addEventListener("mouseup", n);
			}
			if (this.np = !0, this.op(t)) return;
			const n = this._p(t);
			this.mp(n, this.pp.$p), this.Ef || (this.Bf = 0, this.Ef = setTimeout(this.Mp.bind(this), 500), this.Af = kn(t));
		}
		bp() {
			this.gp.addEventListener("mouseenter", this.xp.bind(this)), this.gp.addEventListener("touchcancel", this.Sp.bind(this));
			{
				const t = this.gp.ownerDocument, i = (t) => {
					this.pp.jp && (t.composed && this.gp.contains(t.composedPath()[0]) || t.target && this.gp.contains(t.target) || this.pp.jp());
				};
				this.Yf = () => {
					t.removeEventListener("touchstart", i);
				}, this.qf = () => {
					t.removeEventListener("mousedown", i);
				}, t.addEventListener("mousedown", i), t.addEventListener("touchstart", i, { passive: !0 });
			}
			gn() && (this.Kf = () => {
				this.gp.removeEventListener("dblclick", this.lp);
			}, this.gp.addEventListener("dblclick", this.lp)), this.gp.addEventListener("mouseleave", this.qp.bind(this)), this.gp.addEventListener("touchstart", this.Fp.bind(this), { passive: !0 }), xn(this.gp), this.gp.addEventListener("mousedown", this.Up.bind(this)), this.Yp(), this.gp.addEventListener("touchmove", () => {}, { passive: !1 });
		}
		Yp() {
			void 0 === this.pp.Kp && void 0 === this.pp.Zp && void 0 === this.pp.Gp || (this.gp.addEventListener("touchstart", (t) => this.Xp(t.touches), { passive: !0 }), this.gp.addEventListener("touchmove", (t) => {
				if (2 === t.touches.length && null !== this.Jf && void 0 !== this.pp.Zp) {
					const i = yn(t.touches[0], t.touches[1]) / this.Qf;
					this.pp.Zp(this.Jf, i), Pn(t);
				}
			}, { passive: !1 }), this.gp.addEventListener("touchend", (t) => {
				this.Xp(t.touches);
			}));
		}
		Xp(t) {
			1 === t.length && (this.tp = !1), 2 !== t.length || this.tp || this.Ff ? this.Jp() : this.Qp(t);
		}
		Qp(t) {
			const i = this.gp.getBoundingClientRect() || {
				left: 0,
				top: 0
			};
			this.Jf = {
				_t: (t[0].clientX - i.left + (t[1].clientX - i.left)) / 2,
				ut: (t[0].clientY - i.top + (t[1].clientY - i.top)) / 2
			}, this.Qf = yn(t[0], t[1]), void 0 !== this.pp.Kp && this.pp.Kp(), this.Sp();
		}
		Jp() {
			null !== this.Jf && (this.Jf = null, void 0 !== this.pp.Gp && this.pp.Gp());
		}
		qp(t) {
			if (this.Zf && this.Zf(), this.op(t)) return;
			if (!this.rp) return;
			const i = this._p(t);
			this.mp(i, this.pp.tv), this.rp = !gn();
		}
		Wp(t) {
			const i = Rn(t.touches, u(this.ep));
			if (null === i) return;
			const n = this._p(t, i);
			this.dp(n, this.pp.iv), this.jf = !0, this.Ff = !0;
		}
		op(t) {
			return t.sourceCapabilities && void 0 !== t.sourceCapabilities.firesTouchEvents ? t.sourceCapabilities.firesTouchEvents : Tn(t) < this.sp + 500;
		}
		dp(t, i) {
			i && i.call(this.pp, t);
		}
		mp(t, i) {
			i && i.call(this.pp, t);
		}
		_p(t, i) {
			const n = i || t, s = this.gp.getBoundingClientRect() || {
				left: 0,
				top: 0
			};
			return {
				clientX: n.clientX,
				clientY: n.clientY,
				pageX: n.pageX,
				pageY: n.pageY,
				screenX: n.screenX,
				screenY: n.screenY,
				localX: n.clientX - s.left,
				localY: n.clientY - s.top,
				ctrlKey: t.ctrlKey,
				altKey: t.altKey,
				shiftKey: t.shiftKey,
				metaKey: t.metaKey,
				nv: !t.type.startsWith("mouse") && "contextmenu" !== t.type && "click" !== t.type,
				sv: t.type,
				ev: n.target,
				Su: t.view,
				rv: () => {
					"touchstart" !== t.type && Pn(t);
				}
			};
		}
	};
	function yn(t, i) {
		const n = t.clientX - i.clientX, s = t.clientY - i.clientY;
		return Math.sqrt(n * n + s * s);
	}
	function Pn(t) {
		t.cancelable && t.preventDefault();
	}
	function kn(t) {
		return {
			_t: t.pageX,
			ut: t.pageY
		};
	}
	function Tn(t) {
		return t.timeStamp || performance.now();
	}
	function Rn(t, i) {
		for (let n = 0; n < t.length; ++n) if (t[n].identifier === i) return t[n];
		return null;
	}
	var Dn = class {
		constructor(t, i, n) {
			this.hv = null, this.av = null, this.lv = !0, this.ov = null, this._v = t, this.uv = t.cv()[i], this.dv = t.cv()[n], this.fv = document.createElement("tr"), this.fv.style.height = "1px", this.pv = document.createElement("td"), this.pv.style.position = "relative", this.pv.style.padding = "0", this.pv.style.margin = "0", this.pv.setAttribute("colspan", "3"), this.vv(), this.fv.appendChild(this.pv), this.lv = this._v.N().layout.panes.enableResize, this.lv ? this.mv() : (this.hv = null, this.av = null);
		}
		m() {
			null !== this.av && this.av.m();
		}
		wv() {
			return this.fv;
		}
		Mv() {
			return size({
				width: this.uv.Mv().width,
				height: 1
			});
		}
		gv() {
			return size({
				width: this.uv.gv().width,
				height: 1 * window.devicePixelRatio
			});
		}
		bv(t, i, n) {
			const s = this.gv();
			t.fillStyle = this._v.N().layout.panes.separatorColor, t.fillRect(i, n, s.width, s.height);
		}
		Pt() {
			this.vv(), this._v.N().layout.panes.enableResize !== this.lv && (this.lv = this._v.N().layout.panes.enableResize, this.lv ? this.mv() : (null !== this.hv && (this.pv.removeChild(this.hv.Sv), this.pv.removeChild(this.hv.xv), this.hv = null), null !== this.av && (this.av.m(), this.av = null)));
		}
		mv() {
			const t = document.createElement("div"), i = t.style;
			i.position = "fixed", i.display = "none", i.zIndex = "49", i.top = "0", i.left = "0", i.width = "100%", i.height = "100%", i.cursor = "row-resize", this.pv.appendChild(t);
			const n = document.createElement("div"), s = n.style;
			s.position = "absolute", s.zIndex = "50", s.top = "-4px", s.height = "9px", s.width = "100%", s.backgroundColor = "", s.cursor = "row-resize", this.pv.appendChild(n);
			const e = {
				yp: this.Cv.bind(this),
				tv: this.yv.bind(this),
				$p: this.Pv.bind(this),
				Hp: this.Pv.bind(this),
				Ep: this.kv.bind(this),
				Vp: this.kv.bind(this),
				Op: this.Tv.bind(this),
				Lp: this.Tv.bind(this)
			};
			this.av = new Cn(n, e, {
				Dp: () => !1,
				Ip: () => !0
			}), this.hv = {
				xv: n,
				Sv: t
			};
		}
		vv() {
			this.pv.style.backgroundColor = this._v.N().layout.panes.separatorColor;
		}
		Cv(t) {
			null !== this.hv && (this.hv.xv.style.backgroundColor = this._v.N().layout.panes.separatorHoverColor);
		}
		yv(t) {
			null !== this.hv && null === this.ov && (this.hv.xv.style.backgroundColor = "");
		}
		Pv(t) {
			if (null === this.hv) return;
			const i = this.uv.Rv().N_() + this.dv.Rv().N_(), n = i / (this.uv.Mv().height + this.dv.Mv().height), s = 30 * n;
			i <= 2 * s || (this.ov = {
				Dv: t.pageY,
				Iv: this.uv.Rv().N_(),
				Vv: i - s,
				Bv: i,
				Ev: n,
				Av: s
			}, this.hv.Sv.style.display = "block");
		}
		kv(t) {
			const i = this.ov;
			if (null === i) return;
			const n = (t.pageY - i.Dv) * i.Ev, s = si(i.Iv + n, i.Av, i.Vv);
			this.uv.Rv().F_(s), this.dv.Rv().F_(i.Bv - s), this._v.Qt().Ta();
		}
		Tv(t) {
			null !== this.ov && null !== this.hv && (this.ov = null, this.hv.Sv.style.display = "none");
		}
	};
	function In(t, i) {
		return t.Lv - i.Lv;
	}
	function Vn(t, i, n) {
		const s = (t.Lv - i.Lv) / (t.wt - i.wt);
		return Math.sign(s) * Math.min(Math.abs(s), n);
	}
	var Bn = class {
		constructor(t, i, n, s) {
			this.zv = null, this.Ov = null, this.Nv = null, this.Fv = null, this.Wv = null, this.Hv = 0, this.Uv = 0, this.$v = t, this.jv = i, this.qv = n, this.Ps = s;
		}
		Yv(t, i) {
			if (null !== this.zv) {
				if (this.zv.wt === i) return void (this.zv.Lv = t);
				if (Math.abs(this.zv.Lv - t) < this.Ps) return;
			}
			this.Fv = this.Nv, this.Nv = this.Ov, this.Ov = this.zv, this.zv = {
				wt: i,
				Lv: t
			};
		}
		we(t, i) {
			if (null === this.zv || null === this.Ov) return;
			if (i - this.zv.wt > 50) return;
			let n = 0;
			const s = Vn(this.zv, this.Ov, this.jv), e = In(this.zv, this.Ov), r = [s], h = [e];
			if (n += e, null !== this.Nv) {
				const t = Vn(this.Ov, this.Nv, this.jv);
				if (Math.sign(t) === Math.sign(s)) {
					const i = In(this.Ov, this.Nv);
					if (r.push(t), h.push(i), n += i, null !== this.Fv) {
						const t = Vn(this.Nv, this.Fv, this.jv);
						if (Math.sign(t) === Math.sign(s)) {
							const i = In(this.Nv, this.Fv);
							r.push(t), h.push(i), n += i;
						}
					}
				}
			}
			let a = 0;
			for (let t = 0; t < r.length; ++t) a += h[t] / n * r[t];
			Math.abs(a) < this.$v || (this.Wv = {
				Lv: t,
				wt: i
			}, this.Uv = a, this.Hv = function(t, i) {
				const n = Math.log(i);
				return Math.log(1 * n / -t) / n;
			}(Math.abs(a), this.qv));
		}
		Xc(t) {
			const i = u(this.Wv), n = this.Kv(t);
			return i.Lv + this.Uv * (Math.pow(this.qv, n) - 1) / Math.log(this.qv);
		}
		sr(t) {
			null !== this.Wv && (this.Wv.Lv = this.Wv.Lv - t);
		}
		Gc(t) {
			return null === this.Wv || this.Kv(t) === this.Hv;
		}
		Kv(t) {
			const i = u(this.Wv), n = Math.max(0, t - i.wt);
			return Math.min(n, this.Hv);
		}
	};
	var En = class {
		constructor(t, i) {
			this.Zv = void 0, this.Gv = void 0, this.Xv = void 0, this.vn = !1, this.Jv = t, this.Qv = i, this.tm();
		}
		Pt() {
			this.tm();
		}
		im() {
			this.Zv && this.Jv.removeChild(this.Zv), this.Gv && this.Jv.removeChild(this.Gv), this.Zv = void 0, this.Gv = void 0;
		}
		nm() {
			return this.vn !== this.sm() || this.Xv !== this.rm();
		}
		rm() {
			return this.Qv.Qt().Xi().J(this.Qv.N().layout.textColor) > 160 ? "dark" : "light";
		}
		sm() {
			return this.Qv.N().layout.attributionLogo;
		}
		hm() {
			const t = new URL(location.href);
			return t.hostname ? "&utm_source=" + t.hostname + t.pathname : "";
		}
		tm() {
			this.nm() && (this.im(), this.vn = this.sm(), this.vn && (this.Xv = this.rm(), this.Gv = document.createElement("style"), this.Gv.innerText = "a#tv-attr-logo{--fill:#131722;--stroke:#fff;position:absolute;left:10px;bottom:10px;height:19px;width:35px;margin:0;padding:0;border:0;z-index:3;}a#tv-attr-logo[data-dark]{--fill:#D1D4DC;--stroke:#131722;}", this.Zv = document.createElement("a"), this.Zv.href = `https://www.tradingview.com/?utm_medium=lwc-link&utm_campaign=lwc-chart${this.hm()}&utm_content=lwc-5.3.0`, this.Zv.title = "Charting by TradingView", this.Zv.id = "tv-attr-logo", this.Zv.target = "_blank", this.Zv.innerHTML = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"35\" height=\"19\" fill=\"none\"><g fill-rule=\"evenodd\" clip-path=\"url(#a)\" clip-rule=\"evenodd\"><path fill=\"var(--stroke)\" d=\"M2 0H0v10h6v9h21.4l.5-1.3 6-15 1-2.7H23.7l-.5 1.3-.2.6a5 5 0 0 0-7-.9V0H2Zm20 17h4l5.2-13 .8-2h-7l-1 2.5-.2.5-1.5 3.8-.3.7V17Zm-.8-10a3 3 0 0 0 .7-2.7A3 3 0 1 0 16.8 7h4.4ZM14 7V2H2v6h6v9h4V7h2Z\"/><path fill=\"var(--fill)\" d=\"M14 2H2v6h6v9h6V2Zm12 15h-7l6-15h7l-6 15Zm-7-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z\"/></g><defs><clipPath id=\"a\"><path fill=\"var(--stroke)\" d=\"M0 0h35v19H0z\"/></clipPath></defs></svg>", this.Zv.toggleAttribute("data-dark", "dark" === this.Xv), this.Jv.appendChild(this.Gv), this.Jv.appendChild(this.Zv)));
		}
	};
	function An(t, n) {
		const s = u(t.ownerDocument).createElement("canvas");
		t.appendChild(s);
		const e = bindTo(s, {
			type: "device-pixel-content-box",
			options: { allowResizeObserver: !0 },
			transform: (t, i) => ({
				width: Math.max(t.width, i.width),
				height: Math.max(t.height, i.height)
			})
		});
		return e.resizeCanvasElement(n), e;
	}
	function Ln(t) {
		t.width = 1, t.height = 1, t.getContext("2d")?.clearRect(0, 0, 1, 1);
	}
	function zn(t, i, n, s) {
		t.Yh && t.Yh(i, n, s);
	}
	function On(t, i, n, s) {
		t.st(i, n, s);
	}
	function Nn(t, i, n, s) {
		Fn(t(n, s), i, s);
	}
	function Fn(t, i, n) {
		for (const s of t) {
			const t = s.Tt(n);
			null !== t && i(t);
		}
	}
	function Wn(t, i) {
		return (n) => {
			if (!function(t) {
				return void 0 !== t.Ft;
			}(n)) return [];
			return (n.Ft()?.vl() ?? "") !== i ? [] : n.tl?.(t) ?? [];
		};
	}
	function Hn(t, i, n, s) {
		if (!t.length) return;
		let e = 0;
		const r = t[0].$t(s, !0);
		let h = 1 === i ? n / 2 - (t[0].Hi() - r / 2) : t[0].Hi() - r / 2 - n / 2;
		h = Math.max(0, h);
		for (let r = 1; r < t.length; r++) {
			const a = t[r], l = t[r - 1], o = l.$t(s, !1), _ = a.Hi(), u = l.Hi();
			if (1 === i ? _ > u - o : _ < u + o) {
				const s = u - o * i;
				a.Ui(s);
				const r = s - i * o / 2;
				if ((1 === i ? r < 0 : r > n) && h > 0) {
					const s = 1 === i ? -1 - r : r - n, a = Math.min(s, h);
					for (let n = e; n < t.length; n++) t[n].Ui(t[n].Hi() + i * a);
					h -= a;
				}
			} else e = r, h = 1 === i ? u - o - _ : _ - (u + o);
		}
	}
	var Un = class {
		constructor(i, n, s, e) {
			this.Ki = null, this.am = null, this.lm = !1, this.om = new rt(200), this._m = null, this.um = 0, this.dm = !1, this.fm = () => {
				this.dm || this.yt.pm().Qt().wr();
			}, this.vm = () => {
				this.dm || this.yt.pm().Qt().wr();
			}, this.yt = i, this.yn = n, this.To = n.layout, this.Cd = s, this.wm = "left" === e, this.Mm = Wn("normal", e), this.gm = Wn("top", e), this.bm = Wn("bottom", e), this.pv = document.createElement("div"), this.pv.style.height = "100%", this.pv.style.overflow = "hidden", this.pv.style.width = "25px", this.pv.style.left = "0", this.pv.style.position = "relative", this.Sm = An(this.pv, size({
				width: 16,
				height: 16
			})), this.Sm.subscribeSuggestedBitmapSizeChanged(this.fm);
			const r = this.Sm.canvasElement;
			r.style.position = "absolute", r.style.zIndex = "1", r.style.left = "0", r.style.top = "0", this.xm = An(this.pv, size({
				width: 16,
				height: 16
			})), this.xm.subscribeSuggestedBitmapSizeChanged(this.vm);
			const h = this.xm.canvasElement;
			h.style.position = "absolute", h.style.zIndex = "2", h.style.left = "0", h.style.top = "0";
			const a = {
				$p: this.Pv.bind(this),
				Hp: this.Pv.bind(this),
				Ep: this.kv.bind(this),
				Vp: this.kv.bind(this),
				jp: this.Cm.bind(this),
				Op: this.Tv.bind(this),
				Lp: this.Tv.bind(this),
				wp: this.ym.bind(this),
				fp: this.ym.bind(this),
				yp: this.Pm.bind(this),
				tv: this.yv.bind(this)
			};
			this.av = new Cn(this.xm.canvasElement, a, {
				Dp: () => !this.yn.handleScroll.vertTouchDrag,
				Ip: () => !0
			});
		}
		m() {
			this.av.m(), this.xm.unsubscribeSuggestedBitmapSizeChanged(this.vm), Ln(this.xm.canvasElement), this.xm.dispose(), this.Sm.unsubscribeSuggestedBitmapSizeChanged(this.fm), Ln(this.Sm.canvasElement), this.Sm.dispose(), null !== this.Ki && this.Ki.o_().u(this), this.Ki = null;
		}
		wv() {
			return this.pv;
		}
		P() {
			return this.To.fontSize;
		}
		km() {
			const t = this.Cd.N();
			return this._m !== t.k && (this.om.Os(), this._m = t.k), t;
		}
		Tm() {
			if (null === this.Ki) return 0;
			let t = 0;
			const i = this.km(), n = u(this.Sm.canvasElement.getContext("2d", { colorSpace: this.yt.pm().N().layout.colorSpace }));
			n.save();
			const s = this.Ki.Ll();
			n.font = this.Rm(), s.length > 0 && (t = Math.max(this.om.Ii(n, s[0].so), this.om.Ii(n, s[s.length - 1].so)));
			const e = this.Dm();
			for (let i = e.length; i--;) {
				const s = this.om.Ii(n, e[i].ri());
				s > t && (t = s);
			}
			const r = this.Ki.Lt();
			if (null !== r && null !== this.am && 2 !== (h = this.yn.crosshair).mode && h.horzLine.visible && h.horzLine.labelVisible) {
				const i = this.Ki.Tn(1, r), s = this.Ki.Tn(this.am.height - 2, r);
				t = Math.max(t, this.om.Ii(n, this.Ki.Ji(Math.floor(Math.min(i, s)) + .11111111111111, r)), this.om.Ii(n, this.Ki.Ji(Math.ceil(Math.max(i, s)) - .11111111111111, r)));
			}
			var h;
			n.restore();
			const a = t || 34;
			return Sn(Math.ceil(i.S + i.C + i.V + i.B + 5 + a));
		}
		Im(t) {
			null !== this.am && equalSizes(this.am, t) || (this.am = t, this.dm = !0, this.Sm.resizeCanvasElement(t), this.xm.resizeCanvasElement(t), this.dm = !1, this.pv.style.width = `${t.width}px`, this.pv.style.height = `${t.height}px`);
		}
		Vm() {
			return u(this.am).width;
		}
		un(t) {
			this.Ki !== t && (null !== this.Ki && this.Ki.o_().u(this), this.Ki = t, t.o_().i(this.mo.bind(this), this));
		}
		Ft() {
			return this.Ki;
		}
		Os() {
			const t = this.yt.Rv();
			this.yt.pm().Qt().hu(t, u(this.Ft()));
		}
		Bm(t) {
			if (null === this.am) return;
			const i = { colorSpace: this.yt.pm().N().layout.colorSpace };
			if (1 !== t) {
				this.Em(), this.Sm.applySuggestedBitmapSize();
				const t = tryCreateCanvasRenderingTarget2D(this.Sm, i);
				null !== t && (t.useBitmapCoordinateSpace((t) => {
					this.Am(t), this.Lm(t);
				}), this.yt.zm(t, this.bm), this.Om(t), this.yt.zm(t, this.Mm), this.Nm(t));
			}
			this.xm.applySuggestedBitmapSize();
			const n = tryCreateCanvasRenderingTarget2D(this.xm, i);
			null !== n && (n.useBitmapCoordinateSpace(({ context: t, bitmapSize: i }) => {
				t.clearRect(0, 0, i.width, i.height);
			}), this.Fm(n), this.yt.zm(n, this.gm));
		}
		gv() {
			return this.Sm.bitmapSize;
		}
		bv(t, i, n, s) {
			const e = this.gv();
			if (e.width > 0 && e.height > 0 && (t.drawImage(this.Sm.canvasElement, i, n), s)) {
				const s = this.xm.canvasElement;
				t.drawImage(s, i, n);
			}
		}
		Pt() {
			this.Ki?.Ll();
		}
		Pv(t) {
			if (null === this.Ki || this.Ki.Gi() || !this.yn.handleScale.axisPressedMouseMove.price) return;
			const i = this.yt.pm().Qt(), n = this.yt.Rv();
			this.lm = !0, i.J_(n, this.Ki, t.localY);
		}
		kv(t) {
			if (null === this.Ki || !this.yn.handleScale.axisPressedMouseMove.price) return;
			const i = this.yt.pm().Qt(), n = this.yt.Rv(), s = this.Ki;
			i.Q_(n, s, t.localY);
		}
		Cm() {
			if (null === this.Ki || !this.yn.handleScale.axisPressedMouseMove.price) return;
			const t = this.yt.pm().Qt(), i = this.yt.Rv(), n = this.Ki;
			this.lm && (this.lm = !1, t.tu(i, n));
		}
		Tv(t) {
			if (null === this.Ki || !this.yn.handleScale.axisPressedMouseMove.price) return;
			const i = this.yt.pm().Qt(), n = this.yt.Rv();
			this.lm = !1, i.tu(n, this.Ki);
		}
		ym(t) {
			this.yn.handleScale.axisDoubleClickReset.price && this.Os();
		}
		Pm(t) {
			if (null === this.Ki) return;
			!this.yt.pm().Qt().N().handleScale.axisPressedMouseMove.price || this.Ki.qe() || this.Ki.Oo() || this.Wm(1);
		}
		yv(t) {
			this.Wm(0);
		}
		Dm() {
			const t = [], i = null === this.Ki ? void 0 : this.Ki;
			return ((n) => {
				for (let s = 0; s < n.length; ++s) {
					const e = n[s].qn(this.yt.Rv(), i);
					for (let i = 0; i < e.length; i++) t.push(e[i]);
				}
			})(this.yt.Rv().Dt()), t;
		}
		Am({ context: t, bitmapSize: i }) {
			const { width: n, height: s } = i, e = this.yt.Rv().Qt(), r = e.$(), h = e.cf();
			r === h ? z(t, 0, 0, n, s, r) : F(t, 0, 0, n, s, r, h);
		}
		Lm({ context: t, bitmapSize: i, horizontalPixelRatio: n }) {
			if (null === this.am || null === this.Ki || !this.Ki.N().borderVisible) return;
			t.fillStyle = this.Ki.N().borderColor;
			const s = Math.max(1, Math.floor(this.km().S * n));
			let e;
			e = this.wm ? i.width - s : 0, t.fillRect(e, 0, s, i.height);
		}
		Om(t) {
			if (null === this.am || null === this.Ki) return;
			const i = this.Ki.Ll(), n = this.Ki.N(), s = this.km(), e = this.wm ? this.am.width - s.C : 0;
			n.borderVisible && n.ticksVisible && t.useBitmapCoordinateSpace(({ context: t, horizontalPixelRatio: r, verticalPixelRatio: h }) => {
				t.fillStyle = n.borderColor;
				const a = Math.max(1, Math.floor(h)), l = Math.floor(.5 * h), o = Math.round(s.C * r);
				t.beginPath();
				for (const n of i) t.rect(Math.floor(e * r), Math.round(n.Il * h) - l, o, a);
				t.fill();
			}), t.useMediaCoordinateSpace(({ context: t }) => {
				t.font = this.Rm(), t.fillStyle = n.textColor ?? this.To.textColor, t.textAlign = this.wm ? "right" : "left", t.textBaseline = "middle";
				const r = this.wm ? Math.round(e - s.V) : Math.round(e + s.C + s.V), h = i.map((i) => this.om.Di(t, i.so));
				for (let n = i.length; n--;) {
					const s = i[n];
					t.fillText(s.so, r, s.Il + h[n]);
				}
			});
		}
		Em() {
			if (null === this.am || null === this.Ki) return;
			let t = this.am.height / 2;
			const i = [], n = this.Ki.Dt().slice(), s = this.yt.Rv(), e = this.km();
			this.Ki === s.Gs() && this.yt.Rv().Dt().forEach((t) => {
				s.Zs(t) && n.push(t);
			});
			const r = this.Ki.Pl()[0], h = this.Ki;
			n.forEach((n) => {
				const e = n.qn(s, h);
				e.forEach((t) => {
					t.$i() && null === t.Wi() && (t.Ui(null), i.push(t));
				}), r === n && e.length > 0 && (t = e[0].Ei());
			});
			this.Ki.N().alignLabels && this.Hm(i, e, t);
		}
		Hm(t, i, n) {
			if (null === this.am) return;
			const s = t.filter((t) => t.Ei() <= n), e = t.filter((t) => t.Ei() > n);
			s.sort((t, i) => i.Ei() - t.Ei()), s.length && e.length && e.push(s[0]), e.sort((t, i) => t.Ei() - i.Ei());
			for (const n of t) {
				const t = Math.floor(n.$t(i) / 2), s = n.Ei();
				s > -t && s < t && n.Ui(t), s > this.am.height - t && s < this.am.height + t && n.Ui(this.am.height - t);
			}
			Hn(s, 1, this.am.height, i), Hn(e, -1, this.am.height, i);
		}
		Nm(t) {
			if (null === this.am) return;
			const i = this.Dm(), n = this.km(), s = this.wm ? "right" : "left";
			i.forEach((i) => {
				if (i.ji()) i.Tt(u(this.Ki)).st(t, n, this.om, s);
			});
		}
		Fm(t) {
			if (null === this.am || null === this.Ki) return;
			const i = this.yt.pm().Qt(), n = [], s = this.yt.Rv(), e = i.Ad().qn(s, this.Ki);
			e.length && n.push(e);
			const r = this.km(), h = this.wm ? "right" : "left";
			n.forEach((i) => {
				i.forEach((i) => {
					i.Tt(u(this.Ki)).st(t, r, this.om, h);
				});
			});
		}
		Wm(t) {
			this.pv.style.cursor = 1 === t ? "ns-resize" : "default";
		}
		mo() {
			const t = this.Tm();
			this.um < t && this.yt.pm().Qt().Ta(), this.um = t;
		}
		Rm() {
			return x(this.To.fontSize, this.To.fontFamily);
		}
	};
	function $n(t, i) {
		return t.Ja?.(i) ?? [];
	}
	function jn(t, i) {
		return t.jn?.(i) ?? [];
	}
	function qn(t, i) {
		return t.cn?.(i) ?? [];
	}
	function Yn(t, i) {
		return t.Ya?.(i) ?? [];
	}
	var Kn = class Kn {
		constructor(i, n) {
			this.am = size({
				width: 0,
				height: 0
			}), this.Um = null, this.$m = null, this.jm = null, this.qm = null, this.Ym = !1, this.Km = new d(), this.Zm = new d(), this.Gm = 0, this.Xm = !1, this.Jm = null, this.Qm = !1, this.tw = null, this.iw = null, this.dm = !1, this.fm = () => {
				this.dm || null === this.nw || this.sn().wr();
			}, this.vm = () => {
				this.dm || null === this.nw || this.sn().wr();
			}, this.Qv = i, this.nw = n, this.nw.vu().i(this.sw.bind(this), this, !0), this.ew = document.createElement("td"), this.ew.style.padding = "0", this.ew.style.position = "relative";
			const s = document.createElement("div");
			s.style.width = "100%", s.style.height = "100%", s.style.position = "relative", s.style.overflow = "hidden", this.rw = document.createElement("td"), this.rw.style.padding = "0", this.hw = document.createElement("td"), this.hw.style.padding = "0", this.ew.appendChild(s), this.Sm = An(s, size({
				width: 16,
				height: 16
			})), this.Sm.subscribeSuggestedBitmapSizeChanged(this.fm);
			const e = this.Sm.canvasElement;
			e.style.position = "absolute", e.style.zIndex = "1", e.style.left = "0", e.style.top = "0", this.xm = An(s, size({
				width: 16,
				height: 16
			})), this.xm.subscribeSuggestedBitmapSizeChanged(this.vm);
			const r = this.xm.canvasElement;
			r.style.position = "absolute", r.style.zIndex = "2", r.style.left = "0", r.style.top = "0", this.fv = document.createElement("tr"), this.fv.appendChild(this.rw), this.fv.appendChild(this.ew), this.fv.appendChild(this.hw), this.aw(), this.av = new Cn(this.xm.canvasElement, this, {
				Dp: () => null === this.Jm && !this.Qv.N().handleScroll.vertTouchDrag,
				Ip: () => null === this.Jm && !this.Qv.N().handleScroll.horzTouchDrag
			});
		}
		m() {
			null !== this.Um && this.Um.m(), null !== this.$m && this.$m.m(), this.jm = null, this.xm.unsubscribeSuggestedBitmapSizeChanged(this.vm), Ln(this.xm.canvasElement), this.xm.dispose(), this.Sm.unsubscribeSuggestedBitmapSizeChanged(this.fm), Ln(this.Sm.canvasElement), this.Sm.dispose(), null !== this.nw && (this.nw.vu().u(this), this.nw.m()), this.av.m();
		}
		Rv() {
			return u(this.nw);
		}
		lw(t) {
			null !== this.nw && this.nw.vu().u(this), this.nw = t, null !== this.nw && this.nw.vu().i(Kn.prototype.sw.bind(this), this, !0), this.aw(), this.Qv.cv().indexOf(this) === this.Qv.cv().length - 1 ? (this.jm = this.jm ?? new En(this.ew, this.Qv), this.jm.Pt()) : (this.jm?.im(), this.jm = null);
		}
		pm() {
			return this.Qv;
		}
		wv() {
			return this.fv;
		}
		aw() {
			if (null !== this.nw && (this.ow(), 0 !== this.sn().Jn().length)) {
				if (null !== this.Um) {
					const t = this.nw.G_();
					this.Um.un(u(t));
				}
				if (null !== this.$m) {
					const t = this.nw.X_();
					this.$m.un(u(t));
				}
			}
		}
		_w() {
			null !== this.Um && this.Um.Pt(), null !== this.$m && this.$m.Pt();
		}
		N_() {
			return null !== this.nw ? this.nw.N_() : 0;
		}
		F_(t) {
			this.nw && this.nw.F_(t);
		}
		yp(t) {
			if (!this.nw) return;
			this.uw();
			const i = t.localX, n = t.localY;
			this.cw(i, n, t);
		}
		$p(t) {
			this.uw(), this.dw(), this.cw(t.localX, t.localY, t);
		}
		Pp(t) {
			if (!this.nw) return;
			this.uw();
			const i = t.localX, n = t.localY;
			this.cw(i, n, t);
		}
		Np(t) {
			null !== this.nw && (this.uw(), this.cw(t.localX, t.localY, t), this.fw(t));
		}
		wp(t) {
			null !== this.nw && this.pw(this.Zm, t);
		}
		fp(t) {
			this.wp(t);
		}
		Ep(t) {
			this.uw(), this.mw(t), this.cw(t.localX, t.localY, t);
		}
		Op(t) {
			null !== this.nw && (this.uw(), this.Xm = !1, this.ww(t));
		}
		zp(t) {
			null !== this.nw && this.fw(t);
		}
		iv(t) {
			if (this.Xm = !0, null === this.Jm) {
				const i = {
					x: t.localX,
					y: t.localY
				};
				this.Mw(i, i, t);
			}
		}
		tv(t) {
			null !== this.nw && (this.uw(), this.nw.Qt().Vd(null), this.gw());
		}
		bw() {
			return this.Km;
		}
		Sw() {
			return this.Zm;
		}
		Kp() {
			this.Gm = 1, this.sn().cs();
		}
		Zp(t, i) {
			if (!this.Qv.N().handleScale.pinch) return;
			const n = 5 * (i - this.Gm);
			this.Gm = i, this.sn().$d(t._t, n);
		}
		Hp(t) {
			this.Xm = !1, this.Qm = null !== this.Jm, this.dw();
			const i = this.sn().Ad();
			null !== this.Jm && i.It() && (this.tw = {
				x: i.ni(),
				y: i.si()
			}, this.Jm = {
				x: t.localX,
				y: t.localY
			});
		}
		Vp(t) {
			if (null === this.nw) return;
			const i = t.localX, n = t.localY;
			if (null !== this.Jm) {
				this.Qm = !1;
				const s = u(this.tw), e = s.x + (i - this.Jm.x), r = s.y + (n - this.Jm.y);
				this.cw(e, r, t);
				return;
			}
			this.mw(t);
		}
		Lp(t) {
			0 === this.pm().N().trackingMode.exitMode && (this.Qm = !0), this.xw(), this.ww(t);
		}
		Qs(t, i) {
			const n = this.nw;
			return null === n ? null : Li(n, t, i);
		}
		Cw(i, n) {
			u("left" === n ? this.Um : this.$m).Im(size({
				width: i,
				height: this.am.height
			}));
		}
		Mv() {
			return this.am;
		}
		Im(t) {
			equalSizes(this.am, t) || (this.am = t, this.dm = !0, this.Sm.resizeCanvasElement(t), this.xm.resizeCanvasElement(t), this.dm = !1, this.ew.style.width = t.width + "px", this.ew.style.height = t.height + "px");
		}
		yw() {
			const t = u(this.nw);
			t.K_(t.G_()), t.K_(t.X_());
			for (const i of t.Pl()) if (t.Zs(i)) {
				const n = i.Ft();
				null !== n && t.K_(n), i.Nn();
			}
			for (const i of t.wu()) i.Nn();
		}
		gv() {
			return this.Sm.bitmapSize;
		}
		bv(t, i, n, s) {
			const e = this.gv();
			if (e.width > 0 && e.height > 0 && (t.drawImage(this.Sm.canvasElement, i, n), s)) {
				const s = this.xm.canvasElement;
				null !== t && t.drawImage(s, i, n);
			}
		}
		Bm(t) {
			if (0 === t) return;
			if (null === this.nw) return;
			t > 1 && this.yw(), null !== this.Um && this.Um.Bm(t), null !== this.$m && this.$m.Bm(t);
			const i = { colorSpace: this.Qv.N().layout.colorSpace };
			if (1 !== t) {
				this.Sm.applySuggestedBitmapSize();
				const t = tryCreateCanvasRenderingTarget2D(this.Sm, i);
				null !== t && (t.useBitmapCoordinateSpace((t) => {
					this.Am(t);
				}), this.nw && (this.Pw(t, $n), this.kw(t), this.Pw(t, jn), this.Pw(t, qn)));
			}
			this.xm.applySuggestedBitmapSize();
			const n = tryCreateCanvasRenderingTarget2D(this.xm, i);
			null !== n && (n.useBitmapCoordinateSpace(({ context: t, bitmapSize: i }) => {
				t.clearRect(0, 0, i.width, i.height);
			}), this.Tw(n), this.Pw(n, Yn), this.Pw(n, qn));
		}
		Rw() {
			return this.Um;
		}
		Dw() {
			return this.$m;
		}
		zm(t, i) {
			this.Pw(t, i);
		}
		sw() {
			null !== this.nw && this.nw.vu().u(this), this.nw = null;
		}
		fw(t) {
			this.pw(this.Km, t);
		}
		pw(t, i) {
			const n = i.localX, s = i.localY;
			t.v() && t.p(this.sn().Et().Vc(n), {
				x: n,
				y: s
			}, i);
		}
		Am({ context: t, bitmapSize: i }) {
			const { width: n, height: s } = i, e = this.sn(), r = e.$(), h = e.cf();
			r === h ? z(t, 0, 0, n, s, h) : F(t, 0, 0, n, s, r, h);
		}
		kw(t) {
			const i = u(this.nw), n = i.mu().Mr().Tt(i);
			null !== n && n.st(t, !1);
		}
		Tw(t) {
			this.Iw(t, jn, On, this.sn().Ad());
		}
		Pw(t, i) {
			const n = u(this.nw), s = i === jn ? this.Vw() : null, e = null === s ? null : this.Bw(s, n), r = n.wu();
			if (null === e || null === s) {
				const s = n.ou();
				this.Ew(t, i, zn, r, s), this.Ew(t, i, On, r, s);
				return;
			}
			const h = n.Dt(), a = (t) => t === s ? e.Xa : void 0;
			this.Ew(t, i, zn, r, h, a), this.Ew(t, i, On, r, h, a), this.Iw(t, i, zn, s, e.Ya), this.Iw(t, i, On, s, e.Ya);
		}
		Ew(t, i, n, s, e, r) {
			for (const e of s) this.Iw(t, i, n, e);
			if (void 0 !== r) for (const s of e) this.Iw(t, i, n, s, r(s));
			else for (const s of e) this.Iw(t, i, n, s);
		}
		Vw() {
			const t = u(this.nw), i = t.Qt().uu()?._u;
			if (!t.Qt().N().hoveredSeriesOnTop || void 0 === i) return null;
			for (const n of t.Dt()) if (n === i) return n;
			return null;
		}
		Bw(t, i) {
			const n = t.Ga?.(i) ?? null;
			return null === n || 0 === n.Ya.length ? null : n;
		}
		Iw(t, i, n, s, e) {
			const r = u(this.nw), h = r.Qt().uu(), a = null !== h && h._u === s, l = null !== h && a && void 0 !== h.gu ? h.gu.ne : void 0, o = (i) => n(i, t, a, l);
			void 0 === e ? Nn(i, o, s, r) : Fn(e, o, r);
		}
		ow() {
			if (null === this.nw) return;
			const t = this.Qv, i = this.nw.G_().N().visible, n = this.nw.X_().N().visible;
			i || null === this.Um || (this.rw.removeChild(this.Um.wv()), this.Um.m(), this.Um = null), n || null === this.$m || (this.hw.removeChild(this.$m.wv()), this.$m.m(), this.$m = null);
			const s = t.Qt().nf();
			i && null === this.Um && (this.Um = new Un(this, t.N(), s, "left"), this.rw.appendChild(this.Um.wv())), n && null === this.$m && (this.$m = new Un(this, t.N(), s, "right"), this.hw.appendChild(this.$m.wv()));
		}
		Aw(t) {
			return t.nv && this.Xm || null !== this.Jm;
		}
		cw(t, i, n) {
			t = Math.max(0, Math.min(t, this.am.width - 1)), i = Math.max(0, Math.min(i, this.am.height - 1)), this.sn().Xd(t, i, n, u(this.nw));
		}
		gw() {
			this.sn().Qd();
		}
		xw() {
			this.Qm && (this.Jm = null, this.gw());
		}
		Mw(t, i, n) {
			this.Jm = t, this.Qm = !1, this.cw(i.x, i.y, n);
			const s = this.sn().Ad();
			this.tw = {
				x: s.ni(),
				y: s.si()
			};
		}
		sn() {
			return this.Qv.Qt();
		}
		ww(t) {
			if (!this.Ym) return;
			const i = this.sn(), n = this.Rv();
			if (i.su(n, n.kn()), this.qm = null, this.Ym = !1, i.Kd(), null !== this.iw) {
				const t = performance.now(), n = i.Et();
				this.iw.we(n.Oc(), t), this.iw.Gc(t) || i.ps(this.iw);
			}
		}
		uw() {
			this.Jm = null;
		}
		dw() {
			if (!this.nw) return;
			if (this.sn().cs(), document.activeElement !== document.body && document.activeElement !== document.documentElement) u(document.activeElement).blur();
			else {
				const t = document.getSelection();
				null !== t && t.removeAllRanges();
			}
			!this.nw.kn().Gi() && this.sn().Et().Gi();
		}
		mw(t) {
			if (null === this.nw) return;
			const i = this.sn(), n = i.Et();
			if (n.Gi()) return;
			const s = this.Qv.N(), e = s.handleScroll, r = s.kineticScroll;
			if ((!e.pressedMouseMove || t.nv) && (!e.horzTouchDrag && !e.vertTouchDrag || !t.nv)) return;
			const h = this.nw.kn(), a = performance.now();
			if (null !== this.qm || this.Aw(t) || (this.qm = {
				x: t.clientX,
				y: t.clientY,
				Rf: a,
				Lw: t.localX,
				zw: t.localY
			}), null !== this.qm && !this.Ym && (this.qm.x !== t.clientX || this.qm.y !== t.clientY)) {
				if (t.nv && r.touch || !t.nv && r.mouse) {
					const t = n.wl();
					this.iw = new Bn(.2 / t, 7 / t, .997, 15 / t), this.iw.Yv(n.Nc(), this.qm.Rf);
				} else this.iw = null;
				h.Gi() || i.iu(this.nw, h, t.localY), i.qd(t.localX), this.Ym = !0;
			}
			this.Ym && (h.Gi() || i.nu(this.nw, h, t.localY), i.Yd(t.localX), null !== this.iw && this.iw.Yv(n.Nc(), a));
		}
	};
	var Zn = class {
		constructor(i, n, s, e, r) {
			this.xt = !0, this.am = size({
				width: 0,
				height: 0
			}), this.fm = () => this.Bm(3), this.wm = "left" === i, this.Cd = s.nf, this.yn = n, this.Ow = e, this.Nw = r, this.pv = document.createElement("div"), this.pv.style.width = "25px", this.pv.style.height = "100%", this.pv.style.overflow = "hidden", this.Sm = An(this.pv, size({
				width: 16,
				height: 16
			})), this.Sm.subscribeSuggestedBitmapSizeChanged(this.fm);
		}
		m() {
			this.Sm.unsubscribeSuggestedBitmapSizeChanged(this.fm), Ln(this.Sm.canvasElement), this.Sm.dispose();
		}
		wv() {
			return this.pv;
		}
		Mv() {
			return this.am;
		}
		Im(t) {
			equalSizes(this.am, t) || (this.am = t, this.Sm.resizeCanvasElement(t), this.pv.style.width = `${t.width}px`, this.pv.style.height = `${t.height}px`, this.xt = !0);
		}
		Bm(t) {
			if (t < 3 && !this.xt) return;
			if (0 === this.am.width || 0 === this.am.height) return;
			this.xt = !1, this.Sm.applySuggestedBitmapSize();
			const i = tryCreateCanvasRenderingTarget2D(this.Sm, { colorSpace: this.yn.layout.colorSpace });
			null !== i && i.useBitmapCoordinateSpace((t) => {
				this.Am(t), this.Lm(t);
			});
		}
		gv() {
			return this.Sm.bitmapSize;
		}
		bv(t, i, n) {
			const s = this.gv();
			s.width > 0 && s.height > 0 && t.drawImage(this.Sm.canvasElement, i, n);
		}
		Lm({ context: t, bitmapSize: i, horizontalPixelRatio: n, verticalPixelRatio: s }) {
			if (!this.Ow()) return;
			t.fillStyle = this.yn.timeScale.borderColor;
			const e = Math.floor(this.Cd.N().S * n), r = Math.floor(this.Cd.N().S * s), h = this.wm ? i.width - e : 0;
			t.fillRect(h, 0, e, r);
		}
		Am({ context: t, bitmapSize: i }) {
			z(t, 0, 0, i.width, i.height, this.Nw());
		}
	};
	function Gn(t) {
		return (i) => i.il?.(t) ?? [];
	}
	const Xn = Gn("normal");
	const Jn = Gn("top");
	const Qn = Gn("bottom");
	var ts = class {
		constructor(i, n) {
			this.Fw = null, this.Ww = null, this.M = null, this.Hw = !1, this.am = size({
				width: 0,
				height: 0
			}), this.Uw = new d(), this.om = new rt(5), this.dm = !1, this.fm = () => {
				this.dm || this.Qv.Qt().wr();
			}, this.vm = () => {
				this.dm || this.Qv.Qt().wr();
			}, this.Qv = i, this.yu = n, this.yn = i.N().layout, this.Zv = document.createElement("tr"), this.$w = document.createElement("td"), this.$w.style.padding = "0", this.jw = document.createElement("td"), this.jw.style.padding = "0", this.pv = document.createElement("td"), this.pv.style.height = "25px", this.pv.style.padding = "0", this.qw = document.createElement("div"), this.qw.style.width = "100%", this.qw.style.height = "100%", this.qw.style.position = "relative", this.qw.style.overflow = "hidden", this.pv.appendChild(this.qw), this.Sm = An(this.qw, size({
				width: 16,
				height: 16
			})), this.Sm.subscribeSuggestedBitmapSizeChanged(this.fm);
			const s = this.Sm.canvasElement;
			s.style.position = "absolute", s.style.zIndex = "1", s.style.left = "0", s.style.top = "0", this.xm = An(this.qw, size({
				width: 16,
				height: 16
			})), this.xm.subscribeSuggestedBitmapSizeChanged(this.vm);
			const e = this.xm.canvasElement;
			e.style.position = "absolute", e.style.zIndex = "2", e.style.left = "0", e.style.top = "0", this.Zv.appendChild(this.$w), this.Zv.appendChild(this.pv), this.Zv.appendChild(this.jw), this.Yw(), this.Qv.Qt().O_().i(this.Yw.bind(this), this), this.av = new Cn(this.xm.canvasElement, this, {
				Dp: () => !0,
				Ip: () => !this.Qv.N().handleScroll.horzTouchDrag
			});
		}
		m() {
			this.av.m(), null !== this.Fw && this.Fw.m(), null !== this.Ww && this.Ww.m(), this.xm.unsubscribeSuggestedBitmapSizeChanged(this.vm), Ln(this.xm.canvasElement), this.xm.dispose(), this.Sm.unsubscribeSuggestedBitmapSizeChanged(this.fm), Ln(this.Sm.canvasElement), this.Sm.dispose();
		}
		wv() {
			return this.Zv;
		}
		Kw() {
			return this.Fw;
		}
		Zw() {
			return this.Ww;
		}
		$p(t) {
			if (this.Hw) return;
			this.Hw = !0;
			const i = this.Qv.Qt();
			!i.Et().Gi() && this.Qv.N().handleScale.axisPressedMouseMove.time && i.Ud(t.localX);
		}
		Hp(t) {
			this.$p(t);
		}
		jp() {
			const t = this.Qv.Qt();
			!t.Et().Gi() && this.Hw && (this.Hw = !1, this.Qv.N().handleScale.axisPressedMouseMove.time && t.Gd());
		}
		Ep(t) {
			const i = this.Qv.Qt();
			!i.Et().Gi() && this.Qv.N().handleScale.axisPressedMouseMove.time && i.Zd(t.localX);
		}
		Vp(t) {
			this.Ep(t);
		}
		Op() {
			this.Hw = !1;
			const t = this.Qv.Qt();
			t.Et().Gi() && !this.Qv.N().handleScale.axisPressedMouseMove.time || t.Gd();
		}
		Lp() {
			this.Op();
		}
		wp() {
			this.Qv.N().handleScale.axisDoubleClickReset.time && this.Qv.Qt().ws();
		}
		fp() {
			this.wp();
		}
		yp() {
			this.Qv.Qt().N().handleScale.axisPressedMouseMove.time && this.Wm(1);
		}
		tv() {
			this.Wm(0);
		}
		Mv() {
			return this.am;
		}
		Gw() {
			return this.Uw;
		}
		Xw(i, s, e) {
			equalSizes(this.am, i) || (this.am = i, this.dm = !0, this.Sm.resizeCanvasElement(i), this.xm.resizeCanvasElement(i), this.dm = !1, this.pv.style.width = `${i.width}px`, this.pv.style.height = `${i.height}px`, this.Uw.p(i)), null !== this.Fw && this.Fw.Im(size({
				width: s,
				height: i.height
			})), null !== this.Ww && this.Ww.Im(size({
				width: e,
				height: i.height
			}));
		}
		Jw() {
			const t = this.Qw();
			return Math.ceil(t.S + t.C + t.P + t.A + t.I + t.tM);
		}
		Pt() {
			this.Qv.Qt().Et().Ll();
		}
		gv() {
			return this.Sm.bitmapSize;
		}
		bv(t, i, n, s) {
			const e = this.gv();
			if (e.width > 0 && e.height > 0 && (t.drawImage(this.Sm.canvasElement, i, n), s)) {
				const s = this.xm.canvasElement;
				t.drawImage(s, i, n);
			}
		}
		Bm(t) {
			if (0 === t) return;
			const i = { colorSpace: this.yn.colorSpace };
			if (1 !== t) {
				this.Sm.applySuggestedBitmapSize();
				const n = tryCreateCanvasRenderingTarget2D(this.Sm, i);
				null !== n && (n.useBitmapCoordinateSpace((t) => {
					this.Am(t), this.Lm(t), this.iM(n, Qn);
				}), this.Om(n), this.iM(n, Xn)), null !== this.Fw && this.Fw.Bm(t), null !== this.Ww && this.Ww.Bm(t);
			}
			this.xm.applySuggestedBitmapSize();
			const n = tryCreateCanvasRenderingTarget2D(this.xm, i);
			null !== n && (n.useBitmapCoordinateSpace(({ context: t, bitmapSize: i }) => {
				t.clearRect(0, 0, i.width, i.height);
			}), this.nM([...this.Qv.Qt().Jn(), this.Qv.Qt().Ad()], n), this.iM(n, Jn));
		}
		iM(t, i) {
			const n = this.Qv.Qt().Jn();
			for (const s of n) Nn(i, (i) => zn(i, t, !1, void 0), s, void 0);
			for (const s of n) Nn(i, (i) => On(i, t, !1, void 0), s, void 0);
		}
		Am({ context: t, bitmapSize: i }) {
			z(t, 0, 0, i.width, i.height, this.Qv.Qt().cf());
		}
		Lm({ context: t, bitmapSize: i, verticalPixelRatio: n }) {
			if (this.Qv.N().timeScale.borderVisible) {
				t.fillStyle = this.sM();
				const s = Math.max(1, Math.floor(this.Qw().S * n));
				t.fillRect(0, 0, i.width, s);
			}
		}
		Om(t) {
			const i = this.Qv.Qt().Et(), n = i.Ll();
			if (!n || 0 === n.length) return;
			const s = this.yu.maxTickMarkWeight(n), e = this.Qw(), r = i.N();
			r.borderVisible && r.ticksVisible && t.useBitmapCoordinateSpace(({ context: t, horizontalPixelRatio: i, verticalPixelRatio: s }) => {
				t.strokeStyle = this.sM(), t.fillStyle = this.sM();
				const r = Math.max(1, Math.floor(i)), h = Math.floor(.5 * i);
				t.beginPath();
				const a = Math.round(e.C * s);
				for (let s = n.length; s--;) {
					const e = Math.round(n[s].coord * i);
					t.rect(e - h, 0, r, a);
				}
				t.fill();
			}), t.useMediaCoordinateSpace(({ context: t }) => {
				const i = e.S + e.C + e.A + e.P / 2;
				t.textAlign = "center", t.textBaseline = "middle", t.fillStyle = this.H(), t.font = this.Rm();
				for (const e of n) if (e.weight < s) {
					const n = e.needAlignCoordinate ? this.eM(t, e.coord, e.label) : e.coord;
					t.fillText(e.label, n, i);
				}
				this.Qv.N().timeScale.allowBoldLabels && (t.font = this.rM());
				for (const e of n) if (e.weight >= s) {
					const n = e.needAlignCoordinate ? this.eM(t, e.coord, e.label) : e.coord;
					t.fillText(e.label, n, i);
				}
			});
		}
		eM(t, i, n) {
			const s = this.om.Ii(t, n), e = s / 2, r = Math.floor(i - e) + .5;
			return r < 0 ? i += Math.abs(0 - r) : r + s > this.am.width && (i -= Math.abs(this.am.width - (r + s))), i;
		}
		nM(t, i) {
			const n = this.Qw();
			for (const s of t) for (const t of s.dn()) t.Tt().st(i, n);
		}
		sM() {
			return this.Qv.N().timeScale.borderColor;
		}
		H() {
			return this.yn.textColor;
		}
		F() {
			return this.yn.fontSize;
		}
		Rm() {
			return x(this.F(), this.yn.fontFamily);
		}
		rM() {
			return x(this.F(), this.yn.fontFamily, "bold");
		}
		Qw() {
			null === this.M && (this.M = {
				S: 1,
				L: NaN,
				A: NaN,
				I: NaN,
				tn: NaN,
				C: 5,
				P: NaN,
				k: "",
				Qi: new rt(),
				tM: 0
			});
			const t = this.M, i = this.Rm();
			if (t.k !== i) {
				const n = this.F();
				t.P = n, t.k = i, t.A = 3 * n / 12, t.I = 3 * n / 12, t.tn = 9 * n / 12, t.L = 0, t.tM = 4 * n / 12, t.Qi.Os();
			}
			return this.M;
		}
		Wm(t) {
			this.pv.style.cursor = 1 === t ? "ew-resize" : "default";
		}
		Yw() {
			const t = this.Qv.Qt(), i = t.N();
			i.leftPriceScale.visible || null === this.Fw || (this.$w.removeChild(this.Fw.wv()), this.Fw.m(), this.Fw = null), i.rightPriceScale.visible || null === this.Ww || (this.jw.removeChild(this.Ww.wv()), this.Ww.m(), this.Ww = null);
			const n = { nf: this.Qv.Qt().nf() }, s = () => i.leftPriceScale.borderVisible && t.Et().N().borderVisible, e = () => t.cf();
			i.leftPriceScale.visible && null === this.Fw && (this.Fw = new Zn("left", i, n, s, e), this.$w.appendChild(this.Fw.wv())), i.rightPriceScale.visible && null === this.Ww && (this.Ww = new Zn("right", i, n, s, e), this.jw.appendChild(this.Ww.wv()));
		}
	};
	const is = !!wn && !(!navigator.userAgentData || !Array.isArray(navigator.userAgentData.brands)) && navigator.userAgentData.brands.some((t) => t.brand.includes("Chromium")) && !!wn && (navigator?.userAgentData?.platform ? "Windows" === navigator.userAgentData.platform : navigator.userAgent.toLowerCase().indexOf("win") >= 0);
	var ns = class {
		constructor(t, i, n) {
			var s;
			this.hM = [], this.aM = [], this.lM = 0, this.lo = 0, this.P_ = 0, this.oM = 0, this._M = 0, this.uM = null, this.cM = !1, this.Km = new d(), this.Zm = new d(), this.bd = new d(), this.dM = null, this.fM = null, this.Jv = t, this.yn = i, this.yu = n, this.Zv = document.createElement("div"), this.Zv.classList.add("tv-lightweight-charts"), this.Zv.style.overflow = "hidden", this.Zv.style.direction = "ltr", this.Zv.style.width = "100%", this.Zv.style.height = "100%", (s = this.Zv).style.userSelect = "none", s.style.webkitUserSelect = "none", s.style.msUserSelect = "none", s.style.MozUserSelect = "none", s.style.webkitTapHighlightColor = "transparent", this.pM = document.createElement("table"), this.pM.setAttribute("cellspacing", "0"), this.Zv.appendChild(this.pM), this.vM = this.mM.bind(this), ss(this.yn) && this.wM(!0), this.sn = new Zi(this.xd.bind(this), this.yn, n), this.Qt().Ld().i(this.MM.bind(this), this), this.gM = new ts(this, this.yu), this.pM.appendChild(this.gM.wv());
			const e = i.autoSize && this.bM();
			let r = this.yn.width, h = this.yn.height;
			if (e || 0 === r || 0 === h) {
				const i = t.getBoundingClientRect();
				r = r || i.width, h = h || i.height;
			}
			this.SM(r, h), this.xM(), t.appendChild(this.Zv), this.CM(), this.sn.Et().td().i(this.sn.Ta.bind(this.sn), this), this.sn.O_().i(this.sn.Ta.bind(this.sn), this);
		}
		Qt() {
			return this.sn;
		}
		N() {
			return this.yn;
		}
		cv() {
			return this.hM;
		}
		yM() {
			return this.gM;
		}
		m() {
			this.wM(!1), 0 !== this.lM && window.cancelAnimationFrame(this.lM), this.sn.Ld().u(this), this.sn.Et().td().u(this), this.sn.O_().u(this), this.sn.m();
			for (const t of this.hM) this.pM.removeChild(t.wv()), t.bw().u(this), t.Sw().u(this), t.m();
			this.hM = [];
			for (const t of this.aM) this.PM(t);
			this.aM = [], u(this.gM).m(), null !== this.Zv.parentElement && this.Zv.parentElement.removeChild(this.Zv), this.bd.m(), this.Km.m(), this.Zm.m(), this.kM();
		}
		SM(i, n, s = !1) {
			if (this.lo === n && this.P_ === i) return;
			const e = function(i) {
				const n = Math.floor(i.width), s = Math.floor(i.height);
				return size({
					width: n - n % 2,
					height: s - s % 2
				});
			}(size({
				width: i,
				height: n
			}));
			this.lo = e.height, this.P_ = e.width;
			const r = this.lo + "px", h = this.P_ + "px";
			if (this.TM() || (u(this.Zv).style.height = r, u(this.Zv).style.width = h), this.pM.style.height = r, this.pM.style.width = h, s) {
				0 !== this.lM && (window.cancelAnimationFrame(this.lM), this.lM = 0), this.cM = !1;
				const t = X.ys();
				null !== this.uM && (t.Ss(this.uM), this.uM = null), this.RM(t, performance.now());
			} else this.sn.Ta();
		}
		Bm(t) {
			void 0 === t && (t = X.ys());
			for (let i = 0; i < this.hM.length; i++) this.hM[i].Bm(t._s(i).rs);
			this.yn.timeScale.visible && this.gM.Bm(t.ls());
		}
		mr(t) {
			const i = ss(this.yn);
			this.sn.mr(t);
			const n = ss(this.yn);
			n !== i && this.wM(n), t.layout?.panes && this.DM(), this.CM(), this.IM(t);
		}
		bw() {
			return this.Km;
		}
		Sw() {
			return this.Zm;
		}
		Ld() {
			return this.bd;
		}
		VM(t = !1) {
			null !== this.uM && (this.RM(this.uM, performance.now()), this.uM = null);
			const i = this.BM(null), n = document.createElement("canvas");
			n.width = i.width, n.height = i.height;
			const s = u(n.getContext("2d"));
			return this.BM(s, t), n;
		}
		EM(t) {
			if ("left" === t && !this.AM()) return 0;
			if ("right" === t && !this.LM()) return 0;
			if (0 === this.hM.length) return 0;
			return u("left" === t ? this.hM[0].Rw() : this.hM[0].Dw()).Vm();
		}
		TM() {
			return this.yn.autoSize && null !== this.dM;
		}
		xv() {
			return this.Zv;
		}
		zM(t) {
			this.fM = t, this.fM ? this.xv().style.setProperty("cursor", t) : this.xv().style.removeProperty("cursor");
		}
		OM() {
			return this.fM;
		}
		NM(t) {
			return _(this.hM[t]).Mv();
		}
		DM() {
			this.aM.forEach((t) => {
				t.Pt();
			});
		}
		IM(t) {
			(void 0 !== t.autoSize || !this.dM || void 0 === t.width && void 0 === t.height) && (t.autoSize && !this.dM && this.bM(), !1 === t.autoSize && null !== this.dM && this.kM(), t.autoSize || void 0 === t.width && void 0 === t.height || this.SM(t.width || this.P_, t.height || this.lo));
		}
		BM(i, n) {
			let s = 0, e = 0;
			const r = this.hM[0], h = (t, s) => {
				let e = 0;
				for (let r = 0; r < this.hM.length; r++) {
					const h = this.hM[r], a = u("left" === t ? h.Rw() : h.Dw()), l = a.gv();
					if (null !== i && a.bv(i, s, e, n), e += l.height, r < this.hM.length - 1) {
						const t = this.aM[r], n = t.gv();
						null !== i && t.bv(i, s, e), e += n.height;
					}
				}
			};
			if (this.AM()) {
				h("left", 0);
				s += u(r.Rw()).gv().width;
			}
			for (let t = 0; t < this.hM.length; t++) {
				const r = this.hM[t], h = r.gv();
				if (null !== i && r.bv(i, s, e, n), e += h.height, t < this.hM.length - 1) {
					const n = this.aM[t], r = n.gv();
					null !== i && n.bv(i, s, e), e += r.height;
				}
			}
			if (s += r.gv().width, this.LM()) {
				h("right", s);
				s += u(r.Dw()).gv().width;
			}
			const a = (t, n, s) => {
				u("left" === t ? this.gM.Kw() : this.gM.Zw()).bv(u(i), n, s);
			};
			if (this.yn.timeScale.visible) {
				const t = this.gM.gv();
				if (null !== i) {
					let s = 0;
					this.AM() && (a("left", s, e), s = u(r.Rw()).gv().width), this.gM.bv(i, s, e, n), s += t.width, this.LM() && a("right", s, e);
				}
				e += t.height;
			}
			return size({
				width: s,
				height: e
			});
		}
		FM() {
			let i = 0, n = 0, s = 0;
			for (const t of this.hM) this.AM() && (n = Math.max(n, u(t.Rw()).Tm(), this.yn.leftPriceScale.minimumWidth)), this.LM() && (s = Math.max(s, u(t.Dw()).Tm(), this.yn.rightPriceScale.minimumWidth)), i += t.N_();
			n = Sn(n), s = Sn(s);
			const e = this.P_, r = this.lo, h = Math.max(e - n - s, 0), a = 1 * this.aM.length, l = this.yn.timeScale.visible;
			let o = l ? Math.max(this.gM.Jw(), this.yn.timeScale.minimumHeight) : 0;
			var _;
			o = (_ = o) + _ % 2;
			const c = a + o, d = r < c ? 0 : r - c, f = d / i;
			let p = 0;
			const v = window.devicePixelRatio || 1;
			for (let i = 0; i < this.hM.length; ++i) {
				const e = this.hM[i];
				e.lw(this.sn.Zn()[i]);
				let r = 0, a = 0;
				a = i === this.hM.length - 1 ? d - p : Math.round(e.N_() * f * v) / v, r = Math.max(a, 2), p += r, e.Im(size({
					width: h,
					height: r
				})), this.AM() && e.Cw(n, "left"), this.LM() && e.Cw(s, "right"), e.Rv() && this.sn.zd(e.Rv(), r);
			}
			this.gM.Xw(size({
				width: l ? h : 0,
				height: o
			}), l ? n : 0, l ? s : 0), this.sn.W_(h), this.oM !== n && (this.oM = n), this._M !== s && (this._M = s);
		}
		wM(t) {
			t ? this.Zv.addEventListener("wheel", this.vM, { passive: !1 }) : this.Zv.removeEventListener("wheel", this.vM);
		}
		WM(t) {
			switch (t.deltaMode) {
				case t.DOM_DELTA_PAGE: return 120;
				case t.DOM_DELTA_LINE: return 32;
			}
			return is ? 1 / window.devicePixelRatio : 1;
		}
		mM(t) {
			if (!(0 !== t.deltaX && this.yn.handleScroll.mouseWheel || 0 !== t.deltaY && this.yn.handleScale.mouseWheel)) return;
			const i = this.WM(t), n = i * t.deltaX / 100, s = -i * t.deltaY / 100;
			if (t.cancelable && t.preventDefault(), 0 !== s && this.yn.handleScale.mouseWheel) {
				const i = Math.sign(s) * Math.min(1, Math.abs(s)), n = t.clientX - this.Zv.getBoundingClientRect().left;
				this.Qt().$d(n, i);
			}
			0 !== n && this.yn.handleScroll.mouseWheel && this.Qt().jd(-80 * n);
		}
		RM(t, i) {
			const n = t.ls();
			3 === n && this.HM(), 3 !== n && 2 !== n || (this.UM(t), this.$M(t, i), this.gM.Pt(), this.hM.forEach((t) => {
				t._w();
			}), 3 === this.uM?.ls() && (this.uM.Ss(t), this.HM(), this.UM(this.uM), this.$M(this.uM, i), t = this.uM, this.uM = null)), this.Bm(t);
		}
		$M(t, i) {
			for (const n of t.bs()) this.xs(n, i);
		}
		UM(t) {
			const i = this.sn.Zn();
			for (let n = 0; n < i.length; n++) t._s(n).hs && i[n].au();
		}
		xs(t, i) {
			const n = this.sn.Et();
			switch (t.ds) {
				case 0:
					n.sd();
					break;
				case 1:
					n.ed(t.Wt);
					break;
				case 2:
					n.Ms(t.Wt);
					break;
				case 3:
					n.gs(t.Wt);
					break;
				case 4:
					n.Uc();
					break;
				case 5: n.gs(t.Wt.Xc(i));
			}
		}
		xd(t) {
			null !== this.uM ? this.uM.Ss(t) : this.uM = t, this.cM || (this.cM = !0, this.lM = window.requestAnimationFrame((t) => {
				if (this.cM = !1, this.lM = 0, null !== this.uM) {
					const i = this.uM;
					this.uM = null, this.RM(i, t);
					for (const n of i.bs()) if (5 === n.ds && !n.Wt.Gc(t)) {
						this.Qt().ps(n.Wt);
						break;
					}
				}
			}));
		}
		HM() {
			this.xM();
		}
		PM(t) {
			this.pM.removeChild(t.wv()), t.m();
		}
		xM() {
			const t = this.sn.Zn(), i = t.length, n = this.hM.length;
			for (let t = i; t < n; t++) {
				const t = _(this.hM.pop());
				this.pM.removeChild(t.wv()), t.bw().u(this), t.Sw().u(this), t.m();
				const i = this.aM.pop();
				void 0 !== i && this.PM(i);
			}
			for (let s = n; s < i; s++) {
				const i = new Kn(this, t[s]);
				if (i.bw().i(this.jM.bind(this, i), this), i.Sw().i(this.qM.bind(this, i), this), this.hM.push(i), s > 0) {
					const t = new Dn(this, s - 1, s);
					this.aM.push(t), this.pM.insertBefore(t.wv(), this.gM.wv());
				}
				this.pM.insertBefore(i.wv(), this.gM.wv());
			}
			for (let n = 0; n < i; n++) {
				const i = t[n], s = this.hM[n];
				s.Rv() !== i ? s.lw(i) : s.aw();
			}
			this.CM(), this.FM();
		}
		YM(t, i, n, s) {
			const e = /* @__PURE__ */ new Map();
			if (null !== t) this.sn.Jn().forEach((i) => {
				const n = i.Un().Hn(t);
				null !== n && e.set(i, n);
			});
			let r;
			if (null !== t) {
				const i = this.sn.Et().en(t)?.originalTime;
				void 0 !== i && (r = i);
			}
			const h = this.Qt().uu(), a = this.KM(s), l = function(t, i) {
				const n = null !== t && t._u instanceof Qt ? t._u : void 0, s = t?.gu?.ie, e = void 0 !== i && -1 !== i ? i : void 0;
				return null === t || void 0 === t.re ? {
					ZM: n,
					GM: s
				} : {
					ZM: n,
					GM: s,
					XM: {
						ds: t.re,
						JM: (r = t._u, h = t.re, r instanceof Ti ? "pane-primitive" : "marker" === h || "primitive" === h ? "series-primitive" : "series"),
						QM: bn(t.re, s),
						q_: n,
						tg: s,
						ig: e
					}
				};
				var r, h;
			}(h, a);
			return {
				th: r,
				$n: t ?? void 0,
				ng: i ?? void 0,
				ig: -1 !== a ? a : void 0,
				ZM: l.ZM,
				sg: e,
				GM: l.GM,
				XM: l.XM,
				eg: n ?? void 0
			};
		}
		KM(t) {
			let i = -1;
			if (t) i = this.hM.indexOf(t);
			else {
				const t = this.Qt().Ad().Kn();
				null !== t && (i = this.Qt().Zn().indexOf(t));
			}
			return i;
		}
		jM(t, i, n, s) {
			this.Km.p(() => this.YM(i, n, s, t));
		}
		qM(t, i, n, s) {
			this.Zm.p(() => this.YM(i, n, s, t));
		}
		MM(t, i, n) {
			this.zM(this.Qt().uu()?.Mu ?? null), this.bd.p(() => this.YM(t, i, n));
		}
		CM() {
			const t = this.yn.timeScale.visible ? "" : "none";
			this.gM.wv().style.display = t;
		}
		AM() {
			return this.hM[0].Rv().G_().N().visible;
		}
		LM() {
			return this.hM[0].Rv().X_().N().visible;
		}
		bM() {
			return "ResizeObserver" in window && (this.dM = new ResizeObserver((t) => {
				const i = t[t.length - 1];
				if (!i) return;
				const n = i.contentRect.width, s = i.contentRect.height;
				this.SM(n, s, !0);
			}), this.dM.observe(this.Jv, { box: "border-box" }), !0);
		}
		kM() {
			null !== this.dM && this.dM.disconnect(), this.dM = null;
		}
	};
	function ss(t) {
		return Boolean(t.handleScroll.mouseWheel || t.handleScale.mouseWheel);
	}
	function es(t) {
		return void 0 === t.open && void 0 === t.value;
	}
	function rs(t) {
		return function(t) {
			return void 0 !== t.open;
		}(t) || function(t) {
			return void 0 !== t.value;
		}(t);
	}
	function hs(t, i, n, s) {
		const e = n.value, r = {
			$n: i,
			wt: t,
			Wt: [
				e,
				e,
				e,
				e
			],
			th: s
		};
		return void 0 !== n.color && (r.R = n.color), r;
	}
	function as(t, i, n, s) {
		const e = n.value, r = {
			$n: i,
			wt: t,
			Wt: [
				e,
				e,
				e,
				e
			],
			th: s
		};
		return void 0 !== n.lineColor && (r.vt = n.lineColor), void 0 !== n.topColor && (r.oh = n.topColor), void 0 !== n.bottomColor && (r._h = n.bottomColor), r;
	}
	function ls(t, i, n, s) {
		const e = n.value, r = {
			$n: i,
			wt: t,
			Wt: [
				e,
				e,
				e,
				e
			],
			th: s
		};
		return void 0 !== n.topLineColor && (r.uh = n.topLineColor), void 0 !== n.bottomLineColor && (r.dh = n.bottomLineColor), void 0 !== n.topFillColor1 && (r.fh = n.topFillColor1), void 0 !== n.topFillColor2 && (r.ph = n.topFillColor2), void 0 !== n.bottomFillColor1 && (r.mh = n.bottomFillColor1), void 0 !== n.bottomFillColor2 && (r.wh = n.bottomFillColor2), r;
	}
	function os(t, i, n, s) {
		const e = {
			$n: i,
			wt: t,
			Wt: [
				n.open,
				n.high,
				n.low,
				n.close
			],
			th: s
		};
		return void 0 !== n.color && (e.R = n.color), e;
	}
	function _s(t, i, n, s) {
		const e = {
			$n: i,
			wt: t,
			Wt: [
				n.open,
				n.high,
				n.low,
				n.close
			],
			th: s
		};
		return void 0 !== n.color && (e.R = n.color), void 0 !== n.borderColor && (e.Ht = n.borderColor), void 0 !== n.wickColor && (e.ah = n.wickColor), e;
	}
	function us(t, i, n, s, e) {
		const r = _(e)(n), h = Math.max(...r), a = Math.min(...r), l = r[r.length - 1], o = [
			l,
			h,
			a,
			l
		], { time: u, color: c, ...d } = n;
		return {
			$n: i,
			wt: t,
			Wt: o,
			th: s,
			ce: d,
			R: c
		};
	}
	function cs(t) {
		return void 0 !== t.Wt;
	}
	function ds(t, i) {
		return void 0 !== i.customValues && (t.rg = i.customValues), t;
	}
	function fs(t) {
		return (i, n, s, e, r, h) => function(t, i) {
			return i ? i(t) : es(t);
		}(s, h) ? ds({
			wt: i,
			$n: n,
			th: e
		}, s) : ds(t(i, n, s, e, r), s);
	}
	function ps(t) {
		return {
			Candlestick: fs(_s),
			Bar: fs(os),
			Area: fs(as),
			Baseline: fs(ls),
			Histogram: fs(hs),
			Line: fs(hs),
			Custom: fs(us)
		}[t];
	}
	function vs(t) {
		return {
			$n: 0,
			hg: /* @__PURE__ */ new Map(),
			Na: t
		};
	}
	function ms(t, i) {
		if (void 0 !== t && 0 !== t.length) return {
			ag: i.key(t[0].wt),
			lg: i.key(t[t.length - 1].wt)
		};
	}
	function ws(t) {
		let i;
		return t.forEach((t) => {
			void 0 === i && (i = t.th);
		}), _(i);
	}
	var Ms = class {
		constructor(t) {
			this.og = /* @__PURE__ */ new Map(), this._g = /* @__PURE__ */ new Map(), this.ug = /* @__PURE__ */ new Map(), this.cg = [], this.yu = t;
		}
		m() {
			this.og.clear(), this._g.clear(), this.ug.clear(), this.cg = [];
		}
		dg(t, i) {
			let n = 0 !== this.og.size, s = !1;
			const e = this._g.get(t);
			if (void 0 !== e) if (1 === this._g.size) n = !1, s = !0, this.og.clear();
			else for (const i of this.cg) i.pointData.hg.delete(t) && (s = !0);
			let r = [];
			if (0 !== i.length) {
				const n = i.map((t) => t.time), e = this.yu.createConverterToInternalObj(i), h = ps(t.Sh()), a = t.cl(), l = t.dl();
				r = i.map((i, r) => {
					const o = e(i.time), _ = this.yu.key(o);
					let u = this.og.get(_);
					void 0 === u && (u = vs(o), this.og.set(_, u), s = !0);
					const c = h(o, u.$n, i, n[r], a, l);
					return u.hg.set(t, c), c;
				});
			}
			n && this.fg(), this.pg(t, r);
			let h = -1;
			if (s) {
				const t = [];
				this.og.forEach((i) => {
					t.push({
						timeWeight: 0,
						time: i.Na,
						pointData: i,
						originalTime: ws(i.hg)
					});
				}), t.sort((t, i) => this.yu.key(t.time) - this.yu.key(i.time)), h = this.vg(t);
			}
			return this.mg(t, h, function(t, i, n) {
				const s = ms(t, n), e = ms(i, n);
				if (void 0 !== s && void 0 !== e) return {
					wg: !1,
					Ba: s.lg >= e.lg && s.ag >= e.ag
				};
			}(this._g.get(t), e, this.yu));
		}
		rf(t) {
			return this.dg(t, []);
		}
		Mg(t, i, n) {
			if (n && t.Wa()) throw new Error("Historical updates are not supported when conflation is enabled. Conflation requires data to be processed in order.");
			const s = i;
			(function(t) {
				void 0 === t.th && (t.th = t.time);
			})(s), this.yu.preprocessData(i);
			const e = this.yu.createConverterToInternalObj([i])(i.time), r = this.ug.get(t);
			if (!n && void 0 !== r && this.yu.key(e) < this.yu.key(r)) throw new Error(`Cannot update oldest data, last time=${r}, new time=${e}`);
			let h = this.og.get(this.yu.key(e));
			if (n && void 0 === h) throw new Error("Cannot update non-existing data point when historicalUpdate is true");
			const a = void 0 === h;
			void 0 === h && (h = vs(e), this.og.set(this.yu.key(e), h));
			const l = ps(t.Sh()), o = t.cl(), _ = t.dl(), u = l(e, h.$n, i, s.th, o, _), c = !n && !a && void 0 !== r && this.yu.key(e) === this.yu.key(r);
			h.hg.set(t, u), n ? this.gg(t, u, h.$n) : c && t.Wa() && cs(u) ? (t.Dr(u), this.bg(t, u)) : this.bg(t, u);
			const d = {
				Ba: cs(u),
				wg: n
			};
			if (!a) return this.mg(t, -1, d);
			const f = {
				timeWeight: 0,
				time: h.Na,
				pointData: h,
				originalTime: ws(h.hg)
			}, p = Dt(this.cg, this.yu.key(f.time), (t, i) => this.yu.key(t.time) < i);
			this.cg.splice(p, 0, f);
			for (let t = p; t < this.cg.length; ++t) gs(this.cg[t].pointData, t);
			return this.yu.fillWeightsForPoints(this.cg, p), this.mg(t, p, d);
		}
		Sg(t, i) {
			const n = this._g.get(t);
			if (void 0 === n || i <= 0) return [[], this.xg()];
			i = Math.min(i, n.length);
			const s = n.splice(-i).reverse();
			0 === n.length ? this.ug.delete(t) : this.ug.set(t, n[n.length - 1].wt);
			for (const i of s) {
				const n = this.og.get(this.yu.key(i.wt));
				if (n && (n.hg.delete(t), 0 === n.hg.size)) {
					this.og.delete(this.yu.key(n.Na)), this.cg.splice(n.$n, 1);
					for (let t = n.$n; t < this.cg.length; ++t) gs(this.cg[t].pointData, t);
				}
			}
			return [s, this.mg(t, this.cg.length - 1, {
				wg: !1,
				Ba: !1
			})];
		}
		bg(t, i) {
			let n = this._g.get(t);
			void 0 === n && (n = [], this._g.set(t, n));
			const s = 0 !== n.length ? n[n.length - 1] : null;
			null === s || this.yu.key(i.wt) > this.yu.key(s.wt) ? cs(i) && n.push(i) : cs(i) ? n[n.length - 1] = i : n.splice(-1, 1), this.ug.set(t, i.wt);
		}
		gg(t, i, n) {
			let s = this._g.get(t);
			void 0 === s && (s = [], this._g.set(t, s));
			const e = Dt(s, n, (t, i) => t.$n < i), r = e < s.length && s[e].$n === n, h = this.ug.get(t);
			(void 0 === h || this.yu.key(i.wt) > this.yu.key(h)) && this.ug.set(t, i.wt), cs(i) ? r ? s[e] = i : s.splice(e, 0, i) : r && s.splice(e, 1);
		}
		pg(t, i) {
			0 !== i.length ? (this._g.set(t, i.filter(cs)), this.ug.set(t, i[i.length - 1].wt)) : (this._g.delete(t), this.ug.delete(t));
		}
		fg() {
			for (const t of this.cg) 0 === t.pointData.hg.size && this.og.delete(this.yu.key(t.time));
		}
		vg(t) {
			let i = -1;
			for (let n = 0; n < this.cg.length && n < t.length; ++n) {
				const s = this.cg[n], e = t[n];
				if (this.yu.key(s.time) !== this.yu.key(e.time)) {
					i = n;
					break;
				}
				e.timeWeight = s.timeWeight, gs(e.pointData, n);
			}
			if (-1 === i && this.cg.length !== t.length && (i = Math.min(this.cg.length, t.length)), -1 === i) return this.cg = t, -1;
			for (let n = i; n < t.length; ++n) gs(t[n].pointData, n);
			return this.yu.fillWeightsForPoints(t, i), this.cg = t, i;
		}
		Cg() {
			if (0 === this._g.size) return null;
			let t = 0;
			return this._g.forEach((i) => {
				0 !== i.length && (t = Math.max(t, i[i.length - 1].$n));
			}), t;
		}
		mg(t, i, n) {
			const s = this.xg();
			if (-1 !== i) this._g.forEach((i, e) => {
				s.q_.set(e, {
					ce: i,
					yg: e === t ? n : void 0
				});
			}), this._g.has(t) || s.q_.set(t, {
				ce: [],
				yg: n
			}), s.Et.Pg = this.cg, s.Et.kg = i;
			else {
				const i = this._g.get(t);
				s.q_.set(t, {
					ce: i || [],
					yg: n
				});
			}
			return s;
		}
		xg() {
			return {
				q_: /* @__PURE__ */ new Map(),
				Et: { Dc: this.Cg() }
			};
		}
	};
	function gs(t, i) {
		t.$n = i, t.hg.forEach((t) => {
			t.$n = i;
		});
	}
	function bs(t, i) {
		return t._t < i;
	}
	function Ss(t, i) {
		return i < t._t;
	}
	function xs(t, i, n, s) {
		return Dt(t, i, bs, n, s);
	}
	function Cs(t, i, n, s) {
		return It(t, i, Ss, n, s);
	}
	function ys(t, i, n) {
		return {
			se: t,
			ee: i,
			re: n
		};
	}
	function Ps(t, i, n, s) {
		return t >= i - s && t <= n + s;
	}
	function ks(t, i, n, s, e, r) {
		const h = e - n, a = r - s;
		if (0 === h && 0 === a) return Math.hypot(t - n, i - s);
		const l = ((t - n) * h + (i - s) * a) / (h * h + a * a), o = Math.max(0, Math.min(1, l)), _ = n + h * o, u = s + a * o;
		return Math.hypot(t - _, i - u);
	}
	const Ts = [0, 0];
	function Rs(t, i, n) {
		return void 0 === i || i.wt !== t.wt - 1 ? t._t - n / 2 : (i._t + t._t) / 2;
	}
	function Ds(t, i, n) {
		return void 0 === i || i.wt !== t.wt + 1 ? t._t + n / 2 : (t._t + i._t) / 2;
	}
	function Is(t, i, n, s, e, r, h) {
		if (null === i || i.from >= i.to || 0 === t.length) return null;
		const a = e / 2 + r, l = xs(t, n - a, i.from, i.to), o = Cs(t, n + a, l, i.to);
		if (l >= o) return null;
		let _ = Number.POSITIVE_INFINITY;
		for (let a = l; a < o; a++) {
			const l = t[a], o = a > i.from ? t[a - 1] : void 0, u = a < i.to - 1 ? t[a + 1] : void 0, c = Rs(l, o, e) - r, d = Ds(l, u, e) + r;
			if (n < c || n > d) continue;
			h(l, Ts);
			const f = Ts[0], p = Ts[1], v = Math.min(f, p), m = Math.max(f, p), w = v - r, M = m + r;
			if (s >= v && s <= m) _ = Math.min(_, 0);
			else if (s >= w && s <= M) {
				const t = Math.min(Math.abs(s - v), Math.abs(m - s));
				_ = Math.min(_, t);
			}
		}
		return Number.isFinite(_) ? ys(_, 0, "series-range") : null;
	}
	function Vs(t, i) {
		return t.wt < i;
	}
	function Bs(t, i) {
		return i < t.wt;
	}
	function Es(t, i, n) {
		const s = i.Fa(), e = i.bi(), r = Dt(t, s, Vs), h = It(t, e, Bs);
		if (!n) return {
			from: r,
			to: h
		};
		let a = r, l = h;
		return r > 0 && r < t.length && t[r].wt >= s && (a = r - 1), h > 0 && h < t.length && t[h - 1].wt <= e && (l = h + 1), {
			from: a,
			to: l
		};
	}
	var As = class {
		constructor(t, i, n) {
			this.Tg = !0, this.Rg = !0, this.Dg = !0, this.Ig = [], this.Vg = null, this.Bg = -1, this.le = t, this.oe = i, this.Eg = n;
		}
		Pt(t) {
			this.Tg = !0, "data" === t && (this.Rg = !0), "options" === t && (this.Dg = !0);
		}
		Tt() {
			return this.le.It() ? (this.Ag(), null === this.Vg ? null : this.Lg) : null;
		}
		Qs(t, i) {
			return this.le.It() ? (this.Ag(), null === this.Vg ? null : this.zg(t, i)) : null;
		}
		zg(t, i) {
			return null;
		}
		Og() {
			this.Ig = this.Ig.map((t) => ({
				...t,
				...this.le.xa().xh(t.wt)
			}));
		}
		Ng() {
			this.Vg = null;
		}
		Ag() {
			const t = this.oe.Et(), i = t.N().enableConflation ? t.rd() : 0;
			i !== this.Bg && (this.Rg = !0, this.Bg = i), this.Rg && (this.Fg(), this.Rg = !1), this.Dg && (this.Og(), this.Dg = !1), this.Tg && (this.Wg(), this.Tg = !1);
		}
		Wg() {
			const t = this.le.Ft(), i = this.oe.Et();
			if (this.Ng(), i.Gi() || t.Gi()) return;
			const n = i.Ae();
			if (null === n) return;
			if (0 === this.le.Un().Rh()) return;
			const s = this.le.Lt();
			null !== s && (this.Vg = Es(this.Ig, n, this.Eg), this.Hg(t, i, s.Wt), this.Ug());
		}
	};
	var Ls = class {
		constructor(t, i) {
			this.$g = t, this.Ki = i;
		}
		st(t, i, n) {
			this.$g.draw(t, this.Ki, i, n);
		}
	};
	function zs(t) {
		switch (t) {
			case "point": return 2;
			case "range": return 0;
			default: return 1;
		}
	}
	var Os = class extends As {
		constructor(t, i, n) {
			super(t, i, !1), this.Kh = n, this.$g = this.Kh.renderer(), this.Lg = new Ls(this.$g, (t) => this.jg(t));
		}
		get ba() {
			return this.Kh.conflationReducer;
		}
		Ua(t) {
			return this.Kh.priceValueBuilder(t);
		}
		fl(t) {
			return this.Kh.isWhitespace(t);
		}
		zg(t, i) {
			const n = this.$g.hitTest?.(t, i, (t) => this.jg(t));
			if (null != n) return {
				se: (s = n).distance,
				ee: zs(s.type),
				re: "custom",
				Mu: s.cursorStyle,
				ie: s.objectId,
				ne: s.hitTestData
			};
			var s;
			const e = Is(this.Ig, this.Vg, t, i, this.oe.Et().wl(), this.le.N().hitTestTolerance, (t, i) => {
				const n = t.qg;
				let s = NaN, e = NaN;
				if (void 0 !== n && !this.Kh.isWhitespace(n)) for (const t of this.Kh.priceValueBuilder(n)) {
					const i = this.jg(t);
					null !== i && (s = Number.isNaN(s) ? i : Math.min(s, i), e = Number.isNaN(e) ? i : Math.max(e, i));
				}
				i[0] = s, i[1] = e;
			});
			return null === e ? null : {
				...e,
				re: "custom"
			};
		}
		Fg() {
			const t = this.le.xa();
			this.Ig = this.le.$a().Eh().map((i) => ({
				wt: i.$n,
				_t: NaN,
				...t.xh(i.$n),
				qg: i.ce
			}));
		}
		Hg(t, i) {
			i.Ic(this.Ig, b(this.Vg));
		}
		Ug() {
			this.Kh.update({
				bars: this.Ig.map(Ns),
				barSpacing: this.oe.Et().wl(),
				visibleRange: this.Vg,
				conflationFactor: this.oe.Et().rd()
			}, this.le.N());
		}
		jg(t) {
			const i = this.le.Lt();
			return null === i ? null : this.le.Ft().Nt(t, i.Wt);
		}
	};
	function Ns(t) {
		return {
			x: t._t,
			time: t.wt,
			originalData: t.qg,
			barColor: t.eh
		};
	}
	const Fs = { color: "#2196f3" };
	const Ws = (t, i, n) => {
		return new Os(t, i, c(n));
	};
	function Hs(t) {
		const i = {
			value: t.Wt[3],
			time: t.th
		};
		return void 0 !== t.rg && (i.customValues = t.rg), i;
	}
	function Us(t) {
		const i = Hs(t);
		return void 0 !== t.R && (i.color = t.R), i;
	}
	function $s(t) {
		const i = Hs(t);
		return void 0 !== t.vt && (i.lineColor = t.vt), void 0 !== t.oh && (i.topColor = t.oh), void 0 !== t._h && (i.bottomColor = t._h), i;
	}
	function js(t) {
		const i = Hs(t);
		return void 0 !== t.uh && (i.topLineColor = t.uh), void 0 !== t.dh && (i.bottomLineColor = t.dh), void 0 !== t.fh && (i.topFillColor1 = t.fh), void 0 !== t.ph && (i.topFillColor2 = t.ph), void 0 !== t.mh && (i.bottomFillColor1 = t.mh), void 0 !== t.wh && (i.bottomFillColor2 = t.wh), i;
	}
	function qs(t) {
		const i = {
			open: t.Wt[0],
			high: t.Wt[1],
			low: t.Wt[2],
			close: t.Wt[3],
			time: t.th
		};
		return void 0 !== t.rg && (i.customValues = t.rg), i;
	}
	function Ys(t) {
		const i = qs(t);
		return void 0 !== t.R && (i.color = t.R), i;
	}
	function Ks(t) {
		const i = qs(t), { R: n, Ht: s, ah: e } = t;
		return void 0 !== n && (i.color = n), void 0 !== s && (i.borderColor = s), void 0 !== e && (i.wickColor = e), i;
	}
	function Zs(t) {
		return {
			Area: $s,
			Line: Us,
			Baseline: js,
			Histogram: Us,
			Bar: Ys,
			Candlestick: Ks,
			Custom: Gs
		}[t];
	}
	function Gs(t) {
		const i = t.th;
		return {
			...t.ce,
			time: i
		};
	}
	const Xs = {
		vertLine: {
			color: "#9598A1",
			width: 1,
			style: 3,
			visible: !0,
			labelVisible: !0,
			labelBackgroundColor: "#131722"
		},
		horzLine: {
			color: "#9598A1",
			width: 1,
			style: 3,
			visible: !0,
			labelVisible: !0,
			labelBackgroundColor: "#131722"
		},
		mode: 1,
		doNotSnapToHiddenSeriesIndices: !1
	};
	const Js = {
		vertLines: {
			color: "#D6DCDE",
			style: 0,
			visible: !0
		},
		horzLines: {
			color: "#D6DCDE",
			style: 0,
			visible: !0
		}
	};
	const Qs = {
		background: {
			type: "solid",
			color: "#FFFFFF"
		},
		textColor: "#191919",
		fontSize: 12,
		fontFamily: S,
		panes: {
			enableResize: !0,
			separatorColor: "#E0E3EB",
			separatorHoverColor: "rgba(178, 181, 189, 0.2)"
		},
		attributionLogo: !0,
		colorSpace: "srgb",
		colorParsers: []
	};
	const te = {
		autoScale: !0,
		mode: 0,
		invertScale: !1,
		alignLabels: !0,
		borderVisible: !0,
		borderColor: "#2B2B43",
		entireTextOnly: !1,
		visible: !1,
		ticksVisible: !1,
		scaleMargins: {
			bottom: .1,
			top: .2
		},
		minimumWidth: 0,
		ensureEdgeTickMarksVisible: !1,
		tickMarkDensity: 2.5
	};
	const ie = {
		rightOffset: 0,
		barSpacing: 6,
		minBarSpacing: .5,
		maxBarSpacing: 0,
		fixLeftEdge: !1,
		fixRightEdge: !1,
		lockVisibleTimeRangeOnResize: !1,
		rightBarStaysOnScroll: !1,
		borderVisible: !0,
		borderColor: "#2B2B43",
		visible: !0,
		timeVisible: !1,
		secondsVisible: !0,
		shiftVisibleRangeOnNewBar: !0,
		allowShiftVisibleRangeOnWhitespaceReplacement: !1,
		ticksVisible: !1,
		uniformDistribution: !1,
		minimumHeight: 0,
		allowBoldLabels: !0,
		ignoreWhitespaceIndices: !1,
		enableConflation: !1,
		conflationThresholdFactor: 1,
		precomputeConflationOnInit: !1,
		precomputeConflationPriority: "background"
	};
	function ne() {
		return {
			addDefaultPane: !0,
			hoveredSeriesOnTop: !0,
			width: 0,
			height: 0,
			autoSize: !1,
			layout: Qs,
			crosshair: Xs,
			grid: Js,
			overlayPriceScales: { ...te },
			leftPriceScale: {
				...te,
				visible: !1
			},
			rightPriceScale: {
				...te,
				visible: !0
			},
			defaultVisiblePriceScaleId: "right",
			timeScale: ie,
			localization: {
				locale: wn ? navigator.language : "",
				dateFormat: "dd MMM 'yy"
			},
			handleScroll: {
				mouseWheel: !0,
				pressedMouseMove: !0,
				horzTouchDrag: !0,
				vertTouchDrag: !0
			},
			handleScale: {
				axisPressedMouseMove: {
					time: !0,
					price: !0
				},
				axisDoubleClickReset: {
					time: !0,
					price: !0
				},
				mouseWheel: !0,
				pinch: !0
			},
			kineticScroll: {
				mouse: !1,
				touch: !0
			},
			trackingMode: { exitMode: 1 }
		};
	}
	var se = class {
		constructor(t, i, n) {
			this._v = t, this.Yg = i, this.Kg = n ?? 0;
		}
		applyOptions(t) {
			this._v.Qt().Bd(this.Yg, t, this.Kg);
		}
		options() {
			const t = this._v.Qt(), i = t.Ed(this.Yg, this.Kg);
			return null == i ? yi(t.N().overlayPriceScales) : i.Ft.N();
		}
		width() {
			return G(this.Yg) ? this._v.EM(this.Yg) : 0;
		}
		setVisibleRange(t) {
			this.setAutoScale(!1), this.Ki().Ko(new wt(t.from, t.to));
		}
		getVisibleRange() {
			let t, i, n = this.Ki().lr();
			if (null === n) return null;
			if (this.Ki().ro()) {
				const s = this.Ki().b_(), e = Gi(s);
				n = mi(n, this.Ki().ao()), t = Number((Math.round(n.Qe() / s) * s).toFixed(e)), i = Number((Math.round(n.tr() / s) * s).toFixed(e));
			} else t = n.Qe(), i = n.tr();
			return {
				from: t,
				to: i
			};
		}
		setAutoScale(t) {
			this.applyOptions({ autoScale: t });
		}
		Ki() {
			return u(this._v.Qt().Ed(this.Yg, this.Kg)).Ft;
		}
	};
	var ee = class {
		constructor(t, i, n, s) {
			this._v = t, this.yt = n, this.Zg = i, this.Gg = s;
		}
		getHeight() {
			return this.yt.$t();
		}
		setHeight(t) {
			const i = this._v.Qt(), n = i.ff(this.yt);
			i.Nd(n, t);
		}
		getStretchFactor() {
			return this.yt.N_();
		}
		setStretchFactor(t) {
			this.yt.F_(t), this._v.Qt().Ta();
		}
		paneIndex() {
			return this._v.Qt().ff(this.yt);
		}
		moveTo(t) {
			const i = this.paneIndex();
			i !== t && (o(t >= 0 && t < this._v.cv().length, "Invalid pane index"), this._v.Qt().Wd(i, t));
		}
		getSeries() {
			return this.yt.q_().map((t) => this.Zg(t)) ?? [];
		}
		getHTMLElement() {
			const t = this._v.cv();
			return t && 0 !== t.length && t[this.paneIndex()] ? t[this.paneIndex()].wv() : null;
		}
		attachPrimitive(t) {
			this.yt._l(t), t.attached && t.attached({
				chart: this.Gg,
				requestUpdate: () => this.yt.Qt().Ta()
			});
		}
		detachPrimitive(t) {
			this.yt.ul(t);
		}
		priceScale(t) {
			if (null === this.yt.z_(t)) throw new Error(`Cannot find price scale with id: ${t}`);
			return new se(this._v, t, this.paneIndex());
		}
		setPreserveEmptyPane(t) {
			this.yt.U_(t);
		}
		preserveEmptyPane() {
			return this.yt.j_();
		}
		addCustomSeries(t, i = {}, n = 0) {
			return this.Gg.addCustomSeries(t, i, n);
		}
		addSeries(t, i = {}) {
			return this.Gg.addSeries(t, i, this.paneIndex());
		}
	};
	const re = {
		color: "#FF0000",
		price: 0,
		lineStyle: 2,
		lineWidth: 1,
		hitTestTolerance: 7,
		lineVisible: !0,
		axisLabelVisible: !0,
		title: "",
		axisLabelColor: "",
		axisLabelTextColor: ""
	};
	var he = class {
		constructor(t) {
			this.ur = t;
		}
		applyOptions(t) {
			this.ur.mr(t);
		}
		options() {
			return this.ur.N();
		}
		Xg() {
			return this.ur;
		}
	};
	var ae = class {
		constructor(t, i, n, s, e, r) {
			this.Jg = new d(), this.le = t, this.Qg = i, this.tb = n, this.yu = e, this.Gg = s, this.ib = r;
		}
		m() {
			this.Jg.m();
		}
		priceFormatter() {
			return this.le.el();
		}
		priceToCoordinate(t) {
			const i = this.le.Lt();
			return null === i ? null : this.le.Ft().Nt(t, i.Wt);
		}
		coordinateToPrice(t) {
			const i = this.le.Lt();
			return null === i ? null : this.le.Ft().Tn(t, i.Wt);
		}
		barsInLogicalRange(t) {
			if (null === t) return null;
			const i = new Wi(new Oi(t.from, t.to)).Hu(), n = this.le.Un();
			if (n.Gi()) return null;
			const s = n.Hn(i.Fa(), 1), e = n.Hn(i.bi(), -1), r = u(n.Dh()), h = u(n.Qn());
			if (null !== s && null !== e && s.$n > e.$n) return {
				barsBefore: t.from - r,
				barsAfter: h - t.to
			};
			const a = {
				barsBefore: null === s || s.$n === r ? t.from - r : s.$n - r,
				barsAfter: null === e || e.$n === h ? h - t.to : h - e.$n
			};
			return null !== s && null !== e && (a.from = s.th, a.to = e.th), a;
		}
		setData(t) {
			this.yu, this.le.Sh(), this.Qg.nb(this.le, t), this.sb("full");
		}
		update(t, i = !1) {
			this.le.Sh(), this.Qg.eb(this.le, t, i), this.sb("update");
		}
		pop(t = 1) {
			const i = this.Qg.rb(this.le, t);
			0 !== i.length && this.sb("update");
			const n = Zs(this.seriesType());
			return i.map((t) => n(t));
		}
		dataByIndex(t, i) {
			const n = this.le.Un().Hn(t, i);
			if (null === n) return null;
			return Zs(this.seriesType())(n);
		}
		data() {
			const t = Zs(this.seriesType());
			return this.le.Un().Eh().map((i) => t(i));
		}
		subscribeDataChanged(t) {
			this.Jg.i(t);
		}
		unsubscribeDataChanged(t) {
			this.Jg._(t);
		}
		applyOptions(t) {
			this.le.mr(t);
		}
		options() {
			return M(this.le.N());
		}
		priceScale() {
			return this.tb.priceScale(this.le.Ft().vl(), this.getPane().paneIndex());
		}
		createPriceLine(t) {
			const i = f(M(re), t);
			return new he(this.le.Aa(i));
		}
		removePriceLine(t) {
			this.le.La(t.Xg());
		}
		priceLines() {
			return this.le.za().map((t) => new he(t));
		}
		seriesType() {
			return this.le.Sh();
		}
		lastValueData(t) {
			const i = this.le.Le(t);
			return i.ze ? { noData: !0 } : {
				noData: !1,
				price: i.Mt,
				color: i.R
			};
		}
		attachPrimitive(t) {
			this.le._l(t), t.attached && t.attached({
				chart: this.Gg,
				series: this,
				requestUpdate: () => this.le.Qt().Ta(),
				horzScaleBehavior: this.yu
			});
		}
		detachPrimitive(t) {
			this.le.ul(t), t.detached && t.detached(), this.le.Qt().Ta();
		}
		getPane() {
			const t = this.le, i = u(this.le.Qt().Ks(t));
			return this.ib(i);
		}
		moveToPane(t) {
			this.le.Qt()._f(this.le, t);
		}
		seriesOrder() {
			const t = this.le.Qt().Ks(this.le);
			return null === t ? -1 : t.q_().indexOf(this.le);
		}
		setSeriesOrder(t) {
			const i = this.le.Qt().Ks(this.le);
			null !== i && i.pu(this.le, t);
		}
		sb(t) {
			this.Jg.v() && this.Jg.p(t);
		}
	};
	var le = class {
		constructor(t, i, n) {
			this.hb = new d(), this.Ju = new d(), this.Uw = new d(), this.sn = t, this.na = t.Et(), this.gM = i, this.na.Jc().i(this.ab.bind(this)), this.na.Qc().i(this.lb.bind(this)), this.gM.Gw().i(this.ob.bind(this)), this.yu = n;
		}
		m() {
			this.na.Jc().u(this), this.na.Qc().u(this), this.gM.Gw().u(this), this.hb.m(), this.Ju.m(), this.Uw.m();
		}
		scrollPosition() {
			return this.na.Oc();
		}
		scrollToPosition(t, i) {
			i ? this.na.Zc(t, 1e3) : this.sn.gs(t);
		}
		scrollToRealTime() {
			this.na.Kc();
		}
		getVisibleRange() {
			const t = this.na.xc();
			return null === t ? null : {
				from: t.from.originalTime,
				to: t.to.originalTime
			};
		}
		setVisibleRange(t) {
			const i = {
				from: this.yu.convertHorzItemToInternal(t.from),
				to: this.yu.convertHorzItemToInternal(t.to)
			}, n = this.na.kc(i);
			this.sn.af(n);
		}
		getVisibleLogicalRange() {
			const t = this.na.Sc();
			return null === t ? null : {
				from: t.Fa(),
				to: t.bi()
			};
		}
		setVisibleLogicalRange(t) {
			o(t.from <= t.to, "The from index cannot be after the to index."), this.sn.af(t);
		}
		resetTimeScale() {
			this.sn.ws();
		}
		fitContent() {
			this.sn.sd();
		}
		logicalToCoordinate(t) {
			const i = this.sn.Et();
			return i.Gi() ? null : i.jt(t);
		}
		coordinateToLogical(t) {
			return this.na.Gi() ? null : this.na.Vc(t);
		}
		timeToIndex(t, i) {
			const n = this.yu.convertHorzItemToInternal(t);
			return this.na.Mc(n, i);
		}
		timeToCoordinate(t) {
			const i = this.timeToIndex(t, !1);
			return null === i ? null : this.na.jt(i);
		}
		coordinateToTime(t) {
			const i = this.sn.Et(), n = i.Vc(t), s = i.en(n);
			return null === s ? null : s.originalTime;
		}
		width() {
			return this.gM.Mv().width;
		}
		height() {
			return this.gM.Mv().height;
		}
		subscribeVisibleTimeRangeChange(t) {
			this.hb.i(t);
		}
		unsubscribeVisibleTimeRangeChange(t) {
			this.hb._(t);
		}
		subscribeVisibleLogicalRangeChange(t) {
			this.Ju.i(t);
		}
		unsubscribeVisibleLogicalRangeChange(t) {
			this.Ju._(t);
		}
		subscribeSizeChange(t) {
			this.Uw.i(t);
		}
		unsubscribeSizeChange(t) {
			this.Uw._(t);
		}
		applyOptions(t) {
			this.na.mr(t);
		}
		options() {
			return {
				...M(this.na.N()),
				barSpacing: this.na.wl()
			};
		}
		ab() {
			this.hb.v() && this.hb.p(this.getVisibleRange());
		}
		lb() {
			this.Ju.v() && this.Ju.p(this.getVisibleLogicalRange());
		}
		ob(t) {
			this.Uw.p(t.width, t.height);
		}
	};
	function oe(t) {
		return function(t) {
			if (w(t.handleScale)) {
				const i = t.handleScale;
				t.handleScale = {
					axisDoubleClickReset: {
						time: i,
						price: i
					},
					axisPressedMouseMove: {
						time: i,
						price: i
					},
					mouseWheel: i,
					pinch: i
				};
			} else if (void 0 !== t.handleScale) {
				const { axisPressedMouseMove: i, axisDoubleClickReset: n } = t.handleScale;
				w(i) && (t.handleScale.axisPressedMouseMove = {
					time: i,
					price: i
				}), w(n) && (t.handleScale.axisDoubleClickReset = {
					time: n,
					price: n
				});
			}
			const i = t.handleScroll;
			w(i) && (t.handleScroll = {
				horzTouchDrag: i,
				vertTouchDrag: i,
				mouseWheel: i,
				pressedMouseMove: i
			});
		}(t), t;
	}
	var _e = class {
		constructor(t, i, n) {
			this._b = /* @__PURE__ */ new Map(), this.ub = /* @__PURE__ */ new Map(), this.cb = new d(), this.fb = new d(), this.pb = new d(), this.vd = /* @__PURE__ */ new WeakMap(), this.mb = new Ms(i);
			const s = void 0 === n ? M(ne()) : f(M(ne()), oe(n));
			this.wb = i, this._v = new ns(t, s, i), this._v.bw().i((t) => {
				this.cb.v() && this.cb.p(this.Mb(t()));
			}, this), this._v.Sw().i((t) => {
				this.fb.v() && this.fb.p(this.Mb(t()));
			}, this), this._v.Ld().i((t) => {
				this.pb.v() && this.pb.p(this.Mb(t()));
			}, this);
			const e = this._v.Qt();
			this.gb = new le(e, this._v.yM(), this.wb);
		}
		remove() {
			this._v.bw().u(this), this._v.Sw().u(this), this._v.Ld().u(this), this.gb.m(), this._v.m(), this._b.clear(), this.ub.clear(), this.cb.m(), this.fb.m(), this.pb.m(), this.mb.m();
		}
		resize(t, i, n) {
			this.autoSizeActive() || this._v.SM(t, i, n);
		}
		addCustomSeries(t, i = {}, n = 0) {
			const s = ((t) => ({
				type: "Custom",
				isBuiltIn: !1,
				defaultOptions: {
					...Fs,
					...t.defaultOptions()
				},
				bb: Ws,
				Sb: t
			}))(c(t));
			return this.xb(s, i, n);
		}
		addSeries(t, i = {}, n = 0) {
			return this.xb(t, i, n);
		}
		removeSeries(t) {
			const i = _(this._b.get(t)), n = this.mb.rf(i);
			this._v.Qt().rf(i), this.Cb(n), this._b.delete(t), this.ub.delete(i);
		}
		nb(t, i) {
			this.Cb(this.mb.dg(t, i));
		}
		eb(t, i, n) {
			this.Cb(this.mb.Mg(t, i, n));
		}
		rb(t, i) {
			const [n, s] = this.mb.Sg(t, i);
			return 0 !== n.length && this.Cb(s), n;
		}
		subscribeClick(t) {
			this.cb.i(t);
		}
		unsubscribeClick(t) {
			this.cb._(t);
		}
		subscribeCrosshairMove(t) {
			this.pb.i(t);
		}
		unsubscribeCrosshairMove(t) {
			this.pb._(t);
		}
		subscribeDblClick(t) {
			this.fb.i(t);
		}
		unsubscribeDblClick(t) {
			this.fb._(t);
		}
		priceScale(t, i = 0) {
			return new se(this._v, t, i);
		}
		timeScale() {
			return this.gb;
		}
		applyOptions(t) {
			this._v.mr(oe(t));
		}
		options() {
			return this._v.N();
		}
		takeScreenshot(t = !1, i = !1) {
			let n, s;
			try {
				i || (n = this._v.Qt().N().crosshair.mode, this._v.mr({ crosshair: { mode: 2 } })), s = this._v.VM(t);
			} finally {
				i || void 0 === n || this._v.Qt().mr({ crosshair: { mode: n } });
			}
			return s;
		}
		addPane(t = !1) {
			const i = this._v.Qt().pf();
			return i.U_(t), this.yb(i);
		}
		removePane(t) {
			this._v.Qt().Od(t);
		}
		swapPanes(t, i) {
			this._v.Qt().Fd(t, i);
		}
		autoSizeActive() {
			return this._v.TM();
		}
		chartElement() {
			return this._v.xv();
		}
		panes() {
			return this._v.Qt().Zn().map((t) => this.yb(t));
		}
		paneSize(t = 0) {
			const i = this._v.NM(t);
			return {
				height: i.height,
				width: i.width
			};
		}
		setCrosshairPosition(t, i, n) {
			const s = this._b.get(n);
			if (void 0 === s) return;
			const e = this._v.Qt().Ks(s);
			null !== e && this._v.Qt().Jd(t, i, e);
		}
		clearCrosshairPosition() {
			this._v.Qt().Qd(!0);
		}
		horzBehaviour() {
			return this.wb;
		}
		xb(t, i = {}, n = 0) {
			o(void 0 !== t.bb), function(t) {
				if (void 0 === t || "custom" === t.type) return;
				const i = t;
				void 0 !== i.minMove && void 0 === i.precision && (i.precision = Gi(i.minMove));
			}(i.priceFormat), "Candlestick" === t.type && function(t) {
				void 0 !== t.borderColor && (t.borderUpColor = t.borderColor, t.borderDownColor = t.borderColor), void 0 !== t.wickColor && (t.wickUpColor = t.wickColor, t.wickDownColor = t.wickColor);
			}(i);
			const s = f(M(e), M(t.defaultOptions), i), r = t.bb, h = new Qt(this._v.Qt(), t.type, s, r, t.Sb);
			this._v.Qt().sf(h, n);
			const a = new ae(h, this, this, this, this.wb, (t) => this.yb(t));
			return this._b.set(a, h), this.ub.set(h, a), a;
		}
		Cb(t) {
			const i = this._v.Qt();
			for (const i of t.q_.keys()) i.Va();
			i.tf(t.Et.Dc, t.Et.Pg, t.Et.kg), t.q_.forEach((t, i) => i.ht(t.ce, t.yg)), i.Et().dc(), i.Lc();
		}
		Pb(t) {
			return _(this.ub.get(t));
		}
		kb(t) {
			return void 0 !== t && this.ub.has(t) ? this.Pb(t) : void 0;
		}
		Mb(t) {
			const i = /* @__PURE__ */ new Map();
			t.sg.forEach((t, n) => {
				const s = n.Sh(), e = Zs(s)(t);
				if ("Custom" !== s) o(rs(e));
				else {
					const t = n.dl();
					o(!t || !1 === t(e));
				}
				i.set(this.Pb(n), e);
			});
			const n = this.kb(t.ZM), s = void 0 === t.XM ? void 0 : {
				type: t.XM.ds,
				sourceKind: t.XM.JM,
				objectKind: t.XM.QM,
				series: this.kb(t.XM.q_),
				objectId: t.XM.tg,
				paneIndex: t.XM.ig
			};
			return {
				time: t.th,
				logical: t.$n,
				point: t.ng,
				paneIndex: t.ig,
				hoveredInfo: s,
				hoveredSeries: n,
				hoveredObjectId: t.GM,
				seriesData: i,
				sourceEvent: t.eg
			};
		}
		yb(t) {
			let i = this.vd.get(t);
			return i || (i = new ee(this._v, (t) => this.Pb(t), t, this), this.vd.set(t, i)), i;
		}
	};
	function ue(t) {
		if (m(t)) {
			const i = document.getElementById(t);
			return o(null !== i, `Cannot find element in DOM with id=${t}`), i;
		}
		return t;
	}
	function ce(t, i, n) {
		const e = new _e(ue(t), i, n);
		return i.setOptions(e.options()), e;
	}
	function de(t, i) {
		return ce(t, new mn(), mn.Vf(i));
	}
	function pe(t, i, n, s) {
		return Math.hypot(n - t, s - i);
	}
	function ve(t, i, n, s, e, r, h, a = 0) {
		if (0 === i.length || s.from >= i.length || s.to <= 0) return;
		const { context: l, horizontalPixelRatio: o, verticalPixelRatio: _ } = t, u = i[s.from];
		let c = r(t, u), d = u;
		if (s.to - s.from < 2) {
			const i = e / 2;
			l.beginPath();
			const n = {
				_t: u._t - i,
				ut: u.ut
			}, s = {
				_t: u._t + i,
				ut: u.ut
			};
			l.moveTo(n._t * o, n.ut * _), l.lineTo(s._t * o, s.ut * _), h(t, c, n, s);
		} else {
			const e = a > 0;
			let f = 0;
			const p = (i, n) => {
				if (h(t, c, d, n), l.beginPath(), c = i, d = n, e) {
					const t = f % a;
					l.lineDashOffset = t, f = t;
				}
			};
			let v = d;
			l.beginPath(), l.moveTo(u._t * o, u.ut * _);
			for (let h = s.from + 1; h < s.to; ++h) {
				v = i[h];
				const s = v._t * o, a = v.ut * _, u = r(t, v);
				switch (n) {
					case 0:
						if (l.lineTo(s, a), e) {
							const t = i[h - 1], n = t._t * o, e = t.ut * _;
							f += pe(n, e, s, a);
						}
						break;
					case 1: {
						const t = i[h - 1], n = t.ut * _;
						l.lineTo(s, n), e && (f += Math.abs(v._t - t._t) * o), u !== c && (p(u, v), l.lineTo(s, n)), l.lineTo(s, a), e && (f += Math.abs(v.ut - t.ut) * _);
						break;
					}
					case 2: {
						const [t, n] = ge(i, h), r = t._t * o, u = t.ut * _, c = n._t * o, d = n.ut * _;
						if (l.bezierCurveTo(r, u, c, d, s, a), e) {
							const t = i[h - 1], n = t._t * o, e = t.ut * _, l = pe(n, e, s, a), p = pe(n, e, r, u) + pe(r, u, c, d) + pe(c, d, s, a);
							f += (l + p) / 2;
						}
						break;
					}
				}
				1 !== n && u !== c && (p(u, v), l.moveTo(s, a));
			}
			(d !== v || d === v && 1 === n) && h(t, c, d, v), e && (l.lineDashOffset = 0);
		}
	}
	function me(t, i) {
		const n = i._t - t._t;
		return 0 !== n ? (i.ut - t.ut) / n : 0;
	}
	function we(t, i, n, s) {
		return null === i ? s : function(t, i, n, s) {
			if (t <= 0 || n <= 0) return 0;
			const e = (i * n + s * t) / (t + n);
			return (Math.sign(i) + Math.sign(s)) * Math.min(Math.abs(i), Math.abs(s), .5 * Math.abs(e));
		}(Math.abs(i._t - t._t), me(t, i), n, s);
	}
	function Me(t, i, n) {
		return {
			_t: t._t + i,
			ut: t.ut + i * n
		};
	}
	function ge(t, i) {
		const n = t[i - 1], s = t[i], e = s._t - n._t, r = me(n, s), h = i > 1 ? t[i - 2] : null, a = i < t.length - 1 ? t[i + 1] : null, l = e / 3;
		return [Me(n, l, we(n, h, e, r)), Me(s, -l, we(s, a, e, r))];
	}
	function be(t, i) {
		const n = t.context;
		n.strokeStyle = i, n.stroke();
	}
	var Se = class extends R {
		constructor() {
			super(...arguments), this.rt = null;
		}
		ht(t) {
			this.rt = t;
		}
		et(t) {
			if (null === this.rt) return;
			const { ot: i, lt: n, Tb: s, Rb: e, ct: r, Zt: h, Db: l } = this.rt;
			if (null === n) return;
			const o = t.context;
			o.lineCap = "butt", o.lineWidth = r * t.verticalPixelRatio;
			const _ = a(o, h);
			o.lineJoin = "round";
			const u = this.Ib.bind(this), c = function(t) {
				return t.reduce((t, i) => t + i, 0);
			}(_);
			void 0 !== e && ve(t, i, e, n, s, u, be, c), l && function(t, i, n, s, e) {
				if (s.to - s.from <= 0) return;
				const { horizontalPixelRatio: r, verticalPixelRatio: h, context: a } = t;
				let l = null;
				const o = Math.max(1, Math.floor(r)) % 2 / 2, _ = n * h + o;
				for (let n = s.to - 1; n >= s.from; --n) {
					const s = i[n];
					if (s) {
						const i = e(t, s);
						i !== l && (null !== l && a.fill(), a.beginPath(), a.fillStyle = i, l = i);
						const n = Math.round(s._t * r) + o, u = s.ut * h;
						a.moveTo(n, u), a.arc(n, u, _, 0, 2 * Math.PI);
					}
				}
				a.fill();
			}(t, i, l, n, u);
		}
	};
	var xe = class extends Se {
		Ib(t, i) {
			return i.vt;
		}
	};
	function Ce(t, i, n, s, e) {
		const r = 1 - e;
		return r * r * r * t + 3 * r * r * e * i + 3 * r * e * e * n + e * e * e * s;
	}
	function ye(t, i, n, s, e, r, h, a) {
		switch (e) {
			case 1: {
				const e = ks(t, i, n._t, n.ut, s._t, n.ut), r = ks(t, i, s._t, n.ut, s._t, s.ut), h = Math.min(e, r);
				return h <= a ? h : null;
			}
			case 2: {
				const [e, l] = ge(r, h), o = function(t, i, n) {
					let s = Number.POSITIVE_INFINITY, e = n[0];
					for (let r = 1; r <= 12; r++) {
						const h = r / 12, a = {
							_t: Ce(n[0]._t, n[1]._t, n[2]._t, n[3]._t, h),
							ut: Ce(n[0].ut, n[1].ut, n[2].ut, n[3].ut, h)
						};
						s = Math.min(s, ks(t, i, e._t, e.ut, a._t, a.ut)), e = a;
					}
					return s;
				}(t, i, [
					n,
					e,
					l,
					s
				]);
				return o <= a ? o : null;
			}
			default: {
				const e = ks(t, i, n._t, n.ut, s._t, s.ut);
				return e <= a ? e : null;
			}
		}
	}
	var Pe = class extends As {
		constructor(t, i) {
			super(t, i, !0);
		}
		Hg(t, i, n) {
			i.Ic(this.Ig, b(this.Vg)), t.Xo(this.Ig, n, b(this.Vg));
		}
		Vb(t, i) {
			return {
				wt: t,
				Mt: i,
				_t: NaN,
				ut: NaN
			};
		}
		Fg() {
			const t = this.le.xa();
			this.Ig = this.le.$a().Eh().map((i) => {
				let n;
				if ((i.Gr ?? 1) > 1) {
					const t = i.Wt[1], s = i.Wt[2], e = i.Wt[3];
					n = Math.abs(t - e) > Math.abs(s - e) ? t : s;
				} else n = i.Wt[3];
				return this.Bb(i.$n, n, t);
			});
		}
	};
	var ke = class extends Pe {
		zg(t, i) {
			const n = this.le.N();
			return function(t, i, n, s, e, r, h, a = 0, l = 0) {
				if (null === i || i.from >= i.to || 0 === t.length) return null;
				const o = Math.max(r / 2, h ?? 0) + l;
				let _ = Number.POSITIVE_INFINITY;
				if (void 0 !== h) {
					const e = h + l, r = xs(t, n - e, i.from, i.to), a = Cs(t, n + e, r, i.to);
					for (let i = r; i < a; i++) {
						const e = t[i];
						if (!Ps(n, e._t, e._t, h + l)) continue;
						const r = Math.hypot(n - e._t, s - e.ut);
						r <= h + l && (_ = Math.min(_, r));
					}
				}
				if (i.to - i.from < 2) {
					const e = t[i.from], r = Math.max(a / 2, o), h = ks(n, s, e._t - r, e.ut, e._t + r, e.ut);
					return h <= o && (_ = Math.min(_, h)), Number.isFinite(_) ? ys(_, 2, "series-point") : null;
				}
				let u = Number.POSITIVE_INFINITY;
				const c = xs(t, n - o, i.from, i.to), d = Cs(t, n + o, c, i.to), f = Math.max(i.from + 1, c), p = Math.min(i.to, d + 1);
				for (let i = f; i < p; i++) {
					const r = t[i - 1], h = t[i];
					if (!Ps(n, r._t, h._t, o)) continue;
					const a = ye(n, s, r, h, e, t, i, o);
					null !== a && (u = Math.min(u, a));
				}
				return Number.isFinite(_) ? ys(_, 2, "series-point") : Number.isFinite(u) ? ys(u, 1, "series-line") : null;
			}(this.Ig, this.Vg, t, i, n.lineType, n.lineVisible ? n.lineWidth : 1, n.pointMarkersVisible ? n.pointMarkersRadius || n.lineWidth / 2 + 2 : void 0, this.oe.Et().wl(), n.hitTestTolerance);
		}
	};
	var Te = class extends ke {
		constructor() {
			super(...arguments), this.Lg = new xe();
		}
		Bb(t, i, n) {
			return {
				...this.Vb(t, i),
				...n.xh(t)
			};
		}
		Ug() {
			const t = this.le.N(), i = {
				ot: this.Ig,
				Zt: t.lineStyle,
				Rb: t.lineVisible ? t.lineType : void 0,
				ct: t.lineWidth,
				Db: t.pointMarkersVisible ? t.pointMarkersRadius || t.lineWidth / 2 + 2 : void 0,
				lt: this.Vg,
				Tb: this.oe.Et().wl()
			};
			this.Lg.ht(i);
		}
	};
	const Re = {
		type: "Line",
		isBuiltIn: !0,
		defaultOptions: {
			color: "#2196f3",
			lineStyle: 0,
			lineWidth: 3,
			lineType: 0,
			lineVisible: !0,
			crosshairMarkerVisible: !0,
			crosshairMarkerRadius: 4,
			crosshairMarkerBorderColor: "",
			crosshairMarkerBorderWidth: 2,
			crosshairMarkerBackgroundColor: "",
			lastPriceAnimation: 0,
			pointMarkersVisible: !1
		},
		bb: (t, i) => new Te(t, i)
	};
	var tr = class extends As {
		constructor(t, i) {
			super(t, i, !1);
		}
		zg(t, i) {
			return Is(this.Ig, this.Vg, t, i, this.oe.Et().wl(), this.le.N().hitTestTolerance, (t, i) => {
				i[0] = t.i_, i[1] = t.n_;
			});
		}
		Hg(t, i, n) {
			i.Ic(this.Ig, b(this.Vg)), t.Qo(this.Ig, n, b(this.Vg));
		}
		wS(t, i, n) {
			return {
				wt: t,
				qr: i.Wt[0],
				Yr: i.Wt[1],
				Kr: i.Wt[2],
				Zr: i.Wt[3],
				_t: NaN,
				t_: NaN,
				i_: NaN,
				n_: NaN,
				s_: NaN
			};
		}
		Fg() {
			const t = this.le.xa();
			this.Ig = this.le.$a().Eh().map((i) => this.Bb(i.$n, i, t));
		}
	};
	var sr = class extends R {
		constructor() {
			super(...arguments), this.qt = null, this.dS = 0;
		}
		ht(t) {
			this.qt = t;
		}
		et(t) {
			if (null === this.qt || 0 === this.qt.Un.length || null === this.qt.lt) return;
			const { horizontalPixelRatio: i } = t;
			if (this.dS = function(t, i) {
				if (t >= 2.5 && t <= 4) return Math.floor(3 * i);
				const n = 1 - .2 * Math.atan(Math.max(4, t) - 4) / (.5 * Math.PI), s = Math.floor(t * n * i), e = Math.floor(t * i);
				return Math.max(Math.floor(i), Math.min(s, e));
			}(this.qt.wl, i), this.dS >= 2) Math.floor(i) % 2 != this.dS % 2 && this.dS--;
			const n = this.qt.Un;
			this.qt.MS && this.gS(t, n, this.qt.lt), this.qt.gi && this.Lm(t, n, this.qt.lt);
			const s = this.bS(i);
			(!this.qt.gi || this.dS > 2 * s) && this.SS(t, n, this.qt.lt);
		}
		gS(t, i, n) {
			if (null === this.qt) return;
			const { context: s, horizontalPixelRatio: e, verticalPixelRatio: r } = t;
			let h = "", a = Math.min(Math.floor(e), Math.floor(this.qt.wl * e));
			a = Math.max(Math.floor(e), Math.min(a, this.dS));
			const l = Math.floor(.5 * a);
			let o = null;
			for (let t = n.from; t < n.to; t++) {
				const n = i[t];
				n.hh !== h && (s.fillStyle = n.hh, h = n.hh);
				const _ = Math.round(Math.min(n.t_, n.s_) * r), u = Math.round(Math.max(n.t_, n.s_) * r), c = Math.round(n.i_ * r), d = Math.round(n.n_ * r);
				let f = Math.round(e * n._t) - l;
				const p = f + a - 1;
				null !== o && (f = Math.max(o + 1, f), f = Math.min(f, p));
				const v = p - f + 1;
				s.fillRect(f, c, v, _ - c), s.fillRect(f, u + 1, v, d - u), o = p;
			}
		}
		bS(t) {
			let i = Math.floor(1 * t);
			this.dS <= 2 * i && (i = Math.floor(.5 * (this.dS - 1)));
			const n = Math.max(Math.floor(t), i);
			return this.dS <= 2 * n ? Math.max(Math.floor(t), Math.floor(1 * t)) : n;
		}
		Lm(t, i, n) {
			if (null === this.qt) return;
			const { context: s, horizontalPixelRatio: e, verticalPixelRatio: r } = t;
			let h = "";
			const a = this.bS(e);
			let l = null;
			for (let t = n.from; t < n.to; t++) {
				const n = i[t];
				n.rh !== h && (s.fillStyle = n.rh, h = n.rh);
				let o = Math.round(n._t * e) - Math.floor(.5 * this.dS);
				const _ = o + this.dS - 1, u = Math.round(Math.min(n.t_, n.s_) * r), c = Math.round(Math.max(n.t_, n.s_) * r);
				if (null !== l && (o = Math.max(l + 1, o), o = Math.min(o, _)), this.qt.wl * e > 2 * a) L(s, o, u, _ - o + 1, c - u + 1, a);
				else {
					const t = _ - o + 1;
					s.fillRect(o, u, t, c - u + 1);
				}
				l = _;
			}
		}
		SS(t, i, n) {
			if (null === this.qt) return;
			const { context: s, horizontalPixelRatio: e, verticalPixelRatio: r } = t;
			let h = "";
			const a = this.bS(e);
			for (let t = n.from; t < n.to; t++) {
				const n = i[t];
				let l = Math.round(Math.min(n.t_, n.s_) * r), o = Math.round(Math.max(n.t_, n.s_) * r), _ = Math.round(n._t * e) - Math.floor(.5 * this.dS), u = _ + this.dS - 1;
				if (n.eh !== h) {
					const t = n.eh;
					s.fillStyle = t, h = t;
				}
				this.qt.gi && (_ += a, l += a, u -= a, o -= a), l > o || s.fillRect(_, l, u - _ + 1, o - l + 1);
			}
		}
	};
	var er = class extends tr {
		constructor() {
			super(...arguments), this.Lg = new sr();
		}
		Bb(t, i, n) {
			return {
				...this.wS(t, i, n),
				...n.xh(t)
			};
		}
		Ug() {
			const t = this.le.N();
			this.Lg.ht({
				Un: this.Ig,
				wl: this.oe.Et().wl(),
				MS: t.wickVisible,
				gi: t.borderVisible,
				lt: this.Vg
			});
		}
	};
	const rr = {
		type: "Candlestick",
		isBuiltIn: !0,
		defaultOptions: {
			upColor: "#26a69a",
			downColor: "#ef5350",
			wickVisible: !0,
			borderVisible: !0,
			borderColor: "#378658",
			borderUpColor: "#26a69a",
			borderDownColor: "#ef5350",
			wickColor: "#737375",
			wickUpColor: "#26a69a",
			wickDownColor: "#ef5350"
		},
		bb: (t, i) => new er(t, i)
	};
	var hr = class extends R {
		constructor() {
			super(...arguments), this.qt = null, this.xS = [];
		}
		ht(t) {
			this.qt = t, this.xS = [];
		}
		et({ context: t, horizontalPixelRatio: i, verticalPixelRatio: n }) {
			if (null === this.qt || 0 === this.qt.ot.length || null === this.qt.lt) return;
			this.xS.length || this.CS(i);
			const s = Math.max(1, Math.floor(n)), e = Math.round(this.qt.yS * n) - Math.floor(s / 2), r = e + s;
			for (let i = this.qt.lt.from; i < this.qt.lt.to; i++) {
				const h = this.qt.ot[i], a = this.xS[i - this.qt.lt.from], l = Math.round(h.ut * n);
				let o, _;
				t.fillStyle = h.eh, l <= e ? (o = l, _ = r) : (o = e, _ = l - Math.floor(s / 2) + s), t.fillRect(a.Fa, o, a.bi - a.Fa + 1, _ - o);
			}
		}
		CS(t) {
			if (null === this.qt || 0 === this.qt.ot.length || null === this.qt.lt) return void (this.xS = []);
			const i = Math.ceil(this.qt.wl * t) <= 1 ? 0 : Math.max(1, Math.floor(t)), n = Math.round(this.qt.wl * t) - i;
			this.xS = new Array(this.qt.lt.to - this.qt.lt.from);
			for (let i = this.qt.lt.from; i < this.qt.lt.to; i++) {
				const s = this.qt.ot[i], e = Math.round(s._t * t);
				let r, h;
				if (n % 2) {
					const t = (n - 1) / 2;
					r = e - t, h = e + t;
				} else {
					const t = n / 2;
					r = e - t, h = e + t - 1;
				}
				this.xS[i - this.qt.lt.from] = {
					Fa: r,
					bi: h,
					PS: e,
					de: s._t * t,
					wt: s.wt
				};
			}
			for (let t = this.qt.lt.from + 1; t < this.qt.lt.to; t++) {
				const n = this.xS[t - this.qt.lt.from], s = this.xS[t - this.qt.lt.from - 1];
				n.wt === s.wt + 1 && n.Fa - s.bi !== i + 1 && (s.PS > s.de ? s.bi = n.Fa - i - 1 : n.Fa = s.bi + i + 1);
			}
			let s = Math.ceil(this.qt.wl * t);
			for (let t = this.qt.lt.from; t < this.qt.lt.to; t++) {
				const i = this.xS[t - this.qt.lt.from];
				i.bi < i.Fa && (i.bi = i.Fa);
				const n = i.bi - i.Fa + 1;
				s = Math.min(n, s);
			}
			if (i > 0 && s < 4) for (let t = this.qt.lt.from; t < this.qt.lt.to; t++) {
				const i = this.xS[t - this.qt.lt.from];
				i.bi - i.Fa + 1 > s && (i.PS > i.de ? i.bi -= 1 : i.Fa += 1);
			}
		}
	};
	var ar = class extends Pe {
		constructor() {
			super(...arguments), this.Lg = new hr();
		}
		zg(t, i) {
			const n = this.le.Ft().Nt(this.le.N().base, u(this.le.Lt()).Wt);
			return null === n ? null : Is(this.Ig, this.Vg, t, i, this.oe.Et().wl(), this.le.N().hitTestTolerance, (t, i) => {
				i[0] = t.ut, i[1] = n;
			});
		}
		Bb(t, i, n) {
			return {
				...this.Vb(t, i),
				...n.xh(t)
			};
		}
		Ug() {
			const t = {
				ot: this.Ig,
				wl: this.oe.Et().wl(),
				lt: this.Vg,
				yS: this.le.Ft().Nt(this.le.N().base, u(this.le.Lt()).Wt)
			};
			this.Lg.ht(t);
		}
	};
	const lr = {
		type: "Histogram",
		isBuiltIn: !0,
		defaultOptions: {
			color: "#26a69a",
			base: 0
		},
		bb: (t, i) => new ar(t, i)
	};
	({ ...e });
	// src/shared/board.ts
	const BOARD_INTERVALS = [
		"5m",
		"15m",
		"60m",
		"1d",
		"1wk",
		"1mo"
	];
	const BOARD_INDICATORS = [
		"MA",
		"VOL",
		"MACD",
		"KDJ"
	];
	const DEFAULT_BOARD = {
		interval: "1d",
		indicators: [
			"MA",
			"VOL",
			"MACD"
		]
	};
	function resolveCandleColors(stealth, globalScheme) {
		if (stealth) return {
			up: "#b2b7c2",
			down: "#5e6472",
			flat: "#8b92a0"
		};
		return globalScheme ? {
			up: "#089981",
			down: "#f23645",
			flat: "#787b86"
		} : {
			up: "#f23645",
			down: "#089981",
			flat: "#787b86"
		};
	}
	function parseBoardDocument(text) {
		let raw;
		try {
			raw = JSON.parse(text || "{}");
		} catch {
			return {
				...DEFAULT_BOARD,
				indicators: [...DEFAULT_BOARD.indicators]
			};
		}
		if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {
			...DEFAULT_BOARD,
			indicators: [...DEFAULT_BOARD.indicators]
		};
		const input = raw;
		const interval = BOARD_INTERVALS.includes(input.interval) ? input.interval : DEFAULT_BOARD.interval;
		const indicators = Array.isArray(input.indicators) ? [...new Set(input.indicators.filter((item) => typeof item === "string"))].filter((item) => BOARD_INDICATORS.includes(item)) : [...DEFAULT_BOARD.indicators];
		return {
			...typeof input.selectedId === "string" && input.selectedId ? { selectedId: input.selectedId } : {},
			interval,
			indicators
		};
	}
	function serializeBoardDocument(document) {
		return JSON.stringify(document);
	}
	// src/shared/indicators.ts
	/**
	* 压缩成交量序列中的极端离群值，供副图渲染使用（不修改原始行情数据）。
	*
	* Yahoo 兜底源对部分 A 股指数（如上证 000001.SS）会出现单位跳变：历史 bar 的
	* volume 约 4.6 万（万手口径），当日 bar 却是 21 亿（股口径），两者在同一序列
	* 里差数千倍，会把自动缩放撑爆、其余所有柱子压成贴地横线。此处按正值序列的
	* P90×3 封顶：正常行情的最大值与 P90 之比通常 < 3，不受影响；只有单位跳变或
	* 单日异常巨量时才把离群柱压到封顶值，保证其余柱子的相对高低仍可读。
	*/
	function sanitizeVolumeValues(values) {
		const positives = values.filter((value) => Number.isFinite(value) && value > 0).sort((a, b) => a - b);
		if (positives.length < 8) return values.map((value) => Number.isFinite(value) && value > 0 ? value : 0);
		const cap = positives[Math.floor(.9 * (positives.length - 1))] * 3;
		if (positives[positives.length - 1] <= cap) return values.map((value) => Number.isFinite(value) && value > 0 ? value : 0);
		return values.map((value) => {
			if (!Number.isFinite(value) || value <= 0) return 0;
			return Math.min(value, cap);
		});
	}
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
	// src/shared/html.ts
	const HTML_ENTITIES = {
		"&": "&amp;",
		"<": "&lt;",
		">": "&gt;",
		"\"": "&quot;",
		"'": "&#39;"
	};
	/** 转义进入 innerHTML 的文本与属性值。 */
	function escapeHtml(value) {
		return String(value ?? "").replace(/[&<>"']/g, (char) => HTML_ENTITIES[char] ?? char);
	}
	// src/shared/treemap.ts
	function worstAspect(weights, side) {
		let sum = 0;
		let max = 0;
		let min = Number.POSITIVE_INFINITY;
		for (const weight of weights) {
			sum += weight;
			max = Math.max(max, weight);
			min = Math.min(min, weight);
		}
		if (sum <= 0) return Number.POSITIVE_INFINITY;
		const sideSquared = side * side;
		return Math.max(sideSquared * max / (sum * sum), sum * sum / (sideSquared * min));
	}
	/**
	* Squarified treemap：按数值面积布局，并尽量让每个矩形接近正方形。
	* 返回的坐标以 0–100 归一化，由渲染层用百分比落位，避免频繁测量 DOM。
	*/
	function layoutTreemap(items, width = 100, height = 100) {
		const sorted = items.filter((item) => Number.isFinite(item.value) && item.value > 0).sort((a, b) => b.value - a.value);
		if (sorted.length === 0) return [];
		const scale = width * height / sorted.reduce((sum, item) => sum + item.value, 0);
		const weighted = sorted.map((item) => ({
			item,
			weight: item.value * scale
		}));
		const tiles = [];
		let x = 0;
		let y = 0;
		let remainingWidth = width;
		let remainingHeight = height;
		let row = [];
		let rowWeights = [];
		const flushRow = () => {
			if (row.length === 0) return;
			const rowArea = rowWeights.reduce((sum, weight) => sum + weight, 0);
			const vertical = remainingWidth >= remainingHeight;
			const thickness = rowArea / Math.max(vertical ? remainingHeight : remainingWidth, 1e-4);
			let cursor = vertical ? y : x;
			for (const entry of row) {
				const length = entry.weight / Math.max(thickness, 1e-4);
				const tileWidth = vertical ? thickness : length;
				const tileHeight = vertical ? length : thickness;
				tiles.push({
					id: entry.item.id,
					label: entry.item.label,
					value: entry.item.value,
					changePercent: entry.item.changePercent,
					x: vertical ? x : cursor,
					y: vertical ? cursor : y,
					width: tileWidth,
					height: tileHeight
				});
				cursor += length;
			}
			if (vertical) {
				x += thickness;
				remainingWidth -= thickness;
			} else {
				y += thickness;
				remainingHeight -= thickness;
			}
			row = [];
			rowWeights = [];
		};
		for (const entry of weighted) {
			const side = Math.min(remainingWidth, remainingHeight);
			const currentWorst = rowWeights.length > 0 ? worstAspect(rowWeights, side) : Number.POSITIVE_INFINITY;
			const nextWorst = worstAspect([...rowWeights, entry.weight], side);
			if (row.length > 0 && nextWorst > currentWorst) flushRow();
			row.push(entry);
			rowWeights.push(entry.weight);
		}
		flushRow();
		return tiles;
	}
	// src/shared/catalog.ts
	/** 腾讯美股代码带交易所后缀（如 BRK.A.N / NVDA.OQ），Yahoo 使用 BRK-A / NVDA。 */
	function normalizeUsSymbol(raw) {
		return raw.trim().replace(/^US:/i, "").toUpperCase().replace(/\.(N|OQ|AM|PS|P)$/i, "").replace(/^([A-Z][A-Z0-9]*)\.([A-Z])$/, "$1-$2");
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
	// src/panel/bridge.ts
	function isRunningInOrca() {
		return Boolean(window.orca?.plugin?.request);
	}
	function isEditorSurface() {
		return Boolean(window.orca?.document?.session);
	}
	function onDocumentVisibility(cb) {
		document.addEventListener("visibilitychange", () => {
			if (document.visibilityState === "visible") cb();
		});
	}
	async function openBoardDocument() {
		const api = window.orca?.document;
		if (!api?.session) return null;
		return api.session({
			decode: (content) => content.kind === "text" && typeof content.text === "string" ? parseBoardDocument(content.text) : parseBoardDocument(""),
			encode: (value) => ({
				kind: "text",
				text: serializeBoardDocument(value)
			}),
			merge: (_base, outside) => outside
		});
	}
	/** 脱离 Orca 独立在浏览器打开 panel/index.html 时的演示数据兜底 */
	const previewState = {
		watchlist: {
			items: [...DEFAULT_WATCHLIST],
			pinnedIds: [
				"CN:sh600519",
				"US:NVDA",
				"COMMODITY:GC=F"
			],
			selectedId: "CN:sh600519"
		},
		quotes: {},
		globalInstruments: GLOBAL_INSTRUMENTS,
		settings: {
			refreshIntervalSec: 5,
			colorScheme: "cn",
			statusBarMode: "multiple",
			stealthMode: false
		},
		lastUpdatedAt: Date.now()
	};
	function buildMockQuotes() {
		const seeds = {
			"CN:sh600519": [1528.5, 1.42],
			"CN:sz300750": [268.4, -.65],
			"HK:00700": [412.6, 1.88],
			"US:NVDA": [142.35, 2.34],
			"US:AAPL": [236.8, .52],
			"COMMODITY:GC=F": [2664.2, .78],
			"COMMODITY:CL=F": [69.45, -1.12],
			"COMMODITY:BZ=F": [73.18, -.94],
			"COMMODITY:SI=F": [31.25, 1.05],
			"CN:sh000001": [3356.8, .64],
			"CN:sh000300": [4013.84, .49],
			"CN:sh000688": [1366.16, 2.84],
			"CN:sz399006": [2245.1, 1.18],
			"IDX:^HSI": [19842, .92],
			"IDX:^N225": [39120.5, .45],
			"IDX:^KS11": [2512.3, -.28],
			"IDX:^GSPC": [6048.2, .56],
			"IDX:^IXIC": [19420.6, .91],
			"IDX:^DJI": [44810.4, .31],
			"IDX:^GDAXI": [19620.1, .44],
			"IDX:^FTSE": [8312.4, -.15],
			"IDX:^VIX": [13.85, -3.42],
			"IDX:DX-Y.NYB": [106.12, .18],
			"CN:sh688981": [122.48, 6.12],
			"CN:sh688256": [1010.66, .56],
			"CN:sz002371": [416.8, 2.88],
			"CN:sh603501": [137.25, 3.47],
			"CN:sh688012": [286.4, 4.05],
			"CN:sz002049": [82.36, 2.14],
			"CN:sh688396": [51.82, 1.83],
			"CN:sz300661": [96.45, 3.92],
			"CN:sz002475": [48.62, 4.21],
			"CN:sh600584": [43.18, 3.56],
			"CN:sz000725": [4.67, 2.41],
			"CN:sh601138": [62.35, 5.18]
		};
		const all = [...previewState.watchlist.items, ...GLOBAL_INSTRUMENTS];
		const out = {};
		for (const inst of all) {
			const [base, pct] = seeds[inst.id] || [100, .25];
			const prevClose = base / (1 + pct / 100);
			out[inst.id] = {
				id: inst.id,
				code: inst.code,
				name: inst.name,
				market: inst.market,
				price: base,
				prevClose: Number(prevClose.toFixed(2)),
				change: Number((base - prevClose).toFixed(2)),
				changePercent: pct,
				open: Number((prevClose * 1.002).toFixed(2)),
				high: Number((base * 1.012).toFixed(2)),
				low: Number((base * .988).toFixed(2)),
				volume: 128e4,
				currency: inst.currency,
				marketState: "OPEN",
				updatedAt: Date.now(),
				source: "fallback"
			};
		}
		return out;
	}
	const PREVIEW_BOARD_SEEDS = [
		{
			board: {
				code: "BK1201",
				name: "电子",
				price: 10395.53,
				changePercent: 2.94,
				volume: 61541068,
				amount: 209813992942,
				turnoverRate: 1.65,
				netInflow: 2655587328
			},
			stocks: [
				{
					code: "002475",
					name: "立讯精密",
					market: 0,
					price: 48.62,
					changePercent: 4.21,
					amount: 6821e6
				},
				{
					code: "600584",
					name: "长电科技",
					market: 1,
					price: 43.18,
					changePercent: 3.56,
					amount: 451e7
				},
				{
					code: "000725",
					name: "京东方A",
					market: 0,
					price: 4.67,
					changePercent: 2.41,
					amount: 336e7
				},
				{
					code: "601138",
					name: "工业富联",
					market: 1,
					price: 62.35,
					changePercent: 5.18,
					amount: 914e7
				},
				{
					code: "002241",
					name: "歌尔股份",
					market: 0,
					price: 27.84,
					changePercent: 3.02,
					amount: 318e7
				},
				{
					code: "300433",
					name: "蓝思科技",
					market: 0,
					price: 29.63,
					changePercent: 2.76,
					amount: 276e7
				},
				{
					code: "688981",
					name: "中芯国际",
					market: 1,
					price: 122.48,
					changePercent: 6.12,
					amount: 1054e7
				},
				{
					code: "000100",
					name: "TCL科技",
					market: 0,
					price: 4.52,
					changePercent: 1.57,
					amount: 198e7
				}
			]
		},
		{
			board: {
				code: "BK1036",
				name: "半导体",
				price: 2146.9,
				changePercent: 3.18,
				volume: 17989685,
				amount: 116104659505,
				turnoverRate: 1.9,
				netInflow: 2453124608
			},
			stocks: [
				{
					code: "688981",
					name: "中芯国际",
					market: 1,
					price: 122.48,
					changePercent: 6.12,
					amount: 1054e7
				},
				{
					code: "688256",
					name: "寒武纪",
					market: 1,
					price: 1010.66,
					changePercent: .56,
					amount: 5546e6
				},
				{
					code: "002371",
					name: "北方华创",
					market: 0,
					price: 416.8,
					changePercent: 2.88,
					amount: 462e7
				},
				{
					code: "603501",
					name: "韦尔股份",
					market: 1,
					price: 137.25,
					changePercent: 3.47,
					amount: 386e7
				},
				{
					code: "688012",
					name: "中微公司",
					market: 1,
					price: 286.4,
					changePercent: 4.05,
					amount: 358e7
				},
				{
					code: "002049",
					name: "紫光国微",
					market: 0,
					price: 82.36,
					changePercent: 2.14,
					amount: 245e7
				},
				{
					code: "688396",
					name: "华润微",
					market: 1,
					price: 51.82,
					changePercent: 1.83,
					amount: 128e7
				},
				{
					code: "300661",
					name: "圣邦股份",
					market: 0,
					price: 96.45,
					changePercent: 3.92,
					amount: 186e7
				}
			]
		},
		{
			board: {
				code: "BK1207",
				name: "计算机",
				price: 7131.76,
				changePercent: 2.08,
				volume: 60490168,
				amount: 98063515895,
				turnoverRate: 2.92,
				netInflow: -1144764672
			},
			stocks: [
				{
					code: "002261",
					name: "拓维信息",
					market: 0,
					price: 34.41,
					changePercent: 4.27,
					amount: 725e7
				},
				{
					code: "600570",
					name: "恒生电子",
					market: 1,
					price: 22.88,
					changePercent: 1.69,
					amount: 977e6
				},
				{
					code: "300033",
					name: "同花顺",
					market: 0,
					price: 201.67,
					changePercent: 1.34,
					amount: 732e6
				},
				{
					code: "688111",
					name: "金山办公",
					market: 1,
					price: 318.6,
					changePercent: 2.46,
					amount: 196e7
				},
				{
					code: "300454",
					name: "深信服",
					market: 0,
					price: 129.38,
					changePercent: -1.3,
					amount: 753e6
				},
				{
					code: "002230",
					name: "科大讯飞",
					market: 0,
					price: 56.74,
					changePercent: 3.15,
					amount: 318e7
				},
				{
					code: "600588",
					name: "用友网络",
					market: 1,
					price: 14.82,
					changePercent: 1.44,
					amount: 618e6
				},
				{
					code: "688507",
					name: "索辰科技",
					market: 1,
					price: 190.72,
					changePercent: 7.45,
					amount: 998e6
				}
			]
		},
		{
			board: {
				code: "BK1205",
				name: "机械设备",
				price: 3893.3,
				changePercent: 3.23,
				volume: 39295570,
				amount: 69383900811,
				turnoverRate: 1.23,
				netInflow: 3471803648
			},
			stocks: [
				{
					code: "600031",
					name: "三一重工",
					market: 1,
					price: 20.36,
					changePercent: 2.17,
					amount: 286e7
				},
				{
					code: "000425",
					name: "徐工机械",
					market: 0,
					price: 10.28,
					changePercent: 3.29,
					amount: 197e7
				},
				{
					code: "300124",
					name: "汇川技术",
					market: 0,
					price: 68.12,
					changePercent: 4.16,
					amount: 325e7
				},
				{
					code: "688041",
					name: "海光信息",
					market: 1,
					price: 213.5,
					changePercent: 5.02,
					amount: 582e7
				},
				{
					code: "002008",
					name: "大族激光",
					market: 0,
					price: 37.92,
					changePercent: 2.83,
					amount: 162e7
				},
				{
					code: "601766",
					name: "中国中车",
					market: 1,
					price: 7.52,
					changePercent: 1.08,
					amount: 145e7
				},
				{
					code: "300450",
					name: "先导智能",
					market: 0,
					price: 34.15,
					changePercent: 3.74,
					amount: 118e7
				},
				{
					code: "601100",
					name: "恒立液压",
					market: 1,
					price: 78.4,
					changePercent: 2.05,
					amount: 968e6
				}
			]
		},
		{
			board: {
				code: "BK1215",
				name: "通信",
				price: 6194.12,
				changePercent: 2.43,
				volume: 18895614,
				amount: 62316992426,
				turnoverRate: 1.04,
				netInflow: 1175681792
			},
			stocks: [
				{
					code: "000063",
					name: "中兴通讯",
					market: 0,
					price: 37.86,
					changePercent: 3.21,
					amount: 246e7
				},
				{
					code: "600941",
					name: "中国移动",
					market: 1,
					price: 108.4,
					changePercent: .62,
					amount: 182e7
				},
				{
					code: "601728",
					name: "中国电信",
					market: 1,
					price: 7.12,
					changePercent: .85,
					amount: 112e7
				},
				{
					code: "002281",
					name: "光迅科技",
					market: 0,
					price: 62.35,
					changePercent: 5.68,
					amount: 218e7
				},
				{
					code: "300308",
					name: "中际旭创",
					market: 0,
					price: 186.7,
					changePercent: 6.42,
					amount: 612e7
				},
				{
					code: "300502",
					name: "新易盛",
					market: 0,
					price: 128.42,
					changePercent: 4.77,
					amount: 405e7
				},
				{
					code: "600050",
					name: "中国联通",
					market: 1,
					price: 5.42,
					changePercent: 1.12,
					amount: 968e6
				},
				{
					code: "600498",
					name: "烽火通信",
					market: 1,
					price: 23.18,
					changePercent: 2.34,
					amount: 745e6
				}
			]
		},
		{
			board: {
				code: "BK0478",
				name: "有色金属",
				price: 20932.44,
				changePercent: 4.05,
				volume: 30260874,
				amount: 47797920212,
				turnoverRate: 1.33,
				netInflow: 3671218688
			},
			stocks: [
				{
					code: "601899",
					name: "紫金矿业",
					market: 1,
					price: 28.64,
					changePercent: 4.82,
					amount: 536e7
				},
				{
					code: "002460",
					name: "赣锋锂业",
					market: 0,
					price: 42.18,
					changePercent: 3.16,
					amount: 218e7
				},
				{
					code: "603799",
					name: "华友钴业",
					market: 1,
					price: 58.24,
					changePercent: 5.27,
					amount: 296e7
				},
				{
					code: "600547",
					name: "山东黄金",
					market: 1,
					price: 39.26,
					changePercent: 6.08,
					amount: 254e7
				},
				{
					code: "600988",
					name: "赤峰黄金",
					market: 1,
					price: 26.52,
					changePercent: 5.84,
					amount: 186e7
				},
				{
					code: "002466",
					name: "天齐锂业",
					market: 0,
					price: 42.85,
					changePercent: 2.66,
					amount: 162e7
				},
				{
					code: "000630",
					name: "铜陵有色",
					market: 0,
					price: 4.62,
					changePercent: 2.92,
					amount: 124e7
				},
				{
					code: "601600",
					name: "中国铝业",
					market: 1,
					price: 8.74,
					changePercent: 3.51,
					amount: 196e7
				}
			]
		}
	];
	function buildPreviewBoardsPayload() {
		const boards = PREVIEW_BOARD_SEEDS.map((item) => item.board);
		const topLevel = boards.filter((board) => board.code !== "BK1036");
		return {
			boards,
			updatedAt: Date.now(),
			source: "eastmoney",
			totalAmount: topLevel.reduce((sum, board) => sum + board.amount, 0),
			totalVolume: topLevel.reduce((sum, board) => sum + board.volume, 0)
		};
	}
	function buildPreviewBoardPayload(code) {
		const seed = PREVIEW_BOARD_SEEDS.find((item) => item.board.code === code) || PREVIEW_BOARD_SEEDS[0];
		const boardInstrument = {
			id: `BK:${seed.board.code.slice(2)}`,
			code: seed.board.code,
			name: seed.board.name,
			market: "CN",
			eastmoneySecId: `90.${seed.board.code}`,
			yahooSymbol: seed.board.code,
			currency: "CNY"
		};
		return {
			board: seed.board,
			bars: buildMockBars(boardInstrument, void 0, "1d"),
			stocks: seed.stocks.map((stock) => ({
				code: stock.code,
				name: stock.name,
				secId: `${stock.market}.${stock.code}`,
				price: stock.price,
				changePercent: stock.changePercent,
				volume: Math.round(stock.amount / Math.max(stock.price, .01)),
				amount: stock.amount,
				turnoverRate: 1.2
			})),
			updatedAt: Date.now(),
			source: "eastmoney"
		};
	}
	function buildPreviewBoardInstrument(id) {
		const stockMatch = id.match(/^CN:(sh|sz)(\d{6})$/);
		if (stockMatch) for (const seed of PREVIEW_BOARD_SEEDS) {
			const stock = seed.stocks.find((item) => item.code === stockMatch[2]);
			if (!stock) continue;
			const prefix = stockMatch[1];
			return {
				id,
				code: stock.code,
				name: stock.name,
				market: "CN",
				tencentSymbol: `${prefix}${stock.code}`,
				eastmoneySecId: `${prefix === "sh" ? 1 : 0}.${stock.code}`,
				yahooSymbol: `${stock.code}${prefix === "sh" ? ".SS" : ".SZ"}`,
				currency: "CNY"
			};
		}
		const boardMatch = id.match(/^BK:(\d+)$/);
		if (boardMatch) {
			const seed = PREVIEW_BOARD_SEEDS.find((item) => item.board.code === `BK${boardMatch[1]}`);
			if (!seed) return null;
			return {
				id,
				code: seed.board.code,
				name: seed.board.name,
				market: "CN",
				eastmoneySecId: `90.${seed.board.code}`,
				yahooSymbol: seed.board.code,
				currency: "CNY"
			};
		}
		return null;
	}
	const INTERVAL_MS = {
		"5m": 3e5,
		"15m": 9e5,
		"60m": 36e5,
		"1d": 864e5,
		"1wk": 6048e5,
		"1mo": 2592e6
	};
	const INTERVAL_VOLATILITY = {
		"5m": .0035,
		"15m": .0055,
		"60m": .009,
		"1d": .018,
		"1wk": .036,
		"1mo": .065
	};
	/** 确定性伪随机数生成器，保证同一标的+周期 K 线自然逼真且不乱跳 */
	function createPrng(seedStr) {
		let h = 2166136261;
		for (let i = 0; i < seedStr.length; i++) {
			h ^= seedStr.charCodeAt(i);
			h = Math.imul(h, 16777619);
		}
		return () => {
			h += 1831565813;
			let t = Math.imul(h ^ h >>> 15, 1 | h);
			t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
			return ((t ^ t >>> 14) >>> 0) / 4294967296;
		};
	}
	/**
	* 反向生成严格锚定现价与昨收、带自然跳空和影线的演示 K 线（仅浏览器离线预览使用）
	*/
	function buildMockBars(inst, quote, interval) {
		const targetClose = quote?.price || 100;
		const targetPrevClose = quote?.prevClose || targetClose * .995;
		const count = 120;
		const stepMs = INTERVAL_MS[interval];
		const vol = INTERVAL_VOLATILITY[interval];
		const rand = createPrng(`${inst.id}::${interval}`);
		const timestamps = [];
		let cursor = Math.floor(Date.now() / stepMs) * stepMs;
		while (timestamps.length < count) {
			if (interval === "1d") {
				const day = new Date(cursor).getUTCDay();
				if (day === 0 || day === 6) {
					cursor -= stepMs;
					continue;
				}
			}
			timestamps.unshift(cursor);
			cursor -= stepMs;
		}
		const closes = new Array(count);
		closes[119] = targetClose;
		closes[118] = targetPrevClose;
		for (let i = 117; i >= 0; i--) {
			const shock = (rand() - .495) * 2 * vol;
			closes[i] = Math.max(.1, closes[i + 1] / (1 + shock));
		}
		const bars = [];
		for (let i = 0; i < count; i++) {
			const prevC = i === 0 ? closes[0] * (1 + (rand() - .5) * vol * .5) : closes[i - 1];
			const close = closes[i];
			const isLast = i === 119;
			const gap = isLast ? 0 : (rand() - .5) * vol * .35;
			const open = isLast && quote?.open ? quote.open : Math.max(.1, prevC * (1 + gap));
			const bodyHigh = Math.max(open, close);
			const bodyLow = Math.min(open, close);
			const upperWick = rand() * vol * .65 * close;
			const lowerWick = rand() * vol * .65 * close;
			const high = isLast && quote?.high ? Math.max(quote.high, bodyHigh) : bodyHigh + upperWick;
			const low = isLast && quote?.low ? Math.min(quote.low, bodyLow) : Math.max(.05, bodyLow - lowerWick);
			const bodyRatio = Math.abs(close - open) / Math.max(close * vol, 1e-4);
			const volume = Math.round((4e5 + rand() * 8e5) * (.7 + bodyRatio * .6));
			bars.push({
				timestamp: timestamps[i],
				open: Number(open.toFixed(2)),
				high: Number(high.toFixed(2)),
				low: Number(low.toFixed(2)),
				close: Number(close.toFixed(2)),
				volume
			});
		}
		return interval === "5m" || interval === "15m" || interval === "60m" ? filterLatestTradingDay(bars, resolveMarketTimeZone(inst)) : bars;
	}
	async function callWorker(method, input) {
		if (window.orca?.plugin?.request) {
			const answer = await window.orca.plugin.request(method, input || {}, { timeoutMs: 15e3 });
			if (answer !== null && typeof answer === "object" && "output" in answer) return answer.output;
			return answer;
		}
		if (Object.keys(previewState.quotes).length === 0) previewState.quotes = buildMockQuotes();
		switch (method) {
			case "finpulse.getSnapshot":
			case "finpulse.refreshNow":
				previewState.lastUpdatedAt = Date.now();
				return structuredClone(previewState);
			case "finpulse.getKline": {
				const id = String(input?.id || previewState.watchlist.selectedId);
				const interval = String(input?.interval || "1d");
				const boardInstrument = buildPreviewBoardInstrument(id);
				if (boardInstrument) {
					const bars = buildMockBars(boardInstrument, void 0, interval);
					return {
						instrument: boardInstrument,
						interval,
						bars,
						summary: summarizeIndicators(bars),
						source: "yahoo"
					};
				}
				const inst = previewState.watchlist.items.find((i) => i.id === id) || GLOBAL_INSTRUMENTS.find((i) => i.id === id) || previewState.watchlist.items[0];
				const bars = buildMockBars(inst, previewState.quotes[inst.id], interval);
				return {
					instrument: inst,
					interval,
					bars,
					summary: summarizeIndicators(bars),
					source: "yahoo"
				};
			}
			case "finpulse.getAShareBoards": return buildPreviewBoardsPayload();
			case "finpulse.getAShareBoard": return buildPreviewBoardPayload(String(input?.code || "BK1201"));
			case "finpulse.getBoardKline": {
				const code = String(input?.code || "BK1201");
				const interval = String(input?.interval || "1d");
				const boardPayload = buildPreviewBoardPayload(code);
				const inst = {
					id: `BK:${code.replace(/^BK/i, "")}`,
					code,
					name: boardPayload.board.name,
					market: "CN",
					eastmoneySecId: `90.${code}`,
					yahooSymbol: code,
					currency: "CNY"
				};
				const bars = buildMockBars(inst, void 0, interval);
				previewState.quotes[inst.id] = {
					id: inst.id,
					code: inst.code,
					name: inst.name,
					market: "CN",
					price: boardPayload.board.price,
					prevClose: boardPayload.board.price / (1 + boardPayload.board.changePercent / 100),
					change: boardPayload.board.price - boardPayload.board.price / (1 + boardPayload.board.changePercent / 100),
					changePercent: boardPayload.board.changePercent,
					open: boardPayload.board.price,
					high: boardPayload.board.price,
					low: boardPayload.board.price,
					volume: boardPayload.board.volume,
					currency: "CNY",
					marketState: "CLOSED",
					updatedAt: Date.now(),
					source: "fallback"
				};
				return {
					instrument: inst,
					interval,
					bars,
					summary: summarizeIndicators(bars),
					source: "yahoo"
				};
			}
			case "finpulse.getCompany": {
				const id = String(input?.id || previewState.watchlist.selectedId);
				const inst = previewState.watchlist.items.find((i) => i.id === id) || GLOBAL_INSTRUMENTS.find((i) => i.id === id) || previewState.watchlist.items[0];
				return {
					id: inst.id,
					code: inst.code,
					name: inst.name,
					market: inst.market,
					currency: inst.currency,
					profile: {
						legalName: inst.name,
						description: `${inst.name} · 本地预览数据`,
						industry: null,
						sector: null,
						region: null,
						address: null,
						phone: null,
						website: null,
						employees: null,
						listingDate: null
					},
					fundamentals: null,
					underlying: null,
					news: [],
					updatedAt: Date.now(),
					sources: {
						profile: null,
						fundamentals: null,
						news: []
					}
				};
			}
			case "finpulse.addSymbol": {
				const parsed = parseUserSymbol(String(input?.symbol || ""), typeof input?.name === "string" ? input.name : void 0);
				if (!parsed) throw new Error("无法识别的代码格式");
				if (!previewState.watchlist.items.some((i) => i.id === parsed.id)) {
					previewState.watchlist.items.unshift(parsed);
					previewState.watchlist.selectedId = parsed.id;
					previewState.quotes = buildMockQuotes();
				}
				previewState.watchlist.selectedId = parsed.id;
				return structuredClone(previewState);
			}
			case "finpulse.searchSymbols": return { suggestions: dedupeSuggestions(await searchInstruments(String(input?.query || ""))) };
			case "finpulse.addSuggestion": {
				const suggestion = input?.suggestion;
				if (!suggestion) throw new Error("缺少搜索候选");
				const parsed = suggestionToInstrument(suggestion);
				if (!previewState.watchlist.items.some((i) => i.id === parsed.id)) previewState.watchlist.items = [parsed, ...previewState.watchlist.items];
				previewState.watchlist.selectedId = parsed.id;
				previewState.quotes = buildMockQuotes();
				return structuredClone(previewState);
			}
			case "finpulse.removeSymbol": {
				const id = String(input?.id || "");
				previewState.watchlist.items = previewState.watchlist.items.filter((i) => i.id !== id);
				previewState.watchlist.pinnedIds = previewState.watchlist.pinnedIds.filter((p) => p !== id);
				return structuredClone(previewState);
			}
			case "finpulse.togglePin": {
				const id = String(input?.id || "");
				if (previewState.watchlist.pinnedIds.includes(id)) previewState.watchlist.pinnedIds = previewState.watchlist.pinnedIds.filter((p) => p !== id);
				else previewState.watchlist.pinnedIds.unshift(id);
				return structuredClone(previewState);
			}
			case "finpulse.selectSymbol": {
				const id = String(input?.id || previewState.watchlist.selectedId);
				if (id.startsWith("CN:")) {
					const instrument = buildPreviewBoardInstrument(id);
					if (instrument) {
						if (!previewState.watchlist.items.some((item) => item.id === id)) previewState.watchlist.items = [instrument, ...previewState.watchlist.items];
						const seededQuote = buildMockQuotes()[id];
						if (seededQuote) previewState.quotes[id] = seededQuote;
					}
				}
				previewState.watchlist.selectedId = id;
				return structuredClone(previewState);
			}
			case "finpulse.updateSettings":
				previewState.settings = {
					...previewState.settings,
					...input
				};
				return structuredClone(previewState);
			default: throw new Error(`Unsupported method: ${method}`);
		}
	}
	function onWorkerQuotes(cb) {
		window.orca?.plugin?.on?.("finpulse.quotesUpdated", (payload) => {
			if (payload) cb(payload);
		});
	}
	function onThemeChange(cb) {
		window.orca?.on?.("theme", () => cb());
	}
	// src/panel/app.ts
	const MARKET_LABELS = {
		CN: "A股",
		HK: "港股",
		US: "美股",
		ETF: "ETF",
		INDEX: "指数",
		COMMODITY: "商品"
	};
	const REGION_META = {
		COMMODITY: {
			title: "黄金与原油",
			tag: "Commodities"
		},
		APAC: {
			title: "亚太主要指数",
			tag: "APAC"
		},
		AMERICAS: {
			title: "美洲主要指数",
			tag: "Americas"
		},
		EUROPE: {
			title: "欧洲主要指数",
			tag: "Europe"
		},
		MACRO: {
			title: "宏观情绪与美元",
			tag: "Macro"
		}
	};
	const REGION_ORDER = [
		"COMMODITY",
		"APAC",
		"AMERICAS",
		"EUROPE",
		"MACRO"
	];
	const CN_INDEX_IDS = /* @__PURE__ */ new Set([
		"CN:sh000300",
		"CN:sh000001",
		"CN:sz399006",
		"CN:sh000688",
		"CN:sh000016",
		"CN:sz399001",
		"CN:sh000905",
		"CN:bj899050"
	]);
	const TAPE_IDS = [
		"CN:sh000001",
		"IDX:^HSI",
		"IDX:^GSPC",
		"IDX:^IXIC",
		"COMMODITY:GC=F",
		"COMMODITY:CL=F"
	];
	const NARROW_TAPE_IDS = [
		"CN:sh000001",
		"CN:sh000300",
		"CN:sh000688"
	];
	const NARROW_TAPE_LABELS = {
		"CN:sh000001": "上证",
		"CN:sh000300": "沪深300",
		"CN:sh000688": "科创50"
	};
	const ICON_PIN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
	const ICON_CLOSE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
	let snapshot = null;
	let loading = true;
	let mainView = "chart";
	let surfaceTab = "watchlist";
	const initialTabOverride = (() => {
		const tab = new URLSearchParams(window.location.search).get("tab");
		return tab === "chart" || tab === "sectors" || tab === "global" || tab === "watchlist" ? tab : null;
	})();
	let activeInterval = "1d";
	const activeIndicators = /* @__PURE__ */ new Set(["MA", "VOL"]);
	let boardDocument = null;
	let persistBoard = false;
	let chartDataReady = false;
	let searchTimer = null;
	let searchSeq = 0;
	let suggestions = [];
	let boardData = null;
	let boardDataLoading = false;
	let boardDataError = "";
	let boardRequestSeq = 0;
	let boardLastLoadedAt = 0;
	let boardRenderedKey = "";
	let activeBoard = null;
	let activeBoardData = null;
	let activeBoardLoading = false;
	let activeBoardError = "";
	let boardStockRequestSeq = 0;
	let boardHeatMetric = "amount";
	let boardViewMode = "heat";
	const boardStockPreviews = /* @__PURE__ */ new Map();
	const boardStockPreviewInFlight = /* @__PURE__ */ new Set();
	let boardResizeObserver = null;
	let boardResizeFrame = 0;
	let boardHeatAspect = 58;
	let chart = null;
	let candleSeries = null;
	let volumeSeries = null;
	const maSeries = /* @__PURE__ */ new Map();
	const subPaneIds = /* @__PURE__ */ new Map();
	let macdSeries = null;
	let kdjSeries = null;
	let chartBars = [];
	let chartPaneCount = 0;
	let chartLayoutFrame = 0;
	let followLatestBar = true;
	let chartHookupKey = "";
	let chartWheelFrame = 0;
	let chartWheelAnchor = 0;
	let chartWheelDelta = 0;
	let chartColorKey = "";
	let chartDataPaused = false;
	let companyProfile = null;
	let companyLoading = false;
	let companyRequestSeq = 0;
	let activeResearchTab = "overview";
	const initialCompactViewport = window.innerWidth < 760 || window.innerHeight < 760;
	let researchCollapsed = initialCompactViewport;
	let researchCollapsedAuto = initialCompactViewport;
	let researchLayoutOverride = false;
	function scheduleChartLayout() {
		if (chartLayoutFrame) cancelAnimationFrame(chartLayoutFrame);
		chartLayoutFrame = requestAnimationFrame(() => {
			chartLayoutFrame = requestAnimationFrame(() => {
				chartLayoutFrame = 0;
				syncChartViewport();
			});
		});
	}
	function syncChartViewport() {
		if (!chart) return;
		const el = document.getElementById("kline-canvas");
		if (!el || el.clientWidth < 1 || el.clientHeight < 1) return;
		syncResearchForViewport();
		syncIndicatorPaneVisibility();
		syncPaneSizes();
		syncIndicatorButtons();
		applyVolumeScale(el.clientHeight);
		if (followLatestBar && chartBars.length > 0) chart.timeScale().scrollToRealTime();
	}
	function prepareChartViewport() {
		if (!chart) return;
		const canvas = document.getElementById("kline-canvas");
		const displayWidth = chart.paneSize(0).width || canvas?.clientWidth || 520;
		const displayHeight = canvas?.clientHeight ?? 0;
		followLatestBar = true;
		syncIndicatorPaneVisibility();
		syncPaneSizes();
		syncIndicatorButtons();
		applyVolumeScale(displayHeight);
		const plotWidth = Math.max(120, displayWidth - 48);
		chart.applyOptions({ timeScale: {
			barSpacing: Math.max(2, Math.min(8, plotWidth / 90)),
			rightOffset: Math.max(2, Math.min(8, plotWidth / 220)),
			tickMarkFormatter: (time) => formatChartTime(Number(time), activeInterval !== "1d" && activeInterval !== "1wk" && activeInterval !== "1mo")
		} });
		scheduleChartLayout();
	}
	function applyVolumeScale(canvasHeight) {
		if (!chart || !volumeSeries) return;
		const volumeVisible = activeIndicators.has("VOL");
		volumeSeries.applyOptions({ visible: volumeVisible });
		chart.priceScale("right").applyOptions({ scaleMargins: {
			top: .06,
			bottom: volumeVisible ? .24 : .06
		} });
		if (!volumeVisible) return;
		const topMargin = canvasHeight < 420 ? .84 : canvasHeight < 720 ? .8 : .78;
		chart.priceScale("volume", 0).applyOptions({ scaleMargins: {
			top: topMargin,
			bottom: 0
		} });
	}
	function syncPaneSizes() {
		if (!chart) return;
		const canvasHeight = document.getElementById("kline-canvas")?.clientHeight ?? 0;
		const compact = (document.getElementById("kline-canvas")?.clientWidth ?? 0) < 600;
		const paneCount = Math.max(1, chartPaneCount);
		const subPaneHeight = resolveSubPaneHeight(canvasHeight, paneCount - 1, compact);
		const mainHeight = Math.max(140, canvasHeight - subPaneHeight * (paneCount - 1) - 24);
		chart.panes()[0]?.setHeight(mainHeight);
		for (const paneIndex of subPaneIds.values()) chart.panes()[paneIndex]?.setHeight(subPaneHeight);
	}
	function remapPaneIndexes(removed) {
		for (const [name, index] of subPaneIds) if (index > removed) subPaneIds.set(name, index - 1);
	}
	function syncResearchForViewport() {
		if (researchLayoutOverride) return;
		const compact = window.innerWidth < 760 || window.innerHeight < 760;
		if (compact === researchCollapsed && compact === researchCollapsedAuto) return;
		if (compact && researchCollapsed) {
			researchCollapsedAuto = true;
			return;
		}
		if (compact && !researchCollapsed) {
			researchCollapsed = true;
			researchCollapsedAuto = true;
			renderResearch();
			return;
		}
		if (!compact && researchCollapsed && researchCollapsedAuto) {
			researchCollapsed = false;
			researchCollapsedAuto = false;
			renderResearch();
		}
	}
	/**
	* 主图至少保留约 140px；高度不足时先压缩副图，再隐藏副图，避免成交量把 K 线挤成一条线。
	*/
	function resolveSubPaneHeight(canvasHeight, paneCount, compact) {
		if (paneCount < 1 || canvasHeight < 1) return compact ? 44 : 52;
		const preferred = compact ? 42 : 48;
		const available = canvasHeight - 140 - 24 - 1 * paneCount;
		const perPane = Math.floor(available / paneCount);
		return Math.max(28, Math.min(preferred, perPane));
	}
	function syncIndicatorPaneVisibility() {
		if (!chart) return;
		if (!((document.getElementById("kline-canvas")?.clientHeight ?? 0) >= 380)) return;
		syncIndicatorSeries({ allowAdd: true });
	}
	function syncIndicatorButtons() {
		document.querySelectorAll("#indicator-group [data-ind]").forEach((button) => {
			const name = button.getAttribute("data-ind");
			if (!name) return;
			button.classList.toggle("active", activeIndicators.has(name));
			const paneHidden = chartDataReady && (name === "MACD" || name === "KDJ") && activeIndicators.has(name) && !subPaneIds.has(name);
			button.classList.toggle("is-compact-hidden", paneHidden);
		});
	}
	function fmtPrice(v) {
		if (typeof v !== "number" || !Number.isFinite(v)) return "--";
		if (v >= 1e3) return v.toLocaleString("en-US", {
			minimumFractionDigits: 1,
			maximumFractionDigits: 1
		});
		if (v >= 10) return v.toFixed(2);
		return v.toFixed(3);
	}
	function fmtSigned(v, suffix = "") {
		if (typeof v !== "number" || !Number.isFinite(v)) return "--";
		return `${v > 0 ? "+" : ""}${v.toFixed(2)}${suffix}`;
	}
	function fmtCompact(value) {
		if (typeof value !== "number" || !Number.isFinite(value)) return "--";
		const abs = Math.abs(value);
		if (abs >= 0xe8d4a51000) return `${(value / 0xe8d4a51000).toFixed(2)}万亿`;
		if (abs >= 1e8) return `${(value / 1e8).toFixed(2)}亿`;
		if (abs >= 1e4) return `${(value / 1e4).toFixed(1)}万`;
		return Math.round(value).toLocaleString("zh-CN");
	}
	function fmtPercent(value) {
		if (typeof value !== "number" || !Number.isFinite(value)) return "--";
		return `${value.toFixed(2)}%`;
	}
	function fmtVolume(value) {
		if (typeof value !== "number" || !Number.isFinite(value)) return "--";
		const abs = Math.abs(value);
		if (abs >= 1e8) return `${(value / 1e8).toFixed(2)}亿手`;
		if (abs >= 1e4) return `${(value / 1e4).toFixed(1)}万手`;
		return `${Math.round(value).toLocaleString("zh-CN")}手`;
	}
	function directionClass(changePercent) {
		if (typeof changePercent !== "number" || Math.abs(changePercent) < .005) return "flat";
		return changePercent > 0 ? "up" : "down";
	}
	function heatLevel(changePercent) {
		if (typeof changePercent !== "number" || !Number.isFinite(changePercent)) return 0;
		const magnitude = Math.abs(changePercent);
		if (magnitude < .2) return 0;
		if (magnitude < 1) return 1;
		if (magnitude < 2.5) return 2;
		return 3;
	}
	function heatClass(changePercent) {
		const direction = directionClass(changePercent);
		if (direction === "flat") return "is-flat heat-0";
		return `is-${direction} heat-${heatLevel(changePercent)}`;
	}
	function formatHeatTimestamp(timestamp) {
		if (!timestamp) return "--:--";
		return new Date(timestamp).toLocaleTimeString("zh-CN", {
			hour: "2-digit",
			minute: "2-digit",
			hour12: false
		});
	}
	function formatRelativeTime(timestamp) {
		const diff = Math.max(0, Date.now() - timestamp);
		const minutes = Math.floor(diff / 6e4);
		if (minutes < 1) return "刚刚";
		if (minutes < 60) return `${minutes} 分钟前`;
		const hours = Math.floor(minutes / 60);
		if (hours < 24) return `${hours} 小时前`;
		const days = Math.floor(hours / 24);
		if (days < 30) return `${days} 天前`;
		return new Date(timestamp).toLocaleDateString("zh-CN", {
			month: "2-digit",
			day: "2-digit"
		});
	}
	function formatPublishedAt(timestamp) {
		return new Date(timestamp).toLocaleString("zh-CN", {
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
			hour12: false
		});
	}
	function reportLabel(profile) {
		return profile.fundamentals?.reportDate ? `${profile.fundamentals.reportLabel || "最新报告期"} · ${profile.fundamentals.reportDate}` : profile.fundamentals?.reportLabel || "最新报告期";
	}
	function escapeAttribute(value) {
		return escapeHtml(value).replace(/`/g, "&#96;").replace(/'/g, "&#39;");
	}
	function compactNumber(value, currency = "") {
		if (typeof value !== "number" || !Number.isFinite(value)) return "--";
		const abs = Math.abs(value);
		const sign = value < 0 ? "-" : "";
		if (abs >= 0xe8d4a51000) return `${sign}${(abs / 0xe8d4a51000).toFixed(2)}万亿`;
		if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(2)}亿`;
		if (abs >= 1e4) return `${sign}${(abs / 1e4).toFixed(2)}万`;
		return `${sign}${abs.toLocaleString("zh-CN", { maximumFractionDigits: abs >= 1 ? 2 : 3 })}${currency}`;
	}
	function ratio(value, suffix = "%") {
		if (typeof value !== "number" || !Number.isFinite(value)) return "--";
		return `${value.toFixed(2)}${suffix}`;
	}
	function valuationCards(profile) {
		const f = profile.fundamentals;
		if (profile.market === "ETF") {
			const u = profile.underlying;
			return [
				{
					label: "跟踪标的",
					value: u ? u.name : "--",
					hint: u?.code
				},
				{
					label: "标的PE-TTM",
					value: typeof u?.peTtm === "number" ? `${u.peTtm.toFixed(2)}x` : "--",
					hint: u ? "指数口径" : "未映射宽基"
				},
				{
					label: "ETF规模",
					value: compactNumber(f?.marketCap),
					hint: profile.currency
				},
				{
					label: "标的点位",
					value: typeof u?.price === "number" ? u.price.toLocaleString("zh-CN", { maximumFractionDigits: 2 }) : "--"
				}
			];
		}
		return [
			{
				label: "总市值",
				value: compactNumber(f?.marketCap),
				hint: profile.currency
			},
			{
				label: "PE-TTM",
				value: typeof f?.peTtm === "number" ? `${f.peTtm.toFixed(2)}x` : "--"
			},
			{
				label: "PB",
				value: typeof f?.pbTtm === "number" ? `${f.pbTtm.toFixed(2)}x` : typeof f?.marketCap === "number" && typeof f.totalEquity === "number" && f.totalEquity > 0 ? `${(f.marketCap / f.totalEquity).toFixed(2)}x` : "--"
			},
			{
				label: "ROE",
				value: ratio(f?.roe)
			}
		];
	}
	function financeRows(f) {
		return [
			["营业收入", compactNumber(f.totalRevenue)],
			["营收同比", ratio(f.revenueGrowth)],
			["归母净利", compactNumber(f.netIncome)],
			["净利同比", ratio(f.profitGrowth)],
			["EPS", typeof f.eps === "number" ? f.eps.toFixed(2) : "--"],
			["TTM EPS", typeof f.epsTtm === "number" ? f.epsTtm.toFixed(2) : "--"],
			["每股净资产", typeof f.bookValuePerShare === "number" ? f.bookValuePerShare.toFixed(2) : "--"],
			["毛利率", ratio(f.grossMargin)],
			["净利率", ratio(f.netMargin)],
			["资产负债率", ratio(f.debtToAsset)],
			["股息率", ratio(f.dividendYield)]
		].map(([label, value]) => `<tr><th scope="row">${escapeHtml(label)}</th><td class="num">${escapeHtml(value)}</td></tr>`).join("");
	}
	function renderResearch() {
		const panel = document.getElementById("research-panel");
		const body = document.getElementById("research-body");
		const meta = document.getElementById("research-meta");
		if (!panel || !body || !meta) return;
		const inst = findInstrument(snapshot?.watchlist.selectedId || "");
		const isEntity = inst && (inst.market === "CN" || inst.market === "ETF" || inst.market === "HK" || inst.market === "US");
		panel.classList.toggle("is-collapsed", researchCollapsed);
		panel.classList.toggle("is-entity", Boolean(isEntity));
		document.getElementById("btn-research-collapse")?.setAttribute("aria-expanded", String(!researchCollapsed));
		document.querySelectorAll("[data-research-tab]").forEach((button) => {
			const active = button.dataset.researchTab === activeResearchTab;
			button.classList.toggle("active", active);
			button.setAttribute("aria-selected", String(active));
		});
		if (inst?.market === "INDEX") {
			const quote = snapshot?.quotes[inst.id];
			body.innerHTML = `
      <div class="tv-valuation-grid">
        <div class="tv-valuation-cell">
          <span class="tv-valuation-label">指数PE-TTM</span>
          <span class="tv-valuation-value num">${escapeHtml(typeof quote?.trailingPE === "number" ? `${quote.trailingPE.toFixed(2)}x` : "--")}</span>
          <span class="tv-valuation-hint">腾讯行情口径</span>
        </div>
        <div class="tv-valuation-cell">
          <span class="tv-valuation-label">点位</span>
          <span class="tv-valuation-value num">${quote ? quote.price.toLocaleString("zh-CN", { maximumFractionDigits: 2 }) : "--"}</span>
        </div>
      </div>
      <p class="tv-company-description">指数本身没有公司财务报表；PE 为成分股整体估值口径，与个股 PE-TTM 计算口径可能不同。</p>`;
			meta.textContent = `${inst.name} · 指数PE · 来源 腾讯行情`;
			return;
		}
		if (!isEntity) {
			body.innerHTML = `<div class="tv-research-empty">商品暂无财务与估值口径，可继续查看行情与图表。</div>`;
			meta.textContent = "市场资料";
			return;
		}
		if (companyLoading && !companyProfile) {
			body.innerHTML = `<div class="tv-research-loading"><span class="tv-spinner"></span><span>正在读取公司资料…</span></div>`;
			meta.textContent = "估值与资讯同步中";
			return;
		}
		if (!companyProfile) {
			body.innerHTML = `
      <div class="tv-research-empty">
        暂未取得 ${escapeHtml(inst.name)} 的公司资料。
        <button id="btn-research-retry" class="tv-btn-ghost" type="button">重试</button>
      </div>
    `;
			meta.textContent = "数据暂不可用";
			return;
		}
		const profile = companyProfile;
		const fundamentals = profile.fundamentals;
		if (activeResearchTab === "finance") {
			if (inst.market === "ETF") {
				const u = profile.underlying;
				if (!u) body.innerHTML = `<div class="tv-research-empty">ETF 本身没有上市公司财务报表；该 ETF 未映射到宽基标的指数，暂无标的 PE 口径（主题/商品 ETF 需另行接入跟踪标的）。</div>`;
				else {
					const rows = [
						["跟踪标的", `${u.name}（${u.code}）`],
						["标的PE-TTM", typeof u.peTtm === "number" ? `${u.peTtm.toFixed(2)}x` : "--"],
						["标的点位", typeof u.price === "number" ? u.price.toLocaleString("zh-CN", { maximumFractionDigits: 2 }) : "--"],
						["ETF规模", compactNumber(fundamentals?.marketCap)]
					];
					body.innerHTML = `<div class="tv-finance-scroll" tabindex="0" role="region" aria-label="标的估值">
          <table class="tv-finance-table">
            <caption>标的估值 · ${escapeHtml(u.name)}</caption>
            <thead>
              <tr><th scope="col">指标</th><th scope="col">数值</th></tr>
            </thead>
            <tbody>
              ${rows.map(([label, value]) => `<tr><th scope="row">${escapeHtml(label)}</th><td class="num">${escapeHtml(value)}</td></tr>`).join("")}
            </tbody>
          </table>
          <p class="tv-company-description">PE 为跟踪标的指数口径（腾讯行情），不是基金自身估值；ETF 本身无营收/净利润等公司财务指标。</p>
        </div>`;
				}
			} else body.innerHTML = fundamentals ? `<div class="tv-finance-scroll" tabindex="0" role="region" aria-label="财务指标">
          <table class="tv-finance-table">
            <caption>财务摘要 · ${escapeHtml(reportLabel(profile))}</caption>
            <thead>
              <tr><th scope="col">指标</th><th scope="col">数值</th></tr>
            </thead>
            <tbody>
              ${financeRows(fundamentals)}
            </tbody>
          </table>
        </div>` : `<div class="tv-research-empty">暂无可用的财务报表数据。</div>`;
		} else if (activeResearchTab === "news") body.innerHTML = profile.news.length ? `<ul class="tv-news-list">
          ${profile.news.map((item) => `<li class="tv-news-item">
                <a class="tv-news-link" href="${escapeAttribute(item.url)}" target="_blank" rel="noopener noreferrer">
                  <span class="tv-news-title">${escapeHtml(item.title)}</span>
                  <span class="tv-news-meta">
                    <span>${escapeHtml(item.source)}</span>
                    ${item.publishedAt ? `<time datetime="${new Date(item.publishedAt).toISOString()}" title="${escapeHtml(formatPublishedAt(item.publishedAt))}">${formatRelativeTime(item.publishedAt)}</time>` : ""}
                  </span>
                </a>
              </li>`).join("")}
        </ul>` : `<div class="tv-research-empty">暂未检索到近期资讯或公告。</div>`;
		else {
			const valuation = valuationCards(profile).map((item) => `<div class="tv-valuation-cell">
        <span class="tv-valuation-label">${escapeHtml(item.label)}</span>
        <span class="tv-valuation-value num">${escapeHtml(item.value)}</span>
        ${item.hint ? `<span class="tv-valuation-hint">${escapeHtml(item.hint)}</span>` : ""}
      </div>`).join("");
			const previewNews = profile.news.slice(0, 2);
			body.innerHTML = `
      <div class="tv-valuation-grid">${valuation}</div>
      <div class="tv-company-copy">
        <div class="tv-company-title-row">
          <span class="tv-section-title">${profile.market === "ETF" ? "标的与简介" : "公司资料"}</span>
          ${profile.profile.industry ? `<span class="tv-company-industry">${escapeHtml(profile.profile.industry)}</span>` : ""}
        </div>
        <p class="tv-company-description">${escapeHtml(profile.profile.description || (profile.market === "ETF" ? profile.underlying ? `ETF 跟踪 ${profile.underlying.name}（${profile.underlying.code}）；标的PE-TTM 为指数口径（腾讯行情）。` : "ETF 跟踪标的未映射宽基指数，暂无标的 PE。" : "暂无公司简介，财务与资讯数据仍可查看。"))}</p>
        ${profile.profile.website ? `<a class="tv-company-site" href="${escapeAttribute(profile.profile.website)}" target="_blank" rel="noopener noreferrer">访问官网 ↗</a>` : ""}
      </div>
      ${previewNews.length ? `<div class="tv-company-news">
              <div class="tv-section-title">最新动态</div>
              ${previewNews.map((item) => `<a class="tv-company-news-item" href="${escapeAttribute(item.url)}" target="_blank" rel="noopener noreferrer">
                    <span class="tv-company-news-title">${escapeHtml(item.title)}</span>
                    <span class="tv-company-news-meta">${escapeHtml(item.source)}${item.publishedAt ? ` · ${formatRelativeTime(item.publishedAt)}` : ""}</span>
                  </a>`).join("")}
            </div>` : ""}
    `;
		}
		const sourceLabel = profile.sources.fundamentals === "nasdaq" ? "Nasdaq" : profile.sources.fundamentals === "eastmoney" ? "东方财富" : profile.sources.fundamentals === "tencent" ? "腾讯行情" : "公开数据";
		meta.textContent = profile.market === "ETF" && profile.underlying ? `${profile.underlying.name} · 标的PE-TTM · 来源 腾讯行情` : `${reportLabel(profile)} · ${profile.currency} · 来源 ${sourceLabel}`;
		document.getElementById("btn-research-retry")?.addEventListener("click", () => {
			loadCompanyProfile();
		});
	}
	async function loadCompanyProfile(force = false) {
		if (!snapshot) return;
		const inst = findInstrument(snapshot.watchlist.selectedId);
		if (!inst || inst.market !== "CN" && inst.market !== "ETF" && inst.market !== "HK" && inst.market !== "US") {
			companyProfile = null;
			companyLoading = false;
			renderResearch();
			return;
		}
		const seq = ++companyRequestSeq;
		companyLoading = true;
		if (force) companyProfile = null;
		renderResearch();
		try {
			const profile = await callWorker("finpulse.getCompany", {
				id: inst.id,
				force
			});
			if (seq !== companyRequestSeq) return;
			companyProfile = profile;
		} catch (err) {
			if (seq !== companyRequestSeq) return;
			companyProfile = null;
			console.error("[finpulse] company profile load failed", err instanceof Error ? err.stack || err.message : err);
		} finally {
			if (seq === companyRequestSeq) {
				companyLoading = false;
				renderResearch();
			}
		}
	}
	function findInstrument(id) {
		if (!snapshot) return void 0;
		return snapshot.watchlist.items.find((i) => i.id === id) || snapshot.globalInstruments.find((i) => i.id === id) || (id.startsWith("BK:") && snapshot.quotes[id] ? {
			id,
			code: snapshot.quotes[id].code,
			name: snapshot.quotes[id].name,
			market: "CN",
			eastmoneySecId: `90.${snapshot.quotes[id].code}`,
			yahooSymbol: snapshot.quotes[id].code,
			currency: "CNY"
		} : void 0);
	}
	function isStealth() {
		return Boolean(snapshot?.settings.stealthMode);
	}
	function applyColorScheme() {
		if (!snapshot) return;
		const isGlobal = snapshot.settings.colorScheme === "global";
		const stealth = isStealth();
		document.documentElement.classList.toggle("scheme-global", isGlobal);
		document.documentElement.classList.toggle("stealth-mode", stealth);
		const el = document.getElementById("scheme-label");
		if (el) el.textContent = isGlobal ? "绿涨红跌" : "红涨绿跌";
		const stealthBtn = document.getElementById("btn-stealth");
		const stealthLabel = document.getElementById("stealth-label");
		stealthBtn?.classList.toggle("active", stealth);
		if (stealthLabel) stealthLabel.textContent = stealth ? "已低调" : "低调";
		const brandEl = document.getElementById("brand-name");
		if (brandEl) brandEl.textContent = stealth ? "Metrics" : "FinPulse";
		applyChartStyles();
	}
	function isWideSurface() {
		return isEditorSurface() || window.location.pathname.endsWith("board.html");
	}
	function syncBoardControls() {
		document.querySelectorAll("#interval-group .tv-bar-btn").forEach((button) => {
			button.classList.toggle("active", button.getAttribute("data-interval") === activeInterval);
		});
		document.querySelectorAll("#indicator-group .tv-bar-btn").forEach((button) => {
			button.classList.toggle("active", activeIndicators.has(button.getAttribute("data-ind") || ""));
		});
	}
	function writeBoardState() {
		if (!persistBoard || !boardDocument) return;
		boardDocument.change({
			selectedId: snapshot?.watchlist.selectedId,
			interval: activeInterval,
			indicators: [...activeIndicators].sort()
		});
	}
	function isBoardVisible() {
		return !isEditorSurface() || document.visibilityState === "visible";
	}
	function applyBoardState(next) {
		activeInterval = BOARD_INTERVALS.includes(next.interval) ? next.interval : DEFAULT_BOARD.interval;
		activeIndicators.clear();
		for (const indicator of next.indicators) activeIndicators.add(indicator);
		syncBoardControls();
	}
	function applySurfaceMode() {
		document.body.classList.toggle("is-editor-surface", isEditorSurface());
		document.body.classList.toggle("is-board-surface", isWideSurface());
		if (snapshot) applyColorScheme();
		const footerHint = document.querySelector(".tv-statusbar-hint");
		if (footerHint) footerHint.textContent = isWideSurface() ? "宽屏看板 · 与自选和底部状态栏同步" : "实时行情 · 自选与底部状态栏联动";
	}
	function renderTopTape() {
		if (!snapshot) return;
		const stealth = isStealth();
		const container = document.getElementById("topbar-tape");
		const compact = window.innerWidth < 760;
		const ids = compact ? NARROW_TAPE_IDS : TAPE_IDS;
		container.classList.toggle("is-compact", compact);
		container.innerHTML = ids.map((id) => {
			const inst = findInstrument(id);
			if (!inst) return "";
			const q = snapshot.quotes[id];
			const dir = directionClass(q?.changePercent);
			const label = compact ? stealth ? inst.code : NARROW_TAPE_LABELS[id] ?? inst.name : stealth ? inst.code : inst.name;
			return `
      <div class="tv-tape-item" data-tape-id="${escapeHtml(id)}" title="${escapeHtml(inst.name)}">
        <span class="tv-tape-name">${escapeHtml(label)}</span>
        <span class="tv-tape-price">${fmtPrice(q?.price)}</span>
        <span class="tv-tape-pct is-${dir}">${fmtSigned(q?.changePercent, "%")}</span>
      </div>
    `;
		}).join("");
	}
	function renderQuoteHeader() {
		if (!snapshot) return;
		const stealth = isStealth();
		const inst = findInstrument(snapshot.watchlist.selectedId) || snapshot.watchlist.items[0];
		if (!inst) return;
		const quote = snapshot.quotes[inst.id];
		const dir = directionClass(quote?.changePercent);
		document.getElementById("hdr-name").textContent = stealth ? inst.code : inst.name;
		document.getElementById("hdr-code").textContent = stealth ? inst.id : inst.code;
		document.getElementById("hdr-market").textContent = stealth ? inst.market : MARKET_LABELS[inst.market];
		document.getElementById("hdr-currency").textContent = quote?.currency || inst.currency;
		const priceEl = document.getElementById("hdr-price");
		priceEl.textContent = fmtPrice(quote?.price);
		priceEl.className = `tv-main-price is-${dir}`;
		const changeEl = document.getElementById("hdr-change");
		changeEl.textContent = quote ? `${fmtSigned(quote.change)} (${fmtSigned(quote.changePercent, "%")})` : "--";
		changeEl.className = `tv-main-change pill-${dir}`;
		const stateEl = document.getElementById("hdr-state");
		const stateTextEl = document.getElementById("hdr-state-text");
		stateTextEl.textContent = quote ? (stealth ? {
			OPEN: "ACTIVE",
			PRE: "PRE",
			POST: "POST",
			CLOSED: "IDLE"
		} : {
			OPEN: "交易中",
			PRE: "盘前",
			POST: "盘后",
			CLOSED: "已休市"
		})[quote.marketState] : "SYNC";
		stateEl.classList.toggle("is-open", quote?.marketState === "OPEN");
		document.getElementById("hdr-open").textContent = fmtPrice(quote?.open);
		document.getElementById("hdr-high").textContent = fmtPrice(quote?.high);
		document.getElementById("hdr-low").textContent = fmtPrice(quote?.low);
		document.getElementById("hdr-prev").textContent = fmtPrice(quote?.prevClose);
		const pinBtn = document.getElementById("btn-pin");
		const pinText = document.getElementById("btn-pin-text");
		const isPinned = snapshot.watchlist.pinnedIds.includes(inst.id);
		pinBtn.classList.toggle("pinned", isPinned);
		pinText.textContent = isPinned ? stealth ? "Pinned" : "已钉选" : stealth ? "Pin" : "钉选底部";
	}
	function renderWatchlist() {
		if (!snapshot) return;
		const stealth = isStealth();
		const container = document.getElementById("watchlist-rows");
		const items = snapshot.watchlist.items;
		document.getElementById("watchlist-count").textContent = loading ? "…" : String(items.length);
		if (items.length === 0) {
			container.innerHTML = loading ? `<div class="tv-list-loading"><span class="tv-spinner"></span><span>正在同步自选与行情…</span></div>` : `<div class="tv-list-empty">暂无自选标的<small>在上方搜索代码、名称或拼音添加</small></div>`;
			return;
		}
		container.innerHTML = items.map((inst) => {
			const q = snapshot.quotes[inst.id];
			const dir = directionClass(q?.changePercent);
			const isSelected = snapshot.watchlist.selectedId === inst.id;
			const isPinned = snapshot.watchlist.pinnedIds.includes(inst.id);
			return `
        <article class="tv-stock-card ${isSelected ? "selected" : ""}" data-id="${escapeHtml(inst.id)}" title="${escapeHtml(`${inst.name} (${inst.code})`)}" tabindex="0" role="button" aria-label="${escapeHtml(`${inst.name} ${inst.code}`)}">
          <div class="tv-stock-main">
            <div class="tv-wl-info">
              <div class="tv-wl-name-line">
                ${isPinned ? "<span class=\"tv-wl-pin-dot\" title=\"已钉选到底部状态栏\"></span>" : ""}
                <span class="tv-wl-name">${escapeHtml(stealth ? inst.code : inst.name)}</span>
              </div>
              <div class="tv-wl-sub num">${stealth ? inst.market : `${inst.code} · ${MARKET_LABELS[inst.market]}`}</div>
            </div>

            <div class="tv-stock-quote num">
              <span class="tv-wl-price">${fmtPrice(q?.price)}</span>
              <span class="tv-wl-pct pill-${dir}">${fmtSigned(q?.changePercent, "%")}</span>
            </div>
          </div>

          <div class="tv-stock-actions">
            <button class="tv-op-btn ${isPinned ? "pinned" : ""}" data-action="pin" data-id="${escapeHtml(inst.id)}" title="${isPinned ? "取消底部钉选" : "钉选到底部状态栏"}" aria-pressed="${isPinned}">${ICON_PIN}</button>
            <button class="tv-op-btn danger" data-action="remove" data-id="${escapeHtml(inst.id)}" title="移除自选">${ICON_CLOSE}</button>
          </div>
        </article>
      `;
		}).join("");
		requestAnimationFrame(syncChartViewport);
	}
	function hideSearchSuggestions() {
		const el = document.getElementById("search-suggestions");
		const input = document.getElementById("add-input");
		if (el) el.classList.add("hidden");
		input?.setAttribute("aria-expanded", "false");
	}
	function renderSearchSuggestions() {
		const input = document.getElementById("add-input");
		const el = document.getElementById("search-suggestions");
		if (!input || !el) return;
		if (suggestions.length === 0) {
			hideSearchSuggestions();
			return;
		}
		el.innerHTML = suggestions.map((item, index) => `
        <button type="button" class="tv-suggestion" role="option" data-suggestion-index="${index}">
          <span class="tv-suggestion-main">
            <strong>${escapeHtml(item.name)}</strong>
            <span class="num">${escapeHtml(item.symbol)}</span>
          </span>
          <span class="tv-suggestion-market">${escapeHtml(item.exchange)}</span>
        </button>
      `).join("");
		el.classList.remove("hidden");
		input.setAttribute("aria-expanded", "true");
	}
	function requestSuggestions(query) {
		if (searchTimer) clearTimeout(searchTimer);
		if (query.trim().length === 0) {
			suggestions = [];
			renderSearchSuggestions();
			return;
		}
		searchTimer = setTimeout(() => {
			const seq = ++searchSeq;
			callWorker("finpulse.searchSymbols", { query }).then((result) => {
				if (seq !== searchSeq) return;
				suggestions = result.suggestions ?? [];
				renderSearchSuggestions();
			}).catch(() => {
				if (seq === searchSeq) {
					suggestions = [];
					hideSearchSuggestions();
				}
			});
		}, 180);
	}
	async function chooseSuggestion(index) {
		const suggestion = suggestions[index];
		if (!suggestion) return;
		const input = document.getElementById("add-input");
		const errEl = document.getElementById("add-error");
		errEl.classList.add("hidden");
		try {
			snapshot = await callWorker("finpulse.addSuggestion", { suggestion });
			input.value = "";
			suggestions = [];
			hideSearchSuggestions();
			renderAll();
			await loadChartData();
		} catch (err) {
			errEl.textContent = err instanceof Error ? err.message : String(err);
			errEl.classList.remove("hidden");
		}
	}
	function renderGlobal() {
		if (!snapshot) return;
		const container = document.getElementById("global-groups");
		const renderRegion = (title, tag, items, extraClass = "") => {
			if (items.length === 0) return "";
			const rows = items.map((inst) => {
				const q = snapshot.quotes[inst.id];
				const dir = directionClass(q?.changePercent);
				const dotColor = q?.marketState === "OPEN" ? "#089981" : "var(--tv-text-muted)";
				return `
          <div class="tv-table-row" data-global-id="${escapeHtml(inst.id)}" title="${escapeHtml(inst.name)}">
            <div class="tv-tr-name">
              <i class="tv-state-dot" style="background:${dotColor}"></i>
              <span class="tv-tr-title">${escapeHtml(isStealth() ? inst.code : inst.name)}</span>
              <span class="tv-tr-code num">${isStealth() ? inst.market : inst.code}</span>
            </div>
            <div class="tv-tr-price num">${fmtPrice(q?.price)}</div>
            <div class="tv-tr-pct num pill-${dir}">${fmtSigned(q?.changePercent, "%")}</div>
          </div>
        `;
			}).join("");
			return `
      <div class="tv-region-box ${extraClass}">
        <div class="tv-region-head">
          <span>${isStealth() ? tag : title}</span>
          <span class="tv-region-tag">${tag}</span>
        </div>
        <div>${rows}</div>
      </div>
    `;
		};
		container.innerHTML = renderRegion("A股主要指数", "A-Shares", snapshot.globalInstruments.filter((i) => CN_INDEX_IDS.has(i.id)), "is-cn") + REGION_ORDER.map((region) => {
			const meta = REGION_META[region];
			const items = snapshot.globalInstruments.filter((i) => i.region === region && !CN_INDEX_IDS.has(i.id));
			return renderRegion(meta.title, meta.tag, items, region === "COMMODITY" ? "is-cn" : "");
		}).join("");
	}
	function renderSectors() {
		const container = document.getElementById("sector-groups");
		if (!container) return;
		const currentHeat = container.querySelector("[data-board-heat]");
		const wasVisible = Boolean(currentHeat && currentHeat.clientWidth > 0 && currentHeat.clientHeight > 0);
		const nextKey = boardRenderKey();
		if (nextKey === boardRenderedKey && container.childElementCount > 0) return;
		boardRenderedKey = nextKey;
		container.innerHTML = renderAShareBoardSection();
		observeBoardHeat();
		if (!wasVisible) requestAnimationFrame(() => {
			if (mainView !== "sectors") return;
			const heat = container.querySelector("[data-board-heat]");
			if (!heat || heat.clientWidth < 1 || activeBoard) return;
			const measured = Math.max(38, Math.min(82, heat.clientHeight / heat.clientWidth * 100));
			if (Math.abs(measured - boardHeatAspect) > .5) {
				boardHeatAspect = measured;
				renderSectors();
			}
		});
	}
	function boardRenderKey() {
		return [
			(boardData?.boards ?? []).length,
			boardData?.updatedAt ?? 0,
			boardDataLoading ? 1 : 0,
			boardDataError,
			boardHeatMetric,
			boardViewMode,
			isStealth() ? 1 : 0,
			activeBoard?.code ?? "",
			activeBoard?.changePercent ?? 0,
			activeBoardLoading ? 1 : 0,
			activeBoardError,
			activeBoardData?.updatedAt ?? 0,
			boardHeatAspect.toFixed(1)
		].join(":");
	}
	function observeBoardHeat() {
		const el = document.querySelector("#sector-groups [data-board-heat]");
		if (!el || typeof ResizeObserver === "undefined") return;
		boardResizeObserver?.disconnect();
		let width = el.clientWidth;
		let height = el.clientHeight;
		boardResizeObserver = new ResizeObserver(() => {
			if (!el.isConnected || el.clientWidth < 1 || el.clientHeight < 1) return;
			if (Math.abs(el.clientWidth - width) < 12 && Math.abs(el.clientHeight - height) < 12) return;
			width = el.clientWidth;
			height = el.clientHeight;
			if (boardResizeFrame) cancelAnimationFrame(boardResizeFrame);
			boardResizeFrame = requestAnimationFrame(() => {
				boardResizeFrame = 0;
				if (mainView !== "sectors" || activeBoard) return;
				const measured = Math.max(38, Math.min(82, el.clientHeight / el.clientWidth * 100));
				if (Math.abs(measured - boardHeatAspect) > .5) {
					boardHeatAspect = measured;
					renderSectors();
				}
			});
		});
		boardResizeObserver.observe(el);
	}
	function renderAShareBoardSection() {
		const boards = boardData?.boards ?? [];
		const visibleBoards = selectHeatBoards(boards);
		const hasIndexTotals = typeof boardData?.totalAmount === "number" && typeof boardData?.totalVolume === "number";
		const totalAmount = boardData?.totalAmount ?? boards.reduce((sum, board) => sum + board.amount, 0);
		const totalVolume = boardData?.totalVolume ?? boards.reduce((sum, board) => sum + board.volume, 0);
		const showRank = boardViewMode === "rank" && !activeBoard;
		const upCount = boards.filter((board) => board.changePercent > .005).length;
		const downCount = boards.filter((board) => board.changePercent < -.005).length;
		return `
    <section class="tv-board-section ${activeBoard ? "is-drilled" : ""}" aria-labelledby="ashare-board-title">
      <div class="tv-board-head">
        <div class="tv-board-heading">
          <h3 id="ashare-board-title" class="tv-board-title">A 股行业热力</h3>
          <p class="tv-board-sub">
            <span class="tv-board-live-dot"></span>
            ${boards.length ? showRank ? `按${boardMetricLabel()}排行前 ${Math.min(100, boards.length)} / 共 ${boards.length} 个板块` : `热力图显示前 ${visibleBoards.length} / 共 ${boards.length} 个板块` : "同步行业行情"}
            · <span class="is-up">${upCount} 涨</span>
            · <span class="is-down">${downCount} 跌</span>
            · ${formatHeatTimestamp(boardData?.updatedAt)} 更新
          </p>
        </div>
        <div class="tv-board-head-right">
          <div class="tv-board-metric-switch" role="group" aria-label="板块视图">
            <button type="button" class="tv-board-metric ${boardViewMode === "heat" ? "active" : ""}" data-board-view="heat">热力图</button>
            <button type="button" class="tv-board-metric ${boardViewMode === "rank" ? "active" : ""}" data-board-view="rank">排行·100</button>
          </div>
          <div class="tv-board-metric-switch" role="group" aria-label="热力图面积与排行指标">
            <button type="button" class="tv-board-metric ${boardHeatMetric === "volume" ? "active" : ""}" data-board-metric="volume">成交量</button>
            <button type="button" class="tv-board-metric ${boardHeatMetric === "amount" ? "active" : ""}" data-board-metric="amount">成交额</button>
            <button type="button" class="tv-board-metric ${boardHeatMetric === "turnoverRate" ? "active" : ""}" data-board-metric="turnoverRate">换手率</button>
          </div>
        </div>
      </div>
      <div class="tv-board-heat-wrap">
        <div class="tv-board-heat-shell ${activeBoard ? "is-split" : ""} ${showRank ? "is-rank" : ""}" data-board-heat>
          ${showRank ? renderBoardRankHtml(boards) : boardTreemapHtml(boards)}
        </div>
        ${activeBoard ? `<div class="tv-board-drawer" role="region" aria-label="${escapeHtml(activeBoard.name)} 板块成分股">
                <div class="tv-board-drawer-head">
                  <div class="tv-board-drawer-title">
                    <button type="button" class="tv-board-back" data-board-back title="返回板块热力图" aria-label="返回板块热力图">←</button>
                    <div>
                      <div class="tv-board-drawer-name">
                        <span>${escapeHtml(activeBoard.name)}</span>
                        <span class="tv-board-drawer-code num">${escapeHtml(activeBoard.code)}</span>
                      </div>
                      <div class="tv-board-drawer-sub">
                        <span class="tv-board-drawer-pct is-${directionClass(activeBoard.changePercent)}">${fmtSigned(activeBoard.changePercent, "%")}</span>
                        <span>成交量 ${fmtVolume(activeBoard.volume)}</span>
                        <span>成交额 ${fmtCompact(activeBoard.amount)}</span>
                        <span>换手 ${fmtPercent(activeBoard.turnoverRate)}</span>
                      </div>
                    </div>
                  </div>
                  <div class="tv-board-drawer-actions">
                    <button type="button" class="tv-board-action" data-board-kline="${escapeHtml(activeBoard.code)}">板块 K 线 →</button>
                  </div>
                </div>
                <div class="tv-board-stock-heat" data-board-stock-heat>
                  ${renderBoardStockHeat(activeBoardData?.stocks ?? boardStockPreviews.get(activeBoard.code) ?? [])}
                  ${activeBoardLoading ? `<div class="tv-board-stock-overlay"><span class="tv-spinner"></span><span>加载成分股…</span></div>` : ""}
                </div>
                <div class="tv-board-stock-status" data-board-stock-status>
                  ${activeBoardLoading ? "<span class=\"tv-spinner\"></span><span>正在加载成分股行情…</span>" : activeBoardError ? `<span class="is-down">${escapeHtml(activeBoardError)}</span>` : activeBoardData ? `<span>按成交额显示 ${Math.min(36, activeBoardData.stocks.length)} / ${activeBoardData.stocks.length} 只成分股</span><span class="tv-board-legend">涨跌越深，颜色越重</span>` : ""}
                </div>
              </div>` : ""}
        ${boardDataLoading && boards.length === 0 ? "<div class=\"tv-board-loading\"><span class=\"tv-spinner\"></span><span>正在同步 A 股板块行情…</span></div>" : boardDataError && boards.length === 0 ? `<div class="tv-board-error">板块行情加载失败：${escapeHtml(boardDataError)} <button type="button" data-board-retry>重试</button></div>` : ""}
        <div class="tv-board-foot">
          <div class="tv-heat-legend" aria-label="涨跌幅颜色图例">
            <span class="is-down heat-3">≤ -2.5%</span>
            <span class="is-down heat-2">-1%</span>
            <span class="heat-0">0</span>
            <span class="is-up heat-2">+1%</span>
            <span class="is-up heat-3">≥ +2.5%</span>
          </div>
          <span class="num">${hasIndexTotals ? "全A成交量" : "板块合计(含嵌套)成交量"} ${fmtVolume(totalVolume)} · 成交额 ${fmtCompact(totalAmount)}</span>
        </div>
      </div>
    </section>
  `;
	}
	function boardTreemapHtml(boards) {
		if (boards.length === 0) return "";
		const visibleBoards = selectHeatBoards(boards);
		const heatLayoutAspect = boardHeatAspect;
		const tiles = layoutTreemap(visibleBoards.map((board) => ({
			id: board.code,
			label: board.name,
			value: boardHeatValue(board),
			changePercent: board.changePercent
		})), 100, heatLayoutAspect);
		const shellWidth = document.querySelector("#sector-groups [data-board-heat]")?.clientWidth ?? 0;
		const boardByCode = new Map(visibleBoards.map((board) => [board.code, board]));
		return tiles.map((tile) => {
			const board = boardByCode.get(tile.id);
			const selected = activeBoard?.code === tile.id;
			const pixelWidth = shellWidth > 0 ? tile.width / 100 * shellWidth : tile.width * 8;
			const pixelHeight = shellWidth > 0 ? tile.height / heatLayoutAspect * (shellWidth * heatLayoutAspect / 100) : tile.height * 8;
			const density = pixelWidth >= 116 && pixelHeight >= 62 ? "is-large" : pixelWidth >= 68 && pixelHeight >= 38 ? "is-medium" : pixelWidth >= 42 && pixelHeight >= 23 ? "is-small" : pixelWidth >= 22 && pixelHeight >= 14 ? "is-tiny" : "is-micro";
			return `
        <button
          type="button"
          class="tv-heat-tile tv-board-tile ${heatClass(board.changePercent)} ${density} ${selected ? "selected" : ""}"
          style="left:${tile.x}%;top:${tile.y / heatLayoutAspect * 100}%;width:${tile.width}%;height:${tile.height / heatLayoutAspect * 100}%"
          data-board-id="${escapeHtml(board.code)}"
          title="${escapeHtml(`${board.name} ${fmtSigned(board.changePercent, "%")} · 成交量 ${fmtVolume(board.volume)} · 成交额 ${fmtCompact(board.amount)}`)}"
          aria-label="${escapeHtml(`${board.name}，涨跌 ${fmtSigned(board.changePercent, "%")}，成交额 ${fmtCompact(board.amount)}`)}"
        >
          <span class="tv-heat-label">${escapeHtml(board.name)}</span>
          <span class="tv-heat-value">${fmtSigned(board.changePercent, "%")}</span>
          <span class="tv-heat-meta">${formatBoardMetric(board)}</span>
        </button>
      `;
		}).join("");
	}
	function boardHeatValue(board) {
		if (boardHeatMetric === "volume") return Math.max(1, board.volume);
		if (boardHeatMetric === "turnoverRate") return Math.max(.01, board.turnoverRate);
		return Math.max(1, board.amount);
	}
	function selectHeatBoards(boards) {
		return [...boards].filter((board) => boardHeatValue(board) > 0).sort((a, b) => boardHeatValue(b) - boardHeatValue(a)).slice(0, 22);
	}
	function formatBoardMetric(board) {
		if (boardHeatMetric === "volume") return `成交 ${fmtVolume(board.volume)}`;
		if (boardHeatMetric === "turnoverRate") return `换手 ${fmtPercent(board.turnoverRate)}`;
		return `成交额 ${fmtCompact(board.amount)}`;
	}
	function boardMetricLabel() {
		if (boardHeatMetric === "volume") return "成交量";
		if (boardHeatMetric === "turnoverRate") return "换手率";
		return "成交额";
	}
	/** 量化排行按当前指标全量排序；热力图只画头部是可读性选择，排行表给全量前 100。 */
	function sortedBoardsForRank(boards) {
		return [...boards].filter((board) => boardHeatValue(board) > 0).sort((a, b) => boardHeatValue(b) - boardHeatValue(a));
	}
	function renderBoardRankHtml(boards) {
		const ranked = sortedBoardsForRank(boards).slice(0, 100);
		const maxValue = ranked.length ? boardHeatValue(ranked[0]) : 0;
		const rows = ranked.map((board, index) => {
			const dir = directionClass(board.changePercent);
			const share = maxValue > 0 ? Math.max(2, Math.round(boardHeatValue(board) / maxValue * 100)) : 0;
			return `
        <button type="button" class="tv-quant-row ${index < 3 ? "is-top" : ""}" data-board-id="${escapeHtml(board.code)}" title="${escapeHtml(`${board.name} ${fmtSigned(board.changePercent, "%")} · 成交量 ${fmtVolume(board.volume)} · 成交额 ${fmtCompact(board.amount)}`)}" aria-label="${escapeHtml(`${board.name}，涨跌 ${fmtSigned(board.changePercent, "%")}`)}">
          <span class="tv-quant-ranknum num">${index + 1}</span>
          <span class="tv-quant-name">
            <strong>${escapeHtml(board.name)}</strong>
            <small class="num">${escapeHtml(board.code)}</small>
            <i class="tv-quant-bar" aria-hidden="true"><em style="width:${share}%"></em></i>
          </span>
          <span class="tv-quant-pct num is-${dir}">${fmtSigned(board.changePercent, "%")}</span>
          <span class="tv-quant-cell num">${fmtVolume(board.volume)}</span>
          <span class="tv-quant-cell num">${fmtCompact(board.amount)}</span>
          <span class="tv-quant-cell tv-quant-turn num">${fmtPercent(board.turnoverRate)}</span>
          <span class="tv-quant-cell tv-quant-flow num ${board.netInflow >= 0 ? "is-up" : "is-down"}">${board.netInflow >= 0 ? "+" : ""}${fmtCompact(board.netInflow)}</span>
        </button>
      `;
		}).join("");
		return `
    <div class="tv-quant-rank">
      <div class="tv-quant-head">
        <span>量化排行 · 按${escapeHtml(boardMetricLabel())}（共 ${boards.length} 个行业板块）</span>
        <button type="button" class="tv-board-action" data-board-export>导出 CSV</button>
      </div>
      <div class="tv-quant-cols" aria-hidden="true">
        <span class="text-right">#</span><span>板块</span><span class="text-right">涨跌幅</span>
        <span class="text-right">成交量</span><span class="text-right">成交额</span>
        <span class="text-right tv-quant-turn">换手率</span><span class="text-right tv-quant-flow">主力净流入</span>
      </div>
      <div class="tv-quant-body">
        ${rows || "<div class=\"tv-quant-empty\">暂无板块行情，稍后同步</div>"}
      </div>
    </div>
  `;
	}
	function exportBoardsCsv() {
		const boards = sortedBoardsForRank(boardData?.boards ?? []);
		if (!boards.length) return;
		const lines = ["代码,板块,涨跌幅%,成交量(手),成交额(元),换手率%,主力净流入(元)", ...boards.map((board) => [
			board.code,
			`"${board.name.replace(/"/g, "")}"`,
			board.changePercent.toFixed(2),
			Math.round(board.volume),
			Math.round(board.amount),
			board.turnoverRate.toFixed(2),
			Math.round(board.netInflow)
		].join(","))];
		const blob = new Blob([`\ufeff${lines.join("\n")}`], { type: "text/csv;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `finpulse-boards-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 16).replace(/[:T]/g, "")}.csv`;
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 4e3);
	}
	function renderBoardStockHeat(stocks) {
		if (stocks.length === 0) return "";
		const visibleStocks = [...stocks].filter((stock) => stock.amount > 0).sort((a, b) => b.amount - a.amount).slice(0, 36);
		const tiles = layoutTreemap(visibleStocks.map((stock) => ({
			id: stock.code,
			label: stock.name,
			value: stock.amount,
			changePercent: stock.changePercent
		})), 100, 58);
		const stockByCode = new Map(visibleStocks.map((stock) => [stock.code, stock]));
		return tiles.map((tile) => {
			const stock = stockByCode.get(tile.id);
			const density = tile.width >= 15 && tile.height >= 10 ? "is-large" : tile.width >= 9 && tile.height >= 6 ? "is-medium" : tile.width >= 5.5 && tile.height >= 3.6 ? "is-small" : tile.width >= 3 && tile.height >= 2.2 ? "is-tiny" : "is-micro";
			return `
        <button
          type="button"
          class="tv-heat-tile tv-stock-tile ${heatClass(stock.changePercent)} ${density}"
          style="left:${tile.x}%;top:${tile.y / 58 * 100}%;width:${tile.width}%;height:${tile.height / 58 * 100}%"
          data-board-stock="${escapeHtml(stock.code)}"
          title="${escapeHtml(`${stock.name} ${fmtSigned(stock.changePercent, "%")} · 成交量 ${fmtVolume(stock.volume)} · 成交额 ${fmtCompact(stock.amount)}`)}"
          aria-label="${escapeHtml(`${stock.name}，涨跌 ${fmtSigned(stock.changePercent, "%")}，成交额 ${fmtCompact(stock.amount)}`)}"
        >
          <span class="tv-heat-label">${escapeHtml(stock.name)}</span>
          <span class="tv-heat-value">${fmtSigned(stock.changePercent, "%")}</span>
          <span class="tv-heat-meta">${fmtCompact(stock.amount)}</span>
        </button>
      `;
		}).join("");
	}
	function renderFooter() {
		if (!snapshot) return;
		const statusEl = document.getElementById("footer-status");
		const timeStr = snapshot.lastUpdatedAt ? new Date(snapshot.lastUpdatedAt).toLocaleTimeString("zh-CN", { hour12: false }) : "--";
		if (isStealth()) statusEl.textContent = `sync ${timeStr} · stealth (Alt+S)`;
		else statusEl.textContent = isRunningInOrca() ? `实时同步 ${timeStr}` : `本地预览模式 · ${timeStr}（按 Alt+S 切换低调灰色模式）`;
	}
	function renderAll() {
		applyColorScheme();
		applySurfaceMode();
		renderTopTape();
		renderQuoteHeader();
		renderWatchlist();
		if (mainView === "sectors") renderSectors();
		if (mainView === "global") renderGlobal();
		renderResearch();
		renderFooter();
	}
	async function loadAShareBoards(force = false) {
		if (boardDataLoading) return;
		if (!force && boardData && Date.now() - boardLastLoadedAt < 6e4) return;
		const seq = ++boardRequestSeq;
		boardDataLoading = true;
		boardDataError = "";
		renderSectors();
		try {
			const payload = await callWorker("finpulse.getAShareBoards", { force });
			if (seq !== boardRequestSeq) return;
			boardData = payload;
			boardLastLoadedAt = Date.now();
			if (!activeBoard && payload.boards.length > 0) {
				const currentHeat = document.querySelector("#sector-groups [data-board-heat]");
				if (currentHeat && currentHeat.clientWidth > 0 && currentHeat.clientHeight > 0) {
					const measured = Math.max(38, Math.min(82, currentHeat.clientHeight / currentHeat.clientWidth * 100));
					if (Math.abs(measured - boardHeatAspect) > .5) boardHeatAspect = measured;
				}
			}
			if (activeBoard) {
				const fresh = payload.boards.find((board) => board.code === activeBoard.code);
				if (fresh) activeBoard = fresh;
			}
		} catch (err) {
			if (seq !== boardRequestSeq) return;
			boardDataError = err instanceof Error ? err.message : String(err);
		} finally {
			if (seq === boardRequestSeq) {
				boardDataLoading = false;
				if (mainView === "sectors") renderSectors();
			}
		}
	}
	async function loadBoardPreviews(boards) {
		const targets = selectHeatBoards(boards).slice(0, 6).filter((board) => !boardStockPreviews.has(board.code) && !boardStockPreviewInFlight.has(board.code));
		if (targets.length === 0) return;
		let cursor = 0;
		const worker = async () => {
			while (cursor < targets.length) {
				const board = targets[cursor++];
				boardStockPreviewInFlight.add(board.code);
				try {
					const payload = await callWorker("finpulse.getAShareBoard", { code: board.code });
					boardStockPreviews.set(board.code, (payload.stocks ?? []).slice(0, 40));
					if (mainView === "sectors" && activeBoard?.code === board.code && !activeBoardData) renderSectors();
				} catch {} finally {
					boardStockPreviewInFlight.delete(board.code);
				}
			}
		};
		await Promise.all(Array.from({ length: Math.min(2, targets.length) }, worker));
	}
	async function openAShareBoard(code) {
		if (!boardData) return;
		const board = boardData.boards.find((item) => item.code === code);
		if (!board) return;
		const cached = boardStockPreviews.get(code);
		activeBoard = board;
		activeBoardData = cached ? {
			board,
			stocks: cached,
			updatedAt: boardData.updatedAt,
			source: "eastmoney"
		} : null;
		activeBoardError = "";
		activeBoardLoading = !cached;
		renderSectors();
		if (cached) return;
		const seq = ++boardStockRequestSeq;
		try {
			const payload = await callWorker("finpulse.getAShareBoard", { code });
			if (seq !== boardStockRequestSeq) return;
			activeBoardData = payload;
			if (payload.board) activeBoard = payload.board;
		} catch (err) {
			if (seq !== boardStockRequestSeq) return;
			activeBoardError = err instanceof Error ? err.message : String(err);
		} finally {
			if (seq === boardStockRequestSeq) {
				activeBoardLoading = false;
				if (mainView === "sectors") renderSectors();
			}
		}
	}
	function closeAShareBoard() {
		activeBoard = null;
		activeBoardData = null;
		activeBoardError = "";
		activeBoardLoading = false;
		boardStockRequestSeq += 1;
		renderSectors();
	}
	function getCssVar(name, fallback) {
		return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
	}
	function toChartTime(timestamp) {
		return Math.floor(timestamp / 1e3);
	}
	function formatChartTime(time, intraday) {
		const date = /* @__PURE__ */ new Date(time * 1e3);
		const month = String(date.getMonth() + 1).padStart(2, "0");
		const day = String(date.getDate()).padStart(2, "0");
		if (!intraday) return `${String(date.getFullYear()).slice(-2)}-${month}-${day}`;
		return `${month}-${day} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
	}
	function withAlpha(hex, alpha) {
		const value = hex.replace("#", "");
		if (value.length !== 6) return hex;
		return `rgba(${Number.parseInt(value.slice(0, 2), 16)},${Number.parseInt(value.slice(2, 4), 16)},${Number.parseInt(value.slice(4, 6), 16)},${alpha})`;
	}
	function syncFlatBarColors(flat, up, down) {
		if (!candleSeries) return;
		candleSeries.setData(chartBars.map((bar) => {
			const flatBar = bar.close === bar.open;
			flatBar || (bar.close, bar.open);
			return {
				time: toChartTime(bar.timestamp),
				open: bar.open,
				high: bar.high,
				low: bar.low,
				close: bar.close,
				...flatBar ? {
					color: flat,
					borderColor: flat,
					wickColor: flat
				} : {}
			};
		}));
	}
	function applyChartStyles() {
		if (!chart) return;
		const stealth = isStealth();
		const isGlobal = snapshot?.settings.colorScheme === "global";
		const candleColors = resolveCandleColors(stealth, isGlobal);
		const upColor = candleColors.up;
		const downColor = candleColors.down;
		const flatColor = candleColors.flat;
		const gridColor = getCssVar("--tv-border-subtle", "#232733");
		const axisColor = getCssVar("--tv-border", "#2a2e39");
		const panelColor = getCssVar("--tv-panel", "#1e222d");
		const bgColor = getCssVar("--tv-bg", "#131722");
		const textColor = getCssVar("--tv-text-muted", "#787b86");
		const indLines = stealth ? [
			"#b2b7c2",
			"#8b92a0",
			"#6b7280",
			"#4b5563"
		] : [
			"#f59e0b",
			"#2962ff",
			"#ab47bc",
			"#ec407a"
		];
		chart.applyOptions({
			layout: {
				background: {
					type: Yi.Solid,
					color: bgColor
				},
				textColor,
				fontSize: 11,
				fontFamily: "-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", Roboto, sans-serif",
				panes: {
					enableResize: true,
					separatorColor: axisColor,
					separatorHoverColor: "rgba(41, 98, 255, 0.25)"
				},
				attributionLogo: true
			},
			grid: {
				vertLines: {
					color: gridColor,
					style: h.Solid
				},
				horzLines: {
					color: gridColor,
					style: h.Solid
				}
			},
			crosshair: {
				mode: K.Normal,
				vertLine: {
					color: textColor,
					width: 1,
					style: h.Dashed,
					labelVisible: true,
					labelBackgroundColor: panelColor
				},
				horzLine: {
					color: textColor,
					width: 1,
					style: h.Dashed,
					labelVisible: true,
					labelBackgroundColor: panelColor
				}
			},
			rightPriceScale: {
				borderColor: axisColor,
				textColor,
				scaleMargins: {
					top: .06,
					bottom: .24
				}
			},
			timeScale: {
				borderColor: axisColor,
				secondsVisible: false,
				shiftVisibleRangeOnNewBar: true,
				rightBarStaysOnScroll: true,
				tickMarkFormatter: (time) => formatChartTime(Number(time), activeInterval !== "1d" && activeInterval !== "1wk" && activeInterval !== "1mo")
			},
			localization: {
				locale: "zh-CN",
				dateFormat: "yyyy-MM-dd",
				priceFormatter: (price) => fmtPrice(price),
				timeFormatter: (time) => formatChartTime(Number(time), activeInterval !== "1d" && activeInterval !== "1wk" && activeInterval !== "1mo")
			},
			handleScroll: {
				mouseWheel: false,
				pressedMouseMove: true,
				horzTouchDrag: true,
				vertTouchDrag: false
			},
			handleScale: {
				mouseWheel: false,
				pinch: true,
				axisPressedMouseMove: {
					time: true,
					price: true
				},
				axisDoubleClickReset: {
					time: true,
					price: true
				}
			}
		});
		const colorKey = `${stealth}:${isGlobal}`;
		if (colorKey !== chartColorKey) {
			chartColorKey = colorKey;
			syncFlatBarColors(flatColor, upColor, downColor);
			syncIndicatorSeries({ allowAdd: true });
		}
		candleSeries?.applyOptions({
			upColor,
			downColor,
			wickUpColor: upColor,
			wickDownColor: downColor,
			borderUpColor: upColor,
			borderDownColor: downColor,
			borderVisible: false,
			priceLineColor: downColor,
			lastValueVisible: true,
			priceLineVisible: true,
			priceLineWidth: 1,
			priceLineStyle: h.Dashed
		});
		volumeSeries?.applyOptions({
			priceLineVisible: false,
			lastValueVisible: false,
			priceLineWidth: 1
		});
		const maColors = [
			"#f59e0b",
			"#2962ff",
			"#ab47bc",
			"#ec407a"
		];
		for (const [period, series] of maSeries) {
			const colorIndex = Math.max(0, [
				5,
				10,
				20,
				60
			].indexOf(period));
			series.applyOptions({
				color: stealth ? indLines[colorIndex % indLines.length] : maColors[colorIndex],
				lineWidth: 1,
				priceLineVisible: false,
				lastValueVisible: false
			});
		}
		macdSeries?.hist.applyOptions({ base: 0 });
		macdSeries?.dif.applyOptions({
			color: indLines[1],
			lineWidth: 1,
			priceLineVisible: false,
			lastValueVisible: false
		});
		macdSeries?.dea.applyOptions({
			color: indLines[0],
			lineWidth: 1,
			priceLineVisible: false,
			lastValueVisible: false
		});
		kdjSeries?.k.applyOptions({
			color: indLines[0],
			lineWidth: 1,
			priceLineVisible: false,
			lastValueVisible: false
		});
		kdjSeries?.d.applyOptions({
			color: indLines[1],
			lineWidth: 1,
			priceLineVisible: false,
			lastValueVisible: false
		});
		kdjSeries?.j.applyOptions({
			color: indLines[2],
			lineWidth: 1,
			priceLineVisible: false,
			lastValueVisible: false
		});
	}
	function ensureChart() {
		const el = document.getElementById("kline-canvas");
		if (!chart) {
			if (el.clientWidth < 1 || el.clientHeight < 1) {
				chartDataPaused = true;
				return;
			}
			chart = de(el, {
				autoSize: true,
				width: Math.max(1, el.clientWidth),
				height: Math.max(1, el.clientHeight),
				layout: {
					background: {
						type: Yi.Solid,
						color: getCssVar("--tv-bg", "#131722")
					},
					textColor: getCssVar("--tv-text-muted", "#787b86"),
					fontSize: 11,
					panes: {
						enableResize: true,
						separatorColor: getCssVar("--tv-border", "#2a2e39"),
						separatorHoverColor: "rgba(41, 98, 255, 0.25)"
					},
					attributionLogo: true
				},
				crosshair: { mode: K.Normal },
				rightPriceScale: {
					borderColor: getCssVar("--tv-border", "#2a2e39"),
					scaleMargins: {
						top: .06,
						bottom: .24
					}
				},
				timeScale: {
					borderColor: getCssVar("--tv-border", "#2a2e39"),
					secondsVisible: false,
					rightOffset: 4,
					barSpacing: 6,
					minBarSpacing: .75,
					maxBarSpacing: 40,
					shiftVisibleRangeOnNewBar: true,
					rightBarStaysOnScroll: true,
					tickMarkFormatter: (time) => formatChartTime(Number(time), activeInterval !== "1d" && activeInterval !== "1wk" && activeInterval !== "1mo")
				},
				localization: {
					locale: "zh-CN",
					dateFormat: "yyyy-MM-dd",
					priceFormatter: (price) => fmtPrice(price)
				},
				handleScroll: {
					mouseWheel: false,
					pressedMouseMove: true,
					horzTouchDrag: true,
					vertTouchDrag: false
				},
				handleScale: {
					mouseWheel: false,
					pinch: true,
					axisPressedMouseMove: {
						time: true,
						price: true
					},
					axisDoubleClickReset: {
						time: true,
						price: true
					}
				}
			});
			if (!chart) {
				console.error("[finpulse] chart init returned null", {
					width: el.clientWidth,
					height: el.clientHeight
				});
				return;
			}
			candleSeries = chart.addSeries(rr, {
				upColor: "#f23645",
				downColor: "#089981",
				borderVisible: false,
				wickUpColor: "#f23645",
				wickDownColor: "#089981",
				priceLineVisible: true,
				lastValueVisible: true,
				priceLineStyle: h.Dashed,
				priceLineWidth: 1
			});
			volumeSeries = chart.addSeries(lr, {
				priceScaleId: "volume",
				priceFormat: { type: "volume" },
				priceLineVisible: false,
				lastValueVisible: false
			}, 0);
			chart.priceScale("volume", 0).applyOptions({
				scaleMargins: {
					top: .78,
					bottom: 0
				},
				borderVisible: false,
				visible: false
			});
			chartPaneCount = 1;
			applyChartStyles();
			bindChartFollowReset(el);
			prepareChartViewport();
		} else scheduleChartLayout();
		chartDataPaused = false;
		if (chartDataReady) scheduleChartLayout();
	}
	function bindChartFollowReset(el) {
		el.addEventListener("wheel", (event) => {
			if (!chart) return;
			if (Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.2) {
				event.preventDefault();
				event.stopImmediatePropagation();
				followLatestBar = false;
				const range = chart.timeScale().getVisibleLogicalRange();
				if (range) {
					const shift = event.deltaX / 12;
					chart.timeScale().setVisibleLogicalRange({
						from: range.from + shift,
						to: range.to + shift
					});
				}
				return;
			}
			if (event.deltaY === 0) return;
			event.preventDefault();
			event.stopImmediatePropagation();
			followLatestBar = false;
			const normalized = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 32 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? event.deltaY * 120 : event.deltaY;
			const step = Math.max(-1, Math.min(1, normalized / 100));
			chartWheelAnchor = Math.max(0, Math.min(el.clientWidth, event.clientX - el.getBoundingClientRect().left));
			chartWheelDelta += step;
			if (chartWheelFrame) return;
			chartWheelFrame = requestAnimationFrame(() => {
				chartWheelFrame = 0;
				zoomChartAt(chartWheelAnchor, chartWheelDelta);
				chartWheelDelta = 0;
			});
		}, {
			capture: true,
			passive: false
		});
		el.addEventListener("pointerdown", () => {
			followLatestBar = false;
		}, { capture: true });
	}
	function zoomChartAt(anchorX, steps) {
		if (!chart || steps === 0) return;
		const timeScale = chart.timeScale();
		const current = timeScale.getVisibleLogicalRange();
		if (!current) return;
		const paneWidth = chart.paneSize(0).width;
		if (paneWidth <= 0) return;
		const ratio = Math.max(.1, Math.min(1, anchorX / paneWidth));
		const scale = Math.exp(steps * .25);
		const nextWidth = Math.max(6, Math.min(chartBars.length + 10, (current.to - current.from) * scale));
		if (Math.abs(nextWidth - (current.to - current.from)) < .01) return;
		const nextFrom = current.from + (current.to - current.from) * ratio - nextWidth * ratio;
		timeScale.setVisibleLogicalRange({
			from: nextFrom,
			to: nextFrom + nextWidth
		});
	}
	function syncIndicatorSeries(options = {}) {
		if (!chart || !candleSeries) return;
		const allowAdd = options.allowAdd ?? true;
		const candleColors = resolveCandleColors(isStealth(), snapshot?.settings.colorScheme === "global");
		const indLines = isStealth() ? [
			"#b2b7c2",
			"#8b92a0",
			"#6b7280",
			"#4b5563"
		] : [
			"#f59e0b",
			"#2962ff",
			"#ab47bc",
			"#ec407a"
		];
		const maPeriods = [
			5,
			10,
			20,
			60
		];
		const syncVolume = () => {
			if (!volumeSeries) return;
			const displayVolumes = sanitizeVolumeValues(chartBars.map((bar) => bar.volume));
			const volumes = chartBars.map((bar, index) => ({
				time: toChartTime(bar.timestamp),
				value: displayVolumes[index],
				color: (index > 0 ? bar.close >= chartBars[index - 1].close : bar.close >= bar.open) ? withAlpha(candleColors.up, .5) : withAlpha(candleColors.down, .5)
			}));
			volumeSeries.applyOptions({ visible: activeIndicators.has("VOL") });
			volumeSeries.setData(volumes);
		};
		syncVolume();
		applyVolumeScale(document.getElementById("kline-canvas")?.clientHeight ?? 0);
		if (activeIndicators.has("MA")) maPeriods.forEach((period, index) => {
			if (!maSeries.has(period)) {
				const series = chart.addSeries(Re, {
					color: indLines[index],
					lineWidth: 1,
					priceLineVisible: false,
					lastValueVisible: false,
					crosshairMarkerVisible: false
				}, 0);
				maSeries.set(period, series);
			}
		});
		else for (const [period, series] of maSeries) {
			chart.removeSeries(series);
			maSeries.delete(period);
		}
		const closes = chartBars.map((bar) => bar.close);
		const times = chartBars.map((bar) => toChartTime(bar.timestamp));
		for (const [period, series] of maSeries) {
			const values = calculateSMA(closes, period);
			series.setData(values.flatMap((value, index) => value === null ? [] : [{
				time: times[index],
				value
			}]));
		}
		for (const name of ["MACD", "KDJ"]) {
			const existingPane = subPaneIds.get(name);
			const enabled = activeIndicators.has(name);
			if (enabled && !existingPane && allowAdd) {
				if (document.getElementById("kline-canvas").clientHeight < 430) {
					syncIndicatorButtons();
					continue;
				}
				if (name === "MACD") {
					const pane = chart.addPane();
					pane.setStretchFactor(.18);
					const paneIndex = pane.paneIndex();
					macdSeries = {
						hist: chart.addSeries(lr, {
							priceScaleId: "right",
							base: 0,
							priceLineVisible: false,
							lastValueVisible: false
						}, paneIndex),
						dif: chart.addSeries(Re, {
							color: indLines[0],
							lineWidth: 1,
							priceLineVisible: false,
							lastValueVisible: false,
							crosshairMarkerVisible: false
						}, paneIndex),
						dea: chart.addSeries(Re, {
							color: indLines[1],
							lineWidth: 1,
							priceLineVisible: false,
							lastValueVisible: false,
							crosshairMarkerVisible: false
						}, paneIndex)
					};
					subPaneIds.set(name, paneIndex);
				} else {
					const pane = chart.addPane();
					pane.setStretchFactor(.18);
					const paneIndex = pane.paneIndex();
					kdjSeries = {
						k: chart.addSeries(Re, {
							color: indLines[0],
							lineWidth: 1,
							priceLineVisible: false,
							lastValueVisible: false,
							crosshairMarkerVisible: false
						}, paneIndex),
						d: chart.addSeries(Re, {
							color: indLines[1],
							lineWidth: 1,
							priceLineVisible: false,
							lastValueVisible: false,
							crosshairMarkerVisible: false
						}, paneIndex),
						j: chart.addSeries(Re, {
							color: indLines[2],
							lineWidth: 1,
							priceLineVisible: false,
							lastValueVisible: false,
							crosshairMarkerVisible: false
						}, paneIndex)
					};
					subPaneIds.set(name, paneIndex);
				}
			} else if (!enabled && existingPane) {
				const series = name === "MACD" ? macdSeries ? [
					macdSeries.hist,
					macdSeries.dif,
					macdSeries.dea
				] : [] : kdjSeries ? [
					kdjSeries.k,
					kdjSeries.d,
					kdjSeries.j
				] : [];
				const paneCountBefore = chart.panes().length;
				for (const item of series) chart.removeSeries(item);
				if (name === "MACD") macdSeries = null;
				else kdjSeries = null;
				if (chart.panes().length < paneCountBefore) remapPaneIndexes(existingPane);
				subPaneIds.delete(name);
			}
		}
		if (activeIndicators.has("MACD") && macdSeries) {
			const macd = calculateMACD(closes);
			macdSeries.hist.setData(macd.map((point, index) => ({
				time: times[index],
				value: point.hist,
				color: point.hist >= 0 ? withAlpha(candleColors.up, .65) : withAlpha(candleColors.down, .65)
			})));
			macdSeries.dif.setData(macd.map((point, index) => ({
				time: times[index],
				value: point.dif
			})));
			macdSeries.dea.setData(macd.map((point, index) => ({
				time: times[index],
				value: point.dea
			})));
		}
		if (activeIndicators.has("KDJ") && kdjSeries) {
			const kdj = calculateKDJ(chartBars);
			kdjSeries.k.setData(kdj.map((point, index) => ({
				time: times[index],
				value: point.k
			})));
			kdjSeries.d.setData(kdj.map((point, index) => ({
				time: times[index],
				value: point.d
			})));
			kdjSeries.j.setData(kdj.map((point, index) => ({
				time: times[index],
				value: point.j
			})));
		}
		chartPaneCount = Math.max(1, chart.panes().length);
		syncPaneSizes();
		syncIndicatorButtons();
	}
	function syncIndicators() {
		syncIndicatorSeries();
		syncPaneSizes();
	}
	function renderIndicatorSummary(summary) {
		const el = document.getElementById("indicator-summary");
		const trendCls = summary.trendLabel.includes("多头") ? "pill-up" : summary.trendLabel.includes("空头") ? "pill-down" : "pill-flat";
		const macdMap = {
			GOLDEN_CROSS: ["金叉", "pill-up"],
			DEAD_CROSS: ["死叉", "pill-down"],
			BULLISH: ["多头", "pill-up"],
			BEARISH: ["空头", "pill-down"],
			NEUTRAL: ["中性", "pill-flat"]
		};
		const kdjMap = {
			GOLDEN_CROSS: ["金叉", "pill-up"],
			DEAD_CROSS: ["死叉", "pill-down"],
			OVERBOUGHT: ["超买", "pill-down"],
			OVERSOLD: ["超卖", "pill-up"],
			NEUTRAL: ["中性", "pill-flat"]
		};
		const [macdLabel, macdCls] = summary.macd ? macdMap[summary.macd.signal] : ["--", "pill-flat"];
		const [kdjLabel, kdjCls] = summary.kdj ? kdjMap[summary.kdj.signal] : ["--", "pill-flat"];
		el.innerHTML = `
    <div class="tv-tech-item">
      <span class="tv-tech-label">MA</span>
      <span class="tv-tech-badge ${trendCls}">${escapeHtml(summary.trendLabel)}</span>
      <span class="tv-tech-nums">5:${summary.ma5 ? fmtPrice(summary.ma5) : "--"} / 20:${summary.ma20 ? fmtPrice(summary.ma20) : "--"}</span>
    </div>
    ${activeIndicators.has("MACD") ? `<div class="tv-tech-item">
            <span class="tv-tech-label">MACD</span>
            <span class="tv-tech-badge ${macdCls}">${macdLabel}</span>
            <span class="tv-tech-nums">${summary.macd ? `DIF ${summary.macd.dif.toFixed(2)}  DEA ${summary.macd.dea.toFixed(2)}` : "--"}</span>
          </div>` : ""}
    ${activeIndicators.has("KDJ") ? `<div class="tv-tech-item">
            <span class="tv-tech-label">KDJ</span>
            <span class="tv-tech-badge ${kdjCls}">${kdjLabel}</span>
            <span class="tv-tech-nums">${summary.kdj ? `K ${summary.kdj.k.toFixed(1)}  D ${summary.kdj.d.toFixed(1)}  J ${summary.kdj.j.toFixed(1)}` : "--"}</span>
          </div>` : ""}
  `;
	}
	async function loadChartData(force = false) {
		if (!snapshot) return;
		const selectedId = snapshot.watchlist.selectedId;
		const boardCode = selectedId.startsWith("BK:") ? `BK${selectedId.slice(3)}` : "";
		const hookupKey = `${selectedId}::${activeInterval}`;
		if (!force && chartDataReady && hookupKey === chartHookupKey) {
			scheduleChartLayout();
			return;
		}
		ensureChart();
		if (!chart) {
			chartDataPaused = true;
			return;
		}
		const overlay = document.getElementById("chart-loading");
		overlay.classList.remove("hidden");
		overlay.querySelector("span:last-child").textContent = "加载行情数据...";
		try {
			const cachedBoardBars = boardCode && activeBoardData?.board.code === boardCode && activeInterval === "1d" && !force && activeBoardData.bars?.length ? activeBoardData.bars : null;
			const payload = cachedBoardBars ? {
				instrument: {
					id: selectedId,
					code: boardCode,
					name: activeBoardData.board.name,
					market: "CN",
					eastmoneySecId: `90.${boardCode}`,
					yahooSymbol: boardCode,
					currency: "CNY"
				},
				interval: activeInterval,
				bars: cachedBoardBars,
				summary: summarizeIndicators(cachedBoardBars),
				source: "eastmoney"
			} : await callWorker(boardCode ? "finpulse.getBoardKline" : "finpulse.getKline", boardCode ? {
				code: boardCode,
				interval: activeInterval,
				force
			} : {
				id: selectedId,
				interval: activeInterval,
				force
			});
			if (payload.board) {
				activeBoard = payload.board;
				if (payload.stocks) activeBoardData = {
					board: payload.board,
					stocks: payload.stocks,
					...cachedBoardBars ? { bars: cachedBoardBars } : {},
					updatedAt: Date.now(),
					source: "eastmoney"
				};
			}
			ensureChart();
			if (!chart) {
				chartDataPaused = true;
				return;
			}
			chartBars = payload.bars.filter((bar) => Number.isFinite(bar.timestamp)).sort((a, b) => a.timestamp - b.timestamp);
			const candleColors = resolveCandleColors(isStealth(), snapshot?.settings.colorScheme === "global");
			const seenBars = /* @__PURE__ */ new Set();
			chartBars = chartBars.filter((bar) => {
				const time = toChartTime(bar.timestamp);
				if (seenBars.has(time)) return false;
				seenBars.add(time);
				return true;
			});
			syncFlatBarColors(candleColors.flat, candleColors.up, candleColors.down);
			chartDataReady = true;
			chartDataPaused = false;
			syncIndicators();
			if (!activeIndicators.has("VOL")) volumeSeries?.applyOptions({ visible: false });
			prepareChartViewport();
			scheduleChartLayout();
			chartHookupKey = hookupKey;
			renderIndicatorSummary(payload.summary);
			await new Promise((resolve) => requestAnimationFrame(() => resolve()));
			ensureChart();
			if (chart) {
				syncChartViewport();
				chart.timeScale().fitContent();
				const range = chart.timeScale().getVisibleLogicalRange();
				if (range) chart.timeScale().setVisibleLogicalRange({
					from: range.from - 4,
					to: range.to
				});
			}
			overlay.classList.add("hidden");
		} catch (err) {
			console.error("[finpulse] kline load failed", err instanceof Error ? err.stack || err.message : err);
			document.getElementById("indicator-summary").innerHTML = `<span class="tv-tech-label">K 线加载失败：${escapeHtml(err instanceof Error ? err.message : String(err))}</span>`;
		} finally {
			overlay.classList.add("hidden");
		}
	}
	function setMainView(view) {
		mainView = view;
		document.getElementById("view-chart").classList.toggle("active", view === "chart");
		document.getElementById("view-sectors").classList.toggle("active", view === "sectors");
		document.getElementById("view-global").classList.toggle("active", view === "global");
		if (view === "chart") requestAnimationFrame(() => {
			if (isBoardVisible()) try {
				if (chartDataPaused) {
					loadChartData();
					return;
				}
				ensureChart();
				scheduleChartLayout();
			} catch (err) {
				console.error("[finpulse] chart resize failed", err instanceof Error ? err.stack || err.message : err);
			}
		});
	}
	function setSurfaceTab(tab) {
		surfaceTab = tab;
		document.querySelectorAll(".tv-m-tab").forEach((button) => {
			const selected = button.getAttribute("data-tab") === tab;
			button.classList.toggle("active", selected);
			button.setAttribute("aria-selected", String(selected));
			button.tabIndex = selected ? 0 : -1;
		});
		const sidebar = document.getElementById("pane-watchlist");
		const main = document.getElementById("pane-main");
		document.body.dataset.surfaceTab = tab;
		sidebar.classList.toggle("surface-active", tab === "watchlist");
		main.classList.toggle("surface-active", tab !== "watchlist");
		if (tab === "chart") {
			setMainView("chart");
			loadChartData();
		} else if (tab === "global") {
			setMainView("global");
			renderGlobal();
		} else if (tab === "sectors") {
			setMainView("sectors");
			renderSectors();
			if (!boardData && !boardDataLoading) loadAShareBoards();
			else if (boardData) {
				if (Date.now() - boardLastLoadedAt > 6e4) loadAShareBoards();
				else if (activeBoard && !activeBoardData && !activeBoardLoading) openAShareBoard(activeBoard.code);
				else loadBoardPreviews(boardData.boards);
			} else if (boardDataError) loadAShareBoards(true);
		} else if (window.innerWidth >= 760 && !isWideSurface()) {
			setMainView("chart");
			loadChartData();
		}
	}
	async function selectInstrument(id) {
		snapshot = await callWorker("finpulse.selectSymbol", { id });
		companyProfile = null;
		writeBoardState();
		renderAll();
		if (isWideSurface() || window.innerWidth < 760) setSurfaceTab("chart");
		else setMainView("chart");
		if (!id.startsWith("BK:")) loadCompanyProfile();
		await loadChartData();
	}
	async function selectBoardStock(code) {
		const stock = activeBoardData?.stocks.find((item) => item.code === code);
		snapshot = await callWorker("finpulse.addSymbol", {
			symbol: code,
			...stock?.name ? { name: stock.name } : {}
		});
		companyProfile = null;
		writeBoardState();
		renderAll();
		setSurfaceTab("chart");
		await loadChartData();
	}
	async function selectBoardInstrument(code) {
		const board = activeBoard?.code === code ? activeBoard : boardData?.boards.find((item) => item.code === code);
		if (!board) return;
		snapshot = await callWorker("finpulse.selectSymbol", { id: `BK:${code.slice(2)}` });
		snapshot = {
			...snapshot,
			quotes: {
				...snapshot.quotes,
				[`BK:${code.slice(2)}`]: {
					id: `BK:${code.slice(2)}`,
					code,
					name: board.name,
					market: "CN",
					price: board.price,
					prevClose: board.price / (1 + board.changePercent / 100),
					change: board.price - board.price / (1 + board.changePercent / 100),
					changePercent: board.changePercent,
					open: board.price,
					high: board.price,
					low: board.price,
					volume: board.volume,
					currency: "CNY",
					marketState: "CLOSED",
					updatedAt: boardData?.updatedAt ?? Date.now(),
					source: "fallback"
				}
			}
		};
		writeBoardState();
		companyProfile = null;
		renderAll();
		setSurfaceTab("chart");
		await loadChartData();
	}
	function bindEvents() {
		document.getElementById("topbar-tape").addEventListener("click", (e) => {
			const item = e.target.closest("[data-tape-id]");
			if (item) selectInstrument(item.getAttribute("data-tape-id"));
		});
		document.querySelectorAll(".tv-m-tab").forEach((btn) => {
			btn.addEventListener("click", () => {
				const next = btn.getAttribute("data-tab");
				setSurfaceTab(next);
				if (next === "chart" && !companyProfile && !companyLoading) loadCompanyProfile();
			});
			btn.addEventListener("keydown", (event) => {
				const e = event;
				if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
				e.preventDefault();
				const tabs = [...document.querySelectorAll(".tv-m-tab")];
				const index = tabs.indexOf(btn);
				const nextTab = tabs[e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (index + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
				nextTab?.focus();
				setSurfaceTab(nextTab?.getAttribute("data-tab"));
			});
		});
		document.getElementById("add-form").addEventListener("submit", async (e) => {
			e.preventDefault();
			const input = document.getElementById("add-input");
			const errEl = document.getElementById("add-error");
			const symbol = input.value.trim();
			if (!symbol) return;
			errEl.classList.add("hidden");
			try {
				snapshot = await callWorker("finpulse.addSymbol", { symbol });
				input.value = "";
				renderAll();
				await loadChartData();
			} catch (err) {
				errEl.textContent = err instanceof Error ? err.message : String(err);
				errEl.classList.remove("hidden");
			}
		});
		const addInput = document.getElementById("add-input");
		addInput.addEventListener("input", () => requestSuggestions(addInput.value));
		addInput.addEventListener("focus", () => {
			if (suggestions.length > 0) renderSearchSuggestions();
		});
		addInput.addEventListener("blur", () => {
			setTimeout(() => {
				if (!document.querySelector(".tv-search-suggestions")?.matches(":hover")) hideSearchSuggestions();
			}, 120);
		});
		addInput.addEventListener("keydown", (e) => {
			if (e.key === "Escape") {
				suggestions = [];
				hideSearchSuggestions();
				return;
			}
			if (e.key === "Enter" && suggestions.length > 0) {
				e.preventDefault();
				chooseSuggestion(0);
			}
		});
		document.getElementById("search-suggestions").addEventListener("mousedown", (e) => {
			e.preventDefault();
		});
		document.getElementById("search-suggestions").addEventListener("click", (e) => {
			const button = e.target.closest("[data-suggestion-index]");
			if (!button) return;
			chooseSuggestion(Number(button.getAttribute("data-suggestion-index")));
		});
		document.addEventListener("click", (e) => {
			const target = e.target;
			if (!document.querySelector(".tv-search")?.contains(target) && !document.getElementById("search-suggestions")?.contains(target)) hideSearchSuggestions();
		});
		document.getElementById("watchlist-rows").addEventListener("click", async (e) => {
			const target = e.target;
			const actionBtn = target.closest("[data-action]");
			if (actionBtn) {
				e.stopPropagation();
				const action = actionBtn.getAttribute("data-action");
				const id = actionBtn.getAttribute("data-id");
				if (action === "pin") snapshot = await callWorker("finpulse.togglePin", { id });
				else if (action === "remove") snapshot = await callWorker("finpulse.removeSymbol", { id });
				renderAll();
				return;
			}
			const row = target.closest(".tv-stock-card");
			if (row) await selectInstrument(row.getAttribute("data-id"));
		});
		document.getElementById("watchlist-rows").addEventListener("keydown", (e) => {
			const row = e.target.closest(".tv-stock-card");
			if (row && (e.key === "Enter" || e.key === " ")) {
				e.preventDefault();
				selectInstrument(row.getAttribute("data-id"));
			}
		});
		document.getElementById("sector-groups").addEventListener("click", (e) => {
			const target = e.target;
			const boardView = target.closest("[data-board-view]");
			if (boardView) {
				boardViewMode = boardView.getAttribute("data-board-view") === "rank" ? "rank" : "heat";
				renderSectors();
				return;
			}
			if (target.closest("[data-board-export]")) {
				exportBoardsCsv();
				return;
			}
			const boardMetric = target.closest("[data-board-metric]");
			if (boardMetric) {
				const metric = boardMetric.getAttribute("data-board-metric");
				boardHeatMetric = metric === "amount" || metric === "turnoverRate" ? metric : "volume";
				renderSectors();
				return;
			}
			if (target.closest("[data-board-retry]")) {
				loadAShareBoards(true);
				return;
			}
			if (target.closest("[data-board-back]")) {
				closeAShareBoard();
				return;
			}
			const boardKline = target.closest("[data-board-kline]");
			if (boardKline) {
				selectBoardInstrument(boardKline.getAttribute("data-board-kline"));
				return;
			}
			const boardTile = target.closest("[data-board-id]");
			if (boardTile) {
				openAShareBoard(boardTile.getAttribute("data-board-id"));
				return;
			}
			const stockTile = target.closest("[data-board-stock]");
			if (stockTile) {
				selectBoardStock(stockTile.getAttribute("data-board-stock"));
				return;
			}
		});
		document.getElementById("global-groups").addEventListener("click", (e) => {
			const row = e.target.closest("[data-global-id]");
			if (row) selectInstrument(row.getAttribute("data-global-id"));
		});
		document.getElementById("btn-pin").addEventListener("click", async () => {
			if (!snapshot) return;
			snapshot = await callWorker("finpulse.togglePin", { id: snapshot.watchlist.selectedId });
			renderAll();
		});
		const toggleStealth = async () => {
			if (!snapshot) return;
			snapshot = await callWorker("finpulse.updateSettings", { stealthMode: !snapshot.settings.stealthMode });
			renderAll();
		};
		document.getElementById("btn-stealth").addEventListener("click", () => void toggleStealth());
		window.addEventListener("keydown", (e) => {
			if (e.altKey && (e.key === "s" || e.key === "S" || e.code === "KeyS")) {
				e.preventDefault();
				toggleStealth();
			}
		});
		document.getElementById("btn-scheme").addEventListener("click", async () => {
			if (!snapshot) return;
			snapshot = await callWorker("finpulse.updateSettings", { colorScheme: snapshot.settings.colorScheme === "cn" ? "global" : "cn" });
			renderAll();
		});
		document.getElementById("btn-refresh").addEventListener("click", async () => {
			const btn = document.getElementById("btn-refresh");
			btn.classList.add("spinning");
			try {
				snapshot = await callWorker("finpulse.refreshNow");
				renderAll();
				if (mainView === "chart") await loadChartData(true);
				if (mainView === "sectors") loadAShareBoards(true);
				loadCompanyProfile(true);
			} finally {
				setTimeout(() => btn.classList.remove("spinning"), 300);
			}
		});
		document.getElementById("interval-group").addEventListener("click", (e) => {
			const btn = e.target.closest(".tv-bar-btn");
			if (!btn) return;
			activeInterval = btn.getAttribute("data-interval");
			document.querySelectorAll("#interval-group .tv-bar-btn").forEach((b) => {
				b.classList.toggle("active", b === btn);
			});
			writeBoardState();
			loadChartData();
		});
		document.getElementById("indicator-group").addEventListener("click", (e) => {
			const btn = e.target.closest(".tv-bar-btn");
			if (!btn) return;
			const ind = btn.getAttribute("data-ind");
			if (activeIndicators.has(ind)) activeIndicators.delete(ind);
			else activeIndicators.add(ind);
			btn.classList.toggle("active", activeIndicators.has(ind));
			if (chartDataReady) syncIndicators();
			writeBoardState();
		});
		document.querySelector(".tv-research-tabs")?.addEventListener("click", (e) => {
			const button = e.target.closest("[data-research-tab]");
			if (!button) return;
			const tab = button.dataset.researchTab;
			if (!tab) return;
			if (tab === activeResearchTab) {
				researchCollapsed = !researchCollapsed;
				researchLayoutOverride = true;
			} else {
				activeResearchTab = tab;
				researchCollapsed = false;
				researchLayoutOverride = true;
			}
			renderResearch();
		});
		document.getElementById("btn-research-collapse").addEventListener("click", () => {
			researchCollapsed = !researchCollapsed;
			researchLayoutOverride = true;
			renderResearch();
			scheduleChartLayout();
		});
		document.getElementById("btn-chart-help").addEventListener("click", () => {
			document.getElementById("chart-help").classList.toggle("hidden");
		});
		document.getElementById("btn-chart-latest").addEventListener("click", () => {
			followLatestBar = true;
			chart?.timeScale().scrollToRealTime();
		});
		document.getElementById("btn-chart-reset").addEventListener("click", () => {
			const width = document.getElementById("kline-canvas")?.clientWidth ?? 520;
			chart?.applyOptions({ timeScale: {
				barSpacing: Math.max(2, Math.min(8, (width - 48) / 90)),
				rightOffset: Math.max(2, Math.min(8, width / 220))
			} });
			chart?.priceScale("right").applyOptions({ autoScale: true });
			prepareChartViewport();
		});
		window.addEventListener("resize", () => {
			applySurfaceMode();
			renderTopTape();
			scheduleChartLayout();
			if (window.innerWidth >= 760 && !isWideSurface() && surfaceTab === "watchlist") ensureChart();
		});
		window.addEventListener("beforeunload", () => {
			chart?.remove();
			chart = null;
			candleSeries = null;
			volumeSeries = null;
			chartBars = [];
			chartDataReady = false;
			chartColorKey = "";
			chartPaneCount = 0;
			subPaneIds.clear();
			maSeries.clear();
			macdSeries = null;
			kdjSeries = null;
		});
	}
	async function bootstrap() {
		const editor = await openBoardDocument();
		if (editor) {
			boardDocument = editor;
			persistBoard = !editor.readOnly;
			applyBoardState(editor.value);
			editor.onReplace((next) => {
				applyBoardState(next);
				if (snapshot && mainView === "chart") loadChartData();
			});
		}
		bindEvents();
		setSurfaceTab(initialTabOverride ?? (isWideSurface() ? "chart" : "watchlist"));
		onThemeChange(() => {
			applyChartStyles();
			if (mainView === "sectors") renderSectors();
			if (mainView === "global") renderGlobal();
		});
		onDocumentVisibility(() => {
			if (document.visibilityState === "visible" && mainView === "chart") scheduleChartLayout();
		});
		onWorkerQuotes((fresh) => {
			if (snapshot && fresh.lastUpdatedAt < snapshot.lastUpdatedAt) return;
			const selectedChanged = snapshot?.watchlist.selectedId !== fresh.watchlist.selectedId;
			snapshot = fresh;
			loading = false;
			if (boardDocument?.value.selectedId && boardDocument.value.selectedId !== fresh.watchlist.selectedId) {
				callWorker("finpulse.selectSymbol", { id: boardDocument.value.selectedId }).then((selected) => {
					snapshot = selected;
					renderQuoteHeader();
					renderWatchlist();
					renderTopTape();
					renderFooter();
					if (mainView === "chart") loadChartData();
				}).catch(() => void 0);
				return;
			}
			if (selectedChanged) {
				companyProfile = null;
				if (!fresh.watchlist.selectedId.startsWith("BK:")) loadCompanyProfile();
			}
			renderQuoteHeader();
			renderWatchlist();
			renderTopTape();
			renderFooter();
			if (selectedChanged) renderResearch();
			if (mainView === "global") renderGlobal();
		});
		loading = true;
		applySurfaceMode();
		renderAll();
		try {
			snapshot = await callWorker("finpulse.getSnapshot");
			loading = false;
			renderAll();
			const initialTab = initialTabOverride ?? (isWideSurface() ? "chart" : "watchlist");
			setSurfaceTab(initialTab);
			const selectedId = snapshot?.watchlist.selectedId ?? "";
			const tasks = [];
			if (!selectedId.startsWith("BK:")) tasks.push(loadCompanyProfile());
			if (initialTab === "chart" || isWideSurface() || window.innerWidth >= 760) tasks.push(loadChartData());
			await Promise.allSettled(tasks);
		} catch (err) {
			console.error("[finpulse] bootstrap failed", err instanceof Error ? err.stack || err.message : err);
			loading = false;
			const el = document.getElementById("watchlist-rows");
			el.innerHTML = `<div class="tv-list-loading">行情加载失败：${escapeHtml(err instanceof Error ? err.message : String(err))}</div>`;
		}
	}
	bootstrap().catch((err) => {
		console.error("[finpulse] fatal bootstrap error", err instanceof Error ? err.stack || err.message : err);
		const el = document.getElementById("watchlist-rows");
		if (el) el.innerHTML = `<div class="tv-list-loading">初始化失败：请打开 Orca 插件日志</div>`;
	});
})();
