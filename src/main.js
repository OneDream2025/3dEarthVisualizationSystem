/**
 * 3D地球可视化系统 - 主程序入口
 */
import { WebGLContext } from './core/WebGLContext.js';
import { globalEvents, Events } from './core/EventEmitter.js';
import { Earth } from './components/Earth.js';
import { Camera } from './components/Camera.js';
import { MarkerSystem } from './components/MarkerSystem.js';
import { FlightSystem } from './components/FlightSystem.js';
import { DataVisualization } from './components/DataVisualization.js';
import { InteractionController } from './components/InteractionController.js';
import { UIController } from './components/UIController.js';

class EarthVisualizationSystem {
    constructor() {
        this.canvas = null;
        this.webglContext = null;
        this.earth = null;
        this.camera = null;
        this.markerSystem = null;
        this.flightSystem = null;
        this.dataVisualization = null;
        this.interactionController = null;
        this.uiController = null;
        
        // 渲染循环
        this.isRunning = false;
        this.lastTime = 0;
        this.frameCount = 0;
        this.lastFpsTime = 0;
        this.fps = 60;
        
        this.init();
    }

    /**
     * 初始化系统
     */
    async init() {
        try {
            console.log('🌍 初始化3D地球可视化系统...');
            
            // 获取画布
            this.canvas = document.getElementById('webgl-canvas');
            if (!this.canvas) {
                throw new Error('Canvas element not found');
            }
            
            // 初始化WebGL上下文
            this.webglContext = new WebGLContext(this.canvas);
            const gl = this.webglContext.getContext();
            
            // 设置画布大小
            this.webglContext.resize();
            
            // 初始化相机
            const aspect = this.webglContext.getAspectRatio();
            this.camera = new Camera(45, aspect, 0.1, 1000);
            
            // 初始化地球
            this.earth = new Earth(gl);
            await this.earth.init();
            
            // 初始化标记点系统
            this.markerSystem = new MarkerSystem(gl);
            
            // 初始化飞线系统
            this.flightSystem = new FlightSystem(gl);
            
            // 初始化数据可视化
            this.dataVisualization = new DataVisualization(gl);
            
            // 初始化交互控制器
            this.interactionController = new InteractionController(
                this.canvas,
                this.camera,
                this.markerSystem
            );
            
            // 初始化UI控制器
            this.uiController = new UIController(
                this.earth,
                this.camera,
                this.markerSystem,
                this.flightSystem
            );
            
            // 添加示例数据
            this.addSampleData();
            
            // 绑定窗口大小改变事件
            window.addEventListener('resize', this.onResize.bind(this));
            
            // 隐藏加载界面
            setTimeout(() => {
                this.uiController.hideLoading();
            }, 1000);
            
            // 启动渲染循环
            this.start();
            
            console.log('✅ 3D地球可视化系统初始化完成');
            
        } catch (error) {
            console.error('❌ 初始化失败:', error);
            this.showError(error.message);
        }
    }

