/**
 * 几何体工具类
 */
export class GeometryUtils {
    /**
     * 创建球体几何体
     * @param {number} radius - 球体半径
     * @param {number} widthSegments - 水平分段数
     * @param {number} heightSegments - 垂直分段数
     * @returns {Object} { positions, normals, texCoords, indices }
     */
    static createSphere(radius = 1, widthSegments = 64, heightSegments = 32) {
        const positions = [];
        const normals = [];
        const texCoords = [];
        const indices = [];

        for (let y = 0; y <= heightSegments; y++) {
            const v = y / heightSegments;
            const phi = v * Math.PI;

            for (let x = 0; x <= widthSegments; x++) {
                const u = x / widthSegments;
                const theta = u * Math.PI * 2;

                // 球面坐标转笛卡尔坐标
                const sinPhi = Math.sin(phi);
                const cosPhi = Math.cos(phi);
                const sinTheta = Math.sin(theta);
                const cosTheta = Math.cos(theta);

                const px = -radius * sinPhi * cosTheta;
                const py = radius * cosPhi;
                const pz = radius * sinPhi * sinTheta;

                positions.push(px, py, pz);
                normals.push(sinPhi * cosTheta, cosPhi, sinPhi * sinTheta);
                texCoords.push(u, 1 - v);
            }
        }

        // 生成索引
        for (let y = 0; y < heightSegments; y++) {
            for (let x = 0; x < widthSegments; x++) {
                const a = y * (widthSegments + 1) + x;
                const b = a + widthSegments + 1;

                indices.push(a, b, a + 1);
                indices.push(b, b + 1, a + 1);
            }
        }

        return {
            positions: new Float32Array(positions),
            normals: new Float32Array(normals),
            texCoords: new Float32Array(texCoords),
            indices: new Uint16Array(indices)
        };
    }

    /**
     * 创建平面几何体
     */
    static createPlane(width = 1, height = 1, widthSegments = 1, heightSegments = 1) {
        const positions = [];
        const normals = [];
        const texCoords = [];
        const indices = [];

        const halfWidth = width / 2;
        const halfHeight = height / 2;

        for (let y = 0; y <= heightSegments; y++) {
            for (let x = 0; x <= widthSegments; x++) {
                const u = x / widthSegments;
                const v = y / heightSegments;

                positions.push(
                    (u - 0.5) * width,
                    0,
                    (v - 0.5) * height
                );
                normals.push(0, 1, 0);
                texCoords.push(u, v);
            }
        }

        for (let y = 0; y < heightSegments; y++) {
            for (let x = 0; x < widthSegments; x++) {
                const a = y * (widthSegments + 1) + x;
                const b = a + widthSegments + 1;

                indices.push(a, b, a + 1);
                indices.push(b, b + 1, a + 1);
            }
        }

        return {
            positions: new Float32Array(positions),
            normals: new Float32Array(normals),
            texCoords: new Float32Array(texCoords),
            indices: new Uint16Array(indices)
        };
    }

    /**
     * 创建圆环几何体
     */
    static createTorus(radius = 1, tube = 0.4, radialSegments = 16, tubularSegments = 32) {
        const positions = [];
        const normals = [];
        const texCoords = [];
        const indices = [];

        for (let j = 0; j <= radialSegments; j++) {
            for (let i = 0; i <= tubularSegments; i++) {
                const u = i / tubularSegments * Math.PI * 2;
                const v = j / radialSegments * Math.PI * 2;

                const cosU = Math.cos(u);
                const sinU = Math.sin(u);
                const cosV = Math.cos(v);
                const sinV = Math.sin(v);

                const px = (radius + tube * cosV) * cosU;
                const py = tube * sinV;
                const pz = (radius + tube * cosV) * sinU;

                positions.push(px, py, pz);

                const nx = cosV * cosU;
                const ny = sinV;
                const nz = cosV * sinU;

                normals.push(nx, ny, nz);
                texCoords.push(i / tubularSegments, j / radialSegments);
            }
        }

        for (let j = 1; j <= radialSegments; j++) {
            for (let i = 1; i <= tubularSegments; i++) {
                const a = (tubularSegments + 1) * j + i - 1;
                const b = (tubularSegments + 1) * (j - 1) + i - 1;
                const c = (tubularSegments + 1) * (j - 1) + i;
                const d = (tubularSegments + 1) * j + i;

                indices.push(a, b, d);
                indices.push(b, c, d);
            }
        }

        return {
            positions: new Float32Array(positions),
            normals: new Float32Array(normals),
            texCoords: new Float32Array(texCoords),
            indices: new Uint16Array(indices)
        };
    }

