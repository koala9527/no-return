/** 碰撞检测系统共享几何类型。见 design/gdd/collision-detection.md。 */

/** 轴对齐边界框:左上角 (x, y) + 宽高(像素)。 */
export interface AABB {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 圆形碰撞体:中心 (x, y) + 半径(像素)。 */
export interface Circle {
  x: number;
  y: number;
  radius: number;
}

/** 二维点 / 向量。 */
export interface Vec2 {
  x: number;
  y: number;
}
