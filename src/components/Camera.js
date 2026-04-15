/**
 * 相机类
 */
import { Matrix4, MathUtils } from '../utils/MathUtils.js';

export class Camera {
    constructor(fov = 45, aspect = 1, near = 0.1, far = 1000) {
        this.fov = fov;
        this.aspect = aspect;
        this.near = near;
        this.far = far;
        
        // 球坐标
        this.radius = 3.5;
        this.theta = 0; // 水平角度
        this.phi = Math.PI / 2; // 垂直角度
        
        // 限制
        this.minRadius = 1.5;
        this.maxRadius = 10;
        this.minPhi = 0.1;
        this.maxPhi = Math.PI - 0.1;
        
        // 目标点
        this.target = [0, 0, 0];
        
        // 上向量
        this.up = [0, 1, 0];
        
        // 矩阵
        this.viewMatrix = new Matrix4();
        this.projectionMatrix = new Matrix4();
        
        // 动画
        this.isAnimating = false;
        this.animationStart = null;
        this.animationDuration = 0;
        this.startRadius = 0;
        this.startTheta = 0;
        this.startPhi = 0;
        this.targetRadius = 0;
        this.targetTheta = 0;
        this.targetPhi = 0;
        
        this.updateProjectionMatrix();
        this.updateViewMatrix();
    }

    /**
     * 更新投影矩阵
     */
    updateProjectionMatrix() {
        this.projectionMatrix.perspective(
            MathUtils.degToRad(this.fov),
            this.aspect,
            this.near,
            this.far
        );
    }

    /**
     * 更新视图矩阵
     */
    updateViewMatrix() {
        const position = this.getPosition();
        this.viewMatrix.lookAt(position, this.target, this.up);
    }

    /**
     * 获取相机位置
     */
    getPosition() {
        const x = this.radius * Math.sin(this.phi) * Math.sin(this.theta);
        const y = this.radius * Math.cos(this.phi);
        const z = this.radius * Math.sin(this.phi) * Math.cos(this.theta);
        return [x, y, z];
    }

    /**
     * 设置宽高比
     */
    setAspect(aspect) {
        this.aspect = aspect;
        this.updateProjectionMatrix();
    }

    /**
     * 旋转相机
     */
    rotate(deltaTheta, deltaPhi) {
        if (this.isAnimating) return;
        
        this.theta += deltaTheta;
        this.phi += deltaPhi;
        
        // 限制垂直角度
        this.phi = MathUtils.clamp(this.phi, this.minPhi, this.maxPhi);
        
        this.updateViewMatrix();
    }

    /**
     * 缩放相机
     */
    zoom(deltaRadius) {
        if (this.isAnimating) return;
        
        this.radius += deltaRadius;
        this.radius = MathUtils.clamp(this.radius, this.minRadius, this.maxRadius);
        
        this.updateViewMatrix();
    }

    /**
     * 设置缩放
     */
    setZoom(radius) {
        this.radius = MathUtils.clamp(radius, this.minRadius, this.maxRadius);
        this.updateViewMatrix();
    }

    /**
     * 重置相机
     */
    reset() {
        this.animateTo(3.5, 0, Math.PI / 2, 1000);
    }

    /**
     * 飞行到指定经纬度
     */
    flyTo(lng, lat, duration = 1500) {
        // 将经纬度转换为球坐标
        const targetTheta = MathUtils.degToRad(-lng);
        const targetPhi = MathUtils.degToRad(90 - lat);
        
        // 使用更远的距离避免过曝和闪烁
        this.animateTo(3.0, targetTheta, targetPhi, duration);
    }

    /**
     * 动画到指定位置
     */
    animateTo(radius, theta, phi, duration) {
        this.isAnimating = true;
        this.animationStart = performance.now();
        this.animationDuration = duration;
        
        this.startRadius = this.radius;
        this.startTheta = this.theta;
        this.startPhi = this.phi;
        
        this.targetRadius = MathUtils.clamp(radius, this.minRadius, this.maxRadius);
        this.targetTheta = theta;
        this.targetPhi = MathUtils.clamp(phi, this.minPhi, this.maxPhi);
    }

    /**
     * 更新动画
     */
    update() {
        if (!this.isAnimating) return;
        
        const now = performance.now();
        const elapsed = now - this.animationStart;
        const progress = Math.min(elapsed / this.animationDuration, 1);
        
        // 使用平滑插值
        const t = MathUtils.smoothStep(0, 1, progress);
        
        this.radius = MathUtils.lerp(this.startRadius, this.targetRadius, t);
        this.theta = MathUtils.lerp(this.startTheta, this.targetTheta, t);
        this.phi = MathUtils.lerp(this.startPhi, this.targetPhi, t);
        
        this.updateViewMatrix();
        
        if (progress >= 1) {
            this.isAnimating = false;
        }
    }

    /**
     * 获取视图矩阵
     */
    getViewMatrix() {
        return this.viewMatrix.getElements();
    }

    /**
     * 获取投影矩阵
     */
    getProjectionMatrix() {
        return this.projectionMatrix.getElements();
    }

    /**
     * 获取视图投影矩阵
     */
    getViewProjectionMatrix() {
        const vp = new Matrix4();
        vp.elements = new Float32Array(this.projectionMatrix.getElements());
        vp.multiply(this.viewMatrix);
        return vp.getElements();
    }

    /**
     * 屏幕坐标转射线
     */
    screenToRay(screenX, screenY, viewportWidth, viewportHeight) {
        // 归一化设备坐标
        const x = (screenX / viewportWidth) * 2 - 1;
        const y = -(screenY / viewportHeight) * 2 + 1;
        
        // 计算射线方向
        const tanFov = Math.tan(MathUtils.degToRad(this.fov) / 2);
        const aspect = viewportWidth / viewportHeight;
        
        const rayDir = new Float32Array([
            x * tanFov * aspect,
            y * tanFov,
            -1
        ]);
        
        // 转换到世界空间
        const viewMatrix = this.viewMatrix.clone().invert();
        const origin = this.getPosition();
        
        return { origin, direction: rayDir };
    }

    /**
     * 射线与球体相交检测
     */
    rayIntersectSphere(rayOrigin, rayDir, sphereCenter, sphereRadius) {
        const oc = [
            rayOrigin[0] - sphereCenter[0],
            rayOrigin[1] - sphereCenter[1],
            rayOrigin[2] - sphereCenter[2]
        ];
        
        const a = rayDir[0] * rayDir[0] + rayDir[1] * rayDir[1] + rayDir[2] * rayDir[2];
        const b = 2 * (oc[0] * rayDir[0] + oc[1] * rayDir[1] + oc[2] * rayDir[2]);
        const c = oc[0] * oc[0] + oc[1] * oc[1] + oc[2] * oc[2] - sphereRadius * sphereRadius;
        
        const discriminant = b * b - 4 * a * c;
        
        if (discriminant < 0) {
            return null;
        }
        
        const t = (-b - Math.sqrt(discriminant)) / (2 * a);
        
        if (t < 0) {
            return null;
        }
        
        return [
            rayOrigin[0] + t * rayDir[0],
            rayOrigin[1] + t * rayDir[1],
            rayOrigin[2] + t * rayDir[2]
        ];
    }
}
