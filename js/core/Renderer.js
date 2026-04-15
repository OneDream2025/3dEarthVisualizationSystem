import { Matrix4 } from '../utils/Matrix4.js';
import { EventEmitter } from '../utils/EventEmitter.js';

export class Renderer extends EventEmitter {
    constructor(canvas) {
        super();
        this.canvas = canvas;
        this.gl = canvas.getContext('webgl', { antialias: true, alpha: true });
        
        if (!this.gl) {
            throw new Error('WebGL not supported');
        }

        this.projectionMatrix = new Matrix4();
        this.viewMatrix = new Matrix4();
        this.objects = [];
        
        this.setupGL();
        this.resize();
        
        this.animationId = null;
        this.lastTime = 0;
        this.deltaTime = 0;
        
        window.addEventListener('resize', () => this.resize());
    }

    setupGL() {
        const gl = this.gl;
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.clearColor(0.02, 0.05, 0.15, 1.0);
    }

    resize() {
        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = window.innerWidth * dpr;
        this.canvas.height = window.innerHeight * dpr;
        this.canvas.style.width = window.innerWidth + 'px';
        this.canvas.style.height = window.innerHeight + 'px';
        
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        this.aspect = this.canvas.width / this.canvas.height;
        
        this.updateProjectionMatrix();
        this.emit('resize');
    }

    updateProjectionMatrix() {
        this.projectionMatrix.perspective(
            Math.PI / 4,
            this.aspect,
            0.1,
            100
        );
    }

    setView(eye, target, up = [0, 1, 0]) {
        this.viewMatrix.lookAt(eye, target, up);
    }

    createShader(type, source) {
        const gl = this.gl;
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error('Shader compile error:', gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }
        return shader;
    }

    createProgram(vertexSource, fragmentSource) {
        const gl = this.gl;
        const vertexShader = this.createShader(gl.VERTEX_SHADER, vertexSource);
        const fragmentShader = this.createShader(gl.FRAGMENT_SHADER, fragmentSource);
        
        const program = gl.createProgram();
        gl.attachShader(program, vertexShader);
        gl.attachShader(program, fragmentShader);
        gl.linkProgram(program);
        
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            console.error('Program link error:', gl.getProgramInfoLog(program));
            return null;
        }
        
        return program;
    }

    createBuffer(data, type = this.gl.ARRAY_BUFFER) {
        const gl = this.gl;
        const buffer = gl.createBuffer();
        gl.bindBuffer(type, buffer);
        gl.bufferData(type, data, gl.STATIC_DRAW);
        return buffer;
    }

    loadTexture(url, defaultColor = [30, 80, 150, 255]) {
        const gl = this.gl;
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
            new Uint8Array(defaultColor));
        
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => {
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        };
        image.onerror = () => {
            console.log('Texture load failed, using default color');
        };
        image.src = url;
        
        return texture;
    }

    addObject(object) {
        this.objects.push(object);
        object.renderer = this;
        if (object.init) {
            object.init(this.gl);
        }
    }

    removeObject(object) {
        const index = this.objects.indexOf(object);
        if (index > -1) {
            this.objects.splice(index, 1);
        }
    }

    render(time) {
        this.deltaTime = (time - this.lastTime) / 1000;
        this.lastTime = time;
        
        const gl = this.gl;
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        
        this.objects.forEach(object => {
            if (object.update) {
                object.update(this.deltaTime, time);
            }
            if (object.render) {
                object.render(gl, this.projectionMatrix, this.viewMatrix);
            }
        });
        
        this.emit('render', { deltaTime: this.deltaTime, time });
    }

    start() {
        const animate = (time) => {
            this.animationId = requestAnimationFrame(animate);
            this.render(time);
        };
        this.animationId = requestAnimationFrame(animate);
    }

    stop() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }
}
