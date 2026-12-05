/**
 * Draggable Seamless World Map UI (wrld)
 * Automatically loads 'world.jpg' from the same directory as this script,
 * supports click-and-drag panning, and seamlessly wraps left <-> right.
 */
(function (global) {
  'use strict';

  const currentScript = document.currentScript;
  const basePath = currentScript && currentScript.src
    ? currentScript.src.substring(0, currentScript.src.lastIndexOf('/') + 1)
    : './';

  class SeamlessMapUI {
    constructor(options = {}) {
      this.imageName = options.imageName || 'world.jpg';
      this.imageUrl = options.imageUrl || (basePath + this.imageName);
      this.width = options.width || 460;
      this.height = options.height || 260;
      this.title = options.title || 'World Map';
      this.onSelectCoords = options.onSelectCoords || null;

      this.img = new Image();
      this.img.crossOrigin = 'anonymous';
      this.loaded = false;

      this.offsetX = 0;
      this.offsetY = 0;
      this.scale = 1;
      this.isPanning = false;
      this.dragMoved = false;
      this.startX = 0;
      this.startY = 0;

      this._buildUI();
      this._bindEvents();
      this._loadImage();
    }

    _buildUI() {
      this.container = document.createElement('div');
      Object.assign(this.container.style, {
        position: 'fixed',
        top: '20px',
        right: '20px',
        width: this.width + 'px',
        background: '#0f172a',
        border: '2px solid #334155',
        borderRadius: '10px',
        boxShadow: '0 12px 30px rgba(0,0,0,0.55)',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        color: '#f8fafc',
        zIndex: '9999',
        overflow: 'hidden',
        userSelect: 'none'
      });

      this.header = document.createElement('div');
      Object.assign(this.header.style, {
        padding: '8px 12px',
        background: '#1e293b',
        borderBottom: '1px solid #334155',
        cursor: 'move',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontSize: '13px',
        fontWeight: '600'
      });

      const titleSpan = document.createElement('span');
      titleSpan.textContent = '🌍 ' + this.title;

      const rightControls = document.createElement('div');
      Object.assign(rightControls.style, {
        display: 'flex',
        alignItems: 'center',
        gap: '10px'
      });

      const hintSpan = document.createElement('span');
      hintSpan.textContent = 'Drag to pan • Scroll to zoom';
      Object.assign(hintSpan.style, {
        fontSize: '11px',
        color: '#94a3b8',
        fontWeight: '400'
      });

      const closeBtn = document.createElement('button');
      closeBtn.textContent = '✕';
      Object.assign(closeBtn.style, {
        background: 'transparent',
        border: 'none',
        color: '#94a3b8',
        fontSize: '14px',
        cursor: 'pointer',
        padding: '0 4px',
        lineHeight: '1'
      });
      closeBtn.addEventListener('mousedown', (e) => e.stopPropagation());
      closeBtn.addEventListener('click', () => this.hide());

      rightControls.appendChild(hintSpan);
      rightControls.appendChild(closeBtn);
      this.header.appendChild(titleSpan);
      this.header.appendChild(rightControls);

      this.canvas = document.createElement('canvas');
      this.canvas.width = this.width;
      this.canvas.height = this.height;
      Object.assign(this.canvas.style, {
        display: 'block',
        cursor: 'grab',
        background: '#020617'
      });
      this.ctx = this.canvas.getContext('2d');

      this.container.appendChild(this.header);
      this.container.appendChild(this.canvas);
      document.body.appendChild(this.container);
    }

    _loadImage() {
      this._drawStatus('Loading ' + this.imageName + '...');
      this.img.onload = () => {
        this.loaded = true;
        this.scale = this.height / this.img.height;
        this.offsetX = 0;
        this.offsetY = 0;
        this.render();
      };
      this.img.onerror = () => {
        this._drawStatus('Failed to load: ' + this.imageUrl);
      };
      this.img.src = this.imageUrl;
    }

    _drawStatus(text) {
      this.ctx.fillStyle = '#020617';
      this.ctx.fillRect(0, 0, this.width, this.height);
      this.ctx.fillStyle = '#94a3b8';
      this.ctx.font = '13px system-ui, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.fillText(text, this.width / 2, this.height / 2);
    }

    _bindEvents() {
      let winDragging = false;
      let winStartX = 0, winStartY = 0, winLeft = 0, winTop = 0;

      this.header.addEventListener('mousedown', (e) => {
        winDragging = true;
        const rect = this.container.getBoundingClientRect();
        this.container.style.right = 'auto';
        this.container.style.left = rect.left + 'px';
        this.container.style.top = rect.top + 'px';
        winLeft = rect.left;
        winTop = rect.top;
        winStartX = e.clientX;
        winStartY = e.clientY;
      });

      this.canvas.addEventListener('mousedown', (e) => {
        if (!this.loaded) return;
        this.isPanning = true;
        this.dragMoved = false;
        this.startX = e.clientX - this.offsetX;
        this.startY = e.clientY - this.offsetY;
        this.canvas.style.cursor = 'grabbing';
      });

      window.addEventListener('mousemove', (e) => {
        if (winDragging) {
          this.container.style.left = (winLeft + (e.clientX - winStartX)) + 'px';
          this.container.style.top = (winTop + (e.clientY - winStartY)) + 'px';
        }
        if (this.isPanning) {
          this.dragMoved = true;
          this.offsetX = e.clientX - this.startX;
          this.offsetY = e.clientY - this.startY;
          this._clampAndWrap();
          this.render();
        }
      });

      window.addEventListener('mouseup', (e) => {
        winDragging = false;
        if (this.isPanning) {
          this.isPanning = false;
          this.canvas.style.cursor = 'grab';

          if (!this.dragMoved && this.onSelectCoords) {
            const rect = this.canvas.getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            const clickY = e.clientY - rect.top;
            const drawW = this.img.width * this.scale;
            const drawH = this.img.height * this.scale;

            const u = (((clickX - this.offsetX) % drawW) + drawW) % drawW / drawW;
            const v = Math.max(0, Math.min(1, (clickY - this.offsetY) / drawH));
            this.onSelectCoords(u, v);
          }
        }
      });

      this.canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (!this.loaded) return;

        const minScale = this.height / this.img.height;
        const maxScale = minScale * 6;
        const zoomFactor = e.deltaY < 0 ? 1.15 : 0.87;
        const newScale = Math.max(minScale, Math.min(maxScale, this.scale * zoomFactor));

        const rect = this.canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;

        this.offsetX = mx - (mx - this.offsetX) * (newScale / this.scale);
        this.offsetY = my - (my - this.offsetY) * (newScale / this.scale);
        this.scale = newScale;

        this._clampAndWrap();
        this.render();
      }, { passive: false });
    }

    _clampAndWrap() {
      const drawW = this.img.width * this.scale;
      const drawH = this.img.height * this.scale;

      this.offsetX = ((this.offsetX % drawW) - drawW) % drawW;

      if (drawH <= this.height) {
        this.offsetY = (this.height - drawH) / 2;
      } else {
        this.offsetY = Math.min(0, Math.max(this.height - drawH, this.offsetY));
      }
    }

    render() {
      if (!this.loaded) return;
      const ctx = this.ctx;
      const drawW = this.img.width * this.scale;
      const drawH = this.img.height * this.scale;

      ctx.clearRect(0, 0, this.width, this.height);

      for (let x = this.offsetX; x < this.width; x += drawW) {
        ctx.drawImage(this.img, x, this.offsetY, drawW, drawH);
      }
    }

    show() {
      this.container.style.display = 'block';
      this.render();
    }

    hide() {
      this.container.style.display = 'none';
    }

    toggle() {
      if (this.container.style.display === 'none') {
        this.show();
      } else {
        this.hide();
      }
    }
  }

  let activeInstance = null;

  const wrld = {
    view(optionsOrImage) {
      let opts = {};
      if (typeof optionsOrImage === 'string') {
        opts = { imageName: optionsOrImage };
      } else if (optionsOrImage && typeof optionsOrImage === 'object') {
        opts = optionsOrImage;
      }

      if (!activeInstance) {
        activeInstance = new SeamlessMapUI(opts);
      } else {
        if (opts.imageName && opts.imageName !== activeInstance.imageName) {
          activeInstance.imageName = opts.imageName;
          activeInstance.imageUrl = basePath + opts.imageName;
          activeInstance._loadImage();
        }
        if (opts.onSelectCoords) {
          activeInstance.onSelectCoords = opts.onSelectCoords;
        }
        activeInstance.show();
      }
      return activeInstance;
    },
    hide() {
      if (activeInstance) activeInstance.hide();
    },
    toggle() {
      if (!activeInstance) {
        return this.view();
      }
      activeInstance.toggle();
      return activeInstance;
    }
  };

  global.SeamlessMapUI = SeamlessMapUI;
  global.wrld = wrld;
})(typeof window !== 'undefined' ? window : this);
