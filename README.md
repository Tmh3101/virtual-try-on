# Virtual Try-On

Ứng dụng thử đồ ảo (Virtual Try-On) sử dụng AI để theo dõi tư thế người dùng và áp dụng lên mô hình 3D thời trang theo thời gian thực.

![Virtual Try-On Demo](https://img.shields.io/badge/Vue.js-3.5-4FC08D?logo=vue.js&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-0.182-000000?logo=three.js&logoColor=white)
![MediaPipe](https://img.shields.io/badge/MediaPipe-Pose-00B4D8)
![Vite](https://img.shields.io/badge/Vite-7.2-646CFF?logo=vite&logoColor=white)

## 📋 Mục lục

- [Giới thiệu](#-giới-thiệu)
- [Tính năng](#-tính-năng)
- [Công nghệ sử dụng](#-công-nghệ-sử-dụng)
- [Cấu trúc dự án](#-cấu-trúc-dự-án)
- [Cài đặt](#-cài-đặt)
- [Sử dụng](#-sử-dụng)
- [Hướng dẫn phát triển](#-hướng-dẫn-phát-triển)
- [Tùy chỉnh mô hình 3D](#-tùy-chỉnh-mô-hình-3d)
- [Troubleshooting](#-troubleshooting)

## 🎯 Giới thiệu

Virtual Try-On là một ứng dụng web cho phép người dùng thử đồ ảo thông qua camera. Ứng dụng sử dụng:

- **MediaPipe Pose** để phát hiện và theo dõi tư thế người dùng theo thời gian thực
- **Three.js** để render mô hình 3D quần áo/trang phục
- **Kalidokit** để chuyển đổi dữ liệu pose landmarks sang bone rotations cho mô hình 3D
- **Vue.js 3** để xây dựng giao diện người dùng hiện đại và responsive

## ✨ Tính năng

- ✅ Theo dõi tư thế người dùng theo thời gian thực qua webcam
- ✅ Áp dụng chuyển động lên mô hình 3D GLB/GLTF
- ✅ Hỗ trợ mô hình rigged với Mixamo bone naming standard
- ✅ Kỹ thuật "Invisible Body" để che phủ các phần cơ thể sau quần áo
- ✅ Debug mode để hiển thị skeleton tracking
- ✅ Smooth interpolation cho chuyển động tự nhiên
- ✅ Responsive UI với Tailwind CSS
- ✅ FPS counter và thông tin debug
- ✅ Canvas overlay với nền trong suốt

## 🛠️ Công nghệ sử dụng

### Frontend Framework
- **Vue.js 3.5** - Progressive JavaScript framework với Composition API
- **Vite 7.2** - Build tool và dev server cực nhanh

### 3D Graphics & Pose Detection
- **Three.js 0.182** - Thư viện 3D graphics
- **MediaPipe Pose 0.5** - AI model để phát hiện tư thế người
- **Kalidokit 1.1** - Công cụ chuyển đổi pose data sang bone rotations

### Styling
- **Tailwind CSS 4.1** - Utility-first CSS framework

### Dev Tools
- **@vitejs/plugin-vue** - Vite plugin cho Vue SFC
- **@tailwindcss/vite** - Vite plugin cho Tailwind CSS

## 📁 Cấu trúc dự án

```
virtual-try-on/
├── public/                    # Static assets
│   ├── models/               # 3D models (GLB/GLTF)
│   │   ├── shirt.glb        # Mô hình áo mẫu
│   │   └── README.md        # Hướng dẫn về models
│   └── vite.svg             # Vite logo
│
├── src/                      # Source code
│   ├── assets/              # Assets (images, models)
│   │   ├── models/          
│   │   │   └── shirt.glb
│   │   └── vue.svg
│   │
│   ├── components/          # Vue components
│   │   ├── DebugPanel.vue      # Panel hiển thị thông tin debug
│   │   ├── VideoInput.vue      # Component xử lý webcam input
│   │   ├── VirtualMirror.vue   # Component chính - Three.js scene
│   │   └── HelloWorld.vue      # Component mẫu (có thể xóa)
│   │
│   ├── services/            # Business logic services
│   │   ├── PoseDetector.js     # Singleton service cho MediaPipe Pose
│   │   └── ThreeScene.js       # Three.js scene manager
│   │
│   ├── App.vue              # Root component
│   ├── main.js              # Entry point
│   └── style.css            # Global styles + Tailwind imports
│
├── .vscode/                 # VSCode settings
├── dist/                    # Build output (generated)
├── node_modules/            # Dependencies (generated)
│
├── .gitignore              # Git ignore rules
├── index.html              # HTML entry point
├── package.json            # Dependencies và scripts
├── package-lock.json       # Lock file
├── vite.config.js          # Vite configuration
└── README.md               # File này
```

### Chi tiết các components chính:

#### `src/App.vue`
- Component root của ứng dụng
- Quản lý state chung: debug mode, FPS, camera status
- Orchestrate giữa VideoInput và VirtualMirror components
- Responsive layout với canvas stack

#### `src/components/VideoInput.vue`
- Xử lý truy cập webcam
- Stream video từ camera
- Emit video element khi ready
- Xử lý lỗi camera permissions

#### `src/components/VirtualMirror.vue`
- Component chính cho Three.js canvas overlay
- Tích hợp PoseDetector và ThreeScene
- Vẽ debug skeleton overlay
- Quản lý lifecycle của 3D scene

#### `src/components/DebugPanel.vue`
- Hiển thị FPS, pose detection status
- Toggle debug mode
- Hiển thị bone count và model info

#### `src/services/PoseDetector.js`
- Singleton service cho MediaPipe Pose
- Xử lý video frames liên tục
- Emit pose landmarks cho subscribers
- Tính toán FPS

#### `src/services/ThreeScene.js`
- Quản lý Three.js scene, camera, renderer
- Load GLB models với GLTFLoader
- Áp dụng pose data lên skeleton bones
- Kỹ thuật "Invisible Body" occlusion
- Smooth interpolation với quaternion slerp

## 🚀 Cài đặt

### Yêu cầu hệ thống

- **Node.js**: >= 16.x (khuyến nghị 18.x hoặc 20.x)
- **npm**: >= 8.x
- **Webcam**: Cần thiết để chạy ứng dụng
- **Browser**: Chrome, Edge, hoặc Firefox (phiên bản mới nhất)

### Các bước cài đặt

1. **Clone repository**

```bash
git clone <repository-url>
cd virtual-try-on
```

2. **Cài đặt dependencies**

```bash
npm install
```

Lệnh này sẽ cài đặt tất cả các dependencies được liệt kê trong `package.json`:
- Vue.js 3.5
- Three.js 0.182
- MediaPipe Pose
- Kalidokit
- Tailwind CSS 4.1
- Vite 7.2 và plugins

3. **Chuẩn bị mô hình 3D** (Optional)

Đặt file mô hình 3D GLB của bạn vào thư mục `public/models/`:

```bash
# Mô hình nên có tên shirt.glb hoặc cập nhật path trong src/App.vue
cp your-model.glb public/models/shirt.glb
```

> **Lưu ý**: Mô hình phải được rigged với Mixamo bone naming standard. Xem phần [Tùy chỉnh mô hình 3D](#-tùy-chỉnh-mô-hình-3d) để biết chi tiết.

## 📖 Sử dụng

### Development Mode

Khởi chạy development server với hot-reload:

```bash
npm run dev
```

Ứng dụng sẽ chạy tại `http://localhost:5173` (hoặc port khác nếu 5173 đã được sử dụng).

**Những gì sẽ xảy ra:**
- Vite dev server khởi động với HMR (Hot Module Replacement)
- Trình duyệt tự động mở
- Browser sẽ yêu cầu quyền truy cập webcam
- Sau khi cho phép, webcam feed sẽ hiển thị
- Pose detection tự động bắt đầu
- Mô hình 3D sẽ overlay lên video và di chuyển theo bạn

### Build Production

Build ứng dụng cho production:

```bash
npm run build
```

**Output:**
- Tạo thư mục `dist/` chứa các file đã được optimized
- HTML, CSS, JS được minified
- Assets được optimized và hashed
- Ready để deploy lên server

**Build configuration:**
- Source maps: disabled in production
- Code splitting: automatic
- Tree shaking: enabled
- Asset inlining: < 4KB

### Preview Production Build

Xem trước production build trên local:

```bash
npm run preview
```

Lệnh này sẽ:
- Serve nội dung thư mục `dist/`
- Mở preview server tại `http://localhost:4173`
- Giúp kiểm tra production build trước khi deploy

## 👨‍💻 Hướng dẫn phát triển

### Cấu trúc Component

Dự án sử dụng Vue 3 Composition API với `<script setup>`:

```vue
<script setup>
import { ref, onMounted } from 'vue';

// Reactive state
const count = ref(0);

// Methods
function increment() {
  count.value++;
}

// Lifecycle
onMounted(() => {
  console.log('Component mounted');
});
</script>

<template>
  <button @click="increment">Count: {{ count }}</button>
</template>

<style scoped>
/* Component styles */
</style>
```

### Thêm mô hình 3D mới

1. **Chuẩn bị mô hình**:
   - Export mô hình GLB từ Blender/3D software
   - Đảm bảo mô hình có skeleton bones theo chuẩn Mixamo
   - Tên các bones phải match với `MIXAMO_BONE_MAP` trong `ThreeScene.js`

2. **Đặt file vào public/models/**:
   ```bash
   cp my-shirt.glb public/models/
   ```

3. **Cập nhật path trong App.vue**:
   ```javascript
   const modelPath = '/models/my-shirt.glb';
   ```

### Điều chỉnh Pose Detection

Trong `src/services/PoseDetector.js`, bạn có thể điều chỉnh:

```javascript
this.pose.setOptions({
    modelComplexity: 1,           // 0: Lite, 1: Full, 2: Heavy
    smoothLandmarks: true,        // Làm mượt landmarks
    minDetectionConfidence: 0.5,  // Ngưỡng phát hiện
    minTrackingConfidence: 0.5    // Ngưỡng tracking
});
```

### Điều chỉnh Smoothing

Trong `src/services/ThreeScene.js`:

```javascript
// Interpolation factor (0.0 - 1.0)
// Càng thấp = càng mượt, càng cao = càng responsive
this.lerpFactor = 0.3;
```

### Debug Mode

Bật debug mode để xem skeleton tracking:

1. Click vào toggle "Debug Mode" trong UI
2. Hoặc set trong code:
   ```javascript
   const debugMode = ref(true);
   ```

Debug mode hiển thị:
- Skeleton overlay với landmarks và connections
- FPS counter
- Pose detection status
- Model bone count

## 🎨 Tùy chỉnh mô hình 3D

### Yêu cầu mô hình

Mô hình 3D phải đáp ứng các điều kiện sau:

1. **Format**: GLB hoặc GLTF
2. **Rigging**: Phải có skeleton bones
3. **Bone Naming**: Theo chuẩn Mixamo (hoặc custom mapping)
4. **Mesh Naming**:
   - Mesh tên `Body` hoặc có chứa "body" → sẽ invisible (occlusion)
   - Mesh quần áo (shirt, pants, ...) → render bình thường

### Mixamo Bone Mapping

Các bones được hỗ trợ (theo `MIXAMO_BONE_MAP` trong ThreeScene.js):

**Spine chain:**
- `mixamorigHips`
- `mixamorigSpine`
- `mixamorigSpine1`
- `mixamorigSpine2`

**Head chain:**
- `mixamorigNeck`
- `mixamorigHead`

**Arms:**
- `mixamorigLeftShoulder` / `mixamorigRightShoulder`
- `mixamorigLeftArm` / `mixamorigRightArm`
- `mixamorigLeftForeArm` / `mixamorigRightForeArm`
- `mixamorigLeftHand` / `mixamorigRightHand`

**Legs:**
- `mixamorigLeftUpLeg` / `mixamorigRightUpLeg`
- `mixamorigLeftLeg` / `mixamorigRightLeg`
- `mixamorigLeftFoot` / `mixamorigRightFoot`

### Export từ Blender

1. Tạo hoặc import mô hình 3D
2. Rig mô hình với Mixamo Auto-Rigger hoặc tự rig
3. Đảm bảo bone names match với danh sách trên
4. Export: File → Export → glTF 2.0 (.glb)
   - Format: GLB
   - Include: Selected Objects
   - Transform: +Y Up
   - Geometry: Apply Modifiers
   - Animation: Disabled (only need skeleton)

### Kỹ thuật "Invisible Body"

Để quần áo hiển thị đúng và che phủ cơ thể phía sau:

1. **Body mesh**: Đặt tên chứa "body"
   - Material sẽ tự động set `colorWrite = false`
   - Vẫn write depth buffer để occlude các phần phía sau
   
2. **Clothing mesh**: Tên bất kỳ khác "body"
   - Render bình thường với material gốc
   - `renderOrder = 1` để render sau body

## 🔧 Troubleshooting

### Lỗi thường gặp

#### 1. Camera không hoạt động

**Triệu chứng**: Không thấy video feed, lỗi "Permission denied"

**Giải pháp**:
- Kiểm tra browser đã cho phép quyền camera chưa
- Thử lại trên HTTPS (camera API yêu cầu secure context)
- Kiểm tra camera đang được sử dụng bởi app khác
- Dev local: Chrome cho phép camera trên `localhost` không cần HTTPS

#### 2. Mô hình 3D không hiển thị

**Triệu chứng**: Console log "Model not found" hoặc không thấy 3D overlay

**Giải pháp**:
- Kiểm tra file GLB có tồn tại tại `/public/models/shirt.glb`
- Kiểm tra console log để xem lỗi load model
- Verify path trong `src/App.vue`:
  ```javascript
  const modelPath = '/models/shirt.glb';
  ```
- Kiểm tra mô hình có bones không (console log sẽ hiển thị bone count)

#### 3. Mô hình không di chuyển theo pose

**Triệu chứng**: Mô hình hiển thị nhưng cứng đờ, không tracking

**Giải pháp**:
- Kiểm tra bone names có match với `MIXAMO_BONE_MAP` không
- Enable debug mode để verify pose detection hoạt động
- Check console log xem có lỗi trong `updatePose()` không
- Verify skeleton có được load đúng: `ThreeScene.js` log bone names

#### 4. Performance thấp / FPS thấp

**Triệu chứng**: FPS < 20, lag, stuttering

**Giải pháp**:
- Giảm `modelComplexity` trong PoseDetector:
  ```javascript
  modelComplexity: 0  // Lite model
  ```
- Optimize mô hình 3D: giảm polygon count
- Tắt debug mode khi không cần
- Sử dụng browser hardware acceleration
- Check CPU usage (MediaPipe cần CPU cao)

#### 5. Build production lỗi

**Triệu chứng**: `npm run build` failed

**Giải pháp**:
- Xóa `node_modules` và `package-lock.json`, cài lại:
  ```bash
  rm -rf node_modules package-lock.json
  npm install
  ```
- Kiểm tra Node version: `node --version` (cần >= 16)
- Check Vite config syntax trong `vite.config.js`
- Verify không có import lỗi hoặc cyclic dependencies

### Performance Tips

1. **Optimize MediaPipe**:
   - Sử dụng `modelComplexity: 0` cho máy yếu
   - Set `smoothLandmarks: false` nếu cần FPS cao hơn

2. **Optimize Three.js**:
   - Giảm polygon count của mô hình
   - Sử dụng texture resolution hợp lý
   - Disable shadows nếu không cần

3. **Code Optimization**:
   - Sử dụng `shallowRef` cho Three.js objects
   - Sử dụng `markRaw` để prevent Vue proxy overhead
   - Dispose resources properly trong `onUnmounted`

## 📝 License

Dự án này được tạo cho mục đích học tập và nghiên cứu.

## 🤝 Contributing

Contributions, issues và feature requests đều được welcome!

---

**Built with ❤️ using Vue.js, Three.js, and MediaPipe**
