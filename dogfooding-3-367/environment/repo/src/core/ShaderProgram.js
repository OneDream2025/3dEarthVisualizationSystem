/**
 * 着色器程序类
 */
export class ShaderProgram {
    constructor(gl) {
        this.gl = gl;
        this.program = null;
        this.uniforms = new Map();
        this.attributes = new Map();
    }

    /**
     * 加载着色器
     */
    load(vertexSource, fragmentSource) {
        const vertexShader = this.compileShader(vertexSource, this.gl.VERTEX_SHADER);
        const fragmentShader = this.compileShader(fragmentSource, this.gl.FRAGMENT_SHADER);
        
        if (!vertexShader || !fragmentShader) {
            return false;
        }

        this.program = this.gl.createProgram();
        this.gl.attachShader(this.program, vertexShader);
        this.gl.attachShader(this.program, fragmentShader);
        this.gl.linkProgram(this.program);

        if (!this.gl.getProgramParameter(this.program, this.gl.LINK_STATUS)) {
            console.error('Shader program link error:', this.gl.getProgramInfoLog(this.program));
            return false;
        }

        // 缓存uniform和attribute位置
        this.cacheLocations();
        
        return true;
    }

    /**
     * 编译着色器
     */
    compileShader(source, type) {
        const shader = this.gl.createShader(type);
        this.gl.shaderSource(shader, source);
        this.gl.compileShader(shader);

        if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
            console.error('Shader compile error:', this.gl.getShaderInfoLog(shader));
            this.gl.deleteShader(shader);
            return null;
        }

        return shader;
    }

    /**
     * 缓存uniform和attribute位置
     */
    cacheLocations() {
        const numUniforms = this.gl.getProgramParameter(this.program, this.gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < numUniforms; i++) {
            const info = this.gl.getActiveUniform(this.program, i);
            const location = this.gl.getUniformLocation(this.program, info.name);
            this.uniforms.set(info.name, location);
        }

        const numAttributes = this.gl.getProgramParameter(this.program, this.gl.ACTIVE_ATTRIBUTES);
        for (let i = 0; i < numAttributes; i++) {
            const info = this.gl.getActiveAttrib(this.program, i);
            const location = this.gl.getAttribLocation(this.program, info.name);
            this.attributes.set(info.name, location);
        }
    }

    /**
     * 使用程序
     */
    use() {
        this.gl.useProgram(this.program);
    }

    /**
     * 设置uniform值
     */
    setUniform(name, value) {
        const location = this.uniforms.get(name);
        if (location === undefined) return;

        if (value instanceof Float32Array) {
            if (value.length === 16) {
                this.gl.uniformMatrix4fv(location, false, value);
            } else if (value.length === 9) {
                this.gl.uniformMatrix3fv(location, false, value);
            } else if (value.length === 4) {
                this.gl.uniform4fv(location, value);
            } else if (value.length === 3) {
                this.gl.uniform3fv(location, value);
            } else if (value.length === 2) {
                this.gl.uniform2fv(location, value);
            }
        } else if (Array.isArray(value)) {
            if (value.length === 4) {
                this.gl.uniform4fv(location, new Float32Array(value));
            } else if (value.length === 3) {
                this.gl.uniform3fv(location, new Float32Array(value));
            } else if (value.length === 2) {
                this.gl.uniform2fv(location, new Float32Array(value));
            }
        } else if (typeof value === 'number') {
            this.gl.uniform1f(location, value);
        } else if (typeof value === 'boolean') {
            this.gl.uniform1i(location, value ? 1 : 0);
        } else if (typeof value === 'integer') {
            this.gl.uniform1i(location, value);
        }
    }

    /**
     * 设置整数uniform
     */
    setUniformInt(name, value) {
        const location = this.uniforms.get(name);
        if (location !== undefined) {
            this.gl.uniform1i(location, value);
        }
    }

    /**
     * 设置纹理uniform
     */
    setUniformTexture(name, textureUnit) {
        const location = this.uniforms.get(name);
        if (location !== undefined) {
            this.gl.uniform1i(location, textureUnit);
        }
    }

    /**
     * 设置矩阵uniform
     */
    setUniformMatrix4(name, matrix) {
        const location = this.uniforms.get(name);
        if (location !== undefined) {
            this.gl.uniformMatrix4fv(location, false, matrix);
        }
    }

    /**
     * 设置矩阵uniform（转置）
     */
    setUniformMatrix3(name, matrix) {
        const location = this.uniforms.get(name);
        if (location !== undefined) {
            this.gl.uniformMatrix3fv(location, false, matrix);
        }
    }

    /**
     * 获取attribute位置
     */
    getAttributeLocation(name) {
        return this.attributes.get(name);
    }

    /**
     * 启用attribute
     */
    enableAttribute(name) {
        const location = this.getAttributeLocation(name);
        if (location !== undefined) {
            this.gl.enableVertexAttribArray(location);
        }
        return location;
    }

    /**
     * 禁用attribute
     */
    disableAttribute(name) {
        const location = this.getAttributeLocation(name);
        if (location !== undefined) {
            this.gl.disableVertexAttribArray(location);
        }
    }

    /**
     * 销毁程序
     */
    destroy() {
        if (this.program) {
            this.gl.deleteProgram(this.program);
            this.program = null;
        }
    }
}
