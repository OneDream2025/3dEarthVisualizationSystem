/**
 * 数学工具类
 */

export class MathUtils {
    /**
     * 角度转弧度
     */
    static degToRad(degrees) {
        return degrees * (Math.PI / 180);
    }

    /**
     * 弧度转角度
     */
    static radToDeg(radians) {
        return radians * (180 / Math.PI);
    }

    /**
     * 经纬度转换为3D坐标（球面坐标公式）
     * @param {number} lng - 经度（度）
     * @param {number} lat - 纬度（度）
     * @param {number} radius - 球体半径
     * @returns {Float32Array} [x, y, z]
     */
    static latLngToVector3(lng, lat, radius = 1) {
        const phi = this.degToRad(90 - lat);
        const theta = this.degToRad(lng + 180);

        const x = -(radius * Math.sin(phi) * Math.cos(theta));
        const z = radius * Math.sin(phi) * Math.sin(theta);
        const y = radius * Math.cos(phi);

        return new Float32Array([x, y, z]);
    }

    /**
     * 3D坐标转换为经纬度
     * @param {Float32Array} vector - [x, y, z]
     * @returns {Object} {lng, lat}
     */
    static vector3ToLatLng(vector) {
        const [x, y, z] = vector;
        const radius = Math.sqrt(x * x + y * y + z * z);
        
        const lat = 90 - this.radToDeg(Math.acos(y / radius));
        const lng = this.radToDeg(Math.atan2(z, -x)) - 180;
        
        return { lng, lat };
    }

    /**
     * 计算两点之间的球面距离
     * @param {number} lng1 - 起点经度
     * @param {number} lat1 - 起点纬度
     * @param {number} lng2 - 终点经度
     * @param {number} lat2 - 终点纬度
     * @returns {number} 距离（弧度）
     */
    static sphericalDistance(lng1, lat1, lng2, lat2) {
        const phi1 = this.degToRad(90 - lat1);
        const phi2 = this.degToRad(90 - lat2);
        const theta1 = this.degToRad(lng1);
        const theta2 = this.degToRad(lng2);

        const cos = Math.sin(phi1) * Math.sin(phi2) * Math.cos(theta1 - theta2) +
                    Math.cos(phi1) * Math.cos(phi2);
        
        return Math.acos(Math.min(1, Math.max(-1, cos)));
    }

    /**
     * 向量归一化
     */
    static normalize(v) {
        const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
        if (len === 0) return [0, 0, 0];
        return [v[0] / len, v[1] / len, v[2] / len];
    }

    /**
     * 向量叉积
     */
    static cross(a, b) {
        return [
            a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0]
        ];
    }

    /**
     * 球面插值（Slerp）
     * @param {Float32Array} start - 起点向量
     * @param {Float32Array} end - 终点向量
     * @param {number} t - 插值因子 [0, 1]
     * @returns {Float32Array} 插值结果
     */
    static slerp(start, end, t) {
        const dot = start[0] * end[0] + start[1] * end[1] + start[2] * end[2];
        const theta = Math.acos(Math.min(1, Math.max(-1, dot))) * t;
        
        const relative = new Float32Array([
            end[0] - start[0] * dot,
            end[1] - start[1] * dot,
            end[2] - start[2] * dot
        ]);
        const len = Math.sqrt(relative[0] * relative[0] + relative[1] * relative[1] + relative[2] * relative[2]);
        
        if (len === 0) return new Float32Array(start);
        
        relative[0] /= len;
        relative[1] /= len;
        relative[2] /= len;
        
        return new Float32Array([
            start[0] * Math.cos(theta) + relative[0] * Math.sin(theta),
            start[1] * Math.cos(theta) + relative[1] * Math.sin(theta),
            start[2] * Math.cos(theta) + relative[2] * Math.sin(theta)
        ]);
    }

    /**
     * 生成大圆路径上的点
     * @param {number} lng1 - 起点经度
     * @param {number} lat1 - 起点纬度
     * @param {number} lng2 - 终点经度
     * @param {number} lat2 - 终点纬度
     * @param {number} segments - 分段数
     * @param {number} radius - 球体半径
     * @returns {Float32Array} 路径点数组
     */
    static generateGreatCirclePath(lng1, lat1, lng2, lat2, segments = 100, radius = 1) {
        const start = this.latLngToVector3(lng1, lat1, radius);
        const end = this.latLngToVector3(lng2, lat2, radius);
        
        const points = [];
        for (let i = 0; i <= segments; i++) {
            const t = i / segments;
            const point = this.slerp(start, end, t);
            
            // 添加高度（弧线效果）
            const distance = this.sphericalDistance(lng1, lat1, lng2, lat2);
            const height = Math.sin(t * Math.PI) * distance * radius * 0.3;
            const scale = (radius + height) / radius;
            
            points.push(point[0] * scale, point[1] * scale, point[2] * scale);
        }
        
        return new Float32Array(points);
    }

    /**
     * 线性插值
     */
    static lerp(start, end, t) {
        return start + (end - start) * t;
    }

    /**
     * 平滑插值（ease-in-out）
     */
    static smoothStep(min, max, value) {
        const x = Math.max(0, Math.min(1, (value - min) / (max - min)));
        return x * x * (3 - 2 * x);
    }

    /**
     * 限制数值范围
     */
    static clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    /**
     * 生成随机数
     */
    static random(min = 0, max = 1) {
        return Math.random() * (max - min) + min;
    }

    /**
     * 生成随机整数
     */
    static randomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }
}

