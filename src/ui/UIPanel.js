import { EventEmitter } from '../core/EventEmitter.js';

const CITIES = [
    { name: '北京', lat: 39.9042, lon: 116.4074 },
    { name: '上海', lat: 31.2304, lon: 121.4737 },
    { name: '广州', lat: 23.1291, lon: 113.2644 },
    { name: '深圳', lat: 22.5431, lon: 114.0579 },
    { name: '香港', lat: 22.3193, lon: 114.1694 },
    { name: '台北', lat: 25.0330, lon: 121.5654 },
    { name: '东京', lat: 35.6762, lon: 139.6503 },
    { name: '首尔', lat: 37.5665, lon: 126.9780 },
    { name: '新加坡', lat: 1.3521, lon: 103.8198 },
    { name: '悉尼', lat: -33.8688, lon: 151.2093 },
    { name: '纽约', lat: 40.7128, lon: -74.0060 },
    { name: '洛杉矶', lat: 34.0522, lon: -118.2437 },
    { name: '旧金山', lat: 37.7749, lon: -122.4194 },
    { name: '伦敦', lat: 51.5074, lon: -0.1278 },
    { name: '巴黎', lat: 48.8566, lon: 2.3522 },
    { name: '柏林', lat: 52.5200, lon: 13.4050 },
    { name: '莫斯科', lat: 55.7558, lon: 37.6173 },
    { name: '迪拜', lat: 25.2048, lon: 55.2708 },
    { name: '孟买', lat: 19.0760, lon: 72.8777 },
    { name: '开罗', lat: 30.0444, lon: 31.2357 }
];

export class UIPanel extends EventEmitter {
    constructor() {
        super();
        
        this.controlPanel = document.getElementById('control-panel');
        this.dataPanel = document.getElementById('data-panel');
        this.legendPanel = document.getElementById('legend-panel');
        this.searchPanel = document.getElementById('search-panel');
        this.tooltip = document.getElementById('tooltip');
        this.loading = document.getElementById('loading');
        
        this.rotationSpeedSlider = document.getElementById('rotation-speed');
        this.rotationSpeedValue = document.getElementById('rotation-speed-value');
        this.cloudsToggle = document.getElementById('clouds-toggle');
        this.atmosphereToggle = document.getElementById('atmosphere-toggle');
        this.autoRotateToggle = document.getElementById('auto-rotate-toggle');
        
        this.searchInput = document.getElementById('search-input');
        this.searchBtn = document.getElementById('search-btn');
        this.searchResults = document.getElementById('search-results');
        
        this.markerName = document.getElementById('marker-name');
        this.markerLng = document.getElementById('marker-lng');
        this.markerLat = document.getElementById('marker-lat');
        this.markerDesc = document.getElementById('marker-desc');
        
        this.filterCategories = new Set();
        this.filterKeyword = '';
        this.categoryColors = {};
        
        this.init();
    }

    init() {
        this.bindEvents();
    }

