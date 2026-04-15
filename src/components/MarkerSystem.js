/**
 * 标记点系统类
 */
import { ShaderProgram } from '../core/ShaderProgram.js';
import { MathUtils } from '../utils/MathUtils.js';
import { markerVertexShader, markerFragmentShader } from '../shaders/index.js';
import { globalEvents, Events } from '../core/EventEmitter.js';

export class MarkerSystem {
    constructor(gl, earthRadius = 1) {
        this.gl = gl;
        this.earthRadius = earthRadius;
        
        // 标记点数据
        this.markers = new Map();
        this.selectedMarker = null;
        this.hoveredMarker = null;
        
        // 聚合设置
        this.clusterDistance = 0.15;
        this.clusters = [];
        
        // 着色器
        this.program = null;
        
        // 缓冲区
        this.positionBuffer = null;
        this.texCoordBuffer = null;
        this.colorBuffer = null;
        this.sizeBuffer = null;
        this.indexBuffer = null;
        
        // 实例数据
        this.instanceData = {
            positions: [],
            colors: [],
            sizes: []
        };
        
        // Billboard顶点
        this.billboardVertices = new Float32Array([
            -0.5, -0.5, 0, 1,
            0.5, -0.5, 1, 1,
            0.5, 0.5, 1, 0,
            -0.5, 0.5, 0, 0
        ]);
        this.billboardIndices = new Uint16Array([0, 1, 2, 0, 2, 3]);
        
        this.init();
    }

    /**
     * 初始化
     */
    init() {
        this.initShaders();
        this.initBuffers();
    }

    /**
     * 初始化着色器
     */
    initShaders() {
        this.program = new ShaderProgram(this.gl);
        this.program.load(markerVertexShader, markerFragmentShader);
    }

    /**
     * 初始化缓冲区
     */
    initBuffers() {
        // Billboard顶点缓冲区
        this.positionBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.positionBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, this.billboardVertices, this.gl.STATIC_DRAW);
        
