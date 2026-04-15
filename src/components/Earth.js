/**
 * 地球渲染类
 */
import { ShaderProgram } from '../core/ShaderProgram.js';
import { GeometryUtils } from '../utils/GeometryUtils.js';
import { TextureManager } from '../utils/TextureManager.js';
import { Matrix4 } from '../utils/MathUtils.js';
import {
    earthVertexShader,
    earthFragmentShader,
    atmosphereVertexShader,
    atmosphereFragmentShader,
    cloudVertexShader,
    cloudFragmentShader,
    globeVertexShader,
    globeFragmentShader
} from '../shaders/index.js';

export class Earth {
    constructor(gl) {
        this.gl = gl;
        this.textureManager = new TextureManager(gl);
        
        // 地球参数
        this.radius = 1;
        this.rotation = 0;
        this.rotationSpeed = 0.005;
        this.autoRotate = true;
        
        // 效果开关
        this.showAtmosphere = true;
        this.showClouds = true;
        this.showGlobeLines = true;  // 地球仪网格线开关
        this.atmosphereStrength = 0.5;  // 降低大气层强度
        this.cloudOpacity = 0.4;  // 降低云层透明度
        this.cloudRotationSpeed = 0.001;  // 降低云层旋转速度
        this.cloudRotation = 0;
        this.globeLineColor = [0.4, 0.6, 0.8];  // 网格线颜色
        this.globeLineWidth = 0.5;  // 网格线宽度
        this.globeLineOpacity = 0.4;  // 网格线透明度
        
        // 着色器程序
        this.earthProgram = null;
        this.atmosphereProgram = null;
        this.cloudProgram = null;
        this.globeProgram = null;  // 网格线着色器
        
        // 几何体
        this.earthGeometry = null;
        this.atmosphereGeometry = null;
        this.cloudGeometry = null;
        this.globeGeometry = null;  // 网格线几何体
        
        // 缓冲区
        this.buffers = {};
        
        // 矩阵
        this.modelMatrix = new Matrix4();
        this.normalMatrix = new Matrix4();
        
        this.init();
    }

    /**
     * 初始化
     */
    async init() {
        this.initShaders();
        this.initGeometry();
        this.initBuffers();
        await this.initTextures();
    }

    /**
     * 初始化着色器
     */
    initShaders() {
        // 地球着色器
        this.earthProgram = new ShaderProgram(this.gl);
        this.earthProgram.load(earthVertexShader, earthFragmentShader);
        
        // 大气层着色器
        this.atmosphereProgram = new ShaderProgram(this.gl);
        this.atmosphereProgram.load(atmosphereVertexShader, atmosphereFragmentShader);
        
        // 云层着色器
        this.cloudProgram = new ShaderProgram(this.gl);
        this.cloudProgram.load(cloudVertexShader, cloudFragmentShader);
        
        // 地球仪网格线着色器
        this.globeProgram = new ShaderProgram(this.gl);
        this.globeProgram.load(globeVertexShader, globeFragmentShader);
    }

    /**
     * 初始化几何体
     */
    initGeometry() {
        // 地球几何体
        this.earthGeometry = GeometryUtils.createSphere(this.radius, 128, 64);
        
        // 大气层几何体（稍大的球体）
        this.atmosphereGeometry = GeometryUtils.createSphere(this.radius * 1.05, 64, 32);
        
        // 云层几何体
        this.cloudGeometry = GeometryUtils.createSphere(this.radius * 1.02, 64, 32);
        
        // 地球仪网格线几何体（稍大于地球，避免z-fighting）
        this.globeGeometry = GeometryUtils.createSphere(this.radius * 1.005, 128, 64);
    }

    /**
     * 初始化缓冲区
     */
    initBuffers() {
        // 地球缓冲区
        this.buffers.earth = {
            position: this.createBuffer(this.earthGeometry.positions),
            normal: this.createBuffer(this.earthGeometry.normals),
            texCoord: this.createBuffer(this.earthGeometry.texCoords),
            index: this.createIndexBuffer(this.earthGeometry.indices),
            indexCount: this.earthGeometry.indices.length
        };
        
        // 大气层缓冲区
        this.buffers.atmosphere = {
            position: this.createBuffer(this.atmosphereGeometry.positions),
            normal: this.createBuffer(this.atmosphereGeometry.normals),
            index: this.createIndexBuffer(this.atmosphereGeometry.indices),
            indexCount: this.atmosphereGeometry.indices.length
        };
        
        // 云层缓冲区
        this.buffers.cloud = {
            position: this.createBuffer(this.cloudGeometry.positions),
            texCoord: this.createBuffer(this.cloudGeometry.texCoords),
            index: this.createIndexBuffer(this.cloudGeometry.indices),
            indexCount: this.cloudGeometry.indices.length
        };
        
        // 地球仪网格线缓冲区
        this.buffers.globe = {
            position: this.createBuffer(this.globeGeometry.positions),
            index: this.createIndexBuffer(this.globeGeometry.indices),
            indexCount: this.globeGeometry.indices.length
        };
    }

