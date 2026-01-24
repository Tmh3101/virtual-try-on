/**
 * ThreeScene.js - Three.js scene manager for Virtual Try-On
 *
 * This service handles:
 * - Scene, camera, renderer setup
 * - Loading rigged GLB models
 * - Applying pose data to skeleton
 * - The "Invisible Body" occlusion technique
 */

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as Kalidokit from "kalidokit";

/**
 * Mixamo bone name mapping
 * Maps Kalidokit output to standard Mixamo bone names
 */
const MIXAMO_BONE_MAP = {
  // Spine chain
  hips: "mixamorigHips",
  spine: "mixamorigSpine",
  spine1: "mixamorigSpine1",
  spine2: "mixamorigSpine2",

  // Head chain
  neck: "mixamorigNeck",
  head: "mixamorigHead",

  // Left arm chain
  leftShoulder: "mixamorigLeftShoulder",
  leftUpperArm: "mixamorigLeftArm",
  leftLowerArm: "mixamorigLeftForeArm",
  leftHand: "mixamorigLeftHand",

  // Right arm chain
  rightShoulder: "mixamorigRightShoulder",
  rightUpperArm: "mixamorigRightArm",
  rightLowerArm: "mixamorigRightForeArm",
  rightHand: "mixamorigRightHand",

  // Left leg chain
  leftUpperLeg: "mixamorigLeftUpLeg",
  leftLowerLeg: "mixamorigLeftLeg",
  leftFoot: "mixamorigLeftFoot",

  // Right leg chain
  rightUpperLeg: "mixamorigRightUpLeg",
  rightLowerLeg: "mixamorigRightLeg",
  rightFoot: "mixamorigRightFoot",
};

export class ThreeScene {
  constructor() {
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.model = null;
    this.skeleton = null;
    this.bones = {};
    this.mixer = null;
    this.clock = new THREE.Clock();

    this.width = 640;
    this.height = 480;

    this.isInitialized = false;
    this.modelLoaded = false;

    // Interpolation factor for smooth animation
    this.lerpFactor = 0.3;

    // Store target quaternions for interpolation
    this.targetQuaternions = {};
  }

  /**
   * Initialize Three.js scene with transparent background
   */
  init(container, width = 640, height = 480) {
    this.width = width;
    this.height = height;

    // Create scene with transparent background
    this.scene = new THREE.Scene();
    this.scene.background = null; // Explicit transparent background

    // Create orthographic camera for 2D-like overlay
    const aspect = width / height;
    const frustumSize = 2;
    this.camera = new THREE.OrthographicCamera(
      (-frustumSize * aspect) / 2,
      (frustumSize * aspect) / 2,
      frustumSize / 2,
      -frustumSize / 2,
      0.1,
      1000,
    );
    this.camera.position.z = 5;

    // Create renderer with transparency
    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0); // Transparent clear color
    this.renderer.autoClear = true; // Let WebGL auto-clear with transparent color
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Append canvas to container
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.className = "three-canvas";
    this.renderer.domElement.style.background = "transparent"; // Explicit CSS transparency

    // Add lighting
    this.setupLighting();

    this.isInitialized = true;
    console.log("[ThreeScene] Initialized");

