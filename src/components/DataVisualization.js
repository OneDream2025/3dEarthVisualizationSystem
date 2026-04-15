/**
 * 数据可视化类 - 热力图和区域着色
 */
import { ShaderProgram } from '../core/ShaderProgram.js';
import { MathUtils } from '../utils/MathUtils.js';
import { heatmapVertexShader, heatmapFragmentShader, regionVertexShader, regionFragmentShader } from '../shaders/index.js';
import { globalEvents, Events } from '../core/EventEmitter.js';

export class DataVisualization {
    constructor(gl, earthRadius = 1) {
        this.gl = gl;
        this.earthRadius = earthRadius;
        
        // 热力图数据
        this.heatmapData = [];
        this.showHeatmap = false;
        this.heatmapOpacity = 0.7;
        this.maxIntensity = 100;
        
        // 区域数据
        this.regionData = new Map();
        this.showRegions = false;
        this.regionOpacity = 0.5;
        
        // 着色器
        this.heatmapProgram = null;
        this.regionProgram = null;
        
        // 缓冲区
        this.heatmapBuffers = null;
        this.regionBuffers = new Map();
        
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
        this.heatmapProgram = new ShaderProgram(this.gl);
        this.heatmapProgram.load(heatmapVertexShader, heatmapFragmentShader);
        
        this.regionProgram = new ShaderProgram(this.gl);
        this.regionProgram.load(regionVertexShader, regionFragmentShader);
    }

    /**
     * 添加热力图数据点
     */
    addHeatmapPoint(lng, lat, intensity) {
        const position = MathUtils.latLngToVector3(lng, lat, this.earthRadius * 1.01);
        this.heatmapData.push({
            position,
            intensity,
            lng,
            lat
        });
        this.updateHeatmapBuffers();
    }

    /**
     * 清除热力图数据
     */
    clearHeatmap() {
        this.heatmapData = [];
        this.destroyHeatmapBuffers();
    }

    /**
     * 更新热力图缓冲区
     */
    updateHeatmapBuffers() {
        this.destroyHeatmapBuffers();
        
        if (this.heatmapData.length === 0) return;
        
        const positions = [];
        const intensities = [];
        const indices = [];
        
        // 为每个数据点创建一个圆形面片
        const segments = 16;
        let vertexOffset = 0;
        
        this.heatmapData.forEach(point => {
            const center = point.position;
            const intensity = point.intensity;
            const radius = 0.05 + (intensity / this.maxIntensity) * 0.1;
            
            // 计算切线空间
            const normal = MathUtils.normalize([...center]);
            const up = Math.abs(normal[1]) < 0.99 ? [0, 1, 0] : [1, 0, 0];
            const tangent = MathUtils.normalize(MathUtils.cross(up, normal));
            const bitangent = MathUtils.cross(normal, tangent);
            
            // 中心点
            positions.push(...center);
            intensities.push(intensity);
            
            // 圆周上的点
            for (let i = 0; i <= segments; i++) {
                const angle = (i / segments) * Math.PI * 2;
                const cosA = Math.cos(angle);
                const sinA = Math.sin(angle);
                
                const x = center[0] + (tangent[0] * cosA + bitangent[0] * sinA) * radius;
                const y = center[1] + (tangent[1] * cosA + bitangent[1] * sinA) * radius;
                const z = center[2] + (tangent[2] * cosA + bitangent[2] * sinA) * radius;
                
                positions.push(x, y, z);
                intensities.push(intensity * 0.5); // 边缘强度降低
            }
            
            // 创建三角形索引
            for (let i = 0; i < segments; i++) {
                indices.push(vertexOffset, vertexOffset + i + 1, vertexOffset + i + 2);
            }
            
            vertexOffset += segments + 2;
        });
        
        // 创建缓冲区
        const positionBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, positionBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(positions), this.gl.STATIC_DRAW);
        
