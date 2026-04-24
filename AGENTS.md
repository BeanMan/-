# 图片比例工具 (Image Aspect Tool)

## 项目概述

一款轻量级的 Windows 桌面应用，用于将图片处理为指定比例（16:9 或 4:3），采用智能模糊填充技术保持图片完整内容。

## 功能特性

- **批量处理**：支持一次性处理多张图片（6-20 张）
- **比例选择**：支持 16:9 和 4:3 两种常用比例
- **智能填充**：分析图片主色调，自动生成匹配的模糊背景
- **实时预览**：处理完成后可预览效果
- **灵活下载**：可单独下载或批量下载，每张图片可选择保存路径
- **隐私保护**：所有处理在本地完成，不上传任何数据

## 技术栈

- **前端**：原生 HTML/CSS/JavaScript（无框架依赖）
- **桌面**：Electron 33
- **打包**：electron-builder

## 项目结构

```
.
├── package.json          # 项目配置
├── .coze                 # 沙箱环境配置
├── src/
│   ├── main/
│   │   ├── main.js       # Electron 主进程
│   │   └── preload.js    # 预加载脚本（安全桥接）
│   └── renderer/
│       ├── index.html    # 主页面
│       ├── styles.css    # 样式表
│       └── renderer.js   # 渲染进程逻辑
```

## 开发命令

```bash
# 安装依赖
pnpm install

# 开发模式（启动 Electron）
pnpm run dev

# 打包为单文件 exe
pnpm run build
```

## 构建说明

### 前置条件

- Node.js 18+
- Windows 10/11 x64 系统

### 打包步骤

1. 确保已安装所有依赖：
   ```bash
   pnpm install
   ```

2. 运行打包命令：
   ```bash
   pnpm run build
   ```

3. 打包完成后，单文件 exe 文件位于：
   ```
   dist/图片比例工具.exe
   ```

### 打包配置说明

在 `package.json` 的 `build` 配置中：

- `portable.artifactName`：输出文件名为 `图片比例工具.exe`
- `win.target`：目标平台为 Windows x64
- `portable`：生成绿色单文件，无需安装

## 使用说明

### 界面布局

- **左侧边栏**：上传区域、文件列表、比例选择、下载按钮
- **右侧预览区**：缩略图网格和大图预览

### 操作流程

1. **上传图片**：点击上传区域或拖拽图片文件
2. **选择比例**：在侧边栏选择 16:9 或 4:3
3. **预览效果**：自动处理后可在右侧预览
4. **下载保存**：
   - 点击"下载全部"保存所有图片
   - 或点击单个图片的下载按钮逐个保存

### 文件命名

处理后的文件自动添加比例后缀：
- 原文件名：`photo.jpg`
- 处理后：`photo_16x9.jpg` 或 `photo_4x3.jpg`

## 注意事项

- 支持格式：JPG、JPEG、PNG、WebP
- 输出分辨率：最大 1920px 宽度，高度按比例计算
- 图片在目标比例框内最大化显示
- 填充区域使用智能模糊效果与原图色调协调

## 打包说明

### 方式一：GitHub Actions 自动打包（推荐）

1. **登录 GitHub** 并创建一个新仓库

2. **上传项目文件**到仓库：
   - 把 `src/`、`package.json`、`.github/` 等所有文件上传

3. **等待自动构建**：
   - GitHub Actions 会自动运行构建
   - 构建完成后，点击页面上的 "Artifacts" 下载 exe

4. **下载 exe**：
   - 进入 Actions 页面
   - 点击构建任务
   - 下载 artifact 文件

### 方式二：本地手动打包

在 Windows 上执行：

```bash
# 1. 进入项目目录
cd 项目路径

# 2. 安装依赖
npx pnpm install

# 3. 打包（首次约需 10-15 分钟）
npx pnpm run build
```

exe 文件输出到 `dist/` 目录。

## 常见问题

**Q: GitHub 构建失败？**

A: 确保仓库包含完整的项目文件，特别是 `.github/workflows/build.yml`。

**Q: 本地打包报错 "electron.exe not found"？**

A: 删除 `dist` 和 `node_modules` 文件夹后重新执行：
   ```bash
   rd /s /q dist
   rd /s /q node_modules
   npx pnpm install
   npx pnpm run build
   ```

**Q: 打包后的 exe 无法运行？**

A: 确保 Windows 版本为 10/11 x64，且系统安装了 WebView2 运行时（Windows 11 已内置）。

**Q: 如何修改输出分辨率？**

A: 编辑 `src/renderer/renderer.js`，找到 `processImageToRatio` 函数中的 `maxWidth` 变量。

**Q: 如何添加更多比例选项？**

A: 在 `index.html` 中添加新的 radio 选项，并在 `renderer.js` 的 `processImageToRatio` 函数中添加对应的处理逻辑。
