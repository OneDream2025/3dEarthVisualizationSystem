/**
 * 交互控制器类
 */
import { globalEvents, Events } from '../core/EventEmitter.js';

export class InteractionController {
    constructor(canvas, camera, markerSystem) {
        this.canvas = canvas;
        this.camera = camera;
        this.markerSystem = markerSystem;
        
        // 鼠标状态
        this.isDragging = false;
        this.lastMouseX = 0;
        this.lastMouseY = 0;
        this.mouseX = 0;
        this.mouseY = 0;
        
        // 触摸状态
        this.touches = new Map();
        this.lastTouchDistance = 0;
        
        // 配置
        this.rotateSensitivity = 0.005;
        this.zoomSensitivity = 0.001;
        
        this.init();
    }

    /**
     * 初始化
     */
    init() {
        this.bindEvents();
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 鼠标事件
        this.canvas.addEventListener('mousedown', this.onMouseDown.bind(this));
        this.canvas.addEventListener('mousemove', this.onMouseMove.bind(this));
        this.canvas.addEventListener('mouseup', this.onMouseUp.bind(this));
        this.canvas.addEventListener('wheel', this.onWheel.bind(this), { passive: false });
        this.canvas.addEventListener('dblclick', this.onDoubleClick.bind(this));
        this.canvas.addEventListener('contextmenu', e => e.preventDefault());
        
        // 触摸事件
        this.canvas.addEventListener('touchstart', this.onTouchStart.bind(this), { passive: false });
        this.canvas.addEventListener('touchmove', this.onTouchMove.bind(this), { passive: false });
        this.canvas.addEventListener('touchend', this.onTouchEnd.bind(this));
        
        // 窗口事件
        window.addEventListener('resize', this.onResize.bind(this));
    }

    /**
     * 鼠标按下
     */
    onMouseDown(event) {
        this.isDragging = true;
        this.lastMouseX = event.clientX;
        this.lastMouseY = event.clientY;
        
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = event.clientX - rect.left;
        const mouseY = event.clientY - rect.top;
        
        // 检查是否点击了标记点
        const marker = this.markerSystem?.pickMarker(
            mouseX, 
            mouseY, 
            rect.width, 
            rect.height,
            this.camera.getViewMatrix(),
            this.camera.getProjectionMatrix()
        );
        
        if (marker) {
            this.markerSystem.setSelectedMarker(marker);
        }
    }

    /**
     * 鼠标移动
     */
    onMouseMove(event) {
        this.mouseX = event.clientX;
        this.mouseY = event.clientY;
        
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = event.clientX - rect.left;
        const mouseY = event.clientY - rect.top;
        
        // 检查悬停
        if (this.markerSystem) {
            const marker = this.markerSystem.pickMarker(
                mouseX,
                mouseY,
                rect.width,
                rect.height,
                this.camera.getViewMatrix(),
                this.camera.getProjectionMatrix()
            );
            this.markerSystem.setHoveredMarker(marker);
            
            // 更新光标样式
            this.canvas.style.cursor = marker ? 'pointer' : (this.isDragging ? 'grabbing' : 'grab');
        }
        
        if (!this.isDragging) return;
        
        const deltaX = event.clientX - this.lastMouseX;
        const deltaY = event.clientY - this.lastMouseY;
        
        // 旋转相机
        this.camera.rotate(
            deltaX * this.rotateSensitivity,
            -deltaY * this.rotateSensitivity
        );
        
        this.lastMouseX = event.clientX;
        this.lastMouseY = event.clientY;
        
        globalEvents.emit(Events.CAMERA_MOVE);
    }

    /**
     * 鼠标释放
     */
    onMouseUp() {
        this.isDragging = false;
        this.canvas.style.cursor = 'grab';
    }