        // 索引缓冲区
        this.indexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, this.billboardIndices, this.gl.STATIC_DRAW);
        
        // 实例数据缓冲区
        this.instancePositionBuffer = this.gl.createBuffer();
        this.instanceColorBuffer = this.gl.createBuffer();
        this.instanceSizeBuffer = this.gl.createBuffer();
    }

    /**
     * 添加标记点
     */
    addMarker(id, lng, lat, options = {}) {
        const position = MathUtils.latLngToVector3(lng, lat, this.earthRadius * 1.02);
        
        const marker = {
            id,
            lng,
            lat,
            position,
            color: options.color || [1, 0.2, 0.2],
            size: options.size || 0.08,
            data: options.data || {},
            visible: true,
            clusterId: null
        };
        
        this.markers.set(id, marker);
        this.updateInstanceData();
        
        globalEvents.emit(Events.MARKER_ADD, marker);
        
        return marker;
    }

    /**
     * 移除标记点
     */
    removeMarker(id) {
        const marker = this.markers.get(id);
        if (marker) {
            this.markers.delete(id);
            this.updateInstanceData();
            globalEvents.emit(Events.MARKER_REMOVE, marker);
        }
    }

    /**
     * 清除所有标记点
     */
    clearMarkers() {
        this.markers.clear();
        this.updateInstanceData();
    }

    /**
     * 更新实例数据
     */
    updateInstanceData() {
        this.instanceData.positions = [];
        this.instanceData.colors = [];
        this.instanceData.sizes = [];
        
        this.markers.forEach(marker => {
            if (marker.visible) {
                this.instanceData.positions.push(...marker.position);
                this.instanceData.colors.push(...marker.color);
                this.instanceData.sizes.push(marker.size);
            }
        });
        
        // 更新缓冲区
        if (this.instanceData.positions.length > 0) {
            this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.instancePositionBuffer);
            this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(this.instanceData.positions), this.gl.DYNAMIC_DRAW);
            
            this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.instanceColorBuffer);
            this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(this.instanceData.colors), this.gl.DYNAMIC_DRAW);
            
            this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.instanceSizeBuffer);
            this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(this.instanceData.sizes), this.gl.DYNAMIC_DRAW);
        }
    }

    /**
     * 计算聚合
     */
    calculateClusters() {
        this.clusters = [];
        const markers = Array.from(this.markers.values()).filter(m => m.visible);
        const clustered = new Set();
        
        for (let i = 0; i < markers.length; i++) {
            if (clustered.has(i)) continue;
            
            const cluster = {
                markers: [markers[i]],
                center: [...markers[i].position],
                color: [...markers[i].color]
            };
            
            for (let j = i + 1; j < markers.length; j++) {
                if (clustered.has(j)) continue;
                
                const distance = this.getDistance(markers[i].position, markers[j].position);
                if (distance < this.clusterDistance) {
                    cluster.markers.push(markers[j]);
                    clustered.add(j);
                }
            }
            
            if (cluster.markers.length > 1) {
                // 计算聚类中心
                let cx = 0, cy = 0, cz = 0;
                cluster.markers.forEach(m => {
                    cx += m.position[0];
                    cy += m.position[1];
                    cz += m.position[2];
                });
                cluster.center = [cx / cluster.markers.length, cy / cluster.markers.length, cz / cluster.markers.length];
                cluster.size = 0.1 + cluster.markers.length * 0.02;
                cluster.color = [1, 0.8, 0.2]; // 聚类标记为黄色
            }
            
            this.clusters.push(cluster);
        }
    }

    /**
     * 计算两点距离
     */
    getDistance(p1, p2) {
        const dx = p1[0] - p2[0];
        const dy = p1[1] - p2[1];
        const dz = p1[2] - p2[2];
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    /**
     * 渲染
     */
    render(viewMatrix, projectionMatrix, cameraPosition) {
        if (this.markers.size === 0) return;
        
        this.gl.depthMask(false);
        this.gl.enable(this.gl.BLEND);
        this.gl.blendFunc(this.gl.SRC_ALPHA, this.gl.ONE_MINUS_SRC_ALPHA);
        this.gl.enable(this.gl.DEPTH_TEST);
        
        this.program.use();
        
        const vertexPosLoc = this.program.getAttributeLocation('a_position');
        const texCoordLoc = this.program.getAttributeLocation('a_texCoord');
        const sizeLoc = this.program.getAttributeLocation('a_size');
        const colorLoc = this.program.getAttributeLocation('a_color');
        
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.positionBuffer);
        this.gl.enableVertexAttribArray(vertexPosLoc);
        this.gl.enableVertexAttribArray(texCoordLoc);
        this.gl.vertexAttribPointer(vertexPosLoc, 2, this.gl.FLOAT, false, 16, 0);
        this.gl.vertexAttribPointer(texCoordLoc, 2, this.gl.FLOAT, false, 16, 8);
        
        this.program.setUniformMatrix4('u_viewMatrix', viewMatrix);
        this.program.setUniformMatrix4('u_projectionMatrix', projectionMatrix);
        this.program.setUniform('u_cameraPosition', cameraPosition);
        this.program.setUniform('u_billboardScale', 0.7);
        this.program.setUniform('u_time', performance.now() / 1000);
        
        this.gl.disableVertexAttribArray(sizeLoc);
        this.gl.disableVertexAttribArray(colorLoc);
        
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        
        this.markers.forEach(marker => {
            if (!marker.visible) return;
            
            const modelMatrix = new Float32Array([
                1, 0, 0, 0,
                0, 1, 0, 0,
                0, 0, 1, 0,
                marker.position[0], marker.position[1], marker.position[2], 1
            ]);
            
            this.program.setUniformMatrix4('u_modelMatrix', modelMatrix);
            
            // 降低标记点亮度
            const dimmedColor = [marker.color[0] * 0.6, marker.color[1] * 0.6, marker.color[2] * 0.6];
            this.gl.vertexAttrib3fv(colorLoc, dimmedColor);
            this.gl.vertexAttrib1f(sizeLoc, marker.size * 0.8);
            
            this.program.setUniform('u_selected', this.selectedMarker === marker);
            
            this.gl.drawElements(this.gl.TRIANGLES, 6, this.gl.UNSIGNED_SHORT, 0);
        });
        
        this.gl.disableVertexAttribArray(vertexPosLoc);
        this.gl.disableVertexAttribArray(texCoordLoc);
        
        // 恢复状态
        this.gl.disable(this.gl.BLEND);
        this.gl.depthMask(true);
    }

    /**
     * 拾取标记点
     */
    pickMarker(screenX, screenY, viewportWidth, viewportHeight, viewMatrix, projectionMatrix) {
        let closestMarker = null;
        let closestDistance = Infinity;
        
        this.markers.forEach(marker => {
            if (!marker.visible) return;
            
            const screenPos = this.worldToScreen(marker.position, viewMatrix, projectionMatrix, viewportWidth, viewportHeight);
            if (!screenPos) return;
            
            const dx = screenX - screenPos[0];
            const dy = screenY - screenPos[1];
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < 30 && distance < closestDistance) {
                closestDistance = distance;
                closestMarker = marker;
            }
        });
        
        return closestMarker;
    }

    /**
     * 世界坐标转屏幕坐标
     */
    worldToScreen(position, viewMatrix, projectionMatrix, viewportWidth, viewportHeight) {
        const viewPos = this.transformVector(position, viewMatrix);
        
        if (viewPos[2] > 0) return null;
        
        const clipPos = this.transformVector(viewPos, projectionMatrix);
        
        if (clipPos[3] <= 0) return null;
        
        const ndcX = clipPos[0] / clipPos[3];
        const ndcY = clipPos[1] / clipPos[3];
        
        if (ndcX < -1 || ndcX > 1 || ndcY < -1 || ndcY > 1) return null;
        
        const screenX = (ndcX + 1) * 0.5 * viewportWidth;
        const screenY = (1 - ndcY) * 0.5 * viewportHeight;
        
        return [screenX, screenY];
    }

    /**
     * 向量变换
     */
    transformVector(v, m) {
        const x = v[0] * m[0] + v[1] * m[4] + v[2] * m[8] + 1 * m[12];
        const y = v[0] * m[1] + v[1] * m[5] + v[2] * m[9] + 1 * m[13];
        const z = v[0] * m[2] + v[1] * m[6] + v[2] * m[10] + 1 * m[14];
        const w = v[0] * m[3] + v[1] * m[7] + v[2] * m[11] + 1 * m[15];
        return [x, y, z, w];
    }

    /**
     * 设置选中标记点
     */
    setSelectedMarker(marker) {
        this.selectedMarker = marker;
        if (marker) {
            globalEvents.emit(Events.MARKER_CLICK, marker);
        }
    }

    /**
     * 设置悬停标记点
     */
    setHoveredMarker(marker) {
        if (this.hoveredMarker !== marker) {
            if (this.hoveredMarker) {
                globalEvents.emit(Events.MARKER_LEAVE, this.hoveredMarker);
            }
            this.hoveredMarker = marker;
            if (marker) {
                globalEvents.emit(Events.MARKER_HOVER, marker);
            }
        }
    }

    /**
     * 获取标记点数量
     */
    getCount() {
        return this.markers.size;
    }

    /**
     * 获取所有标记点
     */
    getAllMarkers() {
        return Array.from(this.markers.values());
    }

    /**
     * 销毁
     */
    destroy() {
        this.gl.deleteBuffer(this.positionBuffer);
        this.gl.deleteBuffer(this.indexBuffer);
        this.gl.deleteBuffer(this.instancePositionBuffer);
        this.gl.deleteBuffer(this.instanceColorBuffer);
        this.gl.deleteBuffer(this.instanceSizeBuffer);
        this.program?.destroy();
    }
}