    return this.renderer.domElement;
  }

  /**
   * Setup scene lighting
   */
  setupLighting() {
    // Ambient light for base illumination
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambientLight);

    // Directional light for shadows and depth
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(0, 1, 2);
    this.scene.add(directionalLight);

    // Fill light from the opposite side
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
    fillLight.position.set(0, 0, -2);
    this.scene.add(fillLight);
  }

  /**
   * Load a rigged GLB model
   *
   * The model should contain:
   * - A mesh named "Body" (will be made invisible for occlusion)
   * - A mesh named "Shirt" (or other clothing items)
   * - Mixamo-standard bone naming
   */
  async loadModel(url) {
    return new Promise((resolve, reject) => {
      const loader = new GLTFLoader();

      loader.load(
        url,
        (gltf) => {
          this.model = gltf.scene;

          // --- SỬA LỖI 1: Reset Scale về 1 (tùy file, nhưng thử 1 trước) ---
          this.model.scale.set(1, 1, 1);
          // Hạ thấp xuống một chút để thấy chân
          this.model.position.set(0, -1, 0);

          this.model.traverse((child) => {
            if (child.isMesh) {
              console.log("[ThreeScene] Found mesh:", child.name);

              // --- SỬA LỖI 2: Logic "Vơ đũa cả nắm" (Chuẩn hơn tìm tên Body) ---

              // TRƯỜNG HỢP 1: LÀ CÁI ÁO
              if (child.name === "TargetShirt") {
                child.material = child.material.clone();
                child.material.transparent = true;
                child.material.opacity = 1; // Áo hiện rõ
                child.material.side = THREE.DoubleSide;
                child.material.colorWrite = true;
                child.renderOrder = 1;
                console.log("--> Configured as SHIRT");
              }
              // TRƯỜNG HỢP 2: LÀ ROBOT (Occluder)
              else {
                child.material = child.material.clone();

                // --- CHẾ ĐỘ DEBUG: HIỆN ROBOT MÀU ĐỎ ---
                child.material.colorWrite = true; // <--- Đã bật vẽ màu
                child.material.color = new THREE.Color(0xff0000); // Tô màu đỏ cho dễ thấy
                child.material.wireframe = true; // Vẽ khung dây cho ngầu (dễ debug)
                // ---------------------------------------

                child.material.depthWrite = true;
                child.renderOrder = 0;
                console.log("--> Configured as ROBOT (Debug Mode)");
              }
            }

            // Xử lý xương (Giữ nguyên)
            if (child.isBone) {
              this.bones[child.name] = child;
              if (child.name.startsWith("mixamorig")) {
                const shortName = child.name.replace("mixamorig", "");
                this.bones[shortName] = child;
              }
            }
          });

          // Tìm skeleton (Giữ nguyên)
          this.model.traverse((child) => {
            if (child.isSkinnedMesh && child.skeleton) {
              this.skeleton = child.skeleton;
            }
          });

          this.scene.add(this.model);
          this.modelLoaded = true;

          // --- SỬA LỖI 3: LUÔN HIỆN MODEL (Không ẩn đi chờ AI nữa) ---
          this.model.visible = true;
          console.log("[ThreeScene] Model loaded & FORCED VISIBLE for debug");

          resolve(this.model);
        },
        undefined,
        (error) => {
          console.error("[ThreeScene] Error:", error);
          reject(error);
        },
      );
    });
  }

  /**
   * Update pose using MediaPipe landmarks and Kalidokit
   */
  /**
   * Update pose: Có thêm logic "Hông Giả" cho người ngồi
   */
  updatePose(landmarks, worldLandmarks, videoWidth, videoHeight) {
    if (!this.modelLoaded || !landmarks || !worldLandmarks) {
      if (this.model && this.model.visible) this.model.visible = false;
      return;
    }

    if (this.model && !this.model.visible) {
      this.model.visible = true;
    }

    try {
      // --- BƯỚC 1: XỬ LÝ "HÔNG GIẢ" (SITTING MODE) ---
      // Clone mảng landmark ra để không ảnh hưởng dữ liệu gốc
      let processedWorldLandmarks = JSON.parse(JSON.stringify(worldLandmarks));

      const rightHip = processedWorldLandmarks[24];
      const leftHip = processedWorldLandmarks[23];
      const rightShoulder = processedWorldLandmarks[12];
      const leftShoulder = processedWorldLandmarks[11];

      // Kiểm tra độ tin cậy: Nếu không thấy hông (visibility thấp)
      // Hoặc nếu hông bị lệch quá xa so với vai (do camera cắt)
      const hipConfidence = (rightHip.visibility + leftHip.visibility) / 2;

      if (hipConfidence < 0.5) {
        console.log("⚠️ Đang ngồi/Mất hông -> Kích hoạt Hông Giả");

        // Giả lập hông nằm thẳng bên dưới vai khoảng 50cm (0.5 đơn vị 3D)
        // Giữ nguyên trục X (ngang) và Z (sâu), chỉ thay đổi Y (cao)
        const torsoLength = 0.5;

        processedWorldLandmarks[23] = {
          x: leftShoulder.x,
          y: leftShoulder.y + torsoLength, // Xuống dưới
          z: leftShoulder.z,
          visibility: 1,
        };

        processedWorldLandmarks[24] = {
          x: rightShoulder.x,
          y: rightShoulder.y + torsoLength, // Xuống dưới
          z: rightShoulder.z,
          visibility: 1,
        };
      }

      // --- BƯỚC 2: GIẢI TOÁN (Dùng dữ liệu đã fake) ---
      const poseRig = Kalidokit.Pose.solve(processedWorldLandmarks, landmarks, {
        runtime: "mediapipe",
        video: { width: videoWidth, height: videoHeight },
        enableLegs: false, // Tắt tính toán chân để đỡ lỗi
      });

      if (!poseRig) return;

      // --- BƯỚC 3: ÁP DỤNG VÀO XƯƠNG ---
      // Xoay cột sống (Quan trọng)
      this.applyBoneRotation("hips", poseRig.Hips);
      this.applyBoneRotation("spine", poseRig.Spine);

      // Xoay tay (Quan trọng nhất)
      this.applyBoneRotation("leftUpperArm", poseRig.LeftUpperArm);
      this.applyBoneRotation("leftLowerArm", poseRig.LeftLowerArm);
      // Bàn tay (nếu muốn chi tiết)
      this.applyBoneRotation("leftHand", poseRig.LeftHand);

      this.applyBoneRotation("rightUpperArm", poseRig.RightUpperArm);
      this.applyBoneRotation("rightLowerArm", poseRig.RightLowerArm);
      this.applyBoneRotation("rightHand", poseRig.RightHand);

      // Update vị trí (Position)
      this.updateHipPosition(landmarks, videoWidth, videoHeight);
    } catch (error) {
      console.error("[ThreeScene] Error updating pose:", error);
    }
  }

  /**
   * Apply rotation to a bone with interpolation
   */
  applyBoneRotation(boneName, rotation) {
    const mixamoBoneName = MIXAMO_BONE_MAP[boneName];

    // TÌM XƯƠNG: Thử tìm theo tên Mixamo trước, nếu không thấy thì thử tìm tên rút gọn
    let bone = this.bones[mixamoBoneName];
    if (!bone) {
      // Thử bỏ tiền tố "mixamorig" (Ví dụ: mixamorigHips -> Hips)
      const shortName = mixamoBoneName.replace("mixamorig", "");
      bone = this.bones[shortName];
    }

    // Nếu vẫn không tìm thấy thì chịu, return
    if (!bone || !rotation) return;

    if (!bone || !rotation) {
      return;
    }

    // Create target quaternion from Euler angles
    const targetQuat = new THREE.Quaternion();
    const euler = new THREE.Euler(
      rotation.x || 0,
      rotation.y || 0,
      rotation.z || 0,
      "XYZ",
    );
    targetQuat.setFromEuler(euler);

    // Store target for interpolation
    if (!this.targetQuaternions[mixamoBoneName]) {
      this.targetQuaternions[mixamoBoneName] = targetQuat.clone();
    } else {
      this.targetQuaternions[mixamoBoneName].copy(targetQuat);
    }

    // Apply with slerp for smooth interpolation
    bone.quaternion.slerp(targetQuat, this.lerpFactor);
  }

  /**
     * Update model position based on hip landmarks
    //  */
  updateHipPosition(landmarks, videoWidth, videoHeight) {
    if (!this.model) return;

    // Get landmarks for positioning
    const leftHip = landmarks[23];
    const rightHip = landmarks[24];
    const leftShoulder = landmarks[11];
    const rightShoulder = landmarks[12];

    if (!leftHip || !rightHip || !leftShoulder || !rightShoulder) return;

    // Calculate torso center (between shoulders and hips)
    const shoulderCenterX = (leftShoulder.x + rightShoulder.x) / 2;
    const shoulderCenterY = (leftShoulder.y + rightShoulder.y) / 2;
    const hipCenterX = (leftHip.x + rightHip.x) / 2;
    const hipCenterY = (leftHip.y + rightHip.y) / 2;

    // Use torso center for position
    const torsoCenterX = (shoulderCenterX + hipCenterX) / 2;
    const torsoCenterY = (shoulderCenterY + hipCenterY) / 2;

    // Convert to Three.js coordinates (-1 to 1 range)
    const x = (torsoCenterX - 0.5) * 2;
    const y = -(torsoCenterY - 0.5) * 2; // Push shirt down to not cover face

    // Smoothly interpolate position
    this.model.position.x += (x - this.model.position.x) * this.lerpFactor;
    this.model.position.y += (y - this.model.position.y) * this.lerpFactor;

    // Estimate scale based on shoulder width (leftShoulder/rightShoulder already defined above)
    if (leftShoulder && rightShoulder) {
      const shoulderWidth = Math.abs(leftShoulder.x - rightShoulder.x);
      // Scale based on shoulder width to cover user's body
      // shoulderWidth is typically 0.2-0.4, model bounds are ~72 units
      const scale = shoulderWidth * 0.08; // Adjusted for better fit
      const targetScale = Math.max(0.008, Math.min(0.03, scale));

      this.model.scale.x +=
        (targetScale - this.model.scale.x) * this.lerpFactor * 0.5;
      this.model.scale.y +=
        (targetScale - this.model.scale.y) * this.lerpFactor * 0.5;
      this.model.scale.z +=
        (targetScale - this.model.scale.z) * this.lerpFactor * 0.5;
    }
  }

  /**
   * Resize renderer and camera
   */
  resize(width, height) {
    this.width = width;
    this.height = height;

    const aspect = width / height;
    const frustumSize = 2;

    this.camera.left = (-frustumSize * aspect) / 2;
    this.camera.right = (frustumSize * aspect) / 2;
    this.camera.top = frustumSize / 2;
    this.camera.bottom = -frustumSize / 2;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
  }

  /**
   * Render the scene
   */
  render() {
    if (!this.isInitialized) return;

    const delta = this.clock.getDelta();
    if (this.mixer) {
      this.mixer.update(delta);
    }

    // AutoClear handles clearing with transparent color set in init()

    // Only render if we have content (model loaded)
    if (this.modelLoaded) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  /**
   * Get list of loaded bone names
   */
  getBoneNames() {
    return Object.keys(this.bones);
  }

  /**
   * Check if model is loaded
   */
  isModelLoaded() {
    return this.modelLoaded;
  }

  /**
   * Dispose of all resources
   */
  dispose() {
    if (this.model) {
      this.scene.remove(this.model);
      if (child.isMesh) {
        // LOGIC MỚI: Dựa trên tên áo chuẩn "TargetShirt"
        // Lưu ý: Đảm bảo trong Blender bạn đã đặt tên mesh áo là "TargetShirt"
        if (child.name === "TargetShirt") {
          // --- ĐÂY LÀ ÁO (HIỆN) ---
          console.log("[ThreeScene] Found Shirt:", child.name);
          child.material = child.material.clone();
          child.material.transparent = true;
          child.material.side = THREE.DoubleSide; // Vẽ cả mặt trong
          child.material.opacity = 1;
          child.material.renderOrder = 1; // Vẽ đè lên robot
        } else {
          // --- ĐÂY LÀ ROBOT/XƯƠNG/KHỚP (TÀNG HÌNH & CHE CHẮN) ---
          // Bất cứ cái gì KHÔNG PHẢI ÁO đều biến thành vật che chắn
          console.log("[ThreeScene] Occluder configured:", child.name);
          child.material = child.material.clone();
          child.material.colorWrite = false; // Tàng hình (không vẽ màu)
          child.material.depthWrite = true; // Vẫn tính độ sâu (để che áo)
          child.renderOrder = 0; // Vẽ trước
        }
      }
    }

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.model = null;
    this.bones = {};
    this.isInitialized = false;
    this.modelLoaded = false;

    console.log("[ThreeScene] Disposed");
  }
}

// Export factory function
export function createThreeScene() {
  return new ThreeScene();
}

export default ThreeScene;
