#!/usr/bin/env node
/*! packageurl-js (MIT)
Copyright (c) the purl authors

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

*/
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/packageurl-js/src/error.js
var require_error = __commonJS({
  "node_modules/packageurl-js/src/error.js"(exports, module) {
    "use strict";
    function formatPurlErrorMessage(message = "") {
      const { length } = message;
      let formatted = "";
      if (length) {
        const code0 = message.charCodeAt(0);
        formatted = code0 >= 65 || code0 <= 90 ? `${message[0].toLowerCase()}${message.slice(1)}` : message;
        if (length > 1 && message.charCodeAt(length - 1) === 46 && message.charCodeAt(length - 2) !== 46) {
          formatted = formatted.slice(0, -1);
        }
      }
      return `Invalid purl: ${formatted}`;
    }
    var PurlError = class extends Error {
      constructor(message) {
        super(formatPurlErrorMessage(message));
      }
    };
    module.exports = {
      formatPurlErrorMessage,
      PurlError
    };
  }
});

// node_modules/packageurl-js/src/decode.js
var require_decode = __commonJS({
  "node_modules/packageurl-js/src/decode.js"(exports, module) {
    "use strict";
    var { PurlError } = require_error();
    var { decodeURIComponent: decodeURIComponent2 } = globalThis;
    function decodePurlComponent(comp, encodedURIComponent) {
      try {
        return decodeURIComponent2(encodedURIComponent);
      } catch {
      }
      throw new PurlError(`unable to decode "${comp}" component`);
    }
    module.exports = {
      decodePurlComponent
    };
  }
});

// node_modules/packageurl-js/src/constants.js
var require_constants = __commonJS({
  "node_modules/packageurl-js/src/constants.js"(exports, module) {
    "use strict";
    var LOOP_SENTINEL = 1e6;
    var REUSED_SEARCH_PARAMS = new URLSearchParams();
    var REUSED_SEARCH_PARAMS_KEY = "_";
    var REUSED_SEARCH_PARAMS_OFFSET = 2;
    module.exports = {
      LOOP_SENTINEL,
      REUSED_SEARCH_PARAMS,
      REUSED_SEARCH_PARAMS_KEY,
      REUSED_SEARCH_PARAMS_OFFSET
    };
  }
});

// node_modules/packageurl-js/src/objects.js
var require_objects = __commonJS({
  "node_modules/packageurl-js/src/objects.js"(exports, module) {
    "use strict";
    var { LOOP_SENTINEL } = require_constants();
    function isObject(value) {
      return value !== null && typeof value === "object";
    }
    function recursiveFreeze(value_) {
      if (value_ === null || !(typeof value_ === "object" || typeof value_ === "function") || Object.isFrozen(value_)) {
        return value_;
      }
      const queue = [value_];
      let { length: queueLength } = queue;
      let pos = 0;
      while (pos < queueLength) {
        if (pos === LOOP_SENTINEL) {
          throw new Error(
            "Detected infinite loop in object crawl of recursiveFreeze"
          );
        }
        const obj = queue[pos++];
        Object.freeze(obj);
        if (Array.isArray(obj)) {
          for (let i = 0, { length } = obj; i < length; i += 1) {
            const item = obj[i];
            if (item !== null && (typeof item === "object" || typeof item === "function") && !Object.isFrozen(item)) {
              queue[queueLength++] = item;
            }
          }
        } else {
          const keys = Reflect.ownKeys(obj);
          for (let i = 0, { length } = keys; i < length; i += 1) {
            const propValue = obj[keys[i]];
            if (propValue !== null && (typeof propValue === "object" || typeof propValue === "function") && !Object.isFrozen(propValue)) {
              queue[queueLength++] = propValue;
            }
          }
        }
      }
      return value_;
    }
    module.exports = {
      isObject,
      recursiveFreeze
    };
  }
});

// node_modules/packageurl-js/src/strings.js
var require_strings = __commonJS({
  "node_modules/packageurl-js/src/strings.js"(exports, module) {
    "use strict";
    var { compare: localeCompare } = new Intl.Collator();
    var regexSemverNumberedGroups = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;
    function isBlank(str) {
      for (let i = 0, { length } = str; i < length; i += 1) {
        const code = str.charCodeAt(i);
        if (!// Whitespace characters according to ECMAScript spec:
        // https://tc39.es/ecma262/#sec-white-space
        (code === 32 || // Space
        code === 9 || // Tab
        code === 10 || // Line Feed
        code === 11 || // Vertical Tab
        code === 12 || // Form Feed
        code === 13 || // Carriage Return
        code === 160 || // No-Break Space
        code === 5760 || // Ogham Space Mark
        code === 8192 || // En Quad
        code === 8193 || // Em Quad
        code === 8194 || // En Space
        code === 8195 || // Em Space
        code === 8196 || // Three-Per-Em Space
        code === 8197 || // Four-Per-Em Space
        code === 8198 || // Six-Per-Em Space
        code === 8199 || // Figure Space
        code === 8200 || // Punctuation Space
        code === 8201 || // Thin Space
        code === 8202 || // Hair Space
        code === 8232 || // Line Separator
        code === 8233 || // Paragraph Separator
        code === 8239 || // Narrow No-Break Space
        code === 8287 || // Medium Mathematical Space
        code === 12288 || // Ideographic Space
        code === 65279)) {
          return false;
        }
      }
      return true;
    }
    function isNonEmptyString(value) {
      return typeof value === "string" && value.length > 0;
    }
    function isSemverString(value) {
      return typeof value === "string" && regexSemverNumberedGroups.test(value);
    }
    function lowerName(purl) {
      purl.name = purl.name.toLowerCase();
    }
    function lowerNamespace(purl) {
      const { namespace } = purl;
      if (typeof namespace === "string") {
        purl.namespace = namespace.toLowerCase();
      }
    }
    function lowerVersion(purl) {
      const { version } = purl;
      if (typeof version === "string") {
        purl.version = version.toLowerCase();
      }
    }
    function replaceDashesWithUnderscores(str) {
      let result = "";
      let fromIndex = 0;
      let index = 0;
      while ((index = str.indexOf("-", fromIndex)) !== -1) {
        result = result + str.slice(fromIndex, index) + "_";
        fromIndex = index + 1;
      }
      return fromIndex ? result + str.slice(fromIndex) : str;
    }
    function replaceUnderscoresWithDashes(str) {
      let result = "";
      let fromIndex = 0;
      let index = 0;
      while ((index = str.indexOf("_", fromIndex)) !== -1) {
        result = result + str.slice(fromIndex, index) + "-";
        fromIndex = index + 1;
      }
      return fromIndex ? result + str.slice(fromIndex) : str;
    }
    function trimLeadingSlashes(str) {
      let start = 0;
      while (str.charCodeAt(start) === 47) {
        start += 1;
      }
      return start === 0 ? str : str.slice(start);
    }
    module.exports = {
      isBlank,
      isNonEmptyString,
      isSemverString,
      localeCompare,
      lowerName,
      lowerNamespace,
      lowerVersion,
      replaceDashesWithUnderscores,
      replaceUnderscoresWithDashes,
      trimLeadingSlashes
    };
  }
});

// node_modules/packageurl-js/src/encode.js
var require_encode = __commonJS({
  "node_modules/packageurl-js/src/encode.js"(exports, module) {
    "use strict";
    var {
      REUSED_SEARCH_PARAMS,
      REUSED_SEARCH_PARAMS_KEY,
      REUSED_SEARCH_PARAMS_OFFSET
    } = require_constants();
    var { isObject } = require_objects();
    var { isNonEmptyString } = require_strings();
    var { encodeURIComponent } = globalThis;
    function encodeNamespace(namespace) {
      return isNonEmptyString(namespace) ? encodeURIComponent(namespace).replace(/%3A/g, ":").replace(/%2F/g, "/") : "";
    }
    function encodeQualifierParam(param) {
      if (isNonEmptyString(param)) {
        REUSED_SEARCH_PARAMS.set(REUSED_SEARCH_PARAMS_KEY, param);
        return replacePlusSignWithPercentEncodedSpace(
          REUSED_SEARCH_PARAMS.toString().slice(REUSED_SEARCH_PARAMS_OFFSET)
        );
      }
      return "";
    }
    function encodeQualifiers(qualifiers) {
      if (isObject(qualifiers)) {
        const qualifiersKeys = Object.keys(qualifiers).sort();
        const searchParams = new URLSearchParams();
        for (let i = 0, { length } = qualifiersKeys; i < length; i += 1) {
          const key = qualifiersKeys[i];
          searchParams.set(key, qualifiers[key]);
        }
        return replacePlusSignWithPercentEncodedSpace(searchParams.toString());
      }
      return "";
    }
    function encodeSubpath(subpath) {
      return isNonEmptyString(subpath) ? encodeURIComponent(subpath).replace(/%2F/g, "/") : "";
    }
    function encodeVersion(version) {
      return isNonEmptyString(version) ? encodeURIComponent(version).replace(/%3A/g, ":").replace(/%2B/g, "+") : "";
    }
    function replacePlusSignWithPercentEncodedSpace(str) {
      return str.replace(/\+/g, "%20");
    }
    module.exports = {
      encodeNamespace,
      encodeVersion,
      encodeQualifiers,
      encodeQualifierParam,
      encodeSubpath,
      encodeURIComponent
    };
  }
});

// node_modules/packageurl-js/src/helpers.js
var require_helpers = __commonJS({
  "node_modules/packageurl-js/src/helpers.js"(exports, module) {
    "use strict";
    function createHelpersNamespaceObject(helpers, options_ = {}) {
      const { comparator, ...defaults } = { __proto__: null, ...options_ };
      const helperNames = Object.keys(helpers).sort();
      const propNames = [
        ...new Set([...Object.values(helpers)].map(Object.keys).flat())
      ].sort(comparator);
      const nsObject = /* @__PURE__ */ Object.create(null);
      for (let i = 0, { length } = propNames; i < length; i += 1) {
        const propName = propNames[i];
        const helpersForProp = /* @__PURE__ */ Object.create(null);
        for (let j = 0, { length: length_j } = helperNames; j < length_j; j += 1) {
          const helperName = helperNames[j];
          const helperValue = helpers[helperName][propName] ?? defaults[helperName];
          if (helperValue !== void 0) {
            helpersForProp[helperName] = helperValue;
          }
        }
        nsObject[propName] = helpersForProp;
      }
      return nsObject;
    }
    module.exports = {
      createHelpersNamespaceObject
    };
  }
});

// node_modules/packageurl-js/src/normalize.js
var require_normalize = __commonJS({
  "node_modules/packageurl-js/src/normalize.js"(exports, module) {
    "use strict";
    var { isObject } = require_objects();
    var { isBlank } = require_strings();
    function normalizeName(rawName) {
      return typeof rawName === "string" ? rawName.trim() : void 0;
    }
    function normalizeNamespace(rawNamespace) {
      return typeof rawNamespace === "string" ? normalizePath(rawNamespace) : void 0;
    }
    function normalizePath(pathname, callback) {
      let collapsed = "";
      let start = 0;
      while (pathname.charCodeAt(start) === 47) {
        start += 1;
      }
      let nextIndex = pathname.indexOf("/", start);
      if (nextIndex === -1) {
        return pathname.slice(start);
      }
      while (nextIndex !== -1) {
        const segment = pathname.slice(start, nextIndex);
        if (callback === void 0 || callback(segment)) {
          collapsed = collapsed + (collapsed.length === 0 ? "" : "/") + segment;
        }
        start = nextIndex + 1;
        while (pathname.charCodeAt(start) === 47) {
          start += 1;
        }
        nextIndex = pathname.indexOf("/", start);
      }
      const lastSegment = pathname.slice(start);
      if (lastSegment.length !== 0 && (callback === void 0 || callback(lastSegment))) {
        collapsed = collapsed + "/" + lastSegment;
      }
      return collapsed;
    }
    function normalizeQualifiers(rawQualifiers) {
      let qualifiers;
      for (const { 0: key, 1: value } of qualifiersToEntries(rawQualifiers)) {
        const strValue = typeof value === "string" ? value : String(value);
        const trimmed = strValue.trim();
        if (trimmed.length === 0) {
          continue;
        }
        if (qualifiers === void 0) {
          qualifiers = { __proto__: null };
        }
        qualifiers[key.toLowerCase()] = trimmed;
      }
      return qualifiers;
    }
    function normalizeSubpath(rawSubpath) {
      return typeof rawSubpath === "string" ? normalizePath(rawSubpath, subpathFilter) : void 0;
    }
    function normalizeType(rawType) {
      return typeof rawType === "string" ? rawType.trim().toLowerCase() : void 0;
    }
    function normalizeVersion(rawVersion) {
      return typeof rawVersion === "string" ? rawVersion.trim() : void 0;
    }
    function qualifiersToEntries(rawQualifiers) {
      if (isObject(rawQualifiers)) {
        return rawQualifiers instanceof URLSearchParams ? rawQualifiers.entries() : Object.entries(rawQualifiers);
      }
      return typeof rawQualifiers === "string" ? new URLSearchParams(rawQualifiers).entries() : Object.entries({});
    }
    function subpathFilter(segment) {
      const { length } = segment;
      if (length === 1 && segment.charCodeAt(0) === 46) return false;
      if (length === 2 && segment.charCodeAt(0) === 46 && segment.charCodeAt(1) === 46) {
        return false;
      }
      return !isBlank(segment);
    }
    module.exports = {
      normalizeName,
      normalizeNamespace,
      normalizePath,
      normalizeQualifiers,
      normalizeSubpath,
      normalizeType,
      normalizeVersion
    };
  }
});

