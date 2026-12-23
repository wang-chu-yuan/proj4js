// 导入 mgrs 库的经纬度互转方法（toPoint: MGRS -> [lon, lat]，forward: [lon, lat] -> MGRS）
import { toPoint, forward } from 'mgrs';

/**
 * 坐标点构造函数（已废弃，v3.0.0 将移除，建议使用 proj4.toPoint）
 * 支持数组、对象、逗号分隔字符串或独立 x/y/z 数值 4 种构造方式，z 默认为 0.0
 * @deprecated v3.0.0 - use proj4.toPoint instead
 * @param {number | import('./core').TemplateCoordinates | string} x
 * @param {number} [y]
 * @param {number} [z]
 */
function Point(x, y, z) {
  // 兼容不带 new 的直接调用（Point(...) 等价于 new Point(...)）
  if (!(this instanceof Point)) {
    return new Point(x, y, z);
  }
  if (Array.isArray(x)) {
    // 1. 数组形式：[x, y, z?]
    this.x = x[0];
    this.y = x[1];
    this.z = x[2] || 0.0;
  } else if (typeof x === 'object') {
    // 2. 对象形式：{ x, y, z? }
    this.x = x.x;
    this.y = x.y;
    this.z = x.z || 0.0;
  } else if (typeof x === 'string' && typeof y === 'undefined') {
    // 3. 逗号分隔字符串形式："x,y,z?"
    var coords = x.split(',');
    this.x = parseFloat(coords[0]);
    this.y = parseFloat(coords[1]);
    this.z = parseFloat(coords[2]) || 0.0;
  } else {
    // 4. 独立数值参数形式：Point(x, y, z?)
    this.x = x;
    this.y = y;
    this.z = z || 0.0;
  }
  console.warn('proj4.Point will be removed in version 3, use proj4.toPoint');
}

// 静态方法：将 MGRS 格网字符串解析为经纬度 Point 实例
Point.fromMGRS = function (mgrsStr) {
  return new Point(toPoint(mgrsStr));
};
// 实例方法：将当前点（假定 x/y 为经度/纬度）按指定精度转为 MGRS 字符串
Point.prototype.toMGRS = function (accuracy) {
  return forward([this.x, this.y], accuracy);
};
export default Point;
