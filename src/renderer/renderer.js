// 全局状态
const state = {
  images: [],           // 图片列表
  currentRatio: '16:9', // 当前比例
  selectedIndex: -1,    // 当前选中的图片索引
  processing: new Set() // 正在处理的图片索引
};

// DOM 元素
const elements = {
  uploadZone: document.getElementById('uploadZone'),
  fileInput: document.getElementById('fileInput'),
  fileListContent: document.getElementById('fileListContent'),
  previewGrid: document.getElementById('previewGrid'),
  previewEmpty: document.getElementById('previewEmpty'),
  previewContent: document.getElementById('previewContent'),
  previewOriginal: document.getElementById('previewOriginal'),
  previewImage: document.getElementById('previewImage'),
  previewTitle: document.getElementById('previewTitle'),
  downloadAll: document.getElementById('downloadAll'),
  clearAll: document.getElementById('clearAll'),
  closePreview: document.getElementById('closePreview'),
  downloadSingle: document.getElementById('downloadSingle'),
  toast: document.getElementById('toast'),
  toastMessage: document.getElementById('toastMessage')
};

// 初始化
function init() {
  setupEventListeners();
  updateUI();
}

// 设置事件监听
function setupEventListeners() {
  // 上传区域
  elements.uploadZone.addEventListener('click', () => elements.fileInput.click());
  elements.uploadZone.addEventListener('dragover', handleDragOver);
  elements.uploadZone.addEventListener('dragleave', handleDragLeave);
  elements.uploadZone.addEventListener('drop', handleDrop);
  elements.fileInput.addEventListener('change', handleFileSelect);

  // 清空按钮
  elements.clearAll.addEventListener('click', clearAllImages);

  // 比例选择
  document.querySelectorAll('input[name="ratio"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      state.currentRatio = e.target.value;
      reprocessAllImages();
    });
  });

  // 下载全部
  elements.downloadAll.addEventListener('click', downloadAllImages);

  // 关闭预览
  elements.closePreview.addEventListener('click', closeOriginalPreview);

  // 单个下载
  elements.downloadSingle.addEventListener('click', downloadCurrentImage);
}

// 拖拽相关
function handleDragOver(e) {
  e.preventDefault();
  e.stopPropagation();
  elements.uploadZone.classList.add('dragover');
}

function handleDragLeave(e) {
  e.preventDefault();
  e.stopPropagation();
  elements.uploadZone.classList.remove('dragover');
}

function handleDrop(e) {
  e.preventDefault();
  e.stopPropagation();
  elements.uploadZone.classList.remove('dragover');

  const files = Array.from(e.dataTransfer.files).filter(file =>
    /\.(jpe?g|png|webp)$/i.test(file.name)
  );

  if (files.length > 0) {
    addImages(files);
  } else {
    showToast('请上传 JPG、PNG 或 WebP 格式的图片', 'error');
  }
}

// 文件选择
async function handleFileSelect(e) {
  const files = Array.from(e.target.files);
  if (files.length > 0) {
    addImages(files);
  }
  e.target.value = '';
}

// 添加图片
async function addImages(files) {
  for (const file of files) {
    try {
      const result = await window.electronAPI.readImage(file.path);
      if (result.success) {
        const imageData = {
          name: file.name || file.path.split(/[\\/]/).pop(),
          originalPath: file.path,
          originalDataUrl: result.data,
          processedDataUrl: null,
          size: file.size
        };
        state.images.push(imageData);
      }
    } catch (error) {
      console.error('Error loading image:', error);
    }
  }

  updateUI();
  processAllImages();
}

// 清空所有图片
function clearAllImages() {
  state.images = [];
  state.selectedIndex = -1;
  closeOriginalPreview();
  updateUI();
}

// 处理所有图片
async function processAllImages() {
  for (let i = 0; i < state.images.length; i++) {
    if (!state.processing.has(i)) {
      processImage(i);
    }
  }
}

// 处理单个图片
async function processImage(index) {
  const image = state.images[index];
  if (!image || state.processing.has(index)) return;

  state.processing.add(index);

  try {
    const processedDataUrl = await processImageToRatio(
      image.originalDataUrl,
      state.currentRatio
    );
    image.processedDataUrl = processedDataUrl;
  } catch (error) {
    console.error('Error processing image:', error);
  }

  state.processing.delete(index);
  renderPreviewCard(index);
}

// 重新处理所有图片（当比例改变时）
async function reprocessAllImages() {
  for (let i = 0; i < state.images.length; i++) {
    processImage(i);
  }
}