    /**
     * 添加示例数据
     */
    addSampleData() {
        // 添加标记点 - 主要城市
        const cities = [
            { name: '北京', lng: 116.4074, lat: 39.9042, type: '首都', value: '2154万' },
            { name: '上海', lng: 121.4737, lat: 31.2304, type: '直辖市', value: '2424万' },
            { name: '纽约', lng: -74.0060, lat: 40.7128, type: '金融', value: '837万' },
            { name: '伦敦', lng: -0.1276, lat: 51.5074, type: '金融', value: '898万' },
            { name: '东京', lng: 139.6917, lat: 35.6895, type: '首都', value: '1396万' },
            { name: '悉尼', lng: 151.2093, lat: -33.8688, type: '港口', value: '531万' },
            { name: '迪拜', lng: 55.2708, lat: 25.2048, type: '贸易', value: '333万' },
            { name: '新加坡', lng: 103.8198, lat: 1.3521, type: '贸易', value: '569万' },
            { name: '巴黎', lng: 2.3522, lat: 48.8566, type: '文化', value: '215万' },
            { name: '莫斯科', lng: 37.6173, lat: 55.7558, type: '首都', value: '1254万' },
            { name: '开罗', lng: 31.2357, lat: 30.0444, type: '历史', value: '984万' },
            { name: '里约热内卢', lng: -43.1729, lat: -22.9068, type: '旅游', value: '675万' },
            { name: '洛杉矶', lng: -118.2437, lat: 34.0522, type: '娱乐', value: '399万' },
            { name: '旧金山', lng: -122.4194, lat: 37.7749, type: '科技', value: '87万' },
            { name: '孟买', lng: 72.8777, lat: 19.0760, type: '商业', value: '2040万' },
            { name: '首尔', lng: 126.9780, lat: 37.5665, type: '科技', value: '972万' },
            { name: '曼谷', lng: 100.5018, lat: 13.7563, type: '旅游', value: '1053万' },
            { name: '伊斯坦布尔', lng: 28.9784, lat: 41.0082, type: '历史', value: '1546万' }
        ];
        
        cities.forEach((city, index) => {
            // 根据类型设置颜色
            let color;
            switch (city.type) {
                case '首都': color = [1.0, 0.3, 0.3]; break;
                case '金融': color = [0.3, 0.8, 0.3]; break;
                case '科技': color = [0.3, 0.5, 1.0]; break;
                case '贸易': color = [1.0, 0.8, 0.2]; break;
                case '旅游': color = [0.8, 0.3, 0.8]; break;
                default: color = [0.5, 0.8, 1.0];
            }
            
            this.markerSystem.addMarker(`city_${index}`, city.lng, city.lat, {
                color: color,
                size: 0.06 + Math.random() * 0.02,
                data: city
            });
        });
        
        // 添加飞线 - 主要航线
        const routes = [
            { from: [116.4074, 39.9042], to: [-74.0060, 40.7128] }, // 北京-纽约
            { from: [121.4737, 31.2304], to: [-0.1276, 51.5074] }, // 上海-伦敦
            { from: [139.6917, 35.6895], to: [151.2093, -33.8688] }, // 东京-悉尼
            { from: [55.2708, 25.2048], to: [103.8198, 1.3521] }, // 迪拜-新加坡
            { from: [2.3522, 48.8566], to: [37.6173, 55.7558] }, // 巴黎-莫斯科
            { from: [-118.2437, 34.0522], to: [126.9780, 37.5665] }, // 洛杉矶-首尔
            { from: [-122.4194, 37.7749], to: [139.6917, 35.6895] }, // 旧金山-东京
            { from: [72.8777, 19.0760], to: [55.2708, 25.2048] }, // 孟买-迪拜
        ];
        
        routes.forEach((route, index) => {
            this.flightSystem.addFlight(
                route.from[0], route.from[1],
                route.to[0], route.to[1],
                {
                    duration: 3000 + Math.random() * 2000,
                    delay: index * 500,
                    startColor: [0.2, 0.8, 1.0],
                    endColor: [1.0, 0.4, 0.2],
                    loop: true
                }
            );
        });
        
        // 添加热力图数据
        const heatmapPoints = [
            { lng: 116.4074, lat: 39.9042, intensity: 95 },
            { lng: 121.4737, lat: 31.2304, intensity: 90 },
            { lng: 113.2644, lat: 23.1291, intensity: 85 },
            { lng: 114.0579, lat: 22.5431, intensity: 88 },
            { lng: 139.6917, lat: 35.6895, intensity: 92 },
            { lng: -74.0060, lat: 40.7128, intensity: 88 },
            { lng: -0.1276, lat: 51.5074, intensity: 85 },
            { lng: 2.3522, lat: 48.8566, intensity: 82 },
            { lng: 151.2093, lat: -33.8688, intensity: 75 },
            { lng: 55.2708, lat: 25.2048, intensity: 78 },
            { lng: 103.8198, lat: 1.3521, intensity: 80 },
            { lng: 126.9780, lat: 37.5665, intensity: 87 },
            { lng: 100.5018, lat: 13.7563, intensity: 76 },
            { lng: 72.8777, lat: 19.0760, intensity: 89 },
            { lng: 77.2090, lat: 28.6139, intensity: 86 },
            { lng: -43.1729, lat: -22.9068, intensity: 72 },
            { lng: -58.3816, lat: -34.6037, intensity: 70 },
            { lng: 37.6173, lat: 55.7558, intensity: 84 },
            { lng: 13.4050, lat: 52.5200, intensity: 81 },
            { lng: 12.4964, lat: 41.9028, intensity: 79 }
        ];
        
        heatmapPoints.forEach(point => {
            this.dataVisualization.addHeatmapPoint(point.lng, point.lat, point.intensity);
        });
        
        // 启用热力图
        this.dataVisualization.setShowHeatmap(true);
        
        // 更新UI统计
        this.uiController.updateStats();
    }