    /**
     * 鼠标滚轮
     */
    onWheel(event) {
        event.preventDefault();
        
        const delta = event.deltaY * this.zoomSensitivity;
        this.camera.zoom(delta);
        
        globalEvents.emit(Events.EARTH_ZOOM_CHANGE, this.camera.radius);
    }

    /**
     * 双击
     */
    onDoubleClick(event) {
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = event.clientX - rect.left;
        const mouseY = event.clientY - rect.top;
        
        // 检查是否双击了标记点
        const marker = this.markerSystem?.pickMarker(
            mouseX,
            mouseY,
            rect.width,
            rect.height,
            this.camera.getViewMatrix(),
            this.camera.getProjectionMatrix()
        );
        
        if (marker) {
            // 飞行到标记点位置
            this.camera.flyTo(marker.lng, marker.lat, 1500);
        } else {
            // 重置视角
            this.camera.reset();
        }
        
        globalEvents.emit(Events.CAMERA_MOVE);
    }

    /**
     * 触摸开始
     */
    onTouchStart(event) {
        event.preventDefault();
        
        for (let i = 0; i < event.changedTouches.length; i++) {
            const touch = event.changedTouches[i];
            this.touches.set(touch.identifier, {
                x: touch.clientX,
                y: touch.clientY
            });
        }
        
        if (this.touches.size === 2) {
            // 计算初始触摸距离
            const touchArray = Array.from(this.touches.values());
            const dx = touchArray[0].x - touchArray[1].x;
            const dy = touchArray[0].y - touchArray[1].y;
            this.lastTouchDistance = Math.sqrt(dx * dx + dy * dy);
        }
    }

    /**
     * 触摸移动
     */
    onTouchMove(event) {
        event.preventDefault();
        
        if (this.touches.size === 1) {
            // 单指旋转
            const touch = event.changedTouches[0];
            const lastTouch = this.touches.get(touch.identifier);
            
            if (lastTouch) {
                const deltaX = touch.clientX - lastTouch.x;
                const deltaY = touch.clientY - lastTouch.y;
                
                this.camera.rotate(
                    deltaX * this.rotateSensitivity,
                    -deltaY * this.rotateSensitivity
                );
                
                lastTouch.x = touch.clientX;
                lastTouch.y = touch.clientY;
            }
        } else if (this.touches.size === 2) {
            // 双指缩放
            const touches = event.touches;
            const dx = touches[0].clientX - touches[1].clientX;
            const dy = touches[0].clientY - touches[1].clientY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            const delta = (this.lastTouchDistance - distance) * this.zoomSensitivity * 2;
            this.camera.zoom(delta);
            
            this.lastTouchDistance = distance;
        }
        
        globalEvents.emit(Events.CAMERA_MOVE);
    }

    /**
     * 触摸结束
     */
    onTouchEnd(event) {
        for (let i = 0; i < event.changedTouches.length; i++) {
            const touch = event.changedTouches[i];
            this.touches.delete(touch.identifier);
        }
    }

    /**
     * 窗口大小改变
     */
    onResize() {
        const rect = this.canvas.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
        
        this.camera.setAspect(rect.width / rect.height);
    }

    /**
     * 获取鼠标位置
     */
    getMousePosition() {
        return { x: this.mouseX, y: this.mouseY };
    }

    /**
     * 销毁
     */
    destroy() {
        // 移除事件监听器
        this.canvas.removeEventListener('mousedown', this.onMouseDown);
        this.canvas.removeEventListener('mousemove', this.onMouseMove);
        this.canvas.removeEventListener('mouseup', this.onMouseUp);
        this.canvas.removeEventListener('wheel', this.onWheel);
        this.canvas.removeEventListener('dblclick', this.onDoubleClick);
        this.canvas.removeEventListener('touchstart', this.onTouchStart);
        this.canvas.removeEventListener('touchmove', this.onTouchMove);
        this.canvas.removeEventListener('touchend', this.onTouchEnd);
        window.removeEventListener('resize', this.onResize);
    }
}
