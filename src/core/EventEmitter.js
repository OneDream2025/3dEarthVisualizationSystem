/**
 * 事件发射器类 - 实现发布-订阅模式
 */
export class EventEmitter {
    constructor() {
        this.events = new Map();
    }

    /**
     * 订阅事件
     * @param {string} event - 事件名称
     * @param {Function} callback - 回调函数
     * @returns {Function} 取消订阅函数
     */
    on(event, callback) {
        if (!this.events.has(event)) {
            this.events.set(event, new Set());
        }
        this.events.get(event).add(callback);
        
        // 返回取消订阅函数
        return () => this.off(event, callback);
    }

    /**
     * 订阅一次性事件
     * @param {string} event - 事件名称
     * @param {Function} callback - 回调函数
     */
    once(event, callback) {
        const onceCallback = (...args) => {
            this.off(event, onceCallback);
            callback(...args);
        };
        this.on(event, onceCallback);
    }

    /**
     * 取消订阅事件
     * @param {string} event - 事件名称
     * @param {Function} callback - 回调函数
     */
    off(event, callback) {
        if (this.events.has(event)) {
            this.events.get(event).delete(callback);
        }
    }

    /**
     * 触发事件
     * @param {string} event - 事件名称
     * @param {...any} args - 传递给回调函数的参数
     */
    emit(event, ...args) {
        if (this.events.has(event)) {
            this.events.get(event).forEach(callback => {
                try {
                    callback(...args);
                } catch (error) {
                    console.error(`Error in event handler for ${event}:`, error);
                }
            });
        }
    }

    /**
     * 移除所有事件监听器
     * @param {string} event - 可选，指定事件名称
     */
    removeAllListeners(event) {
        if (event) {
            this.events.delete(event);
        } else {
            this.events.clear();
        }
    }

    /**
     * 获取指定事件的监听器数量
     * @param {string} event - 事件名称
     * @returns {number} 监听器数量
     */
    listenerCount(event) {
        return this.events.has(event) ? this.events.get(event).size : 0;
    }
}

// 创建全局事件总线
export const globalEvents = new EventEmitter();

// 定义标准事件类型
export const Events = {
    // 地球相关事件
    EARTH_ROTATION_CHANGE: 'earth:rotationChange',
    EARTH_ZOOM_CHANGE: 'earth:zoomChange',
    EARTH_CLICK: 'earth:click',
    
    // 标记点相关事件
    MARKER_ADD: 'marker:add',
    MARKER_REMOVE: 'marker:remove',
    MARKER_CLICK: 'marker:click',
    MARKER_HOVER: 'marker:hover',
    MARKER_LEAVE: 'marker:leave',
    
    // 飞线相关事件
    FLIGHT_ADD: 'flight:add',
    FLIGHT_REMOVE: 'flight:remove',
    FLIGHT_COMPLETE: 'flight:complete',
    
    // 控制相关事件
    CONTROL_ROTATION_SPEED: 'control:rotationSpeed',
    CONTROL_CLOUD_TOGGLE: 'control:cloudToggle',
    CONTROL_ATMOSPHERE_TOGGLE: 'control:atmosphereToggle',
    CONTROL_AUTO_ROTATE: 'control:autoRotate',
    CONTROL_ZOOM: 'control:zoom',
    
    // 数据相关事件
    DATA_UPDATE: 'data:update',
    DATA_FILTER: 'data:filter',
    
    // 视角相关事件
    CAMERA_MOVE: 'camera:move',
    CAMERA_MOVE_START: 'camera:moveStart',
    CAMERA_MOVE_END: 'camera:moveEnd',
    
    // 搜索相关事件
    SEARCH: 'search:query',
    SEARCH_RESULT: 'search:result',
    
    // 加载相关事件
    LOADING_START: 'loading:start',
    LOADING_PROGRESS: 'loading:progress',
    LOADING_COMPLETE: 'loading:complete'
};