    /**
     * 窗口大小改变
     */
    onResize() {
        if (this.webglContext.resize()) {
            const aspect = this.webglContext.getAspectRatio();
            this.camera.setAspect(aspect);
        }
    }

    /**
     * 启动渲染循环
     */
    start() {
        this.isRunning = true;
        this.lastTime = performance.now();
        this.lastFpsTime = this.lastTime;
        requestAnimationFrame(this.render.bind(this));
    }

    /**
     * 停止渲染循环
     */
    stop() {
        this.isRunning = false;
    }

    /**
     * 渲染循环
     */
    render(currentTime) {
        if (!this.isRunning) return;
        
        // 计算时间增量
        const deltaTime = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;
        
        // 计算FPS
        this.frameCount++;
        if (currentTime - this.lastFpsTime >= 1000) {
            this.fps = this.frameCount;
            this.frameCount = 0;
            this.lastFpsTime = currentTime;
            this.uiController.updateFPS(this.fps);
        }
        
        // 更新相机
        this.camera.update();
        
        // 更新地球
        this.earth.update(deltaTime);
        
        // 更新飞线
        this.flightSystem.update();
        
        // 完全重置WebGL状态 - 关键！防止混合等状态残留
        const gl = this.webglContext.getContext();
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
        
        // 清除画布（颜色缓冲和深度缓冲都必须彻底清除）
        this.webglContext.clear();
        
        // 获取矩阵
        const viewMatrix = this.camera.getViewMatrix();
        const projectionMatrix = this.camera.getProjectionMatrix();
        const cameraPosition = this.camera.getPosition();
        
        // 渲染地球（不透明）
        this.earth.render(viewMatrix, projectionMatrix, cameraPosition);
        
        // 渲染地球仪网格线
        this.earth.renderGlobeLines(viewMatrix, projectionMatrix);
        
        // 渲染数据可视化
        this.dataVisualization.render(viewMatrix, projectionMatrix);
        
        // 渲染飞线
        this.flightSystem.render(viewMatrix, projectionMatrix);
        
        // 渲染标记点
        this.markerSystem.render(viewMatrix, projectionMatrix, cameraPosition);
        
        // 继续下一帧
        requestAnimationFrame(this.render.bind(this));
    }

    /**
     * 显示错误信息
     */
    showError(message) {
        const loadingScreen = document.getElementById('loading-screen');
        if (loadingScreen) {
            loadingScreen.innerHTML = `
                <div style="color: #ff6b6b; text-align: center; padding: 20px;">
                    <h2>初始化失败</h2>
                    <p>${message}</p>
                    <p style="margin-top: 20px; font-size: 14px;">
                        请确保您的浏览器支持WebGL，并尝试刷新页面。
                    </p>
                </div>
            `;
        }
    }

    /**
     * 销毁系统
     */
    destroy() {
        this.stop();
        
        this.earth?.destroy();
        this.markerSystem?.destroy();
        this.flightSystem?.destroy();
        this.dataVisualization?.destroy();
        this.interactionController?.destroy();
        this.uiController?.destroy();
    }
}

// 启动应用
document.addEventListener('DOMContentLoaded', () => {
    window.earthSystem = new EarthVisualizationSystem();
});

// 导出供外部使用
export { EarthVisualizationSystem };
