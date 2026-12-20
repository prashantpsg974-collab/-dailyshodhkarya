// Browser compatibility polyfills for Windows 7 (Chrome <=109, Edge <=109, Firefox <=115) and older browsers

if (typeof globalThis === "undefined" && typeof window !== "undefined") {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (window as any).globalThis = window;
}

// Promise.withResolvers (Chrome 119+, Firefox 121+, Safari 17.4+)
if (typeof Promise.withResolvers !== "function") {
  Promise.withResolvers = function withResolvers<T>() {
    let resolve!: (value: T | PromiseLike<T>) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };
}

// AbortSignal.any (Chrome 116+, Firefox 124+, Safari 17.4+)
if (typeof AbortSignal !== "undefined" && typeof AbortSignal.any !== "function") {
  AbortSignal.any = function any(signals: AbortSignal[]): AbortSignal {
    const controller = new AbortController();

    const onAbort = (event: Event) => {
      const target = event.target as AbortSignal | null;
      controller.abort(target ? target.reason : undefined);
      cleanup();
    };

    const cleanup = () => {
      for (const sig of signals) {
        sig?.removeEventListener("abort", onAbort);
      }
    };

    for (const sig of signals) {
      if (!sig) continue;
      if (sig.aborted) {
        controller.abort(sig.reason);
        return controller.signal;
      }
      sig.addEventListener("abort", onAbort, { once: true });
    }

    return controller.signal;
  };
}

// Guard partial/broken OffscreenCanvas on older Chromium/Firefox builds so pdfjs falls back to HTMLCanvasElement
try {
  if (typeof OffscreenCanvas !== "undefined") {
    const testCanvas = new OffscreenCanvas(1, 1);
    const ctx = testCanvas.getContext("2d");
    if (!ctx) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (globalThis as any).OffscreenCanvas = undefined;
    }
  }
} catch {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).OffscreenCanvas = undefined;
}

// Minimal 2D DOMMatrix fallback for very old desktop browsers missing DOMMatrix
if (typeof globalThis !== "undefined" && typeof globalThis.DOMMatrix === "undefined") {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Win = globalThis as any;
  if (typeof Win.WebKitCSSMatrix === "function") {
    Win.DOMMatrix = Win.WebKitCSSMatrix;
  } else {
    class FallbackDOMMatrix {
      a = 1;
      b = 0;
      c = 0;
      d = 1;
      e = 0;
      f = 0;
      is2D = true;

      constructor(init?: number[] | string) {
        if (Array.isArray(init) && init.length >= 6) {
          [this.a, this.b, this.c, this.d, this.e, this.f] = init;
        }
      }

      multiply(other: FallbackDOMMatrix) {
        return new FallbackDOMMatrix([
          this.a * other.a + this.c * other.b,
          this.b * other.a + this.d * other.b,
          this.a * other.c + this.c * other.d,
          this.b * other.c + this.d * other.d,
          this.a * other.e + this.c * other.f + this.e,
          this.b * other.e + this.d * other.f + this.f,
        ]);
      }

      translate(tx = 0, ty = 0) {
        return this.multiply(new FallbackDOMMatrix([1, 0, 0, 1, tx, ty]));
      }

      scale(sx = 1, sy = sx) {
        return this.multiply(new FallbackDOMMatrix([sx, 0, 0, sy, 0, 0]));
      }

      transformPoint(point?: { x?: number; y?: number; z?: number; w?: number }) {
        const x = point?.x ?? 0;
        const y = point?.y ?? 0;
        return {
          x: this.a * x + this.c * y + this.e,
          y: this.b * x + this.d * y + this.f,
          z: point?.z ?? 0,
          w: point?.w ?? 1,
        };
      }
    }
    Win.DOMMatrix = FallbackDOMMatrix;
  }
}

// Object.hasOwn (Chrome 93+, Firefox 92+)
if (typeof Object.hasOwn !== "function") {
  Object.hasOwn = function hasOwn(obj: object, prop: PropertyKey): boolean {
    if (obj === null || obj === undefined) {
      throw new TypeError("Cannot convert undefined or null to object");
    }
    return Object.prototype.hasOwnProperty.call(Object(obj), prop);
  };
}

