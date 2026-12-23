// 导入投影类、底层变换函数与坐标点归一化工具，并预创建默认的 WGS84 投影实例
import proj from './Proj';
import { transformInternal } from './transform';
import toPoint from './common/toPoint';
var wgs84 = proj('WGS84');

/**
 * 对象形式的坐标类型（支持二维 x/y，以及可选的高程 z 和量测值 m）
 * @typedef {{x: number, y: number, z?: number, m?: number}} InterfaceCoordinates
 */

/**
 * 通用坐标类型：支持数组 [x, y, ...] 或对象 { x, y, ... }
 * @typedef {Array<number> | InterfaceCoordinates} TemplateCoordinates
 */

/**
 * 坐标转换器对象：不传坐标时由 proj4() 返回，支持正算、反算
 * @typedef {Object} Converter
 * @property {<T extends TemplateCoordinates>(coordinates: T, enforceAxis?: boolean) => T} forward
 * @property {<T extends TemplateCoordinates>(coordinates: T, enforceAxis?: boolean) => T} inverse
 * @property {proj} [oProj] 仅单投影模式（默认源投影为 WGS84）下挂载，供 checkProj 复用目标投影实例
 */

/**
 * PROJJSON 格式的坐标系定义结构（OGC/PROJ 标准 JSON 表示）
 * @typedef {Object} PROJJSONDefinition
 * @property {string} [$schema]
 * @property {string} type
 * @property {string} [name]
 * @property {{authority: string, code: number}} [id]
 * @property {string} [scope]
 * @property {string} [area]
 * @property {{south_latitude: number, west_longitude: number, north_latitude: number, east_longitude: number}} [bbox]
 * @property {PROJJSONDefinition[]} [components]
 * @property {{type: string, name: string}} [datum]
 * @property {{
 *   name: string,
 *   members: Array<{
 *     name: string,
 *     id?: {authority: string, code: number}
 *   }>,
 *   ellipsoid?: {
 *     name: string,
 *     semi_major_axis: number,
 *     inverse_flattening?: number
 *   },
 *   accuracy?: string,
 *   id?: {authority: string, code: number}
 * }} [datum_ensemble]
 * @property {{
 *   subtype: string,
 *   axis: Array<{
 *     name: string,
 *     abbreviation?: string,
 *     direction: string,
 *     unit: string
 *   }>
 * }} [coordinate_system]
 * @property {{
 *   name: string,
 *   method: {name: string},
 *   parameters: Array<{
 *     name: string,
 *     value: number,
 *     unit?: string
 *   }>
 * }} [conversion]
 * @property {{
 *   name: string,
 *   method: {name: string},
 *   parameters: Array<{
 *     name: string,
 *     value: number,
 *     unit?: string,
 *     type?: string,
 *     file_name?: string
 *   }>
 * }} [transformation]
 */

/**
 * 执行实际坐标转换，并严格保持返回值与输入坐标的格式一致（数组进数组出，对象进对象出）
 * 额外字段（如数组第 3 位及之后的元素、对象上的自定义属性）会尽量原样透传
 * @template {TemplateCoordinates} T
 * @param {proj} from 源投影实例
 * @param {proj} to 目标投影实例
 * @param {T} coords 输入坐标（数组或对象）
 * @param {boolean} [enforceAxis] 是否强制按投影定义的轴顺序（axis）处理坐标
 * @returns {T}
 */
function transformer(from, to, coords, enforceAxis) {
  var out, geocent, keys;
  if (Array.isArray(coords)) {
    // 1. 数组形式坐标：先转为点对象进行内部变换，失败时兜底返回 NaN
    out = transformInternal(from, to, toPoint(coords), enforceAxis) || { x: NaN, y: NaN };
    if (coords.length > 2) {
      // 地心坐标系（geocent）的 z 轴参与三维空间变换，需特殊判断
      geocent = (typeof from.name !== 'undefined' && from.name === 'geocent') || (typeof to.name !== 'undefined' && to.name === 'geocent');
      if (geocent) {
        if (typeof out.z === 'number') {
          // 地心转换产生有效 z 时使用变换后的 z，并拼接第 4 位及之后的附加数据（如 m 值）
          return /** @type {T} */ ([out.x, out.y, out.z].concat(coords.slice(3)));
        }
        return /** @type {T} */ ([out.x, out.y, coords[2]].concat(coords.slice(3)));
      }
      if (enforceAxis && typeof out.z === 'number') {
        // 强制轴顺序且变换输出了有效 z 时，采用变换后的 z
        return /** @type {T} */ ([out.x, out.y, out.z].concat(coords.slice(3)));
      }
      // 普通平面/地理投影转换只更新 x/y，原样保留原数组第 3 位及之后的元素
      return /** @type {T} */ ([out.x, out.y].concat(coords.slice(2)));
    }
    return /** @type {T} */ ([out.x, out.y]);
  } else {
    // 2. 对象形式坐标：提取 x/y/z/m 传入内部变换，避免直接修改原对象
    out = transformInternal(from, to, { x: coords.x, y: coords.y, z: coords.z, m: coords.m }, enforceAxis) || { x: NaN, y: NaN };
    keys = Object.keys(coords);
    if (keys.length === 2) {
      // 仅含两个字段（通常为 x/y）时直接返回结果，减少后续遍历开销
      return /** @type {T} */ (out);
    }
    geocent = (typeof from.name !== 'undefined' && from.name === 'geocent') || (typeof to.name !== 'undefined' && to.name === 'geocent');
    // 将原对象上的其他自定义属性透传到输出对象中
    keys.forEach(function (key) {
      if (key === 'x' || key === 'y') {
        return;
      }
      // 若为地心转换或启用了 enforceAxis，保留变换计算出的 out.z，不被原 coords.z 覆盖
      if (key === 'z' && (geocent || enforceAxis)) {
        return;
      }
      out[key] = coords[key];
    });
    return /** @type {T} */ (out);
  }
}