/**
 * 矩阵工具类
 */
export class Matrix4 {
    constructor() {
        this.elements = new Float32Array(16);
        this.identity();
    }

    /**
     * 设置为单位矩阵
     */
    identity() {
        const e = this.elements;
        e[0] = 1; e[4] = 0; e[8] = 0; e[12] = 0;
        e[1] = 0; e[5] = 1; e[9] = 0; e[13] = 0;
        e[2] = 0; e[6] = 0; e[10] = 1; e[14] = 0;
        e[3] = 0; e[7] = 0; e[11] = 0; e[15] = 1;
        return this;
    }

    /**
     * 矩阵乘法
     */
    multiply(m) {
        const a = this.elements;
        const b = m.elements;
        const result = new Float32Array(16);

        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
                result[i * 4 + j] = 
                    a[i * 4 + 0] * b[0 * 4 + j] +
                    a[i * 4 + 1] * b[1 * 4 + j] +
                    a[i * 4 + 2] * b[2 * 4 + j] +
                    a[i * 4 + 3] * b[3 * 4 + j];
            }
        }

        this.elements = result;
        return this;
    }

    /**
     * 平移
     */
    translate(x, y, z) {
        const m = new Matrix4();
        m.elements[12] = x;
        m.elements[13] = y;
        m.elements[14] = z;
        return this.multiply(m);
    }

    /**
     * 旋转X轴
     */
    rotateX(angle) {
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const m = new Matrix4();
        m.elements[5] = c; m.elements[9] = -s;
        m.elements[6] = s; m.elements[10] = c;
        return this.multiply(m);
    }

    /**
     * 旋转Y轴
     */
    rotateY(angle) {
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const m = new Matrix4();
        m.elements[0] = c; m.elements[8] = s;
        m.elements[2] = -s; m.elements[10] = c;
        return this.multiply(m);
    }

    /**
     * 旋转Z轴
     */
    rotateZ(angle) {
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const m = new Matrix4();
        m.elements[0] = c; m.elements[4] = -s;
        m.elements[1] = s; m.elements[5] = c;
        return this.multiply(m);
    }

    /**
     * 缩放
     */
    scale(x, y, z) {
        const m = new Matrix4();
        m.elements[0] = x;
        m.elements[5] = y;
        m.elements[10] = z;
        return this.multiply(m);
    }

    /**
     * 透视投影
     */
    perspective(fov, aspect, near, far) {
        const f = 1.0 / Math.tan(fov / 2);
        const nf = 1 / (near - far);
        
        this.elements[0] = f / aspect;
        this.elements[5] = f;
        this.elements[10] = (far + near) * nf;
        this.elements[11] = -1;
        this.elements[14] = 2 * far * near * nf;
        this.elements[15] = 0;
        
        return this;
    }

    /**
     * 视图矩阵
     */
    lookAt(eye, center, up) {
        const zAxis = this.normalize([
            eye[0] - center[0],
            eye[1] - center[1],
            eye[2] - center[2]
        ]);
        const xAxis = this.normalize(this.cross(up, zAxis));
        const yAxis = this.cross(zAxis, xAxis);

        this.elements[0] = xAxis[0];
        this.elements[1] = yAxis[0];
        this.elements[2] = zAxis[0];
        this.elements[3] = 0;
        this.elements[4] = xAxis[1];
        this.elements[5] = yAxis[1];
        this.elements[6] = zAxis[1];
        this.elements[7] = 0;
        this.elements[8] = xAxis[2];
        this.elements[9] = yAxis[2];
        this.elements[10] = zAxis[2];
        this.elements[11] = 0;
        this.elements[12] = -this.dot(xAxis, eye);
        this.elements[13] = -this.dot(yAxis, eye);
        this.elements[14] = -this.dot(zAxis, eye);
        this.elements[15] = 1;

        return this;
    }

    /**
     * 转置
     */
    transpose() {
        const e = this.elements;
        const result = new Float32Array(16);
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
                result[i * 4 + j] = e[j * 4 + i];
            }
        }
        this.elements = result;
        return this;
    }

    /**
     * 求逆
     */
    invert() {
        const m = this.elements;
        const result = new Float32Array(16);

        result[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] +
                    m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10];
        result[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] -
                    m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10];
        result[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] +
                    m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9];
        result[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] -
                     m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9];

        const det = m[0] * result[0] + m[1] * result[4] + m[2] * result[8] + m[3] * result[12];
        if (det === 0) return this;

        const invDet = 1 / det;
        for (let i = 0; i < 16; i++) {
            result[i] *= invDet;
        }

        this.elements = result;
        return this;
    }

    /**
     * 向量归一化
     */
    normalize(v) {
        const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
        if (len === 0) return [0, 0, 0];
        return [v[0] / len, v[1] / len, v[2] / len];
    }

    /**
     * 向量叉积
     */
    cross(a, b) {
        return [
            a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0]
        ];
    }

    /**
     * 向量点积
     */
    dot(a, b) {
        return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    }

    /**
     * 获取矩阵元素
     */
    getElements() {
        return this.elements;
    }

    /**
     * 克隆
     */
    clone() {
        const m = new Matrix4();
        m.elements = new Float32Array(this.elements);
        return m;
    }
}