// Array.prototype.at (Chrome 92+, Firefox 90+)
if (typeof Array.prototype.at !== "function") {
  Object.defineProperty(Array.prototype, "at", {
    configurable: true,
    writable: true,
    value: function at<T>(this: T[], index: number): T | undefined {
      const len = this.length >>> 0;
      const relativeIndex = Math.trunc(index) || 0;
      const k = relativeIndex >= 0 ? relativeIndex : len + relativeIndex;
      if (k < 0 || k >= len) return undefined;
      return this[k];
    },
  });
}

// String.prototype.at (Chrome 92+, Firefox 90+)
if (typeof String.prototype.at !== "function") {
  Object.defineProperty(String.prototype, "at", {
    configurable: true,
    writable: true,
    value: function at(this: string, index: number): string | undefined {
      const str = String(this);
      const len = str.length;
      const relativeIndex = Math.trunc(index) || 0;
      const k = relativeIndex >= 0 ? relativeIndex : len + relativeIndex;
      if (k < 0 || k >= len) return undefined;
      return str.charAt(k);
    },
  });
}

// Array.prototype.findLast (Chrome 97+, Firefox 104+)
if (typeof Array.prototype.findLast !== "function") {
  Object.defineProperty(Array.prototype, "findLast", {
    configurable: true,
    writable: true,
    value: function findLast<T>(
      this: T[],
      predicate: (value: T, index: number, array: T[]) => boolean,
      thisArg?: unknown
    ): T | undefined {
      for (let i = this.length - 1; i >= 0; i--) {
        const val = this[i];
        if (predicate.call(thisArg, val, i, this)) {
          return val;
        }
      }
      return undefined;
    },
  });
}

// Array.prototype.findLastIndex (Chrome 97+, Firefox 104+)
if (typeof Array.prototype.findLastIndex !== "function") {
  Object.defineProperty(Array.prototype, "findLastIndex", {
    configurable: true,
    writable: true,
    value: function findLastIndex<T>(
      this: T[],
      predicate: (value: T, index: number, array: T[]) => boolean,
      thisArg?: unknown
    ): number {
      for (let i = this.length - 1; i >= 0; i--) {
        if (predicate.call(thisArg, this[i], i, this)) {
          return i;
        }
      }
      return -1;
    },
  });
}

// Array.prototype.toReversed (Chrome 110+, Firefox 115+)
if (typeof Array.prototype.toReversed !== "function") {
  Object.defineProperty(Array.prototype, "toReversed", {
    configurable: true,
    writable: true,
    value: function toReversed<T>(this: T[]): T[] {
      return [...this].reverse();
    },
  });
}

// Array.prototype.toSorted (Chrome 110+, Firefox 115+)
if (typeof Array.prototype.toSorted !== "function") {
  Object.defineProperty(Array.prototype, "toSorted", {
    configurable: true,
    writable: true,
    value: function toSorted<T>(
      this: T[],
      compareFn?: (a: T, b: T) => number
    ): T[] {
      return [...this].sort(compareFn);
    },
  });
}

// String.prototype.replaceAll (Chrome 85+, Firefox 77+)
if (typeof String.prototype.replaceAll !== "function") {
  Object.defineProperty(String.prototype, "replaceAll", {
    configurable: true,
    writable: true,
    value: function replaceAll(
      this: string,
      searchValue: string | RegExp,
      replaceValue: string | ((substring: string, ...args: unknown[]) => string)
    ): string {
      if (searchValue instanceof RegExp) {
        if (!searchValue.global) {
          throw new TypeError("replaceAll must be called with a global RegExp");
        }
        return this.replace(searchValue, replaceValue as string);
      }
      return this.split(String(searchValue)).join(String(replaceValue));
    },
  });
}

// URL.canParse (Chrome 120+, Firefox 115+)
if (typeof URL !== "undefined" && typeof URL.canParse !== "function") {
  URL.canParse = function canParse(url: string | URL, base?: string | URL): boolean {
    try {
      new URL(String(url), base !== undefined ? String(base) : undefined);
      return true;
    } catch {
      return false;
    }
  };
}

// structuredClone fallback (Chrome 98+, Firefox 94+)
if (typeof globalThis.structuredClone !== "function") {
  globalThis.structuredClone = function structuredCloneFallback<T>(value: T): T {
    if (value === undefined || value === null || typeof value !== "object") {
      return value;
    }
    return JSON.parse(JSON.stringify(value)) as T;
  };
}