// node_modules/packageurl-js/src/lang.js
var require_lang = __commonJS({
  "node_modules/packageurl-js/src/lang.js"(exports, module) {
    "use strict";
    function isNullishOrEmptyString(value) {
      return value === null || value === void 0 || typeof value === "string" && value.length === 0;
    }
    module.exports = {
      isNullishOrEmptyString
    };
  }
});

// node_modules/packageurl-js/src/validate.js
var require_validate = __commonJS({
  "node_modules/packageurl-js/src/validate.js"(exports, module) {
    "use strict";
    var { PurlError } = require_error();
    var { isNullishOrEmptyString } = require_lang();
    var { isNonEmptyString } = require_strings();
    function validateEmptyByType(type, name, value, throws2) {
      if (!isNullishOrEmptyString(value)) {
        if (throws2) {
          throw new PurlError(`${type} "${name}" component must be empty`);
        }
        return false;
      }
      return true;
    }
    function validateName(name, throws2) {
      return validateRequired("name", name, throws2) && validateStrings("name", name, throws2);
    }
    function validateNamespace(namespace, throws2) {
      return validateStrings("namespace", namespace, throws2);
    }
    function validateQualifiers(qualifiers, throws2) {
      if (qualifiers === null || qualifiers === void 0) {
        return true;
      }
      if (typeof qualifiers !== "object") {
        if (throws2) {
          throw new PurlError('"qualifiers" must be an object');
        }
        return false;
      }
      const keysIterable = (
        // URL searchParams have an "keys" method that returns an iterator.
        typeof qualifiers.keys === "function" ? qualifiers.keys() : Object.keys(qualifiers)
      );
      for (const key of keysIterable) {
        if (!validateQualifierKey(key, throws2)) {
          return false;
        }
      }
      return true;
    }
    function validateQualifierKey(key, throws2) {
      if (!validateStartsWithoutNumber("qualifier", key, throws2)) {
        return false;
      }
      for (let i = 0, { length } = key; i < length; i += 1) {
        const code = key.charCodeAt(i);
        if (!(code >= 48 && code <= 57 || // 0-9
        code >= 65 && code <= 90 || // A-Z
        code >= 97 && code <= 122 || // a-z
        code === 46 || // .
        code === 45 || // -
        code === 95)) {
          if (throws2) {
            throw new PurlError(
              `qualifier "${key}" contains an illegal character`
            );
          }
          return false;
        }
      }
      return true;
    }
    function validateRequired(name, value, throws2) {
      if (isNullishOrEmptyString(value)) {
        if (throws2) {
          throw new PurlError(`"${name}" is a required component`);
        }
        return false;
      }
      return true;
    }
    function validateRequiredByType(type, name, value, throws2) {
      if (isNullishOrEmptyString(value)) {
        if (throws2) {
          throw new PurlError(`${type} requires a "${name}" component`);
        }
        return false;
      }
      return true;
    }
    function validateStartsWithoutNumber(name, value, throws2) {
      if (isNonEmptyString(value)) {
        const code = value.charCodeAt(0);
        if (code >= 48 && code <= 57) {
          if (throws2) {
            throw new PurlError(
              `${name} "${value}" cannot start with a number`
            );
          }
          return false;
        }
      }
      return true;
    }
    function validateStrings(name, value, throws2) {
      if (value === null || value === void 0 || typeof value === "string") {
        return true;
      }
      if (throws2) {
        throw new PurlError(`"'${name}" must be a string`);
      }
      return false;
    }
    function validateSubpath(subpath, throws2) {
      return validateStrings("subpath", subpath, throws2);
    }
    function validateType(type, throws2) {
      if (!validateRequired("type", type, throws2) || !validateStrings("type", type, throws2) || !validateStartsWithoutNumber("type", type, throws2)) {
        return false;
      }
      for (let i = 0, { length } = type; i < length; i += 1) {
        const code = type.charCodeAt(i);
        if (!(code >= 48 && code <= 57 || // 0-9
        code >= 65 && code <= 90 || // A-Z
        code >= 97 && code <= 122 || // a-z
        code === 46 || // .
        code === 43 || // +
        code === 45)) {
          if (throws2) {
            throw new PurlError(
              `type "${type}" contains an illegal character`
            );
          }
          return false;
        }
      }
      return true;
    }
    function validateVersion(version, throws2) {
      return validateStrings("version", version, throws2);
    }
    module.exports = {
      validateEmptyByType,
      validateName,
      validateNamespace,
      validateQualifiers,
      validateQualifierKey,
      validateRequired,
      validateRequiredByType,
      validateStartsWithoutNumber,
      validateStrings,
      validateSubpath,
      validateType,
      validateVersion
    };
  }
});

// node_modules/packageurl-js/src/purl-component.js
var require_purl_component = __commonJS({
  "node_modules/packageurl-js/src/purl-component.js"(exports, module) {
    "use strict";
    var {
      encodeNamespace,
      encodeVersion,
      encodeQualifiers,
      encodeQualifierParam,
      encodeSubpath,
      encodeURIComponent
    } = require_encode();
    var { createHelpersNamespaceObject } = require_helpers();
    var {
      normalizeType,
      normalizeNamespace,
      normalizeName,
      normalizeVersion,
      normalizeQualifiers,
      normalizeSubpath
    } = require_normalize();
    var { localeCompare, isNonEmptyString } = require_strings();
    var {
      validateType,
      validateNamespace,
      validateName,
      validateVersion,
      validateQualifiers,
      validateQualifierKey,
      validateSubpath
    } = require_validate();
    var PurlComponentEncoder = (comp) => isNonEmptyString(comp) ? encodeURIComponent(comp) : "";
    var PurlComponentStringNormalizer = (comp) => typeof comp === "string" ? comp : void 0;
    var PurlComponentValidator = (_comp, _throws) => true;
    var componentSortOrderLookup = {
      __proto__: null,
      type: 0,
      namespace: 1,
      name: 2,
      version: 3,
      qualifiers: 4,
      qualifierKey: 5,
      qualifierValue: 6,
      subpath: 7
    };
    function componentSortOrder(comp) {
      return componentSortOrderLookup[comp] ?? comp;
    }
    function componentComparator(compA, compB) {
      return localeCompare(componentSortOrder(compA), componentSortOrder(compB));
    }
    module.exports = {
      // Rules for each purl component:
      // https://github.com/package-url/purl-spec/blob/master/PURL-SPECIFICATION.rst#rules-for-each-purl-component
      PurlComponent: createHelpersNamespaceObject(
        {
          encode: {
            namespace: encodeNamespace,
            version: encodeVersion,
            qualifiers: encodeQualifiers,
            qualifierKey: encodeQualifierParam,
            qualifierValue: encodeQualifierParam,
            subpath: encodeSubpath
          },
          normalize: {
            type: normalizeType,
            namespace: normalizeNamespace,
            name: normalizeName,
            version: normalizeVersion,
            qualifiers: normalizeQualifiers,
            subpath: normalizeSubpath
          },
          validate: {
            type: validateType,
            namespace: validateNamespace,
            name: validateName,
            version: validateVersion,
            qualifierKey: validateQualifierKey,
            qualifiers: validateQualifiers,
            subpath: validateSubpath
          }
        },
        {
          comparator: componentComparator,
          encode: PurlComponentEncoder,
          normalize: PurlComponentStringNormalizer,
          validate: PurlComponentValidator
        }
      )
    };
  }
});

// node_modules/packageurl-js/src/purl-qualifier-names.js
var require_purl_qualifier_names = __commonJS({
  "node_modules/packageurl-js/src/purl-qualifier-names.js"(exports, module) {
    "use strict";
    module.exports = {
      // Known qualifiers:
      // https://github.com/package-url/purl-spec/blob/master/PURL-SPECIFICATION.rst#known-qualifiers-keyvalue-pairs
      PurlQualifierNames: {
        __proto__: null,
        RepositoryUrl: "repository_url",
        DownloadUrl: "download_url",
        VcsUrl: "vcs_url",
        FileName: "file_name",
        Checksum: "checksum"
      }
    };
  }
});

