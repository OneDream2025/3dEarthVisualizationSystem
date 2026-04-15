/**
 * UI控制器类
 */
import { globalEvents, Events } from '../core/EventEmitter.js';

export class UIController {
    constructor(earth, camera, markerSystem, flightSystem) {
        this.earth = earth;
        this.camera = camera;
        this.markerSystem = markerSystem;
        this.flightSystem = flightSystem;
        
        // UI元素引用
        this.elements = {};
        
        // 搜索数据
        this.searchData = [];
        
        this.init();
    }

    /**
     * 初始化
     */
    init() {
        this.cacheElements();
        this.bindEvents();
        this.initSearchData();
    }

    /**
     * 缓存DOM元素
     */
    cacheElements() {
        this.elements = {
            // 控制面板
            rotationSpeed: document.getElementById('rotation-speed'),
            rotationSpeedValue: document.getElementById('rotation-speed-value'),
            cloudToggle: document.getElementById('cloud-toggle'),
            atmosphereToggle: document.getElementById('atmosphere-toggle'),
            autoRotateToggle: document.getElementById('auto-rotate-toggle'),
            zoomLevel: document.getElementById('zoom-level'),
            zoomLevelValue: document.getElementById('zoom-level-value'),
            
            // 数据面板
            dataPanel: document.getElementById('data-panel'),
            dataName: document.getElementById('data-name'),
            dataLng: document.getElementById('data-lng'),
            dataLat: document.getElementById('data-lat'),
            dataType: document.getElementById('data-type'),
            dataValue: document.getElementById('data-value'),
            
            // 搜索面板
            searchInput: document.getElementById('search-input'),
            searchResults: document.getElementById('search-results'),
            
            // 统计面板
            fpsCounter: document.getElementById('fps-counter'),
            markerCount: document.getElementById('marker-count'),
            flightCount: document.getElementById('flight-count'),
            
            // 加载界面
            loadingScreen: document.getElementById('loading-screen'),
            
            // 提示框
            tooltip: document.getElementById('tooltip')
        };
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 旋转速度控制
        this.elements.rotationSpeed?.addEventListener('input', (e) => {
            const value = parseInt(e.target.value);
            this.elements.rotationSpeedValue.textContent = value + '%';
            this.earth?.setRotationSpeed(value * 0.01);
            globalEvents.emit(Events.CONTROL_ROTATION_SPEED, value);
        });

        // 云层开关
        this.elements.cloudToggle?.addEventListener('change', (e) => {
            this.earth?.setShowClouds(e.target.checked);
            globalEvents.emit(Events.CONTROL_CLOUD_TOGGLE, e.target.checked);
        });

        // 大气层开关
        this.elements.atmosphereToggle?.addEventListener('change', (e) => {
            this.earth?.setShowAtmosphere(e.target.checked);
            globalEvents.emit(Events.CONTROL_ATMOSPHERE_TOGGLE, e.target.checked);
        });

        // 自动旋转开关
        this.elements.autoRotateToggle?.addEventListener('change', (e) => {
            this.earth?.setAutoRotate(e.target.checked);
            globalEvents.emit(Events.CONTROL_AUTO_ROTATE, e.target.checked);
        });

        // 缩放级别控制
        this.elements.zoomLevel?.addEventListener('input', (e) => {
            const value = parseInt(e.target.value);
            this.elements.zoomLevelValue.textContent = value + '%';
            const radius = 10 - (value / 100) * 8.5; // 映射到相机半径范围
            this.camera?.setZoom(radius);
            globalEvents.emit(Events.CONTROL_ZOOM, value);
        });

        // 搜索功能
        this.elements.searchInput?.addEventListener('input', (e) => {
            this.handleSearch(e.target.value);
        });

        this.elements.searchInput?.addEventListener('focus', () => {
            if (this.elements.searchInput.value.trim()) {
                this.elements.searchResults.classList.add('active');
            }
        });

        // 点击外部关闭搜索结果
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.search-panel')) {
                this.elements.searchResults?.classList.remove('active');
            }
        });

        // 监听事件
        globalEvents.on(Events.MARKER_CLICK, this.onMarkerClick.bind(this));
        globalEvents.on(Events.MARKER_HOVER, this.onMarkerHover.bind(this));
        globalEvents.on(Events.MARKER_LEAVE, this.onMarkerLeave.bind(this));
    }

    /**
     * 初始化搜索数据
     */
    initSearchData() {
        // 主要城市数据
        this.searchData = [
            { name: '北京', lng: 116.4074, lat: 39.9042, country: '中国' },
            { name: '上海', lng: 121.4737, lat: 31.2304, country: '中国' },
            { name: '广州', lng: 113.2644, lat: 23.1291, country: '中国' },
            { name: '深圳', lng: 114.0579, lat: 22.5431, country: '中国' },
            { name: '东京', lng: 139.6917, lat: 35.6895, country: '日本' },
            { name: '纽约', lng: -74.0060, lat: 40.7128, country: '美国' },
            { name: '伦敦', lng: -0.1276, lat: 51.5074, country: '英国' },
            { name: '巴黎', lng: 2.3522, lat: 48.8566, country: '法国' },
            { name: '柏林', lng: 13.4050, lat: 52.5200, country: '德国' },
            { name: '莫斯科', lng: 37.6173, lat: 55.7558, country: '俄罗斯' },
            { name: '悉尼', lng: 151.2093, lat: -33.8688, country: '澳大利亚' },
            { name: '新加坡', lng: 103.8198, lat: 1.3521, country: '新加坡' },
            { name: '迪拜', lng: 55.2708, lat: 25.2048, country: '阿联酋' },
            { name: '孟买', lng: 72.8777, lat: 19.0760, country: '印度' },
            { name: '圣保罗', lng: -46.6333, lat: -23.5505, country: '巴西' },
            { name: '开罗', lng: 31.2357, lat: 30.0444, country: '埃及' },
            { name: '洛杉矶', lng: -118.2437, lat: 34.0522, country: '美国' },
            { name: '旧金山', lng: -122.4194, lat: 37.7749, country: '美国' },
            { name: '西雅图', lng: -122.3321, lat: 47.6062, country: '美国' },
            { name: '多伦多', lng: -79.3832, lat: 43.6532, country: '加拿大' },
            { name: '温哥华', lng: -123.1207, lat: 49.2827, country: '加拿大' },
            { name: '墨西哥城', lng: -99.1332, lat: 19.4326, country: '墨西哥' },
            { name: '里约热内卢', lng: -43.1729, lat: -22.9068, country: '巴西' },
            { name: '布宜诺斯艾利斯', lng: -58.3816, lat: -34.6037, country: '阿根廷' },
            { name: '伦敦', lng: -0.1276, lat: 51.5074, country: '英国' },
            { name: '巴黎', lng: 2.3522, lat: 48.8566, country: '法国' },
            { name: '柏林', lng: 13.4050, lat: 52.5200, country: '德国' },
            { name: '罗马', lng: 12.4964, lat: 41.9028, country: '意大利' },
            { name: '马德里', lng: -3.7038, lat: 40.4168, country: '西班牙' },
            { name: '阿姆斯特丹', lng: 4.9041, lat: 52.3676, country: '荷兰' },
            { name: '斯德哥尔摩', lng: 18.0686, lat: 59.3293, country: '瑞典' },
            { name: '伊斯坦布尔', lng: 28.9784, lat: 41.0082, country: '土耳其' },
            { name: '首尔', lng: 126.9780, lat: 37.5665, country: '韩国' },
            { name: '曼谷', lng: 100.5018, lat: 13.7563, country: '泰国' },
            { name: '雅加达', lng: 106.8456, lat: -6.2088, country: '印度尼西亚' },
            { name: '马尼拉', lng: 120.9842, lat: 14.5995, country: '菲律宾' },
            { name: '胡志明市', lng: 106.6297, lat: 10.8231, country: '越南' },
            { name: '吉隆坡', lng: 101.6869, lat: 3.1390, country: '马来西亚' },
            { name: '香港', lng: 114.1694, lat: 22.3193, country: '中国' },
            { name: '台北', lng: 121.5654, lat: 25.0330, country: '中国' },
            { name: '约翰内斯堡', lng: 28.0473, lat: -26.2041, country: '南非' },
            { name: '开普敦', lng: 18.4241, lat: -33.9249, country: '南非' },
            { name: '内罗毕', lng: 36.8219, lat: -1.2921, country: '肯尼亚' },
            { name: '卡萨布兰卡', lng: -7.5898, lat: 33.5731, country: '摩洛哥' },
            { name: '利雅得', lng: 46.6753, lat: 24.7136, country: '沙特阿拉伯' },
            { name: '特拉维夫', lng: 34.7818, lat: 32.0853, country: '以色列' },
            { name: '德黑兰', lng: 51.3890, lat: 35.6892, country: '伊朗' },
            { name: '卡拉奇', lng: 67.0011, lat: 24.8607, country: '巴基斯坦' },
            { name: '达卡', lng: 90.4125, lat: 23.8103, country: '孟加拉国' },
            { name: '科伦坡', lng: 79.8612, lat: 6.9271, country: '斯里兰卡' }
        ];
    }

    /**
     * 处理搜索
     */
    handleSearch(query) {
        const trimmedQuery = query.trim().toLowerCase();
        
        if (!trimmedQuery) {
            this.elements.searchResults.classList.remove('active');
            return;
        }
        
        const results = this.searchData.filter(item => 
            item.name.toLowerCase().includes(trimmedQuery) ||
            item.country.toLowerCase().includes(trimmedQuery)
        ).slice(0, 8);
        
        this.renderSearchResults(results);
    }

    /**
     * 渲染搜索结果
     */
    renderSearchResults(results) {
        const container = this.elements.searchResults;
        container.innerHTML = '';
        
        if (results.length === 0) {
            container.classList.remove('active');
            return;
        }
        
        results.forEach(result => {
            const item = document.createElement('div');
            item.className = 'search-result-item';
            item.innerHTML = `
                <div style="font-weight: 500;">${result.name}</div>
                <div style="font-size: 12px; color: #a0c4ff;">${result.country}</div>
            `;
            item.addEventListener('click', () => {
                this.onSearchResultClick(result);
            });
            container.appendChild(item);
        });
        
        container.classList.add('active');
    }

    /**
     * 搜索结果点击
     */
    onSearchResultClick(result) {
        // 飞行到位置
        this.camera?.flyTo(result.lng, result.lat, 1500);
        
        // 关闭搜索结果
        this.elements.searchResults.classList.remove('active');
        this.elements.searchInput.value = result.name;
        
        // 触发搜索事件
        globalEvents.emit(Events.SEARCH_RESULT, result);
    }

    /**
     * 标记点点击
     */
    onMarkerClick(marker) {
        this.showDataPanel(marker);
    }

    /**
     * 标记点悬停
     */
    onMarkerHover(marker) {
        this.showTooltip(marker);
    }

    /**
     * 标记点离开
     */
    onMarkerLeave() {
        this.hideTooltip();
    }

    /**
     * 显示数据面板
     */
    showDataPanel(marker) {
        this.elements.dataName.textContent = marker.data.name || '未命名';
        this.elements.dataLng.textContent = marker.lng.toFixed(4) + '°';
        this.elements.dataLat.textContent = marker.lat.toFixed(4) + '°';
        this.elements.dataType.textContent = marker.data.type || '未知';
        this.elements.dataValue.textContent = marker.data.value || '-';
        
        this.elements.dataPanel.classList.add('active');
    }

    /**
     * 隐藏数据面板
     */
    hideDataPanel() {
        this.elements.dataPanel.classList.remove('active');
    }

    /**
     * 显示提示框
     */
    showTooltip(marker) {
        const tooltip = this.elements.tooltip;
        tooltip.innerHTML = `
            <strong>${marker.data.name || '未命名'}</strong><br>
            经度: ${marker.lng.toFixed(2)}°<br>
            纬度: ${marker.lat.toFixed(2)}°
        `;
        tooltip.classList.add('active');
        
        // 保存当前标记点引用用于位置更新
        this.currentTooltipMarker = marker;
        
        // 立即更新位置
        this.updateTooltipPosition();
    }

    /**
     * 隐藏提示框
     */
    hideTooltip() {
        this.elements.tooltip.classList.remove('active');
        this.currentTooltipMarker = null;
    }

    /**
     * 更新提示框位置
     */
    updateTooltipPosition() {
        const tooltip = this.elements.tooltip;
        if (!tooltip.classList.contains('active') || !this.currentTooltipMarker) return;
        
        // 使用鼠标位置作为提示框位置
        if (this.lastMouseX !== undefined && this.lastMouseY !== undefined) {
            const offsetX = 15;
            const offsetY = 15;
            
            let left = this.lastMouseX + offsetX;
            let top = this.lastMouseY + offsetY;
            
            // 防止提示框超出屏幕
            const tooltipRect = tooltip.getBoundingClientRect();
            if (left + tooltipRect.width > window.innerWidth) {
                left = this.lastMouseX - tooltipRect.width - offsetX;
            }
            if (top + tooltipRect.height > window.innerHeight) {
                top = this.lastMouseY - tooltipRect.height - offsetY;
            }
            
            tooltip.style.left = left + 'px';
            tooltip.style.top = top + 'px';
        }
    }
    
    /**
     * 更新鼠标位置
     */
    updateMousePosition(x, y) {
        this.lastMouseX = x;
        this.lastMouseY = y;
        this.updateTooltipPosition();
    }

    /**
     * 更新FPS
     */
    updateFPS(fps) {
        if (this.elements.fpsCounter) {
            this.elements.fpsCounter.textContent = Math.round(fps);
        }
    }

    /**
     * 更新统计
     */
    updateStats() {
        if (this.elements.markerCount) {
            this.elements.markerCount.textContent = this.markerSystem?.getCount() || 0;
        }
        if (this.elements.flightCount) {
            this.elements.flightCount.textContent = this.flightSystem?.getCount() || 0;
        }
    }

    /**
     * 隐藏加载界面
     */
    hideLoading() {
        if (this.elements.loadingScreen) {
            this.elements.loadingScreen.classList.add('hidden');
        }
    }

    /**
     * 显示加载界面
     */
    showLoading() {
        if (this.elements.loadingScreen) {
            this.elements.loadingScreen.classList.remove('hidden');
        }
    }

    /**
     * 销毁
     */
    destroy() {
        // 清理事件监听
    }
}
