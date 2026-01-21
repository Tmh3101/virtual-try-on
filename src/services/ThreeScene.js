/**
 * ThreeScene.js - Three.js scene manager for Virtual Try-On
 * 
 * This service handles:
 * - Scene, camera, renderer setup
 * - Loading rigged GLB models
 * - Applying pose data to skeleton
 * - The "Invisible Body" occlusion technique
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as Kalidokit from 'kalidokit';

/**
 * Mixamo bone name mapping
 * Maps Kalidokit output to standard Mixamo bone names
 */
const MIXAMO_BONE_MAP = {
    // Spine chain
    hips: 'mixamorigHips',
    spine: 'mixamorigSpine',
    spine1: 'mixamorigSpine1',
    spine2: 'mixamorigSpine2',

    // Head chain
    neck: 'mixamorigNeck',
    head: 'mixamorigHead',

    // Left arm chain
    leftShoulder: 'mixamorigLeftShoulder',
    leftUpperArm: 'mixamorigLeftArm',
    leftLowerArm: 'mixamorigLeftForeArm',
    leftHand: 'mixamorigLeftHand',

    // Right arm chain
    rightShoulder: 'mixamorigRightShoulder',
    rightUpperArm: 'mixamorigRightArm',
    rightLowerArm: 'mixamorigRightForeArm',
    rightHand: 'mixamorigRightHand',

    // Left leg chain
    leftUpperLeg: 'mixamorigLeftUpLeg',
    leftLowerLeg: 'mixamorigLeftLeg',
    leftFoot: 'mixamorigLeftFoot',

    // Right leg chain
    rightUpperLeg: 'mixamorigRightUpLeg',
    rightLowerLeg: 'mixamorigRightLeg',
    rightFoot: 'mixamorigRightFoot'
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
            -frustumSize * aspect / 2,
            frustumSize * aspect / 2,
            frustumSize / 2,
            -frustumSize / 2,
            0.1,
            1000
        );
        this.camera.position.z = 5;

        // Create renderer with transparency
        this.renderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: true,
            premultipliedAlpha: false,
            preserveDrawingBuffer: false
        });
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x000000, 0); // Transparent clear color
        this.renderer.autoClear = true; // Let WebGL auto-clear with transparent color
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;

        // Append canvas to container
        container.appendChild(this.renderer.domElement);
        this.renderer.domElement.className = 'three-canvas';
        this.renderer.domElement.style.background = 'transparent'; // Explicit CSS transparency

        // Add lighting
        this.setupLighting();

        this.isInitialized = true;
        console.log('[ThreeScene] Initialized');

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

                    // Find and configure meshes
                    this.model.traverse((child) => {
                        if (child.isMesh) {
                            // Log detailed mesh and material info for debugging
                            const mat = child.material;
                            console.log('[ThreeScene] Found mesh:', child.name);
                            console.log('  Material:', mat?.name || 'unnamed', 'Type:', mat?.type);
                            console.log('  Color:', mat?.color ? `#${mat.color.getHexString()}` : 'none');
                            console.log('  Has map:', !!mat?.map, 'Transparent:', mat?.transparent, 'Opacity:', mat?.opacity);

                            // Log mesh bounds
                            child.geometry.computeBoundingBox();
                            const box = child.geometry.boundingBox;
                            console.log('  Bounds:', box?.min?.toArray(), box?.max?.toArray());

                            // Apply the "Invisible Body" trick
                            if (child.name.toLowerCase().includes('body')) {
                                // Body mesh acts as occlusion mask
                                child.material = child.material.clone();
                                child.material.colorWrite = false;
                                child.material.depthWrite = true;
                                child.renderOrder = 0;
                                console.log('[ThreeScene] Body mesh configured for occlusion');
                            } else {
                                // Configure clothing/other meshes for proper alpha
                                child.material = child.material.clone();
                                child.material.transparent = true;
                                child.material.opacity = 1;
                                child.material.side = THREE.DoubleSide;
                                child.renderOrder = 1;
                                child.castShadow = true;
                                child.receiveShadow = true;
                            }
                        }

                        // Collect bones
                        if (child.isBone) {
                            this.bones[child.name] = child;
                        }
                    });

                    // Find skeleton
                    this.model.traverse((child) => {
                        if (child.isSkinnedMesh && child.skeleton) {
                            this.skeleton = child.skeleton;
                        }
                    });

                    // Scale and position model appropriately
                    // Model bounds are very large (-36 to 36 = 72 units)
                    // With frustumSize=2, scale of 0.005 = 0.36 units visible
                    this.model.scale.set(0.005, 0.005, 0.005);
                    this.model.position.set(0, 0, 0);

                    this.scene.add(this.model);
                    this.modelLoaded = true;

                    // Hide model initially - will show when pose is detected
                    this.model.visible = false;
                    console.log('[ThreeScene] Model hidden initially, will show when tracking');

                    // Log found bones
                    const boneNames = Object.keys(this.bones);
                    console.log('[ThreeScene] Model loaded, bones found:', boneNames);

                    // Initialize target quaternions
                    for (const boneName of boneNames) {
                        this.targetQuaternions[boneName] = this.bones[boneName].quaternion.clone();
                    }

                    resolve(this.model);
                },
                (progress) => {
                    const percent = (progress.loaded / progress.total) * 100;
                    console.log(`[ThreeScene] Loading model: ${percent.toFixed(1)}%`);
                },
                (error) => {
                    console.error('[ThreeScene] Error loading model:', error);
                    reject(error);
                }
            );
        });
    }

    /**
     * Update pose using MediaPipe landmarks and Kalidokit
     */
    updatePose(landmarks, worldLandmarks, videoWidth, videoHeight) {
        if (!this.modelLoaded || !landmarks) {
            // Hide model when no pose detected
            if (this.model && this.model.visible) {
                this.model.visible = false;
            }
            return;
        }

        // Show model when pose is detected
        if (this.model && !this.model.visible) {
            this.model.visible = true;
            console.log('[ThreeScene] Showing model - pose detected');
        }

        try {
            // Solve pose using Kalidokit
            const poseRig = Kalidokit.Pose.solve(worldLandmarks, landmarks, {
                runtime: 'mediapipe',
                video: { width: videoWidth, height: videoHeight },
                enableLegs: true
            });

            if (!poseRig) {
                return;
            }

            // Apply rotations to bones with interpolation
            this.applyBoneRotation('hips', poseRig.Hips);
            this.applyBoneRotation('spine', poseRig.Spine);

            // Upper body
            this.applyBoneRotation('leftUpperArm', poseRig.LeftUpperArm);
            this.applyBoneRotation('leftLowerArm', poseRig.LeftLowerArm);
            this.applyBoneRotation('rightUpperArm', poseRig.RightUpperArm);
            this.applyBoneRotation('rightLowerArm', poseRig.RightLowerArm);

            // Legs (if enabled)
            if (poseRig.LeftUpperLeg) {
                this.applyBoneRotation('leftUpperLeg', poseRig.LeftUpperLeg);
                this.applyBoneRotation('leftLowerLeg', poseRig.LeftLowerLeg);
                this.applyBoneRotation('rightUpperLeg', poseRig.RightUpperLeg);
                this.applyBoneRotation('rightLowerLeg', poseRig.RightLowerLeg);
            }

            // Update hip position based on landmarks
            this.updateHipPosition(landmarks, videoWidth, videoHeight);

        } catch (error) {
            console.error('[ThreeScene] Error updating pose:', error);
        }
    }

    /**
     * Apply rotation to a bone with interpolation
     */
    applyBoneRotation(boneName, rotation) {
        const mixamoBoneName = MIXAMO_BONE_MAP[boneName];
        const bone = this.bones[mixamoBoneName];

        if (!bone || !rotation) {
            return;
        }

        // Create target quaternion from Euler angles
        const targetQuat = new THREE.Quaternion();
        const euler = new THREE.Euler(
            rotation.x || 0,
            rotation.y || 0,
            rotation.z || 0,
            'XYZ'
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
     */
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
        const y = -(torsoCenterY - 0.5) * 2 - 0.3; // Push shirt down to not cover face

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

            this.model.scale.x += (targetScale - this.model.scale.x) * this.lerpFactor * 0.5;
            this.model.scale.y += (targetScale - this.model.scale.y) * this.lerpFactor * 0.5;
            this.model.scale.z += (targetScale - this.model.scale.z) * this.lerpFactor * 0.5;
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

        this.camera.left = -frustumSize * aspect / 2;
        this.camera.right = frustumSize * aspect / 2;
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
            this.model.traverse((child) => {
                if (child.isMesh) {
                    child.geometry.dispose();
                    if (child.material.dispose) {
                        child.material.dispose();
                    }
                }
            });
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

        console.log('[ThreeScene] Disposed');
    }
}

// Export factory function
export function createThreeScene() {
    return new ThreeScene();
}

export default ThreeScene;
