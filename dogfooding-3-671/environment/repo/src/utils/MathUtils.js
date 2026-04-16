export const EARTH_RADIUS = 1.0;
export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

export function latLonToVector3(lat, lon, radius = EARTH_RADIUS) {
    const phi = (90 - lat) * DEG_TO_RAD;
    const theta = (lon + 180) * DEG_TO_RAD;
    
    const x = -radius * Math.sin(phi) * Math.cos(theta);
    const y = radius * Math.cos(phi);
    const z = radius * Math.sin(phi) * Math.sin(theta);
    
    return { x, y, z };
}

export function vector3ToLatLon(x, y, z) {
    const radius = Math.sqrt(x * x + y * y + z * z);
    const lat = 90 - Math.acos(y / radius) * RAD_TO_DEG;
    const lon = ((270 + Math.atan2(z, x) * RAD_TO_DEG) % 360) - 180;
    return { lat, lon };
}

export function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
    return a + (b - a) * t;
}

export function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutQuad(t) {
    return 1 - (1 - t) * (1 - t);
}

export function createSphereGeometry(radius, widthSegments, heightSegments) {
    const vertices = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    
    for (let y = 0; y <= heightSegments; y++) {
        const v = y / heightSegments;
        const phi = v * Math.PI;
        
        for (let x = 0; x <= widthSegments; x++) {
            const u = x / widthSegments;
            const theta = u * 2 * Math.PI;
            
            const px = -radius * Math.cos(theta) * Math.sin(phi);
            const py = radius * Math.cos(phi);
            const pz = radius * Math.sin(theta) * Math.sin(phi);
            
            vertices.push(px, py, pz);
            
            const nx = px / radius;
            const ny = py / radius;
            const nz = pz / radius;
            normals.push(nx, ny, nz);
            
            uvs.push(u, v);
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
        vertices: new Float32Array(vertices),
        normals: new Float32Array(normals),
        uvs: new Float32Array(uvs),
        indices: new Uint16Array(indices)
    };
}

export function createArcPath(start, end, segments = 64, heightFactor = 0.3) {
    const distance = Math.sqrt(
        Math.pow(end.x - start.x, 2) +
        Math.pow(end.y - start.y, 2) +
        Math.pow(end.z - start.z, 2)
    );
    
    const maxRadius = EARTH_RADIUS * (1 + distance * heightFactor);
    
    const points = [];
    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const invT = 1 - t;
        
        const x = start.x * invT + end.x * t;
        const y = start.y * invT + end.y * t;
        const z = start.z * invT + end.z * t;
        
        const currentRadius = Math.sqrt(x * x + y * y + z * z);
        const targetRadius = EARTH_RADIUS + (maxRadius - EARTH_RADIUS) * Math.sin(t * Math.PI);
        const scale = targetRadius / currentRadius;
        
        points.push({
            x: x * scale,
            y: y * scale,
            z: z * scale
        });
    }
    
    return points;
}

export function loadTexture(gl, url) {
    return new Promise((resolve, reject) => {
        const texture = gl.createTexture();
        const image = new Image();
        
        image.onload = () => {
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.generateMipmap(gl.TEXTURE_2D);
            resolve(texture);
        };
        
        image.onerror = () => reject(new Error(`Failed to load texture: ${url}`));
        image.src = url;
    });
}

export function createTextureFromColor(gl, color) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    
    const pixel = new Uint8Array(color);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    
    return texture;
}

export function mat4Perspective(fov, aspect, near, far) {
    const f = 1.0 / Math.tan(fov / 2);
    const nf = 1 / (near - far);
    
    return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0
    ]);
}

export function mat4LookAt(eye, center, up) {
    const zx = eye.x - center.x;
    const zy = eye.y - center.y;
    const zz = eye.z - center.z;
    let len = Math.sqrt(zx * zx + zy * zy + zz * zz);
    const z = { x: zx / len, y: zy / len, z: zz / len };
    
    const xx = up.y * z.z - up.z * z.y;
    const xy = up.z * z.x - up.x * z.z;
    const xz = up.x * z.y - up.y * z.x;
    len = Math.sqrt(xx * xx + xy * xy + xz * xz);
    const x = { x: xx / len, y: xy / len, z: xz / len };
    
    const y = {
        x: z.y * x.z - z.z * x.y,
        y: z.z * x.x - z.x * x.z,
        z: z.x * x.y - z.y * x.x
    };
    
    return new Float32Array([
        x.x, y.x, z.x, 0,
        x.y, y.y, z.y, 0,
        x.z, y.z, z.z, 0,
        -(x.x * eye.x + x.y * eye.y + x.z * eye.z),
        -(y.x * eye.x + y.y * eye.y + y.z * eye.z),
        -(z.x * eye.x + z.y * eye.y + z.z * eye.z),
        1
    ]);
}

export function mat4Multiply(a, b) {
    const result = new Float32Array(16);
    for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
            result[i * 4 + j] = 
                a[i * 4] * b[j] +
                a[i * 4 + 1] * b[j + 4] +
                a[i * 4 + 2] * b[j + 8] +
                a[i * 4 + 3] * b[j + 12];
        }
    }
    return result;
}

export function mat4RotateY(angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return new Float32Array([
        c, 0, -s, 0,
        0, 1, 0, 0,
        s, 0, c, 0,
        0, 0, 0, 1
    ]);
}

export function mat4RotateX(angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return new Float32Array([
        1, 0, 0, 0,
        0, c, s, 0,
        0, -s, c, 0,
        0, 0, 0, 1
    ]);
}

export function mat4Identity() {
    return new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1
    ]);
}
