var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target2) => (target2 = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target2, "default", { value: mod, enumerable: true }) : target2,
  mod
));

// node_modules/ws/lib/constants.js
var require_constants = __commonJS({
  "node_modules/ws/lib/constants.js"(exports2, module2) {
    "use strict";
    var BINARY_TYPES = ["nodebuffer", "arraybuffer", "fragments"];
    var hasBlob = typeof Blob !== "undefined";
    if (hasBlob) BINARY_TYPES.push("blob");
    module2.exports = {
      BINARY_TYPES,
      EMPTY_BUFFER: Buffer.alloc(0),
      GUID: "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",
      hasBlob,
      kForOnEventAttribute: Symbol("kIsForOnEventAttribute"),
      kListener: Symbol("kListener"),
      kStatusCode: Symbol("status-code"),
      kWebSocket: Symbol("websocket"),
      NOOP: () => {
      }
    };
  }
});

// node_modules/ws/lib/buffer-util.js
var require_buffer_util = __commonJS({
  "node_modules/ws/lib/buffer-util.js"(exports2, module2) {
    "use strict";
    var { EMPTY_BUFFER } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    function concat(list, totalLength) {
      if (list.length === 0) return EMPTY_BUFFER;
      if (list.length === 1) return list[0];
      const target2 = Buffer.allocUnsafe(totalLength);
      let offset = 0;
      for (let i = 0; i < list.length; i++) {
        const buf = list[i];
        target2.set(buf, offset);
        offset += buf.length;
      }
      if (offset < totalLength) {
        return new FastBuffer(target2.buffer, target2.byteOffset, offset);
      }
      return target2;
    }
    function _mask(source, mask, output, offset, length) {
      for (let i = 0; i < length; i++) {
        output[offset + i] = source[i] ^ mask[i & 3];
      }
    }
    function _unmask(buffer, mask) {
      for (let i = 0; i < buffer.length; i++) {
        buffer[i] ^= mask[i & 3];
      }
    }
    function toArrayBuffer(buf) {
      if (buf.length === buf.buffer.byteLength) {
        return buf.buffer;
      }
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
    }
    function toBuffer(data) {
      toBuffer.readOnly = true;
      if (Buffer.isBuffer(data)) return data;
      let buf;
      if (data instanceof ArrayBuffer) {
        buf = new FastBuffer(data);
      } else if (ArrayBuffer.isView(data)) {
        buf = new FastBuffer(data.buffer, data.byteOffset, data.byteLength);
      } else {
        buf = Buffer.from(data);
        toBuffer.readOnly = false;
      }
      return buf;
    }
    module2.exports = {
      concat,
      mask: _mask,
      toArrayBuffer,
      toBuffer,
      unmask: _unmask
    };
    if (!process.env.WS_NO_BUFFER_UTIL) {
      try {
        const bufferUtil = require("bufferutil");
        module2.exports.mask = function(source, mask, output, offset, length) {
          if (length < 48) _mask(source, mask, output, offset, length);
          else bufferUtil.mask(source, mask, output, offset, length);
        };
        module2.exports.unmask = function(buffer, mask) {
          if (buffer.length < 32) _unmask(buffer, mask);
          else bufferUtil.unmask(buffer, mask);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/limiter.js
var require_limiter = __commonJS({
  "node_modules/ws/lib/limiter.js"(exports2, module2) {
    "use strict";
    var kDone = Symbol("kDone");
    var kRun = Symbol("kRun");
    var Limiter = class {
      /**
       * Creates a new `Limiter`.
       *
       * @param {Number} [concurrency=Infinity] The maximum number of jobs allowed
       *     to run concurrently
       */
      constructor(concurrency) {
        this[kDone] = () => {
          this.pending--;
          this[kRun]();
        };
        this.concurrency = concurrency || Infinity;
        this.jobs = [];
        this.pending = 0;
      }
      /**
       * Adds a job to the queue.
       *
       * @param {Function} job The job to run
       * @public
       */
      add(job) {
        this.jobs.push(job);
        this[kRun]();
      }
      /**
       * Removes a job from the queue and runs it if possible.
       *
       * @private
       */
      [kRun]() {
        if (this.pending === this.concurrency) return;
        if (this.jobs.length) {
          const job = this.jobs.shift();
          this.pending++;
          job(this[kDone]);
        }
      }
    };
    module2.exports = Limiter;
  }
});

// node_modules/ws/lib/permessage-deflate.js
var require_permessage_deflate = __commonJS({
  "node_modules/ws/lib/permessage-deflate.js"(exports2, module2) {
    "use strict";
    var zlib = require("zlib");
    var bufferUtil = require_buffer_util();
    var Limiter = require_limiter();
    var { kStatusCode } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    var TRAILER = Buffer.from([0, 0, 255, 255]);
    var kPerMessageDeflate = Symbol("permessage-deflate");
    var kTotalLength = Symbol("total-length");
    var kCallback = Symbol("callback");
    var kBuffers = Symbol("buffers");
    var kError = Symbol("error");
    var zlibLimiter;
    var PerMessageDeflate = class {
      /**
       * Creates a PerMessageDeflate instance.
       *
       * @param {Object} [options] Configuration options
       * @param {(Boolean|Number)} [options.clientMaxWindowBits] Advertise support
       *     for, or request, a custom client window size
       * @param {Boolean} [options.clientNoContextTakeover=false] Advertise/
       *     acknowledge disabling of client context takeover
       * @param {Number} [options.concurrencyLimit=10] The number of concurrent
       *     calls to zlib
       * @param {(Boolean|Number)} [options.serverMaxWindowBits] Request/confirm the
       *     use of a custom server window size
       * @param {Boolean} [options.serverNoContextTakeover=false] Request/accept
       *     disabling of server context takeover
       * @param {Number} [options.threshold=1024] Size (in bytes) below which
       *     messages should not be compressed if context takeover is disabled
       * @param {Object} [options.zlibDeflateOptions] Options to pass to zlib on
       *     deflate
       * @param {Object} [options.zlibInflateOptions] Options to pass to zlib on
       *     inflate
       * @param {Boolean} [isServer=false] Create the instance in either server or
       *     client mode
       * @param {Number} [maxPayload=0] The maximum allowed message length
       */
      constructor(options, isServer, maxPayload) {
        this._maxPayload = maxPayload | 0;
        this._options = options || {};
        this._threshold = this._options.threshold !== void 0 ? this._options.threshold : 1024;
        this._isServer = !!isServer;
        this._deflate = null;
        this._inflate = null;
        this.params = null;
        if (!zlibLimiter) {
          const concurrency = this._options.concurrencyLimit !== void 0 ? this._options.concurrencyLimit : 10;
          zlibLimiter = new Limiter(concurrency);
        }
      }
      /**
       * @type {String}
       */
      static get extensionName() {
        return "permessage-deflate";
      }
      /**
       * Create an extension negotiation offer.
       *
       * @return {Object} Extension parameters
       * @public
       */
      offer() {
        const params = {};
        if (this._options.serverNoContextTakeover) {
          params.server_no_context_takeover = true;
        }
        if (this._options.clientNoContextTakeover) {
          params.client_no_context_takeover = true;
        }
        if (this._options.serverMaxWindowBits) {
          params.server_max_window_bits = this._options.serverMaxWindowBits;
        }
        if (this._options.clientMaxWindowBits) {
          params.client_max_window_bits = this._options.clientMaxWindowBits;
        } else if (this._options.clientMaxWindowBits == null) {
          params.client_max_window_bits = true;
        }
        return params;
      }
      /**
       * Accept an extension negotiation offer/response.
       *
       * @param {Array} configurations The extension negotiation offers/reponse
       * @return {Object} Accepted configuration
       * @public
       */
      accept(configurations) {
        configurations = this.normalizeParams(configurations);
        this.params = this._isServer ? this.acceptAsServer(configurations) : this.acceptAsClient(configurations);
        return this.params;
      }
      /**
       * Releases all resources used by the extension.
       *
       * @public
       */
      cleanup() {
        if (this._inflate) {
          this._inflate.close();
          this._inflate = null;
        }
        if (this._deflate) {
          const callback = this._deflate[kCallback];
          this._deflate.close();
          this._deflate = null;
          if (callback) {
            callback(
              new Error(
                "The deflate stream was closed while data was being processed"
              )
            );
          }
        }
      }
      /**
       *  Accept an extension negotiation offer.
       *
       * @param {Array} offers The extension negotiation offers
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsServer(offers) {
        const opts = this._options;
        const accepted = offers.find((params) => {
          if (opts.serverNoContextTakeover === false && params.server_no_context_takeover || params.server_max_window_bits && (opts.serverMaxWindowBits === false || typeof opts.serverMaxWindowBits === "number" && opts.serverMaxWindowBits > params.server_max_window_bits) || typeof opts.clientMaxWindowBits === "number" && !params.client_max_window_bits) {
            return false;
          }
          return true;
        });
        if (!accepted) {
          throw new Error("None of the extension offers can be accepted");
        }
        if (opts.serverNoContextTakeover) {
          accepted.server_no_context_takeover = true;
        }
        if (opts.clientNoContextTakeover) {
          accepted.client_no_context_takeover = true;
        }
        if (typeof opts.serverMaxWindowBits === "number") {
          accepted.server_max_window_bits = opts.serverMaxWindowBits;
        }
        if (typeof opts.clientMaxWindowBits === "number") {
          accepted.client_max_window_bits = opts.clientMaxWindowBits;
        } else if (accepted.client_max_window_bits === true || opts.clientMaxWindowBits === false) {
          delete accepted.client_max_window_bits;
        }
        return accepted;
      }
      /**
       * Accept the extension negotiation response.
       *
       * @param {Array} response The extension negotiation response
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsClient(response) {
        const params = response[0];
        if (this._options.clientNoContextTakeover === false && params.client_no_context_takeover) {
          throw new Error('Unexpected parameter "client_no_context_takeover"');
        }
        if (!params.client_max_window_bits) {
          if (typeof this._options.clientMaxWindowBits === "number") {
            params.client_max_window_bits = this._options.clientMaxWindowBits;
          }
        } else if (this._options.clientMaxWindowBits === false || typeof this._options.clientMaxWindowBits === "number" && params.client_max_window_bits > this._options.clientMaxWindowBits) {
          throw new Error(
            'Unexpected or invalid parameter "client_max_window_bits"'
          );
        }
        return params;
      }
      /**
       * Normalize parameters.
       *
       * @param {Array} configurations The extension negotiation offers/reponse
       * @return {Array} The offers/response with normalized parameters
       * @private
       */
      normalizeParams(configurations) {
        configurations.forEach((params) => {
          Object.keys(params).forEach((key) => {
            let value = params[key];
            if (value.length > 1) {
              throw new Error(`Parameter "${key}" must have only a single value`);
            }
            value = value[0];
            if (key === "client_max_window_bits") {
              if (value !== true) {
                const num = +value;
                if (!Number.isInteger(num) || num < 8 || num > 15) {
                  throw new TypeError(
                    `Invalid value for parameter "${key}": ${value}`
                  );
                }
                value = num;
              } else if (!this._isServer) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else if (key === "server_max_window_bits") {
              const num = +value;
              if (!Number.isInteger(num) || num < 8 || num > 15) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
              value = num;
            } else if (key === "client_no_context_takeover" || key === "server_no_context_takeover") {
              if (value !== true) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else {
              throw new Error(`Unknown parameter "${key}"`);
            }
            params[key] = value;
          });
        });
        return configurations;
      }
      /**
       * Decompress data. Concurrency limited.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      decompress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._decompress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Compress data. Concurrency limited.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      compress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._compress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Decompress data.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _decompress(data, fin, callback) {
        const endpoint = this._isServer ? "client" : "server";
        if (!this._inflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._inflate = zlib.createInflateRaw({
            ...this._options.zlibInflateOptions,
            windowBits
          });
          this._inflate[kPerMessageDeflate] = this;
          this._inflate[kTotalLength] = 0;
          this._inflate[kBuffers] = [];
          this._inflate.on("error", inflateOnError);
          this._inflate.on("data", inflateOnData);
        }
        this._inflate[kCallback] = callback;
        this._inflate.write(data);
        if (fin) this._inflate.write(TRAILER);
        this._inflate.flush(() => {
          const err = this._inflate[kError];
          if (err) {
            this._inflate.close();
            this._inflate = null;
            callback(err);
            return;
          }
          const data2 = bufferUtil.concat(
            this._inflate[kBuffers],
            this._inflate[kTotalLength]
          );
          if (this._inflate._readableState.endEmitted) {
            this._inflate.close();
            this._inflate = null;
          } else {
            this._inflate[kTotalLength] = 0;
            this._inflate[kBuffers] = [];
            if (fin && this.params[`${endpoint}_no_context_takeover`]) {
              this._inflate.reset();
            }
          }
          callback(null, data2);
        });
      }
      /**
       * Compress data.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _compress(data, fin, callback) {
        const endpoint = this._isServer ? "server" : "client";
        if (!this._deflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._deflate = zlib.createDeflateRaw({
            ...this._options.zlibDeflateOptions,
            windowBits
          });
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          this._deflate.on("data", deflateOnData);
        }
        this._deflate[kCallback] = callback;
        this._deflate.write(data);
        this._deflate.flush(zlib.Z_SYNC_FLUSH, () => {
          if (!this._deflate) {
            return;
          }
          let data2 = bufferUtil.concat(
            this._deflate[kBuffers],
            this._deflate[kTotalLength]
          );
          if (fin) {
            data2 = new FastBuffer(data2.buffer, data2.byteOffset, data2.length - 4);
          }
          this._deflate[kCallback] = null;
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          if (fin && this.params[`${endpoint}_no_context_takeover`]) {
            this._deflate.reset();
          }
          callback(null, data2);
        });
      }
    };
    module2.exports = PerMessageDeflate;
    function deflateOnData(chunk) {
      this[kBuffers].push(chunk);
      this[kTotalLength] += chunk.length;
    }
    function inflateOnData(chunk) {
      this[kTotalLength] += chunk.length;
      if (this[kPerMessageDeflate]._maxPayload < 1 || this[kTotalLength] <= this[kPerMessageDeflate]._maxPayload) {
        this[kBuffers].push(chunk);
        return;
      }
      this[kError] = new RangeError("Max payload size exceeded");
      this[kError].code = "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH";
      this[kError][kStatusCode] = 1009;
      this.removeListener("data", inflateOnData);
      this.reset();
    }
    function inflateOnError(err) {
      this[kPerMessageDeflate]._inflate = null;
      if (this[kError]) {
        this[kCallback](this[kError]);
        return;
      }
      err[kStatusCode] = 1007;
      this[kCallback](err);
    }
  }
});

// node_modules/ws/lib/validation.js
var require_validation = __commonJS({
  "node_modules/ws/lib/validation.js"(exports2, module2) {
    "use strict";
    var { isUtf8 } = require("buffer");
    var { hasBlob } = require_constants();
    var tokenChars = [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 0 - 15
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 16 - 31
      0,
      1,
      0,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      1,
      1,
      0,
      1,
      1,
      0,
      // 32 - 47
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      0,
      0,
      0,
      // 48 - 63
      0,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 64 - 79
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      1,
      1,
      // 80 - 95
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 96 - 111
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      1,
      0,
      1,
      0
      // 112 - 127
    ];
    function isValidStatusCode(code) {
      return code >= 1e3 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006 || code >= 3e3 && code <= 4999;
    }
    function _isValidUTF8(buf) {
      const len = buf.length;
      let i = 0;
      while (i < len) {
        if ((buf[i] & 128) === 0) {
          i++;
        } else if ((buf[i] & 224) === 192) {
          if (i + 1 === len || (buf[i + 1] & 192) !== 128 || (buf[i] & 254) === 192) {
            return false;
          }
          i += 2;
        } else if ((buf[i] & 240) === 224) {
          if (i + 2 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || buf[i] === 224 && (buf[i + 1] & 224) === 128 || // Overlong
          buf[i] === 237 && (buf[i + 1] & 224) === 160) {
            return false;
          }
          i += 3;
        } else if ((buf[i] & 248) === 240) {
          if (i + 3 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || (buf[i + 3] & 192) !== 128 || buf[i] === 240 && (buf[i + 1] & 240) === 128 || // Overlong
          buf[i] === 244 && buf[i + 1] > 143 || buf[i] > 244) {
            return false;
          }
          i += 4;
        } else {
          return false;
        }
      }
      return true;
    }
    function isBlob(value) {
      return hasBlob && typeof value === "object" && typeof value.arrayBuffer === "function" && typeof value.type === "string" && typeof value.stream === "function" && (value[Symbol.toStringTag] === "Blob" || value[Symbol.toStringTag] === "File");
    }
    module2.exports = {
      isBlob,
      isValidStatusCode,
      isValidUTF8: _isValidUTF8,
      tokenChars
    };
    if (isUtf8) {
      module2.exports.isValidUTF8 = function(buf) {
        return buf.length < 24 ? _isValidUTF8(buf) : isUtf8(buf);
      };
    } else if (!process.env.WS_NO_UTF_8_VALIDATE) {
      try {
        const isValidUTF8 = require("utf-8-validate");
        module2.exports.isValidUTF8 = function(buf) {
          return buf.length < 32 ? _isValidUTF8(buf) : isValidUTF8(buf);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/receiver.js
var require_receiver = __commonJS({
  "node_modules/ws/lib/receiver.js"(exports2, module2) {
    "use strict";
    var { Writable } = require("stream");
    var PerMessageDeflate = require_permessage_deflate();
    var {
      BINARY_TYPES,
      EMPTY_BUFFER,
      kStatusCode,
      kWebSocket
    } = require_constants();
    var { concat, toArrayBuffer, unmask } = require_buffer_util();
    var { isValidStatusCode, isValidUTF8 } = require_validation();
    var FastBuffer = Buffer[Symbol.species];
    var GET_INFO = 0;
    var GET_PAYLOAD_LENGTH_16 = 1;
    var GET_PAYLOAD_LENGTH_64 = 2;
    var GET_MASK = 3;
    var GET_DATA = 4;
    var INFLATING = 5;
    var DEFER_EVENT = 6;
    var Receiver2 = class extends Writable {
      /**
       * Creates a Receiver instance.
       *
       * @param {Object} [options] Options object
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {String} [options.binaryType=nodebuffer] The type for binary data
       * @param {Object} [options.extensions] An object containing the negotiated
       *     extensions
       * @param {Boolean} [options.isServer=false] Specifies whether to operate in
       *     client or server mode
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       */
      constructor(options = {}) {
        super();
        this._allowSynchronousEvents = options.allowSynchronousEvents !== void 0 ? options.allowSynchronousEvents : true;
        this._binaryType = options.binaryType || BINARY_TYPES[0];
        this._extensions = options.extensions || {};
        this._isServer = !!options.isServer;
        this._maxPayload = options.maxPayload | 0;
        this._skipUTF8Validation = !!options.skipUTF8Validation;
        this[kWebSocket] = void 0;
        this._bufferedBytes = 0;
        this._buffers = [];
        this._compressed = false;
        this._payloadLength = 0;
        this._mask = void 0;
        this._fragmented = 0;
        this._masked = false;
        this._fin = false;
        this._opcode = 0;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._fragments = [];
        this._errored = false;
        this._loop = false;
        this._state = GET_INFO;
      }
      /**
       * Implements `Writable.prototype._write()`.
       *
       * @param {Buffer} chunk The chunk of data to write
       * @param {String} encoding The character encoding of `chunk`
       * @param {Function} cb Callback
       * @private
       */
      _write(chunk, encoding, cb) {
        if (this._opcode === 8 && this._state == GET_INFO) return cb();
        this._bufferedBytes += chunk.length;
        this._buffers.push(chunk);
        this.startLoop(cb);
      }
      /**
       * Consumes `n` bytes from the buffered data.
       *
       * @param {Number} n The number of bytes to consume
       * @return {Buffer} The consumed bytes
       * @private
       */
      consume(n) {
        this._bufferedBytes -= n;
        if (n === this._buffers[0].length) return this._buffers.shift();
        if (n < this._buffers[0].length) {
          const buf = this._buffers[0];
          this._buffers[0] = new FastBuffer(
            buf.buffer,
            buf.byteOffset + n,
            buf.length - n
          );
          return new FastBuffer(buf.buffer, buf.byteOffset, n);
        }
        const dst = Buffer.allocUnsafe(n);
        do {
          const buf = this._buffers[0];
          const offset = dst.length - n;
          if (n >= buf.length) {
            dst.set(this._buffers.shift(), offset);
          } else {
            dst.set(new Uint8Array(buf.buffer, buf.byteOffset, n), offset);
            this._buffers[0] = new FastBuffer(
              buf.buffer,
              buf.byteOffset + n,
              buf.length - n
            );
          }
          n -= buf.length;
        } while (n > 0);
        return dst;
      }
      /**
       * Starts the parsing loop.
       *
       * @param {Function} cb Callback
       * @private
       */
      startLoop(cb) {
        this._loop = true;
        do {
          switch (this._state) {
            case GET_INFO:
              this.getInfo(cb);
              break;
            case GET_PAYLOAD_LENGTH_16:
              this.getPayloadLength16(cb);
              break;
            case GET_PAYLOAD_LENGTH_64:
              this.getPayloadLength64(cb);
              break;
            case GET_MASK:
              this.getMask();
              break;
            case GET_DATA:
              this.getData(cb);
              break;
            case INFLATING:
            case DEFER_EVENT:
              this._loop = false;
              return;
          }
        } while (this._loop);
        if (!this._errored) cb();
      }
      /**
       * Reads the first two bytes of a frame.
       *
       * @param {Function} cb Callback
       * @private
       */
      getInfo(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        const buf = this.consume(2);
        if ((buf[0] & 48) !== 0) {
          const error = this.createError(
            RangeError,
            "RSV2 and RSV3 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_2_3"
          );
          cb(error);
          return;
        }
        const compressed2 = (buf[0] & 64) === 64;
        if (compressed2 && !this._extensions[PerMessageDeflate.extensionName]) {
          const error = this.createError(
            RangeError,
            "RSV1 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_1"
          );
          cb(error);
          return;
        }
        this._fin = (buf[0] & 128) === 128;
        this._opcode = buf[0] & 15;
        this._payloadLength = buf[1] & 127;
        if (this._opcode === 0) {
          if (compressed2) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (!this._fragmented) {
            const error = this.createError(
              RangeError,
              "invalid opcode 0",
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._opcode = this._fragmented;
        } else if (this._opcode === 1 || this._opcode === 2) {
          if (this._fragmented) {
            const error = this.createError(
              RangeError,
              `invalid opcode ${this._opcode}`,
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._compressed = compressed2;
        } else if (this._opcode > 7 && this._opcode < 11) {
          if (!this._fin) {
            const error = this.createError(
              RangeError,
              "FIN must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_FIN"
            );
            cb(error);
            return;
          }
          if (compressed2) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (this._payloadLength > 125 || this._opcode === 8 && this._payloadLength === 1) {
            const error = this.createError(
              RangeError,
              `invalid payload length ${this._payloadLength}`,
              true,
              1002,
              "WS_ERR_INVALID_CONTROL_PAYLOAD_LENGTH"
            );
            cb(error);
            return;
          }
        } else {
          const error = this.createError(
            RangeError,
            `invalid opcode ${this._opcode}`,
            true,
            1002,
            "WS_ERR_INVALID_OPCODE"
          );
          cb(error);
          return;
        }
        if (!this._fin && !this._fragmented) this._fragmented = this._opcode;
        this._masked = (buf[1] & 128) === 128;
        if (this._isServer) {
          if (!this._masked) {
            const error = this.createError(
              RangeError,
              "MASK must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_MASK"
            );
            cb(error);
            return;
          }
        } else if (this._masked) {
          const error = this.createError(
            RangeError,
            "MASK must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_MASK"
          );
          cb(error);
          return;
        }
        if (this._payloadLength === 126) this._state = GET_PAYLOAD_LENGTH_16;
        else if (this._payloadLength === 127) this._state = GET_PAYLOAD_LENGTH_64;
        else this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+16).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength16(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        this._payloadLength = this.consume(2).readUInt16BE(0);
        this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+64).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength64(cb) {
        if (this._bufferedBytes < 8) {
          this._loop = false;
          return;
        }
        const buf = this.consume(8);
        const num = buf.readUInt32BE(0);
        if (num > Math.pow(2, 53 - 32) - 1) {
          const error = this.createError(
            RangeError,
            "Unsupported WebSocket frame: payload length > 2^53 - 1",
            false,
            1009,
            "WS_ERR_UNSUPPORTED_DATA_PAYLOAD_LENGTH"
          );
          cb(error);
          return;
        }
        this._payloadLength = num * Math.pow(2, 32) + buf.readUInt32BE(4);
        this.haveLength(cb);
      }
      /**
       * Payload length has been read.
       *
       * @param {Function} cb Callback
       * @private
       */
      haveLength(cb) {
        if (this._payloadLength && this._opcode < 8) {
          this._totalPayloadLength += this._payloadLength;
          if (this._totalPayloadLength > this._maxPayload && this._maxPayload > 0) {
            const error = this.createError(
              RangeError,
              "Max payload size exceeded",
              false,
              1009,
              "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
            );
            cb(error);
            return;
          }
        }
        if (this._masked) this._state = GET_MASK;
        else this._state = GET_DATA;
      }
      /**
       * Reads mask bytes.
       *
       * @private
       */
      getMask() {
        if (this._bufferedBytes < 4) {
          this._loop = false;
          return;
        }
        this._mask = this.consume(4);
        this._state = GET_DATA;
      }
      /**
       * Reads data bytes.
       *
       * @param {Function} cb Callback
       * @private
       */
      getData(cb) {
        let data = EMPTY_BUFFER;
        if (this._payloadLength) {
          if (this._bufferedBytes < this._payloadLength) {
            this._loop = false;
            return;
          }
          data = this.consume(this._payloadLength);
          if (this._masked && (this._mask[0] | this._mask[1] | this._mask[2] | this._mask[3]) !== 0) {
            unmask(data, this._mask);
          }
        }
        if (this._opcode > 7) {
          this.controlMessage(data, cb);
          return;
        }
        if (this._compressed) {
          this._state = INFLATING;
          this.decompress(data, cb);
          return;
        }
        if (data.length) {
          this._messageLength = this._totalPayloadLength;
          this._fragments.push(data);
        }
        this.dataMessage(cb);
      }
      /**
       * Decompresses data.
       *
       * @param {Buffer} data Compressed data
       * @param {Function} cb Callback
       * @private
       */
      decompress(data, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];
        perMessageDeflate.decompress(data, this._fin, (err, buf) => {
          if (err) return cb(err);
          if (buf.length) {
            this._messageLength += buf.length;
            if (this._messageLength > this._maxPayload && this._maxPayload > 0) {
              const error = this.createError(
                RangeError,
                "Max payload size exceeded",
                false,
                1009,
                "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
              );
              cb(error);
              return;
            }
            this._fragments.push(buf);
          }
          this.dataMessage(cb);
          if (this._state === GET_INFO) this.startLoop(cb);
        });
      }
      /**
       * Handles a data message.
       *
       * @param {Function} cb Callback
       * @private
       */
      dataMessage(cb) {
        if (!this._fin) {
          this._state = GET_INFO;
          return;
        }
        const messageLength = this._messageLength;
        const fragments = this._fragments;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._fragmented = 0;
        this._fragments = [];
        if (this._opcode === 2) {
          let data;
          if (this._binaryType === "nodebuffer") {
            data = concat(fragments, messageLength);
          } else if (this._binaryType === "arraybuffer") {
            data = toArrayBuffer(concat(fragments, messageLength));
          } else if (this._binaryType === "blob") {
            data = new Blob(fragments);
          } else {
            data = fragments;
          }
          if (this._allowSynchronousEvents) {
            this.emit("message", data, true);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", data, true);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        } else {
          const buf = concat(fragments, messageLength);
          if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
            const error = this.createError(
              Error,
              "invalid UTF-8 sequence",
              true,
              1007,
              "WS_ERR_INVALID_UTF8"
            );
            cb(error);
            return;
          }
          if (this._state === INFLATING || this._allowSynchronousEvents) {
            this.emit("message", buf, false);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", buf, false);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        }
      }
      /**
       * Handles a control message.
       *
       * @param {Buffer} data Data to handle
       * @return {(Error|RangeError|undefined)} A possible error
       * @private
       */
      controlMessage(data, cb) {
        if (this._opcode === 8) {
          if (data.length === 0) {
            this._loop = false;
            this.emit("conclude", 1005, EMPTY_BUFFER);
            this.end();
          } else {
            const code = data.readUInt16BE(0);
            if (!isValidStatusCode(code)) {
              const error = this.createError(
                RangeError,
                `invalid status code ${code}`,
                true,
                1002,
                "WS_ERR_INVALID_CLOSE_CODE"
              );
              cb(error);
              return;
            }
            const buf = new FastBuffer(
              data.buffer,
              data.byteOffset + 2,
              data.length - 2
            );
            if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
              const error = this.createError(
                Error,
                "invalid UTF-8 sequence",
                true,
                1007,
                "WS_ERR_INVALID_UTF8"
              );
              cb(error);
              return;
            }
            this._loop = false;
            this.emit("conclude", code, buf);
            this.end();
          }
          this._state = GET_INFO;
          return;
        }
        if (this._allowSynchronousEvents) {
          this.emit(this._opcode === 9 ? "ping" : "pong", data);
          this._state = GET_INFO;
        } else {
          this._state = DEFER_EVENT;
          setImmediate(() => {
            this.emit(this._opcode === 9 ? "ping" : "pong", data);
            this._state = GET_INFO;
            this.startLoop(cb);
          });
        }
      }
      /**
       * Builds an error object.
       *
       * @param {function(new:Error|RangeError)} ErrorCtor The error constructor
       * @param {String} message The error message
       * @param {Boolean} prefix Specifies whether or not to add a default prefix to
       *     `message`
       * @param {Number} statusCode The status code
       * @param {String} errorCode The exposed error code
       * @return {(Error|RangeError)} The error
       * @private
       */
      createError(ErrorCtor, message, prefix, statusCode, errorCode) {
        this._loop = false;
        this._errored = true;
        const err = new ErrorCtor(
          prefix ? `Invalid WebSocket frame: ${message}` : message
        );
        Error.captureStackTrace(err, this.createError);
        err.code = errorCode;
        err[kStatusCode] = statusCode;
        return err;
      }
    };
    module2.exports = Receiver2;
  }
});

// node_modules/ws/lib/sender.js
var require_sender = __commonJS({
  "node_modules/ws/lib/sender.js"(exports2, module2) {
    "use strict";
    var { Duplex } = require("stream");
    var { randomFillSync } = require("crypto");
    var PerMessageDeflate = require_permessage_deflate();
    var { EMPTY_BUFFER, kWebSocket, NOOP } = require_constants();
    var { isBlob, isValidStatusCode } = require_validation();
    var { mask: applyMask, toBuffer } = require_buffer_util();
    var kByteLength = Symbol("kByteLength");
    var maskBuffer = Buffer.alloc(4);
    var RANDOM_POOL_SIZE = 8 * 1024;
    var randomPool;
    var randomPoolPointer = RANDOM_POOL_SIZE;
    var DEFAULT = 0;
    var DEFLATING = 1;
    var GET_BLOB_DATA = 2;
    var Sender2 = class _Sender {
      /**
       * Creates a Sender instance.
       *
       * @param {Duplex} socket The connection socket
       * @param {Object} [extensions] An object containing the negotiated extensions
       * @param {Function} [generateMask] The function used to generate the masking
       *     key
       */
      constructor(socket, extensions, generateMask) {
        this._extensions = extensions || {};
        if (generateMask) {
          this._generateMask = generateMask;
          this._maskBuffer = Buffer.alloc(4);
        }
        this._socket = socket;
        this._firstFragment = true;
        this._compress = false;
        this._bufferedBytes = 0;
        this._queue = [];
        this._state = DEFAULT;
        this.onerror = NOOP;
        this[kWebSocket] = void 0;
      }
      /**
       * Frames a piece of data according to the HyBi WebSocket protocol.
       *
       * @param {(Buffer|String)} data The data to frame
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @return {(Buffer|String)[]} The framed data
       * @public
       */
      static frame(data, options) {
        let mask;
        let merge = false;
        let offset = 2;
        let skipMasking = false;
        if (options.mask) {
          mask = options.maskBuffer || maskBuffer;
          if (options.generateMask) {
            options.generateMask(mask);
          } else {
            if (randomPoolPointer === RANDOM_POOL_SIZE) {
              if (randomPool === void 0) {
                randomPool = Buffer.alloc(RANDOM_POOL_SIZE);
              }
              randomFillSync(randomPool, 0, RANDOM_POOL_SIZE);
              randomPoolPointer = 0;
            }
            mask[0] = randomPool[randomPoolPointer++];
            mask[1] = randomPool[randomPoolPointer++];
            mask[2] = randomPool[randomPoolPointer++];
            mask[3] = randomPool[randomPoolPointer++];
          }
          skipMasking = (mask[0] | mask[1] | mask[2] | mask[3]) === 0;
          offset = 6;
        }
        let dataLength;
        if (typeof data === "string") {
          if ((!options.mask || skipMasking) && options[kByteLength] !== void 0) {
            dataLength = options[kByteLength];
          } else {
            data = Buffer.from(data);
            dataLength = data.length;
          }
        } else {
          dataLength = data.length;
          merge = options.mask && options.readOnly && !skipMasking;
        }
        let payloadLength = dataLength;
        if (dataLength >= 65536) {
          offset += 8;
          payloadLength = 127;
        } else if (dataLength > 125) {
          offset += 2;
          payloadLength = 126;
        }
        const target2 = Buffer.allocUnsafe(merge ? dataLength + offset : offset);
        target2[0] = options.fin ? options.opcode | 128 : options.opcode;
        if (options.rsv1) target2[0] |= 64;
        target2[1] = payloadLength;
        if (payloadLength === 126) {
          target2.writeUInt16BE(dataLength, 2);
        } else if (payloadLength === 127) {
          target2[2] = target2[3] = 0;
          target2.writeUIntBE(dataLength, 4, 6);
        }
        if (!options.mask) return [target2, data];
        target2[1] |= 128;
        target2[offset - 4] = mask[0];
        target2[offset - 3] = mask[1];
        target2[offset - 2] = mask[2];
        target2[offset - 1] = mask[3];
        if (skipMasking) return [target2, data];
        if (merge) {
          applyMask(data, mask, target2, offset, dataLength);
          return [target2];
        }
        applyMask(data, mask, data, 0, dataLength);
        return [target2, data];
      }
      /**
       * Sends a close message to the other peer.
       *
       * @param {Number} [code] The status code component of the body
       * @param {(String|Buffer)} [data] The message component of the body
       * @param {Boolean} [mask=false] Specifies whether or not to mask the message
       * @param {Function} [cb] Callback
       * @public
       */
      close(code, data, mask, cb) {
        let buf;
        if (code === void 0) {
          buf = EMPTY_BUFFER;
        } else if (typeof code !== "number" || !isValidStatusCode(code)) {
          throw new TypeError("First argument must be a valid error code number");
        } else if (data === void 0 || !data.length) {
          buf = Buffer.allocUnsafe(2);
          buf.writeUInt16BE(code, 0);
        } else {
          const length = Buffer.byteLength(data);
          if (length > 123) {
            throw new RangeError("The message must not be greater than 123 bytes");
          }
          buf = Buffer.allocUnsafe(2 + length);
          buf.writeUInt16BE(code, 0);
          if (typeof data === "string") {
            buf.write(data, 2);
          } else {
            buf.set(data, 2);
          }
        }
        const options = {
          [kByteLength]: buf.length,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 8,
          readOnly: false,
          rsv1: false
        };
        if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, buf, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(buf, options), cb);
        }
      }
      /**
       * Sends a ping message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      ping(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 9,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a pong message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      pong(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 10,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a data message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Object} options Options object
       * @param {Boolean} [options.binary=false] Specifies whether `data` is binary
       *     or text
       * @param {Boolean} [options.compress=false] Specifies whether or not to
       *     compress `data`
       * @param {Boolean} [options.fin=false] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Function} [cb] Callback
       * @public
       */
      send(data, options, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];
        let opcode = options.binary ? 2 : 1;
        let rsv1 = options.compress;
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (this._firstFragment) {
          this._firstFragment = false;
          if (rsv1 && perMessageDeflate && perMessageDeflate.params[perMessageDeflate._isServer ? "server_no_context_takeover" : "client_no_context_takeover"]) {
            rsv1 = byteLength >= perMessageDeflate._threshold;
          }
          this._compress = rsv1;
        } else {
          rsv1 = false;
          opcode = 0;
        }
        if (options.fin) this._firstFragment = true;
        const opts = {
          [kByteLength]: byteLength,
          fin: options.fin,
          generateMask: this._generateMask,
          mask: options.mask,
          maskBuffer: this._maskBuffer,
          opcode,
          readOnly,
          rsv1
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, this._compress, opts, cb]);
          } else {
            this.getBlobData(data, this._compress, opts, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, this._compress, opts, cb]);
        } else {
          this.dispatch(data, this._compress, opts, cb);
        }
      }
      /**
       * Gets the contents of a blob as binary data.
       *
       * @param {Blob} blob The blob
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     the data
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      getBlobData(blob, compress, options, cb) {
        this._bufferedBytes += options[kByteLength];
        this._state = GET_BLOB_DATA;
        blob.arrayBuffer().then((arrayBuffer) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while the blob was being read"
            );
            process.nextTick(callCallbacks, this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          const data = toBuffer(arrayBuffer);
          if (!compress) {
            this._state = DEFAULT;
            this.sendFrame(_Sender.frame(data, options), cb);
            this.dequeue();
          } else {
            this.dispatch(data, compress, options, cb);
          }
        }).catch((err) => {
          process.nextTick(onError, this, err, cb);
        });
      }
      /**
       * Dispatches a message.
       *
       * @param {(Buffer|String)} data The message to send
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     `data`
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      dispatch(data, compress, options, cb) {
        if (!compress) {
          this.sendFrame(_Sender.frame(data, options), cb);
          return;
        }
        const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];
        this._bufferedBytes += options[kByteLength];
        this._state = DEFLATING;
        perMessageDeflate.compress(data, options.fin, (_, buf) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while data was being compressed"
            );
            callCallbacks(this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          this._state = DEFAULT;
          options.readOnly = false;
          this.sendFrame(_Sender.frame(buf, options), cb);
          this.dequeue();
        });
      }
      /**
       * Executes queued send operations.
       *
       * @private
       */
      dequeue() {
        while (this._state === DEFAULT && this._queue.length) {
          const params = this._queue.shift();
          this._bufferedBytes -= params[3][kByteLength];
          Reflect.apply(params[0], this, params.slice(1));
        }
      }
      /**
       * Enqueues a send operation.
       *
       * @param {Array} params Send operation parameters.
       * @private
       */
      enqueue(params) {
        this._bufferedBytes += params[3][kByteLength];
        this._queue.push(params);
      }
      /**
       * Sends a frame.
       *
       * @param {(Buffer | String)[]} list The frame to send
       * @param {Function} [cb] Callback
       * @private
       */
      sendFrame(list, cb) {
        if (list.length === 2) {
          this._socket.cork();
          this._socket.write(list[0]);
          this._socket.write(list[1], cb);
          this._socket.uncork();
        } else {
          this._socket.write(list[0], cb);
        }
      }
    };
    module2.exports = Sender2;
    function callCallbacks(sender, err, cb) {
      if (typeof cb === "function") cb(err);
      for (let i = 0; i < sender._queue.length; i++) {
        const params = sender._queue[i];
        const callback = params[params.length - 1];
        if (typeof callback === "function") callback(err);
      }
    }
    function onError(sender, err, cb) {
      callCallbacks(sender, err, cb);
      sender.onerror(err);
    }
  }
});

// node_modules/ws/lib/event-target.js
var require_event_target = __commonJS({
  "node_modules/ws/lib/event-target.js"(exports2, module2) {
    "use strict";
    var { kForOnEventAttribute, kListener } = require_constants();
    var kCode = Symbol("kCode");
    var kData = Symbol("kData");
    var kError = Symbol("kError");
    var kMessage = Symbol("kMessage");
    var kReason = Symbol("kReason");
    var kTarget = Symbol("kTarget");
    var kType = Symbol("kType");
    var kWasClean = Symbol("kWasClean");
    var Event = class {
      /**
       * Create a new `Event`.
       *
       * @param {String} type The name of the event
       * @throws {TypeError} If the `type` argument is not specified
       */
      constructor(type) {
        this[kTarget] = null;
        this[kType] = type;
      }
      /**
       * @type {*}
       */
      get target() {
        return this[kTarget];
      }
      /**
       * @type {String}
       */
      get type() {
        return this[kType];
      }
    };
    Object.defineProperty(Event.prototype, "target", { enumerable: true });
    Object.defineProperty(Event.prototype, "type", { enumerable: true });
    var CloseEvent = class extends Event {
      /**
       * Create a new `CloseEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {Number} [options.code=0] The status code explaining why the
       *     connection was closed
       * @param {String} [options.reason=''] A human-readable string explaining why
       *     the connection was closed
       * @param {Boolean} [options.wasClean=false] Indicates whether or not the
       *     connection was cleanly closed
       */
      constructor(type, options = {}) {
        super(type);
        this[kCode] = options.code === void 0 ? 0 : options.code;
        this[kReason] = options.reason === void 0 ? "" : options.reason;
        this[kWasClean] = options.wasClean === void 0 ? false : options.wasClean;
      }
      /**
       * @type {Number}
       */
      get code() {
        return this[kCode];
      }
      /**
       * @type {String}
       */
      get reason() {
        return this[kReason];
      }
      /**
       * @type {Boolean}
       */
      get wasClean() {
        return this[kWasClean];
      }
    };
    Object.defineProperty(CloseEvent.prototype, "code", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "reason", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "wasClean", { enumerable: true });
    var ErrorEvent = class extends Event {
      /**
       * Create a new `ErrorEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.error=null] The error that generated this event
       * @param {String} [options.message=''] The error message
       */
      constructor(type, options = {}) {
        super(type);
        this[kError] = options.error === void 0 ? null : options.error;
        this[kMessage] = options.message === void 0 ? "" : options.message;
      }
      /**
       * @type {*}
       */
      get error() {
        return this[kError];
      }
      /**
       * @type {String}
       */
      get message() {
        return this[kMessage];
      }
    };
    Object.defineProperty(ErrorEvent.prototype, "error", { enumerable: true });
    Object.defineProperty(ErrorEvent.prototype, "message", { enumerable: true });
    var MessageEvent = class extends Event {
      /**
       * Create a new `MessageEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.data=null] The message content
       */
      constructor(type, options = {}) {
        super(type);
        this[kData] = options.data === void 0 ? null : options.data;
      }
      /**
       * @type {*}
       */
      get data() {
        return this[kData];
      }
    };
    Object.defineProperty(MessageEvent.prototype, "data", { enumerable: true });
    var EventTarget = {
      /**
       * Register an event listener.
       *
       * @param {String} type A string representing the event type to listen for
       * @param {(Function|Object)} handler The listener to add
       * @param {Object} [options] An options object specifies characteristics about
       *     the event listener
       * @param {Boolean} [options.once=false] A `Boolean` indicating that the
       *     listener should be invoked at most once after being added. If `true`,
       *     the listener would be automatically removed when invoked.
       * @public
       */
      addEventListener(type, handler, options = {}) {
        for (const listener of this.listeners(type)) {
          if (!options[kForOnEventAttribute] && listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            return;
          }
        }
        let wrapper;
        if (type === "message") {
          wrapper = function onMessage(data, isBinary) {
            const event = new MessageEvent("message", {
              data: isBinary ? data : data.toString()
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "close") {
          wrapper = function onClose(code, message) {
            const event = new CloseEvent("close", {
              code,
              reason: message.toString(),
              wasClean: this._closeFrameReceived && this._closeFrameSent
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "error") {
          wrapper = function onError(error) {
            const event = new ErrorEvent("error", {
              error,
              message: error.message
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "open") {
          wrapper = function onOpen() {
            const event = new Event("open");
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else {
          return;
        }
        wrapper[kForOnEventAttribute] = !!options[kForOnEventAttribute];
        wrapper[kListener] = handler;
        if (options.once) {
          this.once(type, wrapper);
        } else {
          this.on(type, wrapper);
        }
      },
      /**
       * Remove an event listener.
       *
       * @param {String} type A string representing the event type to remove
       * @param {(Function|Object)} handler The listener to remove
       * @public
       */
      removeEventListener(type, handler) {
        for (const listener of this.listeners(type)) {
          if (listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            this.removeListener(type, listener);
            break;
          }
        }
      }
    };
    module2.exports = {
      CloseEvent,
      ErrorEvent,
      Event,
      EventTarget,
      MessageEvent
    };
    function callListener(listener, thisArg, event) {
      if (typeof listener === "object" && listener.handleEvent) {
        listener.handleEvent.call(listener, event);
      } else {
        listener.call(thisArg, event);
      }
    }
  }
});

// node_modules/ws/lib/extension.js
var require_extension = __commonJS({
  "node_modules/ws/lib/extension.js"(exports2, module2) {
    "use strict";
    var { tokenChars } = require_validation();
    function push(dest, name, elem) {
      if (dest[name] === void 0) dest[name] = [elem];
      else dest[name].push(elem);
    }
    function parse(header) {
      const offers = /* @__PURE__ */ Object.create(null);
      let params = /* @__PURE__ */ Object.create(null);
      let mustUnescape = false;
      let isEscaping = false;
      let inQuotes = false;
      let extensionName;
      let paramName;
      let start = -1;
      let code = -1;
      let end = -1;
      let i = 0;
      for (; i < header.length; i++) {
        code = header.charCodeAt(i);
        if (extensionName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (i !== 0 && (code === 32 || code === 9)) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            const name = header.slice(start, end);
            if (code === 44) {
              push(offers, name, params);
              params = /* @__PURE__ */ Object.create(null);
            } else {
              extensionName = name;
            }
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else if (paramName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (code === 32 || code === 9) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            push(params, header.slice(start, end), true);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            start = end = -1;
          } else if (code === 61 && start !== -1 && end === -1) {
            paramName = header.slice(start, i);
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else {
          if (isEscaping) {
            if (tokenChars[code] !== 1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (start === -1) start = i;
            else if (!mustUnescape) mustUnescape = true;
            isEscaping = false;
          } else if (inQuotes) {
            if (tokenChars[code] === 1) {
              if (start === -1) start = i;
            } else if (code === 34 && start !== -1) {
              inQuotes = false;
              end = i;
            } else if (code === 92) {
              isEscaping = true;
            } else {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
          } else if (code === 34 && header.charCodeAt(i - 1) === 61) {
            inQuotes = true;
          } else if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (start !== -1 && (code === 32 || code === 9)) {
            if (end === -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            let value = header.slice(start, end);
            if (mustUnescape) {
              value = value.replace(/\\/g, "");
              mustUnescape = false;
            }
            push(params, paramName, value);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            paramName = void 0;
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        }
      }
      if (start === -1 || inQuotes || code === 32 || code === 9) {
        throw new SyntaxError("Unexpected end of input");
      }
      if (end === -1) end = i;
      const token = header.slice(start, end);
      if (extensionName === void 0) {
        push(offers, token, params);
      } else {
        if (paramName === void 0) {
          push(params, token, true);
        } else if (mustUnescape) {
          push(params, paramName, token.replace(/\\/g, ""));
        } else {
          push(params, paramName, token);
        }
        push(offers, extensionName, params);
      }
      return offers;
    }
    function format(extensions) {
      return Object.keys(extensions).map((extension) => {
        let configurations = extensions[extension];
        if (!Array.isArray(configurations)) configurations = [configurations];
        return configurations.map((params) => {
          return [extension].concat(
            Object.keys(params).map((k) => {
              let values = params[k];
              if (!Array.isArray(values)) values = [values];
              return values.map((v) => v === true ? k : `${k}=${v}`).join("; ");
            })
          ).join("; ");
        }).join(", ");
      }).join(", ");
    }
    module2.exports = { format, parse };
  }
});

// node_modules/ws/lib/websocket.js
var require_websocket = __commonJS({
  "node_modules/ws/lib/websocket.js"(exports2, module2) {
    "use strict";
    var EventEmitter = require("events");
    var https = require("https");
    var http2 = require("http");
    var net = require("net");
    var tls = require("tls");
    var { randomBytes: randomBytes2, createHash } = require("crypto");
    var { Duplex, Readable } = require("stream");
    var { URL } = require("url");
    var PerMessageDeflate = require_permessage_deflate();
    var Receiver2 = require_receiver();
    var Sender2 = require_sender();
    var { isBlob } = require_validation();
    var {
      BINARY_TYPES,
      EMPTY_BUFFER,
      GUID,
      kForOnEventAttribute,
      kListener,
      kStatusCode,
      kWebSocket,
      NOOP
    } = require_constants();
    var {
      EventTarget: { addEventListener, removeEventListener }
    } = require_event_target();
    var { format, parse } = require_extension();
    var { toBuffer } = require_buffer_util();
    var closeTimeout = 30 * 1e3;
    var kAborted = Symbol("kAborted");
    var protocolVersions = [8, 13];
    var readyStates = ["CONNECTING", "OPEN", "CLOSING", "CLOSED"];
    var subprotocolRegex = /^[!#$%&'*+\-.0-9A-Z^_`|a-z~]+$/;
    var WebSocket2 = class _WebSocket extends EventEmitter {
      /**
       * Create a new `WebSocket`.
       *
       * @param {(String|URL)} address The URL to which to connect
       * @param {(String|String[])} [protocols] The subprotocols
       * @param {Object} [options] Connection options
       */
      constructor(address, protocols, options) {
        super();
        this._binaryType = BINARY_TYPES[0];
        this._closeCode = 1006;
        this._closeFrameReceived = false;
        this._closeFrameSent = false;
        this._closeMessage = EMPTY_BUFFER;
        this._closeTimer = null;
        this._errorEmitted = false;
        this._extensions = {};
        this._paused = false;
        this._protocol = "";
        this._readyState = _WebSocket.CONNECTING;
        this._receiver = null;
        this._sender = null;
        this._socket = null;
        if (address !== null) {
          this._bufferedAmount = 0;
          this._isServer = false;
          this._redirects = 0;
          if (protocols === void 0) {
            protocols = [];
          } else if (!Array.isArray(protocols)) {
            if (typeof protocols === "object" && protocols !== null) {
              options = protocols;
              protocols = [];
            } else {
              protocols = [protocols];
            }
          }
          initAsClient(this, address, protocols, options);
        } else {
          this._autoPong = options.autoPong;
          this._isServer = true;
        }
      }
      /**
       * For historical reasons, the custom "nodebuffer" type is used by the default
       * instead of "blob".
       *
       * @type {String}
       */
      get binaryType() {
        return this._binaryType;
      }
      set binaryType(type) {
        if (!BINARY_TYPES.includes(type)) return;
        this._binaryType = type;
        if (this._receiver) this._receiver._binaryType = type;
      }
      /**
       * @type {Number}
       */
      get bufferedAmount() {
        if (!this._socket) return this._bufferedAmount;
        return this._socket._writableState.length + this._sender._bufferedBytes;
      }
      /**
       * @type {String}
       */
      get extensions() {
        return Object.keys(this._extensions).join();
      }
      /**
       * @type {Boolean}
       */
      get isPaused() {
        return this._paused;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onclose() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onerror() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onopen() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onmessage() {
        return null;
      }
      /**
       * @type {String}
       */
      get protocol() {
        return this._protocol;
      }
      /**
       * @type {Number}
       */
      get readyState() {
        return this._readyState;
      }
      /**
       * @type {String}
       */
      get url() {
        return this._url;
      }
      /**
       * Set up the socket and the internal resources.
       *
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Object} options Options object
       * @param {Boolean} [options.allowSynchronousEvents=false] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Number} [options.maxPayload=0] The maximum allowed message size
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @private
       */
      setSocket(socket, head, options) {
        const receiver = new Receiver2({
          allowSynchronousEvents: options.allowSynchronousEvents,
          binaryType: this.binaryType,
          extensions: this._extensions,
          isServer: this._isServer,
          maxPayload: options.maxPayload,
          skipUTF8Validation: options.skipUTF8Validation
        });
        const sender = new Sender2(socket, this._extensions, options.generateMask);
        this._receiver = receiver;
        this._sender = sender;
        this._socket = socket;
        receiver[kWebSocket] = this;
        sender[kWebSocket] = this;
        socket[kWebSocket] = this;
        receiver.on("conclude", receiverOnConclude);
        receiver.on("drain", receiverOnDrain);
        receiver.on("error", receiverOnError);
        receiver.on("message", receiverOnMessage);
        receiver.on("ping", receiverOnPing);
        receiver.on("pong", receiverOnPong);
        sender.onerror = senderOnError;
        if (socket.setTimeout) socket.setTimeout(0);
        if (socket.setNoDelay) socket.setNoDelay();
        if (head.length > 0) socket.unshift(head);
        socket.on("close", socketOnClose);
        socket.on("data", socketOnData);
        socket.on("end", socketOnEnd);
        socket.on("error", socketOnError);
        this._readyState = _WebSocket.OPEN;
        this.emit("open");
      }
      /**
       * Emit the `'close'` event.
       *
       * @private
       */
      emitClose() {
        if (!this._socket) {
          this._readyState = _WebSocket.CLOSED;
          this.emit("close", this._closeCode, this._closeMessage);
          return;
        }
        if (this._extensions[PerMessageDeflate.extensionName]) {
          this._extensions[PerMessageDeflate.extensionName].cleanup();
        }
        this._receiver.removeAllListeners();
        this._readyState = _WebSocket.CLOSED;
        this.emit("close", this._closeCode, this._closeMessage);
      }
      /**
       * Start a closing handshake.
       *
       *          +----------+   +-----------+   +----------+
       *     - - -|ws.close()|-->|close frame|-->|ws.close()|- - -
       *    |     +----------+   +-----------+   +----------+     |
       *          +----------+   +-----------+         |
       * CLOSING  |ws.close()|<--|close frame|<--+-----+       CLOSING
       *          +----------+   +-----------+   |
       *    |           |                        |   +---+        |
       *                +------------------------+-->|fin| - - - -
       *    |         +---+                      |   +---+
       *     - - - - -|fin|<---------------------+
       *              +---+
       *
       * @param {Number} [code] Status code explaining why the connection is closing
       * @param {(String|Buffer)} [data] The reason why the connection is
       *     closing
       * @public
       */
      close(code, data) {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this.readyState === _WebSocket.CLOSING) {
          if (this._closeFrameSent && (this._closeFrameReceived || this._receiver._writableState.errorEmitted)) {
            this._socket.end();
          }
          return;
        }
        this._readyState = _WebSocket.CLOSING;
        this._sender.close(code, data, !this._isServer, (err) => {
          if (err) return;
          this._closeFrameSent = true;
          if (this._closeFrameReceived || this._receiver._writableState.errorEmitted) {
            this._socket.end();
          }
        });
        setCloseTimer(this);
      }
      /**
       * Pause the socket.
       *
       * @public
       */
      pause() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = true;
        this._socket.pause();
      }
      /**
       * Send a ping.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the ping is sent
       * @public
       */
      ping(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.ping(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Send a pong.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the pong is sent
       * @public
       */
      pong(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.pong(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Resume the socket.
       *
       * @public
       */
      resume() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = false;
        if (!this._receiver._writableState.needDrain) this._socket.resume();
      }
      /**
       * Send a data message.
       *
       * @param {*} data The message to send
       * @param {Object} [options] Options object
       * @param {Boolean} [options.binary] Specifies whether `data` is binary or
       *     text
       * @param {Boolean} [options.compress] Specifies whether or not to compress
       *     `data`
       * @param {Boolean} [options.fin=true] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when data is written out
       * @public
       */
      send(data, options, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof options === "function") {
          cb = options;
          options = {};
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        const opts = {
          binary: typeof data !== "string",
          mask: !this._isServer,
          compress: true,
          fin: true,
          ...options
        };
        if (!this._extensions[PerMessageDeflate.extensionName]) {
          opts.compress = false;
        }
        this._sender.send(data || EMPTY_BUFFER, opts, cb);
      }
      /**
       * Forcibly close the connection.
       *
       * @public
       */
      terminate() {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this._socket) {
          this._readyState = _WebSocket.CLOSING;
          this._socket.destroy();
        }
      }
    };
    Object.defineProperty(WebSocket2, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2.prototype, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2.prototype, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    [
      "binaryType",
      "bufferedAmount",
      "extensions",
      "isPaused",
      "protocol",
      "readyState",
      "url"
    ].forEach((property) => {
      Object.defineProperty(WebSocket2.prototype, property, { enumerable: true });
    });
    ["open", "error", "close", "message"].forEach((method) => {
      Object.defineProperty(WebSocket2.prototype, `on${method}`, {
        enumerable: true,
        get() {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) return listener[kListener];
          }
          return null;
        },
        set(handler) {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) {
              this.removeListener(method, listener);
              break;
            }
          }
          if (typeof handler !== "function") return;
          this.addEventListener(method, handler, {
            [kForOnEventAttribute]: true
          });
        }
      });
    });
    WebSocket2.prototype.addEventListener = addEventListener;
    WebSocket2.prototype.removeEventListener = removeEventListener;
    module2.exports = WebSocket2;
    function initAsClient(websocket, address, protocols, options) {
      const opts = {
        allowSynchronousEvents: true,
        autoPong: true,
        protocolVersion: protocolVersions[1],
        maxPayload: 100 * 1024 * 1024,
        skipUTF8Validation: false,
        perMessageDeflate: true,
        followRedirects: false,
        maxRedirects: 10,
        ...options,
        socketPath: void 0,
        hostname: void 0,
        protocol: void 0,
        timeout: void 0,
        method: "GET",
        host: void 0,
        path: void 0,
        port: void 0
      };
      websocket._autoPong = opts.autoPong;
      if (!protocolVersions.includes(opts.protocolVersion)) {
        throw new RangeError(
          `Unsupported protocol version: ${opts.protocolVersion} (supported versions: ${protocolVersions.join(", ")})`
        );
      }
      let parsedUrl;
      if (address instanceof URL) {
        parsedUrl = address;
      } else {
        try {
          parsedUrl = new URL(address);
        } catch (e) {
          throw new SyntaxError(`Invalid URL: ${address}`);
        }
      }
      if (parsedUrl.protocol === "http:") {
        parsedUrl.protocol = "ws:";
      } else if (parsedUrl.protocol === "https:") {
        parsedUrl.protocol = "wss:";
      }
      websocket._url = parsedUrl.href;
      const isSecure = parsedUrl.protocol === "wss:";
      const isIpcUrl = parsedUrl.protocol === "ws+unix:";
      let invalidUrlMessage;
      if (parsedUrl.protocol !== "ws:" && !isSecure && !isIpcUrl) {
        invalidUrlMessage = `The URL's protocol must be one of "ws:", "wss:", "http:", "https:", or "ws+unix:"`;
      } else if (isIpcUrl && !parsedUrl.pathname) {
        invalidUrlMessage = "The URL's pathname is empty";
      } else if (parsedUrl.hash) {
        invalidUrlMessage = "The URL contains a fragment identifier";
      }
      if (invalidUrlMessage) {
        const err = new SyntaxError(invalidUrlMessage);
        if (websocket._redirects === 0) {
          throw err;
        } else {
          emitErrorAndClose(websocket, err);
          return;
        }
      }
      const defaultPort = isSecure ? 443 : 80;
      const key = randomBytes2(16).toString("base64");
      const request = isSecure ? https.request : http2.request;
      const protocolSet = /* @__PURE__ */ new Set();
      let perMessageDeflate;
      opts.createConnection = opts.createConnection || (isSecure ? tlsConnect : netConnect);
      opts.defaultPort = opts.defaultPort || defaultPort;
      opts.port = parsedUrl.port || defaultPort;
      opts.host = parsedUrl.hostname.startsWith("[") ? parsedUrl.hostname.slice(1, -1) : parsedUrl.hostname;
      opts.headers = {
        ...opts.headers,
        "Sec-WebSocket-Version": opts.protocolVersion,
        "Sec-WebSocket-Key": key,
        Connection: "Upgrade",
        Upgrade: "websocket"
      };
      opts.path = parsedUrl.pathname + parsedUrl.search;
      opts.timeout = opts.handshakeTimeout;
      if (opts.perMessageDeflate) {
        perMessageDeflate = new PerMessageDeflate(
          opts.perMessageDeflate !== true ? opts.perMessageDeflate : {},
          false,
          opts.maxPayload
        );
        opts.headers["Sec-WebSocket-Extensions"] = format({
          [PerMessageDeflate.extensionName]: perMessageDeflate.offer()
        });
      }
      if (protocols.length) {
        for (const protocol of protocols) {
          if (typeof protocol !== "string" || !subprotocolRegex.test(protocol) || protocolSet.has(protocol)) {
            throw new SyntaxError(
              "An invalid or duplicated subprotocol was specified"
            );
          }
          protocolSet.add(protocol);
        }
        opts.headers["Sec-WebSocket-Protocol"] = protocols.join(",");
      }
      if (opts.origin) {
        if (opts.protocolVersion < 13) {
          opts.headers["Sec-WebSocket-Origin"] = opts.origin;
        } else {
          opts.headers.Origin = opts.origin;
        }
      }
      if (parsedUrl.username || parsedUrl.password) {
        opts.auth = `${parsedUrl.username}:${parsedUrl.password}`;
      }
      if (isIpcUrl) {
        const parts = opts.path.split(":");
        opts.socketPath = parts[0];
        opts.path = parts[1];
      }
      let req;
      if (opts.followRedirects) {
        if (websocket._redirects === 0) {
          websocket._originalIpc = isIpcUrl;
          websocket._originalSecure = isSecure;
          websocket._originalHostOrSocketPath = isIpcUrl ? opts.socketPath : parsedUrl.host;
          const headers = options && options.headers;
          options = { ...options, headers: {} };
          if (headers) {
            for (const [key2, value] of Object.entries(headers)) {
              options.headers[key2.toLowerCase()] = value;
            }
          }
        } else if (websocket.listenerCount("redirect") === 0) {
          const isSameHost = isIpcUrl ? websocket._originalIpc ? opts.socketPath === websocket._originalHostOrSocketPath : false : websocket._originalIpc ? false : parsedUrl.host === websocket._originalHostOrSocketPath;
          if (!isSameHost || websocket._originalSecure && !isSecure) {
            delete opts.headers.authorization;
            delete opts.headers.cookie;
            if (!isSameHost) delete opts.headers.host;
            opts.auth = void 0;
          }
        }
        if (opts.auth && !options.headers.authorization) {
          options.headers.authorization = "Basic " + Buffer.from(opts.auth).toString("base64");
        }
        req = websocket._req = request(opts);
        if (websocket._redirects) {
          websocket.emit("redirect", websocket.url, req);
        }
      } else {
        req = websocket._req = request(opts);
      }
      if (opts.timeout) {
        req.on("timeout", () => {
          abortHandshake(websocket, req, "Opening handshake has timed out");
        });
      }
      req.on("error", (err) => {
        if (req === null || req[kAborted]) return;
        req = websocket._req = null;
        emitErrorAndClose(websocket, err);
      });
      req.on("response", (res) => {
        const location = res.headers.location;
        const statusCode = res.statusCode;
        if (location && opts.followRedirects && statusCode >= 300 && statusCode < 400) {
          if (++websocket._redirects > opts.maxRedirects) {
            abortHandshake(websocket, req, "Maximum redirects exceeded");
            return;
          }
          req.abort();
          let addr;
          try {
            addr = new URL(location, address);
          } catch (e) {
            const err = new SyntaxError(`Invalid URL: ${location}`);
            emitErrorAndClose(websocket, err);
            return;
          }
          initAsClient(websocket, addr, protocols, options);
        } else if (!websocket.emit("unexpected-response", req, res)) {
          abortHandshake(
            websocket,
            req,
            `Unexpected server response: ${res.statusCode}`
          );
        }
      });
      req.on("upgrade", (res, socket, head) => {
        websocket.emit("upgrade", res);
        if (websocket.readyState !== WebSocket2.CONNECTING) return;
        req = websocket._req = null;
        const upgrade = res.headers.upgrade;
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          abortHandshake(websocket, socket, "Invalid Upgrade header");
          return;
        }
        const digest = createHash("sha1").update(key + GUID).digest("base64");
        if (res.headers["sec-websocket-accept"] !== digest) {
          abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Accept header");
          return;
        }
        const serverProt = res.headers["sec-websocket-protocol"];
        let protError;
        if (serverProt !== void 0) {
          if (!protocolSet.size) {
            protError = "Server sent a subprotocol but none was requested";
          } else if (!protocolSet.has(serverProt)) {
            protError = "Server sent an invalid subprotocol";
          }
        } else if (protocolSet.size) {
          protError = "Server sent no subprotocol";
        }
        if (protError) {
          abortHandshake(websocket, socket, protError);
          return;
        }
        if (serverProt) websocket._protocol = serverProt;
        const secWebSocketExtensions = res.headers["sec-websocket-extensions"];
        if (secWebSocketExtensions !== void 0) {
          if (!perMessageDeflate) {
            const message = "Server sent a Sec-WebSocket-Extensions header but no extension was requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          let extensions;
          try {
            extensions = parse(secWebSocketExtensions);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          const extensionNames = Object.keys(extensions);
          if (extensionNames.length !== 1 || extensionNames[0] !== PerMessageDeflate.extensionName) {
            const message = "Server indicated an extension that was not requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          try {
            perMessageDeflate.accept(extensions[PerMessageDeflate.extensionName]);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          websocket._extensions[PerMessageDeflate.extensionName] = perMessageDeflate;
        }
        websocket.setSocket(socket, head, {
          allowSynchronousEvents: opts.allowSynchronousEvents,
          generateMask: opts.generateMask,
          maxPayload: opts.maxPayload,
          skipUTF8Validation: opts.skipUTF8Validation
        });
      });
      if (opts.finishRequest) {
        opts.finishRequest(req, websocket);
      } else {
        req.end();
      }
    }
    function emitErrorAndClose(websocket, err) {
      websocket._readyState = WebSocket2.CLOSING;
      websocket._errorEmitted = true;
      websocket.emit("error", err);
      websocket.emitClose();
    }
    function netConnect(options) {
      options.path = options.socketPath;
      return net.connect(options);
    }
    function tlsConnect(options) {
      options.path = void 0;
      if (!options.servername && options.servername !== "") {
        options.servername = net.isIP(options.host) ? "" : options.host;
      }
      return tls.connect(options);
    }
    function abortHandshake(websocket, stream, message) {
      websocket._readyState = WebSocket2.CLOSING;
      const err = new Error(message);
      Error.captureStackTrace(err, abortHandshake);
      if (stream.setHeader) {
        stream[kAborted] = true;
        stream.abort();
        if (stream.socket && !stream.socket.destroyed) {
          stream.socket.destroy();
        }
        process.nextTick(emitErrorAndClose, websocket, err);
      } else {
        stream.destroy(err);
        stream.once("error", websocket.emit.bind(websocket, "error"));
        stream.once("close", websocket.emitClose.bind(websocket));
      }
    }
    function sendAfterClose(websocket, data, cb) {
      if (data) {
        const length = isBlob(data) ? data.size : toBuffer(data).length;
        if (websocket._socket) websocket._sender._bufferedBytes += length;
        else websocket._bufferedAmount += length;
      }
      if (cb) {
        const err = new Error(
          `WebSocket is not open: readyState ${websocket.readyState} (${readyStates[websocket.readyState]})`
        );
        process.nextTick(cb, err);
      }
    }
    function receiverOnConclude(code, reason) {
      const websocket = this[kWebSocket];
      websocket._closeFrameReceived = true;
      websocket._closeMessage = reason;
      websocket._closeCode = code;
      if (websocket._socket[kWebSocket] === void 0) return;
      websocket._socket.removeListener("data", socketOnData);
      process.nextTick(resume, websocket._socket);
      if (code === 1005) websocket.close();
      else websocket.close(code, reason);
    }
    function receiverOnDrain() {
      const websocket = this[kWebSocket];
      if (!websocket.isPaused) websocket._socket.resume();
    }
    function receiverOnError(err) {
      const websocket = this[kWebSocket];
      if (websocket._socket[kWebSocket] !== void 0) {
        websocket._socket.removeListener("data", socketOnData);
        process.nextTick(resume, websocket._socket);
        websocket.close(err[kStatusCode]);
      }
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err);
      }
    }
    function receiverOnFinish() {
      this[kWebSocket].emitClose();
    }
    function receiverOnMessage(data, isBinary) {
      this[kWebSocket].emit("message", data, isBinary);
    }
    function receiverOnPing(data) {
      const websocket = this[kWebSocket];
      if (websocket._autoPong) websocket.pong(data, !this._isServer, NOOP);
      websocket.emit("ping", data);
    }
    function receiverOnPong(data) {
      this[kWebSocket].emit("pong", data);
    }
    function resume(stream) {
      stream.resume();
    }
    function senderOnError(err) {
      const websocket = this[kWebSocket];
      if (websocket.readyState === WebSocket2.CLOSED) return;
      if (websocket.readyState === WebSocket2.OPEN) {
        websocket._readyState = WebSocket2.CLOSING;
        setCloseTimer(websocket);
      }
      this._socket.end();
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err);
      }
    }
    function setCloseTimer(websocket) {
      websocket._closeTimer = setTimeout(
        websocket._socket.destroy.bind(websocket._socket),
        closeTimeout
      );
    }
    function socketOnClose() {
      const websocket = this[kWebSocket];
      this.removeListener("close", socketOnClose);
      this.removeListener("data", socketOnData);
      this.removeListener("end", socketOnEnd);
      websocket._readyState = WebSocket2.CLOSING;
      let chunk;
      if (!this._readableState.endEmitted && !websocket._closeFrameReceived && !websocket._receiver._writableState.errorEmitted && (chunk = websocket._socket.read()) !== null) {
        websocket._receiver.write(chunk);
      }
      websocket._receiver.end();
      this[kWebSocket] = void 0;
      clearTimeout(websocket._closeTimer);
      if (websocket._receiver._writableState.finished || websocket._receiver._writableState.errorEmitted) {
        websocket.emitClose();
      } else {
        websocket._receiver.on("error", receiverOnFinish);
        websocket._receiver.on("finish", receiverOnFinish);
      }
    }
    function socketOnData(chunk) {
      if (!this[kWebSocket]._receiver.write(chunk)) {
        this.pause();
      }
    }
    function socketOnEnd() {
      const websocket = this[kWebSocket];
      websocket._readyState = WebSocket2.CLOSING;
      websocket._receiver.end();
      this.end();
    }
    function socketOnError() {
      const websocket = this[kWebSocket];
      this.removeListener("error", socketOnError);
      this.on("error", NOOP);
      if (websocket) {
        websocket._readyState = WebSocket2.CLOSING;
        this.destroy();
      }
    }
  }
});

// node_modules/ws/lib/stream.js
var require_stream = __commonJS({
  "node_modules/ws/lib/stream.js"(exports2, module2) {
    "use strict";
    var WebSocket2 = require_websocket();
    var { Duplex } = require("stream");
    function emitClose(stream) {
      stream.emit("close");
    }
    function duplexOnEnd() {
      if (!this.destroyed && this._writableState.finished) {
        this.destroy();
      }
    }
    function duplexOnError(err) {
      this.removeListener("error", duplexOnError);
      this.destroy();
      if (this.listenerCount("error") === 0) {
        this.emit("error", err);
      }
    }
    function createWebSocketStream2(ws, options) {
      let terminateOnDestroy = true;
      const duplex = new Duplex({
        ...options,
        autoDestroy: false,
        emitClose: false,
        objectMode: false,
        writableObjectMode: false
      });
      ws.on("message", function message(msg, isBinary) {
        const data = !isBinary && duplex._readableState.objectMode ? msg.toString() : msg;
        if (!duplex.push(data)) ws.pause();
      });
      ws.once("error", function error(err) {
        if (duplex.destroyed) return;
        terminateOnDestroy = false;
        duplex.destroy(err);
      });
      ws.once("close", function close() {
        if (duplex.destroyed) return;
        duplex.push(null);
      });
      duplex._destroy = function(err, callback) {
        if (ws.readyState === ws.CLOSED) {
          callback(err);
          process.nextTick(emitClose, duplex);
          return;
        }
        let called = false;
        ws.once("error", function error(err2) {
          called = true;
          callback(err2);
        });
        ws.once("close", function close() {
          if (!called) callback(err);
          process.nextTick(emitClose, duplex);
        });
        if (terminateOnDestroy) ws.terminate();
      };
      duplex._final = function(callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open() {
            duplex._final(callback);
          });
          return;
        }
        if (ws._socket === null) return;
        if (ws._socket._writableState.finished) {
          callback();
          if (duplex._readableState.endEmitted) duplex.destroy();
        } else {
          ws._socket.once("finish", function finish2() {
            callback();
          });
          ws.close();
        }
      };
      duplex._read = function() {
        if (ws.isPaused) ws.resume();
      };
      duplex._write = function(chunk, encoding, callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open() {
            duplex._write(chunk, encoding, callback);
          });
          return;
        }
        ws.send(chunk, callback);
      };
      duplex.on("end", duplexOnEnd);
      duplex.on("error", duplexOnError);
      return duplex;
    }
    module2.exports = createWebSocketStream2;
  }
});

// node_modules/ws/lib/subprotocol.js
var require_subprotocol = __commonJS({
  "node_modules/ws/lib/subprotocol.js"(exports2, module2) {
    "use strict";
    var { tokenChars } = require_validation();
    function parse(header) {
      const protocols = /* @__PURE__ */ new Set();
      let start = -1;
      let end = -1;
      let i = 0;
      for (i; i < header.length; i++) {
        const code = header.charCodeAt(i);
        if (end === -1 && tokenChars[code] === 1) {
          if (start === -1) start = i;
        } else if (i !== 0 && (code === 32 || code === 9)) {
          if (end === -1 && start !== -1) end = i;
        } else if (code === 44) {
          if (start === -1) {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
          if (end === -1) end = i;
          const protocol2 = header.slice(start, end);
          if (protocols.has(protocol2)) {
            throw new SyntaxError(`The "${protocol2}" subprotocol is duplicated`);
          }
          protocols.add(protocol2);
          start = end = -1;
        } else {
          throw new SyntaxError(`Unexpected character at index ${i}`);
        }
      }
      if (start === -1 || end !== -1) {
        throw new SyntaxError("Unexpected end of input");
      }
      const protocol = header.slice(start, i);
      if (protocols.has(protocol)) {
        throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
      }
      protocols.add(protocol);
      return protocols;
    }
    module2.exports = { parse };
  }
});

// node_modules/ws/lib/websocket-server.js
var require_websocket_server = __commonJS({
  "node_modules/ws/lib/websocket-server.js"(exports2, module2) {
    "use strict";
    var EventEmitter = require("events");
    var http2 = require("http");
    var { Duplex } = require("stream");
    var { createHash } = require("crypto");
    var extension = require_extension();
    var PerMessageDeflate = require_permessage_deflate();
    var subprotocol = require_subprotocol();
    var WebSocket2 = require_websocket();
    var { GUID, kWebSocket } = require_constants();
    var keyRegex = /^[+/0-9A-Za-z]{22}==$/;
    var RUNNING = 0;
    var CLOSING = 1;
    var CLOSED = 2;
    var WebSocketServer2 = class extends EventEmitter {
      /**
       * Create a `WebSocketServer` instance.
       *
       * @param {Object} options Configuration options
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Boolean} [options.autoPong=true] Specifies whether or not to
       *     automatically send a pong in response to a ping
       * @param {Number} [options.backlog=511] The maximum length of the queue of
       *     pending connections
       * @param {Boolean} [options.clientTracking=true] Specifies whether or not to
       *     track clients
       * @param {Function} [options.handleProtocols] A hook to handle protocols
       * @param {String} [options.host] The hostname where to bind the server
       * @param {Number} [options.maxPayload=104857600] The maximum allowed message
       *     size
       * @param {Boolean} [options.noServer=false] Enable no server mode
       * @param {String} [options.path] Accept only connections matching this path
       * @param {(Boolean|Object)} [options.perMessageDeflate=false] Enable/disable
       *     permessage-deflate
       * @param {Number} [options.port] The port where to bind the server
       * @param {(http.Server|https.Server)} [options.server] A pre-created HTTP/S
       *     server to use
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @param {Function} [options.verifyClient] A hook to reject connections
       * @param {Function} [options.WebSocket=WebSocket] Specifies the `WebSocket`
       *     class to use. It must be the `WebSocket` class or class that extends it
       * @param {Function} [callback] A listener for the `listening` event
       */
      constructor(options, callback) {
        super();
        options = {
          allowSynchronousEvents: true,
          autoPong: true,
          maxPayload: 100 * 1024 * 1024,
          skipUTF8Validation: false,
          perMessageDeflate: false,
          handleProtocols: null,
          clientTracking: true,
          verifyClient: null,
          noServer: false,
          backlog: null,
          // use default (511 as implemented in net.js)
          server: null,
          host: null,
          path: null,
          port: null,
          WebSocket: WebSocket2,
          ...options
        };
        if (options.port == null && !options.server && !options.noServer || options.port != null && (options.server || options.noServer) || options.server && options.noServer) {
          throw new TypeError(
            'One and only one of the "port", "server", or "noServer" options must be specified'
          );
        }
        if (options.port != null) {
          this._server = http2.createServer((req, res) => {
            const body = http2.STATUS_CODES[426];
            res.writeHead(426, {
              "Content-Length": body.length,
              "Content-Type": "text/plain"
            });
            res.end(body);
          });
          this._server.listen(
            options.port,
            options.host,
            options.backlog,
            callback
          );
        } else if (options.server) {
          this._server = options.server;
        }
        if (this._server) {
          const emitConnection = this.emit.bind(this, "connection");
          this._removeListeners = addListeners(this._server, {
            listening: this.emit.bind(this, "listening"),
            error: this.emit.bind(this, "error"),
            upgrade: (req, socket, head) => {
              this.handleUpgrade(req, socket, head, emitConnection);
            }
          });
        }
        if (options.perMessageDeflate === true) options.perMessageDeflate = {};
        if (options.clientTracking) {
          this.clients = /* @__PURE__ */ new Set();
          this._shouldEmitClose = false;
        }
        this.options = options;
        this._state = RUNNING;
      }
      /**
       * Returns the bound address, the address family name, and port of the server
       * as reported by the operating system if listening on an IP socket.
       * If the server is listening on a pipe or UNIX domain socket, the name is
       * returned as a string.
       *
       * @return {(Object|String|null)} The address of the server
       * @public
       */
      address() {
        if (this.options.noServer) {
          throw new Error('The server is operating in "noServer" mode');
        }
        if (!this._server) return null;
        return this._server.address();
      }
      /**
       * Stop the server from accepting new connections and emit the `'close'` event
       * when all existing connections are closed.
       *
       * @param {Function} [cb] A one-time listener for the `'close'` event
       * @public
       */
      close(cb) {
        if (this._state === CLOSED) {
          if (cb) {
            this.once("close", () => {
              cb(new Error("The server is not running"));
            });
          }
          process.nextTick(emitClose, this);
          return;
        }
        if (cb) this.once("close", cb);
        if (this._state === CLOSING) return;
        this._state = CLOSING;
        if (this.options.noServer || this.options.server) {
          if (this._server) {
            this._removeListeners();
            this._removeListeners = this._server = null;
          }
          if (this.clients) {
            if (!this.clients.size) {
              process.nextTick(emitClose, this);
            } else {
              this._shouldEmitClose = true;
            }
          } else {
            process.nextTick(emitClose, this);
          }
        } else {
          const server2 = this._server;
          this._removeListeners();
          this._removeListeners = this._server = null;
          server2.close(() => {
            emitClose(this);
          });
        }
      }
      /**
       * See if a given request should be handled by this server instance.
       *
       * @param {http.IncomingMessage} req Request object to inspect
       * @return {Boolean} `true` if the request is valid, else `false`
       * @public
       */
      shouldHandle(req) {
        if (this.options.path) {
          const index = req.url.indexOf("?");
          const pathname = index !== -1 ? req.url.slice(0, index) : req.url;
          if (pathname !== this.options.path) return false;
        }
        return true;
      }
      /**
       * Handle a HTTP Upgrade request.
       *
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @public
       */
      handleUpgrade(req, socket, head, cb) {
        socket.on("error", socketOnError);
        const key = req.headers["sec-websocket-key"];
        const upgrade = req.headers.upgrade;
        const version = +req.headers["sec-websocket-version"];
        if (req.method !== "GET") {
          const message = "Invalid HTTP method";
          abortHandshakeOrEmitwsClientError(this, req, socket, 405, message);
          return;
        }
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          const message = "Invalid Upgrade header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (key === void 0 || !keyRegex.test(key)) {
          const message = "Missing or invalid Sec-WebSocket-Key header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (version !== 13 && version !== 8) {
          const message = "Missing or invalid Sec-WebSocket-Version header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message, {
            "Sec-WebSocket-Version": "13, 8"
          });
          return;
        }
        if (!this.shouldHandle(req)) {
          abortHandshake(socket, 400);
          return;
        }
        const secWebSocketProtocol = req.headers["sec-websocket-protocol"];
        let protocols = /* @__PURE__ */ new Set();
        if (secWebSocketProtocol !== void 0) {
          try {
            protocols = subprotocol.parse(secWebSocketProtocol);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Protocol header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        const secWebSocketExtensions = req.headers["sec-websocket-extensions"];
        const extensions = {};
        if (this.options.perMessageDeflate && secWebSocketExtensions !== void 0) {
          const perMessageDeflate = new PerMessageDeflate(
            this.options.perMessageDeflate,
            true,
            this.options.maxPayload
          );
          try {
            const offers = extension.parse(secWebSocketExtensions);
            if (offers[PerMessageDeflate.extensionName]) {
              perMessageDeflate.accept(offers[PerMessageDeflate.extensionName]);
              extensions[PerMessageDeflate.extensionName] = perMessageDeflate;
            }
          } catch (err) {
            const message = "Invalid or unacceptable Sec-WebSocket-Extensions header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        if (this.options.verifyClient) {
          const info = {
            origin: req.headers[`${version === 8 ? "sec-websocket-origin" : "origin"}`],
            secure: !!(req.socket.authorized || req.socket.encrypted),
            req
          };
          if (this.options.verifyClient.length === 2) {
            this.options.verifyClient(info, (verified, code, message, headers) => {
              if (!verified) {
                return abortHandshake(socket, code || 401, message, headers);
              }
              this.completeUpgrade(
                extensions,
                key,
                protocols,
                req,
                socket,
                head,
                cb
              );
            });
            return;
          }
          if (!this.options.verifyClient(info)) return abortHandshake(socket, 401);
        }
        this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
      }
      /**
       * Upgrade the connection to WebSocket.
       *
       * @param {Object} extensions The accepted extensions
       * @param {String} key The value of the `Sec-WebSocket-Key` header
       * @param {Set} protocols The subprotocols
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @throws {Error} If called more than once with the same socket
       * @private
       */
      completeUpgrade(extensions, key, protocols, req, socket, head, cb) {
        if (!socket.readable || !socket.writable) return socket.destroy();
        if (socket[kWebSocket]) {
          throw new Error(
            "server.handleUpgrade() was called more than once with the same socket, possibly due to a misconfiguration"
          );
        }
        if (this._state > RUNNING) return abortHandshake(socket, 503);
        const digest = createHash("sha1").update(key + GUID).digest("base64");
        const headers = [
          "HTTP/1.1 101 Switching Protocols",
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Accept: ${digest}`
        ];
        const ws = new this.options.WebSocket(null, void 0, this.options);
        if (protocols.size) {
          const protocol = this.options.handleProtocols ? this.options.handleProtocols(protocols, req) : protocols.values().next().value;
          if (protocol) {
            headers.push(`Sec-WebSocket-Protocol: ${protocol}`);
            ws._protocol = protocol;
          }
        }
        if (extensions[PerMessageDeflate.extensionName]) {
          const params = extensions[PerMessageDeflate.extensionName].params;
          const value = extension.format({
            [PerMessageDeflate.extensionName]: [params]
          });
          headers.push(`Sec-WebSocket-Extensions: ${value}`);
          ws._extensions = extensions;
        }
        this.emit("headers", headers, req);
        socket.write(headers.concat("\r\n").join("\r\n"));
        socket.removeListener("error", socketOnError);
        ws.setSocket(socket, head, {
          allowSynchronousEvents: this.options.allowSynchronousEvents,
          maxPayload: this.options.maxPayload,
          skipUTF8Validation: this.options.skipUTF8Validation
        });
        if (this.clients) {
          this.clients.add(ws);
          ws.on("close", () => {
            this.clients.delete(ws);
            if (this._shouldEmitClose && !this.clients.size) {
              process.nextTick(emitClose, this);
            }
          });
        }
        cb(ws, req);
      }
    };
    module2.exports = WebSocketServer2;
    function addListeners(server2, map) {
      for (const event of Object.keys(map)) server2.on(event, map[event]);
      return function removeListeners() {
        for (const event of Object.keys(map)) {
          server2.removeListener(event, map[event]);
        }
      };
    }
    function emitClose(server2) {
      server2._state = CLOSED;
      server2.emit("close");
    }
    function socketOnError() {
      this.destroy();
    }
    function abortHandshake(socket, code, message, headers) {
      message = message || http2.STATUS_CODES[code];
      headers = {
        Connection: "close",
        "Content-Type": "text/html",
        "Content-Length": Buffer.byteLength(message),
        ...headers
      };
      socket.once("finish", socket.destroy);
      socket.end(
        `HTTP/1.1 ${code} ${http2.STATUS_CODES[code]}\r
` + Object.keys(headers).map((h) => `${h}: ${headers[h]}`).join("\r\n") + "\r\n\r\n" + message
      );
    }
    function abortHandshakeOrEmitwsClientError(server2, req, socket, code, message, headers) {
      if (server2.listenerCount("wsClientError")) {
        const err = new Error(message);
        Error.captureStackTrace(err, abortHandshakeOrEmitwsClientError);
        server2.emit("wsClientError", err, socket, req);
      } else {
        abortHandshake(socket, code, message, headers);
      }
    }
  }
});

// src/server.js
var import_node_http = __toESM(require("node:http"), 1);
var import_node_fs = __toESM(require("node:fs"), 1);
var import_node_path = __toESM(require("node:path"), 1);
var import_node_os = __toESM(require("node:os"), 1);
var import_node_crypto = require("node:crypto");
var import_node_child_process = require("node:child_process");
var import_node_zlib = require("node:zlib");

// node_modules/ws/wrapper.mjs
var import_stream = __toESM(require_stream(), 1);
var import_receiver = __toESM(require_receiver(), 1);
var import_sender = __toESM(require_sender(), 1);
var import_websocket = __toESM(require_websocket(), 1);
var import_websocket_server = __toESM(require_websocket_server(), 1);

// assets/atlas.json
var atlas_default = { ground: { x: -26, z: -34, w: 209, h: 233, d: 0.25, y: [-535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -379, -352, -324, -302, -288, -283, -288, -302, -324, -352, -379, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -377, -363, -344, -319, -290, -260, -232, -208, -187, -173, -168, -173, -187, -208, -232, -260, -290, -319, -344, -363, -377, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -383, -347, -317, -295, -279, -268, -259, -249, -238, -223, -204, -178, -147, -113, -80, -52, -34, -27, -34, -52, -80, -113, -147, -178, -204, -223, -238, -249, -259, -268, -279, -295, -317, -347, -383, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -385, -322, -264, -225, -194, -170, -153, -141, -132, -124, -113, -97, -74, -44, -9, 28, 63, 91, 108, 114, 108, 91, 63, 28, -9, -44, -74, -97, -113, -124, -132, -141, -153, -170, -194, -225, -264, -322, -385, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -375, -289, -219, -158, -101, -54, -20, 3, 17, 26, 32, 40, 52, 71, 97, 127, 157, 184, 204, 216, 220, 216, 204, 184, 157, 127, 97, 71, 52, 40, 32, 26, 17, 3, -20, -54, -101, -158, -219, -289, -375, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -295, -206, -120, -34, 37, 92, 129, 152, 165, 171, 174, 177, 182, 193, 208, 224, 240, 251, 257, 261, 263, 262, 258, 251, 240, 224, 208, 193, 182, 177, 174, 171, 165, 152, 129, 92, 37, -34, -120, -206, -295, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -341, -229, -125, -14, 84, 157, 204, 230, 243, 249, 252, 252, 252, 253, 255, 258, 263, 273, 287, 300, 310, 316, 313, 305, 291, 275, 265, 259, 256, 253, 252, 252, 252, 249, 243, 230, 204, 157, 84, -14, -125, -229, -341, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -290, -175, -46, 79, 175, 232, 256, 267, 278, 286, 289, 291, 291, 289, 293, 306, 326, 353, 379, 400, 417, 422, 420, 409, 385, 356, 330, 308, 296, 291, 290, 290, 288, 283, 277, 266, 256, 232, 175, 79, -46, -175, -290, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -387, -252, -126, 22, 150, 231, 261, 283, 310, 335, 349, 359, 366, 367, 375, 390, 410, 442, 480, 510, 540, 557, 560, 562, 545, 517, 484, 444, 413, 393, 375, 366, 362, 354, 347, 333, 308, 283, 260, 231, 150, 22, -126, -252, -387, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -368, -229, -87, 72, 197, 255, 282, 324, 374, 413, 436, 459, 477, 493, 513, 526, 548, 586, 622, 661, 693, 704, 714, 712, 693, 674, 633, 586, 555, 528, 508, 494, 468, 447, 433, 404, 369, 325, 282, 255, 197, 72, -87, -229, -368, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -357, -215, -61, 105, 223, 266, 309, 373, 446, 499, 543, 583, 612, 649, 668, 677, 702, 731, 768, 813, 835, 851, 861, 851, 841, 827, 781, 741, 705, 675, 664, 641, 604, 570, 526, 486, 440, 372, 310, 266, 223, 105, -61, -215, -357, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -352, -209, -48, 122, 236, 275, 333, 420, 508, 587, 661, 705, 757, 804, 818, 835, 846, 859, 905, 940, 958, 978, 975, 967, 963, 946, 915, 880, 839, 822, 814, 787, 758, 704, 635, 580, 507, 420, 339, 276, 236, 122, -48, -209, -352, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -351, -209, -47, 127, 240, 281, 352, 452, 562, 684, 769, 831, 899, 934, 960, 971, 953, 968, 999, 1022, 1050, 1059, 1051, 1052, 1042, 1029, 1020, 986, 959, 957, 943, 934, 905, 828, 754, 668, 560, 460, 357, 282, 240, 127, -47, -209, -351, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -352, -212, -53, 122, 239, 283, 361, 471, 623, 771, 872, 957, 1009, 1039, 1066, 1046, 1035, 1046, 1056, 1078, 1099, 1099, 1100, 1099, 1091, 1092, 1085, 1064, 1061, 1055, 1056, 1060, 1013, 937, 849, 725, 603, 476, 360, 283, 239, 122, -53, -212, -352, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -351, -215, -62, 111, 234, 280, 357, 487, 670, 835, 970, 1056, 1088, 1117, 1117, 1097, 1092, 1083, 1086, 1104, 1111, 1114, 1118, 1113, 1119, 1128, 1123, 1123, 1124, 1119, 1147, 1142, 1096, 1028, 904, 765, 628, 474, 353, 279, 234, 111, -62, -215, -351, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -343, -214, -68, 100, 227, 274, 348, 496, 684, 874, 1033, 1107, 1140, 1153, 1140, 1134, 1119, 1099, 1102, 1107, 1109, 1117, 1113, 1112, 1126, 1134, 1142, 1151, 1145, 1155, 1188, 1184, 1163, 1084, 943, 801, 635, 472, 344, 272, 227, 100, -68, -214, -343, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -325, -205, -64, 94, 219, 268, 347, 495, 682, 888, 1041, 1120, 1153, 1149, 1147, 1144, 1122, 1108, 1105, 1102, 1110, 1114, 1107, 1113, 1121, 1130, 1148, 1151, 1150, 1159, 1172, 1198, 1188, 1102, 976, 817, 638, 478, 342, 267, 219, 94, -64, -205, -325, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -292, -181, -45, 101, 217, 268, 354, 497, 685, 881, 1027, 1115, 1136, 1138, 1143, 1133, 1119, 1111, 1099, 1101, 1112, 1112, 1115, 1118, 1118, 1134, 1147, 1148, 1152, 1149, 1149, 1183, 1173, 1102, 983, 812, 644, 485, 347, 267, 217, 101, -45, -181, -292, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -356, -245, -138, -5, 127, 226, 278, 370, 514, 694, 868, 1015, 1093, 1117, 1129, 1128, 1119, 1117, 1106, 1097, 1105, 1112, 1118, 1127, 1123, 1128, 1142, 1147, 1154, 1152, 1139, 1142, 1145, 1130, 1085, 964, 808, 654, 497, 364, 276, 226, 127, -5, -138, -245, -356, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -287, -188, -70, 58, 171, 243, 297, 399, 543, 705, 866, 999, 1065, 1103, 1116, 1109, 1112, 1113, 1102, 1104, 1109, 1117, 1134, 1138, 1135, 1142, 1144, 1149, 1156, 1143, 1132, 1129, 1120, 1105, 1052, 944, 820, 671, 523, 394, 295, 243, 171, 58, -70, -188, -287, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -313, -212, -103, 22, 138, 222, 263, 328, 442, 583, 729, 875, 981, 1052, 1095, 1102, 1101, 1111, 1111, 1111, 1115, 1115, 1130, 1146, 1146, 1148, 1145, 1140, 1148, 1145, 1133, 1125, 1111, 1107, 1095, 1040, 955, 846, 705, 569, 437, 326, 262, 222, 138, 22, -103, -212, -313, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -335, -227, -121, 5, 124, 214, 257, 292, 379, 503, 635, 774, 898, 987, 1059, 1094, 1099, 1105, 1111, 1115, 1123, 1120, 1124, 1140, 1146, 1152, 1152, 1139, 1138, 1140, 1133, 1130, 1116, 1102, 1106, 1091, 1049, 985, 882, 760, 633, 498, 378, 292, 257, 214, 124, 5, -121, -227, -335, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -359, -246, -140, -11, 115, 210, 257, 286, 345, 454, 581, 710, 841, 937, 1019, 1078, 1099, 1108, 1110, 1110, 1123, 1126, 1121, 1129, 1135, 1143, 1154, 1146, 1138, 1137, 1131, 1132, 1129, 1112, 1108, 1107, 1095, 1070, 1016, 933, 832, 707, 579, 455, 347, 287, 257, 210, 115, -11, -140, -246, -359, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -277, -169, -39, 95, 201, 255, 283, 333, 416, 540, 670, 804, 916, 998, 1070, 1103, 1116, 1120, 1112, 1117, 1127, 1124, 1124, 1124, 1123, 1137, 1143, 1138, 1137, 1129, 1128, 1136, 1130, 1121, 1117, 1109, 1108, 1096, 1055, 1002, 906, 787, 674, 543, 421, 340, 285, 255, 201, 95, -39, -169, -277, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -327, -212, -87, 54, 176, 247, 276, 321, 387, 487, 615, 759, 887, 982, 1070, 1117, 1132, 1140, 1130, 1122, 1130, 1130, 1128, 1127, 1115, 1116, 1125, 1126, 1130, 1126, 1118, 1127, 1132, 1132, 1134, 1124, 1119, 1128, 1121, 1114, 1075, 976, 873, 760, 624, 501, 400, 326, 277, 247, 176, 54, -87, -212, -327, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -270, -155, -15, 124, 224, 264, 304, 361, 440, 541, 678, 830, 940, 1040, 1118, 1143, 1157, 1153, 1138, 1136, 1136, 1134, 1138, 1126, 1113, 1113, 1111, 1116, 1122, 1113, 1113, 1120, 1125, 1137, 1139, 1130, 1134, 1138, 1148, 1173, 1128, 1045, 949, 821, 696, 569, 451, 368, 305, 264, 224, 124, -15, -155, -270, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -355, -232, -109, 38, 169, 246, 278, 327, 395, 477, 578, 732, 873, 986, 1088, 1141, 1169, 1175, 1155, 1147, 1141, 1133, 1137, 1136, 1122, 1115, 1106, 1103, 1115, 1115, 1111, 1115, 1115, 1126, 1141, 1140, 1140, 1140, 1139, 1173, 1192, 1154, 1091, 980, 857, 745, 607, 493, 402, 327, 277, 246, 169, 38, -109, -232, -355, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -331, -211, -80, 67, 190, 254, 285, 340, 414, 493, 608, 760, 899, 1032, 1114, 1161, 1198, 1181, 1158, 1151, 1133, 1127, 1131, 1124, 1119, 1111, 1098, 1104, 1113, 1115, 1122, 1119, 1120, 1135, 1142, 1146, 1147, 1138, 1142, 1175, 1181, 1160, 1089, 970, 869, 752, 624, 522, 421, 342, 288, 254, 190, 67, -80, -211, -331, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -323, -204, -72, 74, 194, 255, 286, 343, 414, 502, 621, 759, 919, 1049, 1114, 1171, 1198, 1177, 1161, 1142, 1123, 1120, 1115, 1115, 1117, 1105, 1102, 1110, 1114, 1127, 1133, 1127, 1132, 1138, 1142, 1150, 1143, 1134, 1141, 1153, 1164, 1142, 1055, 954, 852, 732, 631, 528, 425, 348, 289, 255, 194, 74, -72, -204, -323, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -330, -212, -84, 60, 183, 251, 280, 333, 403, 497, 610, 784, 1001, 1143, 1212, 1226, 1197, 1179, 1155, 1131, 1119, 1110, 1105, 1115, 1115, 1110, 1113, 1113, 1123, 1139, 1138, 1137, 1138, 1134, 1142, 1145, 1136, 1133, 1131, 1140, 1177, 1174, 1126, 1040, 891, 749, 622, 507, 414, 337, 282, 251, 183, 60, -84, -212, -330, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -352, -232, -114, 27, 156, 238, 269, 313, 382, 466, 568, 740, 936, 1092, 1195, 1205, 1191, 1185, 1147, 1128, 1118, 1102, 1105, 1114, 1114, 1119, 1118, 1117, 1133, 1141, 1143, 1145, 1135, 1133, 1141, 1138, 1137, 1134, 1123, 1147, 1168, 1154, 1110, 988, 834, 702, 572, 472, 388, 315, 270, 238, 156, 27, -114, -232, -352, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -383, -265, -156, -22, 112, 213, 258, 291, 349, 420, 519, 670, 851, 1042, 1153, 1181, 1198, 1182, 1154, 1134, 1111, 1100, 1104, 1106, 1115, 1122, 1116, 1123, 1134, 1141, 1152, 1149, 1138, 1140, 1138, 1138, 1146, 1133, 1129, 1147, 1142, 1128, 1058, 910, 770, 630, 513, 429, 351, 292, 259, 213, 112, -22, -156, -265, -383, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -312, -203, -82, 52, 169, 242, 270, 312, 374, 463, 589, 770, 969, 1091, 1167, 1193, 1179, 1176, 1148, 1105, 1100, 1096, 1101, 1115, 1116, 1116, 1124, 1128, 1143, 1155, 1149, 1147, 1142, 1136, 1154, 1158, 1144, 1146, 1131, 1114, 1086, 976, 837, 692, 553, 457, 381, 316, 272, 242, 169, 52, -82, -203, -312, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -364, -250, -145, -17, 109, 207, 256, 284, 333, 404, 515, 683, 863, 1019, 1129, 1160, 1180, 1181, 1155, 1130, 1098, 1088, 1100, 1109, 1111, 1117, 1115, 1120, 1138, 1143, 1145, 1143, 1132, 1144, 1164, 1162, 1163, 1149, 1118, 1100, 1032, 913, 775, 612, 492, 404, 335, 286, 256, 207, 109, -17, -145, -250, -364, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -309, -205, -90, 39, 155, 233, 264, 300, 356, 456, 595, 758, 935, 1045, 1107, 1159, 1160, 1152, 1138, 1104, 1090, 1097, 1099, 1110, 1109, 1102, 1111, 1118, 1123, 1136, 1127, 1122, 1138, 1141, 1151, 1159, 1135, 1112, 1072, 981, 873, 714, 557, 446, 358, 301, 265, 233, 155, 39, -90, -205, -309, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -370, -260, -159, -36, 90, 193, 250, 276, 322, 406, 522, 679, 839, 951, 1050, 1099, 1117, 1132, 1109, 1089, 1090, 1089, 1103, 1107, 1085, 1085, 1087, 1087, 1098, 1111, 1108, 1108, 1099, 1101, 1122, 1121, 1105, 1080, 1008, 929, 814, 652, 516, 403, 322, 277, 250, 193, 90, -36, -159, -260, -370, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -323, -218, -109, 19, 138, 224, 260, 295, 361, 467, 610, 745, 874, 972, 1015, 1062, 1073, 1053, 1044, 1034, 1041, 1066, 1059, 1046, 1050, 1043, 1048, 1057, 1062, 1074, 1059, 1038, 1047, 1060, 1058, 1052, 998, 924, 852, 727, 595, 470, 362, 295, 261, 224, 138, 19, -109, -218, -323, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -381, -274, -174, -54, 73, 180, 245, 273, 325, 417, 535, 663, 786, 860, 921, 973, 980, 983, 973, 959, 977, 998, 994, 995, 993, 989, 996, 995, 1008, 1015, 986, 969, 971, 971, 981, 959, 890, 831, 746, 643, 536, 417, 327, 274, 245, 180, 73, -54, -174, -274, -381, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -336, -230, -125, 1, 121, 212, 257, 293, 363, 458, 575, 672, 742, 814, 855, 887, 907, 894, 892, 908, 922, 935, 932, 927, 929, 927, 923, 942, 935, 909, 894, 883, 887, 891, 850, 795, 728, 644, 567, 467, 366, 295, 258, 212, 121, 1, -125, -230, -336, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -288, -190, -75, 48, 156, 232, 267, 312, 387, 479, 560, 640, 703, 753, 810, 831, 833, 837, 842, 857, 870, 861, 865, 863, 855, 856, 865, 859, 847, 828, 817, 821, 803, 761, 706, 622, 551, 480, 392, 318, 268, 232, 156, 48, -75, -190, -288, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -353, -247, -152, -36, 78, 177, 245, 275, 325, 391, 465, 541, 607, 680, 740, 771, 790, 792, 794, 805, 803, 805, 812, 806, 803, 805, 805, 815, 804, 787, 780, 767, 734, 690, 609, 519, 454, 388, 325, 276, 245, 177, 78, -36, -152, -247, -353, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -317, -221, -126, -18, 89, 190, 250, 276, 320, 379, 444, 527, 614, 682, 735, 761, 765, 769, 764, 761, 770, 773, 770, 772, 770, 776, 790, 781, 773, 761, 732, 688, 617, 517, 428, 363, 314, 276, 250, 190, 89, -18, -126, -221, -317, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -295, -210, -122, -22, 90, 188, 246, 270, 306, 360, 449, 545, 633, 705, 743, 760, 761, 746, 747, 752, 752, 753, 753, 753, 763, 775, 775, 771, 747, 705, 642, 547, 441, 350, 296, 268, 245, 188, 90, -22, -122, -210, -295, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -379, -293, -218, -140, -37, 73, 169, 233, 261, 294, 369, 473, 585, 672, 729, 760, 762, 751, 752, 752, 753, 754, 752, 755, 761, 772, 775, 766, 732, 676, 588, 475, 367, 290, 260, 233, 169, 73, -37, -140, -218, -293, -379, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -387, -315, -242, -166, -67, 39, 137, 211, 256, 304, 394, 509, 620, 705, 752, 761, 756, 754, 755, 757, 756, 756, 758, 760, 769, 771, 756, 708, 624, 511, 395, 304, 255, 211, 137, 39, -67, -166, -242, -315, -387, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -355, -275, -199, -107, -3, 98, 184, 253, 320, 412, 520, 617, 679, 700, 699, 697, 699, 701, 701, 702, 702, 703, 710, 708, 685, 621, 522, 413, 320, 253, 184, 98, -3, -107, -199, -275, -355, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -314, -230, -146, -44, 61, 156, 241, 321, 401, 481, 540, 562, 563, 562, 564, 564, 565, 565, 565, 567, 569, 567, 543, 483, 401, 321, 241, 156, 61, -44, -146, -230, -314, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -352, -261, -178, -79, 26, 121, 209, 285, 346, 388, 405, 406, 405, 405, 406, 406, 406, 406, 406, 407, 406, 389, 346, 285, 209, 121, 26, -79, -178, -261, -352, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -381, -288, -203, -110, -12, 72, 143, 199, 234, 248, 249, 248, 248, 248, 248, 248, 248, 248, 249, 248, 234, 199, 143, 72, -12, -110, -203, -288, -381, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -311, -224, -144, -64, 3, 49, 75, 85, 85, 83, 83, 83, 83, 83, 83, 83, 85, 85, 75, 49, 3, -64, -144, -224, -311, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -335, -251, -190, -134, -93, -69, -60, -61, -63, -63, -63, -63, -63, -63, -63, -61, -60, -69, -93, -134, -190, -251, -335, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -366, -297, -246, -216, -200, -194, -196, -197, -197, -197, -197, -197, -197, -197, -196, -194, -200, -216, -246, -297, -366, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -364, -332, -315, -310, -312, -314, -314, -314, -314, -314, -314, -314, -312, -310, -315, -332, -364, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -369, -353, -342, -337, -336, -336, -336, -336, -336, -336, -336, -337, -342, -354, -373, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -379, -335, -298, -268, -246, -231, -222, -217, -216, -216, -216, -216, -216, -216, -216, -217, -222, -232, -252, -286, -334, -387, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -370, -309, -255, -217, -184, -154, -129, -109, -96, -89, -88, -88, -88, -88, -88, -88, -88, -89, -96, -112, -138, -175, -218, -269, -336, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -361, -329, -306, -297, -297, -302, -304, -303, -301, -301, -307, -321, -339, -356, -370, -382, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -372, -307, -242, -190, -138, -91, -49, -14, 15, 37, 50, 57, 58, 58, 58, 58, 58, 58, 58, 57, 49, 32, 3, -40, -95, -158, -222, -295, -381, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -377, -334, -286, -244, -216, -198, -189, -186, -184, -180, -174, -170, -171, -179, -192, -206, -217, -226, -234, -247, -270, -302, -337, -367, -388, -535, -535, -535, -535, -383, -353, -304, -245, -187, -119, -53, 4, 53, 94, 133, 166, 193, 209, 216, 218, 218, 218, 218, 218, 218, 218, 216, 207, 186, 150, 103, 47, -22, -104, -190, -271, -366, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -367, -323, -274, -226, -180, -135, -98, -74, -61, -51, -40, -28, -17, -12, -17, -28, -43, -55, -63, -71, -82, -103, -133, -169, -202, -227, -244, -256, -264, -271, -273, -259, -230, -186, -122, -46, 27, 89, 141, 188, 235, 281, 321, 352, 368, 374, 376, 376, 376, 376, 376, 376, 376, 374, 366, 345, 306, 253, 190, 118, 34, -67, -169, -253, -342, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -358, -315, -269, -225, -175, -115, -54, -2, 36, 62, 80, 97, 114, 129, 139, 141, 136, 126, 117, 112, 109, 104, 91, 67, 32, -8, -46, -77, -100, -118, -134, -149, -156, -143, -106, -47, 26, 98, 157, 202, 243, 287, 339, 397, 454, 498, 517, 522, 524, 524, 524, 525, 525, 525, 526, 525, 517, 492, 440, 376, 311, 241, 162, 68, -41, -145, -226, -298, -368, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -352, -305, -261, -223, -179, -121, -52, 18, 80, 126, 158, 180, 199, 215, 227, 236, 239, 239, 237, 234, 232, 232, 232, 229, 220, 203, 178, 149, 120, 94, 70, 46, 20, -3, -15, -1, 40, 98, 158, 207, 238, 259, 290, 348, 427, 512, 590, 645, 664, 667, 667, 668, 670, 671, 671, 672, 672, 674, 668, 642, 579, 492, 398, 317, 255, 185, 95, -7, -104, -186, -249, -313, -363, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -369, -353, -346, -346, -351, -357, -361, -366, -375, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -354, -301, -253, -215, -175, -127, -66, 6, 79, 143, 189, 219, 238, 251, 261, 270, 279, 286, 287, 286, 283, 280, 280, 279, 278, 274, 268, 261, 255, 246, 235, 222, 205, 184, 159, 135, 124, 137, 170, 209, 239, 255, 263, 282, 333, 414, 509, 604, 684, 737, 752, 748, 749, 751, 754, 755, 756, 755, 757, 763, 760, 741, 683, 592, 485, 378, 297, 254, 206, 131, 40, -53, -138, -202, -243, -265, -275, -280, -284, -289, -297, -302, -301, -290, -271, -249, -232, -222, -219, -220, -222, -223, -226, -231, -244, -265, -292, -319, -339, -351, -359, -366, -378, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -366, -310, -253, -209, -165, -119, -69, -9, 60, 130, 189, 229, 252, 267, 283, 304, 329, 354, 374, 382, 382, 377, 371, 369, 368, 365, 358, 345, 327, 309, 293, 281, 273, 265, 259, 253, 242, 230, 225, 232, 246, 256, 264, 275, 289, 317, 381, 467, 557, 639, 706, 752, 765, 755, 757, 760, 762, 766, 766, 763, 768, 772, 772, 759, 711, 638, 545, 436, 339, 277, 256, 229, 168, 85, -2, -77, -125, -144, -150, -154, -159, -167, -176, -180, -175, -160, -139, -117, -99, -90, -87, -86, -85, -84, -87, -99, -121, -150, -179, -202, -216, -225, -232, -242, -258, -279, -302, -322, -338, -353, -371, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -386, -331, -270, -216, -163, -109, -58, -7, 50, 112, 174, 222, 252, 275, 302, 335, 374, 419, 465, 506, 530, 537, 532, 523, 518, 517, 513, 503, 484, 456, 427, 398, 372, 351, 331, 312, 294, 279, 268, 262, 260, 262, 268, 278, 290, 306, 325, 360, 426, 504, 584, 654, 712, 755, 765, 756, 756, 757, 762, 766, 764, 763, 765, 770, 772, 760, 718, 656, 573, 481, 387, 313, 278, 261, 244, 197, 129, 64, 21, 7, 3, -2, -11, -23, -32, -33, -22, -2, 20, 39, 51, 58, 61, 66, 71, 74, 69, 52, 25, -9, -41, -65, -82, -94, -107, -124, -145, -167, -185, -198, -208, -220, -237, -263, -296, -329, -354, -370, -381, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -362, -302, -239, -181, -116, -53, 4, 55, 107, 160, 210, 245, 272, 307, 352, 404, 463, 529, 598, 665, 714, 737, 740, 731, 721, 720, 717, 706, 684, 646, 605, 564, 525, 490, 457, 421, 387, 353, 324, 305, 293, 288, 292, 300, 312, 327, 346, 371, 412, 476, 548, 614, 670, 721, 756, 765, 761, 750, 752, 760, 762, 762, 761, 759, 771, 773, 761, 730, 676, 603, 523, 438, 363, 319, 289, 267, 253, 224, 185, 158, 150, 147, 140, 130, 120, 115, 119, 132, 148, 163, 173, 179, 183, 188, 194, 200, 201, 195, 180, 157, 130, 106, 87, 73, 59, 41, 19, -4, -24, -39, -49, -60, -78, -105, -138, -171, -199, -218, -230, -242, -257, -277, -302, -328, -351, -370, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -343, -278, -217, -149, -73, 0, 62, 114, 160, 202, 237, 265, 300, 352, 414, 484, 562, 650, 744, 835, 913, 960, 980, 978, 966, 961, 960, 951, 932, 890, 836, 785, 734, 689, 645, 592, 538, 483, 431, 390, 360, 341, 333, 333, 341, 354, 370, 392, 425, 469, 533, 598, 647, 691, 730, 755, 767, 760, 739, 743, 747, 750, 755, 750, 751, 770, 769, 766, 744, 698, 642, 573, 497, 427, 374, 332, 298, 273, 259, 251, 242, 239, 237, 233, 228, 224, 224, 228, 235, 241, 246, 248, 250, 252, 254, 256, 258, 257, 256, 250, 241, 230, 219, 210, 200, 188, 173, 154, 137, 124, 117, 111, 101, 82, 53, 18, -17, -45, -67, -86, -106, -131, -158, -185, -208, -226, -243, -267, -303, -352, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -386, -326, -260, -199, -123, -37, 44, 111, 163, 203, 233, 259, 290, 341, 409, 488, 573, 666, 775, 892, 1009, 1115, 1189, 1231, 1247, 1240, 1232, 1229, 1220, 1205, 1168, 1108, 1045, 984, 929, 882, 823, 751, 675, 596, 528, 475, 433, 405, 389, 382, 387, 399, 416, 446, 483, 531, 595, 645, 681, 714, 737, 757, 767, 757, 734, 729, 727, 735, 738, 734, 739, 757, 763, 769, 754, 724, 684, 628, 567, 501, 439, 387, 341, 308, 287, 275, 269, 267, 266, 264, 262, 262, 262, 265, 267, 270, 272, 273, 275, 278, 282, 288, 291, 290, 285, 278, 271, 267, 263, 260, 258, 254, 248, 241, 235, 231, 230, 227, 221, 208, 188, 164, 140, 118, 99, 78, 52, 19, -16, -48, -75, -98, -124, -157, -200, -246, -307, -369, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -377, -314, -248, -185, -103, -11, 77, 148, 199, 232, 256, 283, 328, 396, 480, 573, 670, 774, 895, 1032, 1173, 1307, 1410, 1475, 1512, 1523, 1520, 1518, 1507, 1490, 1460, 1402, 1333, 1263, 1195, 1143, 1086, 1011, 922, 821, 723, 644, 577, 525, 486, 454, 438, 437, 446, 470, 504, 544, 597, 651, 688, 717, 733, 746, 763, 764, 759, 738, 715, 715, 723, 723, 727, 729, 744, 766, 772, 766, 755, 725, 687, 641, 576, 511, 450, 395, 356, 331, 315, 306, 303, 299, 297, 295, 296, 300, 305, 309, 312, 314, 316, 320, 327, 337, 347, 350, 347, 338, 328, 320, 314, 308, 302, 294, 286, 278, 273, 271, 271, 270, 269, 265, 261, 256, 249, 241, 232, 222, 206, 183, 155, 124, 96, 72, 47, 14, -31, -89, -154, -214, -269, -332, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -373, -307, -241, -177, -92, 6, 99, 174, 222, 251, 277, 317, 378, 462, 562, 670, 779, 890, 1013, 1160, 1318, 1476, 1610, 1699, 1756, 1788, 1799, 1808, 1802, 1781, 1753, 1701, 1633, 1561, 1482, 1416, 1359, 1286, 1199, 1091, 968, 861, 770, 693, 633, 576, 528, 502, 492, 502, 532, 567, 611, 661, 700, 732, 748, 750, 759, 765, 764, 764, 734, 709, 713, 716, 725, 735, 733, 758, 779, 783, 792, 788, 769, 748, 708, 647, 582, 513, 456, 417, 388, 371, 360, 353, 349, 348, 349, 355, 362, 367, 371, 373, 374, 380, 387, 400, 416, 426, 430, 426, 414, 405, 398, 392, 386, 375, 359, 345, 335, 329, 328, 329, 328, 324, 315, 305, 295, 286, 279, 273, 266, 260, 252, 240, 225, 209, 192, 170, 138, 91, 28, -44, -116, -181, -238, -307, -382, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -375, -306, -239, -174, -88, 12, 110, 188, 235, 266, 302, 358, 435, 536, 653, 775, 897, 1015, 1138, 1283, 1447, 1619, 1780, 1897, 1973, 2022, 2049, 2071, 2084, 2070, 2041, 1992, 1923, 1854, 1775, 1695, 1629, 1554, 1470, 1370, 1243, 1116, 1003, 902, 822, 748, 672, 612, 572, 555, 569, 598, 635, 678, 713, 743, 767, 768, 768, 769, 764, 769, 766, 731, 714, 715, 723, 745, 753, 757, 791, 798, 808, 822, 819, 815, 799, 761, 711, 646, 578, 526, 485, 457, 439, 424, 417, 415, 415, 424, 436, 443, 447, 447, 445, 451, 460, 474, 494, 510, 522, 527, 521, 513, 508, 503, 500, 490, 471, 450, 432, 420, 418, 420, 422, 420, 410, 397, 384, 371, 359, 348, 334, 318, 300, 284, 272, 264, 259, 253, 243, 223, 187, 134, 68, -4, -79, -156, -229, -312, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -385, -314, -243, -179, -94, 7, 109, 192, 241, 276, 324, 396, 491, 609, 745, 883, 1018, 1146, 1270, 1410, 1570, 1742, 1917, 2063, 2162, 2230, 2269, 2299, 2329, 2332, 2309, 2264, 2190, 2117, 2042, 1958, 1882, 1801, 1711, 1620, 1507, 1379, 1257, 1139, 1040, 955, 864, 777, 702, 648, 631, 641, 663, 700, 728, 749, 773, 783, 782, 782, 771, 768, 774, 766, 746, 725, 724, 745, 766, 776, 792, 811, 818, 833, 843, 851, 854, 836, 808, 766, 706, 651, 603, 562, 537, 515, 498, 493, 493, 499, 516, 528, 536, 536, 530, 530, 540, 556, 579, 601, 616, 630, 634, 632, 633, 631, 630, 627, 611, 587, 562, 540, 533, 536, 540, 543, 536, 522, 509, 496, 484, 472, 453, 429, 401, 370, 343, 322, 306, 294, 282, 269, 259, 243, 213, 165, 103, 27, -64, -160, -246, -343, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -333, -257, -191, -109, -8, 97, 186, 241, 280, 338, 423, 534, 671, 828, 986, 1135, 1274, 1403, 1540, 1695, 1861, 2035, 2197, 2318, 2407, 2462, 2495, 2530, 2547, 2534, 2497, 2424, 2338, 2260, 2175, 2094, 2011, 1912, 1818, 1720, 1606, 1495, 1379, 1266, 1173, 1077, 977, 882, 791, 731, 710, 707, 724, 747, 757, 771, 783, 786, 792, 785, 773, 774, 771, 768, 763, 732, 740, 763, 780, 797, 811, 819, 836, 847, 859, 878, 879, 865, 848, 812, 769, 728, 682, 646, 619, 593, 580, 578, 581, 597, 615, 628, 635, 628, 620, 626, 639, 665, 695, 713, 729, 740, 746, 757, 765, 767, 770, 761, 740, 716, 688, 671, 671, 676, 684, 684, 671, 657, 646, 637, 630, 615, 586, 550, 507, 465, 430, 400, 376, 355, 331, 307, 284, 266, 254, 231, 188, 120, 25, -88, -194, -285, -378, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -365, -283, -213, -134, -35, 73, 170, 234, 276, 338, 431, 554, 707, 885, 1070, 1240, 1392, 1530, 1666, 1819, 1981, 2148, 2311, 2443, 2545, 2619, 2659, 2691, 2710, 2700, 2670, 2605, 2514, 2427, 2337, 2252, 2174, 2078, 1975, 1876, 1767, 1667, 1570, 1463, 1367, 1273, 1171, 1075, 971, 874, 814, 779, 768, 775, 773, 774, 779, 778, 786, 793, 783, 778, 772, 765, 772, 762, 741, 758, 774, 794, 814, 821, 842, 857, 864, 885, 898, 891, 886, 872, 850, 831, 798, 760, 729, 695, 673, 666, 667, 682, 702, 717, 732, 733, 722, 720, 726, 746, 780, 805, 822, 837, 845, 862, 886, 900, 911, 912, 896, 878, 854, 831, 824, 825, 832, 840, 833, 820, 809, 801, 801, 798, 776, 739, 689, 633, 586, 544, 506, 473, 437, 399, 361, 325, 296, 274, 259, 239, 189, 100, -18, -138, -234, -328, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -325, -243, -169, -73, 37, 142, 220, 266, 324, 419, 548, 710, 904, 1115, 1314, 1489, 1641, 1779, 1930, 2094, 2257, 2416, 2549, 2651, 2736, 2787, 2817, 2831, 2813, 2780, 2737, 2663, 2580, 2492, 2401, 2326, 2243, 2142, 2040, 1925, 1814, 1719, 1617, 1517, 1423, 1322, 1231, 1139, 1035, 949, 882, 837, 820, 805, 787, 780, 770, 771, 788, 790, 787, 779, 762, 762, 768, 752, 754, 767, 782, 808, 823, 840, 874, 879, 893, 914, 915, 909, 896, 879, 880, 876, 855, 832, 798, 766, 754, 751, 765, 790, 806, 822, 833, 827, 822, 821, 827, 855, 884, 904, 921, 929, 943, 976, 1007, 1034, 1051, 1044, 1032, 1018, 998, 989, 987, 986, 994, 994, 983, 976, 966, 967, 977, 971, 946, 901, 838, 781, 730, 682, 639, 590, 535, 482, 429, 381, 342, 308, 281, 260, 232, 158, 45, -80, -190, -280, -379, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -378, -290, -212, -123, -13, 100, 194, 250, 300, 388, 515, 681, 882, 1110, 1338, 1542, 1717, 1865, 2015, 2179, 2345, 2506, 2642, 2739, 2820, 2879, 2910, 2923, 2899, 2867, 2836, 2783, 2714, 2636, 2545, 2465, 2392, 2303, 2208, 2098, 1977, 1873, 1774, 1674, 1580, 1471, 1362, 1265, 1165, 1076, 999, 925, 877, 845, 810, 787, 769, 760, 774, 786, 792, 792, 773, 758, 759, 752, 751, 761, 769, 788, 809, 824, 865, 893, 903, 925, 936, 936, 929, 906, 893, 899, 903, 903, 886, 852, 831, 824, 832, 863, 887, 901, 918, 921, 920, 922, 918, 931, 955, 973, 993, 1004, 1009, 1037, 1075, 1115, 1155, 1168, 1164, 1160, 1149, 1147, 1151, 1147, 1148, 1148, 1138, 1134, 1128, 1124, 1136, 1143, 1136, 1111, 1057, 995, 941, 888, 841, 787, 718, 647, 575, 509, 452, 401, 354, 312, 277, 253, 201, 100, -24, -144, -242, -350, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -353, -261, -179, -75, 43, 153, 228, 274, 347, 463, 624, 825, 1061, 1308, 1540, 1745, 1915, 2068, 2230, 2395, 2558, 2703, 2803, 2877, 2935, 2966, 2980, 2972, 2946, 2919, 2879, 2822, 2761, 2681, 2596, 2523, 2442, 2356, 2262, 2145, 2033, 1932, 1832, 1743, 1642, 1523, 1411, 1300, 1196, 1111, 1025, 949, 893, 840, 803, 777, 753, 755, 770, 782, 796, 791, 771, 763, 758, 749, 760, 764, 772, 786, 798, 823, 872, 901, 924, 942, 948, 954, 943, 923, 919, 917, 924, 936, 921, 900, 887, 884, 909, 943, 962, 980, 987, 989, 1001, 1004, 1008, 1024, 1035, 1051, 1068, 1073, 1089, 1121, 1159, 1211, 1248, 1259, 1265, 1263, 1266, 1284, 1291, 1292, 1292, 1279, 1273, 1274, 1271, 1280, 1291, 1292, 1287, 1257, 1204, 1153, 1100, 1051, 1004, 934, 851, 763, 675, 600, 535, 470, 409, 349, 298, 263, 230, 146, 28, -100, -215, -327, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -331, -237, -145, -28, 94, 192, 249, 303, 400, 546, 740, 976, 1236, 1490, 1723, 1924, 2094, 2259, 2422, 2581, 2730, 2839, 2908, 2957, 2981, 2993, 3008, 3002, 2986, 2957, 2909, 2860, 2800, 2724, 2651, 2572, 2488, 2406, 2304, 2192, 2089, 1984, 1894, 1806, 1696, 1579, 1458, 1337, 1240, 1148, 1056, 979, 902, 838, 798, 763, 744, 750, 760, 777, 791, 782, 773, 765, 755, 761, 764, 768, 776, 777, 790, 822, 865, 908, 932, 941, 952, 958, 948, 943, 939, 936, 948, 949, 941, 937, 928, 939, 972, 996, 1016, 1027, 1025, 1037, 1052, 1060, 1074, 1082, 1088, 1107, 1118, 1131, 1158, 1187, 1231, 1281, 1310, 1330, 1340, 1343, 1365, 1388, 1399, 1406, 1395, 1381, 1384, 1387, 1397, 1413, 1416, 1419, 1412, 1380, 1344, 1300, 1251, 1210, 1152, 1071, 978, 873, 778, 698, 620, 544, 466, 387, 321, 275, 248, 184, 73, -62, -193, -311, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -310, -215, -108, 18, 136, 220, 268, 337, 459, 635, 861, 1126, 1397, 1652, 1884, 2081, 2262, 2435, 2591, 2738, 2855, 2926, 2970, 2982, 2978, 2995, 3010, 3014, 3006, 2971, 2929, 2888, 2830, 2771, 2702, 2617, 2537, 2448, 2345, 2246, 2140, 2040, 1954, 1856, 1745, 1628, 1497, 1381, 1283, 1185, 1096, 1006, 915, 848, 798, 761, 750, 746, 754, 772, 776, 774, 771, 762, 757, 760, 763, 772, 771, 768, 789, 817, 868, 915, 928, 936, 948, 950, 954, 957, 950, 954, 960, 955, 955, 950, 951, 976, 1002, 1024, 1043, 1042, 1044, 1060, 1073, 1093, 1108, 1108, 1117, 1129, 1143, 1171, 1198, 1230, 1277, 1316, 1348, 1374, 1384, 1401, 1429, 1448, 1467, 1469, 1452, 1448, 1452, 1462, 1487, 1498, 1501, 1508, 1498, 1483, 1464, 1427, 1392, 1349, 1280, 1195, 1089, 976, 879, 790, 703, 614, 516, 422, 344, 288, 258, 211, 108, -33, -177, -301, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -289, -190, -70, 59, 169, 237, 286, 376, 524, 729, 986, 1267, 1541, 1797, 2024, 2229, 2424, 2593, 2739, 2859, 2932, 2974, 2984, 2968, 2971, 2984, 2996, 3009, 2999, 2969, 2940, 2901, 2860, 2814, 2743, 2664, 2581, 2485, 2392, 2296, 2190, 2096, 2001, 1896, 1789, 1663, 1535, 1426, 1321, 1227, 1136, 1032, 938, 865, 806, 777, 761, 747, 755, 761, 762, 769, 765, 759, 754, 751, 763, 771, 763, 769, 789, 816, 885, 915, 922, 932, 936, 943, 959, 961, 960, 963, 958, 960, 963, 960, 973, 995, 1016, 1045, 1057, 1056, 1066, 1078, 1098, 1125, 1131, 1133, 1140, 1146, 1172, 1207, 1235, 1276, 1314, 1347, 1383, 1404, 1417, 1440, 1458, 1477, 1492, 1482, 1470, 1468, 1471, 1496, 1521, 1531, 1543, 1548, 1551, 1560, 1553, 1534, 1508, 1456, 1386, 1297, 1182, 1072, 970, 872, 777, 670, 557, 453, 365, 302, 264, 229, 133, -13, -167, -295, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -379, -269, -164, -35, 94, 194, 251, 308, 420, 593, 828, 1108, 1396, 1673, 1925, 2154, 2375, 2572, 2732, 2857, 2931, 2968, 2979, 2964, 2954, 2959, 2964, 2981, 2990, 2977, 2963, 2941, 2913, 2891, 2847, 2780, 2704, 2611, 2519, 2434, 2335, 2238, 2142, 2035, 1933, 1822, 1696, 1580, 1469, 1364, 1274, 1171, 1063, 968, 883, 827, 798, 769, 755, 751, 746, 754, 762, 763, 765, 749, 753, 767, 766, 764, 775, 789, 822, 889, 905, 914, 918, 919, 938, 955, 961, 967, 961, 957, 966, 969, 978, 996, 1009, 1034, 1058, 1064, 1074, 1083, 1096, 1126, 1147, 1154, 1160, 1159, 1174, 1211, 1246, 1285, 1324, 1351, 1385, 1417, 1436, 1458, 1473, 1483, 1500, 1499, 1488, 1480, 1472, 1485, 1515, 1536, 1555, 1565, 1567, 1583, 1601, 1609, 1611, 1584, 1531, 1464, 1367, 1259, 1153, 1044, 940, 832, 710, 589, 477, 384, 316, 271, 238, 147, -4, -164, -292, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -367, -250, -138, -4, 120, 210, 262, 332, 466, 667, 927, 1218, 1511, 1788, 2038, 2280, 2509, 2699, 2846, 2932, 2963, 2969, 2959, 2946, 2945, 2943, 2949, 2965, 2964, 2958, 2951, 2934, 2925, 2909, 2866, 2808, 2726, 2632, 2549, 2463, 2372, 2281, 2175, 2068, 1965, 1850, 1737, 1626, 1511, 1412, 1312, 1201, 1096, 992, 904, 852, 812, 782, 763, 743, 741, 754, 762, 777, 775, 753, 761, 766, 764, 772, 777, 791, 827, 874, 892, 901, 898, 910, 934, 951, 968, 970, 959, 962, 968, 978, 998, 1008, 1019, 1042, 1056, 1071, 1086, 1095, 1119, 1148, 1166, 1182, 1186, 1188, 1216, 1252, 1293, 1338, 1364, 1389, 1420, 1443, 1470, 1492, 1497, 1507, 1511, 1503, 1499, 1489, 1486, 1508, 1532, 1557, 1578, 1581, 1590, 1610, 1626, 1643, 1644, 1619, 1578, 1510, 1418, 1324, 1217, 1105, 994, 869, 739, 612, 495, 401, 328, 276, 242, 150, -4, -164, -290, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -355, -234, -116, 18, 137, 220, 271, 357, 514, 739, 1014, 1309, 1605, 1880, 2141, 2397, 2624, 2807, 2928, 2970, 2970, 2958, 2943, 2941, 2938, 2930, 2937, 2940, 2938, 2939, 2929, 2925, 2928, 2911, 2878, 2823, 2737, 2654, 2575, 2491, 2412, 2316, 2204, 2099, 1988, 1878, 1776, 1661, 1551, 1448, 1335, 1228, 1121, 1013, 934, 876, 830, 802, 770, 746, 749, 757, 774, 795, 777, 762, 764, 759, 766, 774, 777, 796, 819, 858, 884, 888, 892, 912, 932, 956, 974, 966, 960, 961, 965, 987, 1004, 1009, 1023, 1036, 1052, 1078, 1095, 1115, 1146, 1168, 1192, 1210, 1213, 1228, 1257, 1293, 1342, 1377, 1397, 1422, 1442, 1469, 1503, 1518, 1525, 1529, 1519, 1516, 1514, 1505, 1513, 1529, 1548, 1576, 1589, 1594, 1610, 1625, 1646, 1666, 1657, 1634, 1601, 1538, 1465, 1378, 1270, 1157, 1028, 890, 756, 624, 508, 412, 334, 278, 242, 145, -12, -168, -291, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -343, -222, -101, 32, 146, 226, 279, 381, 558, 799, 1079, 1377, 1672, 1954, 2234, 2496, 2721, 2891, 2974, 2987, 2970, 2949, 2942, 2943, 2932, 2926, 2921, 2911, 2914, 2913, 2907, 2914, 2916, 2905, 2882, 2824, 2751, 2678, 2598, 2526, 2448, 2344, 2236, 2122, 2006, 1907, 1803, 1690, 1582, 1465, 1351, 1248, 1138, 1041, 966, 900, 858, 822, 781, 762, 760, 768, 793, 805, 777, 767, 754, 753, 765, 771, 783, 798, 808, 857, 878, 884, 902, 919, 939, 966, 971, 964, 959, 951, 963, 986, 996, 1006, 1016, 1024, 1053, 1085, 1112, 1146, 1172, 1195, 1223, 1235, 1247, 1269, 1292, 1332, 1375, 1400, 1423, 1441, 1460, 1497, 1528, 1544, 1554, 1545, 1535, 1537, 1531, 1531, 1540, 1544, 1562, 1581, 1588, 1603, 1616, 1633, 1662, 1673, 1664, 1645, 1610, 1566, 1509, 1423, 1319, 1194, 1046, 901, 760, 628, 514, 416, 334, 276, 237, 133, -23, -174, -292, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -331, -213, -92, 37, 150, 230, 286, 402, 594, 841, 1121, 1417, 1714, 2014, 2309, 2574, 2795, 2939, 2993, 2988, 2965, 2947, 2948, 2943, 2934, 2923, 2901, 2891, 2893, 2889, 2894, 2899, 2897, 2896, 2872, 2822, 2765, 2694, 2624, 2560, 2474, 2373, 2262, 2139, 2031, 1932, 1824, 1718, 1599, 1473, 1364, 1256, 1154, 1070, 989, 925, 881, 835, 800, 782, 775, 791, 810, 811, 786, 763, 746, 750, 758, 770, 787, 791, 803, 853, 873, 895, 917, 932, 956, 972, 971, 967, 954, 947, 962, 975, 985, 996, 998, 1016, 1052, 1090, 1136, 1174, 1197, 1227, 1250, 1266, 1290, 1306, 1329, 1367, 1394, 1417, 1438, 1449, 1477, 1515, 1544, 1569, 1572, 1559, 1557, 1555, 1555, 1564, 1560, 1560, 1571, 1576, 1588, 1604, 1613, 1637, 1661, 1667, 1667, 1646, 1615, 1595, 1545, 1467, 1361, 1216, 1058, 904, 757, 629, 514, 412, 328, 271, 229, 118, -37, -180, -296, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -322, -208, -90, 36, 150, 231, 292, 418, 616, 861, 1138, 1432, 1742, 2064, 2367, 2635, 2842, 2956, 2993, 2979, 2954, 2948, 2947, 2941, 2937, 2914, 2889, 2881, 2876, 2881, 2891, 2886, 2885, 2882, 2856, 2822, 2771, 2705, 2646, 2576, 2489, 2394, 2277, 2159, 2058, 1953, 1851, 1742, 1611, 1487, 1373, 1264, 1175, 1089, 1006, 944, 888, 842, 816, 794, 794, 812, 821, 826, 794, 761, 750, 751, 758, 777, 784, 785, 798, 834, 872, 906, 927, 948, 969, 974, 978, 972, 956, 956, 962, 967, 979, 980, 984, 1011, 1047, 1099, 1155, 1190, 1221, 1251, 1272, 1303, 1329, 1345, 1371, 1393, 1411, 1434, 1445, 1460, 1492, 1522, 1556, 1580, 1576, 1571, 1569, 1569, 1583, 1589, 1582, 1580, 1575, 1577, 1593, 1601, 1614, 1635, 1646, 1657, 1658, 1638, 1624, 1612, 1572, 1503, 1385, 1228, 1064, 900, 755, 627, 508, 403, 319, 265, 218, 101, -49, -186, -301, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -313, -206, -93, 31, 148, 232, 295, 425, 620, 859, 1130, 1428, 1759, 2096, 2412, 2679, 2862, 2961, 2985, 2965, 2950, 2945, 2938, 2939, 2929, 2900, 2882, 2870, 2869, 2885, 2888, 2883, 2880, 2867, 2850, 2825, 2775, 2721, 2659, 2580, 2498, 2399, 2284, 2178, 2073, 1972, 1875, 1755, 1625, 1502, 1381, 1283, 1197, 1105, 1025, 953, 887, 849, 821, 802, 810, 819, 826, 833, 789, 767, 760, 756, 770, 785, 784, 788, 794, 822, 879, 912, 936, 960, 968, 973, 981, 972, 966, 966, 961, 968, 972, 970, 984, 1009, 1051, 1114, 1166, 1204, 1240, 1263, 1294, 1334, 1359, 1383, 1401, 1410, 1429, 1445, 1456, 1480, 1504, 1531, 1566, 1578, 1578, 1578, 1574, 1586, 1604, 1605, 1602, 1591, 1578, 1586, 1597, 1607, 1623, 1630, 1635, 1647, 1643, 1637, 1634, 1622, 1595, 1523, 1391, 1231, 1058, 893, 751, 619, 497, 390, 307, 260, 205, 85, -59, -192, -308, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -306, -206, -97, 28, 147, 233, 296, 422, 608, 837, 1102, 1412, 1759, 2111, 2438, 2696, 2867, 2964, 2974, 2960, 2953, 2940, 2935, 2933, 2912, 2890, 2872, 2857, 2869, 2883, 2885, 2884, 2871, 2858, 2853, 2829, 2789, 2739, 2664, 2585, 2500, 2396, 2292, 2188, 2080, 1985, 1880, 1759, 1637, 1509, 1395, 1306, 1215, 1127, 1043, 956, 893, 854, 823, 814, 815, 816, 826, 822, 782, 774, 765, 768, 785, 791, 794, 796, 796, 839, 891, 921, 951, 963, 963, 973, 975, 973, 976, 967, 962, 966, 963, 972, 991, 1017, 1070, 1129, 1178, 1223, 1251, 1275, 1316, 1352, 1383, 1409, 1413, 1421, 1437, 1449, 1472, 1497, 1515, 1546, 1569, 1578, 1587, 1585, 1588, 1607, 1616, 1618, 1612, 1590, 1581, 1588, 1597, 1616, 1627, 1625, 1633, 1637, 1639, 1647, 1644, 1639, 1615, 1526, 1390, 1223, 1043, 883, 739, 603, 479, 372, 294, 255, 191, 72, -68, -199, -316, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -300, -205, -98, 27, 149, 234, 295, 412, 584, 801, 1067, 1387, 1745, 2111, 2440, 2689, 2865, 2960, 2968, 2967, 2957, 2941, 2935, 2919, 2892, 2870, 2838, 2838, 2866, 2876, 2884, 2881, 2863, 2860, 2858, 2839, 2810, 2750, 2670, 2588, 2492, 2394, 2296, 2186, 2084, 1985, 1872, 1759, 1639, 1515, 1414, 1323, 1233, 1149, 1052, 963, 902, 854, 830, 821, 809, 811, 814, 797, 780, 778, 774, 786, 796, 802, 811, 808, 815, 870, 905, 938, 961, 960, 961, 964, 966, 977, 977, 966, 963, 957, 961, 982, 1002, 1039, 1094, 1143, 1196, 1236, 1259, 1292, 1329, 1363, 1400, 1414, 1415, 1425, 1434, 1456, 1489, 1510, 1533, 1558, 1570, 1587, 1598, 1598, 1610, 1620, 1623, 1626, 1608, 1586, 1582, 1584, 1602, 1623, 1625, 1628, 1632, 1635, 1651, 1662, 1660, 1661, 1622, 1521, 1379, 1203, 1027, 868, 718, 581, 456, 352, 284, 249, 180, 62, -76, -205, -325, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -387, -290, -200, -93, 33, 153, 234, 292, 398, 556, 765, 1034, 1359, 1725, 2097, 2418, 2671, 2855, 2952, 2973, 2974, 2958, 2944, 2923, 2880, 2860, 2835, 2817, 2826, 2843, 2870, 2886, 2876, 2867, 2867, 2863, 2855, 2822, 2753, 2672, 2578, 2478, 2389, 2288, 2182, 2081, 1971, 1863, 1757, 1638, 1530, 1433, 1337, 1253, 1160, 1057, 972, 901, 853, 834, 814, 802, 802, 795, 785, 784, 786, 796, 807, 811, 825, 830, 829, 849, 892, 920, 950, 957, 954, 954, 951, 963, 978, 974, 971, 962, 955, 973, 996, 1024, 1068, 1110, 1157, 1206, 1237, 1266, 1300, 1330, 1371, 1402, 1410, 1418, 1423, 1436, 1473, 1504, 1529, 1553, 1563, 1577, 1598, 1606, 1616, 1625, 1624, 1628, 1621, 1600, 1588, 1581, 1587, 1613, 1627, 1632, 1637, 1635, 1647, 1669, 1676, 1680, 1671, 1614, 1507, 1353, 1176, 1007, 843, 691, 553, 429, 334, 275, 243, 171, 54, -83, -211, -331, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -368, -275, -188, -79, 47, 162, 236, 289, 385, 532, 739, 1009, 1336, 1703, 2064, 2380, 2643, 2832, 2947, 2977, 2972, 2960, 2941, 2881, 2857, 2844, 2827, 2825, 2827, 2832, 2868, 2882, 2877, 2876, 2870, 2870, 2862, 2817, 2748, 2660, 2557, 2466, 2377, 2277, 2179, 2070, 1958, 1858, 1751, 1645, 1548, 1445, 1351, 1261, 1157, 1059, 971, 895, 855, 829, 806, 798, 790, 786, 794, 794, 809, 825, 826, 834, 845, 846, 855, 878, 906, 933, 947, 948, 949, 942, 946, 966, 976, 981, 977, 961, 964, 985, 1010, 1049, 1085, 1118, 1163, 1200, 1233, 1270, 1298, 1333, 1374, 1396, 1412, 1421, 1426, 1453, 1490, 1521, 1551, 1563, 1567, 1586, 1602, 1617, 1633, 1631, 1628, 1627, 1612, 1602, 1594, 1587, 1603, 1623, 1634, 1645, 1643, 1644, 1664, 1680, 1690, 1691, 1666, 1599, 1479, 1318, 1151, 982, 814, 662, 521, 404, 319, 269, 238, 165, 49, -88, -214, -331, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -341, -251, -165, -52, 71, 176, 240, 289, 378, 521, 727, 996, 1321, 1674, 2017, 2332, 2599, 2805, 2944, 2975, 2973, 2965, 2935, 2877, 2855, 2840, 2836, 2837, 2831, 2836, 2850, 2859, 2875, 2874, 2868, 2873, 2852, 2804, 2736, 2639, 2542, 2456, 2364, 2273, 2173, 2055, 1949, 1847, 1744, 1653, 1553, 1449, 1355, 1252, 1150, 1057, 964, 898, 858, 824, 808, 797, 787, 799, 808, 816, 837, 845, 845, 854, 856, 865, 879, 893, 922, 937, 939, 946, 944, 938, 952, 967, 978, 987, 975, 962, 972, 990, 1025, 1065, 1090, 1122, 1158, 1190, 1234, 1271, 1301, 1341, 1371, 1394, 1416, 1423, 1438, 1471, 1502, 1539, 1563, 1565, 1575, 1590, 1608, 1635, 1645, 1640, 1637, 1624, 1614, 1612, 1602, 1604, 1617, 1626, 1642, 1650, 1647, 1658, 1674, 1689, 1703, 1691, 1658, 1577, 1442, 1287, 1124, 950, 783, 627, 489, 382, 308, 266, 235, 162, 47, -89, -213, -323, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -380, -301, -219, -126, -10, 105, 194, 247, 295, 383, 528, 734, 999, 1310, 1637, 1964, 2276, 2550, 2783, 2938, 2974, 2981, 2967, 2934, 2908, 2857, 2848, 2852, 2844, 2835, 2833, 2826, 2831, 2848, 2845, 2856, 2861, 2833, 2790, 2716, 2623, 2536, 2446, 2358, 2271, 2159, 2044, 1936, 1829, 1739, 1650, 1546, 1446, 1340, 1233, 1142, 1050, 966, 909, 861, 831, 816, 800, 801, 816, 824, 849, 859, 858, 861, 861, 864, 883, 893, 913, 936, 934, 938, 946, 942, 947, 959, 967, 982, 983, 968, 964, 969, 992, 1034, 1064, 1090, 1120, 1146, 1189, 1238, 1274, 1314, 1346, 1368, 1398, 1417, 1429, 1456, 1482, 1514, 1551, 1564, 1570, 1583, 1596, 1626, 1653, 1659, 1657, 1644, 1626, 1625, 1621, 1616, 1621, 1621, 1628, 1643, 1645, 1653, 1667, 1679, 1699, 1706, 1688, 1650, 1547, 1407, 1259, 1091, 917, 747, 589, 461, 366, 301, 264, 235, 164, 50, -83, -203, -303, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -326, -248, -170, -66, 46, 146, 217, 259, 309, 405, 556, 763, 1020, 1305, 1605, 1915, 2218, 2507, 2759, 2923, 2976, 2983, 2965, 2943, 2920, 2882, 2867, 2865, 2851, 2839, 2820, 2809, 2815, 2815, 2816, 2821, 2807, 2792, 2760, 2687, 2612, 2529, 2440, 2359, 2262, 2148, 2036, 1919, 1817, 1732, 1635, 1534, 1427, 1311, 1213, 1126, 1041, 975, 916, 868, 845, 825, 817, 827, 836, 857, 880, 870, 870, 868, 860, 873, 889, 897, 928, 935, 930, 940, 945, 951, 962, 964, 973, 982, 974, 968, 962, 965, 995, 1028, 1054, 1084, 1105, 1137, 1190, 1239, 1287, 1328, 1350, 1377, 1405, 1423, 1450, 1473, 1494, 1528, 1551, 1561, 1576, 1585, 1606, 1642, 1664, 1675, 1672, 1650, 1641, 1640, 1636, 1639, 1633, 1624, 1630, 1634, 1641, 1657, 1666, 1681, 1699, 1696, 1683, 1631, 1514, 1380, 1229, 1059, 885, 711, 558, 441, 356, 299, 265, 238, 171, 62, -66, -181, -270, -363, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -385, -324, -255, -186, -95, 12, 113, 191, 239, 277, 340, 449, 609, 816, 1056, 1312, 1587, 1877, 2177, 2477, 2731, 2903, 2972, 2971, 2961, 2946, 2923, 2914, 2906, 2875, 2861, 2837, 2808, 2800, 2799, 2800, 2807, 2797, 2776, 2748, 2697, 2643, 2586, 2504, 2435, 2351, 2248, 2142, 2025, 1909, 1815, 1720, 1620, 1517, 1396, 1283, 1190, 1103, 1035, 976, 915, 876, 851, 836, 843, 853, 864, 889, 900, 888, 882, 869, 866, 877, 886, 899, 922, 921, 926, 933, 943, 963, 971, 973, 982, 980, 976, 973, 962, 970, 993, 1015, 1043, 1066, 1085, 1128, 1182, 1239, 1298, 1334, 1359, 1390, 1415, 1446, 1478, 1495, 1517, 1539, 1549, 1565, 1576, 1587, 1617, 1646, 1668, 1684, 1674, 1660, 1658, 1654, 1660, 1661, 1644, 1634, 1629, 1627, 1643, 1655, 1662, 1677, 1680, 1677, 1668, 1597, 1484, 1352, 1197, 1031, 854, 682, 541, 433, 355, 303, 268, 243, 184, 84, -33, -143, -229, -312, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -354, -297, -239, -178, -95, 4, 101, 180, 231, 266, 313, 396, 521, 689, 890, 1107, 1337, 1588, 1861, 2163, 2460, 2708, 2886, 2959, 2957, 2957, 2941, 2926, 2924, 2917, 2899, 2870, 2826, 2801, 2791, 2786, 2796, 2795, 2778, 2756, 2717, 2668, 2620, 2551, 2479, 2417, 2329, 2231, 2127, 2009, 1903, 1803, 1701, 1603, 1490, 1367, 1261, 1165, 1089, 1032, 970, 916, 879, 851, 849, 863, 873, 891, 907, 912, 907, 887, 876, 877, 879, 887, 899, 905, 915, 919, 924, 946, 967, 974, 982, 982, 978, 983, 977, 971, 980, 988, 1007, 1032, 1047, 1076, 1120, 1173, 1241, 1299, 1335, 1370, 1398, 1431, 1475, 1504, 1524, 1541, 1546, 1556, 1571, 1578, 1598, 1623, 1644, 1670, 1679, 1671, 1669, 1665, 1669, 1681, 1672, 1656, 1642, 1626, 1632, 1647, 1653, 1663, 1665, 1657, 1658, 1638, 1563, 1458, 1321, 1170, 1006, 829, 667, 536, 436, 365, 312, 274, 251, 204, 119, 16, -87, -177, -251, -338, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -353, -299, -248, -203, -145, -68, 22, 112, 186, 233, 266, 309, 380, 486, 627, 798, 984, 1177, 1384, 1612, 1878, 2173, 2455, 2696, 2865, 2941, 2952, 2952, 2940, 2935, 2925, 2912, 2904, 2865, 2814, 2792, 2776, 2779, 2789, 2781, 2768, 2737, 2693, 2655, 2607, 2539, 2467, 2382, 2296, 2210, 2101, 1991, 1886, 1775, 1674, 1572, 1453, 1341, 1237, 1146, 1085, 1027, 968, 921, 878, 857, 863, 875, 892, 907, 910, 916, 902, 885, 884, 882, 881, 892, 895, 905, 918, 914, 926, 951, 967, 978, 982, 974, 978, 982, 979, 982, 982, 984, 1004, 1019, 1040, 1076, 1116, 1175, 1243, 1295, 1340, 1376, 1405, 1451, 1495, 1524, 1548, 1552, 1552, 1564, 1573, 1589, 1612, 1626, 1647, 1667, 1670, 1675, 1674, 1671, 1683, 1686, 1676, 1662, 1638, 1625, 1635, 1644, 1655, 1660, 1647, 1642, 1638, 1610, 1543, 1436, 1300, 1153, 986, 817, 669, 546, 454, 384, 328, 285, 259, 228, 164, 79, -13, -106, -192, -270, -360, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -342, -282, -232, -190, -143, -86, -16, 64, 143, 206, 244, 277, 324, 395, 493, 620, 772, 936, 1101, 1272, 1457, 1672, 1930, 2206, 2470, 2693, 2843, 2929, 2951, 2947, 2947, 2939, 2918, 2905, 2885, 2847, 2810, 2775, 2764, 2774, 2777, 2774, 2760, 2721, 2684, 2650, 2598, 2537, 2454, 2349, 2260, 2172, 2069, 1965, 1850, 1736, 1635, 1524, 1415, 1314, 1214, 1139, 1081, 1023, 974, 924, 881, 868, 871, 885, 904, 906, 907, 903, 881, 885, 888, 884, 888, 893, 898, 924, 922, 920, 937, 954, 969, 980, 973, 968, 974, 975, 983, 986, 979, 985, 997, 1013, 1047, 1082, 1124, 1186, 1242, 1295, 1344, 1377, 1417, 1466, 1505, 1541, 1557, 1553, 1559, 1566, 1579, 1606, 1621, 1632, 1651, 1659, 1669, 1679, 1676, 1680, 1686, 1680, 1674, 1654, 1629, 1626, 1631, 1642, 1656, 1649, 1636, 1630, 1621, 1597, 1534, 1425, 1294, 1143, 979, 825, 687, 573, 486, 413, 351, 303, 269, 249, 210, 148, 70, -21, -118, -208, -288, -369, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -333, -268, -214, -161, -108, -57, -3, 58, 124, 187, 232, 264, 302, 359, 436, 537, 660, 802, 954, 1102, 1247, 1399, 1568, 1776, 2018, 2269, 2508, 2698, 2831, 2921, 2943, 2946, 2950, 2931, 2909, 2886, 2856, 2833, 2803, 2764, 2763, 2768, 2770, 2775, 2752, 2716, 2686, 2644, 2595, 2530, 2431, 2324, 2217, 2104, 2017, 1920, 1803, 1694, 1583, 1476, 1383, 1286, 1200, 1135, 1073, 1022, 974, 921, 887, 873, 873, 892, 902, 899, 898, 873, 874, 887, 890, 891, 896, 893, 919, 933, 927, 933, 943, 954, 969, 971, 964, 965, 966, 974, 987, 985, 983, 988, 994, 1022, 1058, 1092, 1139, 1189, 1237, 1294, 1338, 1377, 1427, 1470, 1514, 1549, 1556, 1559, 1564, 1569, 1594, 1618, 1627, 1640, 1645, 1650, 1668, 1675, 1678, 1683, 1676, 1670, 1663, 1640, 1627, 1625, 1627, 1645, 1651, 1639, 1630, 1617, 1612, 1594, 1528, 1427, 1298, 1144, 993, 852, 725, 620, 531, 452, 385, 328, 287, 263, 246, 211, 151, 68, -33, -134, -218, -289, -359, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -332, -265, -206, -140, -73, -11, 42, 90, 139, 188, 229, 260, 295, 350, 419, 505, 612, 740, 883, 1032, 1171, 1300, 1429, 1564, 1728, 1925, 2140, 2362, 2561, 2713, 2833, 2911, 2931, 2943, 2939, 2918, 2894, 2859, 2834, 2822, 2800, 2783, 2780, 2772, 2788, 2789, 2756, 2727, 2685, 2637, 2589, 2506, 2403, 2293, 2171, 2060, 1958, 1847, 1746, 1644, 1530, 1437, 1349, 1262, 1192, 1123, 1062, 1015, 962, 917, 888, 870, 875, 891, 893, 895, 878, 861, 876, 889, 894, 900, 897, 902, 935, 934, 936, 941, 944, 954, 964, 961, 962, 962, 964, 981, 990, 989, 992, 989, 1001, 1034, 1066, 1106, 1148, 1183, 1233, 1286, 1330, 1383, 1430, 1473, 1522, 1548, 1559, 1567, 1567, 1580, 1606, 1620, 1632, 1635, 1630, 1643, 1659, 1668, 1679, 1675, 1664, 1661, 1647, 1634, 1630, 1622, 1630, 1642, 1638, 1632, 1619, 1604, 1608, 1589, 1530, 1439, 1308, 1165, 1031, 901, 788, 687, 591, 505, 429, 365, 318, 285, 265, 250, 216, 150, 57, -45, -139, -212, -272, -340, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -345, -276, -214, -144, -63, 16, 82, 134, 175, 209, 237, 263, 296, 351, 423, 506, 601, 714, 851, 1003, 1160, 1302, 1421, 1533, 1646, 1774, 1932, 2106, 2289, 2471, 2621, 2746, 2845, 2902, 2923, 2932, 2923, 2907, 2874, 2838, 2823, 2812, 2806, 2809, 2798, 2796, 2808, 2795, 2777, 2748, 2695, 2651, 2586, 2481, 2375, 2253, 2128, 2020, 1909, 1795, 1686, 1569, 1480, 1396, 1312, 1242, 1174, 1103, 1049, 998, 949, 916, 886, 872, 879, 885, 889, 891, 856, 861, 876, 887, 899, 901, 896, 918, 935, 937, 945, 945, 947, 955, 956, 960, 963, 961, 971, 984, 989, 995, 993, 991, 1011, 1040, 1075, 1118, 1148, 1182, 1230, 1276, 1333, 1389, 1431, 1479, 1519, 1542, 1563, 1568, 1571, 1590, 1604, 1617, 1627, 1619, 1619, 1634, 1648, 1668, 1676, 1664, 1656, 1645, 1633, 1633, 1625, 1619, 1626, 1624, 1621, 1618, 1601, 1597, 1603, 1588, 1545, 1458, 1336, 1212, 1090, 976, 873, 767, 664, 570, 485, 417, 364, 323, 292, 268, 252, 214, 142, 51, -42, -125, -197, -260, -336, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -375, -305, -236, -171, -88, 3, 89, 156, 203, 232, 252, 272, 304, 358, 432, 520, 617, 722, 840, 983, 1145, 1315, 1473, 1598, 1701, 1796, 1897, 2023, 2163, 2305, 2451, 2580, 2692, 2792, 2861, 2901, 2914, 2916, 2912, 2894, 2856, 2830, 2816, 2807, 2813, 2810, 2800, 2801, 2793, 2782, 2770, 2735, 2692, 2642, 2567, 2476, 2349, 2211, 2092, 1976, 1859, 1749, 1625, 1502, 1419, 1348, 1277, 1217, 1147, 1084, 1030, 979, 944, 915, 888, 881, 881, 883, 888, 875, 851, 862, 872, 886, 898, 896, 897, 925, 934, 944, 951, 950, 953, 953, 955, 962, 963, 966, 976, 981, 989, 994, 990, 998, 1017, 1044, 1088, 1123, 1150, 1188, 1227, 1279, 1342, 1391, 1436, 1478, 1505, 1534, 1556, 1562, 1576, 1588, 1596, 1612, 1613, 1607, 1615, 1626, 1647, 1671, 1669, 1658, 1644, 1626, 1624, 1623, 1613, 1611, 1604, 1597, 1601, 1595, 1590, 1596, 1597, 1596, 1566, 1486, 1386, 1279, 1169, 1072, 969, 856, 747, 642, 553, 483, 424, 375, 333, 296, 269, 251, 211, 142, 60, -27, -114, -195, -267, -348, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -354, -277, -212, -137, -47, 51, 139, 204, 240, 262, 284, 317, 367, 438, 528, 630, 740, 855, 979, 1125, 1293, 1475, 1654, 1799, 1909, 1999, 2079, 2177, 2292, 2401, 2509, 2604, 2683, 2765, 2832, 2872, 2890, 2896, 2899, 2900, 2876, 2848, 2828, 2812, 2815, 2819, 2808, 2800, 2785, 2768, 2763, 2746, 2712, 2671, 2607, 2532, 2446, 2324, 2179, 2055, 1930, 1815, 1698, 1569, 1456, 1355, 1293, 1245, 1182, 1118, 1061, 1004, 964, 938, 912, 896, 888, 883, 886, 888, 864, 857, 862, 871, 886, 891, 892, 899, 921, 936, 947, 952, 955, 955, 952, 958, 964, 967, 974, 976, 979, 988, 988, 990, 1002, 1018, 1051, 1091, 1122, 1156, 1189, 1228, 1289, 1348, 1397, 1443, 1469, 1494, 1526, 1544, 1561, 1576, 1578, 1587, 1596, 1594, 1601, 1608, 1622, 1651, 1666, 1663, 1653, 1628, 1614, 1614, 1607, 1601, 1591, 1571, 1568, 1570, 1570, 1581, 1587, 1592, 1602, 1580, 1524, 1449, 1356, 1266, 1176, 1068, 953, 834, 721, 633, 560, 497, 442, 386, 335, 295, 267, 251, 214, 152, 70, -26, -125, -211, -285, -359, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -345, -266, -199, -120, -25, 76, 166, 227, 259, 284, 320, 370, 436, 521, 625, 739, 859, 983, 1112, 1260, 1430, 1616, 1810, 1982, 2112, 2214, 2292, 2370, 2464, 2551, 2628, 2691, 2730, 2772, 2818, 2844, 2859, 2867, 2869, 2879, 2875, 2858, 2845, 2826, 2819, 2826, 2822, 2811, 2792, 2761, 2746, 2736, 2712, 2683, 2630, 2558, 2484, 2388, 2279, 2163, 2012, 1884, 1769, 1644, 1525, 1415, 1313, 1252, 1212, 1148, 1091, 1031, 980, 950, 927, 911, 901, 890, 887, 890, 890, 874, 865, 867, 877, 885, 888, 892, 895, 919, 937, 944, 950, 954, 950, 951, 958, 964, 973, 978, 977, 982, 985, 987, 996, 1005, 1022, 1054, 1084, 1118, 1152, 1182, 1230, 1291, 1347, 1403, 1440, 1461, 1491, 1517, 1541, 1567, 1573, 1574, 1578, 1575, 1581, 1591, 1598, 1620, 1644, 1653, 1656, 1640, 1616, 1609, 1603, 1597, 1591, 1565, 1544, 1539, 1537, 1551, 1567, 1572, 1585, 1590, 1583, 1560, 1505, 1436, 1365, 1274, 1168, 1050, 921, 810, 721, 645, 580, 514, 444, 382, 330, 291, 267, 252, 218, 151, 55, -52, -152, -228, -297, -366, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -353, -270, -200, -120, -25, 79, 172, 234, 265, 299, 348, 410, 489, 587, 705, 832, 959, 1089, 1221, 1369, 1540, 1726, 1922, 2111, 2263, 2386, 2477, 2549, 2630, 2705, 2764, 2805, 2813, 2811, 2818, 2817, 2826, 2840, 2840, 2846, 2851, 2845, 2844, 2836, 2824, 2827, 2828, 2818, 2804, 2770, 2738, 2721, 2700, 2678, 2641, 2575, 2502, 2418, 2320, 2223, 2110, 1974, 1841, 1709, 1589, 1482, 1373, 1282, 1219, 1175, 1122, 1065, 1006, 965, 937, 918, 911, 901, 891, 891, 891, 895, 888, 872, 877, 883, 886, 891, 894, 896, 927, 937, 942, 948, 948, 946, 949, 954, 963, 974, 977, 979, 982, 983, 992, 1002, 1010, 1030, 1052, 1078, 1113, 1141, 1176, 1227, 1280, 1341, 1395, 1424, 1453, 1482, 1509, 1547, 1570, 1574, 1577, 1569, 1565, 1577, 1583, 1595, 1615, 1626, 1637, 1638, 1619, 1607, 1598, 1590, 1589, 1572, 1543, 1525, 1511, 1517, 1540, 1551, 1562, 1571, 1570, 1577, 1575, 1546, 1505, 1441, 1355, 1255, 1133, 1008, 903, 812, 737, 665, 585, 506, 434, 372, 326, 292, 267, 252, 209, 125, 19, -86, -174, -240, -312, -386, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -374, -289, -215, -138, -44, 61, 160, 230, 264, 301, 355, 425, 513, 620, 749, 889, 1026, 1161, 1294, 1438, 1608, 1794, 1988, 2181, 2345, 2482, 2593, 2671, 2740, 2803, 2845, 2874, 2872, 2841, 2817, 2800, 2798, 2815, 2822, 2824, 2828, 2823, 2826, 2833, 2827, 2827, 2824, 2810, 2800, 2774, 2735, 2708, 2681, 2658, 2635, 2585, 2517, 2439, 2344, 2255, 2161, 2044, 1925, 1795, 1648, 1535, 1431, 1331, 1252, 1177, 1131, 1096, 1038, 990, 956, 929, 919, 912, 901, 898, 895, 895, 904, 893, 880, 885, 887, 890, 895, 896, 906, 934, 938, 943, 946, 945, 945, 947, 951, 962, 970, 973, 977, 977, 983, 995, 1004, 1018, 1033, 1048, 1075, 1105, 1133, 1174, 1217, 1267, 1328, 1371, 1405, 1438, 1464, 1504, 1545, 1565, 1577, 1575, 1564, 1570, 1578, 1586, 1602, 1607, 1612, 1621, 1614, 1604, 1596, 1581, 1578, 1571, 1547, 1525, 1503, 1492, 1509, 1528, 1542, 1555, 1554, 1556, 1569, 1571, 1569, 1544, 1485, 1411, 1314, 1198, 1089, 987, 898, 824, 742, 654, 568, 487, 422, 369, 325, 289, 263, 242, 180, 85, -19, -113, -194, -264, -350, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -324, -241, -168, -79, 25, 130, 214, 257, 289, 342, 413, 502, 611, 744, 894, 1044, 1188, 1325, 1462, 1624, 1810, 2003, 2197, 2365, 2502, 2623, 2711, 2776, 2827, 2847, 2855, 2859, 2839, 2817, 2797, 2781, 2791, 2807, 2812, 2818, 2812, 2807, 2818, 2822, 2822, 2819, 2799, 2780, 2760, 2725, 2694, 2663, 2630, 2609, 2576, 2522, 2455, 2366, 2274, 2191, 2090, 1978, 1858, 1725, 1600, 1485, 1373, 1290, 1211, 1137, 1087, 1057, 1016, 980, 948, 929, 922, 913, 908, 905, 900, 904, 911, 896, 888, 889, 890, 895, 898, 901, 917, 936, 942, 945, 945, 946, 946, 946, 952, 959, 964, 970, 970, 972, 982, 993, 1006, 1021, 1030, 1046, 1070, 1095, 1131, 1169, 1205, 1255, 1303, 1342, 1383, 1413, 1446, 1493, 1530, 1558, 1572, 1566, 1567, 1578, 1584, 1601, 1607, 1601, 1604, 1601, 1594, 1593, 1579, 1566, 1561, 1543, 1524, 1506, 1483, 1485, 1503, 1520, 1542, 1547, 1542, 1551, 1560, 1568, 1571, 1546, 1501, 1436, 1343, 1248, 1152, 1056, 975, 894, 806, 717, 625, 542, 475, 416, 362, 315, 277, 256, 218, 140, 44, -54, -147, -229, -317, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -368, -280, -206, -124, -25, 84, 182, 243, 272, 316, 380, 464, 570, 698, 849, 1008, 1162, 1309, 1445, 1594, 1771, 1960, 2155, 2329, 2463, 2578, 2670, 2733, 2778, 2795, 2801, 2813, 2808, 2796, 2785, 2766, 2764, 2780, 2791, 2804, 2804, 2790, 2792, 2798, 2801, 2806, 2788, 2759, 2735, 2702, 2672, 2646, 2609, 2579, 2552, 2508, 2457, 2383, 2291, 2207, 2116, 2014, 1906, 1776, 1647, 1538, 1426, 1328, 1244, 1165, 1102, 1049, 1009, 1001, 972, 945, 933, 923, 916, 915, 909, 905, 911, 915, 907, 894, 893, 896, 899, 903, 908, 922, 940, 946, 946, 946, 947, 946, 947, 951, 954, 960, 964, 964, 970, 979, 991, 1008, 1019, 1028, 1044, 1062, 1090, 1126, 1156, 1191, 1231, 1267, 1312, 1352, 1384, 1429, 1473, 1512, 1548, 1560, 1563, 1575, 1584, 1601, 1614, 1606, 1598, 1589, 1577, 1580, 1576, 1562, 1553, 1536, 1518, 1508, 1489, 1480, 1489, 1501, 1524, 1541, 1538, 1539, 1544, 1550, 1563, 1556, 1525, 1490, 1429, 1356, 1283, 1198, 1116, 1037, 948, 860, 769, 676, 597, 526, 460, 398, 339, 292, 263, 242, 184, 98, -2, -106, -203, -290, -383, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -332, -247, -174, -83, 24, 132, 216, 258, 287, 338, 410, 506, 625, 769, 928, 1087, 1243, 1387, 1528, 1691, 1869, 2057, 2239, 2379, 2487, 2575, 2632, 2679, 2717, 2734, 2750, 2755, 2750, 2751, 2743, 2735, 2744, 2753, 2766, 2779, 2769, 2762, 2763, 2763, 2773, 2770, 2743, 2714, 2677, 2642, 2621, 2590, 2555, 2525, 2482, 2437, 2382, 2301, 2216, 2129, 2030, 1934, 1820, 1690, 1573, 1465, 1373, 1299, 1206, 1126, 1068, 1015, 980, 978, 962, 945, 932, 917, 916, 909, 893, 892, 893, 904, 923, 901, 900, 902, 904, 908, 912, 919, 943, 948, 947, 948, 948, 948, 949, 950, 952, 957, 959, 963, 970, 978, 993, 1007, 1016, 1027, 1037, 1053, 1082, 1111, 1139, 1170, 1197, 1233, 1279, 1318, 1363, 1411, 1451, 1498, 1532, 1547, 1563, 1574, 1588, 1611, 1612, 1600, 1586, 1564, 1559, 1564, 1559, 1553, 1539, 1516, 1507, 1498, 1488, 1492, 1495, 1506, 1527, 1531, 1531, 1533, 1530, 1541, 1548, 1531, 1503, 1459, 1409, 1363, 1304, 1236, 1166, 1079, 989, 902, 809, 723, 645, 568, 497, 425, 357, 305, 270, 253, 214, 138, 38, -75, -182, -270, -363, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -302, -223, -143, -43, 68, 170, 237, 265, 300, 355, 434, 539, 670, 821, 977, 1134, 1285, 1426, 1579, 1745, 1919, 2100, 2254, 2368, 2456, 2510, 2555, 2609, 2646, 2672, 2686, 2683, 2688, 2693, 2691, 2698, 2705, 2711, 2728, 2731, 2725, 2725, 2720, 2726, 2736, 2721, 2695, 2659, 2613, 2586, 2562, 2530, 2499, 2454, 2403, 2358, 2293, 2218, 2138, 2043, 1947, 1849, 1730, 1614, 1502, 1398, 1321, 1252, 1175, 1096, 1030, 985, 960, 940, 943, 930, 902, 893, 894, 888, 889, 890, 892, 898, 908, 914, 906, 907, 909, 913, 914, 916, 934, 943, 948, 949, 949, 950, 950, 950, 953, 955, 958, 964, 969, 978, 991, 1001, 1011, 1020, 1026, 1044, 1069, 1093, 1122, 1144, 1166, 1205, 1246, 1293, 1346, 1387, 1431, 1477, 1505, 1533, 1553, 1563, 1586, 1601, 1599, 1590, 1566, 1546, 1548, 1550, 1552, 1549, 1526, 1509, 1501, 1493, 1498, 1501, 1500, 1511, 1518, 1520, 1526, 1522, 1521, 1531, 1526, 1510, 1480, 1430, 1392, 1361, 1316, 1267, 1195, 1104, 1016, 925, 838, 761, 680, 600, 522, 441, 371, 315, 278, 258, 233, 166, 64, -54, -167, -255, -346, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -364, -277, -201, -112, -4, 107, 198, 249, 272, 310, 369, 453, 565, 703, 851, 999, 1149, 1292, 1440, 1600, 1761, 1932, 2093, 2220, 2321, 2386, 2425, 2480, 2531, 2571, 2601, 2604, 2604, 2614, 2619, 2632, 2645, 2646, 2658, 2669, 2671, 2678, 2678, 2677, 2688, 2685, 2669, 2641, 2593, 2551, 2523, 2492, 2464, 2425, 2369, 2320, 2266, 2201, 2138, 2055, 1960, 1868, 1761, 1652, 1545, 1434, 1342, 1268, 1197, 1136, 1064, 991, 958, 937, 922, 918, 903, 894, 893, 893, 895, 898, 898, 901, 904, 906, 908, 911, 911, 913, 915, 916, 917, 917, 926, 949, 950, 951, 952, 951, 952, 953, 955, 959, 963, 968, 976, 984, 993, 1003, 1008, 1017, 1034, 1053, 1080, 1104, 1120, 1146, 1180, 1221, 1276, 1323, 1362, 1406, 1439, 1473, 1508, 1526, 1546, 1568, 1575, 1580, 1571, 1548, 1542, 1541, 1545, 1554, 1542, 1520, 1507, 1494, 1496, 1506, 1504, 1504, 1507, 1504, 1513, 1518, 1514, 1520, 1518, 1509, 1495, 1457, 1413, 1380, 1349, 1323, 1280, 1202, 1116, 1024, 934, 861, 785, 704, 622, 534, 450, 380, 323, 285, 262, 243, 182, 79, -43, -157, -243, -330, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -342, -255, -178, -79, 33, 140, 218, 256, 278, 318, 380, 469, 587, 723, 861, 1001, 1138, 1278, 1434, 1590, 1749, 1908, 2042, 2157, 2246, 2293, 2344, 2399, 2447, 2494, 2516, 2517, 2523, 2528, 2541, 2565, 2572, 2578, 2588, 2591, 2605, 2620, 2622, 2632, 2636, 2626, 2613, 2577, 2528, 2491, 2453, 2422, 2391, 2338, 2281, 2227, 2165, 2113, 2052, 1968, 1881, 1783, 1678, 1582, 1478, 1377, 1293, 1207, 1130, 1066, 1001, 959, 932, 914, 910, 905, 898, 896, 895, 898, 902, 904, 906, 907, 908, 910, 912, 913, 914, 915, 916, 917, 917, 917, 917, 930, 951, 952, 953, 953, 953, 953, 955, 959, 962, 967, 972, 977, 985, 992, 997, 1009, 1021, 1040, 1066, 1084, 1104, 1130, 1159, 1207, 1259, 1299, 1339, 1370, 1398, 1438, 1469, 1493, 1519, 1529, 1540, 1550, 1542, 1536, 1538, 1538, 1552, 1556, 1540, 1525, 1505, 1495, 1505, 1508, 1505, 1503, 1491, 1491, 1502, 1505, 1513, 1515, 1506, 1500, 1479, 1442, 1409, 1372, 1342, 1323, 1273, 1199, 1112, 1016, 938, 870, 794, 716, 627, 535, 454, 385, 330, 291, 265, 248, 190, 85, -38, -150, -234, -318, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -321, -235, -151, -44, 69, 166, 231, 259, 283, 325, 391, 484, 603, 730, 860, 988, 1114, 1258, 1411, 1563, 1715, 1847, 1963, 2069, 2143, 2196, 2254, 2305, 2359, 2404, 2421, 2431, 2437, 2443, 2469, 2488, 2495, 2502, 2501, 2507, 2530, 2544, 2559, 2571, 2565, 2559, 2543, 2505, 2468, 2427, 2385, 2355, 2310, 2252, 2195, 2128, 2070, 2022, 1956, 1881, 1793, 1690, 1598, 1508, 1412, 1327, 1236, 1136, 1072, 1015, 967, 934, 910, 900, 899, 896, 895, 896, 897, 903, 907, 909, 911, 912, 912, 914, 915, 916, 917, 917, 917, 918, 918, 918, 918, 918, 942, 952, 952, 953, 953, 954, 956, 958, 961, 965, 967, 972, 978, 982, 990, 998, 1008, 1027, 1046, 1065, 1089, 1111, 1144, 1193, 1236, 1279, 1313, 1332, 1363, 1399, 1428, 1460, 1476, 1482, 1497, 1504, 1509, 1520, 1523, 1535, 1552, 1552, 1547, 1533, 1512, 1511, 1516, 1515, 1514, 1497, 1480, 1482, 1488, 1499, 1512, 1506, 1499, 1490, 1466, 1442, 1411, 1372, 1346, 1315, 1263, 1192, 1097, 1006, 935, 864, 792, 711, 617, 529, 452, 386, 336, 296, 267, 250, 191, 85, -35, -144, -227, -308, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -387, -299, -215, -120, -8, 100, 187, 239, 262, 287, 332, 400, 495, 607, 727, 847, 962, 1089, 1232, 1378, 1527, 1659, 1766, 1872, 1963, 2033, 2096, 2149, 2202, 2259, 2296, 2321, 2339, 2345, 2365, 2392, 2407, 2419, 2419, 2412, 2426, 2445, 2466, 2488, 2490, 2483, 2478, 2455, 2430, 2399, 2355, 2319, 2280, 2226, 2173, 2107, 2037, 1985, 1928, 1864, 1791, 1694, 1599, 1515, 1428, 1350, 1267, 1157, 1086, 1028, 977, 943, 915, 896, 893, 891, 892, 895, 897, 901, 906, 910, 913, 914, 914, 915, 916, 917, 918, 918, 918, 918, 918, 918, 918, 918, 918, 922, 951, 952, 952, 953, 953, 954, 956, 959, 962, 964, 967, 971, 977, 984, 990, 999, 1013, 1027, 1048, 1069, 1092, 1129, 1169, 1211, 1253, 1277, 1299, 1329, 1358, 1394, 1422, 1429, 1438, 1447, 1457, 1480, 1495, 1506, 1527, 1537, 1543, 1547, 1534, 1527, 1530, 1529, 1532, 1522, 1496, 1483, 1479, 1485, 1505, 1510, 1502, 1496, 1478, 1462, 1448, 1415, 1384, 1350, 1305, 1256, 1178, 1082, 1e3, 924, 852, 781, 692, 600, 517, 445, 387, 339, 298, 268, 250, 189, 84, -32, -137, -221, -302, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -368, -275, -190, -86, 27, 127, 202, 245, 265, 292, 339, 408, 499, 602, 713, 821, 931, 1059, 1195, 1339, 1476, 1584, 1680, 1773, 1854, 1930, 1991, 2042, 2098, 2144, 2181, 2217, 2236, 2253, 2282, 2303, 2323, 2335, 2327, 2329, 2343, 2361, 2391, 2407, 2403, 2398, 2383, 2365, 2351, 2319, 2280, 2242, 2191, 2141, 2087, 2017, 1956, 1899, 1837, 1777, 1697, 1601, 1515, 1430, 1350, 1278, 1178, 1101, 1038, 983, 947, 921, 899, 890, 887, 887, 893, 897, 900, 905, 909, 913, 915, 916, 916, 917, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 935, 952, 952, 952, 952, 953, 954, 956, 958, 960, 963, 966, 973, 979, 985, 993, 1001, 1015, 1035, 1052, 1078, 1109, 1141, 1183, 1215, 1236, 1263, 1287, 1318, 1357, 1376, 1386, 1395, 1399, 1423, 1454, 1473, 1495, 1509, 1516, 1532, 1538, 1537, 1543, 1541, 1543, 1544, 1525, 1506, 1493, 1485, 1500, 1515, 1515, 1510, 1494, 1475, 1469, 1452, 1425, 1394, 1344, 1296, 1244, 1159, 1073, 989, 907, 837, 758, 667, 582, 504, 439, 388, 340, 298, 268, 249, 187, 85, -26, -128, -214, -297, -388, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -346, -250, -160, -51, 58, 149, 213, 250, 268, 298, 347, 415, 497, 590, 689, 787, 899, 1021, 1152, 1290, 1407, 1502, 1591, 1670, 1755, 1831, 1886, 1941, 1988, 2024, 2069, 2106, 2131, 2162, 2186, 2208, 2233, 2238, 2238, 2247, 2257, 2284, 2313, 2320, 2319, 2306, 2286, 2279, 2263, 2233, 2199, 2149, 2095, 2049, 1991, 1931, 1874, 1808, 1751, 1687, 1603, 1519, 1426, 1328, 1261, 1188, 1115, 1050, 988, 943, 919, 899, 888, 884, 882, 888, 895, 900, 906, 909, 912, 923, 929, 919, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 922, 948, 952, 952, 952, 952, 953, 954, 955, 957, 958, 963, 969, 974, 982, 987, 993, 1007, 1022, 1042, 1066, 1086, 1115, 1147, 1170, 1197, 1219, 1241, 1279, 1310, 1331, 1348, 1352, 1366, 1400, 1431, 1461, 1483, 1488, 1502, 1520, 1530, 1546, 1552, 1549, 1554, 1546, 1531, 1521, 1505, 1506, 1523, 1529, 1532, 1523, 1498, 1487, 1477, 1459, 1437, 1392, 1334, 1283, 1220, 1144, 1064, 975, 894, 816, 729, 646, 566, 494, 438, 387, 339, 298, 267, 248, 188, 92, -15, -117, -207, -291, -384, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -320, -224, -127, -16, 85, 166, 222, 254, 272, 304, 354, 417, 490, 573, 660, 757, 867, 982, 1110, 1232, 1333, 1424, 1500, 1576, 1664, 1730, 1785, 1837, 1870, 1907, 1953, 1990, 2032, 2066, 2087, 2115, 2134, 2142, 2156, 2163, 2178, 2208, 2225, 2231, 2227, 2204, 2191, 2184, 2166, 2144, 2104, 2046, 1999, 1950, 1898, 1849, 1786, 1723, 1665, 1591, 1514, 1426, 1319, 1248, 1186, 1119, 1059, 996, 942, 912, 894, 885, 883, 881, 883, 900, 902, 906, 910, 912, 915, 917, 919, 934, 921, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 926, 951, 952, 952, 952, 952, 952, 953, 954, 956, 960, 965, 972, 978, 982, 990, 1e3, 1013, 1033, 1048, 1063, 1085, 1104, 1128, 1155, 1174, 1204, 1238, 1266, 1295, 1311, 1320, 1347, 1379, 1415, 1451, 1464, 1472, 1489, 1504, 1529, 1551, 1554, 1559, 1557, 1548, 1546, 1538, 1520, 1534, 1545, 1550, 1552, 1531, 1510, 1498, 1481, 1467, 1438, 1380, 1322, 1261, 1199, 1136, 1055, 967, 884, 794, 708, 629, 553, 490, 437, 386, 339, 296, 266, 249, 194, 105, 2, -102, -198, -283, -375, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -291, -198, -93, 14, 107, 179, 230, 257, 277, 312, 360, 416, 482, 553, 636, 734, 838, 951, 1069, 1171, 1264, 1345, 1414, 1494, 1571, 1628, 1685, 1724, 1753, 1795, 1837, 1887, 1938, 1969, 1996, 2022, 2036, 2056, 2072, 2079, 2100, 2118, 2127, 2134, 2119, 2099, 2092, 2080, 2069, 2049, 2e3, 1949, 1901, 1852, 1813, 1764, 1699, 1637, 1564, 1481, 1407, 1314, 1239, 1176, 1112, 1056, 1003, 947, 910, 888, 878, 883, 894, 897, 915, 928, 927, 927, 913, 915, 916, 917, 918, 918, 925, 922, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 925, 937, 951, 952, 952, 952, 952, 953, 954, 957, 962, 969, 974, 979, 985, 991, 1005, 1019, 1028, 1041, 1051, 1066, 1093, 1116, 1142, 1174, 1200, 1233, 1264, 1279, 1302, 1329, 1358, 1402, 1432, 1445, 1460, 1472, 1495, 1532, 1552, 1564, 1569, 1560, 1562, 1566, 1550, 1547, 1550, 1556, 1570, 1560, 1538, 1522, 1501, 1485, 1470, 1427, 1371, 1310, 1243, 1193, 1132, 1052, 968, 872, 776, 694, 616, 548, 491, 436, 386, 338, 295, 267, 251, 206, 125, 25, -84, -185, -269, -359, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -364, -261, -168, -62, 40, 125, 192, 238, 260, 283, 320, 365, 417, 474, 539, 622, 717, 818, 926, 1022, 1111, 1197, 1267, 1339, 1415, 1476, 1533, 1582, 1613, 1649, 1688, 1734, 1797, 1845, 1878, 1907, 1921, 1940, 1966, 1979, 1995, 2010, 2015, 2025, 2024, 2009, 2e3, 1989, 1980, 1975, 1946, 1900, 1852, 1799, 1759, 1724, 1669, 1607, 1526, 1430, 1364, 1299, 1229, 1168, 1105, 1047, 1003, 954, 914, 888, 872, 880, 906, 913, 920, 926, 932, 941, 944, 926, 916, 917, 918, 918, 918, 918, 945, 934, 936, 940, 934, 932, 927, 925, 934, 935, 924, 918, 918, 918, 918, 918, 918, 928, 929, 945, 952, 952, 952, 953, 955, 960, 965, 970, 976, 978, 985, 996, 1004, 1013, 1019, 1022, 1039, 1063, 1087, 1119, 1144, 1169, 1204, 1230, 1255, 1285, 1307, 1344, 1385, 1410, 1433, 1447, 1461, 1498, 1534, 1558, 1576, 1573, 1566, 1570, 1564, 1563, 1565, 1553, 1559, 1575, 1563, 1550, 1530, 1506, 1493, 1464, 1419, 1366, 1296, 1236, 1192, 1129, 1056, 966, 859, 766, 685, 612, 554, 496, 439, 388, 338, 297, 269, 255, 221, 149, 51, -61, -167, -250, -335, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -336, -233, -138, -34, 62, 142, 205, 245, 265, 291, 328, 372, 419, 470, 534, 615, 706, 805, 896, 975, 1056, 1129, 1200, 1276, 1338, 1392, 1445, 1482, 1519, 1557, 1593, 1649, 1709, 1753, 1789, 1807, 1817, 1842, 1864, 1884, 1903, 1906, 1909, 1916, 1911, 1908, 1903, 1891, 1887, 1874, 1841, 1802, 1748, 1698, 1664, 1619, 1559, 1486, 1394, 1325, 1268, 1209, 1158, 1103, 1043, 998, 959, 923, 906, 885, 881, 901, 907, 914, 922, 928, 936, 943, 948, 947, 923, 918, 918, 918, 918, 918, 930, 952, 952, 952, 952, 952, 951, 952, 952, 952, 951, 935, 918, 918, 918, 918, 918, 918, 918, 921, 932, 951, 952, 952, 954, 957, 961, 967, 971, 974, 981, 988, 995, 1002, 1001, 1005, 1019, 1037, 1067, 1095, 1113, 1141, 1169, 1197, 1235, 1263, 1293, 1334, 1366, 1397, 1425, 1439, 1466, 1504, 1536, 1568, 1580, 1564, 1556, 1553, 1562, 1579, 1577, 1567, 1561, 1574, 1572, 1563, 1539, 1521, 1497, 1458, 1416, 1356, 1288, 1236, 1186, 1129, 1059, 958, 855, 765, 685, 624, 568, 507, 449, 392, 341, 302, 274, 258, 236, 175, 79, -34, -142, -226, -302, -374, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -304, -208, -110, -8, 82, 159, 219, 253, 271, 300, 337, 380, 425, 475, 540, 618, 706, 795, 866, 935, 1003, 1069, 1146, 1214, 1266, 1316, 1356, 1394, 1438, 1472, 1515, 1572, 1621, 1666, 1694, 1701, 1716, 1736, 1757, 1785, 1796, 1794, 1799, 1798, 1802, 1812, 1806, 1801, 1795, 1771, 1742, 1701, 1645, 1596, 1543, 1483, 1431, 1360, 1285, 1226, 1171, 1130, 1096, 1047, 1006, 976, 944, 931, 914, 898, 897, 899, 906, 916, 923, 930, 938, 944, 949, 951, 935, 918, 918, 918, 918, 918, 923, 952, 945, 940, 945, 942, 942, 950, 952, 952, 952, 951, 931, 918, 918, 918, 918, 918, 918, 918, 918, 933, 946, 952, 953, 955, 958, 963, 967, 972, 977, 981, 989, 991, 990, 995, 1003, 1023, 1052, 1071, 1090, 1112, 1133, 1171, 1211, 1242, 1282, 1315, 1347, 1388, 1416, 1442, 1478, 1509, 1545, 1574, 1567, 1551, 1550, 1556, 1578, 1590, 1584, 1577, 1568, 1582, 1582, 1571, 1555, 1535, 1497, 1459, 1414, 1350, 1293, 1237, 1183, 1134, 1056, 956, 860, 769, 699, 646, 587, 526, 462, 400, 349, 310, 281, 262, 248, 199, 109, -3, -111, -197, -264, -337, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -377, -273, -182, -83, 15, 104, 179, 233, 259, 280, 310, 348, 390, 435, 490, 556, 632, 717, 788, 848, 905, 958, 1026, 1099, 1153, 1201, 1235, 1267, 1313, 1355, 1395, 1446, 1493, 1538, 1580, 1596, 1605, 1618, 1630, 1656, 1678, 1680, 1681, 1678, 1678, 1696, 1708, 1710, 1710, 1693, 1671, 1646, 1600, 1549, 1488, 1425, 1379, 1322, 1248, 1184, 1126, 1082, 1060, 1041, 1014, 988, 953, 931, 920, 907, 901, 900, 900, 909, 918, 924, 932, 939, 945, 949, 951, 947, 928, 918, 918, 918, 918, 924, 949, 931, 930, 928, 923, 925, 923, 927, 943, 947, 949, 938, 918, 918, 918, 918, 918, 918, 918, 918, 918, 926, 942, 947, 953, 956, 959, 964, 968, 971, 976, 981, 982, 985, 988, 996, 1018, 1039, 1056, 1074, 1085, 1109, 1149, 1185, 1227, 1263, 1289, 1329, 1370, 1406, 1450, 1484, 1516, 1554, 1564, 1556, 1559, 1559, 1572, 1591, 1594, 1592, 1576, 1577, 1584, 1583, 1576, 1568, 1537, 1498, 1462, 1411, 1359, 1308, 1246, 1195, 1143, 1059, 968, 872, 786, 726, 670, 610, 546, 475, 412, 362, 322, 291, 269, 255, 220, 138, 32, -72, -161, -229, -298, -375, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -349, -245, -156, -57, 40, 128, 201, 246, 265, 290, 322, 360, 401, 451, 511, 579, 656, 730, 789, 842, 885, 934, 1001, 1059, 1106, 1139, 1156, 1189, 1233, 1273, 1324, 1371, 1409, 1455, 1484, 1499, 1514, 1521, 1535, 1560, 1569, 1571, 1567, 1557, 1567, 1588, 1601, 1613, 1607, 1586, 1570, 1542, 1503, 1453, 1385, 1333, 1283, 1217, 1153, 1094, 1040, 1012, 1002, 995, 978, 948, 922, 915, 909, 906, 906, 902, 905, 913, 919, 928, 935, 940, 946, 950, 951, 952, 939, 921, 919, 918, 923, 938, 938, 923, 920, 918, 918, 918, 918, 918, 918, 918, 924, 927, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 922, 922, 936, 949, 957, 961, 964, 966, 971, 972, 976, 980, 982, 994, 1012, 1028, 1048, 1059, 1068, 1096, 1130, 1171, 1213, 1238, 1266, 1306, 1347, 1399, 1448, 1478, 1510, 1532, 1542, 1562, 1570, 1576, 1594, 1601, 1604, 1598, 1585, 1587, 1582, 1578, 1580, 1566, 1531, 1497, 1456, 1413, 1376, 1323, 1266, 1214, 1153, 1079, 993, 898, 822, 760, 698, 637, 564, 490, 429, 378, 337, 304, 277, 258, 235, 166, 70, -29, -118, -195, -262, -345, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -319, -223, -132, -32, 66, 154, 222, 256, 274, 302, 335, 373, 417, 473, 535, 607, 681, 743, 798, 841, 877, 930, 984, 1031, 1069, 1081, 1093, 1123, 1158, 1205, 1255, 1290, 1326, 1360, 1381, 1404, 1418, 1424, 1444, 1457, 1463, 1467, 1455, 1451, 1466, 1482, 1504, 1514, 1498, 1482, 1462, 1426, 1395, 1344, 1292, 1243, 1182, 1122, 1071, 1015, 976, 964, 963, 958, 941, 916, 905, 902, 902, 909, 907, 905, 909, 914, 922, 931, 936, 942, 947, 950, 952, 952, 951, 944, 936, 934, 948, 948, 925, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 919, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 921, 940, 952, 953, 961, 963, 968, 973, 976, 980, 991, 1002, 1020, 1036, 1043, 1059, 1084, 1117, 1163, 1196, 1219, 1251, 1278, 1326, 1391, 1427, 1456, 1484, 1507, 1539, 1565, 1578, 1596, 1606, 1608, 1617, 1616, 1605, 1593, 1581, 1582, 1583, 1559, 1527, 1491, 1449, 1421, 1388, 1339, 1289, 1228, 1167, 1107, 1024, 942, 872, 801, 735, 664, 583, 511, 448, 396, 355, 317, 285, 263, 247, 193, 109, 16, -74, -159, -233, -316, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -292, -203, -110, -8, 93, 181, 239, 263, 285, 315, 350, 389, 440, 499, 565, 637, 701, 759, 811, 846, 886, 934, 975, 1016, 1035, 1036, 1049, 1068, 1100, 1149, 1185, 1213, 1241, 1257, 1281, 1306, 1317, 1333, 1347, 1352, 1364, 1363, 1354, 1361, 1369, 1389, 1412, 1410, 1392, 1366, 1324, 1304, 1286, 1246, 1202, 1146, 1085, 1041, 996, 957, 948, 941, 933, 929, 912, 900, 896, 894, 903, 909, 907, 907, 908, 913, 924, 932, 938, 944, 948, 951, 952, 952, 952, 952, 951, 952, 952, 931, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 919, 921, 926, 933, 936, 935, 953, 966, 971, 982, 984, 992, 1009, 1018, 1031, 1050, 1069, 1109, 1151, 1177, 1203, 1217, 1243, 1306, 1361, 1405, 1446, 1469, 1496, 1534, 1560, 1586, 1605, 1606, 1621, 1637, 1625, 1613, 1597, 1586, 1590, 1579, 1556, 1526, 1483, 1451, 1430, 1396, 1358, 1305, 1238, 1187, 1134, 1066, 1e3, 925, 848, 775, 691, 610, 537, 472, 420, 374, 330, 293, 267, 254, 216, 146, 60, -33, -126, -211, -289, -372, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -370, -271, -187, -90, 16, 121, 205, 251, 271, 298, 330, 365, 410, 466, 528, 597, 661, 717, 776, 824, 868, 913, 947, 982, 1009, 1010, 1012, 1016, 1024, 1057, 1093, 1117, 1139, 1147, 1158, 1185, 1206, 1226, 1246, 1249, 1258, 1268, 1265, 1271, 1270, 1268, 1297, 1309, 1292, 1270, 1234, 1213, 1206, 1184, 1153, 1111, 1051, 1005, 974, 952, 950, 932, 913, 911, 904, 896, 895, 889, 892, 903, 905, 906, 906, 906, 915, 926, 934, 941, 945, 949, 951, 952, 952, 952, 952, 952, 951, 933, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 922, 918, 918, 918, 918, 918, 918, 920, 923, 927, 928, 930, 935, 941, 957, 960, 952, 964, 975, 988, 1014, 1024, 1046, 1091, 1120, 1154, 1179, 1197, 1242, 1298, 1350, 1402, 1433, 1452, 1486, 1519, 1555, 1591, 1606, 1622, 1642, 1633, 1628, 1620, 1602, 1597, 1590, 1572, 1553, 1517, 1479, 1457, 1433, 1407, 1374, 1315, 1258, 1211, 1166, 1122, 1062, 981, 901, 812, 722, 643, 567, 501, 445, 391, 342, 302, 272, 257, 235, 178, 98, 3, -98, -190, -265, -345, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -354, -258, -175, -74, 40, 147, 224, 258, 279, 309, 343, 382, 433, 492, 559, 626, 681, 738, 793, 847, 905, 949, 978, 1002, 1004, 999, 997, 987, 994, 1017, 1034, 1053, 1061, 1058, 1073, 1095, 1120, 1151, 1162, 1165, 1175, 1176, 1183, 1189, 1169, 1172, 1183, 1175, 1170, 1152, 1127, 1117, 1107, 1091, 1069, 1023, 975, 953, 940, 934, 925, 904, 894, 890, 884, 889, 889, 887, 895, 900, 903, 906, 905, 908, 918, 927, 937, 944, 947, 950, 952, 952, 952, 952, 952, 952, 933, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 937, 923, 918, 918, 918, 918, 918, 920, 924, 926, 928, 930, 932, 938, 945, 944, 945, 946, 950, 969, 991, 1008, 1040, 1068, 1100, 1139, 1166, 1199, 1246, 1291, 1345, 1390, 1413, 1440, 1471, 1507, 1557, 1606, 1627, 1638, 1631, 1627, 1630, 1619, 1608, 1597, 1576, 1561, 1539, 1504, 1480, 1459, 1438, 1423, 1385, 1334, 1288, 1241, 1211, 1182, 1119, 1040, 947, 845, 758, 676, 599, 533, 468, 407, 354, 309, 278, 260, 247, 204, 129, 31, -75, -171, -244, -319, -387, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -345, -252, -168, -60, 60, 167, 236, 262, 287, 318, 355, 400, 455, 519, 589, 649, 704, 760, 815, 882, 945, 986, 1014, 1019, 1006, 1e3, 986, 972, 976, 979, 988, 998, 991, 990, 1003, 1022, 1056, 1082, 1087, 1092, 1092, 1094, 1104, 1089, 1081, 1085, 1078, 1073, 1068, 1048, 1035, 1028, 1017, 1013, 999, 960, 938, 917, 904, 907, 897, 885, 878, 868, 874, 886, 888, 894, 898, 898, 904, 906, 906, 914, 921, 931, 940, 945, 948, 951, 952, 952, 952, 952, 952, 944, 919, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 927, 940, 942, 936, 922, 918, 918, 918, 920, 923, 926, 929, 931, 933, 941, 945, 946, 946, 943, 951, 971, 990, 1016, 1041, 1063, 1099, 1134, 1165, 1207, 1245, 1289, 1341, 1374, 1403, 1432, 1460, 1507, 1577, 1611, 1627, 1624, 1614, 1619, 1618, 1611, 1604, 1580, 1557, 1542, 1518, 1499, 1484, 1462, 1452, 1435, 1400, 1363, 1318, 1278, 1258, 1228, 1170, 1089, 982, 881, 794, 711, 637, 565, 491, 425, 367, 319, 287, 266, 254, 223, 152, 53, -55, -152, -226, -294, -365, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -344, -251, -164, -50, 75, 181, 243, 265, 291, 325, 366, 417, 476, 546, 612, 670, 726, 778, 842, 917, 977, 1019, 1037, 1024, 1016, 1006, 986, 977, 966, 956, 960, 953, 944, 945, 949, 971, 1003, 1016, 1023, 1021, 1012, 1012, 1008, 1005, 1010, 999, 986, 983, 973, 963, 959, 947, 944, 954, 936, 917, 892, 870, 873, 877, 873, 871, 860, 859, 876, 888, 898, 904, 899, 901, 906, 906, 912, 917, 923, 934, 941, 946, 950, 951, 952, 952, 952, 952, 952, 932, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 926, 937, 948, 952, 949, 941, 934, 919, 918, 919, 922, 926, 930, 932, 938, 944, 948, 952, 948, 945, 957, 973, 996, 1023, 1038, 1063, 1098, 1131, 1177, 1218, 1252, 1298, 1337, 1369, 1404, 1428, 1462, 1530, 1573, 1598, 1608, 1596, 1594, 1597, 1596, 1599, 1583, 1555, 1538, 1518, 1505, 1501, 1486, 1473, 1465, 1442, 1418, 1387, 1344, 1316, 1292, 1260, 1211, 1121, 1014, 920, 831, 754, 680, 597, 517, 444, 380, 332, 297, 272, 257, 235, 169, 70, -38, -134, -209, -273, -348, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -348, -254, -163, -43, 84, 188, 245, 266, 292, 329, 376, 431, 496, 565, 628, 689, 744, 799, 872, 944, 1003, 1042, 1042, 1027, 1020, 1007, 1e3, 990, 966, 953, 942, 927, 923, 918, 920, 941, 956, 965, 968, 953, 933, 926, 931, 940, 937, 917, 907, 900, 894, 905, 901, 893, 904, 897, 882, 867, 844, 837, 844, 847, 855, 854, 848, 860, 877, 894, 911, 910, 905, 907, 907, 912, 918, 920, 927, 935, 941, 947, 950, 951, 952, 952, 952, 952, 952, 931, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 925, 929, 944, 952, 952, 952, 948, 933, 927, 921, 923, 928, 931, 936, 943, 948, 955, 957, 952, 954, 962, 978, 1006, 1024, 1039, 1066, 1095, 1141, 1193, 1231, 1271, 1309, 1339, 1382, 1424, 1454, 1502, 1534, 1559, 1580, 1577, 1567, 1566, 1563, 1570, 1571, 1550, 1529, 1510, 1495, 1500, 1500, 1492, 1487, 1469, 1451, 1435, 1402, 1370, 1344, 1311, 1283, 1232, 1142, 1047, 954, 871, 801, 720, 630, 544, 463, 398, 348, 308, 279, 260, 242, 180, 84, -21, -115, -193, -258, -337, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -357, -260, -165, -42, 86, 187, 244, 265, 291, 330, 381, 441, 509, 574, 638, 701, 758, 825, 900, 968, 1027, 1051, 1042, 1030, 1015, 1009, 1011, 994, 973, 956, 932, 923, 919, 911, 917, 925, 928, 934, 923, 906, 903, 880, 876, 881, 864, 845, 834, 824, 847, 871, 869, 872, 861, 848, 844, 830, 818, 821, 820, 829, 840, 836, 841, 856, 872, 899, 914, 913, 913, 911, 913, 922, 925, 927, 932, 936, 942, 947, 950, 952, 952, 952, 952, 952, 952, 933, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 920, 927, 941, 951, 952, 952, 952, 951, 942, 934, 942, 944, 941, 945, 945, 952, 960, 961, 962, 965, 970, 992, 1014, 1029, 1051, 1071, 1104, 1158, 1207, 1250, 1289, 1316, 1362, 1423, 1455, 1488, 1514, 1530, 1551, 1558, 1549, 1545, 1535, 1532, 1539, 1529, 1512, 1494, 1472, 1474, 1487, 1492, 1498, 1490, 1470, 1461, 1443, 1418, 1396, 1361, 1327, 1297, 1239, 1159, 1072, 982, 910, 838, 751, 660, 566, 483, 418, 365, 321, 287, 263, 246, 189, 96, -5, -98, -180, -249, -333, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -366, -267, -169, -46, 79, 179, 239, 262, 288, 329, 383, 446, 509, 572, 638, 702, 770, 847, 918, 988, 1040, 1053, 1048, 1030, 1014, 1017, 1013, 996, 977, 949, 930, 929, 924, 923, 925, 918, 918, 914, 896, 885, 874, 861, 855, 833, 805, 788, 769, 776, 816, 829, 835, 833, 819, 818, 819, 814, 818, 815, 813, 822, 823, 824, 835, 845, 868, 896, 907, 914, 915, 913, 922, 930, 933, 936, 936, 938, 944, 947, 950, 952, 952, 952, 952, 952, 952, 929, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 928, 936, 951, 952, 952, 952, 952, 951, 952, 956, 960, 968, 969, 961, 967, 966, 966, 971, 973, 984, 1005, 1022, 1045, 1066, 1086, 1130, 1181, 1228, 1285, 1317, 1347, 1399, 1434, 1471, 1504, 1516, 1529, 1539, 1535, 1534, 1526, 1511, 1510, 1505, 1492, 1480, 1457, 1445, 1456, 1469, 1484, 1491, 1475, 1464, 1457, 1443, 1435, 1413, 1375, 1344, 1303, 1247, 1177, 1091, 1011, 941, 860, 773, 679, 582, 503, 437, 380, 333, 293, 265, 248, 194, 106, 9, -85, -172, -246, -334, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -376, -274, -176, -57, 65, 166, 232, 260, 285, 327, 382, 443, 502, 565, 629, 698, 778, 854, 927, 994, 1033, 1051, 1051, 1029, 1023, 1024, 1015, 1003, 977, 945, 935, 932, 933, 940, 931, 920, 915, 900, 889, 878, 857, 849, 840, 808, 785, 757, 739, 766, 787, 800, 811, 802, 796, 802, 805, 817, 822, 812, 811, 811, 810, 821, 829, 841, 868, 887, 903, 914, 912, 918, 929, 935, 941, 942, 939, 941, 945, 948, 951, 952, 952, 952, 952, 952, 952, 925, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 923, 933, 952, 952, 952, 952, 952, 951, 953, 956, 962, 970, 975, 982, 986, 984, 994, 989, 982, 996, 1010, 1032, 1061, 1081, 1114, 1161, 1214, 1286, 1335, 1357, 1385, 1416, 1450, 1491, 1511, 1517, 1523, 1518, 1518, 1520, 1506, 1499, 1492, 1478, 1471, 1456, 1437, 1437, 1443, 1457, 1475, 1471, 1458, 1449, 1438, 1439, 1439, 1415, 1386, 1349, 1306, 1260, 1192, 1113, 1041, 960, 874, 785, 686, 595, 518, 450, 392, 340, 295, 266, 249, 196, 113, 18, -79, -171, -251, -342, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -385, -284, -187, -74, 43, 147, 222, 258, 282, 324, 378, 435, 492, 552, 616, 694, 776, 850, 922, 977, 1014, 1042, 1043, 1033, 1033, 1027, 1022, 1009, 976, 953, 942, 937, 947, 946, 929, 917, 901, 889, 887, 871, 855, 843, 821, 805, 787, 758, 757, 764, 774, 793, 795, 785, 786, 788, 800, 818, 816, 809, 804, 796, 806, 820, 828, 848, 867, 883, 904, 911, 914, 924, 931, 939, 946, 943, 942, 943, 945, 949, 952, 952, 952, 952, 952, 952, 952, 928, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 919, 936, 952, 952, 952, 952, 952, 952, 953, 957, 965, 972, 978, 984, 987, 995, 1005, 1008, 1014, 1014, 1020, 1056, 1086, 1116, 1167, 1213, 1273, 1327, 1359, 1387, 1413, 1436, 1475, 1506, 1514, 1518, 1508, 1498, 1503, 1500, 1496, 1492, 1476, 1465, 1459, 1442, 1436, 1436, 1437, 1452, 1459, 1450, 1442, 1427, 1421, 1430, 1425, 1410, 1385, 1344, 1312, 1270, 1206, 1140, 1062, 972, 883, 786, 689, 604, 526, 458, 397, 340, 294, 265, 247, 196, 115, 19, -83, -180, -262, -353, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -296, -202, -98, 16, 124, 210, 255, 278, 319, 370, 423, 478, 535, 603, 684, 763, 838, 901, 947, 993, 1025, 1038, 1045, 1040, 1034, 1032, 1010, 983, 964, 945, 946, 951, 938, 922, 901, 880, 879, 876, 865, 856, 832, 810, 799, 778, 765, 763, 760, 772, 782, 776, 775, 772, 776, 798, 811, 810, 807, 793, 792, 809, 822, 840, 857, 866, 885, 902, 909, 920, 926, 932, 943, 945, 943, 944, 943, 946, 951, 952, 952, 952, 952, 952, 952, 952, 937, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 919, 938, 950, 952, 952, 952, 952, 953, 954, 960, 967, 974, 982, 984, 987, 996, 1002, 1012, 1022, 1024, 1044, 1078, 1113, 1160, 1206, 1251, 1307, 1351, 1386, 1417, 1435, 1460, 1492, 1507, 1513, 1506, 1485, 1481, 1484, 1487, 1494, 1484, 1467, 1461, 1450, 1444, 1445, 1436, 1438, 1443, 1436, 1431, 1419, 1403, 1407, 1411, 1408, 1401, 1374, 1343, 1322, 1279, 1228, 1164, 1073, 978, 879, 777, 688, 605, 527, 458, 392, 334, 290, 263, 245, 192, 110, 10, -97, -195, -279, -367, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -314, -220, -126, -15, 99, 197, 251, 275, 312, 358, 409, 460, 518, 590, 668, 746, 818, 870, 919, 970, 1010, 1044, 1056, 1046, 1044, 1032, 1009, 990, 964, 947, 947, 938, 924, 906, 877, 865, 868, 866, 866, 851, 823, 806, 789, 776, 773, 763, 759, 766, 763, 763, 764, 761, 776, 796, 806, 813, 804, 791, 800, 814, 833, 855, 860, 867, 884, 895, 911, 923, 926, 935, 942, 944, 946, 945, 944, 949, 951, 953, 953, 952, 952, 952, 952, 952, 940, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 923, 941, 952, 952, 952, 952, 953, 954, 957, 962, 968, 977, 982, 983, 988, 993, 1e3, 1014, 1020, 1031, 1055, 1085, 1133, 1188, 1233, 1284, 1331, 1369, 1409, 1434, 1451, 1477, 1492, 1500, 1502, 1483, 1468, 1466, 1470, 1486, 1494, 1480, 1470, 1458, 1448, 1453, 1448, 1438, 1434, 1421, 1413, 1408, 1393, 1389, 1394, 1394, 1400, 1392, 1367, 1354, 1331, 1294, 1250, 1173, 1074, 970, 860, 764, 679, 596, 521, 449, 380, 325, 284, 260, 240, 184, 97, -9, -121, -216, -301, -384, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -336, -242, -156, -47, 74, 182, 246, 270, 303, 345, 392, 443, 504, 575, 651, 728, 789, 838, 893, 945, 999, 1046, 1057, 1052, 1043, 1022, 1008, 988, 962, 950, 937, 922, 910, 883, 859, 855, 854, 860, 861, 838, 815, 796, 779, 779, 775, 763, 760, 753, 750, 758, 757, 764, 782, 794, 809, 814, 801, 799, 807, 820, 847, 860, 861, 871, 878, 894, 917, 925, 932, 940, 941, 946, 949, 946, 948, 950, 951, 954, 953, 952, 952, 952, 952, 952, 942, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 932, 949, 952, 952, 952, 952, 953, 955, 959, 963, 970, 978, 981, 985, 988, 991, 1003, 1014, 1022, 1039, 1060, 1098, 1156, 1207, 1258, 1306, 1341, 1382, 1421, 1443, 1467, 1481, 1486, 1493, 1484, 1467, 1460, 1456, 1468, 1489, 1489, 1482, 1470, 1452, 1454, 1457, 1448, 1440, 1421, 1400, 1395, 1386, 1380, 1385, 1383, 1389, 1395, 1383, 1372, 1363, 1339, 1310, 1256, 1168, 1065, 947, 838, 748, 664, 585, 508, 432, 366, 313, 277, 258, 233, 169, 74, -39, -151, -239, -326, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -361, -269, -185, -76, 50, 166, 238, 264, 292, 330, 375, 429, 492, 560, 633, 701, 754, 807, 860, 918, 987, 1033, 1051, 1050, 1029, 1014, 1005, 984, 967, 949, 924, 909, 889, 861, 848, 839, 839, 850, 841, 822, 803, 781, 777, 783, 777, 771, 760, 746, 751, 757, 762, 777, 786, 796, 810, 807, 803, 806, 810, 832, 855, 862, 869, 873, 880, 904, 924, 934, 942, 941, 941, 947, 947, 947, 949, 948, 951, 953, 952, 952, 952, 952, 952, 952, 950, 928, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 923, 944, 952, 952, 952, 952, 953, 954, 957, 960, 964, 972, 978, 984, 989, 990, 996, 1008, 1016, 1030, 1045, 1066, 1113, 1166, 1220, 1273, 1309, 1345, 1389, 1423, 1456, 1479, 1482, 1486, 1483, 1469, 1462, 1455, 1453, 1472, 1482, 1483, 1480, 1461, 1452, 1457, 1455, 1452, 1437, 1407, 1390, 1382, 1376, 1383, 1383, 1380, 1387, 1384, 1380, 1378, 1365, 1347, 1315, 1248, 1157, 1044, 922, 820, 730, 648, 570, 488, 412, 349, 302, 271, 255, 222, 148, 43, -75, -183, -266, -351, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -386, -299, -210, -102, 27, 147, 227, 259, 282, 316, 361, 417, 479, 544, 612, 669, 721, 774, 826, 895, 963, 1008, 1035, 1031, 1011, 1005, 995, 983, 970, 940, 914, 894, 866, 849, 836, 822, 827, 828, 817, 806, 784, 771, 778, 782, 784, 780, 760, 752, 758, 764, 781, 791, 791, 801, 804, 802, 809, 809, 817, 841, 855, 868, 877, 876, 893, 917, 934, 949, 950, 942, 944, 944, 945, 948, 945, 945, 948, 949, 951, 952, 951, 952, 952, 952, 952, 945, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 921, 941, 952, 952, 952, 952, 952, 952, 954, 957, 960, 966, 972, 979, 989, 994, 997, 1005, 1011, 1023, 1038, 1049, 1077, 1120, 1168, 1226, 1271, 1303, 1345, 1385, 1426, 1468, 1484, 1488, 1487, 1474, 1468, 1465, 1455, 1461, 1470, 1472, 1478, 1468, 1453, 1453, 1453, 1454, 1453, 1428, 1402, 1387, 1375, 1383, 1391, 1386, 1386, 1382, 1376, 1381, 1377, 1368, 1351, 1305, 1233, 1136, 1015, 901, 802, 712, 632, 550, 465, 392, 333, 292, 266, 250, 206, 120, 6, -114, -212, -294, -374, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -327, -230, -126, 3, 124, 211, 253, 272, 303, 348, 403, 463, 526, 583, 636, 690, 741, 801, 871, 931, 981, 1005, 1e3, 994, 987, 980, 979, 959, 926, 901, 871, 852, 843, 825, 817, 816, 806, 801, 789, 770, 770, 775, 781, 790, 778, 762, 761, 765, 782, 803, 805, 806, 807, 803, 811, 816, 816, 830, 842, 853, 870, 875, 883, 904, 924, 946, 959, 953, 948, 945, 943, 947, 946, 942, 942, 942, 945, 949, 950, 951, 952, 952, 953, 952, 952, 940, 920, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 930, 947, 952, 952, 952, 952, 952, 951, 952, 955, 957, 961, 966, 971, 982, 993, 999, 1007, 1012, 1018, 1034, 1045, 1061, 1091, 1124, 1171, 1223, 1258, 1296, 1336, 1376, 1429, 1469, 1485, 1492, 1482, 1473, 1476, 1471, 1470, 1474, 1468, 1470, 1471, 1458, 1453, 1449, 1445, 1451, 1441, 1417, 1398, 1380, 1379, 1395, 1399, 1398, 1393, 1379, 1380, 1384, 1380, 1377, 1346, 1287, 1211, 1104, 987, 881, 782, 696, 613, 525, 443, 373, 320, 284, 262, 243, 186, 88, -33, -149, -236, -320, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -352, -249, -148, -23, 96, 189, 243, 264, 292, 335, 387, 444, 499, 549, 602, 657, 713, 780, 843, 901, 949, 967, 972, 973, 964, 965, 961, 935, 907, 875, 847, 841, 832, 821, 817, 803, 795, 793, 780, 774, 775, 775, 786, 788, 774, 767, 764, 772, 800, 815, 819, 820, 811, 813, 826, 829, 838, 843, 843, 857, 867, 873, 890, 906, 926, 951, 957, 954, 951, 943, 945, 949, 945, 942, 939, 937, 942, 947, 949, 951, 952, 952, 953, 953, 952, 952, 937, 923, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 921, 941, 952, 952, 952, 952, 952, 952, 952, 951, 953, 955, 958, 962, 964, 971, 983, 994, 1006, 1013, 1015, 1026, 1040, 1054, 1077, 1100, 1130, 1176, 1214, 1252, 1292, 1326, 1375, 1428, 1462, 1485, 1487, 1475, 1478, 1480, 1483, 1490, 1481, 1472, 1473, 1465, 1461, 1458, 1446, 1444, 1441, 1423, 1408, 1389, 1374, 1386, 1398, 1405, 1408, 1393, 1383, 1387, 1387, 1392, 1385, 1338, 1273, 1185, 1075, 968, 863, 765, 678, 589, 501, 422, 357, 310, 278, 259, 233, 163, 55, -68, -176, -257, -341, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -373, -268, -170, -54, 62, 160, 227, 258, 282, 321, 370, 421, 467, 514, 567, 622, 688, 753, 811, 868, 908, 930, 948, 950, 950, 952, 938, 915, 884, 846, 830, 826, 820, 820, 808, 791, 790, 786, 783, 789, 784, 786, 793, 785, 779, 773, 768, 786, 809, 820, 830, 822, 815, 827, 837, 849, 860, 853, 852, 860, 865, 881, 896, 906, 929, 945, 949, 952, 944, 940, 945, 945, 944, 941, 934, 935, 940, 944, 949, 951, 951, 953, 953, 953, 953, 952, 952, 944, 924, 918, 918, 918, 918, 918, 918, 918, 918, 918, 918, 921, 944, 952, 952, 952, 952, 952, 953, 953, 952, 952, 953, 955, 960, 962, 965, 974, 985, 999, 1012, 1015, 1019, 1029, 1040, 1062, 1085, 1104, 1136, 1171, 1206, 1251, 1287, 1327, 1381, 1425, 1463, 1485, 1481, 1478, 1482, 1484, 1497, 1497, 1482, 1475, 1467, 1462, 1468, 1460, 1450, 1444, 1428, 1415, 1402, 1382, 1380, 1389, 1396, 1409, 1405, 1389, 1386, 1386, 1392, 1401, 1383, 1334, 1260, 1162, 1061, 959, 853, 757, 661, 567, 481, 406, 346, 304, 274, 257, 222, 140, 25, -95, -196, -274, -358, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -290, -194, -89, 23, 125, 207, 252, 274, 308, 352, 395, 436, 481, 532, 593, 660, 718, 775, 825, 861, 899, 922, 932, 943, 936, 919, 899, 860, 830, 819, 811, 814, 812, 793, 784, 781, 781, 796, 801, 798, 802, 797, 791, 791, 782, 784, 800, 812, 826, 830, 818, 822, 832, 847, 868, 871, 862, 862, 861, 873, 893, 901, 914, 928, 933, 942, 943, 935, 937, 938, 939, 942, 936, 931, 934, 938, 945, 951, 951, 953, 954, 954, 954, 953, 953, 952, 951, 928, 918, 918, 918, 918, 918, 918, 918, 918, 918, 927, 945, 952, 952, 952, 952, 952, 952, 953, 952, 952, 952, 953, 957, 962, 964, 971, 979, 990, 1008, 1018, 1020, 1024, 1027, 1041, 1066, 1083, 1105, 1131, 1156, 1200, 1247, 1288, 1341, 1388, 1431, 1471, 1486, 1487, 1490, 1487, 1494, 1503, 1493, 1480, 1467, 1454, 1462, 1468, 1461, 1456, 1438, 1421, 1414, 1399, 1390, 1391, 1389, 1398, 1404, 1392, 1385, 1380, 1379, 1393, 1394, 1375, 1329, 1246, 1154, 1063, 961, 858, 755, 649, 553, 468, 396, 342, 301, 272, 254, 211, 121, 3, -113, -207, -286, -371, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -314, -220, -127, -20, 88, 183, 243, 266, 296, 332, 369, 408, 451, 502, 566, 628, 684, 736, 778, 824, 871, 901, 926, 935, 921, 908, 880, 844, 822, 805, 801, 807, 795, 782, 775, 771, 788, 809, 814, 819, 814, 803, 805, 802, 796, 803, 805, 813, 824, 819, 817, 825, 834, 860, 880, 878, 876, 869, 869, 889, 902, 910, 919, 917, 921, 930, 927, 927, 929, 927, 933, 935, 931, 932, 934, 939, 949, 953, 954, 955, 954, 954, 955, 954, 953, 952, 945, 922, 918, 918, 918, 918, 918, 919, 927, 936, 947, 952, 952, 952, 952, 952, 952, 952, 952, 952, 952, 953, 952, 954, 960, 964, 971, 979, 986, 1001, 1016, 1023, 1027, 1024, 1024, 1042, 1059, 1078, 1100, 1116, 1147, 1196, 1245, 1302, 1357, 1398, 1445, 1477, 1490, 1500, 1497, 1492, 1499, 1495, 1483, 1470, 1449, 1446, 1459, 1463, 1467, 1457, 1434, 1424, 1415, 1406, 1406, 1397, 1391, 1395, 1388, 1380, 1376, 1367, 1374, 1385, 1380, 1370, 1323, 1244, 1166, 1077, 978, 874, 757, 645, 546, 461, 395, 342, 301, 271, 252, 203, 107, -10, -121, -213, -294, -383, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -341, -247, -165, -62, 52, 158, 231, 260, 283, 313, 347, 383, 426, 480, 541, 598, 654, 698, 741, 797, 847, 890, 920, 919, 908, 889, 858, 833, 811, 793, 794, 792, 782, 777, 768, 775, 803, 821, 834, 836, 820, 814, 813, 808, 812, 809, 802, 810, 811, 811, 821, 828, 847, 875, 887, 893, 888, 876, 884, 899, 908, 917, 911, 901, 906, 909, 913, 921, 918, 921, 929, 930, 933, 936, 936, 945, 952, 955, 957, 955, 954, 955, 954, 953, 952, 951, 938, 918, 917, 918, 918, 918, 918, 924, 951, 952, 952, 952, 952, 953, 953, 953, 952, 951, 951, 952, 953, 954, 954, 958, 963, 970, 980, 987, 997, 1011, 1019, 1027, 1027, 1019, 1023, 1036, 1051, 1074, 1090, 1107, 1146, 1194, 1255, 1321, 1369, 1412, 1452, 1476, 1497, 1505, 1498, 1497, 1491, 1479, 1471, 1452, 1438, 1445, 1454, 1467, 1473, 1454, 1437, 1426, 1415, 1418, 1414, 1398, 1390, 1379, 1369, 1370, 1363, 1361, 1371, 1373, 1373, 1365, 1322, 1260, 1189, 1101, 1007, 891, 764, 648, 546, 464, 400, 346, 303, 271, 251, 198, 101, -13, -122, -214, -301, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -369, -280, -198, -99, 19, 133, 217, 255, 273, 298, 329, 365, 409, 463, 518, 575, 623, 664, 714, 771, 827, 880, 902, 900, 891, 865, 843, 827, 802, 791, 788, 779, 779, 773, 770, 789, 812, 832, 848, 838, 823, 818, 812, 817, 821, 808, 804, 803, 802, 816, 828, 840, 866, 884, 897, 905, 893, 887, 895, 901, 912, 913, 895, 889, 888, 893, 909, 915, 915, 922, 924, 930, 938, 938, 942, 949, 953, 957, 958, 954, 953, 953, 953, 953, 951, 950, 939, 916, 917, 918, 917, 918, 918, 924, 953, 953, 953, 953, 953, 953, 953, 952, 951, 951, 951, 953, 955, 956, 958, 962, 967, 979, 989, 996, 1007, 1015, 1021, 1029, 1024, 1019, 1023, 1028, 1048, 1069, 1081, 1107, 1145, 1197, 1269, 1330, 1376, 1420, 1447, 1473, 1499, 1503, 1502, 1495, 1476, 1467, 1456, 1438, 1437, 1442, 1452, 1470, 1467, 1452, 1439, 1423, 1421, 1427, 1415, 1401, 1383, 1362, 1360, 1360, 1357, 1364, 1365, 1365, 1369, 1355, 1329, 1283, 1214, 1135, 1035, 907, 777, 656, 554, 476, 410, 353, 306, 271, 250, 197, 103, -8, -118, -214, -307, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -313, -225, -129, -9, 110, 200, 247, 265, 286, 316, 353, 398, 448, 500, 551, 592, 636, 688, 745, 810, 860, 878, 882, 868, 848, 840, 823, 806, 796, 780, 774, 775, 768, 777, 794, 811, 836, 843, 831, 824, 815, 816, 829, 825, 816, 808, 798, 807, 826, 838, 860, 877, 887, 903, 904, 896, 898, 898, 903, 913, 902, 889, 881, 877, 892, 909, 913, 919, 919, 920, 932, 939, 942, 947, 948, 952, 957, 955, 954, 953, 951, 953, 953, 951, 950, 939, 916, 917, 917, 918, 918, 918, 923, 954, 954, 954, 953, 953, 953, 953, 953, 952, 952, 952, 955, 958, 960, 963, 965, 973, 986, 996, 1007, 1015, 1018, 1027, 1030, 1025, 1025, 1022, 1027, 1046, 1058, 1076, 1105, 1139, 1201, 1271, 1328, 1380, 1414, 1439, 1473, 1495, 1505, 1507, 1487, 1465, 1454, 1438, 1432, 1433, 1434, 1449, 1461, 1456, 1450, 1435, 1425, 1432, 1431, 1422, 1406, 1376, 1358, 1357, 1355, 1362, 1365, 1356, 1358, 1355, 1345, 1340, 1303, 1244, 1170, 1059, 930, 797, 672, 573, 494, 423, 362, 310, 272, 251, 201, 111, 2, -111, -214, -313, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -343, -247, -153, -33, 86, 180, 236, 259, 278, 307, 346, 390, 436, 483, 525, 566, 612, 662, 723, 788, 830, 854, 858, 846, 844, 840, 828, 819, 797, 777, 774, 768, 769, 781, 788, 807, 825, 825, 823, 817, 812, 826, 835, 833, 829, 812, 806, 822, 838, 858, 877, 880, 890, 899, 897, 902, 901, 898, 907, 906, 896, 890, 878, 881, 901, 912, 921, 923, 915, 921, 930, 936, 944, 945, 944, 949, 951, 952, 954, 951, 952, 954, 953, 953, 951, 943, 925, 917, 917, 918, 918, 918, 920, 947, 955, 955, 954, 954, 955, 955, 956, 955, 954, 956, 958, 961, 965, 966, 969, 979, 990, 1004, 1017, 1019, 1025, 1031, 1032, 1036, 1032, 1025, 1031, 1038, 1049, 1073, 1096, 1136, 1199, 1260, 1321, 1369, 1398, 1432, 1467, 1490, 1510, 1504, 1479, 1459, 1438, 1427, 1429, 1425, 1428, 1440, 1441, 1445, 1443, 1431, 1434, 1440, 1437, 1433, 1408, 1378, 1365, 1358, 1362, 1371, 1361, 1352, 1348, 1339, 1343, 1343, 1319, 1276, 1195, 1082, 956, 820, 698, 601, 515, 439, 371, 313, 274, 253, 208, 124, 15, -105, -214, -319, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -367, -267, -172, -55, 62, 158, 223, 255, 272, 301, 340, 382, 425, 466, 504, 547, 592, 642, 704, 757, 797, 824, 827, 830, 839, 837, 838, 826, 798, 782, 771, 767, 778, 781, 784, 798, 802, 806, 810, 804, 812, 827, 834, 842, 835, 820, 825, 839, 858, 884, 889, 888, 893, 892, 898, 905, 899, 900, 900, 893, 894, 887, 881, 895, 909, 923, 935, 927, 921, 925, 928, 938, 944, 938, 938, 940, 941, 949, 950, 950, 953, 954, 955, 957, 953, 952, 942, 921, 920, 920, 918, 919, 919, 929, 956, 956, 956, 957, 957, 959, 961, 960, 961, 963, 964, 969, 972, 971, 976, 983, 994, 1011, 1019, 1022, 1028, 1030, 1039, 1046, 1039, 1036, 1034, 1034, 1051, 1070, 1093, 1138, 1188, 1244, 1304, 1343, 1378, 1417, 1448, 1482, 1502, 1492, 1473, 1448, 1427, 1428, 1427, 1423, 1427, 1424, 1426, 1435, 1432, 1433, 1440, 1439, 1443, 1435, 1407, 1388, 1373, 1367, 1379, 1378, 1365, 1355, 1339, 1336, 1346, 1344, 1338, 1296, 1210, 1103, 977, 845, 731, 628, 536, 454, 378, 317, 276, 256, 218, 138, 27, -99, -215, -322, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -385, -284, -188, -78, 36, 134, 208, 250, 268, 297, 335, 374, 413, 448, 488, 532, 578, 631, 683, 727, 769, 790, 801, 818, 828, 835, 840, 820, 797, 780, 766, 773, 782, 780, 784, 783, 782, 793, 796, 799, 813, 821, 833, 841, 832, 830, 839, 853, 882, 901, 900, 900, 894, 894, 907, 908, 905, 902, 889, 886, 889, 884, 892, 905, 916, 936, 941, 934, 933, 929, 933, 944, 940, 934, 930, 926, 933, 941, 944, 949, 951, 953, 958, 959, 957, 957, 954, 936, 925, 922, 921, 920, 919, 921, 953, 957, 958, 959, 959, 964, 966, 968, 971, 971, 974, 980, 980, 982, 985, 989, 1002, 1015, 1019, 1025, 1025, 1029, 1044, 1048, 1046, 1043, 1032, 1036, 1053, 1070, 1102, 1139, 1177, 1231, 1278, 1315, 1358, 1391, 1426, 1463, 1476, 1472, 1458, 1431, 1423, 1427, 1426, 1430, 1424, 1414, 1421, 1427, 1431, 1441, 1439, 1439, 1441, 1425, 1408, 1393, 1377, 1382, 1390, 1384, 1376, 1358, 1342, 1348, 1354, 1357, 1357, 1307, 1224, 1118, 993, 873, 759, 651, 555, 464, 383, 321, 280, 258, 227, 152, 38, -95, -215, -322, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -301, -205, -103, 7, 108, 192, 244, 266, 293, 328, 364, 398, 432, 474, 518, 568, 619, 661, 704, 740, 763, 789, 808, 822, 838, 832, 813, 793, 769, 762, 773, 776, 778, 775, 764, 770, 781, 789, 805, 812, 818, 833, 834, 834, 841, 846, 867, 894, 904, 907, 902, 892, 903, 914, 917, 917, 902, 887, 888, 887, 894, 906, 911, 926, 941, 941, 943, 938, 933, 941, 943, 938, 932, 920, 917, 927, 933, 942, 948, 948, 953, 959, 961, 963, 962, 960, 953, 930, 925, 924, 921, 920, 923, 936, 960, 962, 961, 964, 969, 973, 979, 981, 981, 986, 989, 992, 996, 995, 1e3, 1011, 1017, 1024, 1027, 1024, 1034, 1046, 1051, 1054, 1041, 1030, 1038, 1050, 1075, 1108, 1132, 1168, 1211, 1249, 1295, 1334, 1365, 1405, 1433, 1445, 1449, 1432, 1416, 1417, 1419, 1426, 1428, 1414, 1410, 1416, 1423, 1441, 1447, 1442, 1442, 1432, 1419, 1412, 1394, 1387, 1393, 1392, 1391, 1382, 1361, 1357, 1362, 1368, 1379, 1368, 1319, 1239, 1129, 1014, 902, 783, 671, 566, 468, 387, 326, 284, 260, 236, 163, 46, -92, -213, -319, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -321, -224, -131, -26, 81, 175, 238, 263, 287, 319, 351, 381, 417, 458, 504, 556, 599, 638, 678, 711, 748, 783, 804, 827, 837, 826, 811, 785, 761, 760, 762, 765, 768, 753, 747, 757, 769, 793, 811, 814, 824, 830, 832, 843, 847, 854, 876, 890, 899, 903, 892, 893, 906, 916, 929, 925, 905, 897, 894, 899, 916, 922, 925, 936, 938, 943, 947, 937, 938, 941, 937, 936, 926, 913, 916, 922, 932, 945, 947, 948, 954, 958, 964, 968, 965, 964, 954, 928, 928, 926, 922, 923, 925, 931, 965, 966, 967, 971, 976, 985, 991, 991, 994, 996, 998, 1005, 1006, 1006, 1012, 1016, 1023, 1033, 1031, 1035, 1045, 1051, 1061, 1058, 1039, 1032, 1033, 1046, 1077, 1100, 1121, 1152, 1182, 1225, 1274, 1310, 1348, 1381, 1400, 1419, 1420, 1408, 1407, 1405, 1409, 1420, 1412, 1402, 1402, 1405, 1425, 1447, 1450, 1449, 1441, 1426, 1423, 1415, 1402, 1401, 1396, 1393, 1394, 1379, 1369, 1370, 1373, 1388, 1395, 1375, 1333, 1249, 1144, 1042, 926, 804, 686, 570, 471, 391, 331, 289, 263, 242, 172, 52, -88, -209, -311, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -345, -248, -164, -61, 51, 156, 229, 259, 280, 307, 335, 365, 400, 441, 490, 537, 576, 614, 649, 690, 739, 776, 805, 827, 827, 822, 806, 775, 759, 751, 747, 754, 746, 733, 736, 745, 769, 802, 816, 824, 829, 827, 838, 849, 850, 861, 869, 874, 885, 883, 881, 892, 903, 923, 938, 930, 919, 912, 908, 924, 938, 938, 940, 936, 933, 943, 941, 938, 940, 934, 934, 934, 921, 917, 919, 924, 940, 948, 949, 952, 953, 958, 968, 969, 968, 966, 939, 928, 929, 926, 926, 927, 928, 936, 967, 973, 977, 979, 986, 997, 1001, 1003, 1004, 1001, 1007, 1015, 1016, 1021, 1022, 1023, 1035, 1041, 1044, 1053, 1055, 1063, 1070, 1057, 1042, 1031, 1025, 1046, 1070, 1087, 1110, 1128, 1157, 1207, 1252, 1294, 1333, 1353, 1373, 1390, 1389, 1392, 1392, 1389, 1398, 1400, 1392, 1390, 1388, 1399, 1429, 1447, 1456, 1454, 1435, 1428, 1427, 1418, 1416, 1407, 1393, 1392, 1385, 1377, 1380, 1379, 1389, 1407, 1404, 1387, 1344, 1258, 1166, 1064, 945, 821, 690, 569, 472, 394, 336, 295, 266, 246, 179, 58, -81, -201, -299, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -375, -283, -199, -100, 17, 131, 215, 254, 271, 293, 318, 348, 382, 424, 472, 513, 552, 587, 623, 674, 725, 767, 800, 809, 807, 805, 786, 769, 756, 739, 738, 739, 729, 728, 732, 746, 783, 811, 825, 834, 826, 826, 839, 844, 851, 855, 849, 855, 862, 864, 877, 889, 906, 932, 942, 939, 935, 924, 928, 945, 950, 951, 943, 927, 930, 936, 937, 944, 939, 933, 937, 932, 928, 929, 925, 934, 947, 950, 954, 952, 950, 959, 966, 969, 970, 962, 931, 929, 929, 931, 933, 931, 935, 942, 966, 983, 985, 987, 998, 1006, 1010, 1014, 1010, 1010, 1018, 1024, 1031, 1035, 1031, 1036, 1045, 1051, 1063, 1067, 1066, 1074, 1069, 1057, 1045, 1027, 1027, 1045, 1060, 1080, 1096, 1107, 1143, 1189, 1235, 1282, 1308, 1323, 1343, 1352, 1362, 1374, 1371, 1375, 1381, 1376, 1378, 1378, 1379, 1403, 1429, 1447, 1459, 1447, 1431, 1427, 1421, 1422, 1420, 1401, 1389, 1383, 1376, 1384, 1390, 1394, 1412, 1420, 1414, 1400, 1347, 1268, 1180, 1072, 954, 822, 683, 566, 471, 398, 343, 299, 269, 249, 184, 66, -70, -189, -285, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -325, -234, -140, -22, 98, 191, 243, 261, 278, 301, 329, 363, 405, 446, 485, 521, 553, 595, 649, 700, 748, 773, 775, 777, 771, 763, 760, 746, 736, 736, 727, 727, 731, 735, 761, 794, 816, 834, 832, 821, 826, 832, 840, 848, 838, 831, 835, 838, 855, 875, 888, 913, 933, 941, 948, 941, 935, 946, 953, 957, 956, 935, 923, 926, 930, 944, 949, 940, 940, 938, 936, 942, 939, 938, 947, 950, 954, 957, 950, 952, 960, 965, 972, 971, 955, 931, 929, 932, 939, 938, 938, 942, 945, 971, 992, 992, 999, 1007, 1013, 1021, 1022, 1018, 1022, 1027, 1036, 1047, 1044, 1041, 1046, 1049, 1064, 1077, 1076, 1079, 1077, 1067, 1063, 1047, 1032, 1036, 1042, 1055, 1073, 1078, 1095, 1129, 1169, 1220, 1261, 1278, 1296, 1307, 1320, 1344, 1354, 1357, 1364, 1361, 1363, 1369, 1368, 1381, 1404, 1422, 1444, 1448, 1433, 1425, 1417, 1416, 1424, 1414, 1397, 1385, 1372, 1378, 1394, 1401, 1415, 1426, 1423, 1420, 1398, 1342, 1270, 1175, 1066, 946, 806, 672, 560, 469, 402, 348, 303, 270, 250, 188, 75, -55, -174, -271, -379, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -369, -274, -182, -67, 53, 153, 219, 252, 265, 284, 310, 342, 378, 413, 448, 479, 514, 560, 610, 665, 709, 727, 733, 735, 732, 740, 741, 730, 726, 716, 713, 723, 729, 745, 774, 796, 821, 834, 825, 823, 825, 828, 842, 840, 825, 819, 813, 824, 850, 868, 888, 910, 921, 937, 947, 943, 949, 955, 957, 964, 951, 931, 924, 921, 933, 951, 950, 946, 942, 935, 945, 952, 950, 955, 954, 954, 962, 959, 956, 960, 962, 969, 976, 970, 954, 930, 929, 938, 944, 943, 946, 945, 949, 981, 1e3, 1005, 1013, 1016, 1024, 1032, 1029, 1030, 1032, 1034, 1047, 1053, 1049, 1049, 1046, 1055, 1076, 1085, 1090, 1090, 1078, 1076, 1071, 1055, 1047, 1041, 1037, 1049, 1054, 1060, 1081, 1107, 1150, 1201, 1231, 1253, 1268, 1277, 1303, 1329, 1341, 1352, 1349, 1343, 1352, 1356, 1363, 1381, 1392, 1411, 1429, 1426, 1422, 1416, 1409, 1419, 1422, 1411, 1398, 1378, 1369, 1385, 1398, 1414, 1427, 1421, 1417, 1409, 1379, 1330, 1254, 1155, 1048, 920, 782, 658, 551, 468, 405, 350, 304, 271, 251, 192, 86, -38, -159, -259, -372, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -321, -222, -120, -6, 96, 176, 229, 256, 269, 291, 318, 345, 374, 403, 432, 469, 512, 560, 613, 648, 668, 679, 681, 692, 707, 709, 706, 694, 679, 683, 693, 707, 734, 756, 780, 805, 811, 812, 816, 815, 828, 839, 830, 820, 806, 800, 820, 843, 863, 886, 895, 907, 927, 936, 947, 957, 956, 963, 962, 946, 936, 925, 924, 943, 952, 952, 949, 936, 937, 951, 958, 965, 967, 959, 964, 968, 967, 971, 970, 970, 979, 978, 973, 954, 928, 932, 942, 945, 949, 949, 947, 957, 986, 1011, 1023, 1026, 1029, 1038, 1040, 1041, 1043, 1038, 1043, 1051, 1050, 1051, 1047, 1044, 1062, 1081, 1094, 1105, 1096, 1087, 1088, 1080, 1073, 1062, 1041, 1034, 1032, 1029, 1042, 1059, 1084, 1130, 1170, 1202, 1229, 1241, 1262, 1295, 1319, 1339, 1345, 1332, 1332, 1336, 1343, 1361, 1370, 1377, 1395, 1402, 1406, 1412, 1406, 1411, 1423, 1420, 1416, 1400, 1377, 1378, 1389, 1403, 1421, 1417, 1404, 1397, 1379, 1349, 1299, 1217, 1121, 1008, 878, 754, 638, 540, 465, 402, 347, 302, 269, 250, 194, 96, -24, -146, -251, -368, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -368, -266, -177, -77, 23, 111, 185, 235, 258, 273, 292, 312, 334, 357, 385, 419, 457, 501, 542, 571, 594, 606, 618, 641, 656, 664, 661, 643, 633, 637, 646, 670, 691, 706, 727, 741, 749, 762, 767, 776, 794, 797, 796, 789, 777, 788, 815, 841, 868, 879, 880, 896, 910, 927, 948, 951, 953, 957, 948, 943, 938, 928, 937, 950, 955, 960, 950, 938, 946, 955, 967, 977, 969, 964, 968, 969, 979, 984, 980, 984, 986, 983, 984, 955, 935, 940, 944, 950, 954, 949, 951, 962, 986, 1026, 1036, 1037, 1044, 1048, 1051, 1059, 1055, 1050, 1053, 1049, 1049, 1049, 1040, 1046, 1062, 1079, 1101, 1107, 1098, 1098, 1094, 1093, 1094, 1071, 1046, 1029, 1011, 1013, 1024, 1035, 1064, 1100, 1132, 1172, 1197, 1217, 1251, 1282, 1312, 1336, 1332, 1323, 1321, 1321, 1339, 1355, 1358, 1365, 1369, 1374, 1390, 1396, 1401, 1415, 1418, 1421, 1419, 1399, 1388, 1389, 1394, 1411, 1415, 1398, 1382, 1361, 1331, 1301, 1242, 1161, 1063, 944, 826, 714, 610, 526, 455, 392, 339, 295, 266, 248, 194, 100, -17, -141, -249, -367, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -324, -233, -153, -63, 30, 118, 192, 239, 258, 269, 282, 297, 315, 340, 368, 401, 435, 463, 490, 510, 526, 548, 570, 586, 598, 590, 577, 573, 575, 591, 614, 626, 637, 647, 654, 671, 686, 697, 715, 726, 732, 739, 735, 740, 766, 797, 838, 870, 874, 878, 887, 900, 927, 942, 943, 945, 937, 932, 937, 932, 935, 946, 952, 963, 966, 955, 954, 958, 965, 983, 983, 972, 968, 963, 970, 986, 989, 991, 993, 989, 993, 994, 965, 953, 952, 953, 961, 959, 954, 958, 964, 992, 1036, 1042, 1048, 1052, 1052, 1065, 1072, 1069, 1068, 1060, 1053, 1055, 1048, 1044, 1052, 1059, 1079, 1098, 1098, 1098, 1096, 1094, 1104, 1100, 1075, 1049, 1017, 998, 1003, 1007, 1022, 1046, 1066, 1101, 1137, 1163, 1198, 1232, 1263, 1301, 1317, 1314, 1312, 1305, 1313, 1335, 1344, 1350, 1351, 1346, 1358, 1376, 1386, 1403, 1410, 1411, 1419, 1412, 1401, 1399, 1393, 1399, 1409, 1397, 1378, 1346, 1303, 1272, 1231, 1167, 1087, 980, 865, 761, 661, 575, 501, 433, 374, 325, 286, 262, 243, 188, 97, -20, -145, -253, -370, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -385, -301, -225, -151, -61, 34, 122, 190, 231, 252, 260, 268, 281, 299, 321, 345, 367, 388, 410, 428, 449, 471, 489, 506, 511, 504, 499, 496, 502, 521, 536, 545, 553, 554, 566, 586, 604, 625, 641, 648, 660, 669, 678, 703, 733, 774, 823, 853, 870, 879, 881, 902, 928, 937, 941, 933, 919, 923, 926, 930, 942, 945, 952, 965, 964, 965, 970, 970, 984, 995, 989, 982, 970, 963, 977, 988, 994, 999, 992, 992, 1e3, 1001, 986, 971, 965, 969, 972, 967, 968, 967, 973, 1008, 1041, 1049, 1055, 1052, 1059, 1074, 1080, 1085, 1080, 1065, 1062, 1058, 1053, 1058, 1058, 1064, 1082, 1089, 1093, 1096, 1089, 1096, 1105, 1094, 1075, 1039, 1e3, 989, 988, 995, 1014, 1023, 1040, 1073, 1102, 1140, 1180, 1209, 1245, 1275, 1286, 1293, 1289, 1285, 1302, 1318, 1329, 1337, 1329, 1329, 1348, 1365, 1389, 1406, 1405, 1409, 1410, 1403, 1403, 1395, 1387, 1390, 1377, 1353, 1319, 1268, 1225, 1190, 1141, 1079, 991, 882, 781, 686, 602, 532, 463, 401, 349, 305, 275, 257, 233, 174, 81, -37, -160, -265, -377, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -378, -303, -228, -153, -62, 28, 104, 160, 200, 229, 249, 258, 268, 281, 295, 308, 323, 339, 356, 377, 394, 409, 420, 420, 418, 415, 415, 425, 438, 448, 457, 459, 464, 481, 502, 528, 552, 564, 576, 590, 604, 630, 663, 698, 748, 792, 826, 858, 871, 881, 908, 926, 939, 940, 922, 915, 919, 923, 939, 945, 942, 951, 956, 962, 975, 977, 984, 998, 999, 997, 989, 972, 974, 985, 993, 1005, 1001, 992, 996, 1001, 1008, 1003, 982, 979, 982, 978, 982, 984, 980, 991, 1022, 1048, 1061, 1059, 1057, 1069, 1078, 1089, 1096, 1082, 1070, 1065, 1059, 1066, 1070, 1066, 1074, 1080, 1084, 1094, 1092, 1090, 1098, 1095, 1085, 1063, 1019, 987, 973, 970, 985, 996, 999, 1018, 1042, 1077, 1125, 1160, 1192, 1224, 1241, 1255, 1263, 1258, 1265, 1278, 1289, 1305, 1306, 1299, 1311, 1328, 1357, 1391, 1400, 1400, 1397, 1383, 1379, 1372, 1353, 1339, 1317, 1285, 1252, 1206, 1157, 1121, 1079, 1032, 970, 878, 781, 691, 609, 542, 480, 418, 364, 318, 285, 264, 251, 215, 148, 51, -68, -185, -285, -388, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -387, -311, -232, -160, -83, -13, 45, 95, 141, 184, 220, 244, 256, 261, 267, 275, 285, 298, 313, 325, 335, 339, 339, 339, 340, 344, 352, 359, 367, 372, 376, 387, 405, 429, 458, 480, 494, 509, 525, 550, 587, 623, 666, 712, 752, 799, 837, 862, 890, 910, 929, 945, 937, 923, 920, 918, 932, 946, 943, 942, 942, 944, 962, 976, 983, 997, 1001, 1003, 1006, 994, 985, 989, 992, 1004, 1010, 999, 995, 995, 1001, 1018, 1005, 992, 993, 988, 990, 1e3, 1e3, 1003, 1012, 1035, 1062, 1069, 1064, 1068, 1074, 1082, 1098, 1097, 1084, 1075, 1064, 1067, 1080, 1081, 1082, 1083, 1078, 1087, 1093, 1090, 1094, 1090, 1080, 1070, 1038, 1e3, 973, 953, 956, 970, 973, 981, 995, 1017, 1063, 1108, 1143, 1176, 1192, 1203, 1219, 1218, 1215, 1219, 1217, 1226, 1233, 1226, 1230, 1243, 1267, 1309, 1337, 1343, 1338, 1316, 1297, 1290, 1273, 1252, 1224, 1181, 1143, 1103, 1058, 1025, 990, 950, 907, 840, 758, 676, 597, 532, 477, 420, 368, 323, 289, 267, 255, 232, 183, 106, 3, -112, -216, -312, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -322, -249, -194, -141, -92, -44, 8, 62, 114, 157, 190, 214, 232, 246, 255, 261, 267, 273, 277, 279, 280, 281, 284, 288, 293, 298, 303, 307, 314, 326, 344, 368, 393, 414, 432, 448, 469, 505, 544, 587, 633, 672, 718, 771, 817, 864, 900, 916, 938, 946, 937, 931, 922, 923, 940, 944, 940, 936, 927, 938, 962, 978, 996, 1005, 1003, 1011, 1010, 1002, 1003, 998, 999, 1010, 1004, 997, 994, 990, 1007, 1022, 1007, 1008, 1005, 999, 1010, 1019, 1024, 1032, 1030, 1053, 1072, 1070, 1072, 1076, 1075, 1089, 1100, 1096, 1091, 1079, 1072, 1086, 1094, 1098, 1099, 1084, 1079, 1086, 1086, 1090, 1087, 1071, 1061, 1041, 1011, 986, 959, 942, 949, 953, 957, 966, 973, 1002, 1048, 1087, 1124, 1145, 1146, 1153, 1152, 1146, 1147, 1138, 1131, 1131, 1123, 1121, 1129, 1141, 1173, 1208, 1225, 1227, 1207, 1178, 1162, 1147, 1128, 1104, 1059, 1010, 970, 930, 901, 877, 845, 811, 764, 701, 634, 566, 505, 454, 406, 360, 319, 287, 266, 255, 235, 193, 130, 43, -60, -165, -251, -344, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -356, -301, -255, -219, -182, -137, -88, -40, 2, 36, 68, 101, 137, 174, 204, 225, 236, 242, 245, 248, 252, 255, 257, 259, 261, 263, 267, 273, 283, 298, 318, 338, 358, 377, 397, 426, 465, 509, 557, 598, 637, 690, 745, 806, 868, 903, 924, 941, 940, 940, 934, 924, 933, 941, 940, 939, 926, 921, 940, 961, 986, 1006, 1005, 1006, 1011, 1008, 1013, 1011, 1002, 1005, 1003, 998, 998, 992, 997, 1019, 1027, 1028, 1025, 1017, 1020, 1030, 1038, 1052, 1051, 1042, 1065, 1072, 1073, 1082, 1080, 1085, 1098, 1100, 1104, 1102, 1089, 1093, 1103, 1108, 1114, 1101, 1081, 1076, 1073, 1077, 1083, 1068, 1052, 1036, 1010, 994, 976, 952, 944, 940, 938, 946, 946, 955, 988, 1023, 1061, 1090, 1088, 1082, 1076, 1067, 1070, 1064, 1047, 1034, 1017, 1004, 1006, 1010, 1025, 1052, 1068, 1076, 1067, 1038, 1014, 996, 977, 959, 923, 873, 828, 787, 758, 742, 720, 694, 660, 613, 563, 511, 460, 417, 377, 340, 306, 279, 262, 251, 226, 184, 127, 53, -37, -134, -219, -298, -380, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -382, -345, -303, -261, -226, -198, -172, -148, -121, -87, -45, 1, 43, 75, 96, 110, 123, 138, 156, 175, 190, 203, 213, 225, 239, 252, 259, 268, 281, 297, 315, 334, 359, 393, 433, 481, 527, 565, 609, 660, 722, 797, 858, 899, 926, 930, 936, 943, 936, 936, 942, 940, 943, 936, 921, 925, 939, 962, 992, 1001, 999, 1002, 999, 1008, 1019, 1014, 1011, 1006, 998, 1002, 1002, 1001, 1016, 1032, 1044, 1054, 1035, 1032, 1038, 1043, 1059, 1071, 1062, 1056, 1065, 1074, 1086, 1093, 1094, 1103, 1105, 1109, 1117, 1109, 1106, 1110, 1110, 1117, 1114, 1091, 1075, 1063, 1058, 1070, 1067, 1051, 1035, 1009, 992, 985, 967, 955, 944, 927, 926, 926, 924, 939, 959, 986, 1018, 1026, 1017, 1007, 991, 988, 990, 975, 955, 928, 898, 886, 883, 886, 900, 909, 911, 908, 887, 863, 843, 822, 805, 779, 737, 691, 648, 615, 597, 584, 566, 543, 509, 472, 436, 401, 369, 340, 312, 288, 268, 256, 237, 202, 155, 100, 34, -44, -129, -206, -275, -352, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -368, -344, -324, -304, -278, -248, -217, -183, -150, -124, -104, -86, -65, -40, -12, 15, 37, 56, 77, 106, 145, 189, 228, 251, 259, 269, 284, 303, 331, 365, 407, 454, 496, 536, 580, 631, 702, 778, 837, 885, 909, 916, 933, 940, 944, 952, 947, 947, 948, 934, 928, 931, 939, 965, 985, 987, 990, 985, 988, 1008, 1017, 1020, 1019, 1006, 1004, 1012, 1015, 1027, 1039, 1048, 1069, 1067, 1044, 1048, 1048, 1056, 1075, 1077, 1072, 1065, 1060, 1087, 1103, 1110, 1120, 1121, 1116, 1123, 1124, 1120, 1122, 1115, 1111, 1112, 1096, 1077, 1061, 1044, 1049, 1057, 1051, 1041, 1017, 991, 986, 978, 968, 959, 935, 917, 908, 895, 894, 903, 911, 935, 951, 949, 943, 926, 914, 916, 908, 889, 860, 817, 786, 771, 763, 766, 767, 760, 752, 736, 715, 698, 678, 659, 638, 605, 565, 526, 490, 468, 455, 442, 428, 407, 381, 357, 335, 316, 299, 283, 268, 257, 240, 204, 155, 102, 47, -12, -79, -150, -215, -276, -344, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -372, -340, -312, -289, -269, -248, -226, -202, -176, -153, -132, -111, -82, -41, 16, 82, 147, 200, 236, 255, 264, 281, 308, 342, 383, 425, 466, 509, 552, 609, 682, 750, 813, 857, 878, 903, 923, 936, 954, 957, 950, 952, 945, 939, 940, 936, 947, 966, 972, 977, 975, 968, 982, 1001, 1014, 1026, 1018, 1008, 1015, 1023, 1039, 1058, 1063, 1074, 1087, 1082, 1068, 1063, 1060, 1072, 1080, 1080, 1078, 1063, 1061, 1102, 1115, 1133, 1144, 1136, 1134, 1136, 1133, 1138, 1133, 1117, 1109, 1092, 1072, 1057, 1035, 1026, 1033, 1034, 1035, 1025, 999, 988, 984, 979, 979, 960, 929, 903, 873, 855, 854, 849, 855, 866, 867, 867, 861, 847, 846, 842, 828, 805, 763, 717, 686, 664, 655, 650, 636, 619, 600, 578, 563, 548, 531, 513, 487, 454, 422, 391, 369, 355, 344, 334, 322, 307, 293, 281, 272, 265, 259, 252, 232, 195, 142, 83, 26, -28, -80, -135, -191, -242, -301, -359, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -369, -338, -308, -283, -262, -240, -212, -169, -109, -36, 40, 111, 174, 224, 253, 266, 288, 320, 356, 394, 436, 479, 526, 589, 656, 723, 784, 820, 850, 884, 911, 938, 955, 952, 950, 945, 939, 946, 946, 945, 956, 961, 966, 972, 965, 968, 984, 998, 1019, 1026, 1016, 1016, 1021, 1036, 1065, 1080, 1087, 1098, 1099, 1107, 1104, 1080, 1083, 1088, 1084, 1087, 1079, 1063, 1068, 1103, 1125, 1149, 1152, 1146, 1145, 1141, 1147, 1153, 1139, 1122, 1099, 1069, 1053, 1033, 1014, 1011, 1008, 1009, 1014, 1001, 988, 986, 982, 989, 987, 955, 917, 873, 835, 820, 806, 796, 793, 785, 781, 782, 776, 774, 773, 763, 747, 715, 668, 627, 594, 571, 558, 541, 518, 494, 469, 450, 437, 424, 409, 390, 365, 340, 318, 300, 289, 281, 274, 268, 262, 257, 251, 243, 232, 218, 196, 161, 110, 49, -13, -70, -118, -161, -202, -243, -293, -347, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -361, -318, -264, -210, -145, -71, 7, 88, 166, 228, 257, 273, 299, 329, 364, 404, 447, 501, 561, 623, 690, 743, 782, 824, 861, 903, 943, 952, 952, 946, 933, 937, 946, 947, 954, 954, 953, 963, 965, 966, 979, 989, 1008, 1028, 1027, 1025, 1026, 1030, 1057, 1084, 1096, 1107, 1106, 1107, 1123, 1126, 1104, 1106, 1098, 1094, 1093, 1080, 1076, 1077, 1103, 1138, 1153, 1152, 1152, 1143, 1142, 1155, 1154, 1141, 1119, 1080, 1054, 1036, 1015, 1005, 997, 987, 991, 990, 983, 984, 980, 984, 993, 973, 935, 886, 831, 798, 780, 760, 746, 727, 708, 703, 700, 699, 703, 696, 682, 660, 621, 579, 542, 509, 488, 468, 443, 418, 391, 370, 355, 344, 333, 319, 302, 286, 272, 262, 256, 249, 241, 230, 213, 191, 167, 144, 123, 103, 77, 40, -10, -67, -123, -171, -208, -239, -275, -317, -363, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -361, -296, -232, -172, -96, -5, 94, 184, 241, 261, 280, 304, 335, 372, 418, 472, 526, 585, 644, 693, 744, 792, 839, 897, 938, 955, 957, 940, 932, 940, 944, 953, 955, 944, 946, 953, 958, 976, 988, 1e3, 1023, 1034, 1038, 1043, 1040, 1053, 1080, 1097, 1112, 1115, 1106, 1113, 1127, 1137, 1134, 1115, 1104, 1103, 1095, 1091, 1094, 1090, 1121, 1148, 1151, 1154, 1148, 1137, 1143, 1149, 1145, 1134, 1099, 1061, 1038, 1018, 1008, 1003, 986, 979, 978, 974, 980, 982, 980, 987, 975, 942, 898, 837, 785, 755, 729, 712, 690, 659, 639, 630, 627, 633, 631, 619, 600, 568, 531, 496, 462, 434, 411, 387, 362, 338, 317, 302, 292, 284, 276, 266, 258, 247, 228, 203, 177, 151, 123, 89, 52, 15, -16, -40, -59, -79, -107, -144, -186, -225, -262, -299, -334, -367, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -384, -321, -252, -185, -94, 16, 126, 209, 251, 265, 283, 310, 344, 389, 438, 488, 541, 591, 645, 704, 759, 822, 883, 925, 954, 957, 942, 940, 941, 947, 956, 946, 935, 936, 940, 961, 986, 999, 1020, 1036, 1045, 1059, 1062, 1063, 1081, 1094, 1108, 1118, 1108, 1103, 1111, 1122, 1144, 1147, 1116, 1112, 1105, 1100, 1111, 1112, 1111, 1144, 1150, 1150, 1151, 1137, 1132, 1135, 1131, 1131, 1112, 1075, 1046, 1023, 1010, 1013, 1002, 987, 979, 969, 972, 983, 982, 984, 971, 937, 898, 843, 782, 738, 703, 678, 658, 626, 596, 575, 562, 563, 566, 558, 542, 515, 481, 450, 420, 392, 369, 345, 322, 302, 284, 272, 264, 259, 254, 243, 224, 193, 151, 106, 64, 24, -15, -56, -99, -139, -172, -194, -209, -221, -236, -260, -294, -334, -371, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -338, -254, -171, -61, 57, 157, 224, 255, 267, 289, 320, 361, 404, 450, 495, 543, 603, 666, 733, 803, 858, 906, 938, 942, 945, 944, 940, 951, 950, 936, 930, 926, 940, 974, 999, 1022, 1041, 1048, 1063, 1077, 1080, 1089, 1095, 1098, 1109, 1106, 1096, 1097, 1100, 1119, 1147, 1151, 1128, 1117, 1108, 1117, 1129, 1129, 1135, 1146, 1144, 1143, 1134, 1125, 1124, 1116, 1114, 1111, 1087, 1062, 1038, 1018, 1020, 1020, 1008, 997, 978, 966, 976, 981, 983, 971, 934, 891, 842, 782, 732, 689, 652, 626, 596, 562, 535, 512, 501, 501, 496, 484, 463, 433, 405, 380, 356, 335, 315, 295, 278, 265, 257, 247, 233, 215, 191, 156, 110, 55, -1, -52, -97, -138, -178, -217, -253, -290, -319, -340, -354, -368, -387, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -330, -233, -136, -21, 87, 174, 232, 257, 273, 299, 334, 373, 412, 451, 502, 562, 630, 706, 770, 824, 874, 902, 922, 937, 940, 947, 952, 943, 937, 929, 928, 956, 989, 1018, 1046, 1053, 1060, 1077, 1086, 1097, 1104, 1096, 1097, 1096, 1087, 1087, 1087, 1094, 1122, 1143, 1154, 1154, 1118, 1117, 1131, 1138, 1144, 1141, 1127, 1134, 1126, 1116, 1118, 1111, 1101, 1102, 1090, 1074, 1060, 1037, 1029, 1033, 1026, 1019, 1001, 975, 970, 974, 978, 975, 941, 890, 840, 781, 729, 685, 639, 602, 567, 530, 498, 471, 451, 443, 437, 427, 412, 388, 363, 342, 323, 307, 292, 276, 263, 254, 237, 210, 180, 149, 114, 70, 17, -42, -100, -151, -192, -227, -265, -311, -358, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -299, -204, -103, 5, 105, 189, 243, 261, 281, 310, 342, 375, 413, 462, 521, 594, 667, 727, 782, 826, 863, 901, 923, 938, 955, 953, 949, 945, 935, 945, 973, 1003, 1038, 1057, 1059, 1070, 1080, 1093, 1110, 1107, 1097, 1091, 1078, 1077, 1081, 1080, 1096, 1117, 1133, 1151, 1153, 1125, 1124, 1132, 1143, 1149, 1130, 1113, 1116, 1108, 1110, 1112, 1101, 1096, 1087, 1074, 1071, 1058, 1044, 1044, 1038, 1034, 1026, 999, 981, 976, 974, 976, 955, 904, 847, 783, 725, 681, 633, 587, 546, 502, 464, 434, 409, 394, 385, 375, 363, 346, 327, 309, 295, 283, 273, 263, 255, 236, 201, 156, 111, 69, 27, -20, -73, -130, -182, -225, -263, -305, -349, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -369, -268, -182, -83, 24, 128, 210, 252, 267, 288, 313, 341, 377, 422, 482, 552, 617, 677, 729, 774, 827, 876, 910, 941, 955, 959, 965, 956, 954, 969, 986, 1018, 1047, 1055, 1063, 1070, 1079, 1102, 1114, 1108, 1099, 1080, 1069, 1074, 1075, 1083, 1097, 1105, 1122, 1137, 1137, 1134, 1123, 1126, 1142, 1139, 1119, 1105, 1093, 1102, 1111, 1108, 1102, 1092, 1073, 1069, 1068, 1059, 1058, 1052, 1042, 1040, 1024, 1003, 993, 982, 978, 968, 926, 868, 800, 730, 678, 631, 581, 534, 484, 438, 403, 375, 356, 343, 332, 321, 309, 295, 282, 272, 264, 259, 252, 235, 201, 150, 92, 35, -15, -60, -106, -155, -203, -246, -293, -338, -377, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -346, -251, -167, -61, 54, 157, 227, 256, 269, 287, 312, 344, 386, 443, 504, 563, 620, 668, 723, 788, 845, 898, 934, 948, 965, 976, 979, 988, 994, 1007, 1033, 1046, 1054, 1062, 1062, 1079, 1101, 1107, 1107, 1091, 1069, 1067, 1071, 1078, 1092, 1094, 1097, 1111, 1116, 1125, 1131, 1107, 1116, 1125, 1116, 1104, 1084, 1075, 1103, 1109, 1109, 1107, 1087, 1072, 1072, 1070, 1073, 1072, 1056, 1047, 1037, 1019, 1011, 999, 985, 975, 943, 892, 829, 752, 687, 635, 583, 533, 479, 425, 382, 350, 327, 311, 299, 289, 279, 270, 262, 257, 251, 240, 223, 193, 147, 87, 20, -43, -96, -142, -183, -223, -265, -316, -364, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -333, -237, -144, -27, 87, 177, 232, 256, 267, 287, 314, 354, 402, 454, 509, 559, 609, 674, 742, 812, 875, 909, 935, 960, 979, 1006, 1023, 1024, 1036, 1045, 1049, 1060, 1059, 1062, 1080, 1091, 1099, 1097, 1074, 1061, 1062, 1067, 1086, 1095, 1090, 1094, 1097, 1104, 1121, 1119, 1097, 1102, 1096, 1090, 1080, 1059, 1063, 1094, 1100, 1111, 1104, 1086, 1081, 1079, 1085, 1096, 1085, 1068, 1053, 1031, 1022, 1016, 998, 981, 952, 905, 852, 781, 708, 649, 593, 540, 485, 426, 375, 336, 308, 291, 278, 268, 261, 255, 245, 229, 209, 187, 161, 124, 73, 10, -58, -121, -172, -212, -247, -290, -339, -385, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -313, -215, -112, 1, 100, 176, 228, 254, 267, 289, 321, 360, 405, 453, 500, 558, 624, 698, 776, 836, 877, 912, 940, 977, 1021, 1044, 1056, 1057, 1052, 1060, 1065, 1064, 1074, 1081, 1086, 1094, 1082, 1064, 1058, 1055, 1069, 1088, 1088, 1086, 1084, 1081, 1098, 1112, 1107, 1090, 1079, 1069, 1067, 1053, 1044, 1054, 1076, 1092, 1101, 1092, 1087, 1084, 1086, 1105, 1110, 1099, 1083, 1055, 1036, 1032, 1017, 995, 965, 915, 863, 802, 731, 668, 608, 550, 496, 436, 379, 333, 300, 279, 266, 258, 250, 231, 201, 167, 133, 101, 70, 32, -17, -76, -138, -194, -237, -279, -322, -364, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -387, -283, -191, -93, 4, 91, 165, 223, 254, 268, 291, 321, 357, 398, 447, 507, 575, 655, 731, 790, 840, 877, 916, 970, 1017, 1050, 1070, 1064, 1059, 1066, 1068, 1078, 1086, 1083, 1089, 1087, 1072, 1063, 1050, 1047, 1062, 1067, 1065, 1061, 1048, 1052, 1070, 1081, 1078, 1054, 1037, 1032, 1027, 1021, 1026, 1037, 1061, 1077, 1080, 1081, 1084, 1081, 1095, 1112, 1113, 1108, 1085, 1056, 1046, 1032, 1013, 987, 936, 877, 817, 749, 687, 627, 565, 507, 448, 388, 337, 299, 274, 261, 251, 229, 191, 142, 89, 40, 0, -34, -70, -113, -162, -212, -258, -309, -355, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -361, -263, -185, -100, -11, 78, 161, 224, 255, 267, 287, 314, 350, 398, 457, 528, 605, 675, 738, 791, 834, 888, 946, 995, 1037, 1053, 1053, 1061, 1065, 1077, 1095, 1095, 1095, 1094, 1079, 1069, 1054, 1033, 1028, 1024, 1015, 1012, 997, 985, 994, 1005, 1015, 1006, 984, 973, 968, 964, 976, 992, 1011, 1033, 1042, 1050, 1066, 1071, 1079, 1096, 1105, 1111, 1106, 1079, 1057, 1040, 1020, 1003, 962, 899, 834, 764, 699, 643, 582, 521, 460, 399, 345, 303, 274, 259, 243, 208, 153, 86, 16, -45, -94, -132, -165, -199, -235, -281, -334, -381, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -348, -263, -194, -113, -20, 77, 161, 221, 252, 263, 281, 311, 354, 410, 477, 545, 611, 675, 729, 785, 846, 902, 958, 998, 1013, 1029, 1045, 1064, 1095, 1109, 1111, 1112, 1094, 1077, 1063, 1034, 1008, 985, 958, 944, 930, 912, 910, 913, 917, 927, 910, 901, 896, 887, 894, 915, 942, 969, 980, 986, 1007, 1028, 1043, 1066, 1078, 1087, 1096, 1082, 1060, 1041, 1017, 1e3, 974, 918, 851, 777, 705, 648, 592, 533, 473, 410, 354, 309, 277, 259, 240, 195, 128, 46, -39, -112, -168, -208, -238, -271, -312, -359, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -353, -273, -201, -115, -19, 73, 150, 208, 245, 260, 280, 315, 364, 421, 479, 541, 602, 662, 728, 789, 848, 904, 938, 964, 990, 1015, 1056, 1095, 1114, 1124, 1115, 1089, 1069, 1038, 1e3, 961, 911, 871, 847, 824, 817, 815, 810, 810, 809, 805, 804, 795, 790, 804, 828, 867, 886, 892, 909, 938, 964, 998, 1024, 1032, 1045, 1047, 1035, 1024, 1002, 979, 960, 917, 857, 786, 708, 645, 592, 537, 482, 421, 362, 315, 280, 260, 240, 191, 115, 22, -74, -157, -218, -264, -307, -347, -385, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -358, -273, -198, -116, -29, 51, 125, 191, 239, 260, 284, 321, 365, 416, 471, 530, 598, 665, 726, 785, 831, 867, 903, 934, 974, 1025, 1063, 1091, 1101, 1084, 1061, 1031, 988, 944, 883, 817, 770, 732, 712, 711, 702, 687, 682, 682, 689, 689, 680, 685, 694, 731, 769, 785, 799, 826, 856, 895, 936, 957, 966, 973, 969, 970, 963, 943, 926, 894, 844, 785, 711, 642, 587, 534, 482, 427, 369, 320, 284, 261, 241, 192, 112, 13, -92, -184, -251, -315, -366, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -353, -270, -202, -133, -58, 22, 106, 185, 240, 262, 285, 317, 358, 406, 466, 534, 599, 660, 710, 749, 790, 828, 868, 919, 965, 1004, 1035, 1038, 1030, 1008, 967, 924, 868, 793, 726, 668, 625, 610, 603, 589, 569, 563, 567, 577, 575, 576, 581, 590, 641, 670, 689, 716, 743, 776, 822, 857, 876, 882, 878, 880, 888, 883, 873, 851, 810, 762, 702, 636, 579, 526, 476, 426, 372, 323, 286, 262, 243, 194, 114, 11, -99, -198, -275, -352, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -352, -280, -221, -160, -83, 8, 105, 188, 240, 261, 280, 310, 352, 407, 470, 532, 587, 628, 667, 709, 749, 799, 848, 887, 925, 946, 951, 952, 927, 889, 844, 778, 706, 639, 578, 542, 525, 515, 499, 478, 470, 477, 482, 484, 490, 490, 510, 552, 579, 610, 639, 665, 703, 743, 770, 788, 785, 780, 789, 797, 799, 792, 760, 719, 672, 616, 564, 514, 465, 418, 369, 323, 286, 262, 243, 194, 115, 13, -100, -203, -290, -375, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -367, -304, -240, -176, -89, 11, 106, 184, 234, 258, 276, 308, 354, 407, 462, 507, 545, 585, 626, 674, 725, 765, 800, 827, 841, 854, 856, 833, 800, 748, 685, 624, 561, 512, 482, 462, 458, 440, 421, 418, 420, 421, 429, 430, 428, 455, 481, 510, 544, 568, 595, 629, 657, 681, 692, 686, 689, 699, 708, 715, 701, 666, 627, 580, 534, 492, 447, 404, 360, 318, 283, 261, 240, 191, 112, 13, -99, -204, -296, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -323, -247, -175, -87, 7, 94, 170, 227, 257, 276, 309, 351, 393, 430, 466, 502, 545, 595, 639, 674, 702, 718, 734, 750, 751, 736, 702, 652, 602, 550, 502, 468, 441, 427, 426, 405, 397, 396, 393, 397, 402, 400, 404, 423, 439, 467, 491, 511, 534, 554, 573, 589, 592, 592, 599, 609, 624, 627, 607, 576, 536, 496, 461, 424, 385, 346, 308, 278, 259, 235, 181, 103, 6, -102, -205, -300, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -326, -247, -178, -99, -13, 75, 159, 224, 257, 275, 303, 332, 362, 393, 426, 468, 510, 547, 576, 594, 608, 626, 640, 647, 636, 604, 566, 530, 493, 464, 441, 421, 415, 408, 396, 395, 391, 390, 395, 396, 396, 405, 411, 424, 442, 456, 469, 479, 485, 494, 497, 498, 503, 511, 524, 536, 533, 516, 487, 453, 423, 394, 362, 330, 297, 271, 255, 224, 164, 85, -8, -110, -208, -303, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -329, -256, -196, -123, -33, 65, 157, 222, 254, 268, 285, 307, 331, 360, 394, 426, 455, 475, 488, 504, 521, 536, 545, 536, 513, 490, 467, 449, 437, 423, 415, 411, 401, 400, 399, 395, 397, 399, 401, 405, 410, 413, 420, 426, 431, 433, 429, 425, 420, 415, 416, 421, 429, 442, 448, 443, 429, 405, 381, 358, 335, 310, 285, 264, 248, 206, 139, 57, -33, -127, -217, -310, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -349, -281, -216, -139, -41, 60, 146, 207, 241, 258, 269, 285, 306, 330, 352, 371, 384, 397, 412, 427, 442, 448, 442, 431, 420, 413, 412, 410, 409, 409, 405, 403, 404, 403, 402, 403, 404, 407, 411, 414, 414, 414, 412, 408, 398, 386, 372, 358, 348, 346, 350, 359, 366, 368, 364, 352, 336, 321, 305, 288, 270, 257, 232, 179, 103, 19, -67, -153, -232, -322, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -376, -305, -228, -148, -55, 34, 109, 168, 213, 242, 258, 269, 281, 294, 305, 314, 325, 337, 350, 360, 363, 362, 361, 362, 370, 380, 389, 398, 405, 406, 407, 407, 407, 408, 407, 409, 410, 412, 414, 413, 408, 400, 387, 370, 351, 330, 312, 299, 293, 296, 301, 304, 304, 300, 292, 284, 276, 267, 258, 243, 204, 139, 58, -27, -109, -185, -255, -342, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -320, -239, -170, -95, -22, 48, 115, 172, 215, 241, 254, 259, 263, 269, 276, 284, 292, 297, 298, 303, 310, 323, 339, 357, 375, 391, 403, 409, 410, 410, 411, 410, 410, 411, 411, 412, 413, 411, 404, 391, 373, 351, 327, 303, 283, 268, 261, 261, 263, 263, 262, 260, 258, 255, 249, 236, 208, 158, 86, 2, -81, -156, -220, -287, -368, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -343, -271, -214, -154, -86, -13, 58, 118, 161, 190, 209, 225, 238, 249, 255, 258, 260, 261, 268, 281, 297, 316, 336, 354, 371, 386, 395, 398, 398, 398, 398, 398, 398, 398, 398, 398, 394, 382, 362, 338, 310, 281, 254, 234, 221, 217, 219, 221, 220, 217, 211, 205, 195, 176, 143, 89, 18, -63, -139, -204, -260, -329, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -384, -325, -261, -205, -141, -73, -14, 32, 65, 93, 122, 151, 177, 197, 208, 211, 212, 215, 221, 231, 241, 250, 260, 270, 281, 291, 297, 298, 298, 298, 298, 298, 298, 298, 296, 288, 270, 246, 217, 185, 155, 131, 115, 108, 107, 107, 105, 101, 96, 91, 85, 71, 43, -3, -65, -134, -197, -251, -311, -373, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -374, -308, -244, -195, -149, -112, -81, -51, -16, 21, 53, 77, 89, 93, 93, 93, 94, 93, 91, 86, 83, 83, 87, 94, 100, 101, 101, 101, 101, 101, 101, 101, 99, 90, 76, 59, 40, 20, -1, -18, -29, -36, -40, -45, -51, -57, -59, -61, -65, -81, -111, -155, -206, -254, -311, -367, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -354, -301, -260, -232, -209, -182, -150, -117, -89, -71, -62, -58, -56, -53, -52, -53, -58, -64, -68, -68, -65, -60, -56, -55, -55, -55, -55, -55, -55, -55, -57, -63, -74, -88, -106, -125, -143, -158, -168, -176, -184, -192, -198, -201, -201, -200, -203, -217, -241, -280, -329, -377, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -379, -350, -320, -288, -257, -232, -216, -206, -201, -198, -193, -189, -187, -189, -194, -199, -202, -201, -198, -195, -192, -191, -191, -191, -191, -191, -191, -191, -192, -197, -205, -217, -230, -244, -258, -271, -283, -295, -307, -318, -325, -326, -323, -321, -327, -345, -373, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -370, -349, -336, -328, -323, -317, -310, -304, -303, -306, -312, -318, -320, -319, -315, -311, -308, -307, -307, -307, -307, -307, -307, -307, -308, -314, -324, -337, -352, -367, -380, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535, -535] }, props: [["Guidepost", 0.211, 1.528, 0.918, -0.26, 0.944, 0.307, "guide"], ["Garland", -1.996, -0.316, 0.918, 0.014, 0.996, 0, ""], ["Cask", -4.419, 0.133, 0.916, -0.44, 0.875, 0.343, ""], ["Crate", -3.621, -0.015, 0.913, 0.326, 0.91, 0.396, ""], ["Float", -4.418, 0.435, 1.768, -0.17, 0.712, 0, ""], ["Fence", 3.788, -0.432, 0.966, 0.437, 0.951, 0.49, ""], ["Fence", 5.374, -1.03, 1.058, 0.299, 0.949, 0.49, ""], ["Lamp", 2.754, -0.218, 0.954, 0.192, 0.88, 0.219, ""], ["Woodpile", 6.393, -0.856, 1.16, 0.156, 0.621, 0.362, ""], ["Stump", -6.47, 1.116, 0.899, 1.6434, 0.893, 0.192, ""], ["Orchard", -4.92, 3.072, 0.947, 2.9714, 0.908, 0.385, "tree"], ["Laurel", 4.92, 1.264, 0.967, -1.7157, 0.816, 0.346, "tree"], ["Cedar", -7.626, 0.237, 1.148, 3.0138, 0.862, 0.365, "tree"], ["Fir", -7.928, 3.947, 0.893, -1.9795, 0.949, 0.402, "tree"], ["Stone", 4.167, 4.287, 0.952, -0.2244, 1.027, 0.769, "rock"], ["Granite", 6.861, 3.912, 0.981, -2.3796, 0.836, 0.626, "rock"], ["Granite", -5.122, 6.943, 0.935, -1.8416, 0.994, 0.745, "rock"], ["Raspberry", -3.333, 5.542, 0.952, -0.2522, 0.836, 0.405, "berry"], ["Raspberry", 3.59, 6.835, 0.954, -0.2506, 0.929, 0.45, "berry"], ["Maple", 6.971, 6.661, 1.059, -2.7893, 0.931, 0.395, "tree"], ["Laurel", 7.413, -3.667, 1.521, -0.6998, 1.164, 0.494, "tree"], ["Cedar", -5.39, -3.511, 1.274, 1.9568, 1.063, 0.451, "tree"], ["Fir", -2.984, -5.328, 0.851, 0.1449, 0.918, 0.389, "tree"], ["Orchard", 2.843, -4.436, 0.969, -1.91, 0.958, 0.406, "tree"], ["Fir", -7.397, 9.191, 0.937, -1.0228, 1.101, 0.467, "tree"], ["Laurel", 5.57, 10.322, 1.098, -2.0401, 0.827, 0.351, "tree"], ["Stone", -2.763, -2.611, 0.898, -0.8888, 0.934, 0.7, "rock"], ["MoonQuartz", -8.629, -6.301, 2.831, 0.1644, 0.974, 0.775, "quartz"], ["MoonQuartz", -12.846, -5.482, 2.97, 0.5821, 1.212, 0.965, "quartz"], ["MoonQuartz", -14.31, -7.738, 1.988, 3.1369, 1.065, 0.848, "quartz"], ["MoonQuartz", 10.645, -5.697, 1.661, 1.6447, 1.238, 0.985, "quartz"], ["MoonQuartz", -15.3, 4.239, 0.905, -2.5616, 1.04, 0.828, "quartz"], ["MoonQuartz", 14.792, 7.31, 1.399, 1.6125, 0.927, 0.738, "quartz"], ["MoonQuartz", 3.892, -9.691, 0.942, -1.8495, 0.953, 0.759, "quartz"], ["MoonQuartz", -2.447, -11.431, 0.772, -1.8144, 0.857, 0.682, "quartz"], ["Gap", 0, -12.913, 0.777, 0, 1, 0, "bridge"], ["Beacon", 0, -26.332, 1.146, 0, 1, 1.882, "beacon"], ["Fir", -3.356, -26.421, 0.917, -2.9995, 0.7183, 0.266, ""], ["Fir", 3.553, -24.897, 1.064, -2.4899, 0.5545, 0.266, ""], ["Fir", -2.611, -28.193, 1.128, 1.1953, 0.4674, 0.266, ""], ["Fir", 2.883, -27.815, 1.038, -2.2697, 0.6313, 0.266, ""], ["Lamp", -1.794, -22.158, 0.816, 0, 0.81, 0.203, ""], ["Fence", -2.178, -11.977, 0.724, -0.176, 0.892, 0.502, ""], ["Cask", -1.753, -12.493, 0.73, 0.19, 0.736, 0.288, ""], ["Hedge", -2.811, -11.977, 0.643, 1.2033, 0.727, 0, ""], ["Coconut", -5.81, 16.456, 0.972, 3.1416, 0.97, 0.402, "tree"], ["Lamp", 1.794, -22.158, 0.803, 3.1416, 0.81, 0.203, ""], ["Fence", 2.178, -11.977, 0.737, 0.176, 0.892, 0.502, ""], ["Cask", 1.753, -12.493, 0.744, 0.19, 0.736, 0.288, ""], ["Hedge", 2.811, -11.977, 0.631, -2.9805, 0.727, 0, ""], ["Coconut", 3.81, 16.456, 0.969, 0.2, 0.97, 0.402, "tree"], ["Wharf", -1, 20.62, 0.432, 0, 1, 0, "pier"], ["Cask", -2.989, 17.885, 0.449, 0.171, 0.926, 0.37, ""], ["Crate", -3.541, 17.542, 0.598, 0.363, 0.938, 0.359, ""], ["Lamp", 0.626, 17.413, 0.468, 0.39, 0.872, 0.186, ""], ["Dory", 1.41, 20.816, 0.042, 0.17, 0.964, 0, ""], ["Float", 1.34, 20.479, 0.493, 0.129, 0.696, 0, ""], ["Dory", -4.581, 21.861, 0.023, -0.939, 0.811, 0, ""], ["Float", -2.894, 18.016, 1.383, 0.64, 0.774, 0, ""], ["Bluff", -15.627, -6.325, 0.451, 0.6185, 1.249, 1.213, ""], ["Bluff", -13.809, -9.105, 2.046, -2.0829, 1.218, 1.183, ""], ["Bluff", -11.233, -9.312, 2.974, -0.2291, 1.182, 1.148, ""], ["Bluff", -9.811, -8.093, 2.903, 0.2511, 0.798, 0.775, ""], ["Bluff", 15.414, -3.92, 1.274, -0.0374, 1.238, 1.202, ""], ["Bluff", 14.831, -5.694, 1.586, 0.1828, 1.127, 1.094, ""], ["Bluff", -16.681, 6.415, 0.859, -1.957, 1.241, 1.205, ""], ["Bluff", 13.625, 10.596, 1.379, -2.9675, 0.912, 0.886, ""], ["Raspberry", -7.327, -4.992, 2.321, 0.7171, 0.9004, 0.436, "berry"], ["Raspberry", -10.116, -5.496, 2.799, 0.8408, 0.8476, 0.41, "berry"], ["Raspberry", 8.47, -5.11, 1.559, 1.5968, 0.7051, 0.341, "berry"], ["Raspberry", 9.824, 4.32, 1.402, -0.2415, 0.9548, 0.462, "berry"], ["Raspberry", -11.2, 6.677, 0.821, 1.4494, 0.8278, 0.401, "berry"], ["Raspberry", -10.802, 11.24, 0.745, -0.1366, 0.9135, 0.442, "berry"], ["Raspberry", 11.832, 10.067, 1.335, -2.8814, 1.0186, 0.493, "berry"], ["Raspberry", -2.562, 12.619, 1.073, 2.9691, 1.0736, 0.52, "berry"], ["Fir", 9.101, -0.842, 1.459, -0.5526, 0.9396, 0.398, "tree"], ["Coconut", -12.71, 10.64, 0.675, 2.4542, 0.7268, 0.308, "tree"], ["Granite", -16.089, 10.828, 0.479, -1.0336, 0.8151, 0.611, "rock"], ["Fir", -14.995, -1.721, 2.68, 2.5027, 1.1076, 0.47, "tree"], ["Fir", -10.393, 0.35, 1.841, 0.5032, 0.9584, 0.406, "tree"], ["Maple", -5.716, 13.355, 0.962, 1.094, 0.7566, 0.321, "tree"], ["Raspberry", 4.056, 14.875, 1.046, -1.2016, 0.9864, 0.477, "berry"], ["Granite", 8.441, 1.157, 1.148, 1.9907, 0.9875, 0.74, "rock"], ["Granite", 5.067, 13.369, 0.978, -1.7041, 0.9188, 0.688, "rock"], ["Laurel", 11.695, -2.183, 1.535, 0.7605, 0.8837, 0.375, "tree"], ["Cedar", 15.08, 3.976, 1.475, 0.198, 1.1022, 0.467, "tree"], ["Fir", -11.497, -1.39, 2.612, -0.9585, 0.8364, 0.355, "tree"], ["Coconut", 19.671, 9.196, 0.604, 1.7674, 1.0967, 0.465, "tree"], ["Cedar", 16.341, 0.078, 1.295, -2.9104, 0.9395, 0.398, "tree"], ["Coconut", 19.478, 4.002, 0.695, -0.7885, 1.0548, 0.447, "tree"], ["Fir", 13.509, -1.606, 1.51, -2.1333, 0.7378, 0.313, "tree"], ["Coconut", 8.842, 15.087, 0.278, 1.4173, 0.7491, 0.318, "tree"], ["Granite", -10.656, 9.613, 0.86, -0.5392, 0.7246, 0.543, "rock"], ["Granite", -15.173, -0.051, 2.092, 0.3158, 0.7371, 0.552, "rock"], ["Granite", -18.604, -1.345, 1.528, 63e-4, 1.0222, 0.766, "rock"], ["Granite", -19.071, 2.12, 0.887, 1.3801, 0.7998, 0.599, "rock"], ["Granite", 15.586, -1.525, 1.444, -0.3584, 0.7103, 0.532, "rock"], ["Stone", -4.097, -6.719, 1.097, 2.9114, 0.9649, 0.723, "rock"], ["Granite", 5.77, 15.68, 0.774, -0.118, 1.1435, 0.856, "rock"], ["Granite", 11.11, 3.525, 1.5, -0.8647, 0.8818, 0.66, "rock"], ["Granite", 2.8, 10.512, 1.067, 0.2923, 0.7209, 0.54, "rock"], ["Fir", 0.935, -8.437, 0.876, 1.599, 0.8045, 0.341, "tree"], ["Raspberry", 6.801, 11.944, 0.983, -0.6357, 0.7797, 0.377, "berry"], ["Granite", 15.013, 12.798, 0.349, -0.9429, 0.9687, 0.726, "rock"], ["Granite", 17.762, 10.827, 1.104, -0.712, 1.117, 0.837, "rock"], ["Granite", 15.314, -8.175, 1.409, -0.1495, 1.015, 0.76, "rock"], ["Orchard", 8.799, 11.131, 1.01, 0.3233, 0.7536, 0.32, "tree"], ["Granite", 20.259, 2.407, 0.348, -1.925, 0.7606, 0.57, "rock"], ["Maple", 10.36, -9.214, 1.47, 0.0407, 1.1547, 0.49, "tree"], ["Raspberry", 8.174, 8.203, 1.167, -2.263, 1.1032, 0.534, "berry"], ["Stone", 18.021, 4.909, 1.247, 1.7358, 0.7712, 0.578, "rock"], ["Cedar", 11.429, 0.11, 1.545, -2.5213, 0.952, 0.404, "tree"], ["Maple", 7.187, -10.187, 0.97, 2.6984, 0.9353, 0.397, "tree"], ["Granite", -21.639, 4.521, 0.393, 2.3766, 0.8318, 0.623, "rock"], ["Raspberry", 0.635, 11.227, 1.048, 0.8814, 0.9812, 0.475, "berry"], ["Granite", -17.593, -4.489, 0.255, 1.7039, 0.7103, 0.532, "rock"], ["Granite", -7.16, -10.537, 1.878, -0.3028, 0.8273, 0.62, "rock"], ["Raspberry", -16.822, 2.113, 1.111, -1.1582, 1.0348, 0.501, "berry"], ["Coconut", 20.403, -0.43, 0.256, 2.8108, 1.1406, 0.484, "tree"], ["Maple", 18.126, 7.373, 1.19, -2.0964, 0.8968, 0.38, "tree"], ["Granite", -20.804, 9.485, 0.275, 1.6771, 0.7508, 0.562, "rock"], ["Granite", -16.474, -2.537, 2.612, 1.0465, 0.8628, 0.646, "rock"], ["Granite", 20.569, 5.107, 0.345, -3.0614, 0.9687, 0.726, "rock"], ["Fir", -8.395, 6.42, 0.893, 2.5616, 0.7531, 0.319, "tree"], ["Granite", 7.1, 17.393, 0.18, 1.5725, 0.7792, 0.584, "rock"], ["Granite", -7.43, -13.539, 0.265, 1.7875, 0.8697, 0.651, "rock"], ["Raspberry", -13.056, 5.23, 0.778, 3.1227, 0.837, 0.405, "berry"], ["Stone", -12.045, 8.215, 0.829, 2.0318, 1.0156, 0.761, "rock"], ["Granite", -3.767, -9.068, 0.825, 0.9749, 0.708, 0.53, "rock"], ["Stone", -8.912, -2.189, 2.412, -3.112, 1.0056, 0.753, "rock"], ["Granite", -10.539, 14.456, 0.378, -2.843, 0.8332, 0.624, "rock"], ["Cedar", 12.753, 5.672, 1.461, -0.3956, 0.7239, 0.307, "tree"], ["Coconut", 12.958, -12.1, 0.241, 1.9398, 0.7762, 0.329, "tree"], ["Granite", 14.277, 2.254, 1.588, 1.2934, 1.0107, 0.757, "rock"], ["Fir", -10.712, 3.226, 0.885, 0.2315, 0.9784, 0.415, "tree"], ["Stone", 12.336, -9.736, 1.407, 2.7132, 0.7691, 0.576, "rock"], ["Granite", 4.932, -6.172, 1.113, 1.9222, 1.0099, 0.756, "rock"], ["Raspberry", -5.05, -10.351, 1.078, 2.8701, 0.7866, 0.381, "berry"], ["Coconut", -8.586, 17.045, 0.294, -1.3418, 0.7182, 0.305, "tree"], ["Raspberry", -2.246, -7.996, 0.792, 2.5587, 1.0663, 0.516, "berry"], ["Granite", 4.94, -11.954, 0.313, -3.0059, 0.9803, 0.734, "rock"], ["Laurel", -3.953, 10.472, 0.965, -2.7932, 0.8824, 0.374, "tree"], ["Granite", -11.349, -3.26, 2.822, 1.4832, 1.0056, 0.753, "rock"], ["Stone", 3.2, 13.84, 1.065, 0.0147, 0.7045, 0.528, "rock"], ["Granite", 15.698, 9.501, 1.375, 0.3439, 0.7659, 0.574, "rock"], ["Stone", 12.408, 7.9, 1.429, 2.4451, 1.1317, 0.848, "rock"], ["Granite", 16.844, -10.582, 0.288, 0.7569, 0.9003, 0.674, "rock"], ["Granite", -8.891, 9.969, 0.951, -1.1759, 0.7653, 0.573, "rock"], ["Granite", -10.144, -13.682, 0.222, -2.626, 0.85, 0.637, "rock"], ["Granite", 6.891, -7.028, 1.382, -2.7376, 0.9549, 0.715, "rock"], ["Granite", -6.69, -8.147, 2.102, -2.2088, 1.0601, 0.794, "rock"], ["Raspberry", -6.863, 11.768, 0.923, 2.487, 1.1441, 0.554, "berry"], ["Stone", 9.201, -2.825, 1.576, -2.3449, 0.7142, 0.535, "rock"], ["Coconut", -4.723, -12.173, 0.408, 2.8366, 0.704, 0.299, "tree"], ["Granite", -17.62, 3.79, 1.005, 0.1062, 1.1206, 0.839, "rock"], ["Raspberry", -8.789, 2.054, 0.936, -2.0575, 1.1071, 0.536, "berry"], ["Stone", -9.233, 7.791, 0.901, -2.0556, 0.8415, 0.63, "rock"], ["Granite", 10.315, 14.666, 0.271, 2.2567, 0.7823, 0.586, "rock"], ["Fence", -18, 9.12, 0.732, 0, 0.896, 0.498, ""], ["Fence", 10.134, 6.14, 1.484, 0.437, 0.896, 0.498, ""], ["Fence", 12.514, 3.716, 1.528, -0.226, 0.896, 0.498, ""], ["Fence", -9.6, 4.56, 0.793, 1.345, 0.896, 0.498, ""], ["Fence", -3.63, 12.41, 1.009, -0.267, 0.896, 0.498, ""], ["Fence", 5.178, -6.61, 1.147, 0.571, 0.896, 0.498, ""], ["FarIsle", 53.814, -5.319, -0.113, 0.4802, 0.8886, 0, ""], ["FarIsle", -40.749, 32.011, -0.113, 2.2335, 1.1506, 0, ""], ["FarIsle", 5.206, -64.642, -0.113, 1.3499, 0.8207, 0, ""], ["FarIsle", 35.126, 40.496, -0.113, 2.6694, 0.5534, 0, ""], ["FarIsle", -63.183, -16.495, -0.113, 2.6026, 0.6463, 0, ""], ["FarIsle", 54.978, -40.291, -0.113, 0.0657, 1.0854, 0, ""], ["FarIsle", -18.152, 62.207, -0.113, -3.0069, 1.2705, 0, ""], ["FarIsle", -28.199, -59.614, -0.113, 2.3595, 0.7746, 0, ""], ["FarIsle", 66.235, 18.87, -0.113, -1.9141, 0.9485, 0, ""], ["FarIsle", -53.746, 16.867, -0.113, -2.1872, 0.9696, 0, ""], ["FarIsle", 29.352, -68.042, -0.113, -0.5622, 0.9645, 0, ""], ["FarIsle", 21.259, 62.457, -0.113, 0.8041, 0.7255, 0, ""], ["FarIsle", -46.094, -32.031, -0.113, -2.5568, 1.1343, 0, ""], ["FarIsle", 53.766, -17.139, -0.113, -1.4077, 0.9831, 0, ""], ["FarIsle", -41.202, 53.288, -0.113, 2.5956, 0.8419, 0, ""], ["FarIsle", -6.852, -58.198, -0.113, 1.665, 0.59, 0, ""], ["FarIsle", 54.752, 40.825, -0.113, 1.9392, 1.1293, 0, ""], ["FarIsle", -62.574, -2.731, -0.113, 1.0625, 1.1573, 0, ""], ["FarIsle", 45.475, -50.573, -0.113, 2.2789, 1.1929, 0, ""], ["FarIsle", -3.311, 66.29, -0.113, 1.9229, 0.8745, 0, ""], ["FarIsle", -40.333, -53.651, -0.113, -2.0176, 0.719, 0, ""], ["FarIsle", 62.709, 3.118, -0.113, -1.4274, 1.2857, 0, ""], ["FarIsle", -54.534, 32.625, -0.113, -0.9709, 1.0461, 0, ""], ["FarIsle", 15.133, -72.587, -0.113, 1.9966, 0.5729, 0, ""], ["FarIsle", 31.889, 50.33, -0.113, -1.0258, 1.1669, 0, ""], ["FarIsle", -62.864, -25.374, -0.113, 2.1873, 1.1096, 0, ""], ["FarIsle", 64.788, -35.253, -0.113, -2.7407, 1.1308, 0, ""], ["FarIsle", -23.069, 49.804, -0.113, 1.1584, 0.6507, 0, ""], ["FarIsle", -18.331, -56.282, -0.113, 1.2468, 1.1615, 0, ""], ["FarIsle", 64.391, 28.523, -0.113, -3.0454, 1.2839, 0, ""], ["FarIsle", -68.719, 12.795, -0.113, -2.8165, 0.6916, 0, ""], ["FarIsle", 39.553, -66.834, -0.113, 2.4225, 0.6783, 0, ""], ["FarIsle", 10.583, 56.258, -0.113, 1.3292, 0.9394, 0, ""], ["FarIsle", -56.228, -48.865, -0.113, -3.0818, 0.7154, 0, ""], ["FarIsle", 56.241, -9.979, -0.113, -1.8272, 1.1251, 0, ""], ["FarIsle", -39.913, 37.827, -0.113, 2.1948, 1.2282, 0, ""], ["FarIsle", 0.355, -78.179, -0.113, -2.7241, 0.8335, 0, ""], ["FarIsle", 47.034, 46.528, -0.113, -0.4966, 0.9248, 0, ""], ["FarIsle", -63.855, -11.237, -0.113, 0.2953, 0.6175, 0, ""], ["FarIsle", 50.364, -43.544, -0.113, 1.1618, 0.5539, 0, ""], ["FarIsle", -10.092, 50.156, -0.113, 2.3762, 1.285, 0, ""], ["FarIsle", -38.491, -66.483, -0.113, 1.3897, 1.2466, 0, ""], ["Bluff", 17.24, 18.139, -0.441, 0.0745, 0.7508, 0, ""], ["Bluff", -13.615, -18.385, -0.441, 2.1649, 1.159, 0, ""], ["Bluff", -28.101, -7.681, -0.441, 2.4403, 1.2636, 0, ""], ["Bluff", -5.671, -19.328, -0.441, 0.9995, 0.4206, 0, ""], ["Bluff", -20.959, 17.182, -0.441, 1.483, 1.23, 0, ""], ["Bluff", 28.454, 4.119, -0.441, -0.7617, 0.3778, 0, ""], ["Bluff", 8.356, 21.411, -0.441, 2.0523, 1.1154, 0, ""], ["Bluff", 12.427, -18.654, -0.441, -0.2061, 0.4857, 0, ""], ["Bluff", -20.268, 18.271, -0.441, 0.0868, 1.1401, 0, ""], ["Bluff", -8.565, -21.499, -0.441, -0.6985, 0.3741, 0, ""], ["Bluff", -16.308, 21.824, -0.441, -0.4884, 0.7644, 0, ""], ["Bluff", 23.441, 17.4, -0.441, -0.2108, 1.0627, 0, ""], ["Bluff", -12.06, -17.689, -0.441, -2.1062, 0.6921, 0, ""], ["Bluff", 9.824, 23.898, -0.441, -1.1973, 1.2163, 0, ""], ["Bluff", -24.789, -11.091, -0.441, -2.6408, 0.3877, 0, ""], ["Bluff", -25.031, -11.433, -0.441, 1.1932, 0.3729, 0, ""], ["Bluff", 26.44, -1.53, -0.441, 1.54, 1.026, 0, ""], ["Bluff", -23.776, -7.764, -0.441, 1.0838, 1.1652, 0, ""], ["Bluff", 27.833, 10.526, -0.441, -0.3505, 0.6944, 0, ""], ["Bluff", -30.068, 0.64, -0.441, 0.3452, 0.9991, 0, ""], ["Bluff", 28.318, 10.055, -0.441, 1.3959, 0.7282, 0, ""], ["Bluff", 8.087, -21.67, -0.441, -2.0755, 1.0119, 0, ""], ["Bluff", -29.078, 10.004, -0.441, -2.5439, 1.2388, 0, ""], ["Bluff", -11.635, 21.668, -0.441, -1.6818, 1.2694, 0, ""], ["Bluff", -28.331, -7.538, -0.441, 0.0623, 0.8697, 0, ""], ["Bluff", 29.484, -5.251, -0.441, -0.3618, 0.8467, 0, ""], ["Bluff", -23.434, -12.346, -0.441, -2.3187, 0.6216, 0, ""], ["Bluff", 31.289, 7.2, -0.441, 38e-4, 1.0489, 0, ""], ["Bluff", 23.652, -7.319, -0.441, -1.4901, 0.6838, 0, ""], ["Specks", 11.253, 11.548, 1.131, -0.8838, 1.1085, 0, ""], ["Reed", 13.501, -3.16, 1.547, 0.3173, 1.0343, 0, ""], ["Poppy", -10.832, -1.558, 2.547, 2.5631, 0.5458, 0, ""], ["Step", -0.168, 15.131, 1.087, 2.8195, 0.2333, 0, ""], ["Tuft", 8.869, 5.261, 1.326, 2.5397, 0.933, 0, ""], ["Specks", 3.395, -1.29, 0.976, 1.9219, 0.5851, 0, ""], ["Gravel", 5.228, 2.945, 0.929, -0.3592, 0.3289, 0, ""], ["Tuft", -3.583, 3.684, 0.952, 2.0099, 0.7758, 0, ""], ["Specks", -8.797, 5.068, 0.858, -2.4523, 0.8771, 0, ""], ["Gravel", 0.864, 14.938, 1.066, 1.523, 0.3312, 0, ""], ["Reed", -5.404, 3.815, 0.941, -1.5252, 0.8947, 0, ""], ["Daisy", -7.827, -12, 1.284, -2.3414, 1.1072, 0, ""], ["Daisy", 8.957, -9.763, 1.269, 2.1525, 1.0284, 0, ""], ["Gravel", -2.368, -1.908, 0.897, 1.9283, 0.2482, 0, ""], ["Grass", -3.228, 14.738, 1.069, -0.9422, 0.8819, 0, ""], ["Tuft", 10.09, -2.279, 1.596, 3.0485, 0.6909, 0, ""], ["Daisy", -13.807, 8.566, 0.787, -2.9787, 0.9853, 0, ""], ["Step", 10.075, 13.054, 0.686, 0.87, 0.542, 0, ""], ["Reed", -13.37, -8.306, 2.789, -0.7255, 0.8433, 0, ""], ["Poppy", 11.343, -10.109, 1.227, 0.9646, 0.5472, 0, ""], ["Tuft", 10.988, -6.345, 1.626, 1.4489, 0.8537, 0, ""], ["Sorrel", -18.383, 6.989, 0.868, 3.0169, 1.0541, 0, ""], ["Shell", 2.866, -27.262, 1.003, -1.7659, 1.0116, 0, ""], ["Tuft", 12, -6.377, 1.595, -2.5673, 1.0436, 0, ""], ["Specks", 14.363, 6.175, 1.395, 1.0156, 1.0464, 0, ""], ["Step", -1.101, 2.316, 0.918, -1.9942, 0.4691, 0, ""], ["Specks", -9.791, -2.771, 2.689, -2.2844, 1.0853, 0, ""], ["Gravel", 6.876, -12.583, 0.206, -2.1946, 0.6528, 0, ""], ["Reed", -9.676, 6.515, 0.869, -2.2181, 1.0999, 0, ""], ["Tuft", 3.723, 16.177, 1.036, -1.5866, 1.0286, 0, ""], ["Specks", -4.85, 11.695, 1.009, -2.755, 0.932, 0, ""], ["Reed", 9.551, 6.135, 1.434, -3.0005, 0.6469, 0, ""], ["Reed", 13.383, 3.254, 1.57, -1.3642, 0.8101, 0, ""], ["Starfish", 18.223, -2.396, 0.656, -2.3851, 1.0691, 0, ""], ["Gravel", 16.089, -6.333, 0.901, -1.3101, 0.8259, 0, ""], ["Tuft", 4.005, 5.652, 0.955, -2.3682, 0.9506, 0, ""], ["Reed", 11.6, 10.574, 1.303, 3.0658, 0.9276, 0, ""], ["Tuft", 8.963, -5.041, 1.585, 2.7104, 1.0266, 0, ""], ["Tuft", 16.177, 2.727, 1.409, -0.2013, 0.8524, 0, ""], ["Reed", -7.829, 14.356, 0.932, -2.6761, 0.6988, 0, ""], ["Shell", 21.122, 6.718, 0.229, 1.3671, 0.6558, 0, ""], ["Sorrel", 2.901, -11.156, 0.799, 0.3407, 0.6128, 0, ""], ["Tuft", 10.104, 7.579, 1.499, -2.6225, 0.7232, 0, ""], ["Poppy", 0.955, 8.885, 0.972, 0.2484, 0.84, 0, ""], ["Tuft", 2.442, 5.585, 0.95, 2.3566, 0.7813, 0, ""], ["Reed", 17.889, -10.368, 0.121, 2.543, 1.1028, 0, ""], ["Hedge", -9.456, -11.866, 1.674, -1.7801, 0.6609, 0, ""], ["Gravel", -8.418, -5.249, 2.652, -2.3922, 0.4699, 0, ""], ["Tuft", 1.485, 13.034, 1.152, 0.2462, 1.149, 0, ""], ["Tuft", -11.884, -0.108, 2.229, -2.3712, 0.834, 0, ""], ["Poppy", 3.203, -7.534, 0.965, -0.3085, 0.6723, 0, ""], ["Reed", 16.174, -0.805, 1.359, 2.9087, 0.7065, 0, ""], ["Gravel", -1.327, 3.765, 0.918, -2.9145, 0.375, 0, ""], ["Tuft", -3.236, -3.077, 0.9, 0.2657, 0.5967, 0, ""], ["Hedge", 14.546, -9.163, 1.469, 1.4689, 0.666, 0, ""], ["Sorrel", -10.721, 7.564, 0.866, 0.647, 0.865, 0, ""], ["Reed", 12.758, 8.069, 1.425, -0.6273, 0.69, 0, ""], ["Aster", -7.536, -11.898, 1.294, 0.3491, 1.0585, 0, ""], ["Poppy", 4.004, 9.373, 1.036, -0.7214, 0.9941, 0, ""], ["Tuft", -2.691, -6.425, 0.805, -2.9719, 0.5903, 0, ""], ["Reed", -10.286, 6.926, 0.867, 2.7194, 0.6498, 0, ""], ["Reed", 12.722, -2.932, 1.521, 2.1206, 1.1, 0, ""], ["Reed", -5.56, 15.36, 1.061, -1.6397, 0.5504, 0, ""], ["Tuft", -4.025, 17.022, 0.885, 0.6916, 0.7074, 0, ""], ["Specks", -14.503, -1.54, 2.641, 2.8091, 0.7502, 0, ""], ["Buttercup", -4.789, -5.725, 1.326, 1.3043, 0.5318, 0, ""], ["Reed", 8.571, 12.686, 0.816, -3.1182, 0.541, 0, ""], ["Step", 16.683, 13.071, 0.173, 2.1959, 0.4445, 0, ""], ["Buttercup", -11.615, 0.848, 1.842, 1.87, 0.9197, 0, ""], ["Poppy", 6.483, -2.339, 1.32, 0.6115, 0.9314, 0, ""], ["Sorrel", 12.299, -6.394, 1.612, -1.6556, 0.9058, 0, ""], ["Daisy", 0.525, -3.418, 0.947, -3.0252, 0.958, 0, ""], ["Shell", 16.96, -10.327, 0.308, 3.0636, 0.7153, 0, ""], ["Step", -5.73, -1.957, 1.116, -2.1165, 0.2904, 0, ""], ["Tuft", -6.845, 7.85, 0.923, 2.374, 1.1931, 0, ""], ["Reed", 13.038, 3.741, 1.51, 2.6496, 0.5448, 0, ""], ["Tuft", -8.726, 7.206, 0.902, -0.3837, 0.9289, 0, ""], ["Tuft", 5.017, -4.913, 1.081, 2.7182, 0.7444, 0, ""], ["Specks", -3.422, 5.105, 0.952, -2.4275, 0.7854, 0, ""], ["Reed", 6.766, 13.356, 0.957, 2.1063, 0.7168, 0, ""], ["Specks", -7.055, -9.024, 2.159, 1.857, 1.0052, 0, ""], ["Reed", 9.061, 10.382, 1.125, -1.1646, 0.7018, 0, ""], ["Specks", 4.65, 13.574, 0.995, 0.3316, 0.6484, 0, ""], ["Gravel", 17.003, -9.907, 0.362, -2.7989, 0.9099, 0, ""], ["Specks", -4.779, 11.83, 1.008, -2.7761, 1.0932, 0, ""], ["Aster", 2.157, -9.638, 0.952, -2.3715, 1.1812, 0, ""], ["Shell", 19.601, 1.137, 0.386, -1.2095, 0.9952, 0, ""], ["Gravel", -16.373, -8.808, 0.161, -2.6985, 1.0661, 0, ""], ["Reed", 1.093, -8.712, 0.894, 2.0379, 1.0684, 0, ""], ["Tuft", 12.218, 7.328, 1.439, 2.9018, 1.1796, 0, ""], ["Starfish", -22.848, 2.732, 0.208, 0.3599, 0.8743, 0, ""], ["Starfish", -3.291, 18.426, 0.388, 0.9845, 0.8856, 0, ""], ["Shell", 16.645, -7.704, 0.68, 1.061, 1.1926, 0, ""], ["Gravel", -0.638, 15.496, 1.068, -0.7735, 0.4237, 0, ""], ["Daisy", -4.642, 4.172, 0.952, -0.7465, 0.7795, 0, ""], ["Specks", -19.038, -1.046, 1.24, -3.0562, 0.9928, 0, ""], ["Specks", -12.724, 9.294, 0.827, 0.1624, 0.5401, 0, ""], ["Poppy", 11.504, -8.035, 1.557, 2.6273, 0.9893, 0, ""], ["Tuft", 6.696, -9.846, 1.047, -2.5532, 1.102, 0, ""], ["Buttercup", 9.569, -10.578, 1.006, 0.5255, 0.9983, 0, ""], ["Step", -1.155, 16.862, 0.523, 0.2368, 0.5032, 0, ""], ["Specks", 2.176, 16.745, 0.848, 0.7278, 1.0074, 0, ""], ["Gravel", 6.767, 15.591, 0.545, -0.2106, 1.1825, 0, ""], ["Starfish", 21.694, 3.225, 0.193, -3.0936, 0.9394, 0, ""], ["Specks", -10.674, 6.161, 0.816, 1.1348, 0.7052, 0, ""], ["Step", -0.565, 12.376, 1.074, -0.0366, 0.3758, 0, ""], ["Sorrel", 1.119, -9.339, 0.919, -1.2313, 0.906, 0, ""], ["Daisy", 7.329, -8.492, 1.238, -2.7269, 1.1095, 0, ""], ["Specks", 6.915, -8.394, 1.225, -2.0785, 1.1022, 0, ""], ["Gravel", -1.317, 10.919, 0.976, -1.3507, 0.2474, 0, ""], ["Shell", 20.933, 10.434, 0.27, -1.3358, 0.8425, 0, ""], ["Specks", -15.417, -3.239, 2.413, 2.0805, 1.014, 0, ""], ["Gravel", -0.279, 12.743, 1.086, 0.4866, 0.2665, 0, ""], ["Tuft", -13.774, -7.562, 2.642, 2.7955, 1.0113, 0, ""], ["Tuft", 15.346, 7.521, 1.358, -0.7734, 1.1089, 0, ""], ["Tuft", -11.224, -2.635, 2.811, -0.3881, 0.7854, 0, ""], ["Reed", -9.722, -1.404, 2.33, 3.1243, 0.7946, 0, ""], ["Reed", -12.087, 5.407, 0.753, -0.9405, 0.8672, 0, ""], ["Poppy", -10.732, 12.263, 0.635, -1.4407, 0.7286, 0, ""], ["Aster", -2.975, 8.995, 0.954, 1.6617, 1.0004, 0, ""], ["Hedge", 7.066, 11.165, 0.999, -1.6698, 0.599, 0, ""], ["Grass", -12.588, -3.277, 2.878, -0.1161, 0.774, 0, ""], ["Hedge", -7.122, 5.955, 0.956, 2.7503, 0.6913, 0, ""], ["Specks", 2.407, 11.627, 1.1, 2.0587, 0.9737, 0, ""], ["Specks", -5.797, 15.003, 1.043, -0.4567, 0.9328, 0, ""], ["Shell", -5.492, 17.462, 0.717, -1.3661, 1.1674, 0, ""], ["Sorrel", 1.119, -7.288, 0.904, -1.7562, 1.0718, 0, ""], ["Tuft", 17.782, 6.302, 1.245, 1.5542, 1.1641, 0, ""], ["Tuft", -11.657, -1.718, 2.704, 1.833, 1.0107, 0, ""], ["Specks", -13.284, 7.318, 0.818, 3.0193, 0.9476, 0, ""], ["Reed", -5.105, -9.595, 1.211, 1.3745, 0.9503, 0, ""], ["Specks", -10.654, -11.359, 2.074, 3.0381, 0.9366, 0, ""], ["Poppy", 16.079, 1.115, 1.337, 1.3304, 1.04, 0, ""], ["Reed", 14.85, 1.117, 1.551, 1.3136, 0.6802, 0, ""], ["Specks", 15.047, -3.325, 1.538, 1.7993, 1.1765, 0, ""], ["Specks", 16.764, 0.53, 1.188, 1.6489, 0.9115, 0, ""], ["Tuft", -12.714, -8.562, 2.962, 0.4198, 0.9946, 0, ""], ["Shell", 17.858, -4.578, 0.271, 1.5188, 0.913, 0, ""], ["Sorrel", -2.079, 10.419, 0.99, -1.7958, 0.6187, 0, ""], ["Reed", 1.478, 6.332, 0.952, 2.909, 0.7647, 0, ""], ["Reed", 18.834, 10.601, 0.797, -1.7329, 1.0451, 0, ""], ["Specks", -2.255, -5.826, 0.819, -0.3912, 0.7094, 0, ""], ["Specks", -9.28, 5.728, 0.84, -1.5928, 0.6699, 0, ""], ["Specks", -9.394, -12.008, 1.511, 0.163, 0.5353, 0, ""], ["Step", -0.597, 6.586, 0.918, -0.8757, 0.2344, 0, ""], ["Reed", 21.44, 2.195, 0.185, -1.0633, 0.8337, 0, ""], ["Tuft", -16.42, 6.351, 0.835, 0.1779, 0.9738, 0, ""], ["Tuft", 3.684, -1.165, 0.981, 1.7254, 1.0387, 0, ""], ["Daisy", -13.35, 1.765, 1.447, 1.6047, 0.8282, 0, ""], ["Daisy", 9.581, -1.596, 1.584, 0.8007, 0.67, 0, ""], ["Specks", 15.816, -8.361, 1.141, -2.3586, 0.7676, 0, ""], ["Grass", 1.366, -7.65, 0.919, 1.0228, 0.5672, 0, ""], ["Shell", 20.273, 0.101, 0.265, -2.5413, 1.0064, 0, ""], ["Specks", 5.742, 10.226, 1.097, -2.6784, 1.0941, 0, ""], ["Specks", 13.909, -1.429, 1.513, 0.9492, 0.7838, 0, ""], ["Daisy", -4.198, 4.464, 0.952, -3.1168, 0.8007, 0, ""], ["Tuft", 17.108, 10.787, 1.233, 1.9419, 0.6653, 0, ""], ["Step", 13.263, 13.783, 0.237, 1.0623, 0.2642, 0, ""], ["Daisy", 13.719, 5.428, 1.454, 0.4005, 0.9823, 0, ""], ["Tuft", 8.073, -8.004, 1.4, 0.8887, 0.6883, 0, ""], ["Gravel", -20.65, 1.999, 0.525, -2.103, 0.8785, 0, ""], ["Grass", 3.632, -25.724, 0.998, 2.8815, 0.6581, 0, ""], ["Daisy", 8.209, 4.387, 1.134, 0.1037, 0.9722, 0, ""], ["Grass", 9.152, 6.447, 1.368, -3.1311, 0.7422, 0, ""], ["Gravel", 2.308, -26.662, 1.103, 3.1104, 0.2774, 0, ""], ["Aster", -13.589, 9.845, 0.822, -2.6831, 1.0703, 0, ""], ["Shell", 19.889, 4.353, 0.561, 1.7821, 0.6845, 0, ""], ["Reed", 14.79, -4.66, 1.515, -0.6488, 0.7674, 0, ""], ["Gravel", 19.53, 9.119, 0.672, 1.769, 0.6083, 0, ""], ["Tuft", -7.093, 14.019, 0.947, 2.0208, 0.8243, 0, ""], ["Specks", -9.034, -1.122, 2.073, 2.6564, 1.0031, 0, ""], ["Reed", 9.381, 6.819, 1.426, -0.4107, 0.79, 0, ""], ["Tuft", -7.987, 1.502, 0.976, 0.8092, 0.5715, 0, ""], ["Tuft", 2.239, -2.981, 0.973, 2.2348, 0.7726, 0, ""], ["Sorrel", 9.258, 12.188, 0.948, -1.4783, 0.8958, 0, ""], ["Grass", -7.372, 15.472, 0.9, -1.3728, 0.8522, 0, ""], ["Specks", 17.164, 1.367, 1.096, 2.5613, 0.984, 0, ""], ["Gravel", -0.509, -8.847, 0.765, -1.1177, 0.3531, 0, ""], ["Grass", 1.15, -2.644, 0.945, -0.2833, 1.0725, 0, ""], ["Step", -19.734, 6.228, 0.694, -0.0237, 0.575, 0, ""], ["Reed", 15.119, -6.812, 1.566, 0.2459, 1.1597, 0, ""], ["Reed", -12.08, -2.27, 2.802, -2.9314, 0.9465, 0, ""], ["Gravel", -8.705, -14.065, 0.094, -1.9251, 0.5653, 0, ""], ["Specks", -9.102, 2.533, 0.91, 3.0134, 1.1635, 0, ""], ["Tuft", 4.043, 6.9, 0.963, -0.6175, 0.8721, 0, ""], ["Tuft", -5.026, 6.63, 0.934, 0.0699, 0.6905, 0, ""], ["Tuft", 2.033, -23.553, 1.154, -1.3564, 1.1217, 0, ""], ["Sorrel", -5.422, 12.803, 0.967, -1.391, 1.0713, 0, ""], ["Step", -16.466, -3.58, 1.565, 1.6022, 0.2851, 0, ""], ["Starfish", 4.599, 17.211, 0.623, -1.2285, 0.9264, 0, ""], ["Specks", -6.425, 11.079, 0.955, -0.2171, 0.6857, 0, ""], ["Tuft", 2.167, 0.393, 0.939, 1.2552, 0.7559, 0, ""], ["Gravel", -4.431, 18.548, 0.351, -1.1049, 0.6176, 0, ""], ["Gravel", 17.057, -10.089, 0.325, -1.403, 0.5963, 0, ""], ["Shell", -9.966, -12.285, 1.195, 2.0449, 0.7573, 0, ""], ["Reed", 17.975, 11.039, 0.956, -1.2357, 1.1647, 0, ""], ["Specks", 7.461, 5.864, 1.091, 2.7994, 0.8913, 0, ""], ["Daisy", -2.065, -9.826, 0.787, 2.5409, 0.7036, 0, ""], ["Buttercup", -13.009, 6.239, 0.785, 2.1323, 0.6217, 0, ""], ["Step", 0.654, 2.882, 0.918, -1.3549, 0.2672, 0, ""], ["Tuft", -4.092, -3.974, 1.015, 1.5081, 0.6187, 0, ""], ["Tuft", 14.437, -3.748, 1.596, -0.0108, 0.5693, 0, ""], ["Reed", 1.139, -2.453, 0.946, -1.635, 1.0564, 0, ""], ["Reed", -17.474, 10.887, 0.391, -1.7976, 1.0476, 0, ""], ["Grass", 16.654, 4.307, 1.413, 1.1813, 0.9841, 0, ""], ["Specks", 8.88, -4.402, 1.609, -1.6772, 0.5509, 0, ""], ["Grass", -14.649, 5.623, 0.814, 0.7537, 0.9347, 0, ""], ["Tuft", -5.458, -3.819, 1.349, -0.6394, 0.6065, 0, ""], ["Tuft", -4.796, 3.7, 0.949, -0.3234, 1.1879, 0, ""], ["Grass", 2.721, -8.354, 0.966, -0.8498, 0.9051, 0, ""], ["Reed", -11.901, 9.909, 0.829, -2.695, 1.0978, 0, ""], ["Tuft", -5.719, 2.006, 0.914, 1.0431, 1.0191, 0, ""], ["Reed", 3.691, -9, 0.968, -0.0602, 0.6441, 0, ""], ["Poppy", 6.719, 1.958, 0.985, -2.0079, 0.8469, 0, ""], ["Tuft", 4.305, -10.15, 0.852, -0.9126, 1.1069, 0, ""], ["Shell", -21.416, -0.094, 0.281, 3.1107, 0.5755, 0, ""], ["Tuft", -2.414, 8.265, 0.959, 2.5068, 0.7236, 0, ""], ["Gravel", -0.231, -0.719, 0.918, 3.0442, 0.2823, 0, ""], ["Specks", 4.816, 16.006, 0.958, 1.3854, 0.9848, 0, ""], ["Tuft", 3.161, -2.848, 0.982, 2.1623, 0.7896, 0, ""], ["Gravel", -1.387, 3.565, 0.918, 2.6731, 0.2766, 0, ""], ["Specks", -10.05, 7.108, 0.889, -2.5389, 1.1247, 0, ""], ["Specks", -19.194, 1.742, 0.849, 2.7203, 0.9053, 0, ""], ["Grass", -0.796, 14.831, 1.126, -1.0055, 0.9585, 0, ""], ["Step", 3.761, -11.405, 0.553, -2.912, 0.3526, 0, ""], ["Reed", 16.792, 10.236, 1.396, -1.7014, 0.8907, 0, ""], ["Reed", 11.254, -5.101, 1.677, -1.1833, 1.0923, 0, ""], ["Poppy", 9.384, 0.446, 1.331, 1.0481, 0.8176, 0, ""], ["Reed", 4.557, -3.948, 1.049, -0.3562, 0.9207, 0, ""], ["Tuft", -11.306, -3.382, 2.818, -2.7723, 0.8004, 0, ""], ["Sorrel", 6.654, 7.761, 1.029, -1.2784, 0.8021, 0, ""], ["Tuft", 12.736, 6.067, 1.463, -2.1969, 1.103, 0, ""], ["Specks", -8.415, 3.682, 0.855, -0.1745, 0.7242, 0, ""], ["Gravel", 4.358, 2.272, 0.919, 0.2505, 0.272, 0, ""], ["Step", 5.685, -25.867, 0.216, -0.8765, 0.344, 0, ""], ["Reed", 9.797, -6.094, 1.624, -1.4649, 0.8199, 0, ""], ["Step", 0.446, -11.09, 0.786, 2.2319, 0.5025, 0, ""], ["Gravel", 2.004, -25.139, 1.145, -2.1595, 0.3821, 0, ""], ["Gravel", -6.456, -12.312, 0.699, 1.0513, 0.6736, 0, ""], ["Gravel", -5.655, -1.814, 1.079, -2.5673, 0.2914, 0, ""], ["Gravel", -9.382, 0.92, 1.362, -0.6912, 0.4173, 0, ""], ["Tuft", -5.348, -11.027, 1.004, -1.8572, 0.9492, 0, ""], ["Reed", 10.568, 0.952, 1.451, 2.7175, 1.0512, 0, ""], ["Specks", 12.599, 6.395, 1.464, -1.9657, 1.049, 0, ""], ["Specks", 5.564, 8.101, 1.033, 2.6732, 0.642, 0, ""], ["Gravel", -1.811, -21.827, 0.764, 0.9131, 0.5906, 0, ""], ["Gravel", -19.847, 11.111, 0.176, -1.3768, 1.0866, 0, ""], ["Gravel", -8.237, 15.734, 0.682, 0.8567, 0.708, 0, ""], ["Specks", -3.11, -2.464, 0.907, -0.1036, 0.7867, 0, ""], ["Specks", -12.658, -9.697, 2.515, -1.7567, 0.5717, 0, ""], ["Gravel", -4.641, -23.223, 0.294, -3.0077, 0.8783, 0, ""], ["Reed", -13.673, -4.529, 2.563, -2.7618, 1.1303, 0, ""], ["Specks", -14.143, 10.003, 0.766, -33e-4, 0.7922, 0, ""], ["Tuft", -12.188, -9.326, 2.921, -0.919, 1.2038, 0, ""], ["Poppy", 16.913, 3.238, 1.352, -1.2834, 0.8523, 0, ""], ["Specks", -8.947, -8.175, 2.867, -1.1331, 0.6964, 0, ""], ["Tuft", 2.952, -1.957, 0.969, -2.8566, 0.9174, 0, ""], ["Gravel", 12.811, 1.023, 1.582, -2.7446, 0.4916, 0, ""], ["Tuft", -18.507, 1.903, 0.977, -2.1105, 1.1589, 0, ""], ["Specks", 13.746, -4.542, 1.631, 1.088, 0.7361, 0, ""], ["Reed", -6.133, 3.859, 0.937, 0.6258, 0.6941, 0, ""], ["Specks", -7.042, 1.436, 0.913, 2.5511, 0.9096, 0, ""], ["Shell", 11.044, 13.166, 0.592, -1.2164, 1.0163, 0, ""], ["Toadstools", -1.993, -23.49, 1.136, 2.2848, 0.3841, 0, ""], ["Gravel", 0.254, 12.634, 1.063, -0.5565, 0.2704, 0, ""], ["Specks", 9.413, -5.042, 1.62, 0.7501, 0.5965, 0, ""], ["Reed", 0.489, 7.71, 0.955, -2.1665, 0.7041, 0, ""], ["Hedge", 18.305, 9.499, 1.249, 0.6981, 0.7372, 0, ""], ["Tuft", -15.989, -1.904, 2.691, -1.3143, 0.6341, 0, ""], ["Step", 7.602, 3.887, 1.016, 2.7593, 0.2455, 0, ""], ["Tuft", -14.961, -2.789, 2.858, 2.1199, 0.5802, 0, ""], ["Gravel", -0.081, 13.602, 1.115, 2.7757, 0.3744, 0, ""], ["Tuft", -11.508, -9.907, 2.905, 0.4091, 0.5311, 0, ""], ["Reed", -18.782, -1.018, 1.393, -1.0191, 0.8285, 0, ""], ["Tuft", -7.118, -8.468, 2.261, -1.1353, 0.7983, 0, ""], ["Specks", 7.828, -4.986, 1.55, -2.9485, 0.5822, 0, ""], ["Step", 15.639, 12.438, 0.439, 0.9758, 0.5358, 0, ""], ["Poppy", 14.91, 5.908, 1.381, 2.6582, 0.9995, 0, ""], ["Tuft", -4.323, -10.146, 0.899, 0.0594, 0.9549, 0, ""], ["Tuft", -11.896, 5.921, 0.78, -2.0245, 1.0408, 0, ""], ["Step", -2.244, -27.246, 1.116, -0.4511, 0.3063, 0, ""], ["Gravel", -0.782, -6.892, 0.794, 0.8847, 0.387, 0, ""], ["Reed", -5.025, 14.426, 1.061, -1.9648, 1.2024, 0, ""], ["Sorrel", -3.383, 11.088, 1.001, 0.4371, 1.0705, 0, ""], ["Toadstools", 1.707, -10.785, 0.878, 0.5498, 0.5154, 0, ""], ["Reed", 4.068, -5.038, 0.99, -2.1746, 0.803, 0, ""], ["Shell", 3.072, 18.834, 0.249, -0.2293, 0.6331, 0, ""], ["Gravel", 1.744, -24.627, 1.142, -0.4467, 0.2541, 0, ""], ["Shell", 2.364, -20.484, 0.277, 2.5172, 0.7988, 0, ""], ["Reed", -11.413, 4.751, 0.763, 1.161, 1.0239, 0, ""], ["Reed", 5.126, 1.807, 0.952, 1.9001, 0.7094, 0, ""], ["Specks", -3.69, 16.498, 0.978, -1.1802, 0.8082, 0, ""], ["Tuft", 17.186, 8.11, 1.347, -1.6766, 0.6535, 0, ""], ["Specks", -8.98, 3.186, 0.858, -2.2288, 1.2051, 0, ""], ["Gravel", 5.322, -11.287, 0.483, -0.407, 1.0737, 0, ""], ["Step", 9.946, 13.403, 0.591, -2.7485, 0.5222, 0, ""], ["Toadstools", 16.688, 6.859, 1.378, -0.8628, 0.6201, 0, ""], ["Starfish", 4.597, -28.687, 0.192, 1.004, 0.984, 0, ""], ["Step", -7.192, -3.953, 2.096, -0.6642, 0.3295, 0, ""], ["Tuft", 10.972, 1.146, 1.51, 1.559, 0.9728, 0, ""], ["Reed", -14.273, -3.942, 2.31, -2.5512, 0.6702, 0, ""], ["Hedge", -7.717, -2.737, 2.142, 0.6846, 0.7148, 0, ""], ["Shell", -12.354, -11.456, 1.011, 0.606, 0.9539, 0, ""], ["Specks", 12.182, 5.347, 1.476, 0.0321, 1.2016, 0, ""], ["Reed", 16.014, 0.596, 1.358, -2.8698, 1.0735, 0, ""], ["Tuft", 6.061, 4.891, 0.989, 0.2136, 0.7272, 0, ""], ["Specks", 2.314, -10.455, 0.909, 1.6905, 0.8872, 0, ""], ["Starfish", 9.078, 13.375, 0.621, -3.0688, 0.6774, 0, ""], ["Tuft", 2.824, -25.222, 1.174, -1.5464, 0.5155, 0, ""], ["Reed", 6.634, 0.7, 1.016, 1.1323, 0.6369, 0, ""], ["Buttercup", 1.081, -6.785, 0.928, 1.002, 0.9828, 0, ""], ["Gravel", -20.117, 5.155, 0.741, -2.1037, 0.9323, 0, ""], ["Specks", -10.478, 7.3, 0.87, 2.1607, 1.2122, 0, ""], ["Gravel", 3.578, -23.301, 0.776, -1.3697, 0.8522, 0, ""], ["Reed", -20.436, 2.863, 0.673, 2.1701, 0.5401, 0, ""], ["Tuft", -19.903, 5.36, 0.76, 0.7707, 0.8828, 0, ""], ["Tuft", 12.598, -5.297, 1.628, -1.4608, 0.6325, 0, ""], ["Tuft", 8.449, 9.555, 1.118, -0.2308, 0.6302, 0, ""], ["Step", 13.084, 1.75, 1.617, 0.4643, 0.3695, 0, ""], ["Hedge", -12.812, 9.873, 0.82, -2.6137, 0.545, 0, ""], ["Gravel", -9.639, -13.678, 0.246, -3.1074, 1.1132, 0, ""], ["Tuft", 0.878, 9.642, 0.998, -1.5178, 0.915, 0, ""], ["Reed", -11.255, -5.063, 2.903, 1.6716, 1.089, 0, ""], ["Hedge", 9.425, -6.243, 1.586, -0.2061, 0.7289, 0, ""], ["Tuft", -11.771, 5.82, 0.785, -1.6998, 0.9442, 0, ""], ["Tuft", -9.022, -11.492, 2.05, 3.0954, 1.1025, 0, ""], ["Specks", 9.982, 4.891, 1.459, 0.4924, 0.6115, 0, ""], ["Specks", -14.199, 3.412, 0.91, 1.4715, 0.9741, 0, ""], ["Starfish", 4.165, -22.135, 0.272, -3.0672, 0.5305, 0, ""], ["Reed", -4.232, 8.559, 0.926, 2.699, 0.8309, 0, ""], ["Sorrel", -16.154, 8.833, 0.773, 2.807, 0.7369, 0, ""], ["Grass", 3.373, 11.631, 1.089, -1.7629, 0.8813, 0, ""], ["Specks", 3.691, 12.479, 1.097, -0.5613, 0.8659, 0, ""], ["Buttercup", -13.128, -0.949, 2.52, -2.9099, 0.6776, 0, ""], ["Specks", 7.734, -4.789, 1.554, -0.869, 0.7285, 0, ""], ["Tuft", -10.819, 0.118, 2.015, 1.5661, 0.8337, 0, ""], ["Tuft", -6.113, 3.115, 0.917, 1.2328, 0.903, 0, ""], ["Toadstools", -8.671, 12.584, 0.942, -0.4681, 0.5773, 0, ""], ["Reed", -5.537, 2.53, 0.926, 2.9087, 1.0641, 0, ""], ["Specks", -1.951, 7.245, 0.934, -2.8211, 0.5432, 0, ""], ["Tuft", -16.739, 1.737, 1.211, -1.6671, 0.5174, 0, ""], ["Step", -0.209, 2.025, 0.918, -2.1703, 0.4515, 0, ""], ["Aster", -5.354, 1.414, 0.923, 3.0835, 0.9719, 0, ""], ["Specks", 12.847, -10.407, 1.033, -1.9147, 0.7697, 0, ""], ["Gravel", -0.163, 8.908, 0.926, -0.1646, 0.4762, 0, ""], ["Reed", 10.221, -8.804, 1.501, -0.769, 1.1198, 0, ""], ["Aster", -6.154, 11.105, 0.967, -1.63, 0.5787, 0, ""], ["Tuft", 4.239, 15.121, 1.034, -0.9281, 0.5907, 0, ""], ["Gravel", -15.19, -5.11, 0.991, -1.1717, 0.7446, 0, ""], ["Buttercup", 7.697, 13.168, 0.811, -2.0901, 0.5622, 0, ""], ["Buttercup", 18.234, 9.252, 1.273, -0.9184, 0.6644, 0, ""], ["Sorrel", 2.686, -7.309, 0.974, -0.9453, 0.8467, 0, ""], ["Specks", 14.225, 3.629, 1.46, 1.4333, 0.9179, 0, ""], ["Specks", -7.368, 10.121, 0.931, 0.7456, 1.0195, 0, ""], ["Tuft", 6.002, 5.174, 0.989, 1.4116, 0.795, 0, ""], ["Specks", -11.256, 3.365, 0.884, 0.6399, 0.5345, 0, ""], ["Reed", -8.812, 10.583, 0.942, 0.7811, 1.1934, 0, ""], ["Step", 13.708, -11.227, 0.469, 0.3813, 0.5866, 0, ""], ["Specks", 10.958, -2.125, 1.568, 1.0661, 0.9799, 0, ""], ["Gravel", -16.189, -7.507, 0.247, 1.8289, 0.8426, 0, ""], ["Daisy", -13.369, 9.197, 0.828, 2.6713, 0.57, 0, ""], ["Specks", 13.887, -1.116, 1.498, -1.4874, 0.7884, 0, ""], ["Gravel", -19.781, 9.637, 0.385, 2.0508, 0.7381, 0, ""], ["Gravel", -2.806, 19.317, 0.218, 2.3176, 1.0234, 0, ""], ["Tuft", 4.68, -0.767, 0.997, 0.3497, 1.2157, 0, ""], ["Reed", -12.489, -4.909, 2.95, 0.6303, 0.7441, 0, ""], ["Step", -0.669, -9.575, 0.766, -0.3068, 0.2906, 0, ""], ["Tuft", 15.409, -4.752, 1.198, 1.6564, 0.8615, 0, ""], ["Tuft", -9.707, -1.248, 2.271, -2.13, 0.8547, 0, ""], ["Tuft", 8.963, 2.073, 1.166, 2.1044, 0.8422, 0, ""], ["Gravel", -19.387, 11.29, 0.182, -3.1287, 0.9114, 0, ""], ["Reed", -3.135, -7.157, 0.841, 0.3348, 0.6692, 0, ""], ["Step", 18.592, 0.175, 0.594, 2.9269, 0.3358, 0, ""], ["Reed", 18.235, 8.944, 1.261, -1.4562, 0.8914, 0, ""], ["Gravel", 0.054, -10.394, 0.79, 1.731, 0.4862, 0, ""], ["Starfish", 19.671, 10.736, 0.487, 2.2333, 1.0048, 0, ""], ["Reed", 18.414, 7.983, 1.138, 2.3961, 0.8073, 0, ""], ["Specks", 8.886, -8.836, 1.393, -2.6829, 0.5728, 0, ""], ["Reed", -4.269, 4.49, 0.952, -2.014, 0.9003, 0, ""], ["Starfish", 5.507, 17.101, 0.486, -0.5535, 1.0612, 0, ""], ["Reed", -2.409, 11.297, 0.997, -1.4998, 0.6787, 0, ""], ["Tuft", 1.728, 15.621, 1.065, 1.8173, 1.092, 0, ""], ["Tuft", 1.984, -3.338, 0.964, -2.9822, 0.5735, 0, ""], ["Specks", 0.157, 8.252, 0.941, 2.1587, 1.1512, 0, ""], ["Step", -5.081, -26.715, 0.193, 1.1169, 0.4328, 0, ""], ["Step", -1.618, 5.838, 0.918, 0.4377, 0.367, 0, ""], ["Reed", 15.079, -7.622, 1.562, 2.7903, 0.945, 0, ""], ["Reed", -10.878, -10.197, 2.911, 2.8425, 1.0306, 0, ""], ["Reed", 12.173, -7.5, 1.584, 2.8662, 0.5712, 0, ""], ["Tuft", 12.985, 0.337, 1.555, 3.0523, 1.0413, 0, ""], ["Reed", 7.896, -0.576, 1.318, -2.7126, 1.0745, 0, ""], ["Sorrel", -5.849, 10.596, 0.96, 2.7147, 0.6376, 0, ""], ["Daisy", -3.801, 9.682, 0.958, 1.7112, 0.9958, 0, ""], ["Sorrel", -8.098, -10.751, 2.204, -2.5527, 0.6206, 0, ""], ["Step", 4.546, 2.439, 0.921, 1.1274, 0.3887, 0, ""], ["Sorrel", 7.32, 1.944, 1.014, -0.0989, 1.097, 0, ""], ["Gravel", 0.068, -8.755, 0.781, -0.4328, 0.3744, 0, ""], ["Daisy", -13.704, -0.753, 2.416, -2.2726, 0.8239, 0, ""], ["Specks", 4.441, 13.377, 1.004, -1.7865, 0.7096, 0, ""], ["Specks", 7.254, 7.705, 1.051, 0.0943, 0.8084, 0, ""], ["Tuft", -16.365, 0.394, 1.715, 2.6793, 0.9108, 0, ""], ["Reed", -12.401, -7.548, 2.949, -2.5587, 0.5365, 0, ""], ["Tuft", -7.921, -7.901, 2.612, -0.0681, 1.144, 0, ""], ["Daisy", -14.16, 6.195, 0.784, 2.8268, 0.9284, 0, ""], ["Tuft", 11.041, -1.021, 1.551, 0.0162, 0.522, 0, ""], ["Reed", -18.075, 7.856, 0.834, 0.2657, 0.9948, 0, ""], ["Daisy", 7.253, 0.954, 1.055, 2.4508, 0.6067, 0, ""], ["Specks", -1.643, 0.725, 0.951, 2.4512, 0.7456, 0, ""], ["Reed", 8.086, -4.261, 1.567, 0.3836, 0.5178, 0, ""], ["Tuft", 2.685, -0.749, 0.958, -2.0797, 1.0772, 0, ""], ["Step", 4.686, 3.268, 0.924, 2.8788, 0.5094, 0, ""], ["Gravel", -15.955, 10.849, 0.469, 1.6449, 0.9833, 0, ""], ["Toadstools", 5.761, 7.089, 1.028, 0.6626, 0.6837, 0, ""], ["Sorrel", 16.465, 9.061, 1.382, 0.8798, 0.6993, 0, ""], ["Tuft", -6.871, 5.875, 0.951, -0.5265, 0.7962, 0, ""], ["Step", 0.262, 0.08, 0.918, -1.3447, 0.5114, 0, ""], ["Tuft", -12.859, -1.674, 2.711, -2.7325, 0.8934, 0, ""], ["Specks", -15.24, -1.541, 2.617, -1.5798, 0.6167, 0, ""], ["Step", -0.196, 12.981, 1.09, -2.8622, 0.5198, 0, ""], ["Specks", -18.43, -2.081, 1.546, -1.5506, 0.8071, 0, ""], ["Grass", 10.495, 11.41, 1.171, -1.8532, 0.9376, 0, ""], ["Toadstools", 8.929, 11.849, 0.969, -3.1244, 0.8203, 0, ""], ["Reed", 14.289, -5.505, 1.676, -0.2736, 1.0008, 0, ""], ["Reed", -3.335, 6.385, 0.954, -2.2936, 0.7637, 0, ""], ["Reed", 2.46, -24.11, 1.139, 3.1382, 0.8232, 0, ""], ["Sorrel", -13.395, 9.697, 0.831, -0.4407, 0.9555, 0, ""], ["Step", 0.527, 14.744, 1.102, -2.9154, 0.3792, 0, ""], ["Gravel", 20.607, -1.387, 0.22, -2.0053, 0.7196, 0, ""], ["Specks", -9.969, 11.497, 0.868, -0.3035, 0.8774, 0, ""], ["Poppy", 15.434, 10.409, 1.396, 0.0704, 1.1478, 0, ""], ["Reed", 11.72, 7.747, 1.429, 0.8801, 0.9476, 0, ""], ["Shell", 17.516, 11.602, 0.746, 2.9173, 0.6123, 0, ""], ["Gravel", -7.529, 16.819, 0.573, -1.1929, 0.8879, 0, ""], ["Specks", -2.79, -7.508, 0.805, 2.6579, 0.5662, 0, ""], ["Tuft", 1.86, -6.214, 0.942, 0.2186, 0.5433, 0, ""], ["Reed", -3.23, 5.289, 0.952, 0.1814, 0.5436, 0, ""], ["Reed", -18.249, 2.828, 1.009, -0.4748, 0.5274, 0, ""], ["Specks", -14.452, -4.277, 1.95, 2.8816, 1.1138, 0, ""], ["Starfish", 20.328, 2.815, 0.355, -0.0532, 0.6982, 0, ""], ["Shell", 18.062, -9.821, 0.145, 1.1911, 0.7221, 0, ""], ["Gravel", -4.672, -22.253, 0.18, 2.0653, 0.6352, 0, ""], ["Daisy", -4.232, 3.976, 0.952, 0.6831, 1.0777, 0, ""], ["Tuft", -13.867, -7.796, 2.499, -0.4048, 0.9786, 0, ""], ["Specks", -9.236, -7.965, 2.893, -0.0887, 0.6601, 0, ""], ["Tuft", -4.214, 4.829, 0.952, -1.3871, 0.9297, 0, ""], ["Tuft", 0.279, 0.616, 0.935, -0.3205, 0.697, 0, ""], ["Step", -15.005, -6.345, 0.995, -0.7727, 0.5145, 0, ""], ["Reed", 5.237, -2.709, 1.131, -0.1208, 0.9189, 0, ""], ["Tuft", 12.707, -9.217, 1.544, -2.8704, 0.9217, 0, ""], ["Tuft", -7.412, -5.738, 2.411, 1.9155, 0.6923, 0, ""], ["Tuft", 0.9, 7.769, 0.954, 0.4595, 0.7554, 0, ""], ["Shell", -2.613, -30.098, 0.334, 1.8251, 1.0675, 0, ""], ["Gravel", 0.348, -7.95, 0.795, 2.6595, 0.4094, 0, ""], ["Step", -4.848, -0.163, 0.888, -0.0925, 0.4954, 0, ""], ["Reed", -7.522, 4.105, 0.912, 1.1331, 0.8287, 0, ""], ["Tuft", 15.27, -0.854, 1.462, -0.5975, 0.9493, 0, ""], ["Sorrel", 15.779, 2.509, 1.437, 1.992, 0.5433, 0, ""], ["Specks", 3.196, -9.812, 0.94, -1.3705, 0.9107, 0, ""], ["Gravel", -0.859, 9.15, 0.929, -1.8443, 0.4931, 0, ""], ["Sorrel", -13.261, 6.175, 0.791, 0.6259, 0.7085, 0, ""], ["Tuft", 9.205, 4.933, 1.371, -0.1821, 0.8766, 0, ""], ["Tuft", 2.964, 16.967, 0.794, -0.1556, 0.9655, 0, ""], ["Specks", 3.261, -2.064, 0.979, -0.7887, 0.5373, 0, ""], ["Step", 2.54, 2.216, 0.919, -1.9548, 0.441, 0, ""], ["Gravel", 11.119, -11.105, 0.614, 2.249, 1.1269, 0, ""], ["Daisy", -10.78, 5.443, 0.799, 3.1218, 0.8071, 0, ""], ["Step", 0.258, -1.408, 0.923, -0.7387, 0.2235, 0, ""], ["Specks", 5.018, -8.462, 1.054, -2.7008, 0.8231, 0, ""], ["Tuft", -12.273, 8.772, 0.843, -2.9907, 0.5372, 0, ""], ["Gravel", 18.48, -1.064, 0.719, 3.0945, 0.8847, 0, ""], ["Daisy", 4.837, -8.555, 1.043, 0.9641, 0.9641, 0, ""], ["Shell", -16.173, -9.069, 0.206, -2.9592, 0.9198, 0, ""], ["Hedge", 8.142, 11.031, 0.989, -1.5333, 0.6759, 0, ""], ["Grass", 11.386, -4.61, 1.677, -1.0181, 0.8039, 0, ""], ["Specks", -11.247, -4.478, 2.854, -0.203, 0.7245, 0, ""], ["Reed", -4.981, -5.426, 1.379, -2.8726, 0.8228, 0, ""], ["Specks", 9.958, -3.709, 1.623, 0.6703, 1.2046, 0, ""], ["Tuft", -4.753, 5.489, 0.949, -2.9195, 1.0836, 0, ""], ["Tuft", -7.439, 7.106, 0.899, 1.4508, 0.6171, 0, ""], ["Reed", 13.087, 5.4, 1.455, 3.0643, 1.0102, 0, ""], ["Tuft", -16.75, 9.219, 0.807, 3.1263, 0.9452, 0, ""], ["Specks", 1.937, 9.112, 1.004, 2.081, 0.9928, 0, ""], ["Gravel", 5.476, 18.396, 0.229, -1.8075, 0.6144, 0, ""], ["Poppy", 17.632, 6.075, 1.301, -2.7716, 1.0857, 0, ""], ["Specks", 10.491, 11.05, 1.233, -0.2744, 1.0335, 0, ""], ["Tuft", -5.802, 11.349, 0.986, -2.8518, 1.0478, 0, ""], ["Gravel", -21.708, 8.519, 0.2, -2.3119, 1.0747, 0, ""], ["Step", 0.318, 0.172, 0.918, 3.1403, 0.4897, 0, ""], ["Gravel", 17.035, -7.106, 0.451, 1.3688, 0.7248, 0, ""], ["Step", 8.858, 14.133, 0.453, -2.7491, 0.3639, 0, ""], ["Specks", -15.543, 3.443, 0.927, 1.4928, 0.7575, 0, ""], ["Specks", 0.754, -3.987, 0.945, -1.999, 0.5243, 0, ""], ["Tuft", -17.32, 8.538, 0.818, -2.173, 0.8983, 0, ""], ["Reed", -15.369, 4.138, 0.913, 1.6155, 1.043, 0, ""], ["Buttercup", -17.143, -0.153, 1.815, 0.9832, 0.7675, 0, ""], ["Reed", 9.434, -2.901, 1.582, 1.412, 0.8659, 0, ""], ["Reed", 1.39, -6.164, 0.943, -0.1823, 1.1924, 0, ""], ["Reed", -6.521, -1.944, 1.369, 1.5556, 0.6397, 0, ""], ["Tuft", 4.66, 15.968, 0.987, 0.7741, 1.0848, 0, ""], ["Gravel", -3.773, -1.376, 0.894, -2.2257, 0.368, 0, ""], ["Specks", -6.513, 7.867, 0.925, -1.2877, 0.8346, 0, ""], ["Reed", 17.289, 9.532, 1.422, -2.7001, 0.6387, 0, ""], ["Tuft", 10.034, 5.979, 1.485, 0.2672, 1.092, 0, ""], ["Reed", 18.444, 5.777, 1.011, -1.5177, 0.6329, 0, ""], ["Reed", -10.713, 3.356, 0.864, 0.2427, 0.8292, 0, ""], ["Tuft", -17.417, 9.063, 0.81, -1.9747, 0.7933, 0, ""], ["Specks", -17.435, 9.521, 0.77, 0.7158, 0.8545, 0, ""], ["Specks", -16.503, -2.568, 2.583, -2.4389, 1.0611, 0, ""], ["Specks", -7.282, 1.534, 0.914, 0.3786, 1.108, 0, ""], ["Grass", 15.906, 8.268, 1.387, 2.5597, 0.7251, 0, ""], ["Shell", -21.861, 5.006, 0.326, 0.6149, 0.8899, 0, ""], ["Tuft", -2.956, -28.436, 1.001, 1.7006, 0.652, 0, ""], ["Aster", 12.138, 11.605, 1.078, -3.1314, 1.0942, 0, ""], ["Poppy", 4.803, 0.186, 0.981, -1.5747, 0.705, 0, ""], ["Reed", 17.584, 3.302, 1.268, 2.7549, 0.6096, 0, ""], ["Tuft", -10.876, 7.332, 0.839, 2.4714, 0.6845, 0, ""], ["Reed", 15.55, 3.347, 1.484, -0.3214, 1.1909, 0, ""], ["Starfish", 19.4, 12.205, 0.252, -2.2265, 0.5838, 0, ""], ["Gravel", 17.095, -10.171, 0.308, 1.1859, 0.5361, 0, ""], ["Tuft", -3.983, 8.541, 0.933, -1.9931, 0.94, 0, ""], ["Gravel", -17.81, -4.483, 0.226, -0.3912, 0.7666, 0, ""], ["Specks", -5.62, 7.93, 0.933, -1.5554, 0.5935, 0, ""], ["Specks", 9.514, 12.469, 0.877, 1.4553, 0.6309, 0, ""], ["Gravel", -13.197, 3.209, 0.945, -2.7801, 0.3276, 0, ""], ["Tuft", 1.616, -10.726, 0.877, 0.3507, 1.175, 0, ""], ["Step", -0.73, -3.715, 0.897, 1.3979, 0.478, 0, ""], ["Gravel", 15.515, 13.381, 0.128, 0.1823, 1.0302, 0, ""], ["Starfish", -8.116, 17.361, 0.315, -2.4572, 1.0069, 0, ""], ["Aster", -1.547, -9.758, 0.766, 2.6793, 0.8461, 0, ""], ["Tuft", -18.333, 4.742, 1.049, -0.4314, 0.5707, 0, ""], ["Tuft", -4.773, 6.163, 0.94, -1.0389, 0.6615, 0, ""], ["Gravel", -13.004, 2.77, 1.078, 1.7601, 0.4092, 0, ""], ["Gravel", -15.765, 12.047, 0.143, -2.5214, 1.1733, 0, ""], ["Hedge", -16.091, -0.291, 2.071, 1.3898, 0.3648, 0, ""], ["Specks", -15.283, 6.892, 0.78, -1.8244, 0.524, 0, ""], ["Tuft", 4.241, -7.963, 0.993, 0.3249, 0.8499, 0, ""], ["Tuft", -9.799, -11.835, 1.703, 2.3249, 1.061, 0, ""], ["Specks", 0.735, -2.635, 0.945, -0.7417, 1.1346, 0, ""], ["Gravel", 4.556, -28.981, 0.214, -2.9419, 0.7331, 0, ""], ["Specks", 6.422, -5.467, 1.352, 2.3208, 0.7127, 0, ""], ["Reed", 16.354, 6.84, 1.368, -1.6414, 1.1952, 0, ""], ["Hedge", 13.426, 0.113, 1.539, -1.3742, 0.4879, 0, ""], ["Specks", 1.907, 10.367, 1.055, -0.2016, 0.9264, 0, ""], ["Starfish", -13.553, -11.952, 0.262, 2.9489, 0.5353, 0, ""], ["Buttercup", -1.622, 12.87, 1.115, 1.4865, 1.0688, 0, ""], ["Reed", -6.406, 2.619, 0.906, 0.8, 0.6201, 0, ""], ["Specks", 16.725, 3.231, 1.371, 2.3239, 0.8471, 0, ""], ["Specks", -9.889, 7.736, 0.898, 0.068, 0.7879, 0, ""], ["Specks", 15.818, 7.588, 1.36, 2.6459, 0.6377, 0, ""], ["Step", 3.565, 2.896, 0.932, 0.483, 0.4361, 0, ""], ["Daisy", 7.776, -8.347, 1.322, 0.6624, 0.8565, 0, ""], ["Tuft", -7.243, -10.631, 1.896, -1.1533, 1.1021, 0, ""], ["Daisy", -15.79, 2.431, 1.094, 2.4676, 0.6366, 0, ""], ["Gravel", -6.228, -0.328, 0.953, -1.4597, 0.3086, 0, ""], ["Step", -2.644, -26.529, 1.085, 1.4677, 0.2416, 0, ""], ["Gravel", -2.828, -29.833, 0.42, -1.4528, 0.9228, 0, ""], ["Specks", 17.958, -0.656, 0.858, 2.3719, 1.0369, 0, ""], ["Specks", -3.111, 10.204, 0.98, -0.0149, 0.578, 0, ""], ["Reed", 5.713, 10.779, 1.09, 2.1933, 1.1024, 0, ""], ["Shell", 21.081, 5.301, 0.265, -0.6942, 0.5835, 0, ""], ["Toadstools", 10.767, 5.168, 1.485, 2.7152, 0.7345, 0, ""], ["Shell", 19.03, 1.727, 0.573, 1.9516, 0.5505, 0, ""], ["Tuft", 1.378, 15.41, 1.075, -2.1461, 1.0927, 0, ""], ["Daisy", -18.189, 6.51, 0.924, -1.8606, 0.8454, 0, ""], ["Specks", 12.671, -7.085, 1.614, 1.4411, 1.1441, 0, ""], ["Tuft", 12.56, -2.773, 1.521, 0.487, 1.013, 0, ""], ["Specks", 3.06, -3.987, 0.985, 0.2604, 0.7788, 0, ""], ["Gravel", -0.305, -4.287, 0.897, -2.8787, 0.2863, 0, ""], ["Hedge", -9.537, 0.033, 1.784, -1.5362, 0.5601, 0, ""], ["Specks", -5.245, -8.119, 1.467, -1.5742, 1.1903, 0, ""], ["Specks", -2.766, 5.397, 0.939, 2.4906, 0.7931, 0, ""], ["Daisy", 4.354, 10.927, 1.067, -2.0039, 1.0917, 0, ""], ["Specks", -4.13, -3.982, 1.023, -2.2862, 1.1349, 0, ""], ["Tuft", -10.156, -8.618, 2.945, -0.3423, 0.6157, 0, ""], ["Gravel", 14.273, -10.213, 0.96, -2.5854, 0.6262, 0, ""], ["Reed", -19.259, 4.111, 1.023, 0.8746, 0.7674, 0, ""], ["Gravel", -8.304, -4.634, 2.608, -2.7348, 0.3549, 0, ""], ["Sorrel", 16.841, 9.36, 1.409, 1.8801, 0.6355, 0, ""], ["Starfish", -22.073, 4.294, 0.311, -0.0239, 1.1868, 0, ""], ["Hedge", 10.535, -3.879, 1.67, 1.4156, 0.6956, 0, ""], ["Step", -10.408, -12.377, 1, 0.482, 0.2699, 0, ""], ["Step", 11.167, 14.662, 0.24, 1.019, 0.3984, 0, ""], ["Poppy", 3.524, -5.344, 0.968, -2.201, 0.7889, 0, ""], ["Reed", 5.073, 6.195, 0.977, -1.0823, 0.6094, 0, ""], ["Tuft", -15.149, 0.456, 1.906, -0.5285, 1.0383, 0, ""], ["Gravel", 0.521, 14.091, 1.136, 0.5398, 0.4018, 0, ""], ["Tuft", -13.832, -3.541, 2.724, -0.2263, 0.6525, 0, ""], ["Specks", 10.309, 1.46, 1.411, 1.5934, 0.6281, 0, ""], ["Gravel", -0.91, 7.354, 0.918, -1.059, 0.3881, 0, ""], ["Step", -13.503, 2.942, 1.025, 1.1724, 0.3839, 0, ""], ["Daisy", 8.306, -7.362, 1.451, 0.2914, 0.7821, 0, ""], ["Reed", 1.132, 15.034, 1.078, 1.7518, 0.5781, 0, ""], ["Reed", 1.142, -8.961, 0.908, 2.0371, 0.7817, 0, ""], ["Reed", -2.318, -8.988, 0.752, -1.1044, 1.0696, 0, ""], ["Starfish", -17.735, -4.587, 0.204, 2.4809, 1.1182, 0, ""], ["Starfish", 4.077, -27.788, 0.322, 2.8478, 0.6413, 0, ""], ["Buttercup", 6.575, -4.597, 1.391, -1.0146, 0.5277, 0, ""], ["Specks", 10.22, -6.771, 1.613, 0.9364, 1.1296, 0, ""], ["Aster", 8.317, 6.119, 1.221, -3.1253, 0.7609, 0, ""], ["Tuft", 14.478, 3.424, 1.481, 1.5355, 1.1707, 0, ""], ["Gravel", -9.126, 0.881, 1.305, -1.7565, 0.3749, 0, ""], ["Aster", -4.669, 11.478, 1.007, -1.2456, 1.0239, 0, ""], ["Tuft", -2.92, 10.545, 0.993, -1.8231, 0.6143, 0, ""], ["Tuft", -2.549, 8.746, 0.963, 1.2946, 1.0151, 0, ""], ["Specks", 3.21, 16.46, 0.982, 0.513, 0.9019, 0, ""], ["Tuft", 3.692, 16.374, 0.996, 0.6299, 0.7258, 0, ""], ["Reed", -8.517, -7.823, 2.773, -0.961, 0.8405, 0, ""], ["Poppy", 13.317, 6.658, 1.451, 2.6103, 0.8743, 0, ""], ["Grass", -1.081, 15.763, 1.007, 2.2613, 1.0401, 0, ""], ["Gravel", -2.178, -0.883, 0.914, 2.2061, 0.2372, 0, ""], ["Grass", -11.711, 0.253, 2.077, -0.3361, 1.0497, 0, ""], ["Tuft", 4.194, -4.848, 0.996, -2.456, 0.8758, 0, ""], ["Specks", 11.851, -5.8, 1.633, 1.7764, 0.9001, 0, ""], ["Poppy", 11.697, 4.723, 1.468, -0.0825, 1.1092, 0, ""], ["Reed", -9.728, -3.013, 2.721, 2.8832, 1.1799, 0, ""], ["Step", 1.7, -21.168, 0.732, -0.1485, 0.3043, 0, ""], ["Reed", 12.236, 3.422, 1.558, 1.1177, 1.0488, 0, ""], ["Tuft", 4.024, 12.549, 1.067, -1.9191, 1.1423, 0, ""], ["Hedge", 2.452, 9.191, 1.009, 2.1478, 0.4254, 0, ""], ["Reed", 13.377, 5.473, 1.453, -0.7214, 0.9264, 0, ""], ["Starfish", -3.825, -12.389, 0.386, 1.4966, 0.995, 0, ""], ["Reed", -11.696, 4.457, 0.779, -1.1499, 0.7872, 0, ""], ["Specks", 14.213, -4.823, 1.627, -1.3945, 1.1918, 0, ""], ["Reed", -6.511, 6.056, 0.943, 1.6577, 1.0835, 0, ""], ["Sorrel", -5.893, -9.128, 1.627, -2.7841, 0.8387, 0, ""], ["Gravel", 7.696, 16.094, 0.277, -0.6955, 0.8211, 0, ""], ["Specks", 10.247, 9.49, 1.321, 2.2926, 1.177, 0, ""], ["Reed", -2.756, -6.166, 0.811, -1.1554, 0.5404, 0, ""], ["Tuft", 3.865, 15.861, 1.061, 0.6493, 0.5954, 0, ""], ["Reed", 8.269, 6.456, 1.205, -1.0579, 0.6646, 0, ""], ["Tuft", -12.577, -0.57, 2.428, 1.9255, 0.8701, 0, ""], ["Specks", 8.005, -4.967, 1.552, -0.7809, 1.2005, 0, ""], ["Reed", -2.073, 9.541, 0.971, -0.1883, 1.1554, 0, ""], ["Specks", 3.173, 6.789, 0.953, -0.2309, 1.0566, 0, ""], ["Gravel", -2.179, -12.958, 0.608, -3.106, 0.7114, 0, ""], ["Specks", 5.353, 15.518, 0.909, 2.184, 0.5209, 0, ""], ["Specks", -3.926, 6.722, 0.954, 1.789, 0.5631, 0, ""], ["Buttercup", 9.792, -6.834, 1.596, -1.4883, 1.1937, 0, ""], ["Reed", 8.046, 8.445, 1.14, 0.4297, 0.7997, 0, ""], ["Reed", -5.1, -5.98, 1.485, 0.9567, 0.8021, 0, ""], ["Gravel", -1.244, -4.609, 0.877, 1.4837, 0.5229, 0, ""], ["Grass", 10.93, 7.6, 1.469, 0.6917, 0.906, 0, ""], ["Tuft", -12.781, -7.602, 2.973, -1.8406, 0.8913, 0, ""], ["Tuft", -7.943, 12.205, 0.946, 3.0678, 1.1143, 0, ""], ["Daisy", 11.295, 7.426, 1.455, 0.5979, 0.9676, 0, ""], ["Daisy", 6.506, 5.712, 1.017, 1.9795, 1.0238, 0, ""], ["Step", 0.072, 13.166, 1.088, 0.0433, 0.2991, 0, ""], ["Specks", 18.278, 10.438, 1.094, 2.2115, 0.9753, 0, ""], ["Gravel", -7.643, 0.38, 1.113, -2.9945, 0.3882, 0, ""], ["Gravel", -16.129, 11.486, 0.284, -0.563, 1.0815, 0, ""], ["Step", -19.773, 6.386, 0.667, -0.8992, 0.4668, 0, ""], ["Reed", -12.407, 6.316, 0.774, -1.1423, 0.8864, 0, ""], ["Tuft", 5.951, -8.544, 1.135, -2.3112, 0.6427, 0, ""], ["Tuft", -10.82, -0.64, 2.295, 0.655, 0.5953, 0, ""], ["Specks", -13.528, -2.89, 2.82, 0.2716, 0.9058, 0, ""], ["Tuft", -16.957, 6.582, 0.886, -2.5254, 1.0798, 0, ""], ["Starfish", 16.873, -6.704, 0.487, 1.3214, 0.7343, 0, ""], ["Gravel", 20.827, -2.045, 0.1, 0.916, 1.0215, 0, ""], ["Step", 0.899, 6.197, 0.919, 1.5721, 0.3363, 0, ""], ["Tuft", 14.811, 0.552, 1.526, -1.3948, 0.8761, 0, ""], ["Step", -2.335, -27.359, 1.117, 1.7397, 0.5195, 0, ""], ["Buttercup", -14.692, 3.105, 0.998, -1.9778, 0.8628, 0, ""], ["Tuft", 13.761, -2.121, 1.536, 2.4096, 0.8404, 0, ""], ["Reed", -11.821, -4.41, 2.91, -1.551, 0.5726, 0, ""], ["Tuft", 6.416, 14.633, 0.799, 2.1642, 0.7335, 0, ""], ["Reed", 2.633, -28.56, 1.039, -0.962, 1.0314, 0, ""], ["Shell", 19.705, 5.786, 0.537, -0.5014, 1.1833, 0, ""], ["Specks", 6.865, -5.606, 1.397, 0.172, 0.5156, 0, ""], ["Tuft", -5.832, -11.313, 1.038, 0.3126, 0.7314, 0, ""], ["Hedge", 11.709, 6.474, 1.482, 1.6456, 0.7837, 0, ""], ["Sorrel", -4.159, 16.147, 1.084, -2.4406, 0.8899, 0, ""], ["Specks", 6.543, 5.136, 1.007, 2.0519, 0.8867, 0, ""], ["Tuft", -7.253, 16.036, 0.837, -2.7908, 0.9709, 0, ""], ["Specks", 17.611, 7.636, 1.328, -2.721, 0.7112, 0, ""], ["Reed", -3.161, 8.931, 0.952, 2.354, 0.9089, 0, ""], ["Reed", -2.654, -23.088, 1.059, -0.6302, 0.9424, 0, ""], ["Specks", -2.795, -8.826, 0.748, 0.227, 0.7291, 0, ""], ["Reed", 6.174, -6.121, 1.297, -2.0016, 1.1644, 0, ""], ["Daisy", -6.432, 14.872, 1.006, -0.1264, 0.9025, 0, ""], ["Reed", 7.323, 12.936, 0.927, -0.2185, 0.737, 0, ""], ["Gravel", 0.065, 1.502, 0.918, 0.3817, 0.2272, 0, ""], ["Tuft", -8.364, -1.071, 1.858, -3.1094, 1.0915, 0, ""], ["Gravel", 3.429, -29.73, 0.385, 2.2434, 1.1886, 0, ""], ["Reed", -10.872, -7.162, 2.855, 1.7017, 0.8764, 0, ""], ["Specks", 14.738, -4.716, 1.536, 0.2042, 1.1002, 0, ""], ["Grass", -10.645, -6.928, 2.845, -0.4403, 0.8479, 0, ""], ["Reed", 8.715, -4.31, 1.6, -0.1925, 1.1353, 0, ""], ["Tuft", -5.078, -4.095, 1.273, 1.4766, 1.0812, 0, ""], ["Specks", 18.372, 9.176, 1.222, -1.0317, 0.893, 0, ""], ["Specks", 13.141, -5.312, 1.65, -1.8432, 0.9474, 0, ""], ["Daisy", 13.735, -9.887, 1.27, 2.5647, 0.6141, 0, ""], ["Reed", -1.634, 14.044, 1.13, -0.8888, 0.9947, 0, ""], ["Gravel", -8.511, 16.088, 0.519, 0.1336, 0.7614, 0, ""], ["Reed", -13.381, 0.186, 2.13, -2.202, 0.9625, 0, ""], ["Reed", -4.84, 4.482, 0.952, 1.9646, 0.6142, 0, ""], ["Specks", 1.56, 14.331, 1.11, -2.7232, 0.7402, 0, ""], ["Specks", -15.415, 5.833, 0.821, -1.1695, 0.8426, 0, ""], ["Buttercup", 15.911, -2.478, 1.458, 0.7126, 0.8835, 0, ""], ["Tuft", -6.766, 14.646, 0.97, 2.4638, 1.0951, 0, ""], ["Starfish", -19.413, 9.545, 0.454, 0.6209, 1.0525, 0, ""], ["Tuft", 16.016, 4.149, 1.428, -0.5682, 1.1684, 0, ""], ["Daisy", 18.565, 2.804, 0.867, 0.0636, 0.9454, 0, ""], ["Specks", 2.685, 7.096, 0.952, 1.5942, 0.8122, 0, ""], ["Daisy", -6.072, 5.132, 0.948, -2.7747, 0.7917, 0, ""], ["Tuft", 17.133, 3.237, 1.325, -0.2363, 0.6883, 0, ""], ["Daisy", -8.252, -7.438, 2.726, -2.7824, 0.5373, 0, ""], ["Sorrel", 2.429, -23.73, 1.152, -0.1259, 1.0083, 0, ""], ["Specks", 7.16, -7.108, 1.405, -2.5674, 1.0684, 0, ""], ["Sorrel", 0.66, 16.901, 0.605, -3.0336, 0.6688, 0, ""], ["Specks", 6.581, -7.87, 1.269, -1.4031, 1.029, 0, ""], ["Reed", -6.373, 6.651, 0.932, -2.2033, 0.8345, 0, ""], ["Specks", -15.59, 5.033, 0.866, 0.3429, 0.7731, 0, ""], ["Tuft", 4.504, 10.257, 1.062, 2.6821, 1.2124, 0, ""], ["Reed", -16.81, -1.533, 2.426, 0.2815, 0.5751, 0, ""], ["Gravel", -10.796, 13.73, 0.445, -0.1379, 1.0473, 0, ""], ["Reed", 10.079, 10.293, 1.257, 3.0528, 0.5599, 0, ""], ["Gravel", -14.247, 11.177, 0.4, 2.8381, 0.5195, 0, ""], ["Step", -5.57, -24.102, 0.231, 1.8071, 0.4649, 0, ""], ["Gravel", 2.252, -27.544, 1.152, 1.1763, 0.2834, 0, ""], ["Tuft", -16.604, 2.393, 1.072, -1.5535, 0.8833, 0, ""], ["Reed", -17.278, 6.652, 0.914, -0.9611, 0.5178, 0, ""], ["Tuft", -11.723, -10.037, 2.788, -3.0641, 0.807, 0, ""], ["Tuft", 3.25, 8.587, 0.997, -3.0747, 0.81, 0, ""], ["Aster", 5.455, 8.535, 1.034, -0.1321, 0.853, 0, ""], ["Poppy", -15.018, 6.644, 0.779, -2.2594, 0.6165, 0, ""], ["Specks", 3.595, 12.374, 1.107, -0.8129, 1.0824, 0, ""], ["Gravel", -20.079, 8.681, 0.41, -1.7601, 0.6344, 0, ""], ["Aster", 9.839, -8.378, 1.534, 2.3646, 0.7847, 0, ""], ["Specks", -8.252, -6.445, 2.746, -1.4168, 1.0271, 0, ""], ["Tuft", 11.534, 0.794, 1.57, 2.2052, 0.9212, 0, ""], ["Tuft", -2.734, -7.157, 0.816, -2.4689, 0.8179, 0, ""], ["Step", -10.385, 1.26, 1.455, -2.6828, 0.2635, 0, ""], ["Reed", -3.707, -11.181, 0.686, -2.9153, 1.1166, 0, ""], ["Reed", -13.82, 10.627, 0.607, -0.1436, 0.769, 0, ""], ["Specks", -8.394, 8.194, 0.889, -2.0997, 1.0058, 0, ""], ["Reed", 4.946, 12.724, 1.011, -0.1823, 0.8284, 0, ""], ["Step", -14.842, -6.782, 1.244, -2.2001, 0.457, 0, ""], ["Gravel", -11.375, 11.956, 0.551, -2.6663, 0.7712, 0, ""], ["Reed", 13.174, -5.973, 1.651, -0.5664, 0.5506, 0, ""], ["Step", 14.394, -10.707, 0.631, 3.0736, 0.4946, 0, ""], ["Aster", -1.37, 15.007, 1.1, 2.0905, 0.779, 0, ""], ["Buttercup", 2.267, 8.887, 0.998, 1.3574, 1.0807, 0, ""], ["Shell", -20.7, 3.84, 0.648, -2.6336, 0.6527, 0, ""], ["Tuft", -13.486, 6.314, 0.79, -1.8541, 0.9027, 0, ""], ["Step", 0.057, 14.36, 1.143, -2.4958, 0.2892, 0, ""], ["Toadstools", -3.588, 16.217, 1.017, -1.9056, 0.659, 0, ""], ["Sorrel", -12.685, -7.985, 2.981, 2.1716, 0.9581, 0, ""], ["Gravel", -3.949, -30.048, 0.26, -1.0907, 0.9013, 0, ""], ["Gravel", -1.068, 6.911, 0.918, -2.4392, 0.4686, 0, ""], ["Reed", 17.676, 3.315, 1.249, 0.3918, 1.195, 0, ""], ["Shell", -4.379, -30.094, 0.165, 0.4466, 0.557, 0, ""], ["Reed", 1.124, 15.698, 1.028, 0.5592, 1.1297, 0, ""], ["Gravel", 18.254, -1.973, 0.726, 2.4567, 0.5326, 0, ""], ["Tuft", 8.007, 0.229, 1.204, 0.6139, 1.1447, 0, ""], ["Specks", -3.04, -28.026, 1.016, -0.3849, 0.5349, 0, ""], ["Tuft", 3.073, 16.368, 1.011, -2.7267, 1.0461, 0, ""], ["Specks", 8.245, 12.079, 0.916, 2.8877, 1.1217, 0, ""], ["Reed", 8.479, 6.208, 1.247, -2.2475, 0.7147, 0, ""], ["Tuft", -4.409, -6.691, 1.22, 1.0547, 1.1896, 0, ""], ["Gravel", 19.805, 11.219, 0.364, 0.8121, 0.8637, 0, ""], ["Hedge", -3.859, -25.133, 0.983, -1.1419, 0.3564, 0, ""], ["Hedge", -14.876, -3.831, 2.015, -1.1405, 0.8287, 0, ""], ["Hedge", -8.432, 3.423, 0.862, 3.0454, 0.6039, 0, ""], ["Tuft", 2.918, 7.77, 0.961, -3.0157, 1.1649, 0, ""], ["Grass", 13.536, -4.362, 1.634, 2.6098, 0.6668, 0, ""], ["Starfish", -11.373, 11.5, 0.61, 0.2592, 0.923, 0, ""], ["Shell", 8.012, 14.058, 0.587, -3.0946, 0.9431, 0, ""], ["Tuft", 14.351, 7.129, 1.419, 0.3287, 0.5718, 0, ""], ["Gravel", -15.137, -9.71, 0.477, 1.0177, 0.6766, 0, ""], ["Tuft", -13.048, -0.572, 2.407, 0.5144, 0.7761, 0, ""], ["Grass", 8.78, -5.744, 1.563, 0.1461, 0.5283, 0, ""], ["Poppy", 13.142, -5.95, 1.65, 0.9011, 1.1635, 0, ""], ["Tuft", 11.932, 0.137, 1.563, -2.4277, 1.0741, 0, ""], ["Reed", -7.017, 1.81, 0.902, -1.8482, 0.7669, 0, ""], ["Starfish", -22.043, 1.638, 0.267, -2.9427, 0.9864, 0, ""], ["Tuft", -6.086, -4.353, 1.701, 3.0597, 0.7688, 0, ""], ["Gravel", -3.071, 1.487, 0.919, -0.0829, 0.2874, 0, ""], ["Gravel", -19.985, -3.565, 0.22, -2.198, 0.6408, 0, ""], ["Reed", 7.616, 1.719, 1.041, -0.1496, 0.7027, 0, ""], ["Gravel", -3.106, 1.142, 0.918, 2.4982, 0.526, 0, ""], ["Tuft", -15.645, 0.631, 1.77, 1.2913, 1.1766, 0, ""], ["Reed", -3.224, 16.077, 0.99, 2.4684, 0.8092, 0, ""], ["Gravel", -0.954, 9.336, 0.931, -0.9776, 0.2684, 0, ""], ["Tuft", -8.072, 12.385, 0.95, 1.9012, 0.7662, 0, ""], ["Tuft", -17.012, 6.5, 0.9, 1.965, 1.1003, 0, ""], ["Daisy", 3.192, -23.117, 0.906, -1.9776, 1.1187, 0, ""], ["Step", 8.541, 4.157, 1.155, 2.2737, 0.2231, 0, ""], ["Reed", -20.04, 4.947, 0.785, -0.4126, 0.5154, 0, ""], ["Step", -11.099, -5.735, 2.857, -0.7343, 0.2693, 0, ""], ["Tuft", 11.538, -1.315, 1.521, 0.0559, 1.0779, 0, ""], ["Gravel", -21.827, 4.397, 0.357, -1.4192, 0.5609, 0, ""], ["Poppy", 15.107, -0.516, 1.472, 0.9198, 0.9797, 0, ""], ["Daisy", -1.818, -5.942, 0.829, 2.1408, 1.0538, 0, ""], ["Specks", -14.226, -1.085, 2.522, 1.6781, 0.8705, 0, ""], ["Shell", -21.078, -0.727, 0.318, 2.5794, 1.0148, 0, ""], ["Tuft", -4.154, 6.16, 0.95, -1.256, 0.7642, 0, ""], ["Tuft", -1.525, 15.854, 0.96, 0.8516, 1.2141, 0, ""], ["Specks", -11.025, -10.202, 2.89, 2.2642, 1.0207, 0, ""], ["Aster", -19.944, 3.797, 0.864, 0.6945, 0.7753, 0, ""], ["Tuft", 6.889, -8.892, 1.169, -0.3396, 1.0247, 0, ""], ["Poppy", 2.697, 7.665, 0.956, 0.3335, 0.9912, 0, ""], ["Specks", -6.945, 12.154, 0.926, 0.4579, 0.5322, 0, ""], ["Reed", 16.491, -3.006, 1.135, 3.0153, 1.1639, 0, ""], ["Gravel", -1.178, 6.919, 0.918, -0.1441, 0.5199, 0, ""], ["Tuft", -17.344, -0.865, 2.057, 0.2928, 1.0983, 0, ""], ["Tuft", 10.409, -6.751, 1.622, -1.5466, 0.6518, 0, ""], ["Daisy", 12.91, -10.457, 1.002, 2.279, 0.812, 0, ""], ["Tuft", -0.088, -2.668, 0.926, 0.4738, 0.9434, 0, ""], ["Grass", 0.866, 8.703, 0.966, -0.2408, 0.6951, 0, ""], ["Tuft", -12.33, -5.557, 2.951, 1.3851, 0.8534, 0, ""], ["Tuft", -9.712, -0.155, 1.891, -2.6791, 0.7945, 0, ""], ["Specks", -18.769, -1.048, 1.404, 0.1524, 0.8525, 0, ""], ["Specks", 3.759, -24.794, 1.019, 1.9632, 0.5208, 0, ""], ["Gravel", 12.071, -11.639, 0.37, 0.5499, 1.0967, 0, ""], ["Reed", -12.75, 6.197, 0.778, -3.1403, 0.5855, 0, ""], ["Toadstools", 4.038, 11.941, 1.111, 0.3396, 0.4404, 0, ""], ["Reed", -18.573, 8.238, 0.715, 1.9462, 1.1663, 0, ""], ["Toadstools", 11.186, 4.568, 1.502, 0.58, 0.8183, 0, ""], ["Buttercup", -1.885, 14.656, 1.097, 0.3164, 1.1881, 0, ""], ["Reed", -11.347, 4.248, 0.786, -0.4203, 0.9326, 0, ""], ["Gravel", 11.69, -11.272, 0.529, 2.0175, 1.0699, 0, ""], ["Tuft", -4.187, 7.492, 0.957, 1.0904, 1.0216, 0, ""], ["Tuft", 7.374, 9.392, 1.05, 3.1247, 0.9375, 0, ""], ["Specks", 12.534, -9.452, 1.505, -1.1601, 0.6092, 0, ""], ["Poppy", 17.506, 6.76, 1.321, -2.5867, 1.1888, 0, ""], ["Gravel", 17.378, -5.253, 0.292, 2.2109, 0.5189, 0, ""], ["Step", -0.891, -2.294, 0.9, -0.5394, 0.4432, 0, ""], ["Specks", -14.201, -2.244, 2.765, -0.848, 0.752, 0, ""], ["Specks", -5.87, -9.169, 1.609, 2.772, 0.8707, 0, ""], ["Toadstools", 13.537, 3.212, 1.572, 0.2756, 0.4683, 0, ""], ["Gravel", -11.405, 13.38, 0.375, 0.0783, 0.6017, 0, ""], ["Specks", 4.166, 11.915, 1.101, 2.1991, 0.7579, 0, ""], ["Reed", 6.932, 12.746, 0.987, -2.475, 1.1686, 0, ""], ["Specks", 1.48, 16.757, 0.739, 1.8711, 0.7011, 0, ""], ["Tuft", -13.25, -5.344, 2.892, 2.4463, 0.8751, 0, ""], ["Reed", 11.441, -2.753, 1.585, 1.8612, 0.8572, 0, ""], ["Specks", -9.258, -10.513, 2.662, -2.4237, 0.5791, 0, ""], ["Step", -0.147, -9e-3, 0.918, -3.068, 0.2696, 0, ""], ["Gravel", -0.263, 11.27, 1.002, 1.5472, 0.2542, 0, ""], ["Aster", 8.446, 5.161, 1.256, -1.2035, 0.5733, 0, ""], ["Daisy", 1.316, 14.525, 1.104, -1.833, 0.9102, 0, ""], ["Step", 10.986, -11.265, 0.535, 0.4796, 0.3227, 0, ""], ["Tuft", 14.654, -3.181, 1.583, -1.2546, 0.9366, 0, ""], ["Specks", 18.556, 9.754, 1.131, 0.1811, 0.6547, 0, ""], ["Reed", 17.831, 7.701, 1.301, 2.7129, 0.5927, 0, ""], ["Tuft", -5.086, 9.541, 0.942, -2.783, 0.8119, 0, ""], ["Tuft", 15.502, -3.033, 1.496, 1.4606, 1.0923, 0, ""], ["Step", -13.295, 3.97, 0.792, -0.3444, 0.5158, 0, ""], ["Gravel", -0.412, -7.503, 0.775, 1.0326, 0.5155, 0, ""], ["Gravel", 3.943, -28.885, 0.383, -2.8697, 0.8589, 0, ""], ["Tuft", 7.649, 9.452, 1.067, 0.7511, 0.8809, 0, ""], ["Gravel", 2.615, 17.979, 0.425, -2.9607, 0.9132, 0, ""], ["Reed", 3.787, -0.756, 0.972, -1.7133, 1.1833, 0, ""], ["Gravel", -22.627, 0.698, 0.097, -1.3047, 1.1536, 0, ""], ["Tuft", 2.333, 13.167, 1.145, 2.7343, 0.6169, 0, ""], ["Gravel", 8.328, 3.69, 1.069, -1.7698, 0.2754, 0, ""], ["Gravel", -21.408, 9.133, 0.234, 2.9559, 0.5764, 0, ""], ["Reed", 3.99, -10.708, 0.742, -2.2926, 0.771, 0, ""], ["Tuft", 7.934, 0.349, 1.181, 0.2272, 0.6105, 0, ""], ["Reed", 2.425, 6.896, 0.951, -2.9607, 0.5688, 0, ""], ["Tuft", 12.559, -0.33, 1.542, 0.3966, 0.8071, 0, ""], ["Reed", -1.898, -5.552, 0.868, 0.4219, 1.0135, 0, ""], ["Tuft", 6.013, -8.602, 1.136, -1.7645, 1.0099, 0, ""], ["Tuft", 5.28, 4.971, 0.978, -0.5476, 0.6043, 0, ""], ["Poppy", -5.958, -4.239, 1.622, -1.9956, 0.8805, 0, ""], ["Reed", 13.797, -3.905, 1.597, 2.278, 1.0582, 0, ""], ["Sorrel", 16.211, 6.516, 1.38, -1.1559, 1.0181, 0, ""], ["Gravel", -1.7, 2.61, 0.918, -2.5379, 0.2702, 0, ""], ["Starfish", -8.119, 16.144, 0.603, 2.8168, 0.7574, 0, ""], ["Tuft", -10.684, -0.983, 2.372, 2.6595, 1.1708, 0, ""], ["Sorrel", 13.129, -4.085, 1.628, 1.3934, 0.7548, 0, ""], ["Specks", 5.544, 11.891, 1.071, 2.6087, 0.8317, 0, ""], ["Buttercup", 12.196, 0.69, 1.56, -2.5868, 1.1839, 0, ""], ["Poppy", -4.875, -7.96, 1.311, 3.1191, 0.6674, 0, ""], ["Grass", 5.096, 0.243, 0.987, 2.8866, 0.9382, 0, ""], ["Gravel", 7.406, 2.862, 0.965, 2.4252, 0.5189, 0, ""], ["Gravel", -0.45, 7.556, 0.919, -0.9951, 0.3354, 0, ""], ["Specks", -10.641, -8.436, 2.932, -1.2338, 0.8415, 0, ""], ["Gravel", 18.863, 10.507, 0.816, -1.0482, 1.1942, 0, ""], ["Toadstools", 15.856, 1.406, 1.394, -0.0173, 0.4153, 0, ""], ["Tuft", -1.951, 16.955, 0.528, -0.4662, 0.7319, 0, ""], ["Reed", 11.543, 9.36, 1.372, -0.9286, 1.0224, 0, ""], ["Tuft", 4.962, -3.368, 1.115, 2.4395, 0.648, 0, ""], ["Daisy", 8.885, 6.425, 1.314, -0.7805, 1.0579, 0, ""], ["Reed", 11.647, -6.046, 1.616, -1.107, 0.7968, 0, ""], ["Gravel", -14.814, -10.011, 0.578, 1.1363, 1.0188, 0, ""], ["Gravel", -1.406, -7.387, 0.78, -2.5197, 0.3455, 0, ""], ["Step", -5.154, -1.016, 0.907, 3.0619, 0.4587, 0, ""], ["Tuft", -7.874, 4.241, 0.894, 0.7142, 0.8172, 0, ""], ["Gravel", -0.443, 15.744, 0.983, 1.2028, 0.3565, 0, ""], ["Specks", 4.182, -2.282, 1.026, -0.7276, 0.7633, 0, ""], ["Specks", -4.755, 0.739, 0.936, 0.4583, 0.7083, 0, ""], ["Step", -21.266, -1.653, 0.266, 0.8041, 0.4458, 0, ""], ["Reed", -7.148, -9.39, 2.122, 0.2036, 0.7854, 0, ""], ["Gravel", -0.776, -9.113, 0.764, 2.2607, 0.2543, 0, ""], ["Specks", 5.533, -10.472, 0.819, 0.1211, 0.8862, 0, ""], ["Tuft", 14.451, 8.199, 1.43, -0.8216, 1.0848, 0, ""], ["Tuft", 15.578, 3.066, 1.473, 1.8463, 1.022, 0, ""], ["Specks", 14.203, -2.814, 1.558, 1.4692, 0.7964, 0, ""], ["Specks", 2.371, 7.628, 0.954, -1.7244, 0.5996, 0, ""], ["Tuft", -2.669, 12.688, 1.077, -2.1265, 0.5907, 0, ""], ["Shell", -16.532, -4.672, 0.429, -2.4304, 1.0407, 0, ""], ["Specks", -1.635, -10.613, 0.773, -2.3559, 1.105, 0, ""], ["Reed", -2.28, 12.919, 1.103, 0.4538, 0.979, 0, ""], ["Daisy", -3.471, -10.102, 0.779, 1.206, 1.0707, 0, ""], ["Starfish", 3.235, -27.755, 0.823, 1.7013, 0.7388, 0, ""], ["Gravel", -1.239, 2.255, 0.918, 2.963, 0.3422, 0, ""], ["Reed", 3.58, 12.304, 1.11, -2.0492, 0.904, 0, ""], ["Specks", -17.672, 9.831, 0.695, 0.6241, 0.6812, 0, ""], ["Specks", -13.498, 6.131, 0.781, 2.0456, 1.1155, 0, ""], ["Specks", 5.681, 5.946, 1.002, -1.1247, 1.0063, 0, ""], ["Reed", -13.141, 0.42, 2.052, -1.2265, 0.9038, 0, ""], ["Grass", -10.617, -1.255, 2.438, -0.9985, 0.7548, 0, ""], ["Reed", 15.904, 7.129, 1.362, -2.5703, 1.0683, 0, ""], ["Step", 12.157, 2.201, 1.6, -1.2308, 0.4574, 0, ""], ["Step", -8.957, 0.523, 1.409, 1.1446, 0.4888, 0, ""], ["Tuft", 9.137, 6.795, 1.382, -1.9485, 0.8854, 0, ""], ["Reed", 12.64, -9.17, 1.545, -0.8394, 0.9341, 0, ""], ["Tuft", 2.886, -9.404, 0.956, 0.5449, 0.8353, 0, ""], ["Specks", 12.296, 5.687, 1.471, -0.319, 0.5977, 0, ""], ["Tuft", 14.68, -8.22, 1.581, -2.4215, 0.9794, 0, ""], ["Specks", -0.873, 15.727, 1.017, 1.1068, 1.0862, 0, ""], ["Tuft", 8.355, 11.142, 0.985, -3.1227, 1.1648, 0, ""], ["Sorrel", 1.883, 12.425, 1.13, -1.3588, 0.6253, 0, ""], ["Tuft", 2.351, -11.419, 0.821, -0.426, 0.9381, 0, ""], ["Shell", -3.973, -11.977, 0.454, 1.393, 0.857, 0, ""], ["Reed", 10.716, 11.051, 1.246, 2.3587, 0.8541, 0, ""], ["Specks", 11.019, 4.637, 1.506, -2.886, 0.7079, 0, ""], ["Gravel", 19.182, 0.685, 0.462, 0.8021, 1.1548, 0, ""], ["Grass", 3.648, 7.623, 0.966, 0.081, 1.0525, 0, ""], ["Shell", -20.92, 8.884, 0.293, 2.8275, 1.1896, 0, ""], ["Shell", 20.266, 6.219, 0.345, 2.5215, 1.0719, 0, ""], ["Hedge", -6.003, 8.117, 0.927, 1.2739, 0.6563, 0, ""], ["Gravel", -0.103, 14.247, 1.138, -1.462, 0.3844, 0, ""], ["Step", 0.555, 2.386, 0.918, -0.9981, 0.2547, 0, ""], ["Tuft", -17.97, 3.781, 1.017, -0.3137, 1.158, 0, ""], ["Gravel", -1.109, 11.201, 0.988, 1.5994, 0.2266, 0, ""], ["Shell", -8.158, 16.634, 0.458, 1.7862, 0.8313, 0, ""], ["Poppy", -4.345, 9.621, 0.949, 3.0064, 0.7839, 0, ""], ["Specks", 8.358, -3.076, 1.575, -2.1758, 0.9598, 0, ""], ["Gravel", 21.471, 8.281, 0.162, 2.6628, 0.5427, 0, ""], ["Tuft", -2.136, 13.875, 1.094, 1.61, 1.1964, 0, ""], ["Specks", -11.123, -7.154, 2.87, 2.1385, 0.9881, 0, ""], ["Poppy", 0.917, -7.448, 0.863, 2.3444, 0.785, 0, ""], ["Specks", 11.837, 6.159, 1.479, 2.351, 1.0882, 0, ""], ["Tuft", 1.646, -0.122, 0.952, -2.2031, 1.0675, 0, ""], ["Reed", 14.591, 9.477, 1.419, -2.9284, 0.7742, 0, ""], ["Specks", -0.196, 1.225, 0.933, 0.9975, 0.915, 0, ""], ["Tuft", -13.568, -3.371, 2.826, -2.9375, 0.8797, 0, ""], ["Specks", 9.034, 4.116, 1.25, 2.2469, 0.7077, 0, ""], ["Tuft", -5.696, -10.267, 1.338, -2.5462, 0.5364, 0, ""], ["Poppy", 9.42, 10.327, 1.178, -1.4581, 0.8517, 0, ""], ["Gravel", -9.327, -13.008, 0.529, -2.896, 1.179, 0, ""], ["Step", -19.506, 3e-3, 0.864, 2.0849, 0.3994, 0, ""], ["Gravel", 3.875, -28.422, 0.412, -2.0441, 0.8933, 0, ""], ["Reed", 9.437, 5.948, 1.415, -2.261, 0.5656, 0, ""], ["Step", -0.351, -10.76, 0.751, 0.0275, 0.2397, 0, ""], ["Starfish", 20.559, 5.914, 0.306, 1.7802, 1.0077, 0, ""], ["Tuft", 3.666, -23.794, 0.832, 1.4303, 0.5991, 0, ""], ["Gravel", 20.454, -0.635, 0.253, 0.5462, 1.2075, 0, ""], ["Specks", 13.052, -2.462, 1.489, -3.0083, 1.1733, 0, ""], ["Gravel", 6.011, -11.026, 0.618, -1.6919, 0.9513, 0, ""], ["Tuft", 9.376, 6.547, 1.412, -1.2994, 0.7813, 0, ""], ["Tuft", 15.466, -0.476, 1.455, 0.3571, 0.7456, 0, ""], ["Gravel", -21.311, 1.869, 0.371, 0.3794, 1.1697, 0, ""], ["Reed", -11.65, 6.931, 0.812, -2.8129, 0.8629, 0, ""], ["Specks", 12.457, 9.348, 1.379, 2.1813, 0.9953, 0, ""], ["Specks", -6.366, 4.793, 0.943, -1.2037, 0.5278, 0, ""], ["Aster", -14.505, 6.784, 0.79, -2.9465, 1.0283, 0, ""], ["Gravel", -3.709, 0.042, 0.913, 0.1263, 0.3704, 0, ""], ["Tuft", 2.818, 5.393, 0.952, -1.8476, 0.6275, 0, ""], ["Specks", 6.435, 14.342, 0.846, 2.1883, 0.5326, 0, ""], ["Tuft", 10.068, 1.752, 1.343, -0.2187, 0.5527, 0, ""], ["Daisy", -3.357, 14.487, 1.088, -2.985, 0.5808, 0, ""], ["Gravel", 4.788, 17.197, 0.592, -0.9417, 0.675, 0, ""], ["Reed", 7.664, 6.109, 1.122, -0.9638, 1.1271, 0, ""], ["Grass", 5.927, 9.122, 1.069, -2.6795, 0.6512, 0, ""], ["Tuft", -17.03, 4.109, 0.952, -1.5312, 0.9437, 0, ""], ["Step", -3.597, -22.97, 0.683, 1.3286, 0.54, 0, ""], ["Reed", 1.277, 16.952, 0.657, 2.7731, 1.1143, 0, ""], ["Hedge", -7.419, 7.929, 0.896, -2.8299, 0.7749, 0, ""], ["Tuft", -5.653, 16.229, 1.033, -3.0354, 0.6509, 0, ""], ["Tuft", 10.491, 7.125, 1.5, 0.688, 0.9152, 0, ""], ["Specks", -2.388, -5.017, 0.882, -0.2576, 0.5173, 0, ""], ["Tuft", 2.275, 9.759, 1.03, 1.3642, 0.9481, 0, ""], ["Starfish", 10.49, 13.375, 0.581, 0.7861, 0.855, 0, ""], ["Tuft", -11.279, 0.541, 1.932, -1.4033, 1.0259, 0, ""], ["Gravel", 17.08, -11.114, 0.184, -2.6598, 1.1833, 0, ""], ["Grass", 3.795, 10.798, 1.056, -2.3169, 0.7398, 0, ""], ["Sorrel", 3.889, 12.628, 1.07, 1.1807, 1.0868, 0, ""], ["Specks", 1.866, -23.668, 1.157, -2.2363, 0.7663, 0, ""], ["Reed", 11.983, -6.405, 1.594, 2.5575, 0.5257, 0, ""], ["Aster", -7.348, 5.512, 0.944, -2.0956, 0.794, 0, ""], ["Specks", 4.048, 15.606, 1.054, -1.1675, 0.6608, 0, ""], ["Tuft", 12.059, -4.221, 1.633, 3.0059, 0.656, 0, ""], ["Gravel", 21.547, 4.622, 0.232, -0.2336, 1.1992, 0, ""], ["Reed", 12.564, -1.678, 1.501, -2.4562, 1.2038, 0, ""], ["Gravel", -6.807, 17.073, 0.634, -2.9764, 0.5735, 0, ""], ["Starfish", 19.308, 11.198, 0.477, -1.0347, 1.063, 0, ""], ["Aster", 2.707, 12.07, 1.113, -0.5834, 0.9551, 0, ""], ["Tuft", 9.485, 5.125, 1.42, 1.7499, 1.0681, 0, ""], ["Specks", 5.097, 6.405, 0.981, -2.811, 1.0814, 0, ""], ["Gravel", 1.756, 2.445, 0.918, -0.2264, 0.24, 0, ""], ["Sorrel", 2.9, -11.447, 0.742, -1.909, 0.7567, 0, ""], ["Poppy", 12.458, -2.541, 1.512, 0.8229, 0.7128, 0, ""], ["Sorrel", -12.89, 6.691, 0.801, -2.4913, 0.7661, 0, ""], ["Gravel", 2.697, -25.577, 1.16, -1.4802, 0.3779, 0, ""], ["Daisy", -14.758, 7.14, 0.782, 0.4378, 0.9686, 0, ""], ["Sorrel", -9.882, 3.479, 0.822, 0.5465, 0.9961, 0, ""], ["Specks", 2.297, 9.318, 1.015, -0.7117, 1.1223, 0, ""], ["Reed", 1.675, -2.313, 0.95, -1.2931, 0.5654, 0, ""], ["Reed", 6.702, -6.076, 1.364, -1.185, 0.7686, 0, ""], ["Specks", 10.33, 0.871, 1.427, -0.7952, 0.6474, 0, ""], ["Tuft", 12.285, -6.002, 1.622, -2.6373, 0.8556, 0, ""], ["Tuft", -8.274, -9.693, 2.507, -0.1163, 1.0731, 0, ""], ["Shell", -19.952, -0.769, 0.75, -2.0435, 1.2083, 0, ""], ["Grass", 12.573, 6.336, 1.464, 2.9667, 0.8825, 0, ""], ["Tuft", 8.788, 4.682, 1.283, -1.7386, 1.1412, 0, ""], ["Tuft", 7.885, 12.994, 0.814, 1.5519, 1.0286, 0, ""], ["Reed", -9.354, 6.308, 0.855, -0.9412, 1.0223, 0, ""], ["Shell", -21.584, -1.131, 0.246, -2.7468, 0.9758, 0, ""], ["Reed", -9.566, 10.438, 0.899, 2.6259, 0.6165, 0, ""], ["Reed", -4.562, -3.661, 1.091, 3.132, 0.5654, 0, ""], ["Specks", 16.26, -3.465, 1.077, -1.7949, 0.5966, 0, ""], ["Specks", -7.649, 6.345, 0.933, -2.4721, 1.0756, 0, ""], ["Sorrel", 0.807, -1.93, 0.948, -2.1757, 0.6244, 0, ""], ["Reed", 0.956, -7.756, 0.865, -0.372, 0.8244, 0, ""], ["Reed", -11.299, 3.718, 0.827, 1.9898, 0.8465, 0, ""], ["Toadstools", 15.602, 11.734, 0.914, 0.6148, 0.4588, 0, ""], ["Reed", 12.994, -4.56, 1.644, -2.0557, 0.7052, 0, ""], ["Gravel", -14.164, 10.989, 0.465, 0.5984, 0.9266, 0, ""], ["Tuft", 17.12, 6.77, 1.375, 1.1034, 1.1762, 0, ""], ["Starfish", 1.682, -13.179, 0.726, 1.28, 1.1018, 0, ""], ["Specks", 17.016, 2.616, 1.256, 0.2023, 0.9375, 0, ""], ["Sorrel", -8.811, 4.135, 0.827, -0.0666, 0.8825, 0, ""], ["Gravel", -19.921, 9.973, 0.329, -1.8321, 0.6285, 0, ""], ["Tuft", -9.818, -1.452, 2.367, -2.0177, 0.7702, 0, ""], ["Shell", -15.389, -7.149, 0.698, 0.105, 0.9024, 0, ""], ["Gravel", -9.936, 1.336, 1.33, -1.8373, 0.3946, 0, ""], ["Reed", 8.379, -3.085, 1.575, -1.2845, 1.0246, 0, ""], ["Shell", -20.273, 0.623, 0.531, 2.6511, 0.904, 0, ""], ["Gravel", 20.884, 3.758, 0.312, -0.9271, 0.7505, 0, ""], ["Gravel", -3.73, -12.32, 0.405, 1.962, 1.1775, 0, ""], ["Tuft", -9.695, 4.763, 0.793, 0.4739, 0.5147, 0, ""], ["Gravel", -2.927, 1.007, 0.918, -2.6116, 0.3899, 0, ""], ["Tuft", 9.428, -1.75, 1.6, -2.2546, 0.7521, 0, ""], ["Gravel", -0.512, -5.432, 0.869, 0.3322, 0.4847, 0, ""], ["Specks", -5.386, 8.178, 0.942, -0.8233, 0.9437, 0, ""], ["Step", 2.646, 0.741, 0.928, -1.6759, 0.2767, 0, ""], ["Tuft", 16.074, 1.473, 1.359, -2.0063, 1.1072, 0, ""], ["Specks", -10.01, 9.899, 0.9, -2.3417, 0.7628, 0, ""], ["Tuft", 1.602, -9.993, 0.944, -1.3552, 1.1438, 0, ""], ["Reed", 9.107, -7.26, 1.528, 0.5714, 1, 0, ""], ["Gravel", -0.027, 5.377, 0.918, -2.1676, 0.3804, 0, ""], ["Reed", 7.267, -0.04, 1.163, -1.1639, 1.0657, 0, ""], ["Specks", -14.565, 7.277, 0.806, 2.6158, 0.7569, 0, ""], ["Specks", -3.56, -24.268, 1.13, 0.727, 0.5457, 0, ""], ["Specks", -7.085, 13.289, 0.95, 1.117, 0.9887, 0, ""], ["Reed", -10.563, -0.124, 2.059, 0.5582, 0.9946, 0, ""], ["Toadstools", 17.679, 8.594, 1.375, 1.5969, 0.4595, 0, ""], ["Poppy", 3.762, 8.929, 1.017, 2.7535, 0.6201, 0, ""], ["Tuft", -11.562, -10.649, 2.37, 2.007, 0.7592, 0, ""], ["Gravel", 2.275, 17.104, 0.734, -1.8371, 0.6882, 0, ""], ["Reed", 10.021, 11.66, 1.108, 2.2901, 1.1019, 0, ""], ["Grass", 3.954, -10.89, 0.689, 1.1019, 0.986, 0, ""], ["Specks", 8.095, 1.836, 1.065, -0.3728, 1.0512, 0, ""], ["Aster", -15.294, 1.141, 1.635, 1.0062, 0.9347, 0, ""], ["Toadstools", -12.156, 10.026, 0.832, 0.4902, 0.7596, 0, ""], ["Reed", 13.957, -7.486, 1.643, -1.8048, 1.0532, 0, ""], ["Reed", 14.155, 1.23, 1.583, 1.1271, 0.8427, 0, ""], ["Hedge", 11.431, 11.435, 1.161, -0.4516, 0.5476, 0, ""], ["Specks", 10.949, -8.574, 1.51, -2.9804, 1.1444, 0, ""], ["Sorrel", -13.973, 5.542, 0.78, 1.9743, 1.1722, 0, ""], ["Tuft", 8.857, -6.163, 1.565, 2.0439, 0.9969, 0, ""], ["Shell", -20.274, -2.744, 0.351, -1.2086, 0.5233, 0, ""], ["Reed", -10.637, 0.735, 1.732, 1.2872, 0.9562, 0, ""], ["Specks", -1.345, 13.53, 1.146, 0.8384, 0.8062, 0, ""], ["Specks", -3.185, -10.707, 0.776, 1.3874, 0.8035, 0, ""], ["Reed", -9.485, -13.644, 0.257, 2.9724, 1.1569, 0, ""], ["Tuft", -6.823, -7.674, 2.198, 1.6876, 0.959, 0, ""], ["Tuft", 4.315, -5.156, 1.011, -2.4588, 0.9564, 0, ""], ["Hedge", 2.443, -1.868, 0.958, 2.987, 0.8336, 0, ""], ["Reed", 1.733, -10.048, 0.945, -3.1294, 0.6829, 0, ""], ["Gravel", -0.035, 14.289, 1.141, 0.4896, 0.2868, 0, ""], ["Specks", -1.995, 8.097, 0.954, -0.8091, 0.8828, 0, ""], ["Poppy", 16.688, 9.789, 1.423, -1.7439, 1.1731, 0, ""], ["Hedge", 11.132, 11.102, 1.242, -0.8216, 0.4779, 0, ""], ["Sorrel", 11.43, -9.74, 1.388, 1.6441, 0.6901, 0, ""], ["Hedge", -4.249, -11.153, 0.662, 0.491, 0.3996, 0, ""], ["Specks", 8.569, -4.296, 1.585, -91e-4, 0.7717, 0, ""], ["Reed", -5.175, -4.656, 1.373, 1.8426, 1.0006, 0, ""], ["Tuft", 2.772, -7.031, 0.977, 0.3416, 0.9299, 0, ""], ["Tuft", -5.222, -10.39, 1.139, 3.0175, 1.1072, 0, ""], ["Specks", -19.307, 5.171, 0.914, -2.7715, 1.103, 0, ""], ["Buttercup", -11.894, -7.542, 2.939, -1.8116, 0.7677, 0, ""], ["Reed", 13.861, 3.536, 1.499, -0.2947, 1.0533, 0, ""], ["Tuft", -13.878, -6.707, 2.536, -2.5085, 0.7336, 0, ""], ["Specks", -2.743, -28.412, 1.075, 1.1429, 1.0624, 0, ""], ["Step", -14.979, -10.852, 0.266, -2.0867, 0.4131, 0, ""], ["Reed", 11.981, -4.39, 1.639, 1.0994, 0.8453, 0, ""], ["Reed", 1.921, -11.253, 0.848, -1.7368, 0.989, 0, ""], ["Shell", -16.563, -7.051, 0.118, 2.0328, 0.9411, 0, ""], ["Reed", 16.423, 8.559, 1.369, -1.4556, 0.9824, 0, ""], ["Reed", 15.424, 6.53, 1.401, 2.4156, 0.6396, 0, ""], ["Reed", -6.263, -6.582, 1.968, 0.337, 1.1162, 0, ""], ["Reed", 4.664, 0.838, 0.968, -2.8661, 1.1547, 0, ""], ["Specks", 4.208, 16.492, 0.931, 0.4157, 0.6933, 0, ""], ["Daisy", 10.954, -3.251, 1.643, 0.7495, 0.9865, 0, ""], ["Specks", -16.513, 9.008, 0.806, 2.0997, 0.9758, 0, ""], ["Specks", -2.689, -9.793, 0.766, 1.7349, 0.6829, 0, ""], ["Reed", 12.936, -9.355, 1.53, 1.0832, 0.7026, 0, ""], ["Gravel", 17.515, -7.445, 0.301, -0.1017, 1.0488, 0, ""], ["Gravel", -18.979, 9.638, 0.501, -1.2385, 0.5381, 0, ""], ["Specks", 12.864, -9.541, 1.49, 0.6913, 0.9451, 0, ""], ["Tuft", 14.105, 8.806, 1.434, 2.0041, 0.7918, 0, ""], ["Specks", 1.041, 11.728, 1.074, -0.1601, 0.6707, 0, ""], ["Grass", -6.63, 10.812, 0.957, -0.2166, 0.8127, 0, ""], ["Tuft", -4.695, 9.135, 0.923, -0.9168, 0.819, 0, ""], ["Gravel", 14.71, 13.589, 0.15, 1.0674, 0.6645, 0, ""], ["Reed", 6.888, 0.266, 1.079, -1.1721, 1.1551, 0, ""], ["Poppy", -14.059, -4.711, 2.152, -1.7743, 0.8603, 0, ""], ["Reed", -2.018, -11.253, 0.782, 2.3834, 0.82, 0, ""], ["Daisy", -6.455, -6.567, 2.053, 0.0701, 0.6109, 0, ""], ["Specks", -4.614, -9.044, 1.106, -2.2837, 0.8713, 0, ""], ["Step", 4.375, 2.83, 0.919, 2.2064, 0.5241, 0, ""], ["Reed", -7.915, 7.896, 0.885, 1.3774, 0.6223, 0, ""], ["Step", 4.545, 1.982, 0.923, -2.9548, 0.3119, 0, ""], ["Reed", 6.474, -7.995, 1.248, 2.2602, 0.5763, 0, ""], ["Gravel", -7.277, -12.534, 0.716, -1.666, 1.0701, 0, ""], ["Step", -1.147, -5.086, 0.896, 0.9403, 0.244, 0, ""], ["Gravel", -11.614, 14.767, 0.24, -2.8447, 0.7329, 0, ""], ["Starfish", -18.284, -2.457, 1.465, 0.3939, 0.9572, 0, ""], ["Gravel", 3.226, 1.388, 0.921, 0.3739, 0.3254, 0, ""], ["Specks", 7.801, -7.48, 1.415, 0.8869, 1.2072, 0, ""], ["Gravel", -7.668, -13.344, 0.325, -2.8883, 0.8173, 0, ""], ["Buttercup", -9.373, -10.16, 2.764, -1.9807, 1.1845, 0, ""], ["Specks", 0.595, 10.432, 1.007, 2.0269, 0.5977, 0, ""], ["Specks", -13.428, 8.647, 0.81, -0.4481, 0.6039, 0, ""], ["Tuft", -13.646, 1.269, 1.672, -0.4124, 0.8912, 0, ""], ["Tuft", -3.189, -3.424, 0.895, 1.8948, 0.7047, 0, ""], ["Tuft", -8.675, 10.762, 0.938, -2.5101, 0.5925, 0, ""], ["Daisy", -14.038, -4.593, 2.206, -1.6939, 0.7941, 0, ""], ["Tuft", 5.761, -10.245, 0.919, -1.2218, 0.9876, 0, ""], ["Grass", -3.025, -3.723, 0.882, -0.2689, 1.1283, 0, ""], ["Poppy", 4.614, 10.291, 1.07, -0.9115, 0.729, 0, ""], ["Daisy", -5.154, 13.074, 0.986, -2.0017, 0.7431, 0, ""], ["Gravel", 0.382, 13.573, 1.118, 1.6359, 0.4798, 0, ""], ["Step", -4.194, 18.321, 0.417, 1.3801, 0.3507, 0, ""], ["Tuft", -13.151, 4.411, 0.774, 2.7737, 0.8938, 0, ""], ["Tuft", -10.309, -8.577, 2.945, -3.1037, 0.6368, 0, ""], ["Gravel", -15.083, -7.809, 1.042, 0.9862, 0.8505, 0, ""], ["Buttercup", 17.135, 1.76, 1.136, 1.5661, 0.959, 0, ""], ["Gravel", -2.181, 5.033, 0.918, 0.5619, 0.4107, 0, ""], ["Specks", 3.882, -3.572, 0.996, 1.0857, 1.1578, 0, ""], ["Daisy", 9.297, 10.31, 1.168, -2.0648, 0.5934, 0, ""], ["Specks", 1.756, 15.427, 1.086, -0.1686, 0.7679, 0, ""], ["Reed", 13.446, -10.959, 0.645, 1.2793, 0.7348, 0, ""], ["Step", -10.726, 15.895, 0.192, -2.358, 0.3832, 0, ""], ["Specks", 9.428, -8.17, 1.524, -2.4719, 0.7898, 0, ""], ["Reed", -3.516, -5.389, 0.919, 1.2714, 0.9371, 0, ""], ["Daisy", 8.021, 4.232, 1.087, -1.3713, 1.1574, 0, ""], ["Poppy", 8.208, -0.198, 1.296, -2.3949, 0.9736, 0, ""], ["Sorrel", 9.097, -10.753, 0.89, 0.2268, 0.7466, 0, ""], ["Gravel", 0.942, 1.032, 0.921, 1.4269, 0.5211, 0, ""], ["Tuft", -6.997, 3.792, 0.914, 2.3812, 0.6632, 0, ""], ["Grass", -4.939, 3.925, 0.948, 0.4771, 0.8591, 0, ""], ["Specks", -3.362, -24.837, 1.194, 1.8206, 0.8521, 0, ""], ["Tuft", -13.064, 7.085, 0.813, 2.2993, 0.7469, 0, ""], ["Tuft", 3.908, 0.974, 0.954, 1.5108, 1.0833, 0, ""], ["Reed", 8.709, -2.316, 1.571, -2.4067, 0.7241, 0, ""], ["Sorrel", 7.271, 12.632, 0.954, 0.7317, 0.6927, 0, ""], ["Gravel", -6.619, 0.062, 0.958, 1.0389, 0.3644, 0, ""], ["Specks", 7.934, 5.344, 1.153, -0.616, 0.9699, 0, ""], ["Tuft", -11.268, -2.873, 2.825, -2.7654, 0.7697, 0, ""], ["Tuft", -11.898, -1.637, 2.707, -1.1902, 1.1778, 0, ""], ["Tuft", 13.167, -0.873, 1.486, -0.2385, 0.6682, 0, ""], ["Reed", 3.794, -24.174, 0.863, -1.035, 1.063, 0, ""], ["Tuft", -5.92, -8.162, 1.775, -2.9881, 1.1842, 0, ""], ["Gravel", -11.291, 2.803, 1.003, 1.4629, 0.2521, 0, ""], ["Tuft", 4.886, 4.563, 0.964, -1.9998, 1.0286, 0, ""], ["Tuft", -6.259, 12.696, 0.962, 2.4292, 1.1677, 0, ""], ["Starfish", -3.363, -21.767, 0.358, -2.6677, 0.7349, 0, ""], ["Buttercup", -7.792, -2.158, 2.001, 2.4251, 0.555, 0, ""], ["Tuft", 13.362, -9.906, 1.32, -2.7012, 1.0328, 0, ""], ["Reed", 5.389, 1.842, 0.952, -0.1057, 1.0922, 0, ""], ["Tuft", -9.629, 3, 0.875, 2.0489, 0.9721, 0, ""], ["Buttercup", 7.04, 5.628, 1.044, 2.8016, 1.0987, 0, ""], ["Reed", -11.523, 6.262, 0.819, -1.5025, 0.984, 0, ""], ["Step", -6.882, -0.219, 1.078, -0.33, 0.415, 0, ""], ["Specks", 3.708, -5.462, 0.97, 2.5786, 0.849, 0, ""], ["Reed", 3.008, -6.197, 0.986, -1.3524, 0.8412, 0, ""], ["Reed", 15.044, -4.673, 1.403, -0.6296, 0.6907, 0, ""], ["Gravel", -7.788, -13.793, 0.211, -0.3587, 1.1725, 0, ""], ["Daisy", 16.899, 8.578, 1.364, -2.5391, 1.2034, 0, ""], ["Tuft", -16.71, 2.483, 1.041, 2.0161, 0.6881, 0, ""], ["Reed", 15.499, 5.456, 1.39, 3.089, 0.7725, 0, ""], ["Reed", 16.06, 11.385, 1.079, 1.0569, 0.7928, 0, ""], ["Tuft", -10.406, -2.344, 2.681, -2.2238, 1.0677, 0, ""], ["Grass", 3.194, -3.439, 0.986, -0.1748, 0.7566, 0, ""], ["Reed", 7.769, -1.317, 1.412, 1.8663, 0.5844, 0, ""], ["Shell", 2.293, -12.298, 0.666, -2.9626, 0.9903, 0, ""], ["Specks", -17.526, 7.723, 0.85, -2.7041, 1.1871, 0, ""], ["Daisy", -15.134, -3.727, 1.98, -1.8954, 0.8199, 0, ""], ["Specks", -2.277, 7.012, 0.951, -2.9071, 1.0179, 0, ""], ["Sorrel", -14.55, 1.009, 1.728, 2.5004, 0.9556, 0, ""], ["Gravel", -9.713, -12.797, 0.699, 2.6592, 0.9518, 0, ""], ["Step", 6.657, -12.245, 0.267, -2.7597, 0.4111, 0, ""], ["Gravel", -15.656, -6.735, 0.457, 0.8568, 0.515, 0, ""], ["Tuft", 1.118, -6.755, 0.934, -0.1972, 0.7856, 0, ""], ["Shell", -21.09, 6.273, 0.401, 2.92, 0.9347, 0, ""], ["Step", -11.144, 2.354, 1.156, 0.9128, 0.4481, 0, ""], ["Reed", -13.68, 7.855, 0.816, 2.2921, 0.6227, 0, ""], ["Shell", 19.373, 9.762, 0.72, -0.4085, 0.707, 0, ""], ["Poppy", 13.577, -6.477, 1.651, -2.7085, 0.534, 0, ""], ["Reed", 2.991, -22.839, 0.866, -2.8697, 0.666, 0, ""], ["Gravel", -2.468, -0.133, 0.919, 1.0849, 0.4135, 0, ""], ["Reed", 3.24, 0.66, 0.952, -2.7866, 0.5803, 0, ""], ["Step", -22.606, 5.079, 0.215, -1.3301, 0.28, 0, ""], ["Reed", -12.969, -9.11, 2.688, 1.8248, 0.8077, 0, ""], ["Poppy", -5.864, -1.423, 1.076, 0.7973, 0.6201, 0, ""], ["Sorrel", -14.125, 8.165, 0.793, -0.3413, 1.023, 0, ""], ["Reed", 11.26, 9.725, 1.35, 2.0199, 0.9833, 0, ""], ["Sorrel", 19.036, 8.507, 0.886, -0.5601, 0.5988, 0, ""], ["Gravel", -2.89, -0.239, 0.925, 0.1, 0.2477, 0, ""], ["Specks", 1.898, -6.091, 0.943, 2.8316, 0.8805, 0, ""], ["Specks", -4.548, -1.736, 0.941, 0.4427, 0.6985, 0, ""], ["Gravel", -16.498, -6.102, 0.187, -1.2244, 0.5257, 0, ""], ["Reed", -4.676, 2.91, 0.95, 2.4308, 1.1551, 0, ""], ["Reed", -16.752, 0.697, 1.539, -1.0257, 0.6843, 0, ""], ["Sorrel", -3.527, 11.563, 1.007, -1.3146, 0.8372, 0, ""], ["Specks", -11.727, 4.543, 0.774, -1.8243, 1.0814, 0, ""], ["Specks", -9.274, 7.741, 0.901, -1.7792, 0.8459, 0, ""], ["Reed", -11.178, -3.265, 2.821, -0.6368, 0.7338, 0, ""], ["Gravel", 17.097, -4.975, 0.365, -0.6814, 0.6358, 0, ""], ["Hedge", 17.733, 8.99, 1.388, -0.0849, 0.5764, 0, ""], ["Step", -3.39, -0.262, 0.917, -1.7949, 0.3037, 0, ""], ["Buttercup", 8.262, -7.494, 1.446, 1.4369, 1.0612, 0, ""], ["Specks", -1.726, 16.131, 0.86, -2.5711, 1.0184, 0, ""], ["Daisy", 1.625, 14.636, 1.109, -1.7949, 0.9602, 0, ""], ["Specks", 12.15, 8.564, 1.416, 1.7811, 1.0517, 0, ""], ["Starfish", 19.003, 11.579, 0.429, -1.0155, 1.0425, 0, ""], ["Specks", -7.854, 10.972, 0.922, -1.2161, 0.881, 0, ""], ["Gravel", 8.799, 14.828, 0.313, -1.1509, 0.6661, 0, ""], ["Daisy", -5.019, 17.27, 0.831, 1.4838, 1.0136, 0, ""], ["Specks", -5.825, 12.76, 0.97, 1.6924, 0.9758, 0, ""], ["Tuft", -11.997, -0.975, 2.551, 2.6143, 0.9207, 0, ""], ["Buttercup", 1.954, -5.378, 0.971, -3.012, 0.7294, 0, ""], ["Gravel", -6.949, -4.489, 2.084, -0.2218, 0.4394, 0, ""], ["Grass", -3.566, 9.296, 0.954, -0.9643, 1.1915, 0, ""], ["Specks", 8.499, 4.346, 1.182, -3.0444, 1.0938, 0, ""], ["Specks", 10.1, -6.454, 1.626, 1.585, 0.7271, 0, ""], ["Buttercup", -13.464, 0.151, 2.134, -2.5844, 0.9199, 0, ""], ["Shell", 12.928, 12.535, 0.624, -0.8557, 1.0289, 0, ""], ["Step", -2.204, -25.47, 1.146, 2.8699, 0.3811, 0, ""], ["Tuft", -8.399, -6.521, 2.79, 1.1502, 0.6003, 0, ""], ["Buttercup", -7.011, 14.243, 0.949, -2.2842, 0.9138, 0, ""], ["Gravel", -13.534, 12.245, 0.258, 0.6599, 0.8898, 0, ""], ["Specks", 6.15, -6.416, 1.288, 0.0896, 0.6912, 0, ""], ["Tuft", 4.708, 1.719, 0.951, 1.4378, 0.98, 0, ""], ["Tuft", -4.91, 9.899, 0.957, 2.866, 0.8141, 0, ""], ["Shell", 6.575, 17.366, 0.265, 1.5009, 0.5232, 0, ""], ["Reed", 10.231, -9.762, 1.359, -2.8603, 0.6421, 0, ""], ["Specks", -9.422, -6.693, 2.869, -2.2378, 1.1186, 0, ""], ["Tuft", 2.45, -5.952, 0.967, 2.0136, 0.9698, 0, ""], ["Tuft", -12.868, -1.372, 2.649, -1.2322, 0.6474, 0, ""], ["Specks", 14.128, -8.929, 1.607, 1.2451, 0.8723, 0, ""], ["Reed", 11.752, -6.259, 1.602, 0.2924, 1.2102, 0, ""], ["Reed", -3.274, 14.838, 1.068, 1.4041, 0.6084, 0, ""], ["Sorrel", 8.947, 6.913, 1.354, -0.0642, 1.1022, 0, ""], ["Starfish", 3.232, -12.803, 0.313, 2.2625, 0.7509, 0, ""], ["Tuft", -3.8, 6.524, 0.953, -1.4958, 0.8396, 0, ""], ["Specks", -10.413, 0.521, 1.777, 0.6773, 1.1159, 0, ""], ["Gravel", -11.614, -5.871, 2.863, -1.3354, 0.4722, 0, ""], ["Specks", 17.112, 3.644, 1.355, -1.6379, 0.6288, 0, ""], ["Specks", 1.64, -22.862, 1.003, 0.227, 0.7159, 0, ""], ["Gravel", -15.472, -5.191, 0.737, 2.905, 0.572, 0, ""], ["Starfish", 11.792, 13.77, 0.328, 0.7847, 0.6753, 0, ""], ["Step", 6.559, 17.363, 0.267, 2.1605, 0.4051, 0, ""], ["Reed", 1.634, 6.886, 0.953, 0.1221, 0.6182, 0, ""], ["Starfish", -20.948, -1.354, 0.327, 0.5971, 0.5782, 0, ""], ["Tuft", 1.166, -4.143, 0.944, -2.4943, 0.667, 0, ""], ["Reed", 5.6, -25.729, 0.249, -0.1535, 0.53, 0, ""], ["Tuft", -6.138, 10.481, 0.961, -2.5601, 0.6822, 0, ""], ["Sorrel", -12.741, -3.24, 2.868, 1.8421, 0.531, 0, ""], ["Shell", 12.48, -12.126, 0.248, -1.3124, 0.8785, 0, ""], ["Step", 6.726, 3.518, 0.963, -0.2358, 0.2253, 0, ""], ["Step", -4.562, -1.173, 0.903, 0.3652, 0.4309, 0, ""], ["Gravel", -15.005, -9.632, 0.585, -1.6972, 0.8135, 0, ""], ["Gravel", -0.085, 6.048, 0.918, -2.2797, 0.5013, 0, ""], ["Tuft", -12.26, 6.541, 0.787, 2.016, 0.7708, 0, ""], ["Reed", -12.533, 4.958, 0.76, 1.6699, 0.8809, 0, ""], ["Gravel", -6.114, -3.388, 1.489, 1.3431, 0.3722, 0, ""], ["Reed", 1.276, -7.779, 0.907, -1.3535, 1.0053, 0, ""], ["Gravel", 4.587, -26.867, 0.265, -2.8605, 0.5932, 0, ""], ["Buttercup", 6, -9.431, 1.065, -0.69, 0.5291, 0, ""], ["Daisy", 10.815, 7.097, 1.493, -0.9599, 1.2152, 0, ""], ["Daisy", -9.256, -3.554, 2.752, 0.1603, 0.6549, 0, ""], ["Poppy", -6.319, 8.249, 0.933, -0.6838, 0.9214, 0, ""], ["Tuft", 10.697, 6.817, 1.494, 0.5677, 1.0131, 0, ""], ["Reed", -6.547, 8.392, 0.939, -1.404, 1.0805, 0, ""], ["Reed", 17.727, 3.156, 1.229, -2.2605, 1.1831, 0, ""], ["Poppy", 2.972, 16.143, 1.062, 2.6433, 1.1947, 0, ""], ["Tuft", -2.103, 10.878, 1.003, 2.5449, 1.2015, 0, ""], ["Specks", -19.678, 2.834, 0.844, 1.867, 0.8471, 0, ""], ["Step", 0.04, 6.257, 0.918, 0.9556, 0.3864, 0, ""], ["Specks", 2.491, 10.87, 1.09, -2.1463, 0.8209, 0, ""], ["Specks", -3.408, -5.808, 0.897, 2.1595, 1.086, 0, ""], ["Reed", 2.195, -8.842, 0.949, 2.1424, 0.7354, 0, ""], ["Tuft", 17.881, 6.603, 1.2, 1.9264, 1.0521, 0, ""], ["Reed", 17.343, 5.036, 1.355, 1.9902, 0.6939, 0, ""], ["Specks", 6.654, 2.007, 0.982, 1.3087, 0.5247, 0, ""], ["Tuft", -8.828, 6.482, 0.869, -0.7293, 0.9157, 0, ""], ["Reed", -2.143, 15.154, 1.089, 1.4551, 0.9424, 0, ""], ["Tuft", 11.969, -10.159, 1.185, 2.1237, 0.8248, 0, ""], ["Specks", 9.966, -10.649, 0.953, 0.5463, 1.0213, 0, ""], ["Specks", -2.303, 2.02, 0.934, -2.4035, 1.0406, 0, ""], ["Buttercup", 6.161, -5.901, 1.305, 3.0383, 1.0147, 0, ""], ["Specks", -7.484, 5.899, 0.95, -0.0619, 1.2089, 0, ""], ["Hedge", -13.106, 8.473, 0.816, -2.2866, 0.5235, 0, ""], ["Specks", 9.518, -3.415, 1.598, 1.4807, 0.7872, 0, ""], ["Reed", -11.593, 8.865, 0.867, -0.3444, 1.2105, 0, ""], ["Tuft", 14.887, 3.857, 1.473, 1.9451, 0.8989, 0, ""], ["Gravel", 20.897, -1.231, 0.128, -2.7298, 0.7921, 0, ""], ["Reed", 15.774, 5.742, 1.397, 0.2845, 1.201, 0, ""], ["Specks", 8.968, -9.82, 1.255, 0.46, 0.6861, 0, ""], ["Grass", -14.293, 3.156, 0.965, 1.1427, 1.0893, 0, ""], ["Specks", -5.995, 8.113, 0.927, 1.5259, 1.2139, 0, ""], ["Specks", 7.053, -0.596, 1.234, -1.7249, 0.6311, 0, ""], ["Reed", -2.588, 13.335, 1.113, 0.3236, 0.5696, 0, ""], ["Tuft", 16.867, 5.959, 1.388, 2.2817, 0.5813, 0, ""], ["Tuft", 12.145, -4.904, 1.645, 0.0655, 0.6132, 0, ""], ["Shell", 6.41, 16.819, 0.377, 2.9452, 0.935, 0, ""], ["Daisy", 5.705, -4.545, 1.229, -0.9636, 0.7186, 0, ""], ["Step", -4.024, -13.213, 0.258, 2.6226, 0.3509, 0, ""], ["Toadstools", 17.788, 1.275, 0.862, 0.6953, 0.8434, 0, ""], ["Gravel", 1.572, 2.486, 0.918, -3.0925, 0.4076, 0, ""], ["Step", 1.678, -28.308, 1.145, 1.8737, 0.3829, 0, ""], ["Gravel", -0.481, 9.851, 0.946, -2.8087, 0.3682, 0, ""], ["Reed", 4.176, -2.583, 1.028, -0.2609, 0.7888, 0, ""], ["Buttercup", -1.432, 13.51, 1.145, 1.416, 0.7262, 0, ""], ["Reed", 7.415, 14.276, 0.644, 0.5946, 0.7, 0, ""], ["Tuft", 13.009, 3.942, 1.496, -0.104, 1.0111, 0, ""], ["Tuft", 15.643, 2.95, 1.466, 1.2511, 0.8498, 0, ""], ["Specks", -14.902, 7.357, 0.78, 0.9854, 0.6604, 0, ""], ["Reed", 4.812, 11.908, 1.067, -2.106, 0.8647, 0, ""], ["Reed", 7.575, 11.603, 0.944, -0.014, 0.9989, 0, ""], ["Sorrel", 1.908, -3.262, 0.962, 0.6074, 0.9063, 0, ""], ["Specks", -8.133, 3.684, 0.882, -0.5661, 0.6614, 0, ""], ["Tuft", 2.54, -3.999, 0.963, 1.8875, 0.822, 0, ""], ["Toadstools", -8.571, -7.812, 2.784, 0.6531, 0.4761, 0, ""], ["Daisy", -11.095, 5.248, 0.783, 0.4766, 1.2102, 0, ""], ["Specks", -7.061, -0.831, 1.307, -2.4473, 1.0303, 0, ""], ["Aster", 1.487, -9.839, 0.941, -2.0215, 0.854, 0, ""], ["Step", -0.745, 13.986, 1.118, -2.2069, 0.4846, 0, ""], ["Tuft", 14.612, 6.433, 1.388, -3.028, 0.9265, 0, ""], ["Tuft", 9.175, -5.287, 1.591, -2.8544, 1.1881, 0, ""], ["Step", 2.071, 2.172, 0.918, -0.3032, 0.5062, 0, ""], ["Gravel", 5.699, 3.582, 0.951, -1.3984, 0.4292, 0, ""], ["Specks", 3.426, -11.227, 0.674, 1.9374, 0.9027, 0, ""], ["Tuft", 11.914, -5.526, 1.648, -1.0882, 0.8639, 0, ""], ["Specks", 14.839, -3.755, 1.537, 0.4106, 0.6702, 0, ""], ["Grass", 10.442, -10.433, 1.042, 2.7642, 1.0836, 0, ""], ["Tuft", -11.141, 8.944, 0.882, -1.0702, 0.6044, 0, ""], ["Gravel", -0.497, -10.581, 0.75, 2.5055, 0.5258, 0, ""], ["Sorrel", 8.72, 10.514, 1.062, 0.2897, 0.9211, 0, ""], ["Specks", -11.256, 0.187, 2.073, 0.6555, 0.6057, 0, ""], ["Specks", -5.065, 8.421, 0.934, 1.3225, 0.8908, 0, ""], ["Tuft", -2.073, 16.786, 0.593, 1.2201, 1.1348, 0, ""], ["Tuft", -12.416, 9.493, 0.835, 1.3694, 0.569, 0, ""], ["Shell", 7.275, -10.818, 0.72, -2.8875, 0.7838, 0, ""], ["Tuft", -1.94, 11.865, 1.036, -3.0307, 0.8987, 0, ""], ["Reed", 18.804, 8.021, 0.95, -1.5164, 1.1724, 0, ""], ["Specks", 17.702, -0.707, 0.936, -0.0301, 0.5776, 0, ""], ["Specks", -6.558, 15.787, 1.022, -3.0685, 0.7342, 0, ""], ["Grass", 12.813, 11.465, 1.146, -2.3921, 0.6846, 0, ""], ["Buttercup", -4.564, 12.878, 1.018, 0.0768, 0.7039, 0, ""], ["Step", -11.821, -13.072, 0.223, 2.5973, 0.4055, 0, ""], ["Grass", -3.149, 13.761, 1.102, -1.6916, 1.1933, 0, ""], ["Buttercup", -2.169, 16.852, 0.573, -0.6626, 1.0337, 0, ""], ["Hedge", 9.198, 11.644, 1.025, 2.0798, 0.3934, 0, ""], ["Daisy", 7.431, 13.748, 0.746, -1.5476, 0.9764, 0, ""], ["Specks", -11.124, 5.298, 0.783, -1.2527, 0.8757, 0, ""], ["Sorrel", 3.533, 11.891, 1.108, -1.2936, 0.9983, 0, ""], ["Tuft", 3.478, 5.931, 0.951, -0.069, 0.8441, 0, ""], ["Tuft", 6.775, 13.656, 0.904, -3.0726, 0.8752, 0, ""], ["Gravel", -3.622, -23.17, 0.734, -3.0779, 1.0687, 0, ""], ["Step", 14.592, 12.796, 0.386, -0.2206, 0.4319, 0, ""], ["Daisy", 6.91, -8.338, 1.232, 0.8628, 1.0186, 0, ""], ["Reed", 4.547, 9.589, 1.054, 1.6372, 0.5387, 0, ""], ["Reed", -17.705, -2.247, 1.996, 1.0611, 0.5386, 0, ""], ["Step", -0.137, -0.968, 0.918, -2.909, 0.5111, 0, ""], ["Reed", -4.734, -9.166, 1.141, 2.9543, 0.5535, 0, ""], ["Hedge", 8.373, 10.176, 1.056, -0.9487, 0.7142, 0, ""], ["Specks", -3.25, 6.469, 0.954, 1.536, 0.7261, 0, ""], ["Specks", 1.878, -23.242, 1.11, 0.4019, 0.6596, 0, ""], ["Reed", -9.434, -8.102, 2.903, 2.1405, 1.1271, 0, ""], ["Specks", -13.641, -7.896, 2.693, -2.3925, 0.7901, 0, ""], ["Specks", -2.519, 10.148, 0.983, 2.6298, 0.7416, 0, ""], ["Tuft", 12.254, -3.109, 1.58, 2.7702, 0.9956, 0, ""], ["Reed", 8.719, -6.438, 1.55, 2.9791, 0.9883, 0, ""], ["Specks", -17.605, 7.426, 0.88, -2.6925, 1.0591, 0, ""], ["Tuft", 5.457, -4.685, 1.177, -0.6251, 0.5957, 0, ""], ["Gravel", -2.316, -22.15, 0.767, 1.1015, 0.8297, 0, ""], ["Specks", 4.527, 3.953, 0.953, 2.9004, 0.8138, 0, ""], ["Step", 13.102, -10.967, 0.656, -2.1786, 0.4948, 0, ""], ["Daisy", 16.112, 2.047, 1.381, -2.4211, 0.883, 0, ""], ["Daisy", 13.377, -3.199, 1.541, -0.2622, 0.5763, 0, ""], ["Specks", 7.824, -3.766, 1.558, -1.1916, 1.0459, 0, ""], ["Specks", 5.288, -7.339, 1.131, -1.0371, 0.6804, 0, ""], ["Specks", 15.341, -4.313, 1.252, 0.3839, 0.7012, 0, ""], ["Reed", 4.126, -25.78, 0.75, -0.9342, 0.8908, 0, ""], ["Gravel", -6.521, 0.684, 0.888, 1.1464, 0.3595, 0, ""], ["Starfish", -20.226, -1.666, 0.56, 2.0176, 1.0796, 0, ""], ["Sorrel", -2.292, 15.845, 0.982, 1.7794, 1.0132, 0, ""], ["Tuft", 11.557, 8.024, 1.428, 3.0775, 1.1245, 0, ""], ["Gravel", 9.52, 2.694, 1.208, 1.4378, 0.3202, 0, ""], ["Starfish", 20.103, 10.501, 0.409, -1.6755, 0.8954, 0, ""], ["Grass", 12.33, 6.338, 1.462, -0.3955, 0.5144, 0, ""], ["Tuft", 6.703, 4.818, 1.012, -1.0261, 1.0745, 0, ""], ["Specks", 16.701, 1.727, 1.238, 1.6838, 0.9656, 0, ""], ["Reed", 17.85, 10.214, 1.285, 0.9266, 0.5602, 0, ""], ["Toadstools", 2.172, 8.122, 0.965, 0.3451, 0.864, 0, ""], ["Reed", -18.822, -0.967, 1.363, -1.8169, 0.9817, 0, ""], ["Reed", -8.494, -7.774, 2.769, -0.1476, 0.7257, 0, ""], ["Tuft", -6.134, 7.305, 0.922, -1.2674, 1.2131, 0, ""], ["Reed", -6.878, 5.772, 0.951, 3.0683, 0.7714, 0, ""], ["Specks", -13.54, 5.418, 0.777, -2.4198, 0.7273, 0, ""], ["Tuft", 1.075, 17.079, 0.597, -2.9769, 0.8161, 0, ""], ["Specks", 2.781, -28.761, 0.921, 1.1544, 0.5895, 0, ""], ["Buttercup", -7.393, -3.073, 2.065, -2.9332, 0.6928, 0, ""], ["Grass", -2.609, 10.279, 0.986, 2.0493, 0.5456, 0, ""], ["Tuft", 1.366, -0.471, 0.952, 1.5937, 0.9145, 0, ""], ["Gravel", 2.048, 18.304, 0.346, 0.4711, 1.1032, 0, ""], ["Specks", 15.5, 5.451, 1.389, 1.3308, 0.6438, 0, ""], ["Reed", 2.872, 4.147, 0.943, -1.1556, 1.064, 0, ""], ["Aster", 8.361, 4.533, 1.184, -0.79, 0.768, 0, ""], ["Tuft", 9.446, -0.159, 1.385, -2.7572, 1.0204, 0, ""], ["Specks", 14.605, 10.549, 1.413, -2.0158, 0.5537, 0, ""], ["Tuft", 3.419, -23.393, 0.884, -2.4244, 0.6388, 0, ""], ["Reed", -14.741, 11.86, 0.247, -2.3135, 0.7505, 0, ""], ["Specks", -6.103, 1.649, 0.906, 0.1359, 1.0489, 0, ""], ["Reed", -4.872, -10.892, 0.872, 3.0887, 0.8247, 0, ""], ["Tuft", -15.228, -0.293, 2.18, -2.8941, 1.1221, 0, ""], ["Specks", -12.698, 4.882, 0.762, -2.9258, 1.1381, 0, ""], ["Specks", 2.207, 16.077, 1.026, 2.7643, 1.1142, 0, ""], ["Reed", -14.43, 4.795, 0.861, 0.7976, 0.5916, 0, ""], ["Tuft", 14.232, 10.026, 1.411, 0.4841, 0.8828, 0, ""], ["Shell", 3.205, -27.207, 0.847, 2.7452, 0.6992, 0, ""], ["Reed", 2.587, 13.57, 1.126, -2.0713, 1.1288, 0, ""], ["Reed", -6.754, -1.013, 1.24, 0.9166, 0.6095, 0, ""], ["Gravel", 9.886, -12.088, 0.3, -1.7861, 1.0351, 0, ""], ["Tuft", -14.752, -3.351, 2.535, -0.7868, 1.1023, 0, ""], ["Specks", -19.108, -0.079, 1.068, -1.299, 0.8684, 0, ""], ["Specks", 2.106, 7.004, 0.952, 1.934, 0.7815, 0, ""], ["Reed", 5.773, -2.956, 1.23, -1.4571, 0.6037, 0, ""], ["Poppy", 8.541, -9.818, 1.176, -2.9216, 0.9888, 0, ""], ["Sorrel", 3.353, 8.476, 0.992, 2.4284, 0.5278, 0, ""], ["Specks", -16.928, 7.639, 0.836, 1.338, 1.0623, 0, ""], ["Tuft", -14.154, -6.857, 2.227, 2.9896, 0.5797, 0, ""], ["Sorrel", -3.903, 1.378, 0.95, 2.0097, 0.6555, 0, ""], ["Tuft", 16.269, 3.616, 1.442, 2.7732, 0.6835, 0, ""], ["Tuft", -6.751, -6.08, 2.164, -1.7382, 0.9975, 0, ""], ["Specks", -7.127, 15.343, 0.952, 3.0335, 0.8817, 0, ""], ["Step", -10.632, -4.413, 2.787, -0.6911, 0.4901, 0, ""], ["Sorrel", -7.397, 12.563, 0.942, -2.1906, 0.8693, 0, ""], ["Tuft", 16.262, 10.088, 1.406, -0.6432, 1.1532, 0, ""], ["Gravel", -0.225, 8.147, 0.92, -2.7099, 0.2417, 0, ""], ["Step", -3.624, -1.577, 0.893, 0.3885, 0.3549, 0, ""], ["Reed", 4.717, 14.149, 1.003, 1.5435, 0.9741, 0, ""], ["Reed", 7.509, -3.393, 1.523, -2.5174, 0.8746, 0, ""], ["Tuft", -19.531, 4.667, 0.922, -0.4172, 0.6705, 0, ""], ["Grass", 8.165, -8.51, 1.364, -2.3285, 1.0946, 0, ""], ["Gravel", 1.575, 5.594, 0.919, 1.0705, 0.5098, 0, ""], ["Tuft", -3.339, -3.009, 0.905, -1.3155, 0.5377, 0, ""], ["Tuft", -8.483, 6.158, 0.879, -1.452, 1.0305, 0, ""], ["Tuft", -3.481, 5.252, 0.952, -2.8876, 0.665, 0, ""], ["Reed", -1.72, -6.07, 0.822, 0.1375, 0.8671, 0, ""], ["Sorrel", 1.282, -4.974, 0.93, 1.3618, 1.0689, 0, ""], ["Specks", -6.489, 12.231, 0.94, 1.3101, 0.8577, 0, ""], ["Toadstools", 11.493, -0.987, 1.533, 2.8551, 0.7965, 0, ""], ["Step", -21.465, 2.182, 0.367, -2.3644, 0.286, 0, ""], ["Tuft", -3.792, 5.596, 0.952, 0.2524, 1.0527, 0, ""], ["Buttercup", -16.688, 1.083, 1.419, 2.4916, 0.6543, 0, ""], ["Reed", -10.453, -7.259, 2.872, 1.685, 0.709, 0, ""], ["Step", -0.985, 3.54, 0.918, 1.1114, 0.3599, 0, ""], ["Specks", 12.765, 10.343, 1.36, -2.3568, 0.6722, 0, ""], ["Starfish", -15.793, -9.257, 0.277, -1.2762, 0.6481, 0, ""], ["Tuft", 8.978, 7.955, 1.344, -94e-4, 0.9466, 0, ""], ["Gravel", -1.985, -13.075, 0.653, -1.4149, 0.5505, 0, ""], ["Tuft", 1.118, -3.395, 0.954, 1.1426, 0.9702, 0, ""], ["Step", -1.09, 8.598, 0.927, 0.6561, 0.2661, 0, ""], ["Gravel", -20.933, 0.214, 0.374, 1.1088, 0.5392, 0, ""], ["Tuft", -6.38, 4.621, 0.943, -0.4412, 0.7255, 0, ""], ["Step", -0.426, 2.583, 0.918, -0.4624, 0.3389, 0, ""], ["Specks", 0.855, -7.722, 0.849, 2.8354, 0.5762, 0, ""], ["Reed", -7.653, -7.156, 2.552, 1.6236, 1.1207, 0, ""], ["Gravel", -3.224, -29.782, 0.405, -1.7043, 0.5467, 0, ""], ["Specks", 8.884, 0.353, 1.283, 1.0741, 0.7218, 0, ""], ["Specks", 9.668, 9.952, 1.242, -3.136, 0.6389, 0, ""], ["Hedge", 4.302, -7.97, 0.995, -0.2284, 0.3688, 0, ""], ["Daisy", -11.249, -7.776, 2.915, -2.118, 0.6645, 0, ""], ["Tuft", -18.849, -1.071, 1.357, 0.3176, 1.0013, 0, ""], ["Reed", 10.961, 10.672, 1.299, 1.1042, 0.8301, 0, ""], ["Sorrel", 5.468, 8.793, 1.046, 0.0667, 1.115, 0, ""], ["Tuft", 6.191, -4.52, 1.328, 3.0836, 0.799, 0, ""], ["Grass", -7.381, 8.327, 0.913, 0.9397, 1.0231, 0, ""], ["Gravel", 2.789, -12.835, 0.409, 2.6165, 0.7316, 0, ""], ["Poppy", -7.725, -0.864, 1.544, 2.0939, 1.0868, 0, ""], ["Sorrel", 10.945, 8.053, 1.45, -1.9675, 0.5994, 0, ""], ["Tuft", -11.202, 4.537, 0.771, 0.8669, 1.1901, 0, ""], ["Specks", -15.242, 2.101, 1.266, -2.8121, 0.5477, 0, ""], ["Specks", -9.036, 7.958, 0.9, -2.0824, 0.5239, 0, ""], ["Specks", -7.352, -9.8, 2.121, -0.2279, 1.1951, 0, ""], ["Specks", 17.055, 7.318, 1.362, -1.946, 0.5824, 0, ""], ["Daisy", 8.11, 6.297, 1.184, -2.9212, 0.9178, 0, ""], ["Specks", 3.221, -7.054, 0.967, 0.3783, 0.8609, 0, ""], ["Tuft", -3.462, 7.798, 0.951, -2.4031, 0.8493, 0, ""], ["Specks", 15.833, -1.861, 1.429, -2.9873, 0.5755, 0, ""], ["Specks", 14.688, 8.777, 1.417, -1.9131, 0.9464, 0, ""], ["Buttercup", -5.055, 1.665, 0.934, -0.1925, 1.0954, 0, ""], ["Tuft", -5.318, -10.204, 1.198, 1.9093, 0.9219, 0, ""], ["Step", -11.085, 1.81, 1.378, -0.44, 0.2983, 0, ""], ["Buttercup", 9.132, -6.963, 1.548, -1.7993, 0.835, 0, ""], ["Daisy", 6.635, 2.073, 0.975, -1.7149, 0.6747, 0, ""], ["Tuft", -13.535, 6.204, 0.784, -2.9613, 1.0935, 0, ""], ["Daisy", -6.787, 10.663, 0.951, 1.8122, 0.7993, 0, ""], ["Reed", -9.262, -0.919, 2.045, 2.4908, 0.6127, 0, ""], ["Specks", 8.261, 0.172, 1.245, 1.7195, 1, 0, ""], ["Tuft", 1.908, 15.615, 1.071, -3.0192, 0.6861, 0, ""], ["Specks", 13.293, 7.373, 1.449, -0.9893, 0.5437, 0, ""], ["Tuft", 11.198, -9.882, 1.342, -2.0113, 1.0367, 0, ""], ["Step", 12.386, 1.122, 1.559, -1.1007, 0.2381, 0, ""], ["Tuft", -8.027, -9.219, 2.499, -1.4195, 0.5912, 0, ""], ["Specks", -17.919, -0.222, 1.606, 0.8817, 1.1369, 0, ""], ["Specks", -13.217, -7.552, 2.964, -2.3312, 0.8683, 0, ""], ["Shell", 21.922, 4.265, 0.14, -1.5032, 0.6872, 0, ""], ["Sorrel", 11.32, 12.283, 0.869, -2.1148, 1.1006, 0, ""], ["Specks", 11.587, 3.477, 1.538, 0.7097, 0.9543, 0, ""], ["Reed", -20.865, -2.928, 0.218, 1.6559, 1.137, 0, ""], ["Reed", 21.812, 3.07, 0.148, 1.2135, 1.0085, 0, ""], ["Daisy", -5.071, 16.64, 1.051, -1.9277, 0.5913, 0, ""], ["Toadstools", 0.831, 12.325, 1.096, -2.5643, 0.4877, 0, ""], ["Tuft", 12.027, -7.277, 1.581, -3.0728, 0.604, 0, ""], ["Step", -0.087, 3.121, 0.918, -0.3964, 0.4134, 0, ""], ["Tuft", 8.297, -5.198, 1.549, 0.0222, 1.0684, 0, ""], ["Reed", 12.174, 7.99, 1.426, 1.8354, 0.5357, 0, ""], ["Gravel", 20.928, 4.685, 0.298, 1.3374, 0.6536, 0, ""], ["Specks", -5.83, 6.472, 0.941, -2.5244, 0.5355, 0, ""], ["Tuft", -3.94, -24.723, 1.028, -1.3981, 1.1768, 0, ""], ["Gravel", 20.844, 1.843, 0.259, 1.2454, 0.8318, 0, ""], ["Specks", -14.827, 0.346, 1.977, 2.8669, 1.1228, 0, ""], ["Tuft", -5.633, 3.376, 0.932, -3.1209, 1.0179, 0, ""], ["Tuft", 8.516, 1.837, 1.117, 1.4529, 0.7954, 0, ""], ["Tuft", -6.411, 0.821, 0.888, 0.1186, 0.8267, 0, ""], ["Reed", -6.454, 16.698, 0.813, 2.9955, 0.9108, 0, ""], ["Tuft", 14.495, 6.251, 1.382, -2.5291, 0.5609, 0, ""], ["Specks", 6.066, 12.51, 0.996, 3.0587, 1.0952, 0, ""], ["Specks", -13.455, 7.684, 0.818, -3.029, 0.9854, 0, ""], ["Tuft", 11.422, -8.876, 1.481, -0.992, 1.0832, 0, ""], ["Tuft", 9.132, 11.243, 1.042, -1.4731, 0.7902, 0, ""], ["Reed", -4.246, -9.559, 0.911, -1.6868, 0.5782, 0, ""], ["Gravel", -13.413, 12.491, 0.243, 0.9934, 0.8393, 0, ""], ["Reed", -9.215, 7.295, 0.89, -0.8343, 1.2138, 0, ""], ["Reed", 16.376, -3.29, 1.093, 1.6379, 0.9846, 0, ""], ["Specks", -3.199, 3.34, 0.948, -2.4004, 0.7613, 0, ""], ["Aster", 2.439, 16.292, 1.007, 1.2445, 0.8215, 0, ""], ["Sorrel", 16.943, 5.967, 1.39, -1.642, 1.1932, 0, ""], ["Specks", -3.353, -5.6, 0.89, 2.1071, 1.1826, 0, ""], ["Reed", -7.855, 3.472, 0.907, -0.4423, 0.7357, 0, ""], ["Toadstools", 1.568, -4.567, 0.958, 1.1855, 0.4881, 0, ""], ["Toadstools", -9.264, -0.441, 1.881, -0.554, 0.7469, 0, ""], ["Starfish", 4.362, -28.541, 0.26, -1.4324, 0.8621, 0, ""], ["Reed", -15.341, -6.203, 0.654, -2.0376, 0.5323, 0, ""], ["Poppy", 2.439, -8.944, 0.96, 1.4001, 0.7185, 0, ""], ["Tuft", 5.769, 6.475, 1.018, -1.308, 1.2095, 0, ""], ["Toadstools", 4.812, -0.229, 0.988, -1.2469, 0.8576, 0, ""], ["Tuft", 11.172, 8.033, 1.432, -0.0537, 0.8193, 0, ""], ["Tuft", 18.692, 2.487, 0.777, 2.6882, 0.7517, 0, ""], ["Step", -14.249, -11.202, 0.343, 62e-4, 0.5373, 0, ""], ["Gravel", 10.531, 13.368, 0.58, 0.0204, 1.1001, 0, ""], ["Shell", -4.848, 19.324, 0.175, -1.5337, 1.2134, 0, ""], ["Tuft", -1.895, -7.507, 0.829, -3.0787, 0.6759, 0, ""], ["Specks", 18.5, 8.465, 1.128, 2.2614, 0.9751, 0, ""], ["Reed", -5.739, 5.134, 0.947, 0.2719, 1.1405, 0, ""], ["Reed", 18.486, 8.106, 1.115, -2.9425, 1.0251, 0, ""], ["Specks", -9.483, -1.665, 2.372, 1.9049, 0.9029, 0, ""], ["Specks", -4.527, -8.274, 1.148, -1.625, 0.6992, 0, ""], ["Step", -0.764, 11.928, 1.039, -0.1989, 0.3714, 0, ""], ["Gravel", 12.545, 14.186, 0.208, 0.2571, 0.9486, 0, ""], ["Step", -0.11, -1.21, 0.917, 3.033, 0.4605, 0, ""], ["Gravel", 20.789, 4.518, 0.326, -2.3989, 0.8689, 0, ""], ["Specks", 11.21, 6.235, 1.494, -1.4606, 0.7828, 0, ""], ["Tuft", -9.908, 0.84, 1.549, 0.3195, 0.5501, 0, ""], ["Tuft", 5.774, -8.871, 1.091, 3.0539, 0.9913, 0, ""], ["Gravel", 4.076, -12.721, 0.247, 0.2217, 0.9174, 0, ""], ["Specks", 9.352, -2.045, 1.61, -2.4694, 0.8604, 0, ""], ["Tuft", 8.915, 12.313, 0.894, 1.882, 0.8311, 0, ""], ["Reed", 1.186, -0.195, 0.937, -0.3689, 0.6087, 0, ""], ["Poppy", 13.386, -6.23, 1.654, 1.583, 0.7306, 0, ""], ["Specks", 1.548, 17.02, 0.667, -2.0316, 0.9448, 0, ""], ["Poppy", 2.64, 16.47, 0.97, -0.4544, 0.8608, 0, ""], ["Tuft", -6.78, -5.867, 2.167, -2.8466, 0.5365, 0, ""], ["Shell", -14.233, -11.738, 0.226, 3.0476, 1.1196, 0, ""], ["Step", -3.983, 0.527, 0.927, 0.2726, 0.4704, 0, ""], ["Tuft", -13.087, 7.154, 0.814, -1.0573, 0.7659, 0, ""], ["Reed", 13.594, -4.191, 1.623, -0.1173, 1.1025, 0, ""], ["Specks", 1.293, 8.246, 0.96, 0.1902, 0.9497, 0, ""], ["Daisy", 15.074, 10.946, 1.383, 0.4773, 0.9608, 0, ""], ["Sorrel", -7.381, 1.345, 0.933, -1.9218, 0.6048, 0, ""], ["Specks", 11.771, -2.901, 1.585, -0.5656, 0.7277, 0, ""], ["Reed", 2.846, -29.418, 0.594, 0.4282, 0.7568, 0, ""], ["Tuft", -10.097, -8.041, 2.895, -2.9271, 1.1882, 0, ""], ["Reed", -9.493, 5.019, 0.808, -0.6496, 1.182, 0, ""], ["Aster", 11.209, 10.576, 1.305, 2.2328, 0.5287, 0, ""], ["Starfish", 10.519, -11.569, 0.443, -0.5196, 1.0901, 0, ""], ["Gravel", 10.182, 14.005, 0.415, -0.4674, 1.2077, 0, ""], ["Reed", 12.434, 2.512, 1.635, 2.8041, 0.9973, 0, ""], ["Shell", 19.741, -2.133, 0.3, 1.268, 0.8081, 0, ""], ["Tuft", 7.598, 0.25, 1.154, -0.0741, 0.533, 0, ""], ["Reed", 11.32, -8.422, 1.515, -0.908, 1.0995, 0, ""], ["Tuft", 6.854, -1.352, 1.284, -1.668, 0.5291, 0, ""], ["Step", 19.199, -4.118, 0.119, -0.4394, 0.3989, 0, ""], ["Reed", -7.891, -3.641, 2.409, 3.092, 0.9616, 0, ""], ["Step", -0.43, 8.09, 0.919, -2.423, 0.3712, 0, ""], ["Hedge", 2.209, -10.7, 0.896, 0.6868, 0.668, 0, ""], ["Specks", -7.592, -11.497, 1.655, -0.6655, 0.5142, 0, ""], ["Step", -12.504, 2.639, 1.118, 1.3071, 0.2888, 0, ""], ["Reed", -6.226, 12.769, 0.961, 0.7087, 0.8203, 0, ""], ["Specks", 13.947, -4.561, 1.623, -2.2711, 0.9331, 0, ""], ["Daisy", -4.914, 13.088, 1, -0.2661, 0.8438, 0, ""], ["Gravel", -2.542, 0.029, 0.923, -0.8423, 0.3193, 0, ""], ["Hedge", -5.537, 11.43, 1.001, 0.6842, 0.373, 0, ""], ["Specks", -13.273, 6.288, 0.793, 2.4878, 1.0357, 0, ""], ["Tuft", -9.819, 6.348, 0.862, 2.3102, 1.0497, 0, ""], ["Tuft", 4.577, -3.695, 1.059, 1.0004, 0.6034, 0, ""], ["Daisy", 9.608, 8.813, 1.357, -0.2203, 0.9519, 0, ""], ["Tuft", -13.302, 1.266, 1.671, -1.4242, 0.7499, 0, ""], ["Reed", 2.466, 17.461, 0.607, -0.1306, 0.7095, 0, ""], ["Reed", 4.919, 9.405, 1.068, 2.7792, 1.114, 0, ""], ["Buttercup", 3.081, -1.977, 0.973, 1.383, 1.205, 0, ""], ["Shell", 6.972, 14.603, 0.666, 2.97, 0.978, 0, ""], ["Step", -7.427, -13.461, 0.283, 1.1821, 0.3524, 0, ""], ["Tuft", 9.332, -9.814, 1.3, 0.5854, 0.9747, 0, ""], ["Tuft", 12.342, 3.7, 1.534, -0.6802, 0.9506, 0, ""], ["Reed", -6.673, 3.277, 0.909, 0.4257, 1.1041, 0, ""], ["Gravel", -4.297, -22.336, 0.269, 1.1314, 0.8852, 0, ""], ["Tuft", 4.995, -6.977, 1.094, -0.4465, 0.7084, 0, ""], ["Reed", 11.384, 5.957, 1.484, 1.3806, 0.7451, 0, ""], ["Tuft", 7.506, 13.66, 0.749, -2.7731, 0.8526, 0, ""], ["Specks", 1.262, -0.994, 0.952, -1.0777, 0.823, 0, ""], ["Poppy", -4.482, -2.561, 0.98, 0.1526, 0.6118, 0, ""], ["Tuft", 15.011, 3.557, 1.49, -2.8293, 1.1768, 0, ""], ["Reed", -8.471, 10.599, 0.939, -0.4793, 0.9617, 0, ""], ["Specks", 5.897, -8.001, 1.187, 2.1401, 0.5818, 0, ""], ["Poppy", -4.929, 14.271, 1.062, -1.9749, 1.1993, 0, ""], ["Buttercup", 2.95, 9.586, 1.029, 2.7466, 0.7972, 0, ""], ["Hedge", 10.643, 9.628, 1.343, 1.3259, 0.7849, 0, ""], ["Reed", 5.77, 0.213, 1.022, -0.0551, 0.5726, 0, ""], ["Tuft", 17.765, 7.681, 1.312, 1.2397, 1.1931, 0, ""], ["Tuft", 18.671, 3.594, 0.944, -2.3066, 0.7987, 0, ""], ["Specks", 7.478, 6.167, 1.101, 1.7745, 0.8207, 0, ""], ["Tuft", -6.783, -2.117, 1.513, 1.9464, 0.7593, 0, ""], ["Tuft", -2.448, -11.215, 0.783, -2.9918, 0.8633, 0, ""], ["Tuft", -10.519, -3.39, 2.81, 1.235, 0.983, 0, ""], ["Reed", 11.626, 7.806, 1.428, 1.7953, 0.6767, 0, ""], ["Sorrel", 15.383, 2.275, 1.467, -1.4533, 0.6535, 0, ""], ["Reed", -15.474, 7.501, 0.774, -2.6994, 1.1871, 0, ""], ["Grass", -5.025, 13.008, 0.988, 1.2618, 0.5312, 0, ""], ["Reed", -7.468, -1.611, 1.672, -3.1068, 0.9227, 0, ""], ["Specks", 4.311, 6.855, 0.969, -1.447, 1.213, 0, ""], ["Tuft", -14.501, -2.793, 2.836, -1.8492, 0.9487, 0, ""], ["Reed", 6.266, -4.356, 1.336, 2.6015, 0.6162, 0, ""], ["Tuft", 13.768, 0.055, 1.548, -0.8749, 0.5571, 0, ""], ["Reed", 2.351, -13.427, 0.459, 0.5739, 0.9947, 0, ""], ["Tuft", -2.168, -9.608, 0.781, -0.3444, 0.5727, 0, ""], ["Step", -20.72, 0.379, 0.424, -2.8409, 0.4901, 0, ""], ["Tuft", -5.751, 12.273, 0.986, 0.455, 0.6295, 0, ""], ["Tuft", 5.431, -9.126, 1.064, 0.3236, 1.1137, 0, ""], ["Shell", -1.995, -21.712, 0.731, 0.296, 1.1121, 0, ""], ["Starfish", 5.507, -25.251, 0.287, -0.3252, 0.7177, 0, ""], ["Shell", -9.749, 16.76, 0.182, 2.3385, 0.6934, 0, ""], ["Grass", 1.167, -1.858, 0.949, 1.8219, 0.5214, 0, ""], ["Daisy", 11.006, -7.674, 1.589, -2.3175, 0.9295, 0, ""], ["Gravel", 4.843, 17.919, 0.37, -1.4717, 0.545, 0, ""], ["Tuft", -17.047, 9.333, 0.797, -1.7844, 0.8518, 0, ""], ["Hedge", -13.557, 6.787, 0.816, -0.3104, 0.5319, 0, ""], ["Specks", 10.539, 10.932, 1.252, 1.8176, 0.5529, 0, ""], ["Shell", 1.779, -30.165, 0.328, 2.4208, 0.9422, 0, ""], ["Shell", -3.086, -13.699, 0.257, 1.2568, 0.7599, 0, ""], ["Gravel", 2.574, -27.276, 1.092, -2.2396, 0.3335, 0, ""], ["Daisy", -10.658, -7.139, 2.856, 1.9949, 0.5867, 0, ""], ["Specks", -16.151, 8.674, 0.778, -1.8151, 1.1674, 0, ""], ["Sorrel", -13.206, 7.306, 0.817, -0.3123, 0.7856, 0, ""], ["Tuft", -7.236, 7.12, 0.902, 2.1535, 0.9044, 0, ""], ["Step", 13.118, 12.551, 0.603, -2.98, 0.5309, 0, ""], ["Daisy", -9.127, 3.266, 0.853, 0.5834, 0.7353, 0, ""], ["Poppy", 1.667, -8.039, 0.925, 1.7989, 0.6222, 0, ""], ["Specks", -9.474, -9.398, 2.888, -0.7787, 0.9713, 0, ""], ["Aster", -2.914, 8.418, 0.955, 1.223, 0.5982, 0, ""], ["Specks", 9.27, 2.015, 1.203, -1.3881, 1.1746, 0, ""], ["Reed", -19.644, 5.668, 0.776, -1.007, 0.8718, 0, ""], ["Reed", 9.847, 11.745, 1.09, -1.1887, 0.7104, 0, ""], ["Specks", 4.202, 1.128, 0.956, -0.354, 0.5296, 0, ""], ["Gravel", -2.824, 5.102, 0.929, -2.8553, 0.3079, 0, ""], ["Grass", 7.922, 13.378, 0.739, -0.2032, 1.1786, 0, ""], ["Specks", 0.576, -1.72, 0.948, -2.9083, 0.8362, 0, ""], ["Aster", -5.359, -4.952, 1.497, -1.6445, 0.8415, 0, ""], ["Sorrel", -7.167, -2.338, 1.762, -2.0319, 1.2063, 0, ""], ["Tuft", 6.723, -7.388, 1.338, 2.5993, 0.8699, 0, ""], ["Step", 0.177, -9e-3, 0.918, -0.7759, 0.279, 0, ""], ["Reed", -4.249, -11.279, 0.622, -0.2602, 0.6062, 0, ""], ["Tuft", 9.997, -1.604, 1.556, 0.723, 0.8488, 0, ""], ["Specks", -12.91, 7.436, 0.819, 0.2706, 0.9052, 0, ""], ["Specks", -10.684, 5.257, 0.8, 1.2881, 0.9913, 0, ""], ["Tuft", -12.022, 0.769, 1.885, 1.1229, 0.745, 0, ""], ["Specks", -3.771, 15.893, 1.067, -2.5485, 0.8534, 0, ""], ["Tuft", -15.021, 2.611, 1.118, -0.3799, 0.6347, 0, ""], ["Daisy", 10.064, 0.508, 1.415, 2.2116, 0.7593, 0, ""], ["Poppy", 15.105, -0.137, 1.486, 0.9742, 0.5363, 0, ""], ["Specks", 4.685, 1.44, 0.961, 0.8002, 1.058, 0, ""], ["Specks", -16.93, 0.953, 1.422, 2.4874, 0.5498, 0, ""], ["Tuft", 7.909, 1.221, 1.084, -0.162, 0.8661, 0, ""], ["Reed", -13.082, 1.302, 1.654, -0.6851, 0.6246, 0, ""], ["Starfish", 21.205, 9.829, 0.254, 0.472, 0.5919, 0, ""], ["Reed", -6.981, 0.895, 0.926, -2.3169, 0.9859, 0, ""], ["Step", -3.575, -26.043, 0.941, -1.5017, 0.5089, 0, ""], ["Tuft", 17.105, 7.465, 1.353, -1.7101, 1.048, 0, ""], ["Aster", -12.856, -0.881, 2.518, -1.6908, 0.7212, 0, ""], ["Reed", -2.408, -7.669, 0.805, -1.6985, 0.8495, 0, ""], ["Gravel", -3.974, -25.633, 0.862, 0.6551, 0.6608, 0, ""], ["Reed", -17.104, 2.993, 0.961, -2.5777, 0.5879, 0, ""], ["Gravel", -15.534, -4.596, 1.017, 2.5894, 0.5268, 0, ""], ["Reed", 7.316, 4.332, 1.02, -0.655, 0.6365, 0, ""], ["Tuft", 17.593, 7.291, 1.314, -1.8679, 0.7631, 0, ""], ["Specks", -19.187, 6.604, 0.771, -3.0793, 1.1144, 0, ""], ["Poppy", -6.721, 3.087, 0.907, -0.4934, 0.5601, 0, ""], ["Shell", -18.708, -4.193, 0.169, 1.8352, 0.5156, 0, ""], ["Gravel", 9.649, 13.4, 0.589, 0.9176, 1.1956, 0, ""], ["Reed", 2.247, -23.869, 1.154, 1.369, 1.1353, 0, ""], ["Reed", -3.472, -30.017, 0.31, 1.2884, 1.1403, 0, ""], ["Shell", 12.575, -10.693, 0.843, -2.0958, 0.9727, 0, ""], ["Step", 11.144, 2.678, 1.451, 2.1725, 0.3819, 0, ""], ["Step", 1.614, -26.98, 1.129, -2.0961, 0.352, 0, ""], ["Tuft", -3.851, 4.869, 0.952, -1.779, 0.6188, 0, ""], ["Gravel", -7.686, 16.714, 0.56, -0.6948, 1.1418, 0, ""], ["Specks", -9.031, 6.275, 0.859, 1.4357, 1.0081, 0, ""], ["Reed", 0.436, 8.829, 0.957, 0.8979, 1.1912, 0, ""], ["Specks", -6.385, 1.71, 0.906, 1.414, 0.9611, 0, ""], ["Reed", -7.265, 5.113, 0.929, -3.1185, 1.0682, 0, ""], ["Reed", 3.384, 12.211, 1.112, 3.0543, 0.7816, 0, ""], ["Gravel", 7.162, 3.193, 0.958, 47e-4, 0.4457, 0, ""], ["Reed", -3.787, 7.395, 0.954, 1.8413, 0.9939, 0, ""], ["Reed", 14.577, 6.469, 1.389, 1.4169, 1.1458, 0, ""], ["Step", 4.711, -24.04, 0.401, -1.1756, 0.4006, 0, ""], ["Shell", 17.311, -10.288, 0.268, 0.779, 0.6279, 0, ""], ["Reed", 16.934, 7.033, 1.372, -2.1964, 0.6185, 0, ""], ["Shell", 4.309, -11.553, 0.438, 0.9413, 1.1226, 0, ""], ["Step", -0.808, 0.296, 0.92, -2.3376, 0.4993, 0, ""], ["Sorrel", -7.932, -11.65, 1.625, 2.5888, 0.9836, 0, ""], ["Aster", 5.465, -8.997, 1.073, -1.8896, 1.1792, 0, ""], ["Aster", 8.05, 5.147, 1.173, 2.6835, 0.8466, 0, ""], ["Grass", -2.826, -4.08, 0.876, -0.9686, 0.5636, 0, ""], ["Specks", 18.61, 7.672, 1.019, -1.9527, 0.5615, 0, ""], ["Specks", 1.04, -1.599, 0.95, -0.0461, 0.8053, 0, ""], ["Tuft", -8.831, 4.678, 0.844, 2.8078, 0.8545, 0, ""], ["Reed", -17.056, 9.559, 0.767, 0.2063, 1.1953, 0, ""], ["Tuft", 10.619, -5.245, 1.67, 1.2658, 1.2128, 0, ""], ["Specks", -9.753, -11.492, 2.079, 2.7221, 1.0236, 0, ""], ["Tuft", -9.912, 4.884, 0.8, -1.5198, 0.803, 0, ""], ["Tuft", -5.513, 17.098, 0.851, 0.6473, 0.8165, 0, ""], ["Daisy", -15.978, -3.438, 1.992, -2.7409, 0.7245, 0, ""], ["Starfish", -20.51, 8.346, 0.369, -2.8932, 1.0368, 0, ""], ["Tuft", -2.697, -3.497, 0.884, 2.0033, 0.9674, 0, ""], ["Specks", -14.995, -2.243, 2.806, -2.7302, 0.7443, 0, ""], ["Starfish", -4.191, -25.903, 0.674, -2.9568, 1.1292, 0, ""], ["Tuft", -7.603, 7.766, 0.88, 0.2177, 0.7803, 0, ""], ["Buttercup", -5.656, 4.776, 0.945, 0.1948, 0.5339, 0, ""], ["Sorrel", -3.779, 4.069, 0.952, 1.0001, 1.0848, 0, ""], ["Gravel", -7.87, -14.022, 0.096, 1.4583, 0.5261, 0, ""], ["Specks", -17.963, 8.088, 0.813, 0.9911, 0.6609, 0, ""], ["Grass", -8.189, -11.77, 1.597, 1.0759, 1.0234, 0, ""], ["Reed", -10.337, -10.387, 2.863, 1.7455, 0.9296, 0, ""], ["Daisy", 1.245, 7.852, 0.956, 0.6186, 0.7031, 0, ""], ["Specks", -14.056, 7.343, 0.843, -0.1807, 1.0561, 0, ""], ["Specks", 7.42, 10.831, 0.988, 0.9434, 0.7479, 0, ""], ["Tuft", -12.977, -3.006, 2.841, 2.533, 1.036, 0, ""], ["Tuft", -6.272, -8.684, 1.867, 2.8438, 0.9156, 0, ""], ["Sorrel", -1.788, 8.185, 0.952, -0.7396, 1.0102, 0, ""], ["Reed", 8.733, 9.599, 1.159, -2.7973, 0.9165, 0, ""], ["Reed", 8.471, -2.054, 1.561, 2.6237, 0.9696, 0, ""], ["Gravel", 19.703, 5.672, 0.549, -11e-4, 1.0323, 0, ""], ["Hedge", 7.32, 12.472, 0.951, -0.9267, 0.7557, 0, ""], ["Grass", 14.065, 4.046, 1.437, 2.153, 0.6301, 0, ""], ["Tuft", -8.391, 6.372, 0.892, -0.508, 0.9396, 0, ""], ["Reed", -3.48, 16.861, 0.822, 1.77, 1.0813, 0, ""], ["Tuft", 3.158, 4.726, 0.952, 2.7583, 0.8868, 0, ""], ["Reed", 3.177, 9.403, 1.029, -0.6025, 0.5722, 0, ""], ["Tuft", 1.027, -8.823, 0.897, 1.9922, 0.752, 0, ""], ["Grass", 11.921, -5.036, 1.666, 0.6567, 0.8996, 0, ""], ["Gravel", 9.567, -11.163, 0.679, -0.0593, 0.8347, 0, ""], ["Tuft", 16.144, -0.618, 1.365, 0.4436, 0.961, 0, ""], ["Gravel", -0.271, -2.741, 0.906, 1.7778, 0.403, 0, ""], ["Reed", 7.565, -2.204, 1.479, -2.7352, 1.0942, 0, ""], ["Reed", 7.275, -0.694, 1.27, 2.7199, 0.6849, 0, ""], ["Specks", 1.358, 9.76, 1.015, -0.265, 0.5532, 0, ""], ["Daisy", -12.146, 9.859, 0.839, -2.1959, 0.6224, 0, ""], ["Hedge", -14.459, 10.577, 0.603, 1.6434, 0.8255, 0, ""], ["Poppy", -9.877, 3.467, 0.823, 1.564, 1.1609, 0, ""], ["Tuft", -3.084, 3.805, 0.936, 1.501, 0.682, 0, ""], ["Reed", 3.633, -24.393, 1.017, -3.0455, 0.8922, 0, ""], ["Gravel", -1.442, -6.361, 0.81, -2.4366, 0.4918, 0, ""], ["Gravel", 4.434, 2.109, 0.92, -1.2567, 0.3713, 0, ""], ["Tuft", 5.736, 9.039, 1.064, -0.1077, 0.897, 0, ""], ["Tuft", 12.474, 11.067, 1.285, -2.3189, 0.8122, 0, ""], ["Step", 5.55, 1.981, 0.941, 2.6207, 0.5016, 0, ""], ["Reed", 1.963, -5.554, 0.968, -0.7576, 0.8616, 0, ""], ["Specks", -13.797, -5.026, 2.402, 2.1388, 1.1984, 0, ""], ["Reed", -15.067, 3.777, 0.914, 3.0036, 0.5937, 0, ""], ["Reed", -7.959, -3.12, 2.336, -2.7366, 0.8831, 0, ""], ["Gravel", -0.989, -7.429, 0.761, -2.6584, 0.5173, 0, ""], ["Gravel", -10.958, 12.848, 0.527, -0.5617, 0.9894, 0, ""], ["Hedge", -17.275, 8.116, 0.833, -1.3469, 0.7784, 0, ""], ["Daisy", -11.87, 2.114, 1.321, 1.2608, 0.5906, 0, ""], ["Gravel", 1.919, 1.644, 0.918, -1.8731, 0.3249, 0, ""], ["Specks", -2.239, -22.62, 0.932, 2.8592, 0.847, 0, ""], ["Specks", 7.07, 7.879, 1.04, -1.2117, 0.677, 0, ""], ["Daisy", -11.38, -4.36, 2.858, 2.7377, 1.0019, 0, ""], ["Specks", 6.09, -9.825, 1.028, 2.7344, 0.9499, 0, ""], ["Reed", -17.14, 2.181, 1.051, 2.4491, 1.1582, 0, ""], ["Buttercup", -18.478, 6.098, 0.953, 2.1686, 1.0345, 0, ""], ["Tuft", 1.203, 11.416, 1.069, -2.2023, 1.0285, 0, ""], ["Gravel", -1.746, 3.187, 0.918, 0.7576, 0.5048, 0, ""], ["Step", 19.541, 8.04, 0.617, 1.4405, 0.552, 0, ""], ["Sorrel", 15.911, -2.471, 1.458, 2.614, 0.972, 0, ""], ["Gravel", -0.354, -7.033, 0.798, 0.3666, 0.39, 0, ""], ["Gravel", 20.84, 3.596, 0.313, 2.6022, 0.9001, 0, ""], ["Tuft", -2.978, -2.106, 0.9, 0.0673, 1.1401, 0, ""], ["Step", -1.491, 5.201, 0.918, 0.5901, 0.5158, 0, ""], ["Tuft", 2.938, 11.331, 1.079, -1.9953, 0.5328, 0, ""], ["Gravel", -21.591, 8.207, 0.236, 0.4972, 0.6628, 0, ""], ["Reed", 4.716, 0.31, 0.978, -0.6841, 0.7626, 0, ""], ["Tuft", 1.163, -0.377, 0.943, 1.6858, 0.8548, 0, ""], ["Grass", 6.197, 7.546, 1.026, -0.722, 0.6577, 0, ""], ["Gravel", -1.784, -13.159, 0.7, 0.2949, 0.8959, 0, ""], ["Specks", -9.724, 5.085, 0.802, -1.7488, 0.8553, 0, ""], ["Step", -6.719, -3.615, 1.821, -2.6951, 0.2275, 0, ""], ["Gravel", 19.746, 3.256, 0.546, 1.9464, 0.7725, 0, ""], ["Tuft", 7.104, 1.068, 1.033, -1.6942, 0.9586, 0, ""], ["Daisy", 13.012, -3.328, 1.548, -2.5579, 0.8303, 0, ""], ["Gravel", 1.73, 1.766, 0.918, -2.6709, 0.3012, 0, ""], ["Reed", -9.559, -6.049, 2.851, 2.0954, 0.9875, 0, ""], ["Specks", -17.37, -1.122, 2.154, 3.0145, 1.151, 0, ""], ["Shell", -3.645, 18.513, 0.364, -2.9509, 1.0928, 0, ""], ["Tuft", -5.779, 15.079, 1.047, -0.8056, 0.5616, 0, ""], ["Tuft", -7.036, -7.744, 2.294, -2.756, 0.615, 0, ""], ["Reed", 15.416, -2.125, 1.524, 2.5423, 0.8219, 0, ""], ["Step", -7.598, 16.644, 0.601, 2.2148, 0.3241, 0, ""], ["Specks", 0.972, 8.394, 0.96, -3.1246, 0.7487, 0, ""], ["Tuft", 2.281, 12.257, 1.123, 0.5619, 0.9957, 0, ""], ["Reed", 2.339, -12.765, 0.573, 2.2827, 0.9998, 0, ""], ["Specks", -2.238, 6.749, 0.952, 1.3104, 1.2037, 0, ""], ["Step", -5.393, -25.425, 0.302, 1.9226, 0.5184, 0, ""], ["Specks", 3.568, 15.771, 1.097, 1.1489, 0.6277, 0, ""], ["Specks", 14.247, -3.433, 1.59, 1.2846, 0.5254, 0, ""], ["Gravel", -0.511, -7.611, 0.764, 1.8284, 0.321, 0, ""], ["Sorrel", 13.275, -5.845, 1.657, -2.0776, 0.7053, 0, ""], ["Tuft", 9.2, 6.711, 1.388, 2.6482, 1.1227, 0, ""], ["Buttercup", 1.545, 14.733, 1.109, 0.7695, 0.5197, 0, ""], ["Specks", 17.895, 10.391, 1.226, -1.5486, 0.9048, 0, ""], ["Buttercup", -6.164, 7.285, 0.922, 2.7388, 1.0109, 0, ""], ["Specks", -7.311, -2.41, 1.859, -0.7005, 0.8928, 0, ""], ["Reed", -7.942, 6.404, 0.915, -2.681, 0.7852, 0, ""], ["Reed", -10.859, -10.306, 2.867, 0.6325, 1.0041, 0, ""], ["Grass", 17.004, 1.479, 1.151, -2.3099, 0.7505, 0, ""], ["Sorrel", -2.656, 14.303, 1.078, 3.1052, 1.1173, 0, ""], ["Sorrel", 0.886, 13.304, 1.138, 2.7651, 0.5759, 0, ""], ["Specks", -15.044, 9.186, 0.735, 3.0881, 1.1469, 0, ""], ["Tuft", 9.024, 0.18, 1.31, 2.6939, 1.2041, 0, ""], ["Specks", -4.029, 10.762, 0.964, 1.8535, 0.6325, 0, ""], ["Specks", -13.58, -2.28, 2.789, -1.7856, 0.532, 0, ""], ["Grass", 3.831, -8.312, 0.99, 2.7159, 0.78, 0, ""], ["Specks", -8.232, 5.8, 0.886, -1.7237, 1.0971, 0, ""], ["Gravel", -16.475, -8.446, 0.147, -0.8883, 0.9741, 0, ""], ["Specks", 6.735, 2.138, 0.967, -2.6653, 0.6402, 0, ""], ["Tuft", 11.395, -6.06, 1.62, 2.9811, 1.0331, 0, ""], ["Starfish", -15.823, -9.502, 0.254, 2.4616, 0.5944, 0, ""], ["Specks", -17.172, 4.345, 0.972, -2.6749, 0.7288, 0, ""], ["Reed", -3.501, 16.301, 0.989, -1.1334, 0.5938, 0, ""], ["Gravel", -1.222, -5.286, 0.902, -0.4211, 0.2286, 0, ""], ["Specks", 0.602, 12.018, 1.069, -1.9063, 1.0058, 0, ""], ["Tuft", 4.13, -9.757, 0.931, 2.9332, 0.8714, 0, ""], ["Sorrel", -8.965, 3.076, 0.864, 1.1417, 1.1414, 0, ""], ["Poppy", 17.158, 7.175, 1.363, 2.6359, 0.97, 0, ""], ["Specks", 9.099, -8.7, 1.434, 1.5011, 0.8491, 0, ""], ["Reed", 2.764, -24.8, 1.144, 2.186, 0.7157, 0, ""], ["Daisy", -11.115, 1.733, 1.417, 2.6217, 1.1471, 0, ""], ["Grass", -4.437, 14.859, 1.084, 2.1825, 0.5525, 0, ""], ["Tuft", 6.867, 9.133, 1.028, 1.9056, 0.887, 0, ""], ["Reed", -10.629, -11.201, 2.241, -0.6776, 0.5182, 0, ""], ["Specks", 0.112, -2.43, 0.94, 1.9232, 1.2014, 0, ""], ["Specks", -17.954, 1.303, 1.151, -2.5233, 1.0777, 0, ""], ["Reed", 7.142, -9.396, 1.123, 1.1488, 0.6221, 0, ""], ["Step", -1.671, -26.481, 1.115, -0.5792, 0.5217, 0, ""], ["Tuft", 6.812, 0.934, 1.012, -0.4861, 0.9985, 0, ""], ["Tuft", -3.076, -3.043, 0.894, -2.2672, 1.0029, 0, ""], ["Tuft", 6.87, -0.28, 1.163, 2.902, 0.7623, 0, ""], ["Step", 0.589, 5.533, 0.918, 3.1169, 0.3314, 0, ""], ["Daisy", -9.17, 5.905, 0.847, -0.2115, 1.098, 0, ""], ["Tuft", 8.981, 4.95, 1.336, -1.694, 0.5687, 0, ""], ["Toadstools", 5.701, 7.676, 1.031, -2.9746, 0.7196, 0, ""], ["Reed", 4.028, 3.993, 0.952, -1.601, 0.5142, 0, ""], ["Tuft", -5.861, 8.875, 0.938, 1.6844, 1.1545, 0, ""], ["Tuft", -9.043, 13.153, 0.89, -2.0789, 1.0753, 0, ""], ["Tuft", 13.032, -4.284, 1.642, 1.392, 1.0874, 0, ""], ["Specks", -9.093, 0.325, 1.553, 1.5432, 0.7413, 0, ""], ["Reed", -15.986, 9.616, 0.738, 1.9351, 0.6429, 0, ""], ["Reed", -7.644, -0.572, 1.42, 0.018, 0.7098, 0, ""], ["Sorrel", 12.495, -8.328, 1.588, -1.4333, 0.6933, 0, ""], ["Reed", -16.707, 2.939, 0.966, -2.9951, 0.7505, 0, ""], ["Aster", -1.907, -9.356, 0.77, 1.5031, 1.1251, 0, ""], ["Specks", -3.205, 13.848, 1.099, 2.3019, 0.9787, 0, ""], ["Tuft", 13.609, 6.877, 1.431, -1.0221, 0.9067, 0, ""], ["Reed", -17.937, 8.033, 0.821, -2.1184, 1.0627, 0, ""], ["Buttercup", -3.278, 16.527, 0.88, -1.7388, 0.948, 0, ""], ["Specks", 3.978, -3.211, 1.005, -2.2019, 0.747, 0, ""], ["Specks", -11.902, 0.394, 2.029, 1.953, 0.7626, 0, ""], ["Reed", 12.985, 5.72, 1.453, 1.8434, 0.5343, 0, ""], ["Tuft", 2.642, -8.677, 0.969, 1.3847, 0.8196, 0, ""], ["Step", 4.667, -11.515, 0.425, -0.7202, 0.4822, 0, ""], ["Tuft", 13.473, -4.224, 1.631, 1.5062, 0.707, 0, ""], ["Specks", 2.653, 2.841, 0.938, 2.1387, 0.8543, 0, ""], ["Gravel", -2.586, 1.48, 0.921, 0.3913, 0.2632, 0, ""], ["Specks", -7.687, 1.525, 0.939, 0.5645, 0.8457, 0, ""], ["Tuft", -1.911, -11.618, 0.761, 1.9235, 0.7442, 0, ""], ["Specks", 1.126, -3.509, 0.955, -0.8965, 1.2014, 0, ""], ["Step", -19.446, -3.659, 0.256, -0.8668, 0.414, 0, ""], ["Buttercup", -1.02, 14.997, 1.12, 1.5323, 0.6792, 0, ""], ["Hedge", 4.536, 8.462, 1.018, 1.1918, 0.7371, 0, ""], ["Shell", 14.946, 12.259, 0.637, 0.2125, 1.1451, 0, ""], ["Grass", -5.442, 11.388, 1.002, 2.7131, 0.7225, 0, ""], ["Tuft", 3.248, -2.338, 0.98, -2.3876, 1.0098, 0, ""], ["Specks", 14.107, 3, 1.548, -1.1256, 1.0036, 0, ""], ["Specks", -4.394, 14.054, 1.082, 2.5853, 1.1212, 0, ""], ["Starfish", 14.356, -10.582, 0.711, -0.6155, 0.9179, 0, ""], ["Shell", -16.607, 11.019, 0.409, 2.7602, 0.7634, 0, ""], ["Gravel", -20.004, -3.408, 0.256, -1.5801, 0.9144, 0, ""], ["Aster", 4.291, 10.701, 1.058, -1.2887, 0.983, 0, ""], ["Specks", -9.576, 4.242, 0.799, 0.1116, 1.1803, 0, ""], ["Gravel", 0.129, 16.988, 0.504, -0.2716, 0.357, 0, ""], ["Reed", 1.808, -28.347, 1.148, 0.1279, 1.1401, 0, ""], ["Shell", -18.312, 10.663, 0.384, 0.6165, 1.0061, 0, ""], ["Gravel", 20.955, 3.434, 0.291, -2.745, 0.9011, 0, ""], ["Gravel", -3.844, -1.691, 0.896, 0.3696, 0.3974, 0, ""], ["Specks", 9.446, 4.887, 1.407, 2.5991, 0.5521, 0, ""], ["Specks", -11.439, 7.285, 0.806, -2.4832, 0.9514, 0, ""], ["Reed", 15.169, -8.972, 1.3, -1.7184, 1.1396, 0, ""], ["Gravel", 8.018, 14.089, 0.579, -0.0845, 1.0805, 0, ""], ["Gravel", 19.125, 4.923, 0.799, -2.8071, 0.9889, 0, ""], ["Sorrel", -6.533, 7.18, 0.916, -1.179, 1.0249, 0, ""], ["Reed", 3.49, -7.203, 0.962, 2.1735, 0.6855, 0, ""], ["Aster", -9.106, -9.107, 2.852, -1.9223, 1.109, 0, ""], ["Specks", -5.162, 8.414, 0.937, -2.3692, 0.6361, 0, ""], ["Poppy", -7.228, 13.316, 0.946, 2.4326, 0.7285, 0, ""], ["Tuft", 8.42, -3.211, 1.574, -0.8522, 0.9113, 0, ""], ["Tuft", -2.209, -22.511, 0.894, -2.552, 0.9035, 0, ""], ["Aster", -11.446, 4.655, 0.768, -0.9527, 1.0679, 0, ""], ["Gravel", 19.119, 1.343, 0.518, -0.4075, 0.9158, 0, ""], ["Specks", -4.53, 7.455, 0.952, 0.3807, 0.7052, 0, ""], ["Reed", 8.581, 1.796, 1.13, 0.4531, 1.0805, 0, ""], ["Gravel", 18.793, 7.168, 0.88, 1.5005, 0.554, 0, ""], ["Step", 17.373, -3.668, 0.544, 0.0448, 0.4039, 0, ""], ["Reed", -11.269, -9.49, 2.978, 2.5358, 0.8318, 0, ""], ["Tuft", -15.275, 9.848, 0.701, 1.503, 1.1534, 0, ""], ["Reed", -2.987, -2.393, 0.906, 0.489, 0.9446, 0, ""], ["Reed", -17.845, 0.289, 1.451, 2.4792, 0.5411, 0, ""], ["Tuft", -4.141, -3.45, 0.983, -2.4448, 0.8081, 0, ""], ["Specks", 4.158, 7.322, 0.977, -0.018, 1.1694, 0, ""], ["Specks", 0.896, 6.699, 0.949, 0.5889, 0.7503, 0, ""], ["Hedge", 13.097, -6.965, 1.627, -2.9057, 0.8265, 0, ""], ["Gravel", 10.15, 2.839, 1.321, -1.6097, 0.5037, 0, ""], ["Daisy", 5.943, 7.765, 1.036, 0.5623, 0.5229, 0, ""], ["Specks", 13.939, -1.053, 1.498, 0.5959, 0.6107, 0, ""], ["Poppy", 16.121, 8.563, 1.387, 1.2487, 1.1522, 0, ""], ["Reed", -6.41, 4.041, 0.938, -2.8441, 0.8016, 0, ""], ["Tuft", 8.268, -3.085, 1.574, 1.3962, 0.7421, 0, ""], ["Sorrel", 8.006, -7.467, 1.43, 0.7044, 0.6334, 0, ""], ["Tuft", 6.433, 13.211, 0.985, 1.2123, 0.7756, 0, ""], ["Tuft", -7.386, 4.651, 0.916, -2.554, 0.9728, 0, ""], ["Tuft", 8.372, -2.954, 1.576, 0.2257, 0.8382, 0, ""], ["Specks", 11.326, 8.812, 1.403, -1.9044, 0.6059, 0, ""], ["Specks", 13.096, -1.57, 1.505, -1.6741, 0.7999, 0, ""], ["Gravel", -8.309, 15.895, 0.622, -2.3369, 0.83, 0, ""], ["Reed", 12.142, -9.215, 1.513, 1.9063, 0.8623, 0, ""], ["Reed", 14.642, -1.627, 1.523, -2.073, 0.6339, 0, ""], ["Sorrel", -11.835, 0.193, 2.108, 1.5998, 0.7454, 0, ""], ["Gravel", -13.032, -10.745, 1.378, -0.1725, 1.17, 0, ""], ["Specks", 6.086, 6.639, 1.024, -0.2493, 0.6871, 0, ""], ["Step", -10.023, -5.084, 2.781, -2.1961, 0.429, 0, ""], ["Gravel", -16.119, -7.691, 0.263, -0.9881, 0.588, 0, ""], ["Reed", 8.718, 8.76, 1.219, -0.4372, 0.9351, 0, ""], ["Reed", 17.529, 9.598, 1.413, -2.6793, 1.0386, 0, ""], ["Specks", 0.958, 16.114, 0.927, 2.3046, 0.5373, 0, ""], ["Reed", 6.888, -8.13, 1.26, -2.9355, 0.8568, 0, ""], ["Specks", 16.398, 4.439, 1.414, -1.2505, 0.6625, 0, ""], ["Tuft", 7.791, 12.216, 0.917, 2.1692, 1.0226, 0, ""], ["Buttercup", -9.246, -0.383, 1.855, 0.9087, 1.1961, 0, ""], ["Reed", -2.753, 14.169, 1.08, -2.0533, 1.1611, 0, ""], ["Gravel", 13.25, 1.077, 1.586, 1.5798, 0.3396, 0, ""], ["Reed", -3.04, -8.831, 0.763, 1.0704, 0.9893, 0, ""], ["Tuft", 14.358, -8.897, 1.578, 1.7317, 0.6409, 0, ""], ["Tuft", -6.995, -1.006, 1.326, -0.5283, 0.6617, 0, ""], ["Step", 20.222, -2.547, 0.216, 1.0885, 0.2867, 0, ""], ["Hedge", -13.153, 9.204, 0.83, 2.3692, 0.7823, 0, ""], ["Gravel", 20.765, 0.299, 0.204, 0.9921, 0.8022, 0, ""], ["Gravel", 7.027, 15.837, 0.436, -1.9407, 0.9099, 0, ""], ["Shell", 19.737, 1.897, 0.413, 0.6526, 0.7966, 0, ""], ["Poppy", -5.268, -9.339, 1.315, -0.2051, 0.9065, 0, ""], ["Sorrel", -3.129, -10.485, 0.775, 2.6275, 0.7393, 0, ""], ["Specks", 15.946, 2.415, 1.422, 2.0722, 0.8965, 0, ""], ["Specks", -4.023, -7.398, 1.04, -1.8625, 0.6695, 0, ""], ["Gravel", -20.57, -0.343, 0.474, 2.1154, 1.0463, 0, ""], ["Daisy", 15.755, 11.127, 1.28, -2.7853, 0.8155, 0, ""], ["Tuft", 3.572, 9.145, 1.026, 1.6178, 0.8501, 0, ""], ["Poppy", 10.758, 11.08, 1.244, -2.2749, 0.5919, 0, ""], ["Specks", 12.287, -4.956, 1.635, -0.6798, 1.0231, 0, ""], ["Tuft", 7.108, -6.575, 1.404, -0.432, 0.5586, 0, ""], ["Starfish", -10.434, -12.943, 0.473, -0.6794, 1.0148, 0, ""], ["Gravel", 0.43, 14.341, 1.131, -0.8261, 0.4155, 0, ""], ["Sorrel", 1.906, 9.034, 1.001, 1.1736, 0.7715, 0, ""], ["Step", -12.163, 3.383, 0.875, -0.9203, 0.3398, 0, ""], ["Reed", -12.52, -3.534, 2.901, 1.5618, 0.9609, 0, ""], ["Tuft", -19.355, 1.559, 0.82, 1.9446, 0.8459, 0, ""], ["Gravel", -12.492, 2.748, 1.074, -2.3234, 0.3267, 0, ""], ["Reed", -8.016, -2.588, 2.219, -1.9234, 0.8511, 0, ""], ["Step", -20.045, -2.782, 0.403, -1.2226, 0.4671, 0, ""], ["Tuft", 15.899, -6.931, 1.092, -2.6018, 0.8324, 0, ""], ["Specks", -2.693, -8.318, 0.758, 2.4968, 0.8696, 0, ""], ["Step", 13.806, -12.069, 0.21, 1.6946, 0.2861, 0, ""], ["Specks", 12.02, -5.223, 1.655, -1.2048, 0.6048, 0, ""], ["Specks", -4.694, -10.616, 0.9, 2.8196, 0.8636, 0, ""], ["Reed", -9.947, -12.197, 1.293, -2.6935, 0.5374, 0, ""], ["Tuft", 3.194, -7.936, 0.95, 2.1685, 0.9655, 0, ""], ["Specks", 2.386, 12.456, 1.132, -0.1229, 0.5527, 0, ""], ["Buttercup", -5.944, 3.671, 0.934, -2.9584, 1.0931, 0, ""], ["Gravel", 9.732, -10.812, 0.876, -2.7336, 0.9776, 0, ""], ["Reed", -16.44, -3.504, 1.684, 1.2413, 1.1885, 0, ""], ["Gravel", -3.413, 18.823, 0.339, -0.3927, 0.9386, 0, ""], ["Specks", -9.979, 12.19, 0.846, -0.7572, 0.5464, 0, ""], ["Gravel", -9.912, 2.304, 0.984, -0.8574, 0.5209, 0, ""], ["Specks", 6.143, 14.807, 0.846, 2.7981, 0.7916, 0, ""], ["Tuft", -13.307, -2.801, 2.824, 1.582, 0.6294, 0, ""], ["Tuft", 2.442, 9.095, 1.006, -2.2653, 0.6489, 0, ""], ["Gravel", -7.757, 0.489, 1.11, -0.146, 0.5183, 0, ""], ["Tuft", -17.864, 9.244, 0.748, -2.762, 1.1018, 0, ""], ["Hedge", -2.927, 10.589, 0.994, 0.1658, 0.6567, 0, ""], ["Step", 15.773, -11.456, 0.257, -1.0012, 0.3375, 0, ""], ["Starfish", -15.404, -7.62, 0.711, 1.9142, 1.1031, 0, ""], ["Sorrel", -5.156, -6.168, 1.512, 0.8347, 1.2144, 0, ""], ["Shell", 21.214, 7.566, 0.21, 2.7005, 0.6975, 0, ""], ["Sorrel", -7.361, -9.385, 2.21, -1.9753, 0.9137, 0, ""], ["Reed", -3.516, 4.775, 0.952, -0.3298, 0.8454, 0, ""], ["Step", -16.702, 11.786, 0.224, 0.2477, 0.2982, 0, ""], ["Step", 16.291, -11.386, 0.235, -3.1371, 0.3819, 0, ""], ["Tuft", -16.403, 3.311, 0.924, -2.4788, 0.9712, 0, ""], ["Specks", -4.681, 4.435, 0.952, 2.7497, 1.1657, 0, ""], ["Tuft", -17.864, -1.421, 2.007, 1.4152, 1.0179, 0, ""], ["Reed", -13.972, -2.095, 2.753, 2.9769, 1.034, 0, ""], ["Sorrel", 2.61, 9.341, 1.014, -2.0818, 1.0715, 0, ""], ["Specks", -13.022, 1.045, 1.776, 1.7569, 0.5502, 0, ""], ["Specks", -13.68, 7.883, 0.814, -2.4908, 0.8336, 0, ""], ["Reed", 14.579, 8.845, 1.422, -2.0878, 0.568, 0, ""], ["Reed", 3.895, 12.401, 1.089, -0.969, 0.8829, 0, ""], ["Daisy", -4.577, 16.051, 1.113, 2.7016, 1.1009, 0, ""], ["Step", 8.625, 2.461, 1.087, 1.4372, 0.3598, 0, ""], ["Tuft", -5.316, -10.127, 1.207, -0.3823, 1.0916, 0, ""], ["Sorrel", -10.451, 6.06, 0.819, 2.2886, 0.8454, 0, ""], ["Specks", -8.135, 11.665, 0.926, -2.134, 0.8669, 0, ""], ["Reed", -2.592, -2.337, 0.907, 0.5728, 1.0565, 0, ""], ["Specks", 5.302, -10.337, 0.856, -0.3777, 0.8236, 0, ""], ["Tuft", -4.782, 6.299, 0.939, -2.2758, 0.7238, 0, ""], ["Gravel", -10.364, 2.65, 0.968, 2.9166, 0.416, 0, ""], ["Poppy", -1.743, -4.579, 0.9, -2.3876, 0.9512, 0, ""], ["Specks", -2.056, 10.119, 0.979, 1.7309, 0.5571, 0, ""], ["Gravel", -6.563, 0.408, 0.904, -1.8941, 0.4249, 0, ""], ["Specks", 8.281, -4.45, 1.565, 0.0941, 1.1478, 0, ""], ["Tuft", -16.493, -0.298, 2.01, -1.8034, 1.1836, 0, ""], ["Tuft", -13.6, 0.514, 1.998, -1.6397, 0.7712, 0, ""], ["Reed", -16.188, -7.826, 0.246, -2.3704, 1.1728, 0, ""], ["Gravel", -2.132, -1.882, 0.908, -2.5066, 0.5207, 0, ""], ["Step", -18.527, 10.54, 0.389, -1.1108, 0.5249, 0, ""], ["Daisy", -13.943, 6.918, 0.828, -0.3034, 1.1256, 0, ""], ["Gravel", 3.962, -28.371, 0.367, -1.0835, 1.0299, 0, ""], ["Daisy", 2.129, 8.124, 0.965, -0.4167, 1.1136, 0, ""], ["Aster", 4.207, 6.264, 0.959, 1.8952, 0.7324, 0, ""], ["Specks", -9.811, 9.671, 0.921, -2.8047, 0.9501, 0, ""], ["Specks", 13.068, 2.9, 1.606, -2.805, 0.7824, 0, ""], ["Tuft", 12.043, -9.799, 1.366, -2.117, 0.742, 0, ""], ["Daisy", -14.302, 8.07, 0.796, -3.0717, 0.9769, 0, ""], ["Daisy", -8.127, -7.473, 2.692, 0.8187, 0.9405, 0, ""], ["Buttercup", -2.976, 7.617, 0.953, -0.6691, 1.1666, 0, ""], ["Reed", -5.893, -3.953, 1.519, -2.2136, 0.6743, 0, ""], ["Tuft", -4.402, 0.779, 0.945, -3.0315, 0.7968, 0, ""], ["Step", 12.19, 12.412, 0.707, 2.8816, 0.4106, 0, ""], ["Grass", -9.56, 5.986, 0.841, -1.3478, 0.6083, 0, ""], ["Tuft", -15.664, 4.761, 0.895, -37e-4, 0.7418, 0, ""], ["Gravel", 0.045, -1.344, 0.918, 2.8207, 0.3951, 0, ""], ["Reed", -6.85, 9.93, 0.933, -0.7625, 0.6652, 0, ""], ["Gravel", -1.85, 3.386, 0.918, -0.4447, 0.2406, 0, ""], ["Reed", 0.857, 18.291, 0.408, -2.6734, 0.7612, 0, ""], ["Grass", 11.276, 8.078, 1.426, -1.9659, 1.1876, 0, ""], ["Tuft", 6.716, 5.555, 1.024, -0.0668, 0.5686, 0, ""], ["Specks", -14.535, -3.636, 2.381, -2.6754, 1.0386, 0, ""], ["Tuft", 10.962, -4.568, 1.681, 2.7695, 0.8344, 0, ""], ["Gravel", 0.253, 3.343, 0.918, 1.063, 0.2787, 0, ""], ["Reed", -8.974, 7.168, 0.892, -2.7021, 1.0949, 0, ""], ["Reed", -0.829, 15.712, 1.019, 2.1774, 0.6456, 0, ""], ["Tuft", -8.314, -3.183, 2.486, -0.7436, 0.8099, 0, ""], ["Hedge", 6.069, 8.646, 1.057, 2.2258, 0.7023, 0, ""], ["Gravel", -7.929, -12.621, 0.777, 2.4664, 1.183, 0, ""], ["Aster", 7.147, 13.45, 0.876, -0.17, 0.6507, 0, ""], ["Specks", 0.474, 11.18, 1.029, -0.4162, 0.9133, 0, ""], ["Aster", -4.25, 11.327, 0.991, 0.9212, 0.9932, 0, ""], ["Reed", -8.494, 5.873, 0.874, -0.5462, 0.814, 0, ""], ["Specks", -14.4, -0.949, 2.475, 2.1085, 1.0659, 0, ""], ["Reed", -15.097, -3.276, 2.489, 0.1464, 0.5875, 0, ""], ["Tuft", 8.459, 11.074, 0.993, -1.0674, 0.9254, 0, ""], ["Specks", 12.002, 0.821, 1.56, 1.2105, 1.1737, 0, ""], ["Gravel", 7.676, 16.346, 0.259, 3.0854, 0.7273, 0, ""], ["Starfish", 10.549, 13.877, 0.42, 0.9775, 0.7336, 0, ""], ["Gravel", 3.942, -26.359, 0.66, 1.4605, 0.6909, 0, ""], ["Reed", -19.12, 6.448, 0.809, 2.8806, 0.7076, 0, ""], ["Reed", -14.787, 7.343, 0.788, 0.4054, 1.0245, 0, ""], ["Reed", -14.344, 7.772, 0.817, -1.5936, 0.9278, 0, ""], ["Tuft", 13.737, 7.585, 1.428, 1.0806, 0.7504, 0, ""], ["Shell", -6.907, -13.182, 0.326, 1.0888, 1.0833, 0, ""], ["Tuft", 17.564, -1.292, 0.997, 0.3717, 0.5762, 0, ""], ["Aster", -6.921, 6.155, 0.951, 3.0382, 0.6742, 0, ""], ["Tuft", 12.507, 9.13, 1.384, -2.304, 0.6706, 0, ""], ["Tuft", 3.597, 0.401, 0.954, -1.3846, 0.8421, 0, ""], ["Tuft", 5.046, -10.35, 0.828, 0.7454, 1.0265, 0, ""], ["Reed", -7.199, 4.965, 0.926, -2.7279, 1.1772, 0, ""], ["Tuft", -13.137, -3.147, 2.853, 0.1939, 0.8664, 0, ""], ["Sorrel", 2.162, 15.562, 1.08, 1.7124, 0.7595, 0, ""], ["Specks", -10.58, -1.57, 2.521, 0.1435, 0.6854, 0, ""], ["Tuft", -8.82, 9.778, 0.948, 0.7822, 1.2124, 0, ""], ["Specks", 10.8, -10.202, 1.177, 2.1208, 0.6789, 0, ""], ["Tuft", -10.117, 12.138, 0.818, 2.2214, 1.1684, 0, ""], ["Gravel", 5e-3, 14.928, 1.104, 1.1286, 0.4016, 0, ""], ["Sorrel", 11.019, 7.669, 1.46, 0.7229, 1.1063, 0, ""], ["Reed", 3.322, 6.631, 0.952, 0.8743, 1.0431, 0, ""], ["Reed", -15.171, 6.449, 0.793, 2.3159, 1.2128, 0, ""], ["Tuft", -5.897, -6.745, 1.819, -0.7444, 1.0795, 0, ""], ["Gravel", 0.633, 0.564, 0.92, -0.2156, 0.2367, 0, ""], ["Reed", 7.55, -8.245, 1.301, -1.3373, 0.5991, 0, ""], ["Daisy", -3.187, 14.203, 1.089, -3.0887, 1.0023, 0, ""], ["Tuft", 8.793, -0.26, 1.35, -3.0682, 0.7914, 0, ""], ["Toadstools", -6.706, 3.742, 0.923, 1.2807, 0.4035, 0, ""], ["Daisy", -16.535, -0.274, 1.992, -0.7037, 0.7178, 0, ""], ["Specks", 8.712, -8.935, 1.357, 1.1841, 1.1145, 0, ""], ["Reed", -17.382, 4.051, 0.991, 0.958, 1.0041, 0, ""], ["Tuft", -15.489, 6.768, 0.794, -0.6536, 1.0724, 0, ""], ["Tuft", -8.024, 15.354, 0.811, -1.2503, 0.6732, 0, ""], ["Tuft", 7.615, -4.152, 1.552, 2.1899, 0.9102, 0, ""], ["Specks", 7.92, 10.004, 1.038, 0.9132, 0.6535, 0, ""], ["Specks", -11.893, 7.932, 0.819, -1.8648, 0.9159, 0, ""], ["Reed", 10.785, 7.171, 1.494, -1.6777, 0.9098, 0, ""], ["Gravel", -0.087, -8.081, 0.78, -2.071, 0.2559, 0, ""], ["Gravel", -10.135, 16.658, 0.096, -0.933, 0.9214, 0, ""], ["Gravel", -9.383, -13.36, 0.34, 1.3389, 1.1372, 0, ""], ["Tuft", 11.778, 3.141, 1.568, 2.7251, 0.815, 0, ""], ["Grass", -15.046, -2.899, 2.8, -0.7401, 0.8139, 0, ""], ["Specks", -3.745, 7.433, 0.954, -2.7999, 0.5835, 0, ""], ["Tuft", 18.696, 4.016, 0.979, 2.6881, 0.9937, 0, ""], ["Gravel", 3.011, -30.325, 0.273, -1.6545, 1.0472, 0, ""], ["Starfish", -14.888, -9.193, 0.869, 1.6787, 0.8865, 0, ""], ["Tuft", -12.469, 0.533, 1.994, 1.5007, 0.7511, 0, ""], ["Reed", 15.371, 1.783, 1.47, -0.6696, 1.0796, 0, ""], ["Poppy", 12.377, -1.444, 1.502, 2.9536, 0.7219, 0, ""], ["Tuft", 1.815, 13.736, 1.125, 0.3375, 0.8639, 0, ""], ["Reed", -14.156, -4.356, 2.176, 0.5509, 1.0582, 0, ""], ["Reed", 7.387, 10.941, 0.983, 0.6311, 0.5503, 0, ""], ["Reed", -6.973, 8.756, 0.938, 2.1023, 0.733, 0, ""], ["Step", -17.05, 11.805, 0.203, -1.0021, 0.5443, 0, ""], ["Reed", 3.348, 6.282, 0.952, -2.0798, 0.5315, 0, ""], ["Tuft", 2.246, 10.857, 1.084, 0.4885, 1.1722, 0, ""], ["Tuft", 6.585, 0.761, 1.009, 2.3636, 0.6402, 0, ""], ["Gravel", -22.763, 2.091, 0.185, 1.6118, 0.5567, 0, ""], ["Step", 1.125, 2.209, 0.918, 0.1697, 0.3051, 0, ""], ["Shell", -7.974, 16.532, 0.529, -0.3908, 0.7978, 0, ""], ["Sorrel", -6.629, -1.443, 1.294, 2.5978, 0.5807, 0, ""], ["Tuft", -7.129, 13.376, 0.95, 2.9802, 0.631, 0, ""], ["Step", -0.272, 15.49, 1.04, -0.0796, 0.3, 0, ""], ["Tuft", 7.955, 11.12, 0.975, -0.2107, 1.0163, 0, ""], ["Reed", -12.546, 7.2, 0.818, 2.3867, 1.0342, 0, ""], ["Specks", 2.646, 4.673, 0.932, -0.6934, 0.9094, 0, ""], ["Reed", 2.569, -6.222, 0.97, -2.7153, 0.9707, 0, ""], ["Gravel", 20.235, 4.98, 0.438, 2.6867, 0.625, 0, ""], ["Tuft", -10.446, 8.002, 0.889, -0.7097, 1.0516, 0, ""], ["Step", 18.575, 12.794, 0.157, 0.9407, 0.6115, 0, ""], ["Gravel", 3.607, -28.393, 0.563, 0.3541, 0.6291, 0, ""], ["Daisy", -15.067, 1.674, 1.443, -2.6768, 0.5819, 0, ""], ["Tuft", 10.407, 7.119, 1.501, -0.2814, 0.855, 0, ""], ["Specks", 15.075, -3.053, 1.561, 2.5442, 0.9953, 0, ""], ["Sorrel", 7.243, -0.78, 1.281, -1.5415, 1.0136, 0, ""], ["Specks", 3.153, 11.569, 1.079, -2.5762, 1.0293, 0, ""], ["Daisy", 5.245, 14.407, 0.98, -2.596, 1.1011, 0, ""], ["Specks", -5.704, -7.661, 1.723, -1.4436, 0.5333, 0, ""], ["Gravel", -17.098, 11.008, 0.385, 0.6406, 0.803, 0, ""], ["Specks", 3.013, -22.971, 0.91, 0.5918, 1.1747, 0, ""], ["Gravel", -17.954, -3.31, 0.947, 0.2873, 0.9587, 0, ""], ["Specks", -8.014, 14.865, 0.884, 0.4664, 1.0904, 0, ""], ["Starfish", 13.01, 13.203, 0.352, -2.1505, 0.8495, 0, ""], ["Reed", -7.411, -1.628, 1.652, 1.72, 0.5751, 0, ""], ["Buttercup", -14.409, 9.3, 0.739, -2.1906, 1.1264, 0, ""], ["Buttercup", -6.852, 4.291, 0.928, 2.4325, 1.1423, 0, ""], ["Tuft", 14.89, -3.82, 1.514, 0.6305, 0.9929, 0, ""], ["Reed", 14.288, -4.1, 1.602, 1.4088, 1.2028, 0, ""], ["Specks", -11.731, 3.718, 0.839, -3.0698, 0.6181, 0, ""], ["Starfish", -4.382, -11.408, 0.592, -1.0678, 1.0194, 0, ""], ["Gravel", 3.295, -11.649, 0.595, -0.2508, 1.0882, 0, ""], ["Specks", -6.46, -1.977, 1.357, 1.6469, 0.814, 0, ""], ["Gravel", -9.461, 16.22, 0.289, -1.059, 1.0184, 0, ""], ["Reed", 0.987, -7.898, 0.871, -2.0276, 0.8676, 0, ""], ["Daisy", 17.79, -1.673, 0.915, -2.117, 0.6791, 0, ""], ["Tuft", 11.962, -5.285, 1.657, -2.8488, 0.7176, 0, ""], ["Specks", -10.507, 3.354, 0.852, 1.667, 1.0377, 0, ""], ["Gravel", -19.822, -3.678, 0.208, 2.4372, 0.7322, 0, ""], ["Tuft", 9.282, -9.765, 1.309, 1.755, 1.092, 0, ""], ["Buttercup", 4.51, 10.434, 1.061, 1.9876, 1.0879, 0, ""], ["Tuft", -13.752, -3.217, 2.818, -0.0843, 1.0102, 0, ""], ["Daisy", 18.597, 2.401, 0.798, -3.0982, 1.1289, 0, ""], ["Step", 15.59, -9.58, 0.908, -0.8589, 0.2965, 0, ""], ["Tuft", 18.686, 10.597, 0.861, 2.6877, 0.7317, 0, ""], ["Grass", -12.756, 4.528, 0.763, -0.1599, 0.8085, 0, ""], ["Specks", -14.537, -1.013, 2.489, 1.6479, 1.2042, 0, ""], ["Grass", -6.136, 4.965, 0.947, -1.3218, 1.1886, 0, ""], ["Step", -0.835, 10.105, 0.946, -1.962, 0.2846, 0, ""], ["Buttercup", -5.93, -4.093, 1.57, -2.6383, 1.0121, 0, ""], ["Reed", 1.054, -7.065, 0.908, 2.7702, 0.8722, 0, ""], ["Daisy", 17.042, 6.222, 1.397, 0.7198, 0.5171, 0, ""], ["Specks", 4.941, -9.159, 1.043, 0.1984, 1.0293, 0, ""], ["Step", -22.608, 0.819, 0.113, -1.7955, 0.4655, 0, ""], ["Tuft", 10.58, 4.388, 1.492, -1.9192, 0.7265, 0, ""], ["Reed", 14.68, -7.741, 1.616, -2.3138, 1.0419, 0, ""], ["Tuft", -11.456, 1.562, 1.538, -0.0816, 1.0868, 0, ""], ["Grass", 4.186, -5.009, 0.999, 2.5794, 1.1715, 0, ""], ["Tuft", 9.558, 10.707, 1.153, -2.4516, 0.6276, 0, ""], ["Reed", -16.099, 0.377, 1.767, -0.5516, 1.0287, 0, ""], ["Gravel", 1.946, -30.648, 0.213, -1.273, 0.7414, 0, ""], ["Tuft", 11.888, -8.9, 1.509, -1.383, 0.7564, 0, ""], ["Sorrel", -4.239, 8.869, 0.924, 0.7884, 0.542, 0, ""], ["Specks", -7.754, -11.184, 1.917, -2.5123, 0.6128, 0, ""], ["Reed", 11.671, 5.452, 1.458, -2.3927, 0.7877, 0, ""], ["Tuft", -0.085, -3.168, 0.913, -0.7601, 1.0779, 0, ""], ["Specks", -6.43, -4.872, 1.947, -1.2491, 0.6102, 0, ""], ["Daisy", 0.97, -4.007, 0.945, 1.8839, 0.8872, 0, ""], ["Daisy", 10.538, -1.565, 1.543, 2.2945, 1.0336, 0, ""], ["Sorrel", -5.013, 4.58, 0.951, 2.664, 0.8071, 0, ""], ["Tuft", -9.758, 7.547, 0.903, 2.2428, 1.1459, 0, ""], ["Gravel", 20.147, -1.758, 0.266, -2.1314, 1.0987, 0, ""], ["Tuft", 0.631, 8.058, 0.956, 1.3556, 0.6325, 0, ""], ["Gravel", 19.924, 3.545, 0.512, 67e-4, 1.2122, 0, ""], ["Specks", 9.427, 10.985, 1.112, -0.5779, 1.1977, 0, ""], ["Poppy", -5.489, -9.745, 1.334, 2.0676, 0.53, 0, ""], ["Daisy", 2.741, -10.368, 0.887, -0.1554, 0.6516, 0, ""], ["Specks", 7.689, -2.94, 1.537, -1.1164, 0.6583, 0, ""], ["Shell", -4.09, 18.82, 0.299, 0.0724, 0.6891, 0, ""], ["Gravel", 18.09, 11.71, 0.565, 1.1297, 0.7386, 0, ""], ["Specks", 7.838, 0.281, 1.179, -1.5363, 0.83, 0, ""], ["Tuft", -4.448, 10.185, 0.967, -1.8863, 0.8703, 0, ""], ["Reed", -6.151, -5.153, 1.855, 0.0515, 1.1458, 0, ""], ["Tuft", -6.132, -6.764, 1.921, -0.1272, 0.6687, 0, ""], ["Step", 18.945, -3.221, 0.304, 1.0495, 0.5719, 0, ""], ["Tuft", -12.628, 5.945, 0.77, -1.8522, 0.5146, 0, ""], ["Tuft", 0.033, -1.916, 0.941, -1.602, 0.5169, 0, ""], ["Specks", -4.555, -8.776, 1.116, -1.1403, 0.8056, 0, ""], ["Tuft", 16.555, 0.925, 1.225, -1.6997, 0.8544, 0, ""], ["Gravel", 10.426, 14.833, 0.244, -3.0029, 0.9673, 0, ""], ["Buttercup", -2.335, -5.085, 0.881, 0.4767, 1.1997, 0, ""], ["Specks", -12.611, 0.716, 1.924, 1.9641, 1.1506, 0, ""], ["Tuft", 14.989, 5.948, 1.384, 1.4506, 0.5704, 0, ""], ["Reed", -18.757, 6.261, 0.905, -0.7381, 1.125, 0, ""], ["Specks", 14.229, 7.086, 1.421, 2.6848, 0.8566, 0, ""], ["Buttercup", 16.295, 10.398, 1.409, 0.3655, 0.6912, 0, ""], ["Step", -0.173, 11.176, 0.996, 0.7465, 0.3408, 0, ""], ["Reed", 10.39, -6.815, 1.617, -0.7208, 0.5296, 0, ""], ["Grass", -8.455, -4.084, 2.636, 1.2894, 0.7571, 0, ""], ["Tuft", 5.019, 10.902, 1.087, 0.5862, 0.7592, 0, ""], ["Tuft", -3.421, 14.689, 1.086, 1.9534, 1.0862, 0, ""], ["Specks", 10.823, -1.343, 1.551, 0.5924, 0.838, 0, ""], ["Specks", -6.831, 9.202, 0.935, -2.1736, 1.0876, 0, ""], ["Step", -0.69, 2.291, 0.918, -2.1979, 0.368, 0, ""], ["Aster", 17.475, 6.956, 1.327, 2.9163, 0.6347, 0, ""], ["Gravel", -18.766, -2.555, 1.144, 2.6577, 1.1531, 0, ""], ["Reed", -11.112, -5.147, 2.883, -1.7954, 0.8677, 0, ""], ["Tuft", 14.505, 7.648, 1.428, 97e-4, 0.6788, 0, ""], ["Step", 7.795, -11.91, 0.346, -1.5284, 0.3958, 0, ""], ["Hedge", -0.755, 14.533, 1.134, 0.5192, 0.7991, 0, ""], ["Specks", -13.252, -2.821, 2.827, 2.8805, 0.7837, 0, ""], ["Gravel", -0.382, -6.664, 0.825, 2.6686, 0.2935, 0, ""], ["Step", 1.964, -28.005, 1.17, -2.0859, 0.3289, 0, ""], ["Reed", -18.2, 6.631, 0.915, -2.5239, 1.1404, 0, ""], ["Specks", 16.856, -1.149, 1.238, -2.5023, 1.068, 0, ""], ["Specks", -15.219, -3.215, 2.508, -1.9351, 0.5611, 0, ""], ["Sorrel", 16.465, 6.592, 1.377, -2.4524, 0.8698, 0, ""], ["Tuft", 7.499, -4.797, 1.538, 2.974, 0.9302, 0, ""], ["Tuft", 8.153, 13.548, 0.678, -1.3226, 0.7512, 0, ""], ["Gravel", 17.854, 11.909, 0.506, 2.1603, 1.101, 0, ""], ["Daisy", 6.177, -9.973, 1.003, 1.7389, 0.5604, 0, ""], ["Specks", -8.607, 2.193, 0.917, -0.7977, 0.8881, 0, ""], ["Specks", 8.008, -5.446, 1.523, -2.191, 0.9127, 0, ""], ["Poppy", -5.507, 3.781, 0.938, 2.0532, 0.6995, 0, ""], ["Reed", -2.411, -28.303, 1.135, 0.9757, 0.9643, 0, ""], ["Sorrel", -3.854, -2.114, 0.925, 2.7676, 0.9722, 0, ""], ["Gravel", -2.182, -20.432, 0.312, -1.6164, 1.1011, 0, ""], ["Gravel", -1.01, -4.659, 0.885, 0.802, 0.2354, 0, ""], ["Step", 2.788, -30.534, 0.241, 2.5435, 0.3031, 0, ""], ["Poppy", 1.705, -6.771, 0.955, -2.7004, 0.5882, 0, ""], ["Specks", -6.879, -5.987, 2.216, -1.1124, 0.6852, 0, ""], ["Tuft", -18.227, -0.381, 1.553, -2.0529, 1.0503, 0, ""], ["Specks", -10.19, 8.541, 0.895, 1.6646, 1.1414, 0, ""], ["Tuft", 15.596, 4.097, 1.447, -2.0676, 0.8322, 0, ""], ["Specks", 3.457, 3.442, 0.952, 0.1753, 0.8865, 0, ""], ["Toadstools", 13.177, 3.201, 1.574, -3.061, 0.8344, 0, ""], ["Gravel", 4.978, 2.306, 0.926, -0.2052, 0.3152, 0, ""], ["Tuft", -9.894, 7.497, 0.903, -2.1824, 0.9923, 0, ""], ["Gravel", -10.823, 2.536, 1.065, 1.6176, 0.2394, 0, ""], ["Reed", 9.75, -4, 1.619, -3.1299, 0.7232, 0, ""], ["Step", 2.693, -25.718, 1.148, 0.949, 0.233, 0, ""], ["Reed", 11.083, -4.739, 1.682, 2.4748, 0.6025, 0, ""], ["Gravel", -0.507, 0.473, 0.924, -3.0617, 0.2684, 0, ""], ["Tuft", -2.207, 11.738, 1.02, -2.8222, 0.6844, 0, ""], ["Gravel", -2.036, 1.763, 0.928, 2.9783, 0.4636, 0, ""], ["Daisy", -9.476, -10.746, 2.665, 3.0092, 0.5576, 0, ""], ["Gravel", -16.472, -4.629, 0.476, -0.0202, 1.0201, 0, ""], ["Daisy", -15.226, 8.61, 0.771, -0.9188, 0.6372, 0, ""], ["Buttercup", -6.578, 6.314, 0.94, 0.2527, 0.6456, 0, ""], ["Specks", 10.7, 3.546, 1.451, 1.413, 1.0249, 0, ""], ["Starfish", 21.305, 10.136, 0.237, 0.3754, 0.9856, 0, ""], ["Specks", 10.904, -3.414, 1.653, -1.9546, 0.7159, 0, ""], ["Specks", 8.848, -0.39, 1.372, -0.7828, 0.777, 0, ""], ["Shell", 11.849, -12.317, 0.206, 1.2567, 1.0052, 0, ""], ["Specks", -2.707, -10.433, 0.774, -0.9536, 0.8135, 0, ""], ["Step", -21.015, -1.021, 0.322, -1.9405, 0.5007, 0, ""], ["Buttercup", 6.403, -6.122, 1.33, -3.0301, 0.789, 0, ""], ["Tuft", -16.409, 7.421, 0.801, -2.5153, 0.9538, 0, ""], ["Starfish", 18.819, 5.888, 0.844, 0.1431, 1.0268, 0, ""], ["Tuft", 8.786, -6.023, 1.565, -1.3039, 0.7243, 0, ""], ["Reed", 6.941, 11.845, 0.977, 0.3437, 0.8753, 0, ""], ["Grass", -8.154, -8.806, 2.595, 1.7695, 0.6097, 0, ""], ["Tuft", -7.596, 3.854, 0.911, -0.3963, 0.9357, 0, ""], ["Reed", -6.528, 11.579, 0.937, -1.0981, 0.6009, 0, ""], ["Specks", -6.009, 12.004, 0.991, -2.9865, 0.8982, 0, ""], ["Tuft", -2.931, 6.422, 0.953, 0.5748, 0.6307, 0, ""], ["Reed", -3.074, 5.756, 0.952, -2.6415, 1.0075, 0, ""], ["Tuft", 12.815, 8.352, 1.421, -1.898, 0.9275, 0, ""], ["Gravel", 9.447, -12.218, 0.286, 2.5517, 1.1424, 0, ""], ["Reed", 14.317, 7.006, 1.417, -1.4891, 1.196, 0, ""], ["Step", -1.289, 16.951, 0.489, -1.3924, 0.4445, 0, ""], ["Reed", -11.719, -2.67, 2.825, 0.1139, 0.9736, 0, ""], ["Gravel", 12.428, 2.008, 1.606, -0.8242, 0.3345, 0, ""], ["Grass", -9.605, -0.195, 1.879, -0.1897, 0.9451, 0, ""], ["Tuft", -6.329, 1.103, 0.899, -0.4598, 0.7568, 0, ""], ["Tuft", 0.513, 8.62, 0.962, 2.1865, 1.2034, 0, ""], ["Tuft", -17.696, -0.276, 1.699, 1.7814, 0.9707, 0, ""], ["Specks", -5.455, 9.918, 0.939, -2.6077, 1.0599, 0, ""], ["Gravel", 15.862, -10.86, 0.355, -3.1331, 0.6267, 0, ""], ["Gravel", -5.871, -3.737, 1.456, 1.1287, 0.5036, 0, ""], ["Specks", -6.625, 8.111, 0.934, 2.5918, 1.1345, 0, ""], ["Shell", -15.029, -8.149, 1.064, 0.4697, 1.1788, 0, ""], ["Tuft", 1.832, 10.492, 1.056, -0.5399, 1.0397, 0, ""], ["Gravel", 19.452, -1.842, 0.379, -3.1165, 0.8739, 0, ""], ["Specks", -8.925, -9.375, 2.771, -2.6701, 1.052, 0, ""], ["Reed", 18.043, 2.707, 1.063, -0.649, 0.5858, 0, ""], ["Grass", -3.331, -23.783, 1.1, 2.5731, 0.5979, 0, ""], ["Step", 20.436, 8.511, 0.342, 1.5611, 0.5743, 0, ""], ["Tuft", -12.63, 8.918, 0.832, -0.2505, 0.8415, 0, ""], ["Reed", -18.133, 9.512, 0.671, -1.2955, 1.1625, 0, ""], ["Reed", -4.358, -10.74, 0.797, 1.8852, 1.1993, 0, ""], ["Hedge", 5.155, 11.6, 1.082, 2.9328, 0.5784, 0, ""], ["Toadstools", 11.289, -2.817, 1.597, -1.3133, 0.4649, 0, ""], ["Specks", 17.494, 8.547, 1.382, 0.0589, 0.6313, 0, ""], ["Gravel", -1.282, -6.841, 0.783, -2.4333, 0.2414, 0, ""], ["Gravel", -15.117, -10.32, 0.333, 1.281, 0.7482, 0, ""], ["Toadstools", 11.091, 7.877, 1.446, -0.8849, 0.4385, 0, ""], ["Step", -2.03, -21.691, 0.721, 2.0974, 0.3489, 0, ""], ["Specks", -11.325, 10.073, 0.797, 0.0678, 0.7312, 0, ""], ["Poppy", 8.111, -10.319, 0.984, -0.9098, 0.595, 0, ""], ["Gravel", 20.489, 3.77, 0.383, -1.0609, 0.7169, 0, ""], ["Tuft", -13.979, -7.844, 2.368, 0.7227, 0.6248, 0, ""], ["Tuft", 10.729, 7.263, 1.495, -0.4543, 0.9075, 0, ""], ["Gravel", -1.309, -0.415, 0.918, 2.9186, 0.3551, 0, ""], ["Specks", 13.377, 9.499, 1.446, 3.0654, 1.1967, 0, ""], ["Tuft", 14.377, 0.823, 1.57, -1.5767, 0.6606, 0, ""], ["Reed", 7.593, 9.324, 1.066, 0.4456, 1.1245, 0, ""], ["Specks", -4.745, 7.124, 0.947, 0.8067, 0.7455, 0, ""], ["Step", -0.985, -3.718, 0.887, -0.0703, 0.4655, 0, ""], ["Reed", 18.304, 7.58, 1.154, -1.2419, 0.9332, 0, ""], ["Tuft", -5.384, 1.382, 0.922, 1.5094, 0.5411, 0, ""], ["Tuft", 8.216, 0.835, 1.153, -2.9231, 1.1321, 0, ""], ["Step", 3.369, -28.201, 0.724, -2.143, 0.2824, 0, ""], ["Reed", -2.062, 14.657, 1.094, 2.5765, 1.0937, 0, ""], ["Gravel", -1.986, 0.452, 0.931, 1.5844, 0.4719, 0, ""], ["Tuft", -11.504, -9.989, 2.879, 0.3255, 0.6143, 0, ""], ["Gravel", 0, 2.43, 0.918, -0.1185, 0.2873, 0, ""], ["Grass", -11.431, 1.422, 1.594, 0.1219, 0.7361, 0, ""], ["Specks", -15.068, 1.267, 1.596, 1.5164, 0.9848, 0, ""], ["Sorrel", 8.881, 9.312, 1.209, 1.7227, 0.7534, 0, ""], ["Buttercup", 10.734, 7.686, 1.483, 0.4036, 0.7336, 0, ""], ["Tuft", -18.849, 3.318, 1.043, 1.0349, 0.6447, 0, ""], ["Reed", 14.889, -0.328, 1.489, -1.8072, 1.1567, 0, ""], ["Daisy", -6.576, 15.271, 1.037, -1.2775, 0.537, 0, ""], ["Gravel", -2.27, -0.626, 0.916, -0.947, 0.4885, 0, ""], ["Tuft", -16.37, -2.264, 2.701, -0.4058, 0.9935, 0, ""], ["Tuft", 9.484, 1.748, 1.249, -0.3445, 0.5222, 0, ""], ["Specks", 4.89, 3.838, 0.959, 1.3489, 0.9813, 0, ""], ["Tuft", -13.438, 4.332, 0.798, -1.6373, 0.9387, 0, ""], ["Poppy", -5.205, 1.883, 0.933, -2.3716, 1.1067, 0, ""], ["Specks", 6.736, 12.28, 0.979, -1.1683, 0.6396, 0, ""], ["Tuft", -7.936, -11.324, 1.884, -2.2846, 0.5585, 0, ""], ["Tuft", -17.903, 2.661, 0.996, -2.3802, 1.1353, 0, ""], ["Tuft", -5.471, -4.348, 1.442, 0.7334, 0.684, 0, ""], ["Tuft", -6.806, 13.328, 0.953, 3.0794, 0.7727, 0, ""], ["Poppy", -18.102, 7.424, 0.877, -2.1728, 0.9087, 0, ""], ["Specks", -9.532, -3.097, 2.716, -3.0784, 0.8299, 0, ""], ["Specks", -14.202, 10.416, 0.663, -2.7984, 0.9384, 0, ""], ["Tuft", -2.559, -4.913, 0.875, -0.9763, 1.1382, 0, ""], ["Sorrel", -14.14, -0.583, 2.361, 0.5697, 0.5917, 0, ""], ["Specks", 6.391, -6.376, 1.321, 2.511, 1.1308, 0, ""], ["Tuft", 12.048, -3.315, 1.598, 1.7087, 0.7084, 0, ""], ["Aster", 11.429, -9.749, 1.385, 2.8973, 0.5255, 0, ""], ["Poppy", 1.234, -6.114, 0.938, 2.7118, 0.6187, 0, ""], ["Reed", 8.675, 8.837, 1.205, 1.3882, 0.7569, 0, ""], ["Tuft", 3.751, 3.854, 0.952, -2.7763, 0.5288, 0, ""], ["Tuft", 17.399, 5.64, 1.358, 0.5609, 0.8591, 0, ""], ["Tuft", -19.211, 6.697, 0.751, -3.1028, 1.0393, 0, ""], ["Reed", 15.882, 6.757, 1.378, 0.1773, 0.5145, 0, ""], ["Sorrel", -11.815, -7.271, 2.934, -1.5616, 0.678, 0, ""], ["Reed", 18.91, 10.129, 0.896, -1.579, 0.5584, 0, ""], ["Reed", 14.585, -2.544, 1.555, -0.7521, 1.0252, 0, ""], ["Specks", 6.999, -5.473, 1.417, -1.9866, 1.1424, 0, ""], ["Daisy", -2.395, 8.338, 0.959, 2.418, 1.177, 0, ""], ["Shell", 12.837, -11.6, 0.36, -2.9921, 1.1514, 0, ""], ["Specks", -7.99, -7.95, 2.626, 2.816, 1.0662, 0, ""], ["Tuft", 8.659, -1.98, 1.569, -1.8251, 0.605, 0, ""], ["Tuft", -6.519, 10.666, 0.963, 1.944, 1.0834, 0, ""], ["Starfish", -1.9, -14.354, 0.234, 1.0942, 0.627, 0, ""], ["Shell", -16.83, 11.537, 0.27, 2.3569, 0.5173, 0, ""], ["Reed", -13.68, 10.283, 0.732, -1.1662, 1.1966, 0, ""], ["Reed", -1.777, -6.814, 0.789, -2.5392, 0.6666, 0, ""], ["Sorrel", -1.774, -5.622, 0.871, 0.0195, 1.0386, 0, ""], ["Gravel", 3.495, 2.255, 0.918, 1.6126, 0.5071, 0, ""], ["Reed", 7.987, -3.971, 1.567, -0.8796, 0.5759, 0, ""], ["Gravel", 17.502, 12.747, 0.251, 2.3331, 1.1215, 0, ""], ["Hedge", -11.44, -7.11, 2.896, -0.0358, 0.6445, 0, ""], ["Reed", -14.104, 5.316, 0.806, -1.2704, 1.0116, 0, ""], ["Gravel", -19.919, -2.912, 0.398, -2.1592, 0.6307, 0, ""], ["Specks", 7.11, 9.827, 1.039, 1.4835, 0.8984, 0, ""], ["Reed", 4.777, 4.302, 0.958, 1.4193, 1.2109, 0, ""], ["Reed", -9.597, 2.834, 0.896, -2.6247, 1.1439, 0, ""], ["Reed", -16.708, -2.209, 2.592, 2.1328, 1.004, 0, ""], ["Step", -21.304, 2.291, 0.404, -2.3885, 0.5391, 0, ""], ["Specks", 10.659, 3.43, 1.434, -2.6017, 0.5778, 0, ""], ["Specks", -3.234, 7.002, 0.955, -1.6339, 0.9985, 0, ""], ["Buttercup", 6.281, -6.217, 1.308, -1.9639, 0.8194, 0, ""], ["Buttercup", -3.058, -22.963, 0.934, 1.8918, 0.6904, 0, ""], ["Reed", 3.977, 8.441, 0.997, 1.3605, 0.9134, 0, ""], ["Daisy", 5.224, -0.182, 1.004, 0.0262, 1.0081, 0, ""], ["Specks", 12.974, 5.307, 1.461, 2.1319, 0.7328, 0, ""], ["Reed", 12.551, 7.223, 1.456, -0.1431, 0.883, 0, ""], ["Specks", -2.219, -4.49, 0.901, 0.3925, 1.1536, 0, ""], ["Gravel", -14.739, -7.928, 1.434, 0.708, 1.207, 0, ""], ["Starfish", 19.029, 12.75, 0.103, -0.0921, 0.9322, 0, ""], ["Tuft", -6.236, 12.321, 0.966, 2.6471, 0.9601, 0, ""], ["Specks", 9.827, -3.564, 1.614, 2.5748, 1.0918, 0, ""], ["Gravel", 18.937, 11.403, 0.498, 1.0994, 1.0371, 0, ""], ["Poppy", -15.826, 1.953, 1.27, 2.1415, 0.581, 0, ""], ["Tuft", 2.073, -12.054, 0.739, -0.7443, 1.0971, 0, ""], ["Tuft", 0.899, -1.75, 0.949, 0.026, 0.6579, 0, ""], ["Poppy", 10.349, 7.317, 1.503, -2.2473, 0.7492, 0, ""], ["Poppy", 1.976, 14.299, 1.102, -3.1179, 0.9617, 0, ""], ["Specks", 9.629, -3.685, 1.609, -0.1914, 1.007, 0, ""], ["Gravel", 14.902, -10.45, 0.686, -2.0599, 1.2055, 0, ""], ["Starfish", -15.708, -3.786, 1.678, 3.1156, 0.6188, 0, ""], ["Tuft", -11.77, -7.012, 2.921, 1.4248, 0.7953, 0, ""], ["Sorrel", -3.392, -7.625, 0.869, -2.7555, 0.6563, 0, ""], ["Aster", 15.947, 6.812, 1.374, 0.9753, 0.6847, 0, ""], ["Reed", 17.404, -1.88, 1.036, 0.5652, 0.6244, 0, ""], ["Specks", 8.625, -1.994, 1.568, 0.2346, 0.783, 0, ""], ["Specks", -6.548, -5.624, 2.052, -3.1163, 0.9057, 0, ""], ["Reed", -9.92, -2.106, 2.568, -2.0093, 0.999, 0, ""], ["Reed", 16.971, -9.749, 0.396, 0.1203, 0.9083, 0, ""], ["Buttercup", 10.062, 10.933, 1.205, -2.0737, 0.5535, 0, ""], ["Tuft", -13.82, -4.427, 2.46, -0.857, 0.8698, 0, ""], ["Specks", -16.472, 4.97, 0.937, -0.1231, 0.5289, 0, ""], ["Shell", 16.394, 12.134, 0.528, 1.9334, 1.2157, 0, ""], ["Step", -21.139, -2.069, 0.267, -0.5731, 0.5187, 0, ""], ["Step", 1.983, 1.708, 0.918, -0.9301, 0.4207, 0, ""], ["Starfish", -9.963, 13.896, 0.589, 2.3587, 1.0102, 0, ""], ["Reed", -15.653, -0.76, 2.332, -1.875, 0.95, 0, ""], ["Step", -1.17, -3.345, 0.878, 2.71, 0.2526, 0, ""], ["Reed", 6.428, -2.987, 1.378, -2.714, 0.5182, 0, ""], ["Specks", 12.134, 0.745, 1.56, 2.0008, 0.7978, 0, ""], ["Step", 19.41, 3.125, 0.644, 0.9526, 0.3294, 0, ""], ["Specks", 9.699, -3.928, 1.617, 2.4589, 0.9374, 0, ""], ["Reed", -2.779, -3.902, 0.879, 0.7862, 0.6953, 0, ""], ["Step", -5.339, -12.113, 0.5, -1.5028, 0.3946, 0, ""], ["Tuft", 4.304, 9.444, 1.045, 1.2364, 0.7074, 0, ""], ["Tuft", -15.404, 10.023, 0.676, -0.3987, 0.9532, 0, ""], ["Specks", 9.415, -5.603, 1.604, 0.7957, 0.5636, 0, ""], ["Gravel", -2.387, 4.121, 0.918, 1.1644, 0.2452, 0, ""], ["Reed", -9.777, 10.009, 0.905, -2.4891, 1.1307, 0, ""], ["Gravel", 5.739, 17.059, 0.453, -0.3787, 0.7172, 0, ""], ["Tuft", 9.376, 7.633, 1.421, -1.2735, 1.0679, 0, ""], ["Tuft", 17.208, 8.259, 1.353, -2.7841, 1.1057, 0, ""], ["Tuft", -18.716, -0.117, 1.274, -1.9475, 0.5242, 0, ""], ["Tuft", -7.42, 12.722, 0.941, 0.4006, 0.9787, 0, ""], ["Step", 21.411, 8.011, 0.167, -0.824, 0.321, 0, ""], ["Buttercup", 4.064, -7.766, 0.98, 1.9142, 0.6102, 0, ""], ["Reed", -15.41, 9.424, 0.734, 0.085, 0.9327, 0, ""], ["Step", 1.03, 15.13, 1.061, -1.2455, 0.4192, 0, ""], ["Reed", 14.541, -6.948, 1.664, 3.0246, 0.9702, 0, ""], ["Reed", 17.254, 3.253, 1.311, 1.0749, 0.9855, 0, ""], ["Specks", 5.694, -6.152, 1.225, -0.5292, 0.603, 0, ""], ["Specks", 3.43, 0.787, 0.952, -2.6734, 1.195, 0, ""], ["Daisy", -14.075, 0.688, 1.902, -0.9803, 1.1801, 0, ""], ["Tuft", 2.899, 8.81, 0.999, -0.0331, 0.6805, 0, ""], ["Specks", 1.161, -9.477, 0.923, 2.1392, 1.132, 0, ""], ["Tuft", 17.043, 4.41, 1.372, 0.4515, 1.0321, 0, ""], ["Reed", -0.876, 14.326, 1.138, -2.1331, 0.8826, 0, ""], ["Aster", -7.186, 1.869, 0.899, 0.873, 1.1084, 0, ""], ["Gravel", -4.381, -28.471, 0.255, 1.4945, 0.6509, 0, ""], ["Tuft", -10.173, -10.369, 2.859, -2.5443, 0.88, 0, ""], ["Specks", -5.883, 10.935, 0.974, -3.0699, 0.8814, 0, ""], ["Starfish", -17.05, -3.421, 1.36, 2.9888, 1.0436, 0, ""], ["Gravel", -0.155, -4.972, 0.886, -1.6326, 0.29, 0, ""], ["Daisy", 5.189, 11.575, 1.083, 0.4899, 1.15, 0, ""], ["Gravel", 5.345, 18.107, 0.285, 0.062, 0.6587, 0, ""], ["Reed", 18.555, 9.123, 1.15, 2.282, 0.7525, 0, ""], ["Aster", 13.742, 7.716, 1.433, -0.2087, 0.7643, 0, ""], ["Poppy", 8.314, -2.713, 1.576, 2.6417, 0.5145, 0, ""], ["Specks", 1.816, -1.785, 0.951, -0.5224, 0.5349, 0, ""], ["Specks", -8.531, 11.591, 0.933, 0.9359, 0.5905, 0, ""], ["Gravel", 17.873, -5.13, 0.236, -0.5151, 0.9521, 0, ""], ["Grass", 16.182, 1.155, 1.317, 0.7568, 1.0521, 0, ""], ["Step", 4.251, -23.792, 0.502, 1.1682, 0.5456, 0, ""], ["Daisy", -7.699, -9.063, 2.403, 1.0608, 1.0001, 0, ""], ["Reed", -12.444, -5.885, 2.96, 2.0596, 0.5657, 0, ""], ["Reed", -5.799, 8.235, 0.932, 1.9579, 0.7404, 0, ""], ["Specks", -9.881, -10.271, 2.848, -2.6034, 1.1444, 0, ""], ["Gravel", 8.152, 15.764, 0.264, 1.9911, 0.789, 0, ""], ["Reed", -16.437, 5.73, 0.895, -2.8418, 0.5621, 0, ""], ["Step", -11.126, 2.024, 1.286, -3.0106, 0.5168, 0, ""], ["Specks", -3.739, 9.607, 0.957, -2.9302, 0.5272, 0, ""], ["Daisy", -9.482, 3.573, 0.828, -2.9069, 0.9939, 0, ""], ["Reed", 14.697, 7.313, 1.405, -0.379, 0.8334, 0, ""], ["Reed", 5.798, -3.904, 1.238, 2.3146, 0.775, 0, ""], ["Reed", 8.966, 11.282, 1.012, -0.6025, 0.9508, 0, ""], ["Tuft", 10.416, 5.31, 1.485, 2.2463, 0.5916, 0, ""], ["Gravel", -1.088, -8.373, 0.761, 1.7411, 0.3304, 0, ""], ["Shell", 3.171, 19.228, 0.112, -0.1622, 0.7167, 0, ""], ["Step", -11.263, -11.33, 1.812, -2.3265, 0.2959, 0, ""], ["Reed", 10.734, 1.338, 1.48, 1.6287, 1.0658, 0, ""], ["Tuft", -6.8, -4.996, 2.122, 0.5915, 1.1853, 0, ""], ["Tuft", 12.782, 9.099, 1.404, -1.7095, 0.9565, 0, ""], ["Tuft", -15.94, 4.751, 0.92, 1.1606, 1.192, 0, ""], ["Poppy", -8.602, -3.715, 2.658, -1.5686, 0.7234, 0, ""], ["Starfish", 18.113, -1.651, 0.812, -0.0324, 0.7066, 0, ""], ["Gravel", -0.579, 6.018, 0.918, 0.6975, 0.5158, 0, ""], ["Tuft", 13.263, 11.073, 1.312, 0.6192, 0.5682, 0, ""], ["Daisy", 18.931, 9.565, 0.973, 1.3761, 0.5154, 0, ""], ["Tuft", 8.283, -3.764, 1.577, 3.1386, 1.0709, 0, ""], ["Tuft", 15.626, 1.369, 1.435, 2.1411, 0.6245, 0, ""], ["Tuft", 14.646, 9.572, 1.421, 0.1724, 0.9542, 0, ""], ["Hedge", 4.928, -8.535, 1.048, 1.7296, 0.4713, 0, ""], ["Grass", 12.691, 11.838, 0.966, 0.891, 0.6599, 0, ""], ["Tuft", 11.671, -6.994, 1.593, 3.0729, 0.5143, 0, ""], ["Specks", 10.065, 6.451, 1.486, -2.3562, 0.5231, 0, ""], ["Specks", -2.854, -5.955, 0.824, 1.5738, 0.8374, 0, ""], ["Step", -2.118, -12.656, 0.654, -2.6005, 0.3276, 0, ""], ["Sorrel", -7.757, 6.768, 0.916, -0.0224, 0.9408, 0, ""], ["Gravel", 6.054, 15.806, 0.676, -0.8781, 1.1572, 0, ""], ["Tuft", -7.926, 10.086, 0.954, -0.3323, 0.9619, 0, ""], ["Specks", -0.783, 15.611, 1.047, -1.7787, 0.8933, 0, ""], ["Reed", 20.033, 0.354, 0.292, -1.5167, 0.9713, 0, ""], ["Sorrel", -11.217, 5.658, 0.8, 0.6117, 0.8872, 0, ""], ["Hedge", -3.212, 10.777, 0.996, -3.0117, 0.7637, 0, ""], ["Specks", 5.294, -10.156, 0.918, 1.0414, 0.6838, 0, ""], ["Tuft", 15.329, -6.869, 1.467, -0.5217, 0.9367, 0, ""], ["Gravel", 5.357, -25.144, 0.32, -3.0646, 1.034, 0, ""], ["Specks", -10.372, 4.808, 0.81, -1.6049, 0.9863, 0, ""], ["Specks", 4.373, 11.488, 1.091, 1.2371, 0.6293, 0, ""], ["Reed", 4.444, 16.659, 0.849, -2.0521, 1.1173, 0, ""], ["Gravel", 11.774, 12.996, 0.54, -0.3251, 0.8651, 0, ""], ["Tuft", -11.73, -4.737, 2.916, -2.18, 1.1813, 0, ""], ["Gravel", -3.959, 0.219, 0.913, 0.6555, 0.3732, 0, ""], ["Specks", -1.685, 16.401, 0.744, -2.2987, 0.7078, 0, ""], ["Grass", -4.162, 3.273, 0.952, 0.5547, 0.5284, 0, ""], ["Specks", 2.59, -4.319, 0.963, 2.2021, 0.6449, 0, ""], ["Reed", -4.714, -4.158, 1.175, -2.1276, 0.881, 0, ""], ["Tuft", -3.174, 15.285, 1.056, -1.8707, 0.7133, 0, ""], ["Reed", 4.072, -3.755, 1.003, 25e-4, 0.8572, 0, ""], ["Tuft", 5.8, -1.76, 1.149, -1.313, 0.8716, 0, ""], ["Sorrel", 3.253, -25.979, 1.078, 1.9139, 0.9367, 0, ""], ["Grass", 12.587, -5.729, 1.631, -0.6937, 0.9668, 0, ""], ["Specks", 2.648, -6.591, 0.972, 2.8645, 0.7644, 0, ""], ["Tuft", 4.748, 5.342, 0.965, -2.1768, 0.5648, 0, ""], ["Starfish", -17.562, 10.573, 0.481, -1.5852, 0.5367, 0, ""], ["Reed", 2.457, -27.828, 1.179, -2.446, 1.0526, 0, ""], ["Grass", 3.685, -6.911, 0.958, 2.193, 0.6899, 0, ""], ["Specks", 4.204, 16.248, 0.983, 2.4577, 0.9056, 0, ""], ["Reed", -17.568, -2.917, 1.577, 0.1089, 1.1355, 0, ""], ["Gravel", -10.015, -5.24, 2.786, 2.1761, 0.3705, 0, ""], ["Specks", -14.362, 8.195, 0.786, -0.4865, 1.0428, 0, ""], ["Tuft", -6.346, -8.584, 1.911, 0.7831, 0.7363, 0, ""], ["Gravel", -10.607, 1.723, 1.325, 1.5898, 0.4501, 0, ""], ["Specks", 11.062, -6.111, 1.624, -2.3329, 0.6144, 0, ""], ["Specks", -3.142, 10.221, 0.981, 1.8609, 1.1059, 0, ""], ["Gravel", 1.868, 4.905, 0.918, -1.0291, 0.4869, 0, ""], ["Specks", -6.966, 16.297, 0.844, -1.0916, 0.8414, 0, ""], ["Specks", 2.808, -27.412, 1.046, -2.1477, 0.8817, 0, ""], ["Buttercup", -4.284, -5.404, 1.109, 1.6139, 0.6981, 0, ""], ["Poppy", -3.485, 6.588, 0.954, -0.9968, 0.668, 0, ""], ["Tuft", 3.494, -0.021, 0.956, -0.3789, 0.6882, 0, ""], ["Buttercup", 2.03, -0.344, 0.952, -0.3245, 0.8579, 0, ""], ["Daisy", 3.427, 7.207, 0.957, 0.618, 0.8352, 0, ""], ["Aster", -2.673, 6.48, 0.953, -0.7241, 0.609, 0, ""], ["Poppy", -3.774, -2.245, 0.924, -0.1639, 0.5728, 0, ""], ["Tuft", 2.889, 6.481, 0.952, 1.2815, 0.6573, 0, ""], ["Sorrel", 4.812, 2.667, 0.924, -1.9062, 0.7669, 0, ""], ["Sorrel", -2.153, -2.599, 0.903, -1.0815, 0.522, 0, ""], ["Aster", -3.316, 6.134, 0.953, -2.2345, 0.8009, 0, ""], ["Sorrel", -2.155, -1.833, 0.905, -1.2789, 0.7035, 0, ""], ["Sorrel", 3.656, 8.082, 0.977, -2.7189, 0.7775, 0, ""], ["Poppy", 4.209, 5.591, 0.957, 0.3034, 0.8677, 0, ""], ["Buttercup", 5.199, 5.223, 0.977, 2.9597, 0.7875, 0, ""], ["Daisy", -4.32, 4.914, 0.952, -1.3027, 0.6302, 0, ""], ["Poppy", -3.28, 5.679, 0.953, -1.078, 0.7705, 0, ""], ["Daisy", 5.596, 5.9, 0.997, 2.8441, 0.5906, 0, ""], ["Tuft", 2.376, -0.184, 0.952, 2.6514, 0.5129, 0, ""], ["Aster", -4.033, 5.518, 0.951, -1.3922, 0.6309, 0, ""], ["Tuft", 2.712, 7.854, 0.96, 0.8349, 0.8961, 0, ""], ["Tuft", 3.021, 7.2, 0.955, 1.5136, 0.5077, 0, ""], ["Daisy", 1.466, 7.311, 0.953, -0.1703, 0.5984, 0, ""], ["Daisy", 2.889, 6.776, 0.952, -2.0739, 0.6989, 0, ""], ["Sorrel", -4.416, 4.187, 0.952, -2.6617, 0.8033, 0, ""], ["Tuft", 6.015, 6.316, 1.017, 1.8385, 0.9087, 0, ""], ["Buttercup", 2.939, 7.778, 0.961, -0.073, 0.6571, 0, ""], ["Buttercup", 2.764, 0.03, 0.952, 0.1455, 0.8233, 0, ""], ["Sorrel", -4.53, -2.108, 0.969, -2.7803, 0.6431, 0, ""], ["Sorrel", -1.828, 1.694, 0.922, 2.7533, 0.8343, 0, ""], ["Tuft", -2.563, 1.604, 0.931, 1.0905, 0.7545, 0, ""], ["Aster", 5.435, 2.589, 0.93, 2.6937, 0.8992, 0, ""], ["Poppy", 3.153, 0.879, 0.946, 1.2692, 0.6351, 0, ""], ["Daisy", 4.661, 2.632, 0.922, -2.9, 0.6781, 0, ""], ["Aster", 1.536, 6.477, 0.952, -3.0856, 0.7401, 0, ""], ["Aster", 1.495, 7.168, 0.953, -1.0266, 0.5894, 0, ""], ["Poppy", -3.26, 6.409, 0.954, -2.887, 0.9158, 0, ""], ["Tuft", -3.123, 2.069, 0.952, 1.4454, 0.6883, 0, ""], ["Sorrel", -2.051, -1.754, 0.906, -2.1263, 0.6704, 0, ""], ["Buttercup", 2.962, 0.058, 0.953, -1.254, 0.6914, 0, ""], ["Daisy", 4.391, 1.896, 0.925, -2.2434, 0.8094, 0, ""], ["Daisy", 3.181, 3.567, 0.952, 1.7482, 0.8671, 0, ""], ["Daisy", -5.047, 4.102, 0.948, 1.2136, 0.6405, 0, ""], ["Poppy", 2.465, 0.64, 0.93, -1.5277, 0.8049, 0, ""], ["Poppy", 3.323, 6.952, 0.954, 1.3077, 0.8117, 0, ""], ["Buttercup", -3.243, 2.076, 0.952, 0.845, 0.4994, 0, ""], ["Sorrel", -1.651, 1.64, 0.92, -1.0927, 0.839, 0, ""], ["Tuft", 3.591, 2.947, 0.935, 1.6708, 0.5028, 0, ""], ["Buttercup", -3.149, -1.48, 0.897, -0.3629, 0.8262, 0, ""], ["Tuft", 6.241, 6.202, 1.018, 2.2175, 0.8092, 0, ""], ["Daisy", 5.075, 2.465, 0.927, 1.2276, 0.5917, 0, ""], ["Poppy", 1.89, 7.808, 0.957, -1.8008, 0.7058, 0, ""], ["Daisy", 2.606, 6.951, 0.952, 1.503, 0.7168, 0, ""], ["Buttercup", 5.393, 3.291, 0.935, -3.1405, 0.7166, 0, ""], ["Sorrel", 2.48, 7.726, 0.955, 61e-4, 0.5872, 0, ""], ["Sorrel", -2.945, 7.134, 0.953, -0.9901, 0.627, 0, ""], ["Poppy", 5.938, 5.107, 0.988, -2.3997, 0.5253, 0, ""], ["Tuft", 6.638, 6.595, 1.034, 0.1602, 0.6249, 0, ""], ["Buttercup", -3.43, -0.956, 0.905, -2.3232, 0.852, 0, ""], ["Aster", 1.626, 6.616, 0.952, 2.8936, 0.8264, 0, ""], ["Poppy", 3.202, 6.596, 0.952, -1.2821, 0.5593, 0, ""], ["Poppy", 3.199, -0.406, 0.958, 0.7277, 0.6916, 0, ""], ["Sorrel", -3.133, 5.295, 0.951, 1.7006, 0.8671, 0, ""], ["Tuft", -4.787, 3.443, 0.95, -1.9177, 0.5233, 0, ""], ["Daisy", -3.898, 3.888, 0.952, -1.6774, 0.6531, 0, ""], ["Buttercup", -2.747, 5.59, 0.947, 0.7366, 0.656, 0, ""], ["Aster", -3.57, 5.677, 0.952, -0.1058, 0.8105, 0, ""], ["Tuft", 3.041, 1.819, 0.918, 2.1598, 0.8766, 0, ""], ["Tuft", 2.024, 7.799, 0.956, -2.396, 0.596, 0, ""], ["Buttercup", -4.204, 6.392, 0.95, 1.3098, 0.7531, 0, ""], ["Daisy", 3.953, 3.088, 0.927, -1.0078, 0.741, 0, ""], ["Daisy", 2.816, 6.756, 0.952, 0.5215, 0.7971, 0, ""], ["Poppy", -2.645, -1.295, 0.905, -2.1784, 0.8033, 0, ""], ["Sorrel", -2.445, -1.878, 0.894, -1.3483, 0.7399, 0, ""], ["Aster", 1.854, 0.931, 0.918, -2.2236, 0.752, 0, ""], ["Poppy", -4.409, 7.115, 0.954, 0.6046, 0.7926, 0, ""], ["Poppy", 5.185, 3.187, 0.93, -0.6135, 0.5833, 0, ""], ["Tuft", 2.571, 6.88, 0.952, -2.6044, 0.598, 0, ""], ["Buttercup", -4.265, -2.559, 0.952, 2.5446, 0.6164, 0, ""], ["Daisy", -3.469, 1.504, 0.937, -2.6687, 0.5249, 0, ""], ["Buttercup", 6.073, 6.267, 1.017, -0.9337, 0.6785, 0, ""], ["Poppy", 2.962, 7.246, 0.955, -0.4608, 0.658, 0, ""], ["Aster", 3.377, 3.386, 0.952, -1.9687, 0.8248, 0, ""], ["Daisy", -3.86, 5.611, 0.952, -2.2807, 0.5365, 0, ""], ["Sorrel", 2.284, -0.121, 0.952, -0.5364, 0.5886, 0, ""], ["Daisy", 5.837, 5.093, 0.987, -1.1088, 0.6752, 0, ""], ["Poppy", 5.43, 4.846, 0.98, -3.0385, 0.7124, 0, ""], ["Aster", -3.644, 5.965, 0.952, 1.2008, 0.7343, 0, ""], ["Daisy", -3.879, 4.332, 0.952, 0.199, 0.5277, 0, ""], ["Buttercup", 2.353, 7.191, 0.951, -2.6005, 0.6292, 0, ""]], title: [["Cottage", 5.094, -4.233, 0.284, -0.437, 1.132, 0, ""], ["Woodpile", 3.147, -2.669, 0.081, -0.7, 0.755, 0, ""], ["Garland", 4.224, -2.118, 0.271, 0.095, 0.981, 0, ""], ["Orchard", 4.725, -0.197, 0.356, -0.45, 1.134, 0, ""], ["Laurel", 6.491, -3.438, 0.373, 0, 1.337, 0, ""], ["Maple", 3.586, -8.21, -0.916, 0, 1.349, 0, ""], ["Fir", 2.61, -8.14, -0.923, 0, 1.052, 0, ""], ["Hedge", 2.964, -2.474, 0.058, 0.015, 1.134, 0, ""], ["Hedge", 3.915, -0.592, 0.187, 0.384, 0.961, 0, ""], ["Cask", 3.416, -0.807, 0.075, 0, 0.754, 0, ""], ["Lamp", 3.605, -0.959, 0.121, -2.718, 1.036, 0, ""], ["Float", 3.41, -0.81, 0.825, 0.15, 0.673, 0, ""], ["Fence", -0.517, -1.477, -0.021, -0.174, 0.844, 0, ""], ["Fence", -1.961, -1.783, -0.087, -0.231, 0.93, 0, ""], ["Guidepost", -4.186, -1.617, 0.04, 0.439, 0.95, 0, ""], ["Coconut", -8.1, -1.386, 0.118, 0.447, 1.13, 0, ""], ["Orchard", -5.376, 1.426, -0.092, 1.235, 0.893, 0, ""], ["Hedge", -3.861, -0.61, -0.029, 0, 1.105, 0, ""], ["Stone", -2.756, -0.453, -0.064, 0, 0.521, 0, ""], ["Bluff", 0.094, -14.908, -1.039, 4.8773, 0.5813, 0, ""], ["Bluff", 0.019, -14.254, -1.039, 0.193, 0.5867, 0, ""], ["Bluff", -0.756, -14.136, -1.039, 4.408, 0.5473, 0, ""], ["Bluff", -1.119, -13.887, -1.039, 5.4803, 0.7358, 0, ""], ["Bluff", -1.532, -14.141, -1.039, 0.454, 0.8012, 0, ""], ["Bluff", -1.866, -14.189, -1.039, 5.2283, 0.7122, 0, ""], ["Bluff", -3.258, -13.595, -1.039, 1.5932, 0.6721, 0, ""], ["Bluff", -3.152, -14.546, -1.039, 4.9049, 0.6373, 0, ""], ["Bluff", -3.443, -15.331, -1.039, 3.778, 0.5989, 0, ""], ["Bluff", -2.784, -15.876, -1.039, 5.504, 0.5718, 0, ""], ["Bluff", -2.227, -16.252, -1.039, 3.9856, 0.6172, 0, ""], ["Bluff", -1.672, -17.006, -1.039, 2.9667, 0.6948, 0, ""], ["Bluff", -0.885, -16.649, -1.039, 0.5417, 0.7001, 0, ""], ["Bluff", -0.871, -15.552, -1.039, 5.8912, 0.6477, 0, ""], ["Bluff", -0.913, -15.147, -1.039, 0.7391, 0.812, 0, ""], ["FarIsle", -1.451, -14.91, -1.245, 1.982, 0.43, 0, ""], ["Beacon", -1.451, -14.971, -0.126, -0.138, 0.557, 0, ""], ["LensLit", -1.451, -14.971, 4.027, 0, 0.557, 0, ""], ["Windsock", -1.451, -14.971, 5.014, 0, 0.557, 0, ""], ["Cedar", 0.556, -14.968, -0.118, 0, 0.3654, 0, ""], ["Cedar", -0.2, -14.022, -0.118, 0.8976, 0.3394, 0, ""], ["Cedar", -3.259, -14.443, -0.118, 2.6928, 0.4149, 0, ""], ["Cedar", -3.259, -15.493, -0.118, 3.5904, 0.3549, 0, ""], ["Cedar", -0.2, -15.914, -0.118, 5.3856, 0.2644, 0, ""], ["Dory", -2.65, -7.338, -0.541, 1.207, 0.61, 0, ""], ["FarIsle", 21.246, -34.518, -1.032, 1.4865, 0.6204, 0, ""], ["FarIsle", 7.304, -31.382, -1.032, 2.9158, 0.8595, 0, ""], ["FarIsle", 14.58, -41.428, -1.032, 0.2908, 0.5828, 0, ""], ["FarIsle", 5.754, -48.925, -1.032, 5.6553, 0.4763, 0, ""], ["FarIsle", 16.122, -31.987, -1.032, 2.6689, 0.7491, 0, ""], ["FarIsle", 27.453, -30.18, -1.032, 5.6399, 0.8505, 0, ""], ["FarIsle", 10.528, -29.675, -1.032, 4.8101, 0.6721, 0, ""], ["FarIsle", 25.241, -39.773, -1.032, 1.9958, 0.6265, 0, ""], ["FarIsle", -5.268, -47.934, -1.032, 3.3985, 0.66, 0, ""], ["FarIsle", -16.518, -53.278, -1.032, 5.4797, 0.6024, 0, ""], ["FarIsle", -25.618, -41.069, -1.032, 1.7943, 0.4211, 0, ""], ["FarIsle", 11.665, -39.823, -1.032, 3.2603, 0.8511, 0, ""], ["FarIsle", -25.474, -30.777, -1.032, 3.9836, 0.8255, 0, ""], ["FarIsle", -4.561, -37.275, -1.032, 4.9697, 0.7399, 0, ""], ["FarIsle", 6.973, -36.699, -1.032, 1.2752, 0.393, 0, ""], ["FarIsle", 24.651, -45.442, -1.032, 3.7538, 0.8586, 0, ""], ["FarIsle", -13.335, -36.89, -1.032, 1.5765, 0.6064, 0, ""], ["FarIsle", -15.335, -29.46, -1.032, 4.6307, 0.5229, 0, ""], ["FarIsle", -27.171, -41.626, -1.032, 5.7468, 0.5676, 0, ""], ["Daisy", -4.924, 0.359, -0.061, 2.9216, 0.8149, 0, ""], ["Specks", 1.8, -1.823, -2e-3, 3.2366, 1.0399, 0, ""], ["Reed", -1.653, -0.772, -0.085, 1.1311, 0.9103, 0, ""], ["Reed", -0.305, 1.042, 0.03, 5.8075, 0.5267, 0, ""], ["Specks", -4.087, 1.944, -0.038, 2.1329, 0.9753, 0, ""], ["Tuft", -4.758, -1.09, 0.032, 5.6736, 0.5582, 0, ""], ["Reed", -4.141, -0.468, -0.026, 4.8146, 0.9782, 0, ""], ["Specks", -4.143, -1.107, 0.016, 5.2339, 0.9737, 0, ""], ["Sorrel", 0.778, 2.261, 0.071, 3.7283, 0.7532, 0, ""], ["Tuft", -3.645, -0.128, -0.037, 4.0488, 0.7031, 0, ""], ["Tuft", -1.111, -1.149, -0.052, 3.5382, 0.7737, 0, ""], ["Daisy", -2.654, -1.832, -0.091, 5.8235, 1.0063, 0, ""], ["Sorrel", -3.99, -1.458, 0.023, 1.5535, 1.0353, 0, ""], ["Buttercup", 3.063, 1.284, 0.036, 4.9138, 1.0946, 0, ""], ["Tuft", -2.069, 0.708, -0.027, 2.518, 1.0442, 0, ""], ["Reed", 2.804, 2.111, 0.046, 1.1176, 0.9088, 0, ""], ["Poppy", -4.947, -6e-3, -0.035, 1.9587, 0.5677, 0, ""], ["Specks", -2.435, 0.285, -0.07, 0.0172, 0.5645, 0, ""], ["Daisy", 2.516, -2.36, 0.026, 0.0913, 0.681, 0, ""], ["Specks", -3.166, 1.542, -0.015, 6.0666, 0.5682, 0, ""], ["Reed", 0.972, -1.973, -0.042, 0.2261, 0.4881, 0, ""], ["Specks", -0.019, 0.195, 1e-3, 2.5238, 0.7307, 0, ""], ["Sorrel", 3.502, -1.346, 0.122, 4.9951, 0.9411, 0, ""], ["Sorrel", 4.472, 0.492, 0.296, 4.1594, 1.0764, 0, ""], ["Daisy", 0.721, -2.238, -0.122, 2.6055, 1.0234, 0, ""], ["Daisy", -4.846, -0.772, 0.018, 2.9882, 0.6886, 0, ""], ["Reed", 4.48, -0.724, 0.333, 2.9656, 0.8388, 0, ""], ["Tuft", 4.567, -0.859, 0.344, 4.5418, 0.4854, 0, ""], ["Poppy", 3.684, -2.37, 0.18, 6.1459, 0.8726, 0, ""], ["Buttercup", -3.136, -0.401, -0.044, 2.583, 1.0953, 0, ""], ["Poppy", -3.631, 0.25, -0.034, 5.5392, 0.5511, 0, ""], ["Poppy", -2.669, -0.366, -0.071, 3.961, 0.668, 0, ""], ["Tuft", 3.639, -0.14, 0.103, 2.1606, 0.839, 0, ""], ["Reed", -5.366, 0.729, -0.071, 2.2678, 1.1269, 0, ""], ["Specks", 4.03, 0.574, 0.212, 1.1822, 0.6152, 0, ""], ["Sorrel", 3.68, 0.41, 0.117, 3.14, 0.6401, 0, ""], ["Daisy", -1.386, -0.019, -0.034, 3.4252, 0.983, 0, ""], ["Reed", 1.948, 1.85, 0.017, 3.6919, 0.8319, 0, ""], ["Daisy", -1.817, 2.224, 2e-3, 4.3518, 0.9891, 0, ""], ["Daisy", -1.533, -1.8, -0.102, 0.8381, 0.7128, 0, ""], ["Sorrel", 3.023, -1.905, 0.05, 2.3515, 0.7314, 0, ""], ["Daisy", -1.488, -1.12, -0.081, 1.5434, 0.6232, 0, ""], ["Tuft", -0.703, -0.403, -0.011, 5.5622, 0.6676, 0, ""], ["Tuft", -1.672, 0.173, -0.043, 1.8448, 0.8744, 0, ""], ["Tuft", 3.395, 0.314, 0.053, 2.0158, 0.9092, 0, ""], ["Sorrel", -1.052, 0.907, 8e-3, 1.02, 0.7292, 0, ""], ["Buttercup", -3.959, 1.099, -0.029, 0.7712, 0.6288, 0, ""], ["Sorrel", -4.004, 1.426, -0.03, 4.0115, 0.7729, 0, ""], ["Poppy", -2.184, -6e-3, -0.08, 1.7607, 0.6158, 0, ""], ["Buttercup", 4.617, -1.54, 0.328, 3.141, 0.5989, 0, ""], ["Sorrel", -0.632, -1.303, -0.022, 5.9344, 0.4667, 0, ""], ["Tuft", 3.245, 0.033, 0.029, 2.3862, 0.9475, 0, ""], ["Hedge", 3.935, 1.475, 0.177, 2.5988, 0.554, 0, ""], ["Tuft", -2.118, 0.414, -0.051, 2.5499, 0.653, 0, ""], ["Buttercup", -2.704, 1.956, 0.013, 3.3893, 0.7018, 0, ""], ["Aster", -1.629, -0.416, -0.072, 2.5726, 0.8729, 0, ""], ["Reed", -4.992, -0.768, 0.016, 2.3102, 0.8838, 0, ""], ["Aster", 1.575, 2.143, 0.035, 1.5781, 0.8535, 0, ""], ["Specks", -0.184, 0.557, 9e-3, 1.5091, 0.7549, 0, ""], ["Specks", -1.831, 0.365, -0.04, 0.3681, 0.881, 0, ""], ["Buttercup", -1.497, -0.107, -0.046, 3.3584, 0.4589, 0, ""], ["Reed", 1.776, -1.44, -1e-3, 4.981, 0.9868, 0, ""], ["Sorrel", -3.165, -1.322, -0.041, 2.4054, 0.8957, 0, ""], ["Buttercup", 3.633, -0.567, 0.11, 2.2858, 0.6862, 0, ""], ["Buttercup", -4.945, -2.023, 0.042, 0.9523, 0.9624, 0, ""], ["Sorrel", -4.696, 1.83, -0.055, 1.8101, 0.6719, 0, ""], ["Tuft", -0.107, -2.139, -0.096, 3.9875, 0.6743, 0, ""], ["Daisy", 4.573, 0.113, 0.329, 2.486, 1.0496, 0, ""], ["Tuft", -0.966, 1.341, 0.034, 4.1811, 0.4957, 0, ""], ["Tuft", 1.701, 2.042, 0.028, 2.3656, 0.7235, 0, ""], ["Specks", 0.889, -2.137, -0.086, 5.1211, 1.0568, 0, ""], ["Poppy", -3.909, -1.5, 0.019, 2.6305, 0.8304, 0, ""], ["Reed", 3.588, -0.081, 0.091, 3.6263, 0.6816, 0, ""], ["Sorrel", -5.301, 1.108, -0.088, 4.3379, 0.9433, 0, ""], ["Buttercup", 3.43, -0.835, 0.079, 4.9248, 0.7929, 0, ""], ["Tuft", -1.118, 1.376, 0.025, 2.8266, 0.7839, 0, ""], ["Reed", -4.706, 0.66, -0.072, 2.2584, 0.8946, 0, ""], ["Reed", 2.057, -1.746, -1e-3, 4.1117, 0.8669, 0, ""], ["Specks", -5.132, -0.833, 0.015, 3.7991, 0.6052, 0, ""], ["Specks", 3.613, 0.635, 0.105, 3.9514, 0.6364, 0, ""], ["Specks", -4.009, 1.911, -0.037, 0.3708, 0.5732, 0, ""], ["Tuft", -3.704, 0.372, -0.034, 5.2309, 0.4657, 0, ""], ["Reed", -1.834, -0.362, -0.082, 5.3406, 0.8358, 0, ""], ["Reed", 3.417, 0.511, 0.06, 5.3432, 0.6937, 0, ""], ["Aster", -3.226, 1.957, -2e-3, 1.2104, 0.5268, 0, ""], ["Tuft", 1.107, 2.208, 0.056, 1.4306, 0.6572, 0, ""], ["Daisy", -4.689, -0.544, 1e-3, 6.1987, 0.9148, 0, ""], ["Buttercup", 4.465, 0.697, 0.281, 0.2588, 0.5189, 0, ""], ["Tuft", -3.848, 0.221, -0.038, 3.4051, 0.5564, 0, ""], ["Daisy", -2.882, 0.553, -0.056, 4.6737, 0.4994, 0, ""], ["Reed", -0.978, -0.157, -0.017, 4.9786, 1.0252, 0, ""], ["Specks", 3.518, 2.153, 0.109, 4.3894, 0.765, 0, ""], ["Poppy", -3.532, -0.753, -0.033, 1.053, 0.7357, 0, ""], ["Daisy", 3.716, 0.013, 0.123, 3.2247, 0.5321, 0, ""], ["Specks", -1.435, 1.737, 0.014, 4.0949, 0.8371, 0, ""], ["Reed", 3.161, -1.215, 0.052, 0.4906, 0.7656, 0, ""], ["Tuft", 4.453, 1.386, 0.249, 1.8221, 0.6701, 0, ""], ["Sorrel", -2.158, -0.111, -0.084, 5.0741, 0.7461, 0, ""], ["Specks", 1.946, -1.404, -0, 0.8702, 0.9883, 0, ""], ["Tuft", 3.796, -0.48, 0.15, 0.918, 1.0326, 0, ""], ["Specks", -5.12, -2.467, 0.024, 1.9722, 0.7464, 0, ""], ["Specks", 4.278, -1.271, 0.282, 4.2834, 0.6914, 0, ""], ["Sorrel", -3.045, 1.935, 6e-3, 0.3127, 0.9886, 0, ""], ["Daisy", -1.821, -1.608, -0.076, 3.5238, 1.077, 0, ""], ["Specks", 3.719, -0.577, 0.132, 4.585, 0.5699, 0, ""], ["Sorrel", 3.344, 0.8, 0.056, 4.8851, 0.5071, 0, ""], ["Reed", -5.112, 1.401, -0.088, 0.3496, 0.6049, 0, ""], ["Buttercup", -0.408, -1.26, -0.014, 1.2066, 0.568, 0, ""], ["Daisy", -4.2, -1.721, 0.041, 4.5522, 1.0995, 0, ""], ["Daisy", -2.421, -1.842, -0.095, 2.9214, 0.9497, 0, ""], ["Aster", 3.541, 1.789, 0.114, 3.122, 0.9336, 0, ""], ["Poppy", 2.11, 2.119, 0.028, 0.8745, 0.5108, 0, ""], ["Tuft", -3.76, -2.215, -0.05, 3.8926, 0.92, 0, ""], ["Sorrel", -1.606, 1.891, 7e-3, 2.2709, 1.0437, 0, ""], ["Specks", -2.519, 1.532, 6e-3, 4.3165, 0.5836, 0, ""], ["Sorrel", 3.681, -2.289, 0.181, 1.6323, 0.7042, 0, ""], ["Poppy", -3.403, 1.12, -0.032, 0.6687, 0.538, 0, ""], ["Daisy", -3.891, -2.111, -4e-3, 3.6704, 0.772, 0, ""], ["Sorrel", -2.429, 2.207, 4e-3, 5.0343, 0.9162, 0, ""], ["Poppy", -0.341, 2.122, 0.066, 4.3842, 0.7471, 0, ""], ["Sorrel", 4.576, -2.102, 0.312, 3.8938, 0.6141, 0, ""], ["Tuft", 1.132, -2.285, -0.133, 1.0289, 0.8877, 0, ""], ["Aster", 4.7, -0.504, 0.363, 6.1035, 0.634, 0, ""], ["Sorrel", -5.066, 1.234, -0.087, 2.3407, 1.0223, 0, ""], ["Aster", 3.29, -2.452, 0.102, 2.3069, 0.5191, 0, ""], ["Aster", 3.732, 2.062, 0.139, 1.7066, 0.61, 0, ""], ["Specks", -4.216, 0.96, -0.04, 1.0057, 0.6672, 0, ""], ["Aster", 4.736, -0.896, 0.367, 1.9521, 0.523, 0, ""], ["Tuft", -0.433, -0.415, -5e-3, 4.8503, 0.6942, 0, ""], ["Tuft", 0.966, -1.963, -0.041, 0.9561, 0.5331, 0, ""], ["Reed", 2.555, -2.294, 0.024, 1.1718, 0.5203, 0, ""], ["Tuft", -2.412, -1.13, -0.065, 4.5246, 0.8047, 0, ""], ["Reed", -2.437, 1.842, 9e-3, 3.1083, 0.5002, 0, ""], ["Tuft", -0.568, 0.275, 4e-3, 4.6529, 0.7113, 0, ""], ["Specks", -4.46, 0.388, -0.06, 1.5248, 0.6076, 0, ""], ["Daisy", 3.66, 0.942, 0.124, 0.0629, 0.9063, 0, ""], ["Daisy", 3.311, -0.896, 0.062, 5.2952, 0.5566, 0, ""], ["Reed", -0.518, 0.974, 0.031, 2.1301, 0.6366, 0, ""], ["Specks", -5.057, -2.008, 0.045, 4.8187, 0.5227, 0, ""], ["Daisy", -0.399, 1.299, 0.045, 3.1618, 0.9991, 0, ""], ["Sorrel", -3.98, -1.441, 0.022, 4.0614, 0.7892, 0, ""], ["Tuft", -2.634, -1.394, -0.054, 2.5828, 0.8324, 0, ""], ["Specks", 3.355, -0.594, 0.056, 3.7695, 0.9979, 0, ""], ["Sorrel", 3.39, 0.732, 0.061, 0.5816, 0.7786, 0, ""], ["Daisy", -0.788, -0.789, -0.019, 1.7957, 0.459, 0, ""], ["Specks", -4.54, 1.606, -0.048, 6.1575, 1.1238, 0, ""], ["Sorrel", -1.985, -0.407, -0.09, 6.2346, 0.5247, 0, ""], ["Reed", 2.961, -0.579, 0.013, 5.6787, 0.6347, 0, ""], ["Tuft", -2.616, -0.118, -0.077, 5.2987, 0.9865, 0, ""], ["Tuft", -0.268, 1.997, 0.064, 5.8244, 0.5381, 0, ""], ["Reed", -2.474, 2.119, 7e-3, 5.0653, 0.6422, 0, ""], ["Specks", 1.927, 1.876, 0.018, 2.6659, 0.5429, 0, ""], ["Daisy", -1.793, 2.07, 2e-3, 1.0571, 0.7001, 0, ""], ["Tuft", 3.717, 0.125, 0.124, 0.1752, 0.6044, 0, ""], ["Reed", -3.527, 1.488, -0.027, 2.3294, 0.9999, 0, ""], ["Daisy", 1.605, 2.103, 0.033, 2.1473, 1.1181, 0, ""], ["Tuft", 3.445, 0.8, 0.074, 3.5311, 0.5717, 0, ""], ["Reed", -0.293, -0.309, -1e-3, 3.4807, 1.1063, 0, ""], ["Specks", 2.557, -2.007, 0.013, 1.6504, 1.0844, 0, ""], ["Tuft", -0.387, -1.032, -0.01, 2.0076, 0.8651, 0, ""], ["Tuft", -1.496, -0.107, -0.046, 0.056, 0.9802, 0, ""], ["Poppy", -2.525, -0.334, -0.08, 5.3867, 0.9048, 0, ""], ["Daisy", -0.18, -1.164, -9e-3, 5.2028, 0.603, 0, ""], ["Daisy", -4.795, -1.186, 0.034, 1.3113, 0.5665, 0, ""], ["Tuft", -5.18, -0.739, 0.01, 1.9536, 0.6045, 0, ""], ["Daisy", 4.616, -0.507, 0.355, 5.3175, 1.0545, 0, ""], ["Tuft", -2.677, -1.361, -0.053, 4.3017, 0.6767, 0, ""], ["Tuft", 3.444, 0.789, 0.073, 2.4245, 0.9449, 0, ""], ["Daisy", 1.513, -2.153, -0.057, 3.3228, 0.6016, 0, ""], ["Tuft", 4.587, 0.164, 0.327, 5.7568, 0.4691, 0, ""], ["Specks", 4.485, 0.016, 0.326, 3.3949, 0.7963, 0, ""], ["Reed", -2.916, -1.472, -0.05, 5.1535, 0.8863, 0, ""], ["Reed", -4.164, 0.815, -0.04, 4.2922, 0.5342, 0, ""], ["Tuft", 2.214, -1.849, 2e-3, 1.0495, 1.1151, 0, ""], ["Sorrel", 3.48, -1.325, 0.116, 5.6019, 0.7983, 0, ""], ["Tuft", -2.717, 0.118, -0.071, 4.2966, 0.995, 0, ""], ["Poppy", -2.273, -1.462, -0.063, 5.71, 0.9009, 0, ""], ["Specks", -1.585, -1.888, -0.116, 6.0808, 0.8427, 0, ""], ["Tuft", -0.873, -1.364, -0.039, 2.1743, 0.7309, 0, ""], ["Reed", 4.631, 2.203, 0.281, 1.0576, 0.8487, 0, ""], ["Tuft", -3.811, -2.294, -0.074, 3.1261, 0.6324, 0, ""], ["Specks", 1.631, -2.505, -0.174, 5.5135, 1.0233, 0, ""], ["Specks", -4.372, 0.249, -0.056, 6.0641, 0.6524, 0, ""], ["Sorrel", -3.141, -2.047, -0.11, 4.0627, 0.9418, 0, ""], ["Tuft", 8e-3, 0.276, 1e-3, 2.7238, 0.843, 0, ""], ["Tuft", -5.139, -2.442, 0.031, 2.6171, 0.706, 0, ""], ["Buttercup", -1.246, -0.554, -0.044, 3.4988, 0.9725, 0, ""], ["Sorrel", -1.961, 0.042, -0.068, 1.4323, 1.0226, 0, ""], ["Tuft", -1.877, -0.878, -0.091, 0.2317, 0.7937, 0, ""], ["Sorrel", 0.233, -1.381, -8e-3, 0.683, 0.5085, 0, ""], ["Specks", -1.417, 1.737, 0.015, 2.7303, 0.8814, 0, ""], ["Tuft", -1.47, 1.479, 5e-3, 5.3002, 0.6224, 0, ""], ["Buttercup", 4.078, 1.307, 0.204, 2.4124, 0.6475, 0, ""], ["Tuft", 3.314, -1.055, 0.07, 3.6501, 0.489, 0, ""], ["Tuft", -2.181, 1.378, 1e-3, 5.275, 0.6276, 0, ""], ["Specks", -4.227, -1.353, 0.034, 0.5766, 0.9475, 0, ""], ["Specks", -3.969, 1.79, -0.034, 3.2692, 0.9666, 0, ""], ["Reed", -5.228, 1.821, -0.084, 3.6873, 0.5971, 0, ""], ["Daisy", -2.98, 2.115, 0.013, 5.7377, 1.0619, 0, ""], ["Reed", -0.564, 0.045, -1e-3, 0.0266, 0.7069, 0, ""], ["Poppy", 2.589, -2.094, 0.017, 1.8708, 0.9064, 0, ""], ["Tuft", 1.374, -1.577, -2e-3, 4.5255, 1.1042, 0, ""], ["Specks", 4.655, -1.13, 0.348, 6.1899, 0.8524, 0, ""], ["Specks", -3.234, -0.738, -0.039, 1.0048, 1.0114, 0, ""], ["Reed", -3.089, -0.298, -0.047, 2.3501, 0.9074, 0, ""], ["Tuft", 1.774, -2.313, -0.055, 6.056, 0.7002, 0, ""], ["Reed", 1.668, 2.143, 0.033, 3.5882, 0.7665, 0, ""], ["Daisy", -2.884, -0.759, -0.051, 1.5702, 0.6736, 0, ""], ["Tuft", -2.334, -0.987, -0.073, 2.872, 0.8264, 0, ""], ["Buttercup", -0.199, 1.591, 0.05, 1.8575, 0.8005, 0, ""], ["Aster", -4.253, -1.941, 0.04, 4.1275, 0.8275, 0, ""], ["Specks", -4.575, -0.278, -0.024, 1.3017, 0.4867, 0, ""], ["Daisy", 2.628, -1.863, 0.013, 3.0888, 0.6741, 0, ""], ["Daisy", 3.637, -1.503, 0.161, 4.9914, 0.7015, 0, ""], ["Tuft", -2.51, -0.222, -0.082, 0.6529, 0.7106, 0, ""], ["Specks", -0.525, -1.091, -0.014, 0.8203, 0.5911, 0, ""], ["Sorrel", -5.203, -2.056, 0.05, 2.7218, 0.5643, 0, ""], ["Reed", 3.177, -2.456, 0.084, 4.9308, 0.8115, 0, ""], ["Sorrel", -1.87, -1.489, -0.075, 2.4328, 0.9471, 0, ""], ["Daisy", -4.961, 0.951, -0.083, 4.4307, 0.6017, 0, ""], ["Buttercup", -2.211, 0.113, -0.075, 3.4706, 0.5029, 0, ""], ["Specks", 3.487, 0.442, 0.072, 6.1992, 1.0407, 0, ""], ["Reed", 4.442, -0.815, 0.324, 0.7295, 0.6373, 0, ""], ["Buttercup", 0.281, -1.9, -0.035, 4.3536, 0.9606, 0, ""], ["Poppy", -3.436, -0.776, -0.035, 5.897, 0.7728, 0, ""], ["Poppy", -4.713, -0.623, 8e-3, 2.8966, 0.5405, 0, ""], ["Sorrel", -2.931, -1.9, -0.095, 0.2012, 0.8493, 0, ""], ["Sorrel", -5.388, 0.455, -0.055, 2.3574, 0.6161, 0, ""], ["Tuft", 2.976, -1.629, 0.038, 1.4162, 0.8102, 0, ""], ["Sorrel", -0.941, 0.437, -3e-3, 0.9128, 0.7359, 0, ""], ["Tuft", 2.799, -1.616, 0.02, 1.2806, 1.0428, 0, ""], ["Poppy", 0.379, 2.269, 0.075, 5.3839, 0.7522, 0, ""], ["Aster", -3.589, 0.256, -0.034, 6.1211, 1.0962, 0, ""], ["Tuft", -1.623, -1.216, -0.085, 0.3927, 0.8431, 0, ""], ["Sorrel", 3.165, 1.414, 0.053, 5.3112, 0.7253, 0, ""], ["Specks", 0.22, 0.791, 2e-3, 3.4922, 0.5, 0, ""], ["Gravel", 1.357, 1.067, 0, 5.3075, 0.3262, 0, ""], ["Specks", 1.652, 0.485, 0, 2.1418, 0.4714, 0, ""], ["Gravel", 2.764, -0.547, 3e-3, 2.6231, 0.4991, 0, ""], ["Specks", 0.298, 1.295, 0.014, 3.5769, 0.5925, 0, ""], ["Gravel", 1.891, 0.606, 0, 0.0157, 0.5738, 0, ""], ["Specks", 1.225, 1.04, 0, 6.1262, 0.3992, 0, ""], ["Gravel", -0.369, -0.384, -3e-3, 4.2944, 0.4165, 0, ""], ["Specks", 2.612, -0.753, 2e-3, 5.23, 0.5545, 0, ""], ["Tuft", 2.572, 1.46, 0.013, 1.2639, 0.3793, 0, ""], ["Tuft", 1.619, 1.316, 1e-3, 0.2761, 0.5755, 0, ""], ["Specks", 1.68, 1.063, 0, 2.0092, 0.4332, 0, ""], ["Specks", 0.362, 1.234, 0.01, 4.9273, 0.4494, 0, ""]] };

// src/isle.js
var { ground, props, title } = atlas_default;
var { sin, cos, abs, hypot, min, max, round, sqrt, PI, floor, atan2, exp } = Math;
var TAU = PI * 2;
var clamp = (x, a, b) => Math.max(a, Math.min(x, b));
var mix = (a, b, t) => a + (b - a) * t;
var dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
var angle = (a, b) => atan2(b.x - a.x, b.z - a.z);
var turn = (a, b) => atan2(sin(b - a), cos(b - a));
function earth(x, z) {
  const g = ground;
  x = (x - g.x) / g.d;
  z = (z - g.z) / g.d;
  if (x < 0 || z < 0 || x >= g.w - 1 || z >= g.h - 1) return -0.5;
  const n = floor(x) + floor(z) * g.w, m = n + g.w;
  const a = x - floor(x), b = z - floor(z);
  return mix(mix(g.y[n], g.y[n + 1], a), mix(g.y[m], g.y[m + 1], a), b) * 1e-3;
}
var onBridge = (x, z) => abs(x) < 1.139 && z >= -21.514 && z <= -12.86;
var onPier = (x, z) => abs(x + 1) < 1.269 && z > 17.543 && z < 23.542;
function castSpot(p) {
  const side = p.x < -1 ? -1 : 1;
  if (p.z < 19.76) return { x: -1 + side * 2.574, z: min(19.041, p.z + 0.472) };
  return { x: p.x + side * 0.879, z: max(24.119, p.z + 1.736) };
}
var items = props.flatMap(([name, x, z, y, yaw, scale, r, kind], id) => r || kind ? [{ id, name, x, z, y, yaw, scale, r, kind }] : []);
var named = Object.fromEntries(items.filter((t) => ["guide", "bridge", "beacon", "pier"].includes(t.kind)).map((t) => [t.kind, t]));
var names = ["\u67DA\u5B50", "\u592A\u5983"];

// src/rules.js
var words = { wood: "\u6728\u6750", stone: "\u77F3\u6599", food: "\u98DF\u7269", crystal: "\u6708\u6676" };
var plans = [
  { id: "Hearth", label: "\u8425\u706B", desc: "\u591C\u91CC\u53D6\u6696\uFF0C\u716E\u70ED\u6C64", cost: { wood: 4, stone: 3 }, r: 0.81 },
  { id: "Tent", label: "\u5E10\u7BF7", desc: "\u4F11\u606F\u56DE\u8840\uFF0C\u8BBE\u7F6E\u5F52\u5BBF", cost: { wood: 6, stone: 2 }, r: 1.34 },
  { id: "Plot", label: "\u83DC\u5703", desc: "\u6BCF 45 \u79D2\u957F\u51FA\u80E1\u841D\u535C", cost: { wood: 3, stone: 1 }, r: 1.04 },
  { id: "Lamp", label: "\u98CE\u706F", desc: "\u7167\u4EAE\u8425\u5730\u548C\u5F52\u9014", cost: { wood: 2, crystal: 1 }, r: 0.41 },
  { id: "Fence", label: "\u6728\u6805\u680F", desc: "\u56F4\u51FA\u81EA\u5DF1\u7684\u5C0F\u9662", cost: { wood: 1 }, r: 0.87 },
  { id: "Cottage", label: "\u98CE\u94C3\u5C0F\u5C4B", desc: "\u5728\u5BB6\u4E2D\u6062\u590D\u751F\u547D\u4E0E\u6E29\u5EA6", cost: { wood: 12, stone: 8, crystal: 2 }, r: 2.147 }
];
var BRIDGE = { wood: 8, stone: 5 };
var LIGHT = { crystal: 4, wood: 3 };
var gather = {
  tree: { time: 1.08, yield: { wood: 4 }, verb: "\u91C7\u6728", label: "\u6811\u6728", rest: 108 },
  rock: { time: 1.16, yield: { stone: 3 }, verb: "\u91C7\u77F3", label: "\u5CA9\u77F3", rest: 89 },
  berry: { time: 0.576, yield: { food: 3 }, verb: "\u6458\u6D46\u679C", label: "\u6D46\u679C", rest: 54 },
  quartz: { time: 1.48, yield: { crystal: 2, stone: 1 }, verb: "\u91C7\u6708\u6676", label: "\u6708\u6676\u77FF", rest: 142 }
};
var missing = (s, c) => Object.keys(c).filter((k) => s.bag[k] < c[k]);
var shortfall = (s, c) => missing(s, c).map((k) => words[k] + " \xD7" + (c[k] - s.bag[k])).join("\u3001");
var afford = (s, c) => !missing(s, c).length;
var DAY = 312;
function clock(s) {
  const total = s.time * 24 / DAY + 9;
  const hour = total % 24, night = hour >= 19 || hour < 6.45;
  const day = floor(total / 24) + 1;
  return { hour, day, night, text: [floor(hour), floor(hour % 1 * 60)].map((i) => String(i).padStart(2, "0")).join(":") };
}
var player = (i) => ({
  i,
  x: i ? 1.254 : -1.313,
  z: i ? 4.12 : 4.597,
  a: i ? -0.272 : 0.274,
  moving: 0,
  run: false,
  hp: 100,
  food: 88,
  heat: 100,
  jump: 0,
  vy: 0,
  down: 0,
  work: "",
  progress: 0,
  target: "",
  wait: 0,
  notice: 0,
  ping: 0,
  call: 0,
  rest: 0,
  starve: false,
  chill: false,
  hot: 0
});
function newWorld(mode = "solo") {
  return {
    version: 3,
    mode,
    lead: 0,
    players: mode === "solo" ? [{ ...player(0), x: -0.876, z: 4.577 }, { ...player(1), x: 0.935, z: 4.38 }] : [{ ...player(0), x: -3.154, z: 3.445 }, { ...player(1), x: 2.441, z: 4.13 }],
    bag: { wood: 0, stone: 0, food: 2, crystal: 0 },
    gone: {},
    builds: [],
    nextId: 1,
    bridge: false,
    won: false,
    winTime: 0,
    time: 0,
    camp: { fire: false, home: false },
    serial: 0,
    events: [],
    counts: { picked: 0, built: 0, fished: 0, revived: 0 },
    guide: 0
  };
}
var emptyPad = () => ({ x: 0, z: 0, hold: false, remove: false, run: false, actions: [], preview: null });
function prepareInput(d = {}) {
  const safe = (v) => Number.isFinite(v) ? clamp(v, -1, 1) : 0;
  const actions = [];
  if (Array.isArray(d?.actions)) {
    for (const a of d.actions.slice(0, 5)) {
      if (!a || !["eat", "jump", "place", "ping", "switch", "rescue", "wave"].includes(a.type)) continue;
      actions.push({ type: a.type, slot: Number.isInteger(a.slot) && plans[a.slot] ? a.slot : 0, rot: Number.isInteger(a.rot) ? a.rot & 3 : 0 });
    }
  }
  const draft = d?.preview;
  const preview = Number.isInteger(draft?.slot) && plans[draft.slot] ? { type: "place", slot: draft.slot, rot: Number.isInteger(draft.rot) ? draft.rot & 3 : 0 } : null;
  return { x: safe(d?.x), z: safe(d?.z), hold: !!d?.hold, remove: !!d?.remove, run: !!d?.run, actions, preview };
}
function post(s, p, type, text, pos = p, more = {}) {
  const e = { id: ++s.serial, i: p.i, type, text, t: s.time, x: pos.x, z: pos.z, ...more };
  s.events.push(e);
  if (s.events.length > 12) s.events.shift();
}
function tip(s, p, text) {
  if (p.notice <= s.time) {
    post(s, p, "notice", text);
    p.notice = s.time + 1.42;
  }
}
function reward(s, v, k = 1) {
  for (const [n, nr] of Object.entries(v)) s.bag[n] = min(999, s.bag[n] + nr * k);
}
function restore(s, p, qty, hunger, heat) {
  p.hp = min(100, p.hp + qty);
  p.food = min(100, p.food + hunger);
  p.heat = min(100, p.heat + heat);
}
function projected(s, p, slot, rot) {
  const plan = plans[slot];
  const length = plan.r + 1.19;
  const x = round((p.x + sin(p.a) * length) * 4) / 4;
  const z = round((p.z + cos(p.a) * length) * 4) / 4;
  const y = earth(x, z);
  const result = { x, z, y, yaw: rot * PI / 2, name: plan.id, r: plan.r };
  result.error = siteError(s, result) || (!afford(s, plan.cost) ? "\u8FD8\u5DEE" + shortfall(s, plan.cost) : "");
  return result;
}
function siteError(s, b) {
  if (s.builds.length >= 52) return "\u8425\u5730\u5DF2\u6EE1\uFF0C\u53EF\u4EE5\u5148\u62C6\u9664\u65E7\u5EFA\u7B51";
  if (b.y < 0.203 || onPier(b.x, b.z) || onBridge(b.x, b.z)) return "\u79BB\u6C34\u9762\u592A\u8FD1\u4E86";
  for (let i = 0; i < 10; i++) {
    const a = TAU * i / 10;
    const y = earth(b.x + sin(a) * b.r, b.z + cos(a) * b.r);
    if (y < 0.155 || abs(y - b.y) > 0.304) return "\u6362\u4E00\u7247\u5E73\u5730\u8BD5\u8BD5";
  }
  if (s.players.some((p) => dist(b, p) < b.r + 0.366)) return "\u8BF7\u628A\u4F4D\u7F6E\u8BA9\u51FA\u6765";
  if (s.builds.some((o) => dist(b, o) < b.r + o.r + 0.083)) return "\u548C\u5176\u4ED6\u5EFA\u7B51\u592A\u8FD1\u4E86";
  for (const t of items) {
    if (s.gone[t.id]) continue;
    if (dist(b, t) < b.r + max(t.r, t.kind === "bridge" ? 1.824 : 0.184) + 0.178) return "\u9644\u8FD1\u6709\u6811\u6728\u3001\u77F3\u5757\u6216\u5EFA\u7B51";
  }
  if (abs(b.x) < 2.312 + b.r && b.z < -10.857 && b.z > -24.7) return "\u8BF7\u7559\u51FA\u8FC7\u6865\u7684\u8DEF";
  return "";
}
function walkable(s, x, z, body = 0.303, skip = null) {
  if (onPier(x, z)) return true;
  if (s.bridge && onBridge(x, z)) return true;
  if (earth(x, z) < 0.127) return false;
  if (!s.bridge && abs(x) < 1.47 && z < -13.297 && z > -20.04) return false;
  for (const t of items) {
    if (!t.r || t === skip || abs(t.x - x) > t.r + body) continue;
    const radius = t.r + body;
    if ((t.x - x) ** 2 + (t.z - z) ** 2 < radius * radius && (!s.gone[t.id] || t.kind === "tree" && hypot(t.x - x, t.z - z) < body + 0.193)) return false;
  }
  for (const b of s.builds) {
    if (b === skip) continue;
    if (b.name === "Fence") {
      const dx = abs(x - b.x), dz = abs(z - b.z);
      if (abs(sin(b.yaw)) > 0.5 ? dx < 0.11 + body && dz < 0.91 + body : dz < 0.11 + body && dx < 0.91 + body) return false;
    } else if (hypot(b.x - x, b.z - z) < b.r + body - 0.059) return false;
  }
  return true;
}
function move(s, p, control, dt) {
  let x = control.x, z = control.z;
  const len = hypot(x, z);
  p.run = control.run && p.food > 8 && len > 0.11;
  if (len < 0.105) {
    p.moving = 0;
    return;
  }
  p.a = Math.atan2(x, z);
  x /= len;
  z /= len;
  const pace = p.run ? 5.874 : p.food < 3 ? 2.598 : 3.845;
  const d = pace * dt * min(1, len);
  const prevX = p.x, prevZ = p.z;
  if (walkable(s, p.x + x * d, p.z + z * d)) {
    p.x += x * d;
    p.z += z * d;
  } else {
    if (abs(x * d) > 1e-4 && walkable(s, p.x + x * d, p.z)) p.x += x * d;
    if (abs(z * d) > 1e-4 && walkable(s, p.x, p.z + z * d)) p.z += z * d;
    if (p.x === prevX && p.z === prevZ) for (const a of [0.587, -0.587, 0.994, -0.994, 1.304, -1.304]) {
      const nx = p.x + sin(p.a + a) * d * 0.774, nz = p.z + cos(p.a + a) * d * 0.774;
      if (walkable(s, nx, nz)) {
        p.x = nx;
        p.z = nz;
        break;
      }
    }
  }
  p.moving = min(1, hypot(p.x - prevX, p.z - prevZ) / (dt * 3.21));
}
function resetWork(p) {
  p.work = "";
  p.progress = 0;
  p.target = "";
}
function dispatch(s, p, cmd) {
  if (cmd.type === "rescue") {
    if (p.down > 0) return;
    locate(s, p);
    post(s, p, "wave", "\u56DE\u5230\u4E86\u8425\u5730");
    return;
  }
  if (cmd.type === "switch" && s.mode === "solo") {
    if (!s.players[1 - s.lead].down) {
      s.lead = 1 - s.lead;
      resetWork(p);
      post(s, s.players[s.lead], "wave", "\u6362 " + names[s.lead] + " \u5E26\u8DEF");
    }
    return;
  }
  if (p.down > 0) return;
  if (cmd.type === "eat") {
    if (!s.bag.food) {
      tip(s, p, "\u627E\u7EA2\u8393\u4E1B\uFF0C\u6216\u53BB\u5357\u5CB8\u9493\u9C7C");
      return;
    }
    if (p.food > 96 && p.hp > 96) {
      tip(s, p, "\u5DF2\u7ECF\u5403\u9971\u5566");
      return;
    }
    s.bag.food--;
    restore(s, p, 12, 32, 3);
    post(s, p, "eat", "\u9971\u8179 +32");
  } else if (cmd.type === "jump") {
    if (p.jump === 0) {
      p.vy = 4.672;
      p.jump = 2e-3;
      resetWork(p);
      post(s, p, "jump", "");
    }
  } else if (cmd.type === "ping" || cmd.type === "wave") {
    if (p.call > s.time) return;
    p.call = s.time + 1.12;
    p.ping = s.time + 5.87;
    post(s, p, "wave", names[p.i] + " \u6B63\u5728\u62DB\u624B");
  } else if (cmd.type === "place") {
    const plan = plans[cmd.slot];
    const b = projected(s, p, cmd.slot, cmd.rot);
    if (b.error) {
      tip(s, p, b.error);
      return;
    }
    delete b.error;
    reward(s, plan.cost, -1);
    b.id = "b" + s.nextId++;
    b.slot = cmd.slot;
    b.at = s.time;
    if (b.name === "Hearth") {
      b.until = s.time + 186;
      s.camp.fire = true;
    }
    if (b.name === "Plot") b.until = s.time + 45;
    if (["Tent", "Cottage"].includes(b.name)) s.camp.home = true;
    s.builds.push(b);
    s.counts.built++;
    post(s, p, "place", "\u5EFA\u597D\u4E86" + plan.label, b, { bid: b.id });
    p.wait = s.time + 0.24;
    resetWork(p);
  }
}
var within = (p, t) => dist(p, t) - t.r;
function details(s, p, t, remove) {
  if (t.kind && gather[t.kind]) {
    const spec = gather[t.kind];
    return { type: t.kind, verb: spec.verb, duration: spec.time, loot: spec.yield };
  }
  if (t.kind === "guide") return { type: "guide", verb: "\u67E5\u770B\u6D77\u5C9B\u5730\u56FE", duration: 0.28 };
  if (t.kind === "bridge") {
    if (s.bridge) return null;
    const lock = !s.camp.fire || !s.camp.home;
    return { type: "bridge", verb: "\u4FEE\u590D\u6728\u6865", duration: 2.127, cost: BRIDGE, error: lock ? "\u5148\u5EFA\u597D\u8425\u706B\u548C\u4F4F\u5904" : null };
  }
  if (t.kind === "beacon") {
    if (s.won) return { type: "signal", verb: "\u6572\u54CD\u98CE\u94C3", duration: 0.754 };
    return { type: "beacon", verb: "\u70B9\u4EAE\u706F\u5854", duration: 2.012, cost: LIGHT };
  }
  if (t.kind === "pier") return { type: "fish", verb: "\u6D77\u9493", duration: 2.568, loot: { food: 3 } };
  if (t.slot === void 0) return null;
  if (remove) return { type: "remove", verb: "\u62C6\u9664" + plans[t.slot].label, duration: 1.19 };
  if (t.name === "Tent" || t.name === "Cottage") {
    return { type: "rest", verb: "\u4F11\u606F\u56DE\u8840", duration: 1.264, error: p.hp > 98 && p.heat > 92 ? "\u7CBE\u795E\u5F88\u597D\uFF0C\u53BB\u63A2\u9669\u5427" : null };
  }
  if (t.name === "Plot") {
    const left = t.until - s.time;
    return { type: "garden", verb: left > 0 ? "\u80E1\u841D\u535C \xB7 " + Math.ceil(left) + " \u79D2" : "\u6536\u83B7\u80E1\u841D\u535C", duration: 0.644, loot: { food: 5 }, error: left > 0 ? "\u518D\u6652\u4E00\u4F1A\u513F\u592A\u9633" : null };
  }
  if (t.name === "Hearth") {
    if (t.until - s.time < 31) return { type: "fuel", verb: "\u6DFB\u67F4\u7EED\u706B", duration: 0.62, cost: { wood: 1 } };
    return { type: "meal", verb: "\u716E\u4E00\u7897\u70ED\u6C64", duration: 0.928, cost: { food: 1 }, error: p.hp >= 99 && p.food >= 96 && p.heat >= 96 ? "\u5DF2\u7ECF\u6696\u6696\u9971\u9971\u5566" : null };
  }
  return null;
}
function target(s, p, remove = false) {
  if (p.down > 0) return null;
  const friend = s.players[1 - p.i];
  if (!remove && friend.down > 0 && dist(p, friend) < 2.2) {
    return { id: "help" + friend.i, obj: friend, type: "revive", verb: "\u6276\u8D77" + names[friend.i], duration: 1.172 };
  }
  if (!remove && onPier(p.x, p.z) && p.z > 18.1) {
    const t = named.pier;
    return { ...details(s, p, t), obj: t, id: "dock" };
  }
  let best = 999, answer = null;
  function consider(t) {
    if (t.kind === "pier" || s.gone[t.id] || abs(t.x - p.x) > 4.6) return;
    const d = within(p, t);
    if (d > (["bridge", "beacon"].includes(t.kind) ? 2.35 : 1.636)) return;
    const facing = 1 - cos(turn(p.a, angle(p, t)));
    const rank = d + 0.489 * facing - (p.target === (remove ? "x:" : "a:") + t.id ? 1.35 : 0);
    if (rank >= best) return;
    const info = details(s, p, t, remove);
    if (!info) return;
    best = rank;
    const error = info.error || (info.cost && !afford(s, info.cost) ? "\u8FD8\u5DEE" + shortfall(s, info.cost) : "");
    answer = { ...info, error, id: (remove ? "x:" : "a:") + t.id, obj: t };
  }
  if (!remove) for (const t of items) consider(t);
  for (const b of s.builds) consider(b);
  return answer;
}
function locate(s, p) {
  const home = [...s.builds].reverse().find((b) => b.name === "Tent" || b.name === "Cottage");
  const x = home?.x ?? 0, z = home?.z ?? 4.33;
  let found = false;
  for (let k = 0; k < 18 && !found; k++) for (let j = 0; j < 12; j++) {
    const d = (home?.r || 0) + 1.198 + k * 0.509;
    const a = j * PI / 6 + (p.i ? 1 : -1) * 0.647;
    if (!walkable(s, x + sin(a) * d, z + cos(a) * d)) continue;
    p.x = x + sin(a) * d;
    p.z = z + cos(a) * d;
    found = true;
    break;
  }
  p.a = 0;
  p.jump = p.vy = 0;
  p.moving = 0;
  p.run = false;
  p.ping = 0;
  resetWork(p);
}
function survive(s, p, dt, night, auto) {
  if (p.down > 0) {
    p.down = max(0, p.down - dt);
    if (p.down === 0) {
      p.food = 56;
      p.heat = 76;
      p.hp = 72;
      locate(s, p);
      post(s, p, "revive", "\u5DF2\u5728\u8425\u5730\u9192\u6765");
    }
    return;
  }
  let warm = false, safe = false;
  for (const b of s.builds) {
    const d = dist(b, p);
    if (b.name === "Hearth" && b.until > s.time && d < 4.38 || b.name === "Cottage" && d < 4.858) warm = true;
    if (b.name === "Tent" && d < 2.743 || b.name === "Cottage" && d < 4.858) safe = true;
  }
  p.hot = warm ? 2 : safe ? 1 : 0;
  const exertion = p.run ? 0.223 : p.moving ? 0.038 : p.work ? 0.086 : 0;
  p.food = max(0, p.food - dt * (0.224 + exertion) * (auto ? 0.434 : 1));
  p.heat = clamp(p.heat + dt * (warm ? 9.18 : safe ? 4.64 : night ? -0.994 : 2.69), 0, 100);
  if (!auto && p.food < 23 && !p.starve) {
    post(s, p, "danger", "\u997F\u4E86\uFF0C\u5403\u70B9\u4E1C\u897F\u5427");
    p.starve = true;
  }
  if (p.food > 28) p.starve = false;
  if (!auto && p.heat < 38 && !p.chill) {
    post(s, p, "danger", "\u5FEB\u56DE\u8425\u706B\u65C1\u53D6\u6696");
    p.chill = true;
  }
  if (p.heat > 44) p.chill = false;
  const harm = (p.food <= 0 ? 1.323 : 0) + (p.heat < 27 ? 1.684 : 0);
  p.hp = clamp(p.hp + dt * (harm ? -harm : safe ? 2.449 : warm ? 0.917 : p.food > 74 ? 0.189 : 0), 0, 100);
  if (!p.hp) {
    p.down = 14.999;
    p.moving = 0;
    p.vy = p.jump = 0;
    p.run = false;
    resetWork(p);
    post(s, p, "danger", names[p.i] + " \u9700\u8981\u5E2E\u52A9\uFF01\u9760\u8FD1\u540E\u957F\u6309\u4E92\u52A8");
  }
}
function aiPad(s, dt) {
  const i = 1 - s.lead, ai = s.players[i], lead = s.players[s.lead];
  const d = dist(ai, lead);
  if (ai.down > 0) return emptyPad();
  if (lead.down && d <= 2.03) return { ...emptyPad(), hold: true };
  if (ai.food < 12 && s.bag.food > 1) dispatch(s, ai, { type: "eat" });
  const stop = lead.down ? 1.16 : 1.846;
  if (d < stop) {
    ai.stuck = 0;
    if (d > 0.49 && lead.moving) ai.a = lead.a;
    return emptyPad();
  }
  if (!ai.moving && d > 2.324) ai.stuck = (ai.stuck || 0) + dt;
  else ai.stuck = 0;
  if (d > 6.182 || ai.stuck > 1.3) {
    for (let j = 0; j < 13; j++) {
      const a2 = lead.a + PI + j * 0.497, x = lead.x + sin(a2) * 1.431, z = lead.z + cos(a2) * 1.431;
      if (walkable(s, x, z)) {
        ai.x = x;
        ai.z = z;
        ai.a = lead.a;
        ai.stuck = 0;
        return emptyPad();
      }
    }
  }
  const a = angle(ai, lead);
  return { ...emptyPad(), x: sin(a), z: cos(a), run: d > 3.153 || lead.run };
}
function finish(s, p, task) {
  const { type, obj: t, loot, cost } = task;
  if (cost && !afford(s, cost)) {
    tip(s, p, "\u8FD8\u5DEE" + shortfall(s, cost));
    return false;
  }
  if (gather[type] && s.gone[t.id]) return false;
  if (t.slot !== void 0 && !s.builds.includes(t)) return false;
  if (type === "garden" && t.until > s.time || type === "fuel" && t.until > s.time + 31 || type === "bridge" && s.bridge || type === "beacon" && s.won) return false;
  if (cost) reward(s, cost, -1);
  if (loot) {
    const got = { ...loot };
    if (type === "tree" && t.name === "Orchard") got.food = 1;
    reward(s, got);
    if (type === "fish") s.counts.fished++;
    if (gather[type]) {
      s.gone[t.id] = s.time + gather[type].rest;
      s.counts.picked++;
    }
    if (type === "garden") t.until = s.time + 45;
    post(s, p, "loot", type === "fish" ? "\u9493\u5230\u4E86\u94F6\u9CCD\u9C7C" : "", type === "fish" ? p : t, { loot: got, fish: type === "fish" });
  } else if (type === "remove") {
    const plan = plans[t.slot];
    reward(s, plan.cost);
    s.builds = s.builds.filter((o) => o !== t);
    if (!s.bridge) {
      s.camp.fire = s.builds.some((b) => b.name === "Hearth");
      s.camp.home = s.builds.some((b) => b.name === "Tent" || b.name === "Cottage");
    }
    post(s, p, "remove", "\u62C6\u9664\u5B8C\u6210\uFF0C\u5DF2\u8FD4\u8FD8\u6750\u6599", t);
  } else if (type === "bridge") {
    s.bridge = true;
    post(s, p, "bridge", "\u6728\u6865\u4FEE\u597D\u4E86\uFF01\u6CBF\u6865\u53BB\u706F\u5854", t);
  } else if (type === "beacon") {
    s.won = true;
    s.winTime = s.time;
    post(s, p, "victory", "\u98CE\u94C3\u91CD\u54CD\uFF0C\u706F\u5854\u4EAE\u4E86", t);
  } else if (type === "signal") {
    post(s, p, "chime", "\u6D77\u98CE\u9001\u6765\u4E00\u58F0\u94C3\u54CD", t);
  } else if (type === "guide") {
    post(s, p, "guide", "");
  } else if (type === "revive") {
    if (t.down <= 0) return false;
    t.down = 0;
    restore(s, t, 64, 43, 62);
    s.counts.revived++;
    post(s, t, "revive", names[p.i] + " \u6276\u8D77\u4E86" + names[t.i]);
  } else if (type === "meal") {
    restore(s, p, 34, 58, 42);
    post(s, p, "eat", "\u70ED\u6C64 \xB7 \u9971\u8179 +58");
  } else if (type === "fuel") {
    t.until = max(s.time, t.until) + 134;
    post(s, p, "fuel", "\u6DFB\u67F4 \xB7 \u706B\u5149\u66F4\u65FA\u4E86", t);
  } else if (type === "rest") {
    restore(s, p, 72, 0, 96);
    post(s, p, "rest", "\u597D\u597D\u4F11\u606F\u4E86\u4E00\u4F1A\u513F");
  }
  return true;
}
function canWork(p, c) {
  return !p.down && p.jump <= 0 && (c.hold || c.remove) && !p.latch;
}
function step(s, pads, dt) {
  const wasNight = clock(s).night;
  s.time += dt;
  if (s.won && s.time - s.winTime < 7.25) {
    for (const p of s.players) {
      p.moving = 0;
      p.run = false;
      p.vy = p.jump = 0;
      resetWork(p);
      p.a = p.i ? -0.232 : 0.243;
    }
    return;
  }
  const now = clock(s);
  if (wasNight !== now.night) post(s, s.players[s.lead], "phase", now.night ? "\u591C\u5E55\u964D\u4E34 \xB7 \u5230\u8425\u706B\u65C1\u53D6\u6696" : "\u5929\u4EAE\u5566 \xB7 \u65B0\u7684\u4E00\u5929");
  for (const id in s.gone) {
    if (s.gone[id] > s.time) continue;
    const [, x, z, , , , r] = props[id];
    if (s.players.some((p) => hypot(p.x - x, p.z - z) < r + 0.481) || s.builds.some((b) => hypot(b.x - x, b.z - z) < b.r + r + 0.178)) s.gone[id] = s.time + 2;
    else delete s.gone[id];
  }
  const controls = [pads[0] || emptyPad(), pads[1] || emptyPad()];
  if (s.mode === "solo") controls[1 - s.lead] = aiPad(s, dt);
  for (let i = 0; i < 2; i++) {
    const p = s.players[i], c = controls[i];
    if (!c.hold && !c.remove) p.latch = false;
    survive(s, p, dt, now.night, s.mode === "solo" && i !== s.lead);
    p.preview = !p.down && p.wait <= s.time ? c.preview || null : null;
    if (p.down > 0) continue;
    if (!c.hold && !c.remove || !p.work) move(s, p, c, dt);
    else {
      p.moving = 0;
      p.run = false;
    }
    if (p.jump > 0) {
      p.vy -= dt * 13.4;
      p.jump = max(0, p.jump + p.vy * dt);
      if (!p.jump) p.vy = 0;
    }
    for (const cmd of c.actions || []) dispatch(s, p, cmd);
    if (p.wait > s.time) p.preview = null;
  }
  const tasks = s.players.map((p, i) => canWork(p, controls[i]) && p.wait <= s.time ? target(s, p, controls[i].remove) : null);
  const both = tasks[0] && tasks[0].id === tasks[1]?.id;
  for (let i = 0; i < 2; i++) {
    const task = tasks[i], p = s.players[i];
    if (!task) {
      resetWork(p);
      continue;
    }
    if (task.error) {
      tip(s, p, task.error);
      resetWork(p);
      continue;
    }
    if (p.target !== task.id) {
      p.progress = 0;
      p.target = task.id;
    }
    p.work = task.type;
    p.a = angle(p, task.type === "fish" ? castSpot(p) : task.obj);
    p.moving = 0;
    if (task.type === "beacon" && !both && s.mode !== "solo") {
      p.progress = 0;
      tip(s, p, "\u7B49\u4F19\u4F34\u4E5F\u5728\u706F\u5854\u524D\u957F\u6309\u4E92\u52A8");
      continue;
    }
    const assist = both && (gather[task.type] || task.type === "bridge");
    p.progress += dt * (assist ? 1.72 : 1) / task.duration;
    if (p.progress >= 1) {
      const success = finish(s, p, task);
      p.wait = s.time + 0.192;
      p.latch = true;
      resetWork(p);
      if (success && both && (assist || ["beacon", "garden", "remove", "fuel", "signal"].includes(task.type))) {
        const friend = s.players[1 - i];
        friend.latch = true;
        resetWork(friend);
        tasks[1 - i] = null;
      }
    }
  }
}

// src/server.js
var lan = process.argv.includes("--lan");
var openBrowser = process.argv.includes("--open");
var base = typeof __dirname === "string" ? __dirname : import_node_path.default.resolve("..");
var port = Number(process.env.PORT || 4177);
var bind = lan ? "0.0.0.0" : "127.0.0.1";
var netAddrs = () => Object.values(import_node_os.default.networkInterfaces()).flat().filter((a) => !a.internal && a.family === "IPv4" && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)).sort((a, b) => Number(!a.address.startsWith("192.168.")) - Number(!b.address.startsWith("192.168."))).map((a) => "http://" + a.address + ":" + server.address().port);
var page = import_node_fs.default.readFileSync(import_node_path.default.join(base, "index.html"));
var compressed = (0, import_node_zlib.gzipSync)(page, { level: 2 });
var server = import_node_http.default.createServer((req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  const uri = req.url.split("?")[0];
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405);
    res.end();
    return;
  }
  const local = req.socket.remoteAddress === "127.0.0.1";
  if (uri === "/host.json") {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ local, lan, urls: local && lan ? netAddrs() : [], protocol: 3 }));
    return;
  }
  if (uri === "/favicon.ico") {
    res.writeHead(204);
    res.end();
    return;
  }
  if (uri !== "/" && uri !== "/index.html") {
    res.writeHead(404);
    res.end("404");
    return;
  }
  const gz = /\bgzip\b/.test(req.headers["accept-encoding"] || "");
  const payload = gz ? compressed : page;
  if (gz) res.setHeader("Content-Encoding", "gzip");
  res.setHeader("Vary", "Accept-Encoding");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Content-Length", payload.length);
  res.end(req.method === "HEAD" ? void 0 : payload);
});
var MAX_ROOMS = 48;
var rooms = /* @__PURE__ */ new Map();
var alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function freshCode() {
  let code;
  do
    code = Array.from({ length: 5 }, () => alphabet[(0, import_node_crypto.randomInt)(alphabet.length)]).join("");
  while (rooms.has(code));
  return code;
}
var sockets = new import_websocket_server.default({ noServer: true, perMessageDeflate: false, maxPayload: 3072, clientTracking: true });
server.on("upgrade", (req, sock, head) => {
  const origin = req.headers.origin;
  if (req.url !== "/coast" || sockets.clients.size > 141 || origin && origin !== "http://" + req.headers.host && origin !== "https://" + req.headers.host) {
    sock.destroy();
    return;
  }
  sockets.handleUpgrade(req, sock, head, (client) => sockets.emit("connection", client, req));
});
var send = (w, data) => {
  if (w && w.readyState === import_websocket.default.OPEN && w.bufferedAmount < 192 * 1024) w.send(typeof data === "string" ? data : JSON.stringify(data));
};
var broadcast = (r, data) => {
  const json = JSON.stringify(data);
  for (const w of r.seats) send(w, json);
};
function status(r) {
  const paired = !!(r.seats[0] && r.seats[1]);
  r.live = paired && !r.pauses.some(Boolean);
  if (!r.live) r.input = [emptyPad(), emptyPad()];
  if (paired) r.started = true;
  broadcast(r, { cmd: "status", paired, live: r.live, started: r.started, pauses: r.pauses, occupied: r.seats.map(Boolean), state: r.state });
}
function quit(ws, voluntary) {
  const r = ws.room;
  if (!r) return;
  const i = ws.seat;
  ws.room = null;
  if (r.seats[i] !== ws) return;
  r.seats[i] = null;
  r.pauses[i] = false;
  r.input[i] = emptyPad();
  r.lastSeen = Date.now();
  r.reserve[i] = voluntary ? 0 : Date.now() + 75e3;
  if (voluntary) r.keys[i] = "";
  status(r);
  if (!r.seats.some(Boolean) && !r.keys.some(Boolean)) rooms.delete(r.code);
}
var reject = (ws, text) => send(ws, { cmd: "error", text });
function enter(ws, msg) {
  let r, i;
  if (msg.cmd === "create") {
    if (rooms.size >= MAX_ROOMS) return reject(ws, "\u6D77\u5C9B\u6682\u65F6\u4F4F\u6EE1\u4E86\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5");
    r = { code: freshCode(), state: newWorld("online"), input: [emptyPad(), emptyPad()], seats: [null, null], keys: ["", ""], reserve: [0, 0], lastSeen: Date.now(), started: false, live: false, pauses: [false, false] };
    rooms.set(r.code, r);
    i = msg.slot === 1 ? 1 : 0;
  } else {
    r = rooms.get(String(msg.code || "").toUpperCase());
    if (!r) return reject(ws, "\u6CA1\u6709\u627E\u5230\u623F\u95F4\uFF0C\u8BF7\u786E\u8BA4\u4E24\u4EBA\u6253\u5F00\u7684\u662F\u540C\u4E00\u4E2A\u4E3B\u673A\u5730\u5740");
    i = msg.key ? r.keys.indexOf(msg.key) : -1;
    if (i >= 0 && r.seats[i]) {
      const old = r.seats[i];
      old.room = null;
      old.close(4009, "replaced");
    }
    if (i < 0) i = r.seats.findIndex((z, id) => !z && Date.now() >= r.reserve[id]);
    if (i < 0) return reject(ws, r.seats.every(Boolean) ? "\u8FD9\u5EA7\u5C9B\u5DF2\u7ECF\u6709\u4E24\u4F4D\u5C9B\u6C11\u4E86" : "\u6B63\u5728\u7B49\u5F85\u539F\u6765\u7684\u4F19\u4F34\u91CD\u8FDE\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5");
  }
  ws.room = r;
  ws.seat = i;
  r.seats[i] = ws;
  r.reserve[i] = 0;
  r.keys[i] = (0, import_node_crypto.randomBytes)(20).toString("hex");
  r.input[i] = emptyPad();
  ws.lastInput = Date.now();
  ws.ack = 0;
  send(ws, { cmd: "welcome", slot: i, key: r.keys[i], code: r.code });
  status(r);
}
sockets.on("connection", (ws) => {
  ws.isAlive = true;
  ws.on("pong", () => {
    ws.isAlive = true;
  });
  ws.on("close", () => quit(ws, false));
  ws.on("error", () => quit(ws, false));
  let next = 0, count = 0;
  ws.on("message", (buf, isBinary) => {
    const now = Date.now();
    if (now > next) {
      next = now + 1e3;
      count = 0;
    }
    if (isBinary || ++count > 105) {
      ws.close(4001);
      return;
    }
    let msg;
    try {
      msg = JSON.parse(buf.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg !== "object" || Array.isArray(msg)) return;
    if (msg.cmd === "ping") {
      send(ws, { cmd: "pong", when: Number(msg.when) });
      return;
    }
    const r = ws.room, i = ws.seat;
    if (!r) {
      if (msg.cmd === "create" || msg.cmd === "join") enter(ws, msg);
      return;
    }
    if (msg.cmd === "leave") {
      quit(ws, true);
      ws.close();
      return;
    }
    if (msg.cmd === "pause") {
      r.pauses[i] = !!msg.value;
      status(r);
      return;
    }
    if (!r.live || msg.cmd !== "pad") return;
    const pad = prepareInput(msg);
    pad.actions = r.input[i].actions.concat(pad.actions).slice(0, 8);
    r.input[i] = pad;
    ws.ack = Number.isSafeInteger(msg.seq) ? msg.seq : 0;
    ws.lastInput = now;
  });
});
var tick = 0;
var rate = 30;
setInterval(() => {
  const now = Date.now();
  tick++;
  for (const r of rooms.values()) {
    if (!r.seats.some(Boolean) && now - r.lastSeen > 10 * 60 * 1e3) {
      rooms.delete(r.code);
      continue;
    }
    if (!r.live) continue;
    for (let j = 0; j < 2; j++) if (now - r.seats[j].lastInput > 465) r.input[j] = emptyPad();
    step(r.state, r.input, 1 / rate);
    r.input[0].actions = [];
    r.input[1].actions = [];
    if (tick % 2 === 0) broadcast(r, { cmd: "state", ack: r.seats.map((w) => w.ack), state: r.state });
  }
}, 1e3 / rate);
setInterval(() => {
  for (const w of sockets.clients) {
    if (!w.isAlive) w.terminate();
    else {
      w.isAlive = false;
      w.ping();
    }
  }
}, 15e3);
var attempt = 0;
server.on("error", (e) => {
  if (e.code === "EADDRINUSE" && !process.env.PORT && attempt < 9) {
    server.listen(port + ++attempt, bind);
    return;
  }
  console.error("\u542F\u52A8\u5931\u8D25", e.message);
  process.exit(1);
});
server.listen(port, bind, () => {
  const here = "http://127.0.0.1:" + server.address().port;
  console.log("\n  \u98CE\u94C3\u5C7F  /  BELLWIND ISLE\n");
  console.log("  \u672C\u673A\u6253\u5F00   " + here);
  if (lan) for (const u of netAddrs()) console.log("  \u4F19\u4F34\u6253\u5F00   " + u);
  console.log("\n  \u9009\u62E9\u201C\u53CC\u4EBA\u8054\u673A\u201D\u5EFA\u7ACB\u623F\u95F4\uFF0C\u518D\u5C06\u9080\u8BF7\u94FE\u63A5\u53D1\u7ED9\u4F19\u4F34\u3002");
  console.log("  \u6E38\u620F\u671F\u95F4\u8BF7\u4FDD\u7559\u6B64\u7A97\u53E3\uFF0C\u9000\u51FA\u6309 Ctrl+C\u3002\n");
  if (openBrowser && process.platform === "win32") {
    const browser = (0, import_node_child_process.spawn)("rundll32.exe", ["url.dll,FileProtocolHandler", here], { detached: true, stdio: "ignore", windowsHide: true });
    browser.on("error", () => console.log("  \u8BF7\u5728\u6D4F\u89C8\u5668\u6253\u5F00\u4E0A\u9762\u7684\u672C\u673A\u5730\u5740\u3002"));
    browser.unref();
  }
});