    /**
     * 创建圆柱体几何体
     */
    static createCylinder(radiusTop = 1, radiusBottom = 1, height = 1, radialSegments = 32, heightSegments = 1) {
        const positions = [];
        const normals = [];
        const texCoords = [];
        const indices = [];

        const halfHeight = height / 2;

        for (let y = 0; y <= heightSegments; y++) {
            const v = y / heightSegments;
            const radius = radiusBottom + (radiusTop - radiusBottom) * v;
            const yPos = -halfHeight + v * height;

            for (let x = 0; x <= radialSegments; x++) {
                const u = x / radialSegments;
                const theta = u * Math.PI * 2;

                const sinTheta = Math.sin(theta);
                const cosTheta = Math.cos(theta);

                positions.push(radius * sinTheta, yPos, radius * cosTheta);
                normals.push(sinTheta, 0, cosTheta);
                texCoords.push(u, 1 - v);
            }
        }

        for (let y = 0; y < heightSegments; y++) {
            for (let x = 0; x < radialSegments; x++) {
                const a = y * (radialSegments + 1) + x;
                const b = a + radialSegments + 1;

                indices.push(a, b, a + 1);
                indices.push(b, b + 1, a + 1);
            }
        }

        return {
            positions: new Float32Array(positions),
            normals: new Float32Array(normals),
            texCoords: new Float32Array(texCoords),
            indices: new Uint16Array(indices)
        };
    }

    /**
     * 创建立方体几何体
     */
    static createBox(width = 1, height = 1, depth = 1) {
        const w = width / 2;
        const h = height / 2;
        const d = depth / 2;

        const positions = new Float32Array([
            // 前面
            -w, -h, d,  w, -h, d,  w, h, d,  -w, h, d,
            // 后面
            -w, -h, -d,  -w, h, -d,  w, h, -d,  w, -h, -d,
            // 上面
            -w, h, -d,  -w, h, d,  w, h, d,  w, h, -d,
            // 下面
            -w, -h, -d,  w, -h, -d,  w, -h, d,  -w, -h, d,
            // 右面
            w, -h, -d,  w, h, -d,  w, h, d,  w, -h, d,
            // 左面
            -w, -h, -d,  -w, -h, d,  -w, h, d,  -w, h, -d
        ]);

        const normals = new Float32Array([
            // 前面
            0, 0, 1,  0, 0, 1,  0, 0, 1,  0, 0, 1,
            // 后面
            0, 0, -1,  0, 0, -1,  0, 0, -1,  0, 0, -1,
            // 上面
            0, 1, 0,  0, 1, 0,  0, 1, 0,  0, 1, 0,
            // 下面
            0, -1, 0,  0, -1, 0,  0, -1, 0,  0, -1, 0,
            // 右面
            1, 0, 0,  1, 0, 0,  1, 0, 0,  1, 0, 0,
            // 左面
            -1, 0, 0,  -1, 0, 0,  -1, 0, 0,  -1, 0, 0
        ]);

        const texCoords = new Float32Array([
            // 前面
            0, 0,  1, 0,  1, 1,  0, 1,
            // 后面
            1, 0,  1, 1,  0, 1,  0, 0,
            // 上面
            0, 1,  0, 0,  1, 0,  1, 1,
            // 下面
            1, 1,  0, 1,  0, 0,  1, 0,
            // 右面
            1, 0,  1, 1,  0, 1,  0, 0,
            // 左面
            0, 0,  1, 0,  1, 1,  0, 1
        ]);

        const indices = new Uint16Array([
            0, 1, 2,  0, 2, 3,    // 前面
            4, 5, 6,  4, 6, 7,    // 后面
            8, 9, 10,  8, 10, 11,   // 上面
            12, 13, 14,  12, 14, 15, // 下面
            16, 17, 18,  16, 18, 19, // 右面
            20, 21, 22,  20, 22, 23  // 左面
        ]);

        return { positions, normals, texCoords, indices };
    }

    /**
     * 计算法线
     */
    static computeNormals(positions, indices) {
        const normals = new Float32Array(positions.length);
        
        // 初始化法线
        for (let i = 0; i < normals.length; i++) {
            normals[i] = 0;
        }

        // 计算每个面的法线并累加到顶点
        for (let i = 0; i < indices.length; i += 3) {
            const i0 = indices[i] * 3;
            const i1 = indices[i + 1] * 3;
            const i2 = indices[i + 2] * 3;

            const v0 = [positions[i0], positions[i0 + 1], positions[i0 + 2]];
            const v1 = [positions[i1], positions[i1 + 1], positions[i1 + 2]];
            const v2 = [positions[i2], positions[i2 + 1], positions[i2 + 2]];

            const edge1 = [v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]];
            const edge2 = [v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2]];

            const normal = [
                edge1[1] * edge2[2] - edge1[2] * edge2[1],
                edge1[2] * edge2[0] - edge1[0] * edge2[2],
                edge1[0] * edge2[1] - edge1[1] * edge2[0]
            ];

            // 累加法线到三个顶点
            for (let j = 0; j < 3; j++) {
                normals[i0 + j] += normal[j];
                normals[i1 + j] += normal[j];
                normals[i2 + j] += normal[j];
            }
        }

        // 归一化法线
        for (let i = 0; i < normals.length; i += 3) {
            const x = normals[i];
            const y = normals[i + 1];
            const z = normals[i + 2];
            const len = Math.sqrt(x * x + y * y + z * z);

            if (len > 0) {
                normals[i] /= len;
                normals[i + 1] /= len;
                normals[i + 2] /= len;
            }
        }

        return normals;
    }
}
