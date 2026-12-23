// 核心入口函数：支持 proj4(from, to, coords) 直接转换，或返回 { forward, inverse } 转换器
import core from './core';
// 投影类：将 EPSG/WKT/PROJ 字符串或 PROJJSON 解析为投影实例
import Proj from './Proj';
// 点对象构造函数（用于表示坐标点）
import Point from './Point';
// 坐标归一化工具：将数组或对象坐标统一转为 { x, y, z?, m? } 格式
import common from './common/toPoint';
// 投影定义注册表：用于读取或自定义命名投影（proj4.defs）
import defs from './defs';
// 网格改正（NADGrid / NTv2）模块：处理高精度基准面偏移网格
import nadgrid from './nadgrid';
// 底层坐标变换函数：执行投影反算、基准面转换与目标投影正算
import transform from './transform';
// MGRS（军用格网参考系）与经纬度互转库
import mgrs from 'mgrs';
// 内置投影注册函数：将所有内置投影算法挂载到 proj4.Proj.projections
import includedProjections from '../projs';

/**
 * MGRS 工具模块的类型定义（供 IDE 智能提示与 TypeScript 类型检查使用）
 * @typedef {Object} Mgrs
 * @property {(lonlat: [number, number]) => string} forward
 * @property {(mgrsString: string) => [number, number, number, number]} inverse
 * @property {(mgrsString: string) => [number, number]} toPoint
 */

/**
 * 集中导出子模块的 JSDoc 类型别名，供入口文件和外部使用者获得类型提示（不参与运行时执行）
 * @typedef {import('./defs').ProjectionDefinition} ProjectionDefinition
 * @typedef {import('./core').TemplateCoordinates} TemplateCoordinates
 * @typedef {import('./core').InterfaceCoordinates} InterfaceCoordinates
 * @typedef {import('./core').Converter} Converter
 * @typedef {import('./Proj').DatumDefinition} DatumDefinition
 */

/**
 * 标注 proj4 的组合类型：既可作为 core 函数直接调用，也挂载了下方所有工具属性
 * @template {import('./core').TemplateCoordinates} T
 * @type {core<T> & {defaultDatum: string, Proj: typeof Proj, WGS84: Proj, Point: typeof Point, toPoint: typeof common, defs: typeof defs, nadgrid: typeof nadgrid, transform: typeof transform, mgrs: Mgrs, version: string}}
 */
// 将工具类、默认基准面与配置挂载到 core 函数对象上，组装成对外暴露的 proj4 入口
const proj4 = Object.assign(core, {
  // 默认大地基准面
  defaultDatum: 'WGS84',
  // 投影构造函数
  Proj,
  // 预创建的 WGS84 投影实例，避免重复解析
  WGS84: new Proj('WGS84'),
  // 点对象构造函数
  Point,
  // 坐标格式转换函数
  toPoint: common,
  // 投影定义注册表
  defs,
  // NADGrid 网格加载与查询接口
  nadgrid,
  // 底层坐标变换入口
  transform,
  // MGRS 格网转换工具
  mgrs,
  // 版本号占位符，构建打包时会由构建工具替换为实际版本号
  version: '__VERSION__'
});
// 注册所有内置地图投影（如 tmerc、utm、lcc 等）
includedProjections(proj4);
export default proj4;