// node_modules/packageurl-js/src/purl-type.js
var require_purl_type = __commonJS({
  "node_modules/packageurl-js/src/purl-type.js"(exports, module) {
    "use strict";
    var { isNullishOrEmptyString } = require_lang();
    var { createHelpersNamespaceObject } = require_helpers();
    var {
      isSemverString,
      lowerName,
      lowerNamespace,
      lowerVersion,
      replaceDashesWithUnderscores,
      replaceUnderscoresWithDashes
    } = require_strings();
    var { validateEmptyByType, validateRequiredByType } = require_validate();
    var { PurlError } = require_error();
    var PurlTypNormalizer = (purl) => purl;
    var PurlTypeValidator = (_purl, _throws) => true;
    module.exports = {
      // PURL types:
      // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst
      PurlType: createHelpersNamespaceObject(
        {
          normalize: {
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#alpm
            alpm(purl) {
              lowerNamespace(purl);
              lowerName(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#apk
            apk(purl) {
              lowerNamespace(purl);
              lowerName(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#bitbucket
            bitbucket(purl) {
              lowerNamespace(purl);
              lowerName(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#bitnami
            bitnami(purl) {
              lowerName(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#composer
            composer(purl) {
              lowerNamespace(purl);
              lowerName(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#deb
            deb(purl) {
              lowerNamespace(purl);
              lowerName(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#other-candidate-types-to-define
            gitlab(purl) {
              lowerNamespace(purl);
              lowerName(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#github
            github(purl) {
              lowerNamespace(purl);
              lowerName(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#golang
            // golang(purl) {
            //     // Ignore case-insensitive rule because go.mod are case-sensitive.
            //     // Pending spec change: https://github.com/package-url/purl-spec/pull/196
            //     lowerNamespace(purl)
            //     lowerName(purl)
            //     return purl
            // },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#hex
            hex(purl) {
              lowerNamespace(purl);
              lowerName(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#huggingface
            huggingface(purl) {
              lowerVersion(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#mlflow
            mlflow(purl) {
              if (purl.qualifiers?.repository_url?.includes("databricks")) {
                lowerName(purl);
              }
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#npm
            npm(purl) {
              lowerNamespace(purl);
              lowerName(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#luarocks
            luarocks(purl) {
              lowerVersion(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#oci
            oci(purl) {
              lowerName(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#pub
            pub(purl) {
              lowerName(purl);
              purl.name = replaceDashesWithUnderscores(purl.name);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#pypi
            pypi(purl) {
              lowerNamespace(purl);
              lowerName(purl);
              purl.name = replaceUnderscoresWithDashes(purl.name);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#qpkg
            qpkg(purl) {
              lowerNamespace(purl);
              return purl;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#rpm
            rpm(purl) {
              lowerNamespace(purl);
              return purl;
            }
          },
          validate: {
            // TODO: cocoapods name validation
            // TODO: cpan namespace validation
            // TODO: swid qualifier validation
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#conan
            conan(purl, throws2) {
              if (isNullishOrEmptyString(purl.namespace)) {
                if (purl.qualifiers?.channel) {
                  if (throws2) {
                    throw new PurlError(
                      'conan requires a "namespace" component when a "channel" qualifier is present'
                    );
                  }
                  return false;
                }
              } else if (isNullishOrEmptyString(purl.qualifiers)) {
                if (throws2) {
                  throw new PurlError(
                    'conan requires a "qualifiers" component when a namespace is present'
                  );
                }
                return false;
              }
              return true;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#cran
            cran(purl, throws2) {
              return validateRequiredByType(
                "cran",
                "version",
                purl.version,
                throws2
              );
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#golang
            golang(purl) {
              const { version } = purl;
              const length = typeof version === "string" ? version.length : 0;
              if (length && version.charCodeAt(0) === 118 && !isSemverString(version.slice(1))) {
                if (throws) {
                  throw new PurlError(
                    'golang "version" component starting with a "v" must be followed by a valid semver version'
                  );
                }
                return false;
              }
              return true;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#maven
            maven(purl, throws2) {
              return validateRequiredByType(
                "maven",
                "namespace",
                purl.namespace,
                throws2
              );
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#mlflow
            mlflow(purl, throws2) {
              return validateEmptyByType(
                "mlflow",
                "namespace",
                purl.namespace,
                throws2
              );
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#oci
            oci(purl, throws2) {
              return validateEmptyByType(
                "oci",
                "namespace",
                purl.namespace,
                throws2
              );
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#pub
            pub(purl, throws2) {
              const { name } = purl;
              for (let i = 0, { length } = name; i < length; i += 1) {
                const code = name.charCodeAt(i);
                if (!(code >= 48 && code <= 57 || // 0-9
                code >= 97 && code <= 122 || // a-z
                code === 95)) {
                  if (throws2) {
                    throw new PurlError(
                      'pub "name" component may only contain [a-z0-9_] characters'
                    );
                  }
                  return false;
                }
              }
              return true;
            },
            // https://github.com/package-url/purl-spec/blob/master/PURL-TYPES.rst#swift
            swift(purl, throws2) {
              return validateRequiredByType(
                "swift",
                "namespace",
                purl.namespace,
                throws2
              ) && validateRequiredByType(
                "swift",
                "version",
                purl.version,
                throws2
              );
            }
          }
        },
        {
          normalize: PurlTypNormalizer,
          validate: PurlTypeValidator
        }
      )
    };
  }
});

// node_modules/packageurl-js/src/package-url.js
var require_package_url = __commonJS({
  "node_modules/packageurl-js/src/package-url.js"(exports, module) {
    "use strict";
    var { decodePurlComponent } = require_decode();
    var { isObject, recursiveFreeze } = require_objects();
    var { isBlank, isNonEmptyString, trimLeadingSlashes } = require_strings();
    var { PurlComponent } = require_purl_component();
    var { PurlQualifierNames } = require_purl_qualifier_names();
    var { PurlType } = require_purl_type();
    var { PurlError } = require_error();
    var PackageURL2 = class _PackageURL {
      static Component = recursiveFreeze(PurlComponent);
      static KnownQualifierNames = recursiveFreeze(PurlQualifierNames);
      static Type = recursiveFreeze(PurlType);
      constructor(rawType, rawNamespace, rawName, rawVersion, rawQualifiers, rawSubpath) {
        const type = isNonEmptyString(rawType) ? PurlComponent.type.normalize(rawType) : rawType;
        PurlComponent.type.validate(type, true);
        const namespace = isNonEmptyString(rawNamespace) ? PurlComponent.namespace.normalize(rawNamespace) : rawNamespace;
        PurlComponent.namespace.validate(namespace, true);
        const name = isNonEmptyString(rawName) ? PurlComponent.name.normalize(rawName) : rawName;
        PurlComponent.name.validate(name, true);
        const version = isNonEmptyString(rawVersion) ? PurlComponent.version.normalize(rawVersion) : rawVersion;
        PurlComponent.version.validate(version, true);
        const qualifiers = typeof rawQualifiers === "string" || isObject(rawQualifiers) ? PurlComponent.qualifiers.normalize(rawQualifiers) : rawQualifiers;
        PurlComponent.qualifiers.validate(qualifiers, true);
        const subpath = isNonEmptyString(rawSubpath) ? PurlComponent.subpath.normalize(rawSubpath) : rawSubpath;
        PurlComponent.subpath.validate(subpath, true);
        this.type = type;
        this.name = name;
        this.namespace = namespace ?? void 0;
        this.version = version ?? void 0;
        this.qualifiers = qualifiers ?? void 0;
        this.subpath = subpath ?? void 0;
        const typeHelpers = PurlType[type];
        if (typeHelpers) {
          typeHelpers.normalize(this);
          typeHelpers.validate(this, true);
        }
      }
      toString() {
        const { namespace, name, version, qualifiers, subpath, type } = this;
        let purlStr = `pkg:${PurlComponent.type.encode(type)}/`;
        if (namespace) {
          purlStr = `${purlStr}${PurlComponent.namespace.encode(namespace)}/`;
        }
        purlStr = `${purlStr}${PurlComponent.name.encode(name)}`;
        if (version) {
          purlStr = `${purlStr}@${PurlComponent.version.encode(version)}`;
        }
        if (qualifiers) {
          purlStr = `${purlStr}?${PurlComponent.qualifiers.encode(qualifiers)}`;
        }
        if (subpath) {
          purlStr = `${purlStr}#${PurlComponent.subpath.encode(subpath)}`;
        }
        return purlStr;
      }
      static fromString(purlStr) {
        return new _PackageURL(..._PackageURL.parseString(purlStr));
      }
      static parseString(purlStr) {
        if (typeof purlStr !== "string") {
          throw new Error("A purl string argument is required.");
        }
        if (isBlank(purlStr)) {
          return [
            void 0,
            void 0,
            void 0,
            void 0,
            void 0,
            void 0
          ];
        }
        const colonIndex = purlStr.indexOf(":");
        let url;
        let maybeUrlWithAuth;
        if (colonIndex !== -1) {
          try {
            const beforeColon = purlStr.slice(0, colonIndex);
            const afterColon = purlStr.slice(colonIndex + 1);
            const trimmedAfterColon = trimLeadingSlashes(afterColon);
            url = new URL(`${beforeColon}:${trimmedAfterColon}`);
            maybeUrlWithAuth = afterColon.length === trimmedAfterColon.length ? url : new URL(purlStr);
          } catch (e) {
            throw new PurlError("failed to parse as URL", {
              cause: e
            });
          }
        }
        if (url?.protocol !== "pkg:") {
          throw new PurlError('missing required "pkg" scheme component');
        }
        if (maybeUrlWithAuth.username !== "" || maybeUrlWithAuth.password !== "") {
          throw new PurlError('cannot contain a "user:pass@host:port"');
        }
        const { pathname } = url;
        const firstSlashIndex = pathname.indexOf("/");
        const rawType = decodePurlComponent(
          "type",
          firstSlashIndex === -1 ? pathname : pathname.slice(0, firstSlashIndex)
        );
        if (firstSlashIndex < 1) {
          return [
            rawType,
            void 0,
            void 0,
            void 0,
            void 0,
            void 0
          ];
        }
        let rawVersion;
        let atSignIndex = pathname.lastIndexOf("@");
        if (atSignIndex !== -1 && pathname.charCodeAt(atSignIndex - 1) === 47) {
          atSignIndex = -1;
        }
        const beforeVersion = pathname.slice(
          rawType.length + 1,
          atSignIndex === -1 ? pathname.length : atSignIndex
        );
        if (atSignIndex !== -1) {
          rawVersion = decodePurlComponent(
            "version",
            pathname.slice(atSignIndex + 1)
          );
        }
        let rawNamespace;
        let rawName;
        const lastSlashIndex = beforeVersion.lastIndexOf("/");
        if (lastSlashIndex === -1) {
          rawName = decodePurlComponent("name", beforeVersion);
        } else {
          rawName = decodePurlComponent(
            "name",
            beforeVersion.slice(lastSlashIndex + 1)
          );
          rawNamespace = decodePurlComponent(
            "namespace",
            beforeVersion.slice(0, lastSlashIndex)
          );
        }
        let rawQualifiers;
        const { searchParams } = url;
        if (searchParams.size !== 0) {
          searchParams.forEach(
            (value) => decodePurlComponent("qualifiers", value)
          );
          rawQualifiers = searchParams;
        }
        let rawSubpath;
        const { hash } = url;
        if (hash.length !== 0) {
          rawSubpath = decodePurlComponent("subpath", hash.slice(1));
        }
        return [
          rawType,
          rawNamespace,
          rawName,
          rawVersion,
          rawQualifiers,
          rawSubpath
        ];
      }
    };
    for (const staticProp of ["Component", "KnownQualifierNames", "Type"]) {
      Reflect.defineProperty(PackageURL2, staticProp, {
        ...Reflect.getOwnPropertyDescriptor(PackageURL2, staticProp),
        writable: false
      });
    }
    Reflect.setPrototypeOf(PackageURL2.prototype, null);
    module.exports = {
      PackageURL: PackageURL2,
      PurlComponent,
      PurlQualifierNames,
      PurlType
    };
  }
});

// node_modules/packageurl-js/index.js
var require_packageurl_js = __commonJS({
  "node_modules/packageurl-js/index.js"(exports, module) {
    "use strict";
    var {
      PackageURL: PackageURL2,
      PurlComponent,
      PurlQualifierNames,
      PurlType
    } = require_package_url();
    module.exports = {
      PackageURL: PackageURL2,
      PurlComponent,
      PurlQualifierNames,
      PurlType
    };
  }
});

// apps/cli/src/main.ts
import { closeSync, constants, fstatSync, mkdirSync, openSync, readSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

// packages/core/src/types.ts
var PROFILES = ["base", "skt-example", "skai-2026", "cisa-2026"];
var RULES = [
  "CMP-01",
  "CMP-02",
  "CMP-03",
  "CMP-04",
  "CMP-05",
  "CMP-06",
  "CMP-07",
  "DOC-01",
  "DOC-02",
  "DOC-03",
  "DOC-04",
  "DOC-05",
  "DOC-06",
  "EVD-01",
  "EVD-02",
  "REL-01",
  "REL-02",
  "SHR-01",
  "SHR-02",
  "SHR-03"
];
function appliedRules(profile) {
  const cisa = profile === "cisa-2026";
  return RULES.filter((id) => {
    switch (id) {
      case "CMP-02":
      case "CMP-04":
        return !cisa;
      case "CMP-06":
      case "CMP-07":
      case "DOC-03":
      case "DOC-04":
      case "DOC-05":
      case "DOC-06":
      case "REL-02":
        return cisa;
      case "EVD-02":
        return profile === "skai-2026";
      default:
        return true;
    }
  });
}
var InputError = class extends Error {
  code;
  constructor(code) {
    super(code);
    this.code = code;
    this.name = "InputError";
  }
};

// packages/core/src/adapters.ts
function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function entries(values = [], parent) {
  return values.map((data, index) => ({ data, path: parent + "/" + index }));
}
function fileRecord(data, spdx) {
  if (typeof data.name !== "string" || !data.name.trim()) return false;
  if (["version", "versionInfo", "versionRange", "purl", "cpe"].some((k) => Object.hasOwn(data, k))) return false;
  if (data.isExternal !== void 0 && data.isExternal !== false) return false;
  if (data.externalRefs !== void 0 && (!Array.isArray(data.externalRefs) || data.externalRefs.length)) return false;
  if (spdx) {
    if (data.primaryPackagePurpose !== "APPLICATION" || !Array.isArray(data.annotations)) return false;
    const classes = /* @__PURE__ */ new Set();
    const types = /* @__PURE__ */ new Set();
    for (const a of data.annotations) {
      if (!object(a) || a.annotationType !== "OTHER" || typeof a.annotator !== "string" || !/^Tool: trivy-\d+\.\d+\.\d+$/.test(a.annotator) || typeof a.comment !== "string") continue;
      if (a.comment === "Class: lang-pkgs") classes.add(a.annotator);
      if (/^Type: \S/.test(a.comment)) types.add(a.annotator);
    }
    return [...classes].some((tool2) => types.has(tool2));
  }
  if (data.type === "file") {
    if (/(?:^|[\\/])package-lock\.json$/.test(data.name)) return true;
    const declared = ["group", "supplier", "manufacturer", "publisher", "author", "authors", "licenses"];
    return Array.isArray(data.hashes) && data.hashes.some((h) => object(h) && typeof h.content === "string" && h.content) && !declared.some((k) => Object.hasOwn(data, k));
  }
  if (data.type !== "application" || !Array.isArray(data.properties)) return false;
  const has = (key, value) => data.properties.some((p) => object(p) && p.name === "aquasecurity:trivy:" + key && typeof p.value === "string" && value.test(p.value));
  return has("Class", /^lang-pkgs$/) && has("Type", /\S/);
}
function inventory(products, candidates, refs, spdx) {
  const roots = new Set(products);
  const components = candidates.filter((entry) => roots.has(entry) || !fileRecord(entry.data, spdx));
  return {
    products,
    components,
    relations: refs.flags,
    duplicateIds: refs.duplicateIds,
    excludedLockfileCount: candidates.length - components.length
  };
}
var References = class {
  ids = /* @__PURE__ */ new Set();
  duplicateIds = /* @__PURE__ */ new Set();
  flags = [];
  report(location, reason) {
    const uncertain = reason === "field_uncertain";
    this.flags.push({
      id: "REL-01",
      owner: "build",
      reason,
      location,
      state: uncertain ? "unknown" : "invalid",
      level: uncertain ? "warn" : "block"
    });
  }
  define(id, path, optional = false) {
    if (optional && id === void 0) return;
    if (typeof id !== "string" || !id.trim()) this.report(path, "malformed");
    else if (this.ids.has(id)) {
      this.duplicateIds.add(id);
      this.report(path, "id_collision");
    } else this.ids.add(id);
  }
  // A row can reference many targets. Report just one issue, preferring a
  // definite local error over an opaque reference to a different document.
  check(values, path, external) {
    let uncertain = false;
    for (const value of values) {
      if (typeof value !== "string" || !value.trim()) return this.report(path, "malformed");
      if (this.ids.has(value)) continue;
      if (external.test(value)) uncertain = true;
      else return this.report(path, "unresolved_local_ref");
    }
    if (uncertain) this.report(path, "field_uncertain");
  }
};
function spdxInventory(doc) {
  const refs = new References();
  const packages = entries(doc.packages, "/packages");
  const docId = doc.SPDXID ?? "SPDXRef-DOCUMENT";
  refs.define(docId, "/SPDXID");
  for (const { data, path } of packages) {
    refs.define(data.SPDXID, path + "/SPDXID");
  }
  for (const [index, file] of (doc.files ?? []).entries()) {
    refs.define(file.SPDXID, "/files/" + index + "/SPDXID");
  }
  for (const snippet of doc.snippets ?? []) refs.define(snippet.SPDXID, "");
  const described = /* @__PURE__ */ new Set();
  const outside = /^(?:DocumentRef-|NONE$|NOASSERTION$)/;
  for (const [index, id] of (doc.documentDescribes ?? []).entries()) {
    refs.check([id], "/documentDescribes/" + index, outside);
    described.add(id);
  }
  for (const { data, path } of entries(doc.relationships, "/relationships")) {
    const { spdxElementId: left, relatedSpdxElement: right, relationshipType: type } = data;
    refs.check([left, right], path, outside);
    if (left === docId && type === "DESCRIBES") described.add(right);
    if (right === docId && type === "DESCRIBED_BY") described.add(left);
  }
  const products = packages.filter(({ data }) => typeof data.SPDXID === "string" && data.SPDXID.trim() && described.has(data.SPDXID));
  const components = products.length === 1 ? packages.filter((item) => item !== products[0]) : packages;
  return inventory(products, components, refs, true);
}
function cdxInventory(doc) {
  const refs = new References();
  const root = doc.metadata?.component;
  const products = root ? [{ data: root, path: "/metadata/component" }] : [];
  const components = entries(doc.components, "/components");
  if (root) components.push(...entries(root.components, "/metadata/component/components"));
  for (let i = 0; i < components.length; i++) {
    const { data, path } = components[i];
    components.push(...entries(data.components, path + "/components"));
  }
  for (const { data, path } of [...products, ...components]) {
    refs.define(data["bom-ref"], path + "/bom-ref", true);
  }
  function indexTree(values = [], parent, key = "services") {
    for (const [index, item] of values.entries()) {
      const path = parent + "/" + index;
      refs.define(item["bom-ref"], path + "/bom-ref", true);
      indexTree(item[key], path + "/" + key, key);
    }
  }
  indexTree(doc.services, "/services");
  const tools = doc.metadata?.tools;
  if (object(tools)) {
    indexTree(tools.components, "/metadata/tools/components", "components");
    indexTree(tools.services, "/metadata/tools/services");
  }
  for (const { data, path } of entries(doc.dependencies, "/dependencies")) {
    refs.check([data.ref, ...data.dependsOn ?? [], ...data.provides ?? []], path, /^urn:cdx:/i);
  }
  return inventory(products, components, refs, false);
}

// packages/core/src/fields.ts
var import_packageurl_js = __toESM(require_packageurl_js(), 1);
var missing = (location) => ({ state: "missing", reason: "not_provided", location });
var invalid = (location) => ({ state: "invalid", reason: "malformed", location });
var unclear = (location, reason = "field_uncertain") => ({ state: "unknown", reason, location });
function empty(value) {
  return value == null || typeof value === "string" && !value.trim() || Array.isArray(value) && !value.length || object(value) && !Object.keys(value).length;
}
function field(value, location) {
  if (empty(value)) return missing(location);
  if (typeof value !== "string") return invalid(location);
  if (value.trim() === "NOASSERTION") return unclear(location, "no_assertion");
  if (value.trim() === "NONE") return unclear(location, "explicit_none");
}
function known(value, location) {
  const issue = field(value, location);
  if (issue) return issue;
  if (/^(?:unknown|unspecified|withheld|redacted|n\/a)$/i.test(value.trim())) return unclear(location);
}
var rank = { invalid: 3, missing: 2, unknown: 1, manual: 0, flagged: 0 };
function worst(a, b) {
  return !a || b && rank[b.state] > rank[a.state] ? b : a;
}
function alternative(items, location, inspect) {
  if (empty(items)) return missing(location);
  if (!Array.isArray(items)) return invalid(location);
  let issue;
  for (const item of items) {
    const result = object(item) ? inspect(item) : invalid(location);
    if (!result) return;
    issue = worst(issue, result);
  }
  return issue;
}
function externalRange(value) {
  if (typeof value !== "string" || value.length > 4096 || !/^vers:[a-z][a-z0-9.+-]*\//.test(value)) return false;
  const constraints = value.slice(value.indexOf("/") + 1).trim();
  return constraints === "*" || constraints.split("|").every((part) => /^(?:<=|>=|!=|<|>|=)?\s*[^\s<>=!|/*]+$/.test(part.trim()));
}
var BRANCH = /^(?:main$|master$|HEAD$|refs\/(?:heads|remotes)\/)/i;
var RANGE = /^(?:[\^~!*]|vers:|[[(][^,]*,)|[<>]|\|\||,\s*[=~!^]|\.[*x+](?:[.-]|$)|\s-\s+v?\d|\$\{/i;
function identity({ data, path }, format, product = false) {
  const attr = format === "SPDX-2.3" ? "versionInfo" : "version";
  const version = data[attr];
  let versionIssue = field(version, path + "/" + attr);
  if (format === "CycloneDX-1.7") {
    if (data.isExternal !== void 0 && (typeof data.isExternal !== "boolean" || product && data.isExternal)) {
      return invalid(path + "/isExternal");
    }
    if (data.versionRange !== void 0) {
      const location = path + "/versionRange";
      versionIssue = data.isExternal === true && version === void 0 && externalRange(data.versionRange) ? { state: "manual", reason: "external_version_range", location } : invalid(location);
    }
  }
  if (!versionIssue) {
    const text = version.trim();
    if (BRANCH.test(text)) versionIssue = unclear(path + "/" + attr, "branch_ref");
    else if (!/\d/.test(text) || RANGE.test(text)) versionIssue = unclear(path + "/" + attr);
  }
  return worst(field(data.name, path + "/name"), versionIssue);
}
function timestamp(value, location) {
  const issue = field(value, location);
  if (issue) return issue;
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value) || Number.isNaN(Date.parse(value)) || Number(value.slice(11, 13)) > 23) return invalid(location);
  const day = value.slice(0, 10);
  if (new Date(day).toISOString().slice(0, 10) !== day) return invalid(location);
}
function tool(doc, spdx) {
  if (spdx) {
    const path2 = "/creationInfo/creators";
    const creators = doc.creationInfo?.creators;
    if (empty(creators)) return missing(path2);
    if (!Array.isArray(creators)) return invalid(path2);
    let found = false;
    for (const value of creators) {
      if (typeof value !== "string" || !value.startsWith("Tool:")) continue;
      const token = value.slice(5).trim();
      if (!token) continue;
      found = true;
      if (token.slice(1).search(/[- /@]v?\d+(?:\.\d+)+(?:[-+.\s]|$)/i) !== -1) return;
    }
    return found ? unclear(path2) : missing(path2);
  }
  const tools = doc.metadata?.tools;
  const path = "/metadata/tools";
  if (!empty(tools) && !object(tools) && !Array.isArray(tools)) return invalid(path);
  const items = Array.isArray(tools) ? tools : [...tools?.components ?? [], ...tools?.services ?? []];
  return alternative(
    items,
    path,
    (item) => worst(known(item.name, path), known(item.version, path))
  );
}
function provenance(doc, spdx) {
  const time = spdx ? timestamp(doc.creationInfo?.created, "/creationInfo/created") : timestamp(doc.metadata?.timestamp, "/metadata/timestamp");
  return worst(time, tool(doc, spdx));
}
var namespaced = /* @__PURE__ */ new Set(["bitbucket", "composer", "deb", "github", "gitlab", "rpm"]);
function inspectPurl(value, path) {
  const problem = field(value, path);
  if (problem) return problem;
  if (value.length > 8192) return unclear(path);
  if (/\s/.test(value) || !/^pkg:[a-z][a-z0-9.+-]*\//i.test(value)) return invalid(path);
  try {
    const purl = import_packageurl_js.PackageURL.fromString(value);
    if (!purl.name.trim() || namespaced.has(purl.type) && !purl.namespace?.trim()) return invalid(path);
    if (purl.type === "generic") return unclear(path);
  } catch {
    return invalid(path);
  }
}
function identifier({ data, path }, spdx) {
  if (!spdx) return inspectPurl(data.purl, path + "/purl");
  const loc = path + "/externalRefs";
  if (empty(data.externalRefs)) return missing(loc);
  if (!Array.isArray(data.externalRefs)) return invalid(loc);
  let issue;
  for (const [index, ref] of data.externalRefs.entries()) {
    if (!object(ref)) return invalid(loc);
    if (typeof ref.referenceType !== "string" || ref.referenceType.toLowerCase() !== "purl") continue;
    const result = inspectPurl(ref.referenceLocator, loc + "/" + index + "/referenceLocator");
    if (!result) return;
    issue = worst(issue, result);
  }
  return issue ?? missing(loc);
}
function license({ data, path }, spdx) {
  const loc = path + "/licenses";
  if (!spdx) {
    return alternative(data.licenses, loc, (item) => {
      if (!empty(item.expression)) return known(item.expression, loc);
      if (empty(item.license)) return missing(loc);
      if (!object(item.license)) return invalid(loc);
      return known(empty(item.license.id) ? item.license.name : item.license.id, loc);
    });
  }
  const declared = known(data.licenseDeclared, path + "/licenseDeclared");
  const concluded = known(data.licenseConcluded, path + "/licenseConcluded");
  if (!declared && !concluded && data.licenseDeclared.trim() !== data.licenseConcluded.trim()) {
    return unclear(path + "/licenseConcluded");
  }
  if (!declared || !concluded) return;
  if (declared.state === "invalid" || concluded.state === "invalid") return worst(declared, concluded);
  return declared.state !== "missing" || concluded.state === "missing" ? declared : concluded;
}
function supplier({ data, path }, spdx) {
  const loc = path + "/supplier";
  const source = data.supplier;
  if (empty(source)) return missing(loc);
  if (spdx) {
    if (typeof source !== "string") return invalid(loc);
    return known(source.trim().replace(/^(?:Person|Organization):\s*/i, ""), loc);
  }
  return object(source) ? known(source.name, loc + "/name") : invalid(loc);
}
function checksum({ data, path }, spdx) {
  const attr = spdx ? "checksums" : "hashes";
  const loc = path + "/" + attr;
  return alternative(data[attr], loc, (item) => {
    const algorithm = spdx ? item.algorithm : item.alg;
    const value = spdx ? item.checksumValue : item.content;
    if (typeof algorithm !== "string" || !algorithm.trim()) return invalid(loc);
    const bits = /^SHA-?(256|384|512)$/i.exec(algorithm);
    if (!bits) return unclear(loc);
    if (typeof value !== "string" || value.length !== Number(bits[1]) / 4 || !/^[a-f\d]+$/i.test(value)) return invalid(loc);
  });
}

// packages/core/src/cisa.ts
var manual = (location, reason) => ({ state: "manual", location, reason });
function partyName(value) {
  const name = value.trim().replace(/^(?:Organization|Person):\s*/i, "");
  const at = name.lastIndexOf("(");
  if (at >= 0 && name.endsWith(")") && name.includes("@", at)) return name.slice(0, at).trim();
  return name;
}
function party(value, location) {
  return object(value) ? known(value.name, location + "/name") : value === void 0 ? missing(location) : invalid(location);
}
function producer(entry, format, manufacture) {
  const { data, path } = entry;
  const spdx = format === "SPDX-2.3";
  let issue;
  if (spdx) {
    const loc = path + "/originator";
    const origin = data.originator;
    issue = typeof origin === "string" ? known(partyName(origin), loc) : field(origin, loc);
    if (!issue && !/^(?:Organization|Person):/i.test(origin.trim())) issue = unclear(loc);
  } else if (format === "CycloneDX-1.5") {
    issue = known(data.author, path + "/author");
    if (issue && manufacture !== void 0) {
      const problem = party(manufacture, "/metadata/manufacture");
      if (!problem) return;
      if (issue.state === "missing") issue = problem;
    }
  } else {
    issue = party(data.manufacturer, path + "/manufacturer");
    if (data.authors !== void 0) {
      if (!Array.isArray(data.authors) && issue) issue = invalid(path + "/authors");
      else if (issue) {
        for (const [i, person] of data.authors.entries()) {
          const at = path + "/authors/" + i;
          const problem = party(person, at);
          if (!problem) return;
          if (issue.state === "missing") issue = problem;
        }
      }
    }
  }
  if (!issue || issue.state !== "missing") return issue;
  const delivery = supplier(entry, spdx);
  if (!delivery) return manual(path + "/supplier", "producer_unconfirmed");
  return delivery.state === "unknown" ? delivery : issue;
}
function cpe(value, path, type) {
  const issue = field(value, path);
  if (issue) return issue;
  const text = value;
  if (text.length > 4096 || /\s/.test(text)) return invalid(path);
  if (type !== "cpe23type" && text.startsWith("cpe:/")) {
    const parts2 = text.slice(5).split(":");
    return parts2.length >= 3 && parts2.length <= 7 && /^[aho]$/.test(parts2[0]) && parts2[1] && parts2[2] && !/^[*-]$/.test(parts2[2]) ? void 0 : invalid(path);
  }
  if (type === "cpe22type" || !text.startsWith("cpe:2.3:")) return invalid(path);
  const parts = text.slice(8).replace(/\\./g, "_").split(":");
  if (parts.length !== 11 || !/^[aho]$/.test(parts[0]) || parts.some((p) => !p || p.includes("\\")) || /^[*-]$/.test(parts[2])) return invalid(path);
}
function identification(entry, spdx) {
  const { data, path } = entry;
  const purl = identifier(entry, spdx);
  if (!purl) return;
  let fallback;
  if (spdx && Array.isArray(data.externalRefs)) {
    for (const [i, ref] of data.externalRefs.entries()) {
      if (!object(ref) || typeof ref.referenceType !== "string") continue;
      const type = ref.referenceType.toLowerCase();
      const at = path + "/externalRefs/" + i + "/referenceLocator";
      if (type === "cpe22type" || type === "cpe23type") {
        const issue = cpe(ref.referenceLocator, at, type);
        if (!issue) return;
        fallback = issue;
      } else if (["swh", "gitoid", "swid", "uuid"].includes(type) && !field(ref.referenceLocator, at)) {
        fallback ??= manual(at, "identifier_review");
      }
    }
  } else if (!spdx) {
    if (data.cpe !== void 0) {
      fallback = cpe(data.cpe, path + "/cpe");
      if (!fallback) return;
    }
    if (object(data.swid) && !field(data.swid.tagId, path + "/swid")) {
      fallback ??= manual(path + "/swid", "identifier_review");
    }
    for (const key of ["swhid", "omniborId"]) {
      if (Array.isArray(data[key]) && data[key].some((id) => !field(id, path))) {
        fallback ??= manual(path, "identifier_review");
      }
    }
  }
  return purl.state === "missing" ? fallback ?? purl : purl;
}
var defaultCreators = { syft: "anchore, inc", trivy: "aquasecurity" };
function author(doc, format) {
  const spdx = format === "SPDX-2.3";
  const loc = spdx ? "/creationInfo/creators" : "/metadata/authors";
  const tools = /* @__PURE__ */ new Set();
  function normalized(value) {
    return value.trim().toLowerCase().replace(/\s+/g, " ");
  }
  function addTool(name) {
    tools.add(name);
    if (Object.hasOwn(defaultCreators, name)) tools.add(defaultCreators[name]);
  }
  let issue = missing(loc);
  function candidate(value, at) {
    const problem = known(value, at);
    if (problem) {
      if (issue.state === "missing") issue = problem;
      return false;
    }
    const name = normalized(value);
    if (tools.has(name) || /^tool:/.test(name)) {
      issue = manual(at, "author_review");
      return false;
    }
    return true;
  }
  if (spdx) {
    const creators = doc.creationInfo?.creators ?? [];
    for (const creator of creators) {
      if (!creator.startsWith("Tool:")) continue;
      const name = normalized(creator.slice(5));
      addTool(name);
      addTool(name.replace(/[- /@]v?\d+(?:\.\d+)+.*$/, ""));
    }
    for (const [i, creator] of creators.entries()) {
      if (/^(?:Person|Organization):/i.test(creator.trim()) && candidate(partyName(creator), loc + "/" + i)) return;
    }
  } else {
    const meta = doc.metadata ?? {};
    const list2 = meta.tools;
    for (const t of Array.isArray(list2) ? list2 : [...list2?.components ?? [], ...list2?.services ?? []]) {
      if (typeof t.name !== "string") continue;
      const name = normalized(t.name);
      addTool(name);
      for (const vendor of [
        t.vendor,
        t.author,
        t.publisher,
        t.group,
        t.manufacturer?.name,
        t.supplier?.name,
        t.provider?.name,
        ...Array.isArray(t.authors) ? t.authors.map((a) => object(a) && a.name) : []
      ]) {
        if (typeof vendor === "string" && vendor.trim()) tools.add(normalized(vendor));
      }
      if (typeof t.version === "string") {
        for (const sep of [" ", "-", "@"]) tools.add(name + sep + normalized(t.version));
      }
    }
    if (meta.manufacturer !== void 0 && format !== "CycloneDX-1.5") {
      if (!object(meta.manufacturer)) issue = invalid("/metadata/manufacturer");
      else if (candidate(meta.manufacturer.name, "/metadata/manufacturer/name")) return;
    }
    if (meta.authors !== void 0 && !Array.isArray(meta.authors)) return invalid(loc);
    for (const [i, person] of (meta.authors ?? []).entries()) {
      if (object(person) && candidate(person.name, loc + "/" + i + "/name")) return;
      if (!object(person) && issue.state === "missing") issue = invalid(loc + "/" + i);
    }
  }
  return issue;
}
var buildPhases = /* @__PURE__ */ new Set(["pre-build", "build", "post-build"]);
var otherPhases = /* @__PURE__ */ new Set(["design", "operations", "discovery", "decommission"]);
function context(doc, spdx) {
  if (spdx) return manual("/creationInfo", "context_evidence");
  const loc = "/metadata/lifecycles";
  const stages = doc.metadata?.lifecycles;
  if (stages === void 0 || Array.isArray(stages) && !stages.length) return missing(loc);
  if (!Array.isArray(stages)) return invalid(loc);
  let review = false;
  for (const stage of stages) {
    if (!object(stage)) continue;
    if (stage.name === void 0 && buildPhases.has(stage.phase)) return;
    if (stage.name === void 0 && otherPhases.has(stage.phase)) review = true;
    if (stage.phase === void 0 && !known(stage.name, loc)) review = true;
  }
  return review ? manual(loc, "context_evidence") : invalid(loc);
}
function revision(doc, spdx) {
  if (spdx) return manual("", "revision_evidence");
  if (doc.version === void 0) return missing("/version");
  if (!Number.isSafeInteger(doc.version) || doc.version < 1) return invalid("/version");
}
function signature(doc, spdx) {
  if (spdx || doc.signature === void 0) return manual(spdx ? "" : "/signature", "signature_evidence");
  if (!object(doc.signature) || !Object.keys(doc.signature).length) return invalid("/signature");
  return manual("/signature", "signature_unverified");
}
var dependencyTypes = /* @__PURE__ */ new Set([
  "DEPENDS_ON",
  "DEPENDENCY_OF",
  "BUILD_DEPENDENCY_OF",
  "DEV_DEPENDENCY_OF",
  "OPTIONAL_DEPENDENCY_OF",
  "PROVIDED_DEPENDENCY_OF",
  "RUNTIME_DEPENDENCY_OF",
  "TEST_DEPENDENCY_OF"
]);
function dependencyEvidence(doc, spdx, inventory2) {
  if (!inventory2.components.length) return;
  const ids = /* @__PURE__ */ new Set();
  for (const entry of [...inventory2.products, ...inventory2.components]) {
    const id = entry.data[spdx ? "SPDXID" : "bom-ref"];
    if (typeof id === "string" && id.trim() && !inventory2.duplicateIds.has(id)) ids.add(id);
  }
  const edge = (a, b) => a !== b && ids.has(a) && ids.has(b);
  if (spdx) {
    for (const r of doc.relationships ?? []) {
      if (dependencyTypes.has(r.relationshipType) && edge(r.spdxElementId, r.relatedSpdxElement)) return;
    }
  } else {
    for (const r of doc.dependencies ?? []) {
      if (r.dependsOn?.some((id) => edge(r.ref, id))) return;
    }
  }
  return manual(spdx ? "/relationships" : "/dependencies", "dependency_evidence");
}

// packages/core/src/evaluate.ts
function level(profile, id, state) {
  if (state === "unknown" || state === "manual") return "warn";
  if (id === "CMP-01") return "block";
  if (profile === "skt-example" && ["DOC-01", "DOC-02", "CMP-02"].includes(id)) return "block";
  if (profile === "skai-2026" && ["CMP-03", "CMP-04"].includes(id)) return "block";
  return "warn";
}
function inventoryFor(doc, format) {
  return format === "SPDX-2.3" ? spdxInventory(doc) : cdxInventory(doc);
}
function evaluate(doc, format, profile, inventory2 = inventoryFor(doc, format)) {
  const spdx = format === "SPDX-2.3";
  const cisa = profile === "cisa-2026";
  const { products, components, relations, excludedLockfileCount } = inventory2;
  const flags = relations.slice();
  function emit(id, owner, issue) {
    if (!issue) return;
    flags.push({ id, owner, ...issue, level: level(profile, id, issue.state) });
  }
  const product = products.length === 1 ? identity(products[0], format, true) : spdx ? unclear("/packages") : missing("/metadata/component");
  emit("DOC-01", "release", product);
  emit("DOC-02", "build", provenance(doc, spdx));
  emit("EVD-01", "release", { state: "manual", reason: "release_evidence", location: "" });
  if (!components.length) emit("EVD-01", "build", missing(spdx ? "/packages" : "/components"));
  if (cisa) {
    emit("DOC-03", "release", author(doc, format));
    emit("DOC-04", "build", context(doc, spdx));
    emit("DOC-05", "release", revision(doc, spdx));
    emit("DOC-06", "security", signature(doc, spdx));
    emit("REL-02", "build", dependencyEvidence(doc, spdx, inventory2));
  }
  const target = cisa && products.length === 1 ? products[0] : void 0;
  for (const component of target ? [target, ...components] : components) {
    if (component !== target) emit("CMP-01", "build", identity(component, format));
    if (cisa) {
      emit("CMP-06", "supplier", producer(component, format, component === target ? doc.metadata?.manufacture : void 0));
      emit("CMP-07", "build", identification(component, spdx));
    } else {
      const purl = identifier(component, spdx);
      if (profile === "skt-example" && purl?.state === "missing") {
        emit("CMP-02", "supplier", { state: "manual", reason: "purl_exception", location: purl.location });
      } else emit("CMP-02", "build", purl);
      emit("CMP-04", "supplier", supplier(component, spdx));
    }
    emit("CMP-03", "legal", license(component, spdx));
    emit("CMP-05", "build", checksum(component, spdx));
    if (profile === "skai-2026") {
      emit("EVD-02", "supplier", { state: "manual", reason: "eol_evidence", location: component.path });
    }
  }
  return { productCount: products.length, componentCount: components.length, excludedLockfileCount, flags };
}

// packages/core/src/input.ts
var MAX_BYTES = 10 * 1024 * 1024;
var MAX_DEPTH = 64;
var MAX_COMPLEXITY = 1e6;
var MAX_COMPONENTS = 1e4;
var MAX_RELATIONS = 5e4;
var CYCLONEDX = /* @__PURE__ */ new Map([["1.5", "CycloneDX-1.5"], ["1.6", "CycloneDX-1.6"], ["1.7", "CycloneDX-1.7"]]);
function decode(input) {
  if (typeof input === "string") {
    if (input.length > MAX_BYTES || new TextEncoder().encode(input).length > MAX_BYTES) {
      throw new InputError("SIZE");
    }
    return input.startsWith("\uFEFF") ? input.slice(1) : input;
  }
  if (input.byteLength > MAX_BYTES) throw new InputError("SIZE");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(input);
  } catch {
    throw new InputError("UTF8");
  }
}
function preflight(text) {
  const stack = [];
  let work = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      const start = i;
      let escaped = false;
      while (++i < text.length && text[i] !== '"') {
        if (text[i] === "\\") {
          escaped = true;
          i++;
        }
      }
      if (i >= text.length) throw new InputError("JSON");
      const keys = stack[stack.length - 1];
      if (!keys) continue;
      let next = i + 1;
      while (next < text.length && /[ \t\r\n]/.test(text[next])) next++;
      if (text[next] !== ":") continue;
      const key = escaped ? JSON.parse(text.slice(start, i + 1)) : text.slice(start + 1, i);
      if (keys.has(key)) throw new InputError("DUPLICATE_KEY");
      keys.add(key);
    } else if (c === "[" || c === "{") {
      if (stack.length >= MAX_DEPTH) throw new InputError("DEPTH");
      if (++work > MAX_COMPLEXITY) throw new InputError("COMPLEXITY");
      stack.push(c === "{" ? /* @__PURE__ */ new Set() : null);
    } else if (c === "]" || c === "}") {
      if (!stack.length || stack.pop() === null !== (c === "]")) throw new InputError("JSON");
    } else if (c === "," && ++work > MAX_COMPLEXITY) {
      throw new InputError("COMPLEXITY");
    }
  }
}
function object2(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new InputError("STRUCTURE");
}
function list(value) {
  if (value === void 0) return [];
  if (!Array.isArray(value)) throw new InputError("STRUCTURE");
  return value;
}
function records(value) {
  const entries2 = list(value);
  for (const entry of entries2) object2(entry);
  return entries2;
}
function strings(value) {
  const entries2 = list(value);
  for (const entry of entries2) {
    if (typeof entry !== "string") throw new InputError("STRUCTURE");
  }
  return entries2;
}
function checkSpdx(doc) {
  if (records(doc.packages).length > MAX_COMPONENTS) throw new InputError("COMPONENTS");
  if (records(doc.relationships).length > MAX_RELATIONS || strings(doc.documentDescribes).length > MAX_RELATIONS) throw new InputError("RELATIONS");
  records(doc.files);
  records(doc.snippets);
  if (doc.creationInfo !== void 0) {
    object2(doc.creationInfo);
    strings(doc.creationInfo.creators);
  }
}
function checkCyclone(doc) {
  let componentCount = 0;
  function components(parent) {
    const children = records(parent.components);
    componentCount += children.length;
    if (componentCount > MAX_COMPONENTS) throw new InputError("COMPONENTS");
    for (const child of children) components(child);
  }
  function services(parent) {
    for (const service of records(parent.services)) services(service);
  }
  components(doc);
  services(doc);
  if (doc.metadata !== void 0) {
    object2(doc.metadata);
    const { component, tools } = doc.metadata;
    if (component !== void 0) {
      object2(component);
      components(component);
    }
    if (tools !== void 0) {
      if (Array.isArray(tools)) records(tools);
      else {
        object2(tools);
        components(tools);
        services(tools);
      }
    }
  }
  const dependencies = records(doc.dependencies);
  if (dependencies.length > MAX_RELATIONS) throw new InputError("RELATIONS");
  let edges = 0;
  for (const dependency of dependencies) {
    edges += strings(dependency.dependsOn).length + strings(dependency.provides).length;
    if (edges > MAX_RELATIONS) throw new InputError("RELATIONS");
  }
}
function parseInput(input) {
  const text = decode(input);
  let raw;
  try {
    preflight(text);
    raw = JSON.parse(text);
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError("JSON");
  }
  object2(raw);
  if (raw.sbom_url !== void 0 && raw.sbom === void 0) throw new InputError("NOT_READY");
  let doc = raw;
  if (raw.sbom !== void 0) {
    if (Object.keys(raw).length !== 1 || !raw.sbom || typeof raw.sbom !== "object" || Array.isArray(raw.sbom) || raw.sbom.spdxVersion === void 0 || raw.sbom.sbom !== void 0) {
      throw new InputError("WRAPPER");
    }
    doc = raw.sbom;
  }
  if (doc.spdxVersion !== void 0 && doc.bomFormat !== void 0) throw new InputError("FORMAT");
  if (doc.spdxVersion !== void 0) {
    if (doc.spdxVersion !== "SPDX-2.3") throw new InputError("VERSION");
    checkSpdx(doc);
    return { doc, format: "SPDX-2.3" };
  }
  if (doc.bomFormat === "CycloneDX") {
    const format = CYCLONEDX.get(doc.specVersion);
    if (!format) throw new InputError("VERSION");
    checkCyclone(doc);
    return { doc, format };
  }
  throw new InputError("FORMAT");
}

// packages/core/src/privacy.ts
var PUBLIC_KEYS = /* @__PURE__ */ new Set([
  "packages",
  "components",
  "component",
  "metadata",
  "properties",
  "value",
  "name",
  "versionInfo",
  "version",
  "versionRange",
  "isExternal",
  "checksums",
  "hashes",
  "purl",
  "supplier",
  "licenses",
  "licenseDeclared",
  "licenseConcluded",
  "externalRefs",
  "relationships",
  "dependencies",
  "creationInfo",
  "timestamp",
  "created",
  "tools",
  "creators",
  "documentDescribes",
  "SPDXID",
  "bom-ref",
  "ref",
  "dependsOn",
  "externalReferences",
  "url",
  "email",
  "authors",
  "description",
  "downloadLocation",
  "referenceLocator",
  "type",
  "files",
  "services",
  "copyrightText"
]);
var POLICY_KEYS = /* @__PURE__ */ new Set(["originator", "manufacturer", "manufacture", "author", "cpe", "signature", "lifecycles", "swid"]);
function safeLocation(path) {
  if (!path.startsWith("/")) return "";
  const safe = [];
  for (const part of path.slice(1).split("/")) {
    if (!PUBLIC_KEYS.has(part) && !POLICY_KEYS.has(part) && !/^(?:0|[1-9][0-9]{0,5})$/.test(part)) break;
    safe.push(part);
  }
  return safe.length ? "/" + safe.join("/") : "";
}
var EMAIL = /(?:^|[^a-z0-9._+%-])(?!git@[\w.-]+:[^\s@])[a-z0-9_%+-][a-z0-9._+%-]{0,63}@(?:[a-z0-9][a-z0-9-]{0,62}\.){1,32}[a-z]{2,63}(?![a-z0-9-]|\.[a-z0-9])/i;
var HOME = /(?:^|[\s"'(=:;,@]|file:\/\/)(?:[a-z]:[\\/]+users[\\/]+|(?:(?:\/(?:mnt|cygdrive))?\/[a-z])?\/(?:home|users)\/)[^\\/\s]+/i;
var INTERNAL = /[a-z0-9]\.(?:internal|local)(?![a-z0-9_-]|\.[a-z0-9_-])/i;
var PRIVATE_IP = /(?:^|[^a-z0-9_.-])((?:10|172\.(?:1[6-9]|2[0-9]|3[01])|192\.168)(?:\.\d{1,3}){2,3})(?![a-z0-9_-]|\.\d)/gi;
var USERINFO = /(?<![a-z])[a-z][a-z0-9+.-]{0,31}:\/\/([^\s<>"/?#\\]*)@(?!sha(?:256|384|512):[0-9a-f]{32})/gi;
var DOMAIN_LOGIN = /(?<=[a-z0-9+.-]):\/\/[^\s:/@?#"'<>\\]{0,64}\\[^\s:/@?#"'<>\\]{0,256}:([^\s"'<>@]{1,256})@(?=[a-z0-9[])/gi;
var HOST = /(?:[a-z0-9-]{1,63}\.){1,32}[a-z]{2,63}(?![a-z0-9-])|\d{1,3}(?:\.\d{1,3}){3}(?![\d.])|[a-z0-9.-]{1,253}(?::\d|\/)|\[/;
var LOOSE_LOGIN = new RegExp(
  /(?<=[a-z0-9+.-]):\/\/(?!\[)[^\s:/@?#"'<>\\]{0,256}:(?!(?<=:\/\/[a-z]:)\/|\d{1,5}(?!\w))/.source + /([^\s"'<>@]{1,256})(?<!\.git)@(?!sha(?:256|384|512):)/.source + "(?=" + HOST.source + ")",
  "gi"
);
var ORACLE_LOGIN = /jdbc:oracle:(?:thin|oci8?):[^\s/@"'<>]{1,128}\/([^\s@"'<>]{1,128})@/gi;
var SERVICE_LOGIN = new RegExp(
  /(?<![a-z])(?:postgres(?:ql)?|mysql|mariadb|sqlserver|mssql|mongodb(?:\+srv)?|rediss?|amqps?|mqtts?|ldaps?|smtps?)/.source + /:\/\/(?!\[)[^\s:/@?#"'<>\\]{0,256}:(?!\d{1,5}(?!\w))((?:(?!:\/\/)[^\s"'<>]){1,256})@(?=[a-z0-9[])/.source,
  "gi"
);
var PASSWORD_PARAM = /[?&;](?:[a-z0-9]{1,32}[_.-]){0,4}(?:password|passwd|pwd)=([^\s&;"'<>#]{1,512})/gi;
var TOKEN_PARAM = /[?&;](?:[a-z0-9]{1,32}[_.-]){0,4}(?:token|sig|signature|api[_-]?key|secret)=([\w%.~+/=-]{16,512})/gi;
var setting = (name, value) => new RegExp("(" + name + ")(?=[ \\t]{0,4}=)" + /(?<=(?:^|["'?&#,]|=[ \t]{0,4}[^\s,;=]{0,256}[ \t,])[ \t]{0,8}[\w.-]{1,72}|;[\w\s.:-]{1,72})/.source + /(?:=(?!=)|[ \t]{1,4}=[ \t]{1,4})(?:\\?["'])?/.source + "(" + value.source + ")", "gi");
var PASSWORD_SETTING = setting("password|passwd|pwd", /(?:[^\s;"'<>,&]|[,&](?![\w .-]{1,40}=|\w{2,8};)){1,512}/);
var TOKEN_SETTING = setting("(?<!publickey)token|api[_-]?key|secret", /[\w%.~+/=-]{16,512}/);
var SECRET = new RegExp("(?<![A-Za-z0-9])(?:" + [
  /gh[pousr]_(?:[A-Za-z0-9]{36}|(?:\w{1,32}_)?eyJ[\w-]{10})|github_pat_\w{22}/,
  /glpat-[\w-]{20}|gl(?:oas|dt|rt|rtr|cbt|jsrt|ptt|ft|imt|agent|wt|soat|ffct|hcat)-(?=[\w-]{0,19}[0-9A-Z])[\w-]{20}/,
  /npm_[A-Za-z0-9]{36}(?![A-Za-z0-9])|pypi-(?:AgEIcHlwaS5vcmc|AgENdGVzdC5weXBpLm9yZw)[\w-]{16}|dckr_[po]at_[\w-]{20}/,
  /(?:xox[abeprs]|xwfp|(?<=xoxe\.)xapp)-[\w-]{10}|xapp-\d-[A-Z0-9]{6,32}-\d{6}|(?:AKIA|ASIA)[0-9A-Z]{16}(?![0-9A-Z])/
].map((kind) => kind.source).join("|") + ")|" + [
  /-----BEGIN (?:[A-Z0-9]{1,16} ){0,4}PRIVATE KEY(?: BLOCK)?-----/,
  /---- BEGIN SSH2 (?:ENCRYPTED )?PRIVATE KEY ----|PuTTY-User-Key-File-\d/
].map((kind) => kind.source).join("|"));
var TOKEN = /(?:^|[_-])(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{20}/i;
var PURL_VERSION = /^(pkg:[a-z][\w.+-]*\/[^\s?#:]+)@(?![^\s?#:@/]*%(?:2f|5c))[^\s?#:@/]+(?=[?#]|$)/i;
function decoded(text) {
  if (!/%[0-7][0-9a-f]/i.test(text)) return text;
  return text.replace(/&/g, " ").replace(/(?:%[0-7][0-9a-f]){1,64}/gi, decodeURIComponent);
}
function privateAddress(text) {
  if (INTERNAL.test(text)) return true;
  for (const match of text.matchAll(PRIVATE_IP)) {
    const parts = match[1].split(".");
    if (parts.length === 4 && parts.every((p) => Number(p) <= 255)) return true;
  }
  return false;
}
var BLANK = String.raw`%[a-z_]\w*%(?![0-9a-f]{2})|x{3,}$|\.{3}|your[_-]`;
var PLACEHOLDER = new RegExp(String.raw`^(?:[<{*]|\$[{(]|${BLANK})`, "i");
var END = String.raw`[),.\]}\\]{0,4}$`;
var REFERENCE = new RegExp([
  String.raw`\$[{(]`,
  // ${DB}, ci-$(date)
  String.raw`^(?:${BLANK}|\*(?:\*|$)|\{(?:\{|.*\}|[\w.]*[[(]?$)|%\()`,
  // %DB%, ****, {password}, %(password)s
  String.raw`^[$:@]?[a-z_./-]{0,64}(?:pass|pwd|secret)[a-z_./-]{0,64}${END}`,
  // :password, your_password, form.password, /run/secrets/db
  String.raw`^(?:\$[\w:]+|[a-z_][\w.]*[[(]|null|none|true|false|%?\w|\W)?${END}`,
  // $DB, $env:DB, getenv("DB"), settings["db"], %s, ?
  String.raw`^[a-z][a-z0-9+.-]*:\/\/|^\d+[.:]\d[\w.:+~=-]*$`
  // env://DB, the version in passwd=1:4.13 and base-passwd=3.6.3
].join("|"), "i");
var placeholder = (value) => PLACEHOLDER.test(decoded(value));
var reference = (name, value) => REFERENCE.test(decoded(value)) || name === "PWD" && /^(?:[/~]|[a-z]:[\\/])/i.test(value);
var mayHoldLogin = (text) => text.includes("@") && text.includes(":");
function credential(text) {
  if (mayHoldLogin(text)) {
    for (const match of text.matchAll(USERINFO)) {
      if (/:./.test(match[1]) || TOKEN.test(match[1])) return true;
    }
    for (const pattern of [DOMAIN_LOGIN, LOOSE_LOGIN, ORACLE_LOGIN, SERVICE_LOGIN]) {
      for (const match of text.matchAll(pattern)) if (!placeholder(match[1])) return true;
    }
  }
  if (text.includes("=")) {
    for (const match of text.matchAll(PASSWORD_PARAM)) if (!placeholder(match[1])) return true;
    for (const [, name, value] of text.matchAll(PASSWORD_SETTING)) if (!reference(name, value)) return true;
    for (const match of text.matchAll(TOKEN_PARAM)) if (/\d/.test(match[1]) && !placeholder(match[1])) return true;
    for (const [, name, value] of text.matchAll(TOKEN_SETTING)) if (/\d/.test(value) && !reference(name, value)) return true;
  }
  return false;
}
function outsideLogins(text) {
  if (!mayHoldLogin(text)) return text;
  return [USERINFO, DOMAIN_LOGIN, LOOSE_LOGIN, ORACLE_LOGIN, SERVICE_LOGIN].reduce((rest, pattern) => rest.replace(pattern, " "), text);
}
function hasEmail(text) {
  const raw = outsideLogins(text);
  if (EMAIL.test(raw)) return true;
  const plain = decoded(raw);
  return plain !== raw && EMAIL.test(outsideLogins(plain));
}
function inspectPrivacy(doc) {
  const flags = [];
  function add(location, id, reason) {
    if (flags.length >= 5e4) throw new InputError("PRIVACY_LIMIT");
    flags.push({
      id,
      reason,
      location,
      owner: "security",
      state: "flagged",
      level: id === "SHR-01" ? "block" : "warn"
    });
  }
  function check2(value, location, key) {
    const original = value;
    if (value.startsWith("pkg:")) value = value.replace(PURL_VERSION, "$1");
    const plain = decoded(value);
    const forms = [.../* @__PURE__ */ new Set([value, plain, decoded(plain)])];
    if ([original, ...forms].some((text) => SECRET.test(text)) || forms.some((text) => credential(text))) {
      add(location, "SHR-01", "embedded_credential");
    }
    if (plain.includes("@") && hasEmail(value)) add(location, "SHR-03", "email");
    if ((plain.includes("/") || plain.includes("\\")) && HOME.test(plain)) {
      add(location, "SHR-02", "home_path");
    } else if (plain.includes(".") && !(["version", "versionInfo"].includes(key) && /^\d+(\.\d+){3}$/.test(plain)) && privateAddress(plain)) {
      add(location, "SHR-02", "private_host");
    }
  }
  function visit(value, location, frozen, key) {
    if (typeof value === "string") {
      check2(value, location, key);
    } else if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        visit(value[i], frozen ? location : location + "/" + i, frozen, "");
      }
    } else if (value !== null && typeof value === "object") {
      for (const field2 of Object.keys(value)) {
        const truncate = frozen || !PUBLIC_KEYS.has(field2);
        visit(value[field2], truncate ? location : location + "/" + field2, truncate, field2);
      }
    }
  }
  visit(doc, "", false, "");
  return flags;
}

// packages/core/src/index.ts
var VERSION = "0.4.1";
var POLICY_VERSION = "0.4.1";
var errors = {
  SIZE: "파일 크기가 10 MiB를 초과했습니다.",
  UTF8: "UTF-8 인코딩으로 다시 저장하세요.",
  JSON: "JSON 구문을 확인하세요.",
  DUPLICATE_KEY: "같은 객체에 중복된 키가 있습니다.",
  DEPTH: "JSON 중첩은 64단계까지 지원합니다.",
  COMPLEXITY: "JSON의 구조가 처리 한도를 넘었습니다.",
  COMPONENTS: "패키지 또는 구성요소는 10,000개까지 지원합니다.",
  RELATIONS: "관계는 50,000개까지 지원합니다.",
  STRUCTURE: "SBOM 필드의 형식이나 배열 구조를 확인하세요.",
  FORMAT: "SPDX 2.3 또는 CycloneDX 1.5·1.6·1.7 JSON 파일을 선택하세요.",
  VERSION: "이 버전은 지원하지 않습니다. SPDX 2.3 또는 CycloneDX 1.5·1.6·1.7 JSON을 사용하세요.",
  WRAPPER: "sbom 래퍼 안에 SPDX 문서 한 개만 포함하세요.",
  NOT_READY: "생성 대기 응답입니다. GitHub에서 완성된 SBOM 파일을 내려받으세요.",
  PRIVACY_LIMIT: "공개 전 검토 대상이 50,000건을 초과했습니다.",
  IO: "입력 파일 또는 읽기 권한을 확인하세요.",
  OUT: "출력할 새 폴더 경로와 쓰기 권한을 확인하세요. 기존 폴더에는 쓰지 않습니다.",
  STDOUT: "결과를 표준 출력에 끝까지 쓰지 못했습니다. 디스크의 남은 공간과 출력을 받는 명령을 확인하세요.",
  USAGE: "사용법은 --help로 확인하세요.",
  PROFILE: PROFILES.join(", ") + " 중 하나를 지정하세요.",
  INTERNAL: "검사를 완료하지 못했습니다. 파일 형식이나 실행 환경을 확인하세요."
};
function errorMessage(e) {
  const code = e instanceof InputError && Object.hasOwn(errors, e.code) ? e.code : "INTERNAL";
  return "[" + code + "] " + errors[code];
}
function group(flags) {
  const groups = /* @__PURE__ */ new Map();
  for (const { id, state, level: level2, reason, owner, location } of flags) {
    const key = [id, state, level2, reason, owner].join("|");
    const bucket = groups.get(key) ?? { finding: { id, state, level: level2, reason, owner, count: 0, locations: [] }, paths: /* @__PURE__ */ new Set() };
    bucket.finding.count++;
    bucket.paths.add(safeLocation(location));
    groups.set(key, bucket);
  }
  return [...groups.keys()].sort().map((k) => {
    const { finding, paths } = groups.get(k);
    return { ...finding, locations: [...paths].sort().slice(0, 10) };
  });
}
function prepare(input) {
  const { doc, format } = parseInput(input);
  const inventory2 = inventoryFor(doc, format);
  const privacy = group(inspectPrivacy(doc));
  const { excludedLockfileCount } = inventory2;
  const versions = { schemaVersion: "1", engineVersion: VERSION, policyVersion: POLICY_VERSION };
  const counts = {
    format,
    componentCount: inventory2.components.length,
    productCount: inventory2.products.length,
    ...excludedLockfileCount ? { excludedLockfileCount } : {}
  };
  const header = { ...versions, ...counts };
  function report(profile) {
    const { flags } = evaluate(doc, format, profile, inventory2);
    const findings = group(flags).concat(privacy.map((f) => ({ ...f, locations: [...f.locations] })));
    return {
      ...versions,
      profile,
      ...counts,
      applied: appliedRules(profile),
      findings,
      exitCode: findings.some((f) => f.level === "block") ? 1 : 0
    };
  }
  return { header, report };
}
function check(input, profile = "base") {
  if (!PROFILES.includes(profile)) throw new InputError("PROFILE");
  return prepare(input).report(profile);
}
function compare(input) {
  const { header, report } = prepare(input);
  const reports = PROFILES.map(report);
  return { ...header, reports, exitCode: reports.some((r) => r.exitCode === 1) ? 1 : 0 };
}

// packages/reports/src/index.ts
var profileNames = {
  base: "기본 점검",
  "skt-example": "SKT 공급사 예시",
  "skai-2026": "의료기기 입찰 예시",
  "cisa-2026": "CISA 2026"
};
var owners = {
  supplier: "공급사",
  release: "릴리스 담당자",
  build: "빌드 담당자",
  security: "보안 담당자",
  legal: "라이선스 담당자"
};
var titles = {
  "CMP-01": "부품 이름·버전",
  "CMP-02": "패키지 식별자(PURL)",
  "CMP-03": "라이선스 정보",
  "CMP-04": "부품별 공급자",
  "CMP-05": "부품 해시",
  "CMP-06": "부품 생산자",
  "CMP-07": "부품 식별자",
  "DOC-01": "제품 이름·버전",
  "DOC-02": "생성 일시·도구",
  "DOC-03": "SBOM 작성자",
  "DOC-04": "생성 단계",
  "DOC-05": "SBOM 개정 번호",
  "DOC-06": "작성자 서명",
  "EVD-01": "배포본 대조",
  "EVD-02": "지원 종료 근거",
  "REL-01": "내부 참조 관계",
  "REL-02": "의존 관계 기재",
  "SHR-01": "인증정보 후보",
  "SHR-02": "내부 주소·개인 경로 후보",
  "SHR-03": "이메일 후보"
};
var actions = {
  "CMP-01": "빌드 기록과 잠금 파일에서 각 부품의 정확한 이름과 버전을 확인해 주세요.",
  "CMP-02": "패키지 생태계와 네임스페이스를 확인해 올바른 PURL을 기재해 주세요.",
  "CMP-03": "배포한 버전의 라이선스 원문과 식별자를 대조해 정보를 보완해 주세요.",
  "CMP-04": "개별 부품의 공급자를 확인해 주세요. 제품 공급자를 일괄 복사하지 마세요.",
  "CMP-05": "배포한 부품의 SHA-256·384·512 중 하나를 확보해 표기를 확인해 주세요.",
  "CMP-06": "제품이나 부품을 만든 조직 또는 개발자를 확인해 주세요. 유통사가 생산자와 같은지도 확인하세요.",
  "CMP-07": "제품이나 부품을 식별할 수 있는 PURL 또는 CPE를 확인하고, 다른 식별자가 있다면 함께 기재해 주세요.",
  "DOC-01": "제출 대상 제품의 명칭과 실제 출시 버전을 확인해 주세요.",
  "DOC-02": "생성 기록에서 생성 일시, 도구명과 도구 버전을 확인해 주세요.",
  "DOC-03": "SBOM을 작성한 사람이나 조직의 이름을 확인해 주세요.",
  "DOC-04": "빌드 전·중·후 중 어느 단계에서 수집했는지 생성 기록과 대조해 주세요.",
  "DOC-05": "SBOM 자체의 개정 번호와 변경 이력을 확인해 주세요. 제품 버전과 구분하세요.",
  "DOC-06": "SBOM 작성자의 서명과 별도 서명 파일의 제공 여부를 확인해 주세요.",
  "EVD-01": "실제 납품 빌드의 직접·전이 의존성과 목록을 대조하고 빌드 ID와 검증 결과를 준비해 주세요.",
  "EVD-02": "각 부품 버전의 지원 종료 여부와 근거가 되는 공급사 자료를 준비해 주세요.",
  "REL-01": "문서 안의 고유 ID와 의존 관계 양쪽의 참조를 대조해 주세요.",
  "REL-02": "직접·전이 의존 관계를 빌드 기록과 대조하고, 관계가 없다면 그 근거를 남겨 주세요.",
  "SHR-01": "외부 공유를 멈추고 비밀번호·토큰·개인키가 실제 값인지 확인하세요. 실제 비밀이라면 사내 대응 절차에 따라 교체 여부를 결정하세요.",
  "SHR-02": "내부 정보가 외부에 필요한지 확인하고 불필요한 경우 생성 단계에서 제외해 주세요.",
  "SHR-03": "연락처 공개 범위와 저작권 고지 의무를 함께 확인하세요. 저작권 문구는 일괄 삭제하지 마세요."
};
var reasons = {
  producer_unconfirmed: "생산자 확인 필요",
  identifier_review: "다른 식별자 확인",
  author_review: "작성자 확인 필요",
  context_evidence: "생성 단계 근거 필요",
  revision_evidence: "개정 이력 필요",
  signature_evidence: "서명 근거 필요",
  signature_unverified: "서명 미검증",
  dependency_evidence: "의존 관계 확인 필요",
  external_version_range: "외부 부품의 버전 범위",
  not_provided: "미기재",
  no_assertion: "판단 유보",
  explicit_none: "없음으로 명시",
  branch_ref: "브랜치 값 확인",
  field_uncertain: "추가 확인",
  malformed: "형식 오류",
  purl_exception: "예외 여부 확인",
  id_collision: "ID 중복",
  unresolved_local_ref: "참조 대상 없음",
  release_evidence: "빌드 근거 필요",
  eol_evidence: "지원 자료 필요",
  embedded_credential: "인증정보 포함",
  private_host: "내부 주소",
  home_path: "사용자 홈 경로",
  email: "공개 범위 검토"
};
var categoryNames = { block: "필수 보완", privacy: "공개 전 검토", quality: "기재 검토", manual: "별도 확인" };
function category(f) {
  if (f.level === "block") return "block";
  if (f.id.startsWith("SHR")) return "privacy";
  if (f.state === "manual") return "manual";
  return "quality";
}
function action(f, profile) {
  if (f.reason === "producer_unconfirmed") return "기재된 공급자가 실제 생산자인지 확인하고, 개발 주체가 다르면 그 이름을 별도로 기록해 주세요.";
  if (f.reason === "identifier_review") return "기재된 식별자로 해당 제품이나 부품을 구별할 수 있는지 확인해 주세요.";
  if (f.reason === "author_review") return "생성 도구나 도구 제조사의 이름이 작성자로 기록됐는지 확인하고, SBOM을 작성한 조직이나 사람을 기재해 주세요.";
  if (f.reason === "signature_unverified") return "서명 항목을 발견했습니다. 별도 검증 도구로 서명의 유효성과 작성자 신원을 확인해 주세요.";
  if (profile === "cisa-2026" && f.id === "CMP-03") return "제품과 부품의 라이선스 식별자 또는 조건을 원문과 대조해 주세요.";
  if (profile === "cisa-2026" && f.id === "CMP-05") return "실행 가능한 제품·부품의 해시 값과 알고리즘을 확인하세요. 산출물에 접근할 수 없다면 미확인 사유를 적어 주세요.";
  if (f.reason === "external_version_range") return "실행 환경에서 제공하는 부품의 실제 버전이 지정된 범위에 드는지 확인해 주세요.";
  if (f.reason === "purl_exception") return "자체 개발 부품 등 PURL 예외인지 확인하고 해당 근거를 남겨 주세요.";
  if (f.reason === "branch_ref") return f.id === "CMP-01" ? "브랜치명이 버전으로 기록되어 있습니다. 실제 사용한 부품의 버전이나 커밋을 확인해 주세요." : "브랜치명이 기록되어 있습니다. 납품한 릴리스 태그 또는 빌드 번호를 확인해 주세요.";
  if (f.id === "CMP-01" && f.reason === "field_uncertain") return "버전이 범위, 변수 또는 ‘알 수 없음’ 같은 표시로 기록되어 있습니다. 실제 포함된 버전을 확인하고, 확인할 수 없다면 그 사유를 남겨 주세요.";
  if (f.id === "DOC-01" && f.reason === "field_uncertain") return "제품 버전이 범위나 ‘알 수 없음’ 같은 표시로 기록되어 있습니다. 납품한 릴리스의 정확한 버전을 확인해 주세요.";
  if (f.id === "EVD-01" && f.state === "missing") return "부품이 하나도 집계되지 않았습니다. 수집 범위와 생성 설정을 확인하고, 의존성이 실제로 없다면 그 근거를 남겨 주세요.";
  return actions[f.id];
}
function basis(f, p) {
  if (f.id.startsWith("SHR")) return "sbom-kr 공개 전 점검 정책 · 실제 공개 필요성은 별도 검토";
  if (f.id === "REL-01") return "sbom-kr 문서 내부 참조 일관성 점검";
  if (p === "cisa-2026") return "CISA 2026 SBOM 최소 요소 v2.1(2026-07-29) 8~13·19쪽 참고 · 비공식 점검";
  if (p === "skai-2026" && ["CMP-01", "CMP-03", "CMP-04", "EVD-01", "EVD-02"].includes(f.id)) return "스카이엑스 제안요청서(2026.10.30) 13~14쪽 참고";
  if (p === "skt-example") return "SK텔레콤 공급사 제출 가이드 1~5절 및 BomLens 공개 기준 참고";
  return "sbom-kr 기본 권고 · 제출처의 요구사항을 별도로 확인하세요.";
}
function positions(f) {
  return f.locations.map((s) => s || "문서 전체").join(", ") + (f.locations.length < f.count ? " (대표 위치)" : "");
}
var disclaimer = "비공식 참고용 · 선택 항목만 검사하며 납품 승인, 취약점 유무, 배포본 일치를 보증하지 않습니다.";
var cisaScope = "CISA 2026은 제품 후보가 하나일 때 라이선스·해시·생산자·식별자 검사에 제품도 포함합니다.";
function lockfileNote(count) {
  return "파일 항목 " + count + "개(잠금 파일 등)를 부품 집계에서 제외했습니다. 참조 관계와 공개 전 검토에는 포함했습니다.";
}
function summary(r) {
  const rows = [
    "sbom-kr " + r.engineVersion + "  /  " + profileNames[r.profile] + "  /  " + r.format,
    "제품 후보 " + r.productCount + "개 · 부품 " + r.componentCount + "개 · 적용 규칙 " + r.applied.length + "개",
    r.exitCode ? "보완 필요 (종료 1)" : "차단 항목 없음 (종료 0)"
  ];
  if (r.excludedLockfileCount) rows.push(lockfileNote(r.excludedLockfileCount));
  if (r.profile === "cisa-2026") rows.push(cisaScope);
  for (const f of r.findings) {
    rows.push(
      "",
      "[" + categoryNames[category(f)] + "] " + f.id + " " + titles[f.id] + " · " + reasons[f.reason] + " " + f.count + "건",
      "  " + positions(f),
      "  " + owners[f.owner] + " — " + action(f, r.profile)
    );
  }
  if (!r.componentCount) rows.push("부품이 없습니다. 수집 범위와 내보내기 설정을 확인하세요.");
  return [...rows, "", disclaimer, ""].join("\n");
}
function requestMarkdown(r, only) {
  const lines = ["# SBOM 보완 요청 초안", "", profileNames[r.profile] + " · " + r.format + " · 기준 버전 " + r.policyVersion, "", disclaimer, ""];
  if (r.excludedLockfileCount) lines.push(lockfileNote(r.excludedLockfileCount), "");
  if (r.profile === "cisa-2026") lines.push(cisaScope, "");
  if (!r.componentCount) lines.push("부품이 집계되지 않았습니다. 수집 범위를 확인해 주세요.", "");
  for (const who of Object.keys(owners)) {
    if (only && who !== only) continue;
    const items = r.findings.filter((f) => f.owner === who);
    if (!items.length) continue;
    lines.push("## " + owners[who] + " 확인 사항", "");
    for (const f of items) lines.push(
      "- **" + f.id + " " + titles[f.id] + "** · " + categoryNames[category(f)] + " · " + reasons[f.reason] + " " + f.count + "건",
      "  - " + action(f, r.profile),
      "  - 위치 · " + positions(f),
      "  - 근거 · " + basis(f, r.profile)
    );
    lines.push("");
  }
  lines.push("수신자에게 필요한 문단만 검토 후 전달하세요. 원본 파일은 포함하지 않았습니다.", "");
  return lines.join("\n");
}
function comparisonRows(c) {
  const ids = [...new Set(c.reports.flatMap((r) => r.applied))].sort();
  return ids.map((id) => ({
    id,
    cells: c.reports.map((r) => {
      if (!r.applied.includes(id)) return { status: "na", count: 0 };
      const findings = r.findings.filter((f) => f.id === id);
      if (!findings.length) return { status: "clear", count: 0 };
      const count = findings.reduce((total, f) => total + f.count, 0);
      const blocks = findings.reduce((total, f) => total + (f.level === "block" ? f.count : 0), 0);
      return blocks ? { status: "block", count, blocks } : { status: "warn", count };
    })
  }));
}
var statusNames = { na: "미적용", clear: "지적 없음", warn: "검토", block: "차단" };
function cellText(cell, blockLabel = "차단") {
  if (cell.status === "block") {
    const warnings = cell.count - cell.blocks;
    return blockLabel + " " + cell.blocks + "건" + (warnings ? " / 검토 " + warnings + "건" : "");
  }
  return statusNames[cell.status] + (cell.count ? " " + cell.count + "건" : "");
}
function comparisonTable(c) {
  const rows = comparisonRows(c);
  return [
    ["검사 기준", ...c.reports.map((r) => profileNames[r.profile])],
    ["종료 코드", ...c.reports.map((r) => String(r.exitCode))],
    ["차단 규칙 수", ...c.reports.map((_, i) => rows.filter((row) => row.cells[i].status === "block").length + "개")],
    ...rows.map((row) => [row.id + " " + titles[row.id], ...row.cells.map((cell) => cellText(cell))])
  ];
}
function comparisonIntro(c) {
  const lines = [
    "sbom-kr " + c.engineVersion + " · 기준 버전 " + c.policyVersion + " · " + c.format,
    "제품 후보 " + c.productCount + "개 · 부품 " + c.componentCount + "개 · " + c.reports.length + "개 기준 비교",
    c.exitCode ? "한 기준 이상에서 차단 항목 발견 (종료 1)" : "모든 기준에서 차단 항목 없음 (종료 0)"
  ];
  if (c.excludedLockfileCount) lines.push(lockfileNote(c.excludedLockfileCount));
  if (!c.componentCount) lines.push("부품이 없습니다. 수집 범위와 내보내기 설정을 확인하세요.");
  return lines;
}
var legend = [
  "각 칸은 규칙별 차단과 검토 건수를 나누어 표시합니다. 검토에는 수동 확인이 포함됩니다.",
  "미적용은 해당 기준에서 검사하지 않은 규칙입니다. 지적 없음은 적용했으나 지적이 없었다는 뜻입니다.",
  cisaScope
];
function comparisonMarkdown(c) {
  const [header, ...body] = comparisonTable(c);
  const row = (cells) => "| " + cells.join(" | ") + " |";
  return [
    "# SBOM 기준별 비교",
    "",
    ...comparisonIntro(c).map((line) => "- " + line),
    "",
    row(header),
    row(header.map(() => "---")),
    ...body.map(row),
    "",
    ...legend,
    "",
    disclaimer,
    ""
  ].join("\n");
}
function comparisonSummary(c) {
  const table = comparisonTable(c);
  const width = (s) => s.replace(/[가-힣]/g, "  ").length;
  const widths = table[0].map((_, i) => Math.max(...table.map((row) => width(row[i]))));
  const format = (row) => row.map((s, i) => s + " ".repeat(widths[i] - width(s))).join("  ").trimEnd();
  return [
    "SBOM 기준별 비교",
    ...comparisonIntro(c),
    "",
    format(table[0]),
    widths.map((n) => "-".repeat(n)).join("  "),
    ...table.slice(1).map(format),
    "",
    ...legend,
    "",
    disclaimer,
    ""
  ].join("\n");
}

// contracts/inputs/supplier.cdx.json
var supplier_cdx_default = {
  bomFormat: "CycloneDX",
  specVersion: "1.6",
  serialNumber: "urn:uuid:c32922f0-beff-4f69-ac2e-06333f802a30",
  version: 1,
  metadata: {
    timestamp: "2026-10-31T08:30:00Z",
    tools: {
      components: [
        {
          type: "application",
          name: "example-generator",
          version: "1.0.0"
        }
      ]
    },
    component: {
      type: "application",
      "bom-ref": "app",
      name: "example-app",
      version: "1.2.0"
    },
    supplier: {
      name: "Example Delivery"
    },
    properties: [
      {
        name: "example:buildDir",
        value: "/home/synthetic-user/build/example-app"
      }
    ]
  },
  components: [
    {
      type: "library",
      "bom-ref": "lib-one",
      name: "demo-one",
      version: "1.0.0",
      purl: "pkg:npm/demo-one@1.0.0",
      supplier: {
        name: "Example Publisher"
      },
      licenses: [
        {
          license: {
            id: "MIT"
          }
        }
      ],
      hashes: [
        {
          alg: "SHA-256",
          content: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
        }
      ]
    },
    {
      type: "library",
      "bom-ref": "lib-two",
      name: "demo-two",
      version: "1.0.0",
      purl: "pkg:npm/demo-two@1.0.0",
      licenses: [
        {
          license: {
            id: "MIT"
          }
        }
      ],
      hashes: [
        {
          alg: "SHA-256",
          content: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
        }
      ]
    }
  ],
  dependencies: [
    {
      ref: "app",
      dependsOn: [
        "lib-one"
      ]
    },
    {
      ref: "lib-one",
      dependsOn: [
        "lib-two"
      ]
    },
    {
      ref: "lib-two",
      dependsOn: []
    }
  ]
};

// apps/cli/src/main.ts
var help = [
  "sbom-kr · SBOM 제출 전 점검",
  "",
  "  sbom-kr demo [옵션]",
  "  sbom-kr check <로컬 JSON 파일> [옵션]",
  "  sbom-kr compare <로컬 JSON 파일> [--json] [--out <새 폴더>]",
  "",
  "  --profile <기준>   " + PROFILES.join(" | ") + " (기본 base)",
  "  --compare          demo 또는 check에서 모든 기준 비교. --profile과 함께 쓸 수 없습니다.",
  "  --out <새 폴더>    단일 검사 시 report.json 및 request.md 저장",
  "                     비교 시 comparison.json 및 comparison.md 저장",
  "  --json             표준 출력에 검사 결과 JSON만 표시",
  "  -h, --help         도움말",
  "  --version          버전",
  "",
  "지원 형식  SPDX 2.3 JSON, CycloneDX 1.5·1.6·1.7 JSON (최대 10 MiB)",
  "종료 코드  0 차단 없음 · 1 차단 항목 있음 · 2 입력 또는 실행 오류",
  "비교 시 한 기준에서라도 차단 항목이 있으면 1을 반환합니다.",
  "미확인 항목은 담당자가 검토해 주세요. 이 도구는 공식 인증을 제공하지 않습니다."
].join("\n");
function options(args) {
  try {
    const parsed = parseArgs({
      args,
      tokens: true,
      allowPositionals: true,
      options: {
        profile: { type: "string" },
        out: { type: "string" },
        json: { type: "boolean" },
        compare: { type: "boolean" }
      }
    });
    const names = parsed.tokens.flatMap((token) => token.kind === "option" ? [token.name] : []);
    if (new Set(names).size !== names.length || parsed.values.out === "") throw new InputError("USAGE");
    return parsed;
  } catch {
    throw new InputError("USAGE");
  }
}
function local(path) {
  return !/^(?:[\\/]{2}|[a-z][a-z\d+.-]+:)/i.test(path);
}
function readLocal(path) {
  if (!local(path)) throw new InputError("IO");
  try {
    const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
    try {
      const info = fstatSync(fd);
      if (!info.isFile()) throw new InputError("IO");
      if (info.size > MAX_BYTES) throw new InputError("SIZE");
      const buffer = Buffer.alloc(info.size + 1);
      let used = 0;
      while (used < buffer.length) {
        const bytes = readSync(fd, buffer, used, buffer.length - used, null);
        if (!bytes) break;
        used += bytes;
      }
      if (used !== info.size) throw new InputError("IO");
      return buffer.subarray(0, used);
    } finally {
      closeSync(fd);
    }
  } catch (error) {
    throw error instanceof InputError ? error : new InputError("IO");
  }
}
function save(dir, names, json, markdown) {
  if (!local(dir)) throw new InputError("OUT");
  try {
    mkdirSync(dir, { mode: 448 });
    const exclusive = { flag: "wx", mode: 384 };
    writeFileSync(join(dir, names[0]), json, exclusive);
    writeFileSync(join(dir, names[1]), markdown, exclusive);
  } catch {
    throw new InputError("OUT");
  }
}
function main(args) {
  if (args.length === 1 && ["-h", "--help", "--version"].includes(args[0])) {
    console.log(args[0] === "--version" ? VERSION : help);
    return 0;
  }
  const { positionals, values } = options(args);
  const [command, file] = positionals;
  if (!(command === "demo" && positionals.length === 1) && !((command === "check" || command === "compare") && positionals.length === 2 && file)) {
    throw new InputError("USAGE");
  }
  const comparing = command === "compare" || values.compare;
  if (command === "compare" && values.compare || comparing && values.profile !== void 0) {
    throw new InputError("USAGE");
  }
  const profile = values.profile ?? "base";
  if (!PROFILES.includes(profile)) throw new InputError("PROFILE");
  const input = command === "demo" ? JSON.stringify(supplier_cdx_default) : readLocal(file);
  const report = comparing ? compare(input) : check(input, profile);
  const multi = "reports" in report;
  const names = multi ? ["comparison.json", "comparison.md"] : ["report.json", "request.md"];
  const json = values.json || values.out ? JSON.stringify(report, null, 2) + "\n" : "";
  if (values.out) save(values.out, names, json, multi ? comparisonMarkdown(report) : requestMarkdown(report));
  if (values.json) process.stdout.write(json);
  else {
    console.log(multi ? comparisonSummary(report) : summary(report));
    if (values.out) console.log("보고서를 저장했습니다. " + names.join(" · "));
  }
  return report.exitCode;
}
process.stdout.on("error", () => {
  if (process.exitCode === 2) return;
  process.exitCode = 2;
  console.error("sbom-kr · " + errorMessage(new InputError("STDOUT")));
});
try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  process.exitCode = 2;
  console.error("sbom-kr · " + errorMessage(error));
}
