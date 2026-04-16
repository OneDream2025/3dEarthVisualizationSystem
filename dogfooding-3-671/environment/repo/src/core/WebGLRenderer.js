import { EventEmitter } from '../core/EventEmitter.js';

export class ShaderProgram {
    constructor(gl, vertexSource, fragmentSource) {
        this.gl = gl;
        this.program = this.createProgram(vertexSource, fragmentSource);
        this.uniforms = new Map();
        this.attributes = new Map();
        this.cacheLocations();
    }

    createProgram(vertexSource, fragmentSource) {
        const vertexShader = this.compileShader(this.gl.VERTEX_SHADER, vertexSource);
        const fragmentShader = this.compileShader(this.gl.FRAGMENT_SHADER, fragmentSource);
        
        const program = this.gl.createProgram();
        this.gl.attachShader(program, vertexShader);
        this.gl.attachShader(program, fragmentShader);
        this.gl.linkProgram(program);
        
        if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
            const error = this.gl.getProgramInfoLog(program);
            throw new Error(`Shader program link error: ${error}`);
        }
        
        return program;
    }

    compileShader(type, source) {
        const shader = this.gl.createShader(type);
        this.gl.shaderSource(shader, source);
        this.gl.compileShader(shader);
        
        if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
            const error = this.gl.getShaderInfoLog(shader);
            this.gl.deleteShader(shader);
            throw new Error(`Shader compile error: ${error}`);
        }
        
        return shader;
    }

    cacheLocations() {
        const uniformCount = this.gl.getProgramParameter(this.program, this.gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < uniformCount; i++) {
            const info = this.gl.getActiveUniform(this.program, i);
            const location = this.gl.getUniformLocation(this.program, info.name);
            this.uniforms.set(info.name, location);
        }
        
        const attributeCount = this.gl.getProgramParameter(this.program, this.gl.ACTIVE_ATTRIBUTES);
        for (let i = 0; i < attributeCount; i++) {
            const info = this.gl.getActiveAttrib(this.program, i);
            const location = this.gl.getAttribLocation(this.program, info.name);
            this.attributes.set(info.name, location);
        }
    }

    use() {
        this.gl.useProgram(this.program);
    }

    setUniform(name, value) {
        const location = this.uniforms.get(name);
        if (!location) return;
        
        if (typeof value === 'number') {
            this.gl.uniform1f(location, value);
        } else if (value instanceof Float32Array) {
            if (value.length === 2) {
                this.gl.uniform2fv(location, value);
            } else if (value.length === 3) {
                this.gl.uniform3fv(location, value);
            } else if (value.length === 4) {
                this.gl.uniform4fv(location, value);
            } else if (value.length === 16) {
                this.gl.uniformMatrix4fv(location, false, value);
            }
        }
    }

    setUniformInt(name, value) {
        const location = this.uniforms.get(name);
        if (location) {
            this.gl.uniform1i(location, value);
        }
    }

    getAttribute(name) {
        return this.attributes.get(name);
    }

    destroy() {
        this.gl.deleteProgram(this.program);
    }
}

export class WebGLRenderer extends EventEmitter {
    constructor(canvas) {
        super();
        this.canvas = canvas;
        this.gl = null;
        this.width = 0;
        this.height = 0;
        this.devicePixelRatio = window.devicePixelRatio || 1;
        
        this.init();
    }

    init() {
        const contextOptions = {
            alpha: false,
            antialias: true,
            depth: true,
            stencil: false,
            premultipliedAlpha: false,
            preserveDrawingBuffer: false
        };
        
        this.gl = this.canvas.getContext('webgl', contextOptions) ||
                  this.canvas.getContext('experimental-webgl', contextOptions);
        
        if (!this.gl) {
            throw new Error('WebGL not supported');
        }
        
        this.resize();
        this.setupState();
    }

    setupState() {
        const gl = this.gl;
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
        gl.depthFunc(gl.LEQUAL);
        gl.clearColor(0.0, 0.0, 0.02, 1.0);
    }

    resize() {
        const displayWidth = this.canvas.clientWidth;
        const displayHeight = this.canvas.clientHeight;
        
        const width = Math.floor(displayWidth * this.devicePixelRatio);
        const height = Math.floor(displayHeight * this.devicePixelRatio);
        
        if (this.width !== width || this.height !== height) {
            this.width = width;
            this.height = height;
            this.canvas.width = width;
            this.canvas.height = height;
            this.gl.viewport(0, 0, width, height);
            this.emit('resize', { width, height });
        }
    }

    clear() {
        this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
    }

    enableBlend() {
        const gl = this.gl;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    enableAdditiveBlend() {
        const gl = this.gl;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    }

    disableBlend() {
        this.gl.disable(this.gl.BLEND);
    }

    createBuffer(data, type = 'float') {
        const gl = this.gl;
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        
        const arrayType = type === 'float' ? Float32Array : Uint16Array;
        const bufferType = type === 'float' ? gl.ARRAY_BUFFER : gl.ELEMENT_ARRAY_BUFFER;
        
        gl.bindBuffer(bufferType, buffer);
        gl.bufferData(bufferType, new arrayType(data), gl.STATIC_DRAW);
        
        return buffer;
    }

    createIndexBuffer(data) {
        const gl = this.gl;
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data), gl.STATIC_DRAW);
        return buffer;
    }

    drawElements(count) {
        this.gl.drawElements(this.gl.TRIANGLES, count, this.gl.UNSIGNED_SHORT, 0);
    }

    drawArrays(count) {
        this.gl.drawArrays(this.gl.TRIANGLES, 0, count);
    }

    drawPoints(count) {
        this.gl.drawArrays(this.gl.POINTS, 0, count);
    }

    drawLines(count) {
        this.gl.drawArrays(this.gl.LINE_STRIP, 0, count);
    }

    getAspect() {
        return this.width / this.height;
    }

    destroy() {
        this.gl = null;
    }
}