    bindEvents() {
        this.rotationSpeedSlider.addEventListener('input', (e) => {
            const value = e.target.value / 100;
            this.rotationSpeedValue.textContent = value.toFixed(2);
            this.emit('rotationSpeedChange', value * 0.01);
        });
        
        this.cloudsToggle.addEventListener('change', (e) => {
            this.emit('cloudsToggle', e.target.checked);
        });
        
        this.atmosphereToggle.addEventListener('change', (e) => {
            this.emit('atmosphereToggle', e.target.checked);
        });
        
        this.autoRotateToggle.addEventListener('change', (e) => {
            this.emit('autoRotateToggle', e.target.checked);
        });
        
        this.searchBtn.addEventListener('click', () => {
            this.performSearch();
        });
        
        this.searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.performSearch();
            }
        });
        
        this.searchInput.addEventListener('input', () => {
            this.performSearch();
        });
    }

    performSearch() {
        const query = this.searchInput.value.trim().toLowerCase();
        
        if (!query) {
            this.searchResults.innerHTML = '';
            return;
        }
        
        const results = CITIES.filter(city => 
            city.name.toLowerCase().includes(query)
        );
        
        this.displaySearchResults(results);
    }

    displaySearchResults(results) {
        if (results.length === 0) {
            this.searchResults.innerHTML = '<div class="search-result-item">未找到结果</div>';
            return;
        }
        
        this.searchResults.innerHTML = results.map(city => `
            <div class="search-result-item" data-lat="${city.lat}" data-lon="${city.lon}">
                ${city.name}
            </div>
        `).join('');
        
        const items = this.searchResults.querySelectorAll('.search-result-item');
        items.forEach(item => {
            item.addEventListener('click', () => {
                const lat = parseFloat(item.dataset.lat);
                const lon = parseFloat(item.dataset.lon);
                this.emit('citySelected', { lat, lon, name: item.textContent.trim() });
                this.searchResults.innerHTML = '';
                this.searchInput.value = '';
            });
        });
    }

    showTooltip(content, x, y) {
        this.tooltip.innerHTML = content;
        this.tooltip.style.left = `${x + 15}px`;
        this.tooltip.style.top = `${y + 15}px`;
        this.tooltip.classList.remove('hidden');
    }

    hideTooltip() {
        this.tooltip.classList.add('hidden');
    }

    showMarkerInfo(marker) {
        this.dataPanel.classList.remove('hidden');
        this.markerName.textContent = marker.name || '-';
        this.markerLat.textContent = marker.lat.toFixed(4);
        this.markerLng.textContent = marker.lon.toFixed(4);
        this.markerDesc.textContent = marker.description || '-';
    }

    hideMarkerInfo() {
        this.dataPanel.classList.add('hidden');
    }

    hideLoading() {
        this.loading.classList.add('hidden');
    }

    showLoading() {
        this.loading.classList.remove('hidden');
    }

    setRotationSpeed(value) {
        this.rotationSpeedSlider.value = value * 100;
        this.rotationSpeedValue.textContent = value.toFixed(2);
    }

    setCloudsEnabled(enabled) {
        this.cloudsToggle.checked = enabled;
    }

    setAtmosphereEnabled(enabled) {
        this.atmosphereToggle.checked = enabled;
    }

    setAutoRotateEnabled(enabled) {
        this.autoRotateToggle.checked = enabled;
    }

    initMarkerFilterPanel(categories, categoryColors) {
        this.categoryColors = categoryColors;
        categories.forEach(cat => this.filterCategories.add(cat));
        
        const filterSection = document.createElement('div');
        filterSection.className = 'filter-section';
        filterSection.innerHTML = `
            <h3>标记点筛选</h3>
            <div class="filter-stats">当前显示 <span id="filter-visible-count">${categories.length}</span> / 共 <span id="filter-total-count">${categories.length}</span> 个标记点</div>
            <div class="filter-buttons">
                <button class="filter-btn" id="show-all-btn">显示全部</button>
                <button class="filter-btn" id="hide-all-btn">隐藏全部</button>
            </div>
            <div class="filter-search">
                <input type="text" id="marker-search-input" placeholder="搜索城市名称...">
            </div>
            <div class="category-list" id="category-list">
            </div>
        `;
        
        this.controlPanel.appendChild(filterSection);
        
        this.filterStatsVisible = document.getElementById('filter-visible-count');
        this.filterStatsTotal = document.getElementById('filter-total-count');
        this.showAllBtn = document.getElementById('show-all-btn');
        this.hideAllBtn = document.getElementById('hide-all-btn');
        this.markerSearchInput = document.getElementById('marker-search-input');
        this.categoryList = document.getElementById('category-list');
        
        this.renderCategoryList(categories);
        this.bindFilterEvents();
        this.emitFilterChange();
    }

    renderCategoryList(categories) {
        categories.forEach(category => {
            const color = this.categoryColors[category];
            const colorStyle = `rgb(${Math.round(color[0] * 255)}, ${Math.round(color[1] * 255)}, ${Math.round(color[2] * 255)})`;
            
            const item = document.createElement('div');
            item.className = 'category-item';
            item.innerHTML = `
                <input type="checkbox" id="cat-${category}" value="${category}" checked>
                <span class="category-dot" style="background: ${colorStyle}"></span>
                <label for="cat-${category}">${category}</label>
            `;
            this.categoryList.appendChild(item);
        });
    }

    bindFilterEvents() {
        this.showAllBtn.addEventListener('click', () => {
            const checkboxes = this.categoryList.querySelectorAll('input[type="checkbox"]');
            checkboxes.forEach(cb => {
                cb.checked = true;
                this.filterCategories.add(cb.value);
            });
            this.emitFilterChange();
        });

        this.hideAllBtn.addEventListener('click', () => {
            const checkboxes = this.categoryList.querySelectorAll('input[type="checkbox"]');
            checkboxes.forEach(cb => {
                cb.checked = false;
                this.filterCategories.delete(cb.value);
            });
            this.emitFilterChange();
        });

        this.categoryList.addEventListener('change', (e) => {
            if (e.target.type === 'checkbox') {
                if (e.target.checked) {
                    this.filterCategories.add(e.target.value);
                } else {
                    this.filterCategories.delete(e.target.value);
                }
                this.emitFilterChange();
            }
        });

        this.markerSearchInput.addEventListener('input', (e) => {
            this.filterKeyword = e.target.value.trim();
            this.emitFilterChange();
        });
    }

    emitFilterChange() {
        const categories = Array.from(this.filterCategories);
        this.emit('markerFilterChange', {
            categories: categories,
            keyword: this.filterKeyword
        });
    }

    updateMarkerStats({ visible, total }) {
        if (this.filterStatsVisible) {
            this.filterStatsVisible.textContent = visible;
        }
        if (this.filterStatsTotal) {
            this.filterStatsTotal.textContent = total;
        }
    }
}