// 处理图片到指定比例
async function processImageToRatio(dataUrl, ratio) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const [targetW, targetH] = ratio.split(':').map(Number);
        const targetRatio = targetW / targetH;
        const imgRatio = img.width / img.height;

        let cropWidth, cropHeight, offsetX, offsetY;

        if (imgRatio > targetRatio) {
          // 图片太宽，需要裁剪左右
          cropHeight = img.height;
          cropWidth = img.height * targetRatio;
          offsetX = (img.width - cropWidth) / 2;
          offsetY = 0;
        } else {
          // 图片太高，需要裁剪上下
          cropWidth = img.width;
          cropHeight = img.width / targetRatio;
          offsetX = 0;
          offsetY = (img.height - cropHeight) / 2;
        }

        // 创建画布
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        // 设置最大尺寸（在目标比例内最大化）
        const maxWidth = 1920;
        const maxHeight = Math.round(maxWidth / targetRatio);

        canvas.width = maxWidth;
        canvas.height = maxHeight;

        // 提取并缩放主体区域
        const srcCanvas = document.createElement('canvas');
        const srcCtx = srcCanvas.getContext('2d');
        srcCanvas.width = cropWidth;
        srcCanvas.height = cropHeight;
        srcCtx.drawImage(img, offsetX, offsetY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);

        // 分析主色调
        const colorData = analyzeDominantColor(srcCtx, cropWidth, cropHeight);
        const blurColor = colorData.blurColor;
        const blurStrength = 100;

        // 绘制模糊背景
        drawBlurredBackground(ctx, srcCtx, blurColor, blurStrength, maxWidth, maxHeight);

        // 绘制主体图片
        ctx.drawImage(srcCanvas, 0, 0, maxWidth, maxHeight);

        resolve(canvas.toDataURL('image/jpeg', 0.95));
      } catch (error) {
        reject(error);
      }
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

// 分析主色调
function analyzeDominantColor(ctx, width, height) {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  let r = 0, g = 0, b = 0;
  const pixelCount = data.length / 4;

  // 采样中间区域（避免边缘）
  const startX = Math.floor(width * 0.2);
  const endX = Math.floor(width * 0.8);
  const startY = Math.floor(height * 0.2);
  const endY = Math.floor(height * 0.8);

  let count = 0;
  for (let y = startY; y < endY; y++) {
    for (let x = startX; x < endX; x++) {
      const i = (y * width + x) * 4;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count++;
    }
  }

  r = Math.round(r / count);
  g = Math.round(g / count);
  b = Math.round(b / count);

  return {
    blurColor: { r, g, b }
  };
}

