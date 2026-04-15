/**
 * 纹理管理器类
 */
export class TextureManager {
    constructor(gl) {
        this.gl = gl;
        this.textures = new Map();
        this.loadingPromises = new Map();
    }

    /**
     * 加载纹理
     */
    loadTexture(name, url) {
        if (this.textures.has(name)) {
            return Promise.resolve(this.textures.get(name));
        }

        if (this.loadingPromises.has(name)) {
            return this.loadingPromises.get(name);
        }

        const promise = new Promise((resolve, reject) => {
            const texture = this.gl.createTexture();
            const image = new Image();
            
            image.crossOrigin = 'anonymous';
            image.onload = () => {
                this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
                this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, image);
                
                // 生成mipmap
                if (this.isPowerOf2(image.width) && this.isPowerOf2(image.height)) {
                    this.gl.generateMipmap(this.gl.TEXTURE_2D);
                    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR_MIPMAP_LINEAR);
                } else {
                    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
                    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);
                    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
                }
                
                this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);
                
                this.textures.set(name, texture);
                this.loadingPromises.delete(name);
                resolve(texture);
            };
            
            image.onerror = () => {
                this.loadingPromises.delete(name);
                reject(new Error(`Failed to load texture: ${url}`));
            };
            
            image.src = url;
        });

        this.loadingPromises.set(name, promise);
        return promise;
    }

    /**
     * 从Canvas创建纹理
     */
    createTextureFromCanvas(name, canvas) {
        const texture = this.gl.createTexture();
        this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
        this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, canvas);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);
        
        this.textures.set(name, texture);
        return texture;
    }

    /**
     * 创建程序化纹理
     */
    createProceduralTexture(name, width, height, generator) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        
        generator(ctx, width, height);
        
        return this.createTextureFromCanvas(name, canvas);
    }

    /**
     * 创建地球纹理 - 更真实的地图样式
     */
    createEarthTexture() {
        return this.createProceduralTexture('earth', 2048, 1024, (ctx, width, height) => {
            // 创建深海背景 - 使用非常深的颜色
            ctx.fillStyle = '#020810';
            ctx.fillRect(0, 0, width, height);
            
            // 添加海洋深度变化
            for (let i = 0; i < 200; i++) {
                const x = Math.random() * width;
                const y = Math.random() * height;
                const r = Math.random() * 50 + 20;
                const opacity = Math.random() * 0.04 + 0.01;
                
                const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
                gradient.addColorStop(0, `rgba(5, 15, 30, ${opacity})`);
                gradient.addColorStop(1, 'rgba(5, 15, 30, 0)');
                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.arc(x, y, r, 0, Math.PI * 2);
                ctx.fill();
            }
            
            // 绘制更真实的大陆形状
            const drawContinent = (shapes, color, highlightColor) => {
                ctx.fillStyle = color;
                shapes.forEach(shape => {
                    ctx.beginPath();
                    if (shape.type === 'ellipse') {
                        ctx.ellipse(shape.x * width, shape.y * height, shape.w * width / 2, shape.h * height / 2, shape.rotation || 0, 0, Math.PI * 2);
                    } else if (shape.type === 'path') {
                        ctx.moveTo(shape.points[0][0] * width, shape.points[0][1] * height);
                        for (let i = 1; i < shape.points.length; i++) {
                            ctx.lineTo(shape.points[i][0] * width, shape.points[i][1] * height);
                        }
                        ctx.closePath();
                    }
                    ctx.fill();
                });
                
                // 添加高光/阴影效果
                if (highlightColor) {
                    ctx.fillStyle = highlightColor;
                    shapes.forEach(shape => {
                        ctx.beginPath();
                        if (shape.type === 'ellipse') {
                            ctx.ellipse((shape.x - 0.01) * width, (shape.y - 0.01) * height, shape.w * width / 2 * 0.8, shape.h * height / 2 * 0.8, shape.rotation || 0, 0, Math.PI * 2);
                        }
                        ctx.fill();
                    });
                }
            };
            
            // 北美洲 - 使用更暗的绿色
            drawContinent([
                { type: 'ellipse', x: 0.18, y: 0.25, w: 0.18, h: 0.22, rotation: -0.2 },
                { type: 'ellipse', x: 0.22, y: 0.35, w: 0.12, h: 0.15, rotation: 0.1 },
                { type: 'ellipse', x: 0.15, y: 0.18, w: 0.08, h: 0.06, rotation: 0.5 },
            ], '#0a1a0a', '#0d200d');
            
            // 南美洲
            drawContinent([
                { type: 'ellipse', x: 0.28, y: 0.58, w: 0.10, h: 0.28, rotation: 0.3 },
            ], '#0a1a0a', '#0d200d');
            
            // 欧洲
            drawContinent([
                { type: 'ellipse', x: 0.52, y: 0.22, w: 0.08, h: 0.10, rotation: 0 },
                { type: 'ellipse', x: 0.48, y: 0.28, w: 0.06, h: 0.12, rotation: 0.3 },
            ], '#0d1a0d', '#0d200d');
            
            // 非洲
            drawContinent([
                { type: 'ellipse', x: 0.52, y: 0.45, w: 0.14, h: 0.28, rotation: 0 },
            ], '#152010', '#0d200d');
            
            // 亚洲
            drawContinent([
                { type: 'ellipse', x: 0.70, y: 0.25, w: 0.28, h: 0.22, rotation: 0 },
                { type: 'ellipse', x: 0.75, y: 0.35, w: 0.15, h: 0.18, rotation: 0.2 },
                { type: 'ellipse', x: 0.85, y: 0.28, w: 0.08, h: 0.12, rotation: -0.3 },
            ], '#0a1a0a', '#0d200d');
            
            // 澳洲
            drawContinent([
                { type: 'ellipse', x: 0.85, y: 0.65, w: 0.10, h: 0.08, rotation: 0 },
            ], '#152010', '#0d200d');
            
            // 格陵兰
            drawContinent([
                { type: 'ellipse', x: 0.38, y: 0.12, w: 0.06, h: 0.10, rotation: 0.5 },
            ], '#607070', '#708080');
            
            // 南极洲
            drawContinent([
                { type: 'ellipse', x: 0.5, y: 0.95, w: 0.4, h: 0.08, rotation: 0 },
            ], '#707878', '#808888');
            
            // 添加地形细节 - 山脉和森林
            ctx.fillStyle = '#051505';
            for (let i = 0; i < 120; i++) {
                const x = Math.random() * width;
                const y = Math.random() * height;
                const r = Math.random() * 8 + 2;
                ctx.beginPath();
                ctx.arc(x, y, r, 0, Math.PI * 2);
                ctx.fill();
            }
            
            // 添加沙漠/干旱地区（黄褐色）- 极低不透明度
            ctx.fillStyle = '#4a4030';
            for (let i = 0; i < 15; i++) {
                const x = Math.random() * width;
                const y = Math.random() * height;
                const r = Math.random() * 15 + 5;
                ctx.globalAlpha = 0.15;
                ctx.beginPath();
                ctx.arc(x, y, r, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
            
            // 添加清晰的海岸线 - 使用更暗的颜色
            ctx.strokeStyle = '#1a2a35';
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = 0.4;
            for (let i = 0; i < 100; i++) {
                const x = Math.random() * width;
                const y = Math.random() * height;
                const length = Math.random() * 30 + 10;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + length, y);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
            
            // 添加国家边界线（更清晰）- 极低不透明度
            ctx.strokeStyle = 'rgba(50, 70, 90, 0.2)';
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            for (let i = 0; i < 50; i++) {
                const x1 = Math.random() * width;
                const y1 = Math.random() * height;
                const x2 = x1 + (Math.random() - 0.5) * 60;
                const y2 = y1 + (Math.random() - 0.5) * 40;
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
            }
            ctx.setLineDash([]);
        });
    }

    /**
     * 创建云层纹理
     */
    createCloudTexture() {
        return this.createProceduralTexture('cloud', 2048, 1024, (ctx, width, height) => {
            ctx.clearRect(0, 0, width, height);
            
            // 绘制云层
            for (let i = 0; i < 200; i++) {
                const x = Math.random() * width;
                const y = Math.random() * height;
                const w = Math.random() * 100 + 50;
                const h = Math.random() * 30 + 20;
                const opacity = Math.random() * 0.5 + 0.2;
                
                const gradient = ctx.createRadialGradient(x, y, 0, x, y, w);
                gradient.addColorStop(0, `rgba(255, 255, 255, ${opacity})`);
                gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
                
                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        });
    }

    /**
     * 创建夜间灯光纹理
     */
    createNightTexture() {
        return this.createProceduralTexture('night', 2048, 1024, (ctx, width, height) => {
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, width, height);
            
            // 添加城市灯光
            ctx.fillStyle = '#ffdd88';
            for (let i = 0; i < 500; i++) {
                const x = Math.random() * width;
                const y = Math.random() * height;
                const size = Math.random() * 3 + 1;
                const opacity = Math.random();
                
                ctx.globalAlpha = opacity;
                ctx.beginPath();
                ctx.arc(x, y, size, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
        });
    }

    /**
     * 获取纹理
     */
    getTexture(name) {
        return this.textures.get(name);
    }

    /**
     * 绑定纹理
     */
    bindTexture(name, unit = 0) {
        const texture = this.textures.get(name);
        if (texture) {
            this.gl.activeTexture(this.gl.TEXTURE0 + unit);
            this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
            return true;
        }
        return false;
    }

    /**
     * 检查是否为2的幂
     */
    isPowerOf2(value) {
        return (value & (value - 1)) === 0;
    }

    /**
     * 销毁纹理
     */
    destroyTexture(name) {
        const texture = this.textures.get(name);
        if (texture) {
            this.gl.deleteTexture(texture);
            this.textures.delete(name);
        }
    }

    /**
     * 销毁所有纹理
     */
    destroyAll() {
        this.textures.forEach(texture => {
            this.gl.deleteTexture(texture);
        });
        this.textures.clear();
        this.loadingPromises.clear();
    }
}
