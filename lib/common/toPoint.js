/**
 * 将坐标数组 [x, y, z?, m?] 转换为点对象 { x, y, z?, m? }
 * 仅在数组包含对应维度时才挂载 z（高程）和 m（量测值），避免多出 undefined 字段
 * @param {Array<number>} array
 * @returns {import("../core").InterfaceCoordinates}
 */
export default function (array) {
  var out = {
    x: array[0],
    y: array[1]
  };
  if (array.length > 2) {
    out.z = array[2];
  }
  if (array.length > 3) {
    out.m = array[3];
  }
  return out;
}