/**
 * 将各种形态的投影入参统一归一化为 Proj 实例
 * 支持：Proj 实例、单投影模式下返回的 Converter 对象（取其 oProj）、EPSG/WKT/PROJ 字符串或 PROJJSON
 * @param {proj | string | PROJJSONDefinition | Converter} item
 * @returns {import('./Proj').default}
 */
function checkProj(item) {
  if (item instanceof proj) {
    return item;
  }
  if (typeof item === 'object' && 'oProj' in item) {
    return item.oProj;
  }
  return proj(/** @type {string | PROJJSONDefinition} */ (item));
}

/**
 * @overload
 * @param {string | PROJJSONDefinition | proj} toProj
 * @returns {Converter}
 */
/**
 * @overload
 * @param {string | PROJJSONDefinition | proj} fromProj
 * @param {string | PROJJSONDefinition | proj} toProj
 * @returns {Converter}
 */
/**
 * @template {TemplateCoordinates} T
 * @overload
 * @param {string | PROJJSONDefinition | proj} toProj
 * @param {T} coord
 * @returns {T}
 */
/**
 * @template {TemplateCoordinates} T
 * @overload
 * @param {string | PROJJSONDefinition | proj} fromProj
 * @param {string | PROJJSONDefinition | proj} toProj
 * @param {T} coord
 * @returns {T}
 */
/**
 * proj4 核心入口函数，通过参数个数与类型支持 4 种调用方式（上方 @overload 为对应类型重载）：
 * 1. proj4(toProj)                -> 返回 WGS84 -> toProj 的转换器
 * 2. proj4(fromProj, toProj)      -> 返回 fromProj -> toProj 的转换器
 * 3. proj4(toProj, coord)         -> 直接将 coord 从 WGS84 转换到 toProj
 * 4. proj4(fromProj, toProj, coord) -> 直接将 coord 从 fromProj 转换到 toProj
 * @template {TemplateCoordinates} T
 * @param {string | PROJJSONDefinition | proj} fromProjOrToProj
 * @param {string | PROJJSONDefinition | proj | TemplateCoordinates} [toProjOrCoord]
 * @param {T} [coord]
 * @returns {T|Converter}
 */
function proj4(fromProjOrToProj, toProjOrCoord, coord) {
  /** @type {proj} */
  var fromProj;
  /** @type {proj} */
  var toProj;
  // 标记是否为“单投影模式”（即省略了 fromProj，默认源投影为 WGS84）
  var single = false;
  /** @type {Converter} */
  var obj;
  if (typeof toProjOrCoord === 'undefined') {
    // 情况 1：只传了 1 个参数 -> proj4(toProj)
    toProj = checkProj(fromProjOrToProj);
    fromProj = wgs84;
    single = true;
  } else if (typeof /** @type {?} */ (toProjOrCoord).x !== 'undefined' || Array.isArray(toProjOrCoord)) {
    // 情况 3：第 2 个参数是坐标（带 x 属性的对象或数组）-> proj4(toProj, coord)
    coord = /** @type {T} */ (/** @type {?} */ (toProjOrCoord));
    toProj = checkProj(fromProjOrToProj);
    fromProj = wgs84;
    single = true;
  }
  // 情况 2 & 4：传入了两个投影定义，分别解析源投影与目标投影
  if (!fromProj) {
    fromProj = checkProj(fromProjOrToProj);
  }
  if (!toProj) {
    toProj = checkProj(/** @type {string | PROJJSONDefinition | proj } */ (toProjOrCoord));
  }
  if (coord) {
    // 传入了坐标：直接执行转换并返回结果
    return transformer(fromProj, toProj, coord);
  } else {
    // 未传坐标：返回包含 forward（正算）与 inverse（反算）的转换器对象
    obj = {
      /**
       * 正算：fromProj -> toProj
       * @template {TemplateCoordinates} T
       * @param {T} coords
       * @param {boolean=} enforceAxis
       * @returns {T}
       */
      forward: function (coords, enforceAxis) {
        return transformer(fromProj, toProj, coords, enforceAxis);
      },
      /**
       * 反算：toProj -> fromProj
       * @template {TemplateCoordinates} T
       * @param {T} coords
       * @param {boolean=} enforceAxis
       * @returns {T}
       */
      inverse: function (coords, enforceAxis) {
        return transformer(toProj, fromProj, coords, enforceAxis);
      }
    };
    if (single) {
      // 单投影模式下挂载 oProj，使该转换器也可作为投影参数传给 checkProj
      obj.oProj = toProj;
    }
    return obj;
  }
}

export default proj4;