        const intensityBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, intensityBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(intensities), this.gl.STATIC_DRAW);
        
        const indexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), this.gl.STATIC_DRAW);
        
        this.heatmapBuffers = {
            position: positionBuffer,
            intensity: intensityBuffer,
            index: indexBuffer,
            indexCount: indices.length
        };
    }

    /**
     * 销毁热力图缓冲区
     */
    destroyHeatmapBuffers() {
        if (this.heatmapBuffers) {
            this.gl.deleteBuffer(this.heatmapBuffers.position);
            this.gl.deleteBuffer(this.heatmapBuffers.intensity);
            this.gl.deleteBuffer(this.heatmapBuffers.index);
            this.heatmapBuffers = null;
        }
    }

    /**
     * 添加区域数据
     */
    addRegion(id, coordinates, color, data = {}) {
        // coordinates: 经纬度数组 [[lng1, lat1], [lng2, lat2], ...]
        const positions = [];
        const colors = [];
        const normals = [];
        const indices = [];
        
        // 使用三角剖分创建区域网格
        const triangles = this.triangulate(coordinates);
        
        triangles.forEach((triangle, idx) => {
            triangle.forEach(point => {
                const pos = MathUtils.latLngToVector3(point[0], point[1], this.earthRadius * 1.005);
                positions.push(...pos);
                colors.push(...color);
                // 法线就是位置向量（从球心向外）
                const normal = MathUtils.normalize([...pos]);
                normals.push(...normal);
            });
            
            indices.push(idx * 3, idx * 3 + 1, idx * 3 + 2);
        });
        
        // 创建缓冲区
        const positionBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, positionBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(positions), this.gl.STATIC_DRAW);
        
        const colorBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, colorBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(colors), this.gl.STATIC_DRAW);
        
        const normalBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, normalBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(normals), this.gl.STATIC_DRAW);
        
        const indexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), this.gl.STATIC_DRAW);
        
        const region = {
            id,
            coordinates,
            color,
            data,
            buffers: {
                position: positionBuffer,
                color: colorBuffer,
                normal: normalBuffer,
                index: indexBuffer,
                indexCount: indices.length
            }
        };
        
        this.regionData.set(id, region);
    }

    /**
     * 简单的三角剖分
     */
    triangulate(coordinates) {
        const triangles = [];
        if (coordinates.length < 3) return triangles;
        
        // 使用扇形三角剖分
        const center = coordinates.reduce((acc, coord) => {
            acc[0] += coord[0];
            acc[1] += coord[1];
            return acc;
        }, [0, 0]);
        center[0] /= coordinates.length;
        center[1] /= coordinates.length;
        
        for (let i = 0; i < coordinates.length; i++) {
            const next = (i + 1) % coordinates.length;
            triangles.push([center, coordinates[i], coordinates[next]]);
        }
        
        return triangles;
    }

    /**
     * 移除区域
     */
    removeRegion(id) {
        const region = this.regionData.get(id);
        if (region) {
            this.gl.deleteBuffer(region.buffers.position);
            this.gl.deleteBuffer(region.buffers.color);
            this.gl.deleteBuffer(region.buffers.normal);
            this.gl.deleteBuffer(region.buffers.index);
            this.regionData.delete(id);
        }
    }

    /**
     * 清除所有区域
     */
    clearRegions() {
        this.regionData.forEach(region => {
            this.gl.deleteBuffer(region.buffers.position);
            this.gl.deleteBuffer(region.buffers.color);
            this.gl.deleteBuffer(region.buffers.normal);
            this.gl.deleteBuffer(region.buffers.index);
        });
        this.regionData.clear();
    }

    /**
     * 设置热力图显示
     */
    setShowHeatmap(show) {
        this.showHeatmap = show;
    }

    /**
     * 设置区域显示
     */
    setShowRegions(show) {
        this.showRegions = show;
    }

    /**
     * 设置热力图透明度
     */
    setHeatmapOpacity(opacity) {
        this.heatmapOpacity = opacity;
    }

    /**
     * 设置区域透明度
     */
    setRegionOpacity(opacity) {
        this.regionOpacity = opacity;
    }

    /**
     * 设置最大强度
     */
    setMaxIntensity(maxIntensity) {
        this.maxIntensity = maxIntensity;
        this.updateHeatmapBuffers();
    }

    /**
     * 渲染
     */
    render(viewMatrix, projectionMatrix) {
        if (this.showHeatmap && this.heatmapBuffers) {
            this.renderHeatmap(viewMatrix, projectionMatrix);
        }
        
        if (this.showRegions) {
            this.renderRegions(viewMatrix, projectionMatrix);
        }
    }

    /**
     * 渲染热力图
     */
    renderHeatmap(viewMatrix, projectionMatrix) {
        this.gl.depthMask(false);
        this.gl.enable(this.gl.BLEND);
        this.gl.blendFunc(this.gl.SRC_ALPHA, this.gl.ONE_MINUS_SRC_ALPHA);
        
        this.heatmapProgram.use();
        
        // 绑定位置属性
        const positionLoc = this.heatmapProgram.getAttributeLocation('a_position');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.heatmapBuffers.position);
        this.gl.enableVertexAttribArray(positionLoc);
        this.gl.vertexAttribPointer(positionLoc, 3, this.gl.FLOAT, false, 0, 0);
        
        // 绑定强度属性
        const intensityLoc = this.heatmapProgram.getAttributeLocation('a_intensity');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.heatmapBuffers.intensity);
        this.gl.enableVertexAttribArray(intensityLoc);
        this.gl.vertexAttribPointer(intensityLoc, 1, this.gl.FLOAT, false, 0, 0);
        
        // 设置uniforms
        const modelMatrix = new Float32Array([
            1, 0, 0, 0,
            0, 1, 0, 0,
            0, 0, 1, 0,
            0, 0, 0, 1
        ]);
        
        this.heatmapProgram.setUniformMatrix4('u_modelMatrix', modelMatrix);
        this.heatmapProgram.setUniformMatrix4('u_viewMatrix', viewMatrix);
        this.heatmapProgram.setUniformMatrix4('u_projectionMatrix', projectionMatrix);
        this.heatmapProgram.setUniform('u_maxIntensity', this.maxIntensity);
        this.heatmapProgram.setUniform('u_opacity', this.heatmapOpacity);
        
        // 降低热力图透明度避免过亮
        this.heatmapProgram.setUniform('u_opacity', this.heatmapOpacity * 0.25);
        
        // 绘制
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.heatmapBuffers.index);
        this.gl.drawElements(this.gl.TRIANGLES, this.heatmapBuffers.indexCount, this.gl.UNSIGNED_SHORT, 0);
        
        // 清理
        this.gl.disableVertexAttribArray(positionLoc);
        this.gl.disableVertexAttribArray(intensityLoc);
        
        // 恢复状态
        this.gl.disable(this.gl.BLEND);
        this.gl.depthMask(true);
    }

    /**
     * 渲染区域
     */
    renderRegions(viewMatrix, projectionMatrix) {
        this.gl.enable(this.gl.BLEND);
        this.gl.blendFunc(this.gl.SRC_ALPHA, this.gl.ONE_MINUS_SRC_ALPHA);
        
        this.regionProgram.use();
        
        const modelMatrix = new Float32Array([
            1, 0, 0, 0,
            0, 1, 0, 0,
            0, 0, 1, 0,
            0, 0, 0, 1
        ]);
        
        this.regionProgram.setUniformMatrix4('u_modelMatrix', modelMatrix);
        this.regionProgram.setUniformMatrix4('u_viewMatrix', viewMatrix);
        this.regionProgram.setUniformMatrix4('u_projectionMatrix', projectionMatrix);
        this.regionProgram.setUniform('u_opacity', this.regionOpacity);
        this.regionProgram.setUniform('u_lightDirection', [1, 0.5, 1]);
        
        this.regionData.forEach(region => {
            // 绑定位置属性
            const positionLoc = this.regionProgram.getAttributeLocation('a_position');
            this.gl.bindBuffer(this.gl.ARRAY_BUFFER, region.buffers.position);
            this.gl.enableVertexAttribArray(positionLoc);
            this.gl.vertexAttribPointer(positionLoc, 3, this.gl.FLOAT, false, 0, 0);
            
            // 绑定颜色属性
            const colorLoc = this.regionProgram.getAttributeLocation('a_color');
            this.gl.bindBuffer(this.gl.ARRAY_BUFFER, region.buffers.color);
            this.gl.enableVertexAttribArray(colorLoc);
            this.gl.vertexAttribPointer(colorLoc, 3, this.gl.FLOAT, false, 0, 0);
            
            // 绑定法线属性
            const normalLoc = this.regionProgram.getAttributeLocation('a_normal');
            this.gl.bindBuffer(this.gl.ARRAY_BUFFER, region.buffers.normal);
            this.gl.enableVertexAttribArray(normalLoc);
            this.gl.vertexAttribPointer(normalLoc, 3, this.gl.FLOAT, false, 0, 0);
            
            // 绘制
            this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, region.buffers.index);
            this.gl.drawElements(this.gl.TRIANGLES, region.buffers.indexCount, this.gl.UNSIGNED_SHORT, 0);
            
            // 清理
            this.gl.disableVertexAttribArray(positionLoc);
            this.gl.disableVertexAttribArray(colorLoc);
            this.gl.disableVertexAttribArray(normalLoc);
        });
    }

    /**
     * 销毁
     */
    destroy() {
        this.clearHeatmap();
        this.clearRegions();
        this.heatmapProgram?.destroy();
        this.regionProgram?.destroy();
    }
}
