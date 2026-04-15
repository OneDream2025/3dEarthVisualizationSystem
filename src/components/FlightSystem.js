/**
 * 飞线系统类
 */
import { ShaderProgram } from '../core/ShaderProgram.js';
import { MathUtils } from '../utils/MathUtils.js';
import { flightVertexShader, flightFragmentShader, flightParticleVertexShader, flightParticleFragmentShader } from '../shaders/index.js';
import { globalEvents, Events } from '../core/EventEmitter.js';

export class FlightSystem {
    constructor(gl, earthRadius = 1) {
        this.gl = gl;
        this.earthRadius = earthRadius;
        
        // 飞线数据
        this.flights = new Map();
        this.flightIdCounter = 0;
        
        // 着色器
        this.lineProgram = null;
        this.particleProgram = null;
        
        // 缓冲区
        this.buffers = new Map();
        
        this.init();
    }

    /**
     * 初始化
     */
    init() {
        this.initShaders();
    }

    /**
     * 初始化着色器
     */
    initShaders() {
        this.lineProgram = new ShaderProgram(this.gl);
        this.lineProgram.load(flightVertexShader, flightFragmentShader);
        
        this.particleProgram = new ShaderProgram(this.gl);
        this.particleProgram.load(flightParticleVertexShader, flightParticleFragmentShader);
    }

    /**
     * 添加飞线
     */
    addFlight(lng1, lat1, lng2, lat2, options = {}) {
        const id = `flight_${++this.flightIdCounter}`;
        
        // 计算路径点
        const segments = options.segments || 100;
        const path = MathUtils.generateGreatCirclePath(lng1, lat1, lng2, lat2, segments, this.earthRadius);
        
        // 计算路径进度数组
        const progressArray = new Float32Array(segments + 1);
        for (let i = 0; i <= segments; i++) {
            progressArray[i] = i / segments;
        }
        
        const flight = {
            id,
            startLng: lng1,
            startLat: lat1,
            endLng: lng2,
            endLat: lat2,
            path,
            progressArray,
            startColor: options.startColor || [0.2, 0.8, 1.0],
            endColor: options.endColor || [1.0, 0.2, 0.5],
            duration: options.duration || 3000,
            delay: options.delay || 0,
            loop: options.loop !== false,
            width: options.width || 2,
            showParticles: options.showParticles !== false,
            particleCount: options.particleCount || 20,
            
            // 动画状态
            startTime: null,
            isPlaying: false,
            currentProgress: 0,
            
            // 缓冲区
            buffers: null
        };
        
        this.createFlightBuffers(flight);
        this.flights.set(id, flight);
        
        // 延迟后开始动画
        if (flight.delay > 0) {
            setTimeout(() => {
                this.startFlight(id);
            }, flight.delay);
        } else {
            this.startFlight(id);
        }
        
        globalEvents.emit(Events.FLIGHT_ADD, flight);
        
        return id;
    }

    /**
     * 创建飞线缓冲区
     */
    createFlightBuffers(flight) {
        // 位置缓冲区
        const positionBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, positionBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, flight.path, this.gl.STATIC_DRAW);
        