// 绘制模糊背景
function drawBlurredBackground(ctx, srcCtx, blurColor, strength, width, height) {
  // 创建模糊层
  const blurCanvas = document.createElement('canvas');
  const blurCtx = blurCanvas.getContext('2d');

  // 先缩小再放大以实现模糊效果
  const scale = 1 / (strength / 20);
  blurCanvas.width = width * scale;
  blurCanvas.height = height * scale;

  // 使用模糊色作为背景
  blurCtx.fillStyle = `rgb(${blurColor.r}, ${blurColor.g}, ${blurColor.b})`;
  blurCtx.fillRect(0, 0, blurCanvas.width, blurCanvas.height);

  // 添加噪点增强效果
  const tempCanvas = document.createElement('canvas');
  const tempCtx = tempCanvas.getContext('2d');
  tempCanvas.width = blurCanvas.width;
  tempCanvas.height = blurCanvas.height;
  tempCtx.drawImage(srcCtx, 0, 0, blurCanvas.width, blurCanvas.height);

  // 混合模糊色和图片
  blurCtx.globalAlpha = 0.7;
  blurCtx.drawImage(tempCanvas, 0, 0);
  blurCtx.globalAlpha = 1;

  // 绘制到主画布
  ctx.drawImage(blurCanvas, 0, 0, width, height);

  // 叠加渐变遮罩使边缘更自然
  const gradient = ctx.createRadialGradient(
    width / 2, height / 2, 0,
    width / 2, height / 2, Math.max(width, height) * 0.7
  );
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, `rgba(${blurColor.r}, ${blurColor.g}, ${blurColor.b}, 0.3)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

// 下载单个图片
async function downloadCurrentImage() {
  if (state.selectedIndex < 0 || state.selectedIndex >= state.images.length) return;

  const image = state.images[state.selectedIndex];
  if (!image.processedDataUrl) {
    showToast('图片正在处理中，请稍候', 'error');
    return;
  }

  await downloadImage(image);
}

// 下载全部图片
async function downloadAllImages() {
  const unprocessedImages = state.images.filter(img => !img.processedDataUrl);

  if (unprocessedImages.length > 0) {
    showToast('部分图片正在处理中，请稍候', 'error');
    return;
  }

  for (const image of state.images) {
    await downloadImage(image);
  }
}

// 下载图片
async function downloadImage(image) {
  const originalName = image.name;
  const ext = originalName.split('.').pop();
  const nameWithoutExt = originalName.replace(/\.[^.]+$/, '');
  const newName = `${nameWithoutExt}_${state.currentRatio.replace(':', 'x')}.${ext}`;

  const result = await window.electronAPI.saveImage({ defaultName: newName });

  if (result.canceled || !result.filePath) {
    return;
  }

  const writeResult = await window.electronAPI.writeImage({
    filePath: result.filePath,
    dataUrl: image.processedDataUrl
  });

  if (writeResult.success) {
    showToast(`已保存: ${result.filePath.split(/[\\/]/).pop()}`, 'success');
  } else {
    showToast('保存失败: ' + writeResult.error, 'error');
  }
}

// 渲染预览卡片
function renderPreviewCard(index) {
  const image = state.images[index];
  if (!image) return;

  let card = document.getElementById(`card-${index}`);

  if (!card) {
    card = createPreviewCard(index);
    elements.previewGrid.appendChild(card);
  }

  // 更新缩略图
  const thumb = card.querySelector('.preview-card-thumb');
  if (image.processedDataUrl) {
    thumb.innerHTML = '';
    const img = document.createElement('img');
    img.src = image.processedDataUrl;
    img.alt = image.name;
    thumb.appendChild(img);
  } else {
    thumb.innerHTML = `
      <div class="processing-indicator">
        <span>处理中...</span>
      </div>
    `;
  }

  // 更新信息
  const nameEl = card.querySelector('.preview-card-name');
  const metaEl = card.querySelector('.preview-card-meta');
  nameEl.textContent = image.name;
  metaEl.textContent = formatFileSize(image.size);
}

// 创建预览卡片
function createPreviewCard(index) {
  const card = document.createElement('div');
  card.className = 'preview-card';
  card.id = `card-${index}`;

  card.innerHTML = `
    <div class="preview-card-thumb">
      <div class="processing-indicator">
        <span>处理中...</span>
      </div>
    </div>
    <div class="preview-card-info">
      <div class="preview-card-name"></div>
      <div class="preview-card-meta"></div>
    </div>
    <div class="preview-card-actions">
      <button class="btn-preview" onclick="previewImage(${index})">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
          <circle cx="12" cy="12" r="3"/>
        </svg>
        预览
      </button>
      <button class="btn-download-single" onclick="downloadImageDirect(${index})">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7,10 12,15 17,10"/>
          <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
        下载
      </button>
    </div>
  `;

  card.addEventListener('click', (e) => {
    if (!e.target.closest('button')) {
      previewImage(index);
    }
  });

  return card;
}

// 预览大图
function previewImage(index) {
  const image = state.images[index];
  if (!image || !image.processedDataUrl) return;

  state.selectedIndex = index;
  elements.previewImage.src = image.processedDataUrl;
  elements.previewTitle.textContent = image.name;
  elements.previewOriginal.hidden = false;
}

// 关闭大图预览
function closeOriginalPreview() {
  state.selectedIndex = -1;
  elements.previewOriginal.hidden = true;
}

// 直接下载某张图片
async function downloadImageDirect(index) {
  const image = state.images[index];
  if (!image || !image.processedDataUrl) {
    showToast('图片正在处理中，请稍候', 'error');
    return;
  }

  await downloadImage(image);
}

// 格式化文件大小
function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// 更新 UI 状态
function updateUI() {
  const hasImages = state.images.length > 0;
  const allProcessed = state.images.every(img => img.processedDataUrl);

  // 更新下载按钮状态
  elements.downloadAll.disabled = !allProcessed;

  // 更新文件列表
  if (state.images.length === 0) {
    elements.fileListContent.innerHTML = `
      <div class="file-list-empty">暂未上传图片</div>
    `;
  } else {
    elements.fileListContent.innerHTML = state.images.map((img, i) => `
      <div class="file-item ${i === state.selectedIndex ? 'selected' : ''}" onclick="selectFile(${i})">
        <img class="file-item-thumb" src="${img.originalDataUrl}" alt="${img.name}">
        <div class="file-item-info">
          <div class="file-item-name">${img.name}</div>
          <div class="file-item-size">${formatFileSize(img.size)}</div>
        </div>
        <button class="file-item-remove" onclick="event.stopPropagation(); removeImage(${i})">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"/>
            <line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>
    `).join('');
  }

  // 更新预览区域
  elements.previewEmpty.hidden = hasImages;
  elements.previewContent.hidden = !hasImages;
}

// 选择文件
function selectFile(index) {
  state.selectedIndex = index;
  updateUI();
}

// 移除图片
function removeImage(index) {
  state.images.splice(index, 1);
  if (state.selectedIndex >= state.images.length) {
    state.selectedIndex = state.images.length - 1;
  }
  closeOriginalPreview();
  updateUI();

  // 重新渲染预览卡片
  elements.previewGrid.innerHTML = '';
  state.images.forEach((_, i) => renderPreviewCard(i));
}

// 显示 Toast 通知
function showToast(message, type = 'info') {
  elements.toastMessage.textContent = message;
  elements.toast.className = `toast ${type}`;
  elements.toast.hidden = false;

  setTimeout(() => {
    elements.toast.hidden = true;
  }, 3000);
}

// 全局暴露函数供 onclick 使用
window.previewImage = previewImage;
window.downloadImageDirect = downloadImageDirect;
window.selectFile = selectFile;
window.removeImage = removeImage;

// 启动
init();