    /**
     * 创建缓冲区
     */
    createBuffer(data) {
        const buffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, data, this.gl.STATIC_DRAW);
        return buffer;
    }

    /**
     * 创建索引缓冲区
     */
    createIndexBuffer(data) {
        const buffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, buffer);
        this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, data, this.gl.STATIC_DRAW);
        return buffer;
    }

    /**
     * 初始化纹理
     */
    async initTextures() {
        // 创建程序化纹理
        this.textureManager.createEarthTexture();
        this.textureManager.createCloudTexture();
        this.textureManager.createNightTexture();
        
        // 尝试加载在线纹理（备用）
        try {
            await this.textureManager.loadTexture('earth-hd', 
                'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg');
        } catch (e) {
            console.log('Using procedural earth texture');
        }
    }

    /**
     * 更新
     */
    update(deltaTime) {
        if (this.autoRotate) {
            this.rotation += this.rotationSpeed * deltaTime * 60;
        }
        this.cloudRotation += this.cloudRotationSpeed * deltaTime * 60;
    }

    /**
     * 渲染
     */
    render(viewMatrix, projectionMatrix, cameraPosition) {
        // 更新模型矩阵
        this.modelMatrix.identity().rotateY(this.rotation);
        
        // 计算法线矩阵
        this.normalMatrix = this.modelMatrix.clone().invert().transpose();
        
        // 确保深度写入启用，混合禁用
        this.gl.depthMask(true);
        this.gl.disable(this.gl.BLEND);
        this.gl.enable(this.gl.DEPTH_TEST);
        this.gl.depthFunc(this.gl.LEQUAL);
        this.gl.enable(this.gl.CULL_FACE);
        this.gl.cullFace(this.gl.BACK);
        
        // 只渲染地球本体，暂时禁用云层和大气层验证问题根源
        this.renderEarth(viewMatrix, projectionMatrix, cameraPosition);
        
        // 暂时完全禁用云层和大气层
        // if (this.showClouds) {
        //     this.renderClouds(viewMatrix, projectionMatrix);
        // }
        // if (this.showAtmosphere) {
        //     this.renderAtmosphere(viewMatrix, projectionMatrix, cameraPosition);
        // }
    }

    /**
     * 渲染地球
     */
    renderEarth(viewMatrix, projectionMatrix, cameraPosition) {
        // 地球是不透明物体，确保深度写入启用
        this.gl.depthMask(true);
        this.gl.disable(this.gl.BLEND);
        this.gl.enable(this.gl.CULL_FACE);
        this.gl.cullFace(this.gl.BACK);
        
        this.earthProgram.use();
        
        const buffers = this.buffers.earth;
        
        // 绑定位置属性
        const positionLoc = this.earthProgram.getAttributeLocation('a_position');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffers.position);
        this.gl.enableVertexAttribArray(positionLoc);
        this.gl.vertexAttribPointer(positionLoc, 3, this.gl.FLOAT, false, 0, 0);
        
        // 绑定法线属性
        const normalLoc = this.earthProgram.getAttributeLocation('a_normal');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffers.normal);
        this.gl.enableVertexAttribArray(normalLoc);
        this.gl.vertexAttribPointer(normalLoc, 3, this.gl.FLOAT, false, 0, 0);
        
        // 绑定纹理坐标属性
        const texCoordLoc = this.earthProgram.getAttributeLocation('a_texCoord');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffers.texCoord);
        this.gl.enableVertexAttribArray(texCoordLoc);
        this.gl.vertexAttribPointer(texCoordLoc, 2, this.gl.FLOAT, false, 0, 0);
        
        // 设置uniforms
        this.earthProgram.setUniformMatrix4('u_modelMatrix', this.modelMatrix.getElements());
        this.earthProgram.setUniformMatrix4('u_viewMatrix', viewMatrix);
        this.earthProgram.setUniformMatrix4('u_projectionMatrix', projectionMatrix);
        this.earthProgram.setUniformMatrix4('u_normalMatrix', this.normalMatrix.getElements());
        
        this.earthProgram.setUniform('u_cameraPosition', cameraPosition);
        this.earthProgram.setUniform('u_lightDirection', [1, 0.5, 1]);
        this.earthProgram.setUniform('u_ambientLight', [0.08, 0.08, 0.12]);
        this.earthProgram.setUniform('u_diffuseLight', [0.5, 0.5, 0.45]);
        this.earthProgram.setUniform('u_specularLight', [0.05, 0.05, 0.05]);
        this.earthProgram.setUniform('u_shininess', 8.0);
        this.earthProgram.setUniform('u_showAtmosphere', false);
        this.earthProgram.setUniform('u_atmosphereStrength', 0.0);
        
        // 绑定纹理
        this.textureManager.bindTexture('earth', 0);
        this.earthProgram.setUniformTexture('u_earthTexture', 0);
        
        this.textureManager.bindTexture('night', 1);
        this.earthProgram.setUniformTexture('u_nightTexture', 1);
        
        // 绘制
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, buffers.index);
        this.gl.drawElements(this.gl.TRIANGLES, buffers.indexCount, this.gl.UNSIGNED_SHORT, 0);
        
        // 清理
        this.gl.disableVertexAttribArray(positionLoc);
        this.gl.disableVertexAttribArray(normalLoc);
        this.gl.disableVertexAttribArray(texCoordLoc);
    }

    /**
     * 渲染大气层
     */
    renderAtmosphere(viewMatrix, projectionMatrix, cameraPosition) {
        // 大气层是半透明的，禁用深度写入但保留深度测试
        this.gl.depthMask(false);
        this.gl.enable(this.gl.BLEND);
        this.gl.blendFunc(this.gl.SRC_ALPHA, this.gl.ONE_MINUS_SRC_ALPHA);
        this.gl.disable(this.gl.CULL_FACE);
        
        this.atmosphereProgram.use();
        
        const buffers = this.buffers.atmosphere;
        
        const positionLoc = this.atmosphereProgram.getAttributeLocation('a_position');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffers.position);
        this.gl.enableVertexAttribArray(positionLoc);
        this.gl.vertexAttribPointer(positionLoc, 3, this.gl.FLOAT, false, 0, 0);
        
        const normalLoc = this.atmosphereProgram.getAttributeLocation('a_normal');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffers.normal);
        this.gl.enableVertexAttribArray(normalLoc);
        this.gl.vertexAttribPointer(normalLoc, 3, this.gl.FLOAT, false, 0, 0);
        
        this.atmosphereProgram.setUniformMatrix4('u_modelMatrix', this.modelMatrix.getElements());
        this.atmosphereProgram.setUniformMatrix4('u_viewMatrix', viewMatrix);
        this.atmosphereProgram.setUniformMatrix4('u_projectionMatrix', projectionMatrix);
        
        this.atmosphereProgram.setUniform('u_cameraPosition', cameraPosition);
        this.atmosphereProgram.setUniform('u_atmosphereStrength', this.atmosphereStrength * 0.15);
        this.atmosphereProgram.setUniform('u_atmosphereColor', [0.2, 0.35, 0.7]);
        
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, buffers.index);
        this.gl.drawElements(this.gl.TRIANGLES, buffers.indexCount, this.gl.UNSIGNED_SHORT, 0);
        
        this.gl.disableVertexAttribArray(positionLoc);
        this.gl.disableVertexAttribArray(normalLoc);
        
        // 恢复状态
        this.gl.depthMask(true);
        this.gl.enable(this.gl.CULL_FACE);
    }

    /**
     * 渲染云层
     */
    renderClouds(viewMatrix, projectionMatrix) {
        // 云层是半透明的
        this.gl.depthMask(false);
        this.gl.enable(this.gl.BLEND);
        this.gl.blendFunc(this.gl.SRC_ALPHA, this.gl.ONE_MINUS_SRC_ALPHA);
        this.gl.enable(this.gl.CULL_FACE);
        this.gl.cullFace(this.gl.BACK);
        
        this.cloudProgram.use();
        
        const buffers = this.buffers.cloud;
        
        const positionLoc = this.cloudProgram.getAttributeLocation('a_position');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffers.position);
        this.gl.enableVertexAttribArray(positionLoc);
        this.gl.vertexAttribPointer(positionLoc, 3, this.gl.FLOAT, false, 0, 0);
        
        const texCoordLoc = this.cloudProgram.getAttributeLocation('a_texCoord');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffers.texCoord);
        this.gl.enableVertexAttribArray(texCoordLoc);
        this.gl.vertexAttribPointer(texCoordLoc, 2, this.gl.FLOAT, false, 0, 0);
        
        const cloudMatrix = new Matrix4().identity().rotateY(this.cloudRotation);
        this.cloudProgram.setUniformMatrix4('u_modelMatrix', cloudMatrix.getElements());
        this.cloudProgram.setUniformMatrix4('u_viewMatrix', viewMatrix);
        this.cloudProgram.setUniformMatrix4('u_projectionMatrix', projectionMatrix);
        
        this.cloudProgram.setUniform('u_time', performance.now() / 1000);
        this.cloudProgram.setUniform('u_rotationSpeed', this.cloudRotationSpeed);
        this.cloudProgram.setUniform('u_cloudOpacity', this.cloudOpacity * 0.35);
        
        this.textureManager.bindTexture('cloud', 0);
        this.cloudProgram.setUniformTexture('u_cloudTexture', 0);
        
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, buffers.index);
        this.gl.drawElements(this.gl.TRIANGLES, buffers.indexCount, this.gl.UNSIGNED_SHORT, 0);
        
        this.gl.disableVertexAttribArray(positionLoc);
        this.gl.disableVertexAttribArray(texCoordLoc);
        
        // 恢复深度写入
        this.gl.depthMask(true);
    }

    /**
     * 渲染地球仪网格线
     */
    renderGlobeLines(viewMatrix, projectionMatrix) {
        if (!this.showGlobeLines) return;

        this.gl.depthMask(false);
        this.gl.enable(this.gl.BLEND);
        this.gl.blendFunc(this.gl.SRC_ALPHA, this.gl.ONE_MINUS_SRC_ALPHA);

        this.globeProgram.use();

        const buffers = this.buffers.globe;

        const positionLoc = this.globeProgram.getAttributeLocation('a_position');
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffers.position);
        this.gl.enableVertexAttribArray(positionLoc);
        this.gl.vertexAttribPointer(positionLoc, 3, this.gl.FLOAT, false, 0, 0);

        this.globeProgram.setUniformMatrix4('u_modelMatrix', this.modelMatrix.getElements());
        this.globeProgram.setUniformMatrix4('u_viewMatrix', viewMatrix);
        this.globeProgram.setUniformMatrix4('u_projectionMatrix', projectionMatrix);

        this.globeProgram.setUniform('u_lineColor', this.globeLineColor);
        this.globeProgram.setUniform('u_lineWidth', this.globeLineWidth * 0.5);
        this.globeProgram.setUniform('u_opacity', this.globeLineOpacity * 0.3);

        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, buffers.index);
        this.gl.drawElements(this.gl.TRIANGLES, buffers.indexCount, this.gl.UNSIGNED_SHORT, 0);

        this.gl.disableVertexAttribArray(positionLoc);
        
        // 恢复状态
        this.gl.disable(this.gl.BLEND);
        this.gl.depthMask(true);
    }

    /**
     * 设置网格线显示
     */
    setShowGlobeLines(show) {
        this.showGlobeLines = show;
    }

    /**
     * 设置网格线颜色
     */
    setGlobeLineColor(color) {
        this.globeLineColor = color;
    }

    /**
     * 设置旋转速度
     */
    setRotationSpeed(speed) {
        this.rotationSpeed = speed * 0.001;
    }

    /**
     * 设置自动旋转
     */
    setAutoRotate(autoRotate) {
        this.autoRotate = autoRotate;
    }

    /**
     * 设置大气层显示
     */
    setShowAtmosphere(show) {
        this.showAtmosphere = show;
    }

    /**
     * 设置云层显示
     */
    setShowClouds(show) {
        this.showClouds = show;
    }

    /**
     * 设置大气层强度
     */
    setAtmosphereStrength(strength) {
        this.atmosphereStrength = strength;
    }

    /**
     * 设置云层透明度
     */
    setCloudOpacity(opacity) {
        this.cloudOpacity = opacity;
    }

    /**
     * 销毁
     */
    destroy() {
        // 删除缓冲区
        Object.values(this.buffers).forEach(bufferSet => {
            Object.values(bufferSet).forEach(buffer => {
                if (buffer && typeof buffer === 'object') {
                    this.gl.deleteBuffer(buffer);
                }
            });
        });
        
        // 销毁着色器程序
        this.earthProgram?.destroy();
        this.atmosphereProgram?.destroy();
        this.cloudProgram?.destroy();
        this.globeProgram?.destroy();
        
        // 销毁纹理
        this.textureManager.destroyAll();
    }
}