        // 进度缓冲区
        const progressBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, progressBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, flight.progressArray, this.gl.STATIC_DRAW);
        
        flight.buffers = {
            position: positionBuffer,
            progress: progressBuffer,
            vertexCount: flight.progressArray.length
        };
    }

    /**
     * 开始飞线动画
     */
    startFlight(id) {
        const flight = this.flights.get(id);
        if (flight) {
            flight.startTime = performance.now();
            flight.isPlaying = true;
        }
    }

    /**
     * 移除飞线
     */
    removeFlight(id) {
        const flight = this.flights.get(id);
        if (flight) {
            this.destroyFlightBuffers(flight);
            this.flights.delete(id);
            globalEvents.emit(Events.FLIGHT_REMOVE, flight);
        }
    }

    /**
     * 清除所有飞线
     */
    clearFlights() {
        this.flights.forEach(flight => {
            this.destroyFlightBuffers(flight);
        });
        this.flights.clear();
    }

    /**
     * 销毁飞线缓冲区
     */
    destroyFlightBuffers(flight) {
        if (flight.buffers) {
            this.gl.deleteBuffer(flight.buffers.position);
            this.gl.deleteBuffer(flight.buffers.progress);
        }
    }

    /**
     * 更新
     */
    update() {
        const now = performance.now();
        
        this.flights.forEach(flight => {
            if (!flight.isPlaying) return;
            
            const elapsed = now - flight.startTime;
            flight.currentProgress = Math.min(elapsed / flight.duration, 1);
            
            if (flight.currentProgress >= 1) {
                globalEvents.emit(Events.FLIGHT_COMPLETE, flight);
                
                if (flight.loop) {
                    flight.startTime = now;
                    flight.currentProgress = 0;
                } else {
                    flight.isPlaying = false;
                }
            }
        });
    }

    /**
     * 渲染
     */
    render(viewMatrix, projectionMatrix) {
        if (this.flights.size === 0) return;
        
        this.gl.depthMask(false);
        this.gl.enable(this.gl.BLEND);
        this.gl.blendFunc(this.gl.SRC_ALPHA, this.gl.ONE_MINUS_SRC_ALPHA);
        
        this.flights.forEach(flight => {
            if (!flight.isPlaying) return;
            
            this.renderFlightLine(flight, viewMatrix, projectionMatrix);
            
            if (flight.showParticles) {
                this.renderFlightParticles(flight, viewMatrix, projectionMatrix);
            }
        });
        
        // 恢复状态
        this.gl.disable(this.gl.BLEND);
        this.gl.depthMask(true);
    }

    /**
     * 渲染飞线
     */
    renderFlightLine(flight, viewMatrix, projectionMatrix) {
        this.lineProgram.use();
        
        // 绑定位置属性
        const positionLoc = this.lineProgram.getAttributeLocation('a_position');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, flight.buffers.position);
        this.gl.enableVertexAttribArray(positionLoc);
        this.gl.vertexAttribPointer(positionLoc, 3, this.gl.FLOAT, false, 0, 0);
        
        // 绑定进度属性
        const progressLoc = this.lineProgram.getAttributeLocation('a_progress');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, flight.buffers.progress);
        this.gl.enableVertexAttribArray(progressLoc);
        this.gl.vertexAttribPointer(progressLoc, 1, this.gl.FLOAT, false, 0, 0);
        
        // 设置uniforms
        const modelMatrix = new Float32Array([
            1, 0, 0, 0,
            0, 1, 0, 0,
            0, 0, 1, 0,
            0, 0, 0, 1
        ]);
        
        this.lineProgram.setUniformMatrix4('u_modelMatrix', modelMatrix);
        this.lineProgram.setUniformMatrix4('u_viewMatrix', viewMatrix);
        this.lineProgram.setUniformMatrix4('u_projectionMatrix', projectionMatrix);
        
        this.lineProgram.setUniform('u_startColor', flight.startColor);
        this.lineProgram.setUniform('u_endColor', flight.endColor);
        this.lineProgram.setUniform('u_time', performance.now() / 1000);
        this.lineProgram.setUniform('u_progress', flight.currentProgress);
        
        // 绘制线条
        this.gl.drawArrays(this.gl.LINE_STRIP, 0, flight.buffers.vertexCount);
        
        // 清理
        this.gl.disableVertexAttribArray(positionLoc);
        this.gl.disableVertexAttribArray(progressLoc);
    }

    /**
     * 渲染飞线粒子
     */
    renderFlightParticles(flight, viewMatrix, projectionMatrix) {
        // 计算粒子位置
        const positions = [];
        const sizes = [];
        
        for (let i = 0; i < flight.particleCount; i++) {
            const t = (flight.currentProgress + i / flight.particleCount) % 1;
            const index = Math.floor(t * (flight.buffers.vertexCount - 1));
            const nextIndex = Math.min(index + 1, flight.buffers.vertexCount - 1);
            const localT = t * (flight.buffers.vertexCount - 1) - index;
            
            const idx = index * 3;
            const nextIdx = nextIndex * 3;
            
            const x = flight.path[idx] * (1 - localT) + flight.path[nextIdx] * localT;
            const y = flight.path[idx + 1] * (1 - localT) + flight.path[nextIdx + 1] * localT;
            const z = flight.path[idx + 2] * (1 - localT) + flight.path[nextIdx + 2] * localT;
            
            positions.push(x, y, z);
            sizes.push(5 + Math.sin(t * Math.PI) * 5);
        }
        
        if (positions.length === 0) return;
        
        this.particleProgram.use();
        
        // 创建临时缓冲区
        const positionBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, positionBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(positions), this.gl.STATIC_DRAW);
        
        const sizeBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, sizeBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(sizes), this.gl.STATIC_DRAW);
        
        // 绑定属性
        const positionLoc = this.particleProgram.getAttributeLocation('a_position');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, positionBuffer);
        this.gl.enableVertexAttribArray(positionLoc);
        this.gl.vertexAttribPointer(positionLoc, 3, this.gl.FLOAT, false, 0, 0);
        
        const sizeLoc = this.particleProgram.getAttributeLocation('a_size');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, sizeBuffer);
        this.gl.enableVertexAttribArray(sizeLoc);
        this.gl.vertexAttribPointer(sizeLoc, 1, this.gl.FLOAT, false, 0, 0);
        
        // 设置uniforms
        const modelMatrix = new Float32Array([
            1, 0, 0, 0,
            0, 1, 0, 0,
            0, 0, 1, 0,
            0, 0, 0, 1
        ]);
        
        this.particleProgram.setUniformMatrix4('u_modelMatrix', modelMatrix);
        this.particleProgram.setUniformMatrix4('u_viewMatrix', viewMatrix);
        this.particleProgram.setUniformMatrix4('u_projectionMatrix', projectionMatrix);
        
        // 混合颜色
        const mixedColor = [
            flight.startColor[0] * (1 - flight.currentProgress) + flight.endColor[0] * flight.currentProgress,
            flight.startColor[1] * (1 - flight.currentProgress) + flight.endColor[1] * flight.currentProgress,
            flight.startColor[2] * (1 - flight.currentProgress) + flight.endColor[2] * flight.currentProgress
        ];
        
        this.particleProgram.setUniform('u_color', mixedColor);
        this.particleProgram.setUniform('u_time', performance.now() / 1000);
        
        // 绘制点
        this.gl.drawArrays(this.gl.POINTS, 0, flight.particleCount);
        
        // 清理
        this.gl.disableVertexAttribArray(positionLoc);
        this.gl.disableVertexAttribArray(sizeLoc);
        this.gl.deleteBuffer(positionBuffer);
        this.gl.deleteBuffer(sizeBuffer);
    }

    /**
     * 获取飞线数量
     */
    getCount() {
        return this.flights.size;
    }

    /**
     * 获取所有飞线
     */
    getAllFlights() {
        return Array.from(this.flights.values());
    }

    /**
     * 销毁
     */
    destroy() {
        this.clearFlights();
        this.lineProgram?.destroy();
        this.particleProgram?.destroy();
    }
}
