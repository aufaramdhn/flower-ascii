import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { LightingMood, RenderMode, SpecimenId } from "@/features/botanical/data/specimens";
import { buildButterflyGeometry } from "@/features/botanical/domain/butterflyGeometry";
import { buildDuskDaisiesGeometry } from "@/features/botanical/domain/duskDaisiesGeometry";
import {
  buildEmbersGeometry,
  buildGlassRoseGeometry,
  GLASS_ROSE_FLOOR_Y,
} from "@/features/botanical/domain/glassRoseGeometry";
import { buildLilyBouquetGeometry } from "@/features/botanical/domain/lilyBouquetGeometry";
import {
  buildBokehFirefliesGeometry,
  buildDriftingPetalsGeometry,
} from "@/features/botanical/domain/pastelAmbientGeometry";
import { buildPastelBouquetGeometry } from "@/features/botanical/domain/pastelBouquetGeometry";
import { createGlyphAtlasTexture } from "@/lib/glyphAtlas";
import { MOTION } from "@/lib/motion";
import asciiPassVert from "./shaders/asciiPass.vert.glsl?raw";
import bokehFirefliesFrag from "./shaders/bokehFireflies.frag.glsl?raw";
import bokehFirefliesVert from "./shaders/bokehFireflies.vert.glsl?raw";
import butterflySplatFrag from "./shaders/butterflySplat.frag.glsl?raw";
import butterflySplatVert from "./shaders/butterflySplat.vert.glsl?raw";
import driftingPetalsFrag from "./shaders/driftingPetals.frag.glsl?raw";
import driftingPetalsVert from "./shaders/driftingPetals.vert.glsl?raw";
import embersFrag from "./shaders/embers.frag.glsl?raw";
import embersVert from "./shaders/embers.vert.glsl?raw";
import fairyTrailFrag from "./shaders/fairyTrail.frag.glsl?raw";
import fairyTrailVert from "./shaders/fairyTrail.vert.glsl?raw";
import glassGlyphFrag from "./shaders/glassGlyph.frag.glsl?raw";
import glassGlyphVert from "./shaders/glassGlyph.vert.glsl?raw";
import pixelShadowPassFrag from "./shaders/pixelShadowPass.frag.glsl?raw";
import pixelSplatFrag from "./shaders/pixelSplat.frag.glsl?raw";
import pixelSplatVert from "./shaders/pixelSplat.vert.glsl?raw";

export interface EngineCallbacks {
  onZoomChange?: (zoom: number) => void;
}

interface SpecimenResources {
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

const ROSE_BACKDROP_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}
`;

const ROSE_BACKDROP_FRAG = `
uniform float uDusk;
uniform float uAspect;
varying vec2 vUv;
void main() {
  vec2 c = vUv - vec2(0.5, 0.48);
  c.x *= uAspect;
  float d = length(c);
  vec3 bgMid = mix(vec3(0.068, 0.016, 0.038), vec3(0.008, 0.007, 0.014), smoothstep(0.0, 0.85, d));
  vec3 bgDusk = mix(vec3(0.095, 0.042, 0.016), vec3(0.014, 0.008, 0.005), smoothstep(0.0, 0.85, d));
  float floorShade = smoothstep(0.24, 0.0, vUv.y);
  vec3 col = mix(bgMid, bgDusk, uDusk);
  col = mix(col, vec3(0.006, 0.004, 0.009), floorShade * 0.45);
  gl_FragColor = vec4(col, 1.0);
}
`;

export class BotanicalEngine {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private pixelShadowPass: ShaderPass;
  private bloomPass: UnrealBloomPass;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private glyphTexture: THREE.CanvasTexture;

  // Offscreen hardware depth target for Engine B raymarched self-shadowing
  private bouquetRT: THREE.WebGLRenderTarget;
  private bouquetDepthTex: THREE.DepthTexture;

  private embersGeo: THREE.BufferGeometry;
  private embersMat: THREE.ShaderMaterial;
  private embersPoints: THREE.Points;
  private backdropMesh: THREE.Mesh;
  private backdropGeo: THREE.PlaneGeometry;
  private backdropMat: THREE.ShaderMaterial;

  private specimenMap = new Map<SpecimenId, SpecimenResources>();
  private roseMats: THREE.ShaderMaterial[] = [];
  private daisiesMat: THREE.ShaderMaterial | null = null;
  private lilyMat: THREE.ShaderMaterial | null = null;
  private pastelMat: THREE.ShaderMaterial | null = null;
  private lilyButterflyPts: THREE.Points | null = null;
  private lilyButterflyMat: THREE.ShaderMaterial | null = null;
  private pastelButterflyPts: THREE.Points | null = null;
  private pastelCompanionPts: THREE.Points | null = null;
  private pastelButterflyMat: THREE.ShaderMaterial | null = null;
  private pastelPetalsMat: THREE.ShaderMaterial | null = null;
  private pastelBokehMat: THREE.ShaderMaterial | null = null;
  private pastelTrailMat: THREE.ShaderMaterial | null = null;
  private pastelTrailGeo: THREE.BufferGeometry | null = null;

  private readonly trailCount = 140;
  private trailPos = new Float32Array(140 * 3);
  private trailBirth = new Float32Array(140).fill(-99);
  private trailDrift = new Float32Array(140 * 3);
  private trailSeed = new Float32Array(140);
  private trailCursor = 0;
  private trailEmitAccum = 0;

  private canvas: HTMLCanvasElement;
  private callbacks: EngineCallbacks;
  private rafId: number | null = null;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private dpr = 1;
  private readonly densityScale: number;
  private readonly densityComp: number;
  private readonly shadowSteps: number;

  private activeSpecimen: SpecimenId = "pastel";
  private yaw: number = 0.16;
  private pitch: number = 0.20;
  private targetYaw: number = 0.16;
  private targetPitch: number = 0.20;
  private velYaw = 0;
  private velPitch = 0;
  private zoom: number = MOTION.DEFAULT_ZOOM;
  private targetZoom: number = MOTION.DEFAULT_ZOOM;
  private isDragging = false;

  private assemble = 0;
  private bloom = 0.14;
  private bloomGoal = 1.0;
  private wasShattered = false;
  private shatter = 0;
  private shatterGoal = 0;
  private dusk = 0;
  private duskGoal = 0;
  private calm = false;
  private mode: RenderMode = "ascii";

  private cursorPos = new THREE.Vector3(0, 0, 0);
  private cursorVel = new THREE.Vector2(0, 0);
  private cursorActive = 0;
  private cursorTargetActive = 0;
  private pulseOrigin = new THREE.Vector3(0, 0.35, 0);
  private pulseAge = -1;

  private bfPos = new THREE.Vector3(2.4, 1.85, 1.6);
  private bfVel = new THREE.Vector3(0, 0, 0);
  private bf2Pos = new THREE.Vector3(-2.4, 1.65, 1.4);
  private bf2Vel = new THREE.Vector3(0, 0, 0);
  private bfAppear = 0;

  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private interactPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private hitPoint = new THREE.Vector3();
  private lastReportedZoom = 1;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
      alpha: false,
    });
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    const isMobileTier =
      Math.min(window.innerWidth, window.innerHeight) < 768 ||
      (navigator.hardwareConcurrency ?? 8) <= 4;
    this.densityScale = isMobileTier ? 0.56 : 1.0;
    this.densityComp = 1 / Math.sqrt(this.densityScale);
    this.shadowSteps = isMobileTier ? 8 : 14;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);

    const width = Math.max(1, canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, canvas.clientHeight || window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    this.glyphTexture = createGlyphAtlasTexture();

    // Hardware depth target for Engine B self-shadow raymarch
    this.bouquetDepthTex = new THREE.DepthTexture(
      Math.max(1, Math.floor(width * this.dpr)),
      Math.max(1, Math.floor(height * this.dpr)),
      THREE.UnsignedIntType
    );
    this.bouquetDepthTex.format = THREE.DepthFormat;
    this.bouquetDepthTex.minFilter = THREE.NearestFilter;
    this.bouquetDepthTex.magFilter = THREE.NearestFilter;
    this.bouquetRT = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(width * this.dpr)),
      Math.max(1, Math.floor(height * this.dpr)),
      {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true,
        depthTexture: this.bouquetDepthTex,
      }
    );

    // Subtle obsidian-plum backdrop used by Engine A (Glass Rose)
    this.backdropGeo = new THREE.PlaneGeometry(2, 2);
    this.backdropMat = new THREE.ShaderMaterial({
      vertexShader: ROSE_BACKDROP_VERT,
      fragmentShader: ROSE_BACKDROP_FRAG,
      uniforms: {
        uDusk: { value: 0 },
        uAspect: { value: width / height },
      },
      depthWrite: false,
      depthTest: false,
    });
    this.backdropMesh = new THREE.Mesh(this.backdropGeo, this.backdropMat);
    this.backdropMesh.frustumCulled = false;
    this.backdropMesh.renderOrder = -10;
    this.scene.add(this.backdropMesh);

    // Floating embers / pollen GPU layer
    this.embersGeo = buildEmbersGeometry(650);
    this.embersMat = new THREE.ShaderMaterial({
      vertexShader: embersVert,
      fragmentShader: embersFrag,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.dpr },
        uCalm: { value: 0 },
        uDusk: { value: 0 },
        uTintA: { value: new THREE.Color(1.0, 0.44, 0.68) },
        uTintB: { value: new THREE.Color(1.0, 0.84, 0.92) },
        uCursorPos: { value: this.cursorPos.clone() },
        uCursorActive: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.embersPoints = new THREE.Points(this.embersGeo, this.embersMat);
    this.embersPoints.renderOrder = 2;
    this.scene.add(this.embersPoints);

    // Pre-build featured Pastel Bouquet (default first tab)
    this.ensureSpecimen("pastel");

    // Composer pipeline switches cleanly between Engine A and Engine B
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.pixelShadowPass = new ShaderPass({
      uniforms: {
        tColor: { value: null },
        tDepth: { value: null },
        tGlyphAtlas: { value: this.glyphTexture },
        uResolution: { value: new THREE.Vector2(width * this.dpr, height * this.dpr) },
        uCameraNear: { value: this.camera.near },
        uCameraFar: { value: this.camera.far },
        uDusk: { value: 0 },
        uTime: { value: 0 },
        uCalm: { value: 0 },
        uBgStyle: { value: 1 },
        uAltMode: { value: 0 },
        uShadowSteps: { value: this.shadowSteps },
      },
      vertexShader: asciiPassVert,
      fragmentShader: pixelShadowPassFrag,
    });
    // Assign live render-target texture references AFTER ShaderPass creation so UniformsUtils.clone() does not detach them
    this.pixelShadowPass.uniforms.tColor.value = this.bouquetRT.texture;
    this.pixelShadowPass.uniforms.tDepth.value = this.bouquetDepthTex;
    this.composer.addPass(this.pixelShadowPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.50,
      0.42,
      0.24
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.applySpecimenProfile("pastel");
    this.resize(width, height);
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private ensureSpecimen(id: SpecimenId): SpecimenResources {
    const existing = this.specimenMap.get(id);
    if (existing) return existing;

    const group = new THREE.Group();
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    if (id === "rose") {
      // Engine A: ~39,000 Object-Space Calligraphic Micro-Glyph Cloud (desktop, scaled on mobile)
      const { geometry } = buildGlassRoseGeometry(this.densityScale);
      const makeRoseMat = (isReflection: number) =>
        new THREE.ShaderMaterial({
          vertexShader: glassGlyphVert,
          fragmentShader: glassGlyphFrag,
          uniforms: {
            tGlyphAtlas: { value: this.glyphTexture },
            uTime: { value: this.elapsed },
            uBloom: { value: this.bloom },
            uShatter: { value: this.shatter },
            uCalm: { value: this.calm ? 1 : 0 },
            uDusk: { value: this.dusk },
            uMode: { value: this.mode === "ascii" ? 0 : 1 },
            uPixelRatio: { value: this.dpr },
            uZoom: { value: this.zoom },
            uReflection: { value: isReflection },
            uFloorY: { value: GLASS_ROSE_FLOOR_Y },
            uCursorPos: { value: this.cursorPos.clone() },
            uCursorVel: { value: this.cursorVel.clone() },
            uCursorActive: { value: this.cursorActive },
            uPulseOrigin: { value: this.pulseOrigin.clone() },
            uPulseAge: { value: this.pulseAge },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });

      const roseMat = makeRoseMat(0);
      const reflMat = makeRoseMat(1);
      this.roseMats = [roseMat, reflMat];
      group.position.set(0, 0.16, 0);
      group.add(new THREE.Points(geometry, roseMat), new THREE.Points(geometry, reflMat));
      geometries.push(geometry);
      materials.push(roseMat, reflMat);
    } else if (id === "daisies") {
      // Engine B: ~130,000 Z-Buffered Pixel Splats + Raymarched Self-Shadow (desktop, scaled on mobile)
      const { geometry } = buildDuskDaisiesGeometry(this.densityScale);
      const mat = new THREE.ShaderMaterial({
        vertexShader: pixelSplatVert,
        fragmentShader: pixelSplatFrag,
        uniforms: {
          uTime: { value: this.elapsed },
          uBloom: { value: this.bloom },
          uAssemble: { value: this.assemble },
          uShatter: { value: this.shatter },
          uCalm: { value: this.calm ? 1 : 0 },
          uDusk: { value: this.dusk },
          uPixelRatio: { value: this.dpr },
          uZoom: { value: this.zoom },
          uDensityCompensation: { value: this.densityComp },
          uIsDaisies: { value: 1 },
          uCursorPos: { value: this.cursorPos.clone() },
          uCursorVel: { value: this.cursorVel.clone() },
          uCursorActive: { value: this.cursorActive },
          uButterflyPos: { value: new THREE.Vector3(0, 10, 0) },
          uButterflyActive: { value: 0 },
          uButterflyColor: { value: new THREE.Color(0.0, 0.0, 0.0) },
          uPulseOrigin: { value: this.pulseOrigin.clone() },
          uPulseAge: { value: this.pulseAge },
        },
        transparent: false,
        depthWrite: true,
        depthTest: true,
      });
      this.daisiesMat = mat;
      group.position.set(0, 0.08, 0);
      group.add(new THREE.Points(geometry, mat));
      geometries.push(geometry);
      materials.push(mat);
    } else if (id === "pastel") {
      // Engine B: Korean Soft Pastel Bouquet (Casablanca Lilies, White Roses, Closed Tulip Buds, Pearl-Gold Butterfly)
      const { geometry } = buildPastelBouquetGeometry(this.densityScale);
      const mat = new THREE.ShaderMaterial({
        vertexShader: pixelSplatVert,
        fragmentShader: pixelSplatFrag,
        uniforms: {
          uTime: { value: this.elapsed },
          uBloom: { value: 1.0 },
          uAssemble: { value: this.assemble },
          uShatter: { value: this.shatter },
          uCalm: { value: this.calm ? 1 : 0 },
          uDusk: { value: this.dusk },
          uPixelRatio: { value: this.dpr },
          uZoom: { value: this.zoom },
          uDensityCompensation: { value: this.densityComp },
          uIsDaisies: { value: 0 },
          uCursorPos: { value: this.cursorPos.clone() },
          uCursorVel: { value: this.cursorVel.clone() },
          uCursorActive: { value: this.cursorActive },
          uButterflyPos: { value: this.bfPos.clone() },
          uButterflyActive: { value: 0 },
          uButterflyColor: { value: new THREE.Color(0.96, 0.80, 0.48) },
          uPulseOrigin: { value: this.pulseOrigin.clone() },
          uPulseAge: { value: this.pulseAge },
        },
        transparent: false,
        depthWrite: true,
        depthTest: true,
      });
      this.pastelMat = mat;
      group.position.set(0, -0.02, 0);
      group.add(new THREE.Points(geometry, mat));

      const bfGeo = buildButterflyGeometry("pearl");
      const bfMat = new THREE.ShaderMaterial({
        vertexShader: butterflySplatVert,
        fragmentShader: butterflySplatFrag,
        uniforms: {
          uTime: { value: this.elapsed },
          uCalm: { value: this.calm ? 1 : 0 },
          uPixelRatio: { value: this.dpr },
          uZoom: { value: this.zoom },
          uAppear: { value: 0 },
        },
        transparent: false,
        depthWrite: true,
        depthTest: true,
      });
      this.pastelButterflyMat = bfMat;
      this.pastelButterflyPts = new THREE.Points(bfGeo, bfMat);
      this.pastelButterflyPts.position.copy(this.bfPos);
      this.pastelButterflyPts.scale.setScalar(1.26);
      this.pastelCompanionPts = new THREE.Points(bfGeo, bfMat);
      this.pastelCompanionPts.position.copy(this.bf2Pos);
      this.pastelCompanionPts.scale.setScalar(0.86);
      group.add(this.pastelButterflyPts, this.pastelCompanionPts);

      // Romantic Fairy Garden ambient layers (exclusive to Pastel Bouquet)
      const petalsGeo = buildDriftingPetalsGeometry(Math.max(24, Math.round(48 * this.densityScale)));
      const petalsMat = new THREE.ShaderMaterial({
        vertexShader: driftingPetalsVert,
        fragmentShader: driftingPetalsFrag,
        uniforms: {
          uTime: { value: this.elapsed },
          uCalm: { value: this.calm ? 1 : 0 },
          uDusk: { value: this.dusk },
          uCursorPos: { value: this.cursorPos.clone() },
          uCursorVel: { value: this.cursorVel.clone() },
          uCursorActive: { value: this.cursorActive },
        },
        side: THREE.DoubleSide,
        depthWrite: true,
        depthTest: true,
      });
      this.pastelPetalsMat = petalsMat;
      const petalsMesh = new THREE.Mesh(petalsGeo, petalsMat);
      petalsMesh.frustumCulled = false;
      group.add(petalsMesh);

      const bokehGeo = buildBokehFirefliesGeometry(Math.max(40, Math.round(75 * this.densityScale)));
      const bokehMat = new THREE.ShaderMaterial({
        vertexShader: bokehFirefliesVert,
        fragmentShader: bokehFirefliesFrag,
        uniforms: {
          uTime: { value: this.elapsed },
          uCalm: { value: this.calm ? 1 : 0 },
          uDusk: { value: this.dusk },
          uPixelRatio: { value: this.dpr },
          uZoom: { value: this.zoom },
          uCursorPos: { value: this.cursorPos.clone() },
          uCursorActive: { value: this.cursorActive },
          uPulseOrigin: { value: this.pulseOrigin.clone() },
          uPulseAge: { value: this.pulseAge },
        },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      });
      this.pastelBokehMat = bokehMat;
      const bokehPts = new THREE.Points(bokehGeo, bokehMat);
      bokehPts.frustumCulled = false;
      bokehPts.renderOrder = 1;
      group.add(bokehPts);

      this.trailBirth.fill(-99);
      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute("position", new THREE.BufferAttribute(this.trailPos, 3));
      trailGeo.setAttribute("aBirthTime", new THREE.BufferAttribute(this.trailBirth, 1));
      trailGeo.setAttribute("aDrift", new THREE.BufferAttribute(this.trailDrift, 3));
      trailGeo.setAttribute("aSeed", new THREE.BufferAttribute(this.trailSeed, 1));
      trailGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 8.0);
      this.pastelTrailGeo = trailGeo;
      const trailMat = new THREE.ShaderMaterial({
        vertexShader: fairyTrailVert,
        fragmentShader: fairyTrailFrag,
        uniforms: {
          uTime: { value: this.elapsed },
          uDusk: { value: this.dusk },
          uPixelRatio: { value: this.dpr },
          uZoom: { value: this.zoom },
        },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      });
      this.pastelTrailMat = trailMat;
      const trailPts = new THREE.Points(trailGeo, trailMat);
      trailPts.frustumCulled = false;
      trailPts.renderOrder = 3;
      group.add(trailPts);

      geometries.push(geometry, bfGeo, petalsGeo, bokehGeo, trailGeo);
      materials.push(mat, bfMat, petalsMat, bokehMat, trailMat);
    } else {
      // Engine B: ~140,000 Z-Buffered Pixel Splats + Origami Wrap + Pixel Blue Butterfly (desktop, scaled on mobile)
      const { geometry } = buildLilyBouquetGeometry(this.densityScale);
      const mat = new THREE.ShaderMaterial({
        vertexShader: pixelSplatVert,
        fragmentShader: pixelSplatFrag,
        uniforms: {
          uTime: { value: this.elapsed },
          uBloom: { value: 1.0 },
          uAssemble: { value: this.assemble },
          uShatter: { value: this.shatter },
          uCalm: { value: this.calm ? 1 : 0 },
          uDusk: { value: this.dusk },
          uPixelRatio: { value: this.dpr },
          uZoom: { value: this.zoom },
          uDensityCompensation: { value: this.densityComp },
          uIsDaisies: { value: 0 },
          uCursorPos: { value: this.cursorPos.clone() },
          uCursorVel: { value: this.cursorVel.clone() },
          uCursorActive: { value: this.cursorActive },
          uButterflyPos: { value: this.bfPos.clone() },
          uButterflyActive: { value: 0 },
          uButterflyColor: { value: new THREE.Color(0.18, 0.58, 0.96) },
          uPulseOrigin: { value: this.pulseOrigin.clone() },
          uPulseAge: { value: this.pulseAge },
        },
        transparent: false,
        depthWrite: true,
        depthTest: true,
      });
      this.lilyMat = mat;
      group.position.set(0, 0.06, 0);
      group.add(new THREE.Points(geometry, mat));

      const bfGeo = buildButterflyGeometry("morpho");
      const bfMat = new THREE.ShaderMaterial({
        vertexShader: butterflySplatVert,
        fragmentShader: butterflySplatFrag,
        uniforms: {
          uTime: { value: this.elapsed },
          uCalm: { value: this.calm ? 1 : 0 },
          uPixelRatio: { value: this.dpr },
          uZoom: { value: this.zoom },
          uAppear: { value: 0 },
        },
        transparent: false,
        depthWrite: true,
        depthTest: true,
      });
      this.lilyButterflyMat = bfMat;
      this.lilyButterflyPts = new THREE.Points(bfGeo, bfMat);
      this.lilyButterflyPts.position.copy(this.bfPos);
      this.lilyButterflyPts.scale.setScalar(1.22);
      group.add(this.lilyButterflyPts);

      geometries.push(geometry, bfGeo);
      materials.push(mat, bfMat);
    }

    this.scene.add(group);
    const res: SpecimenResources = { group, geometries, materials };
    this.specimenMap.set(id, res);
    return res;
  }

  private applySpecimenProfile(id: SpecimenId): void {
    const isAscii = this.mode === "ascii";

    if (id === "rose") {
      this.renderPass.enabled = true;
      this.pixelShadowPass.enabled = false;
      this.backdropMesh.visible = true;
      this.bloomPass.strength = isAscii ? 0.50 : 0.62;
      this.bloomPass.radius = isAscii ? 0.42 : 0.48;
      this.bloomPass.threshold = isAscii ? 0.24 : 0.18;
      this.embersMat.uniforms.uTintA.value.setRGB(1.0, 0.44, 0.68);
      this.embersMat.uniforms.uTintB.value.setRGB(1.0, 0.84, 0.92);
    } else if (id === "daisies") {
      this.renderPass.enabled = false;
      this.pixelShadowPass.enabled = true;
      this.pixelShadowPass.uniforms.uBgStyle.value = 1;
      // Default mode ("ascii" state = 1:1 Video 2 native pixel splats; toggled = fine ASCII overlay)
      this.pixelShadowPass.uniforms.uAltMode.value = isAscii ? 0 : 1;
      this.backdropMesh.visible = false;
      this.bloomPass.strength = 0.08;
      this.bloomPass.radius = 0.24;
      this.bloomPass.threshold = 0.84;
      this.embersMat.uniforms.uTintA.value.setRGB(1.0, 0.78, 0.36);
      this.embersMat.uniforms.uTintB.value.setRGB(1.0, 0.95, 0.74);
    } else if (id === "pastel") {
      this.renderPass.enabled = false;
      this.pixelShadowPass.enabled = true;
      this.pixelShadowPass.uniforms.uBgStyle.value = 3;
      this.pixelShadowPass.uniforms.uAltMode.value = isAscii ? 0 : 1;
      this.backdropMesh.visible = false;
      this.bloomPass.strength = 0.14;
      this.bloomPass.radius = 0.28;
      this.bloomPass.threshold = 0.78;
      this.embersMat.uniforms.uTintA.value.setRGB(1.0, 0.82, 0.72);
      this.embersMat.uniforms.uTintB.value.setRGB(1.0, 0.96, 0.88);
    } else {
      this.renderPass.enabled = false;
      this.pixelShadowPass.enabled = true;
      this.pixelShadowPass.uniforms.uBgStyle.value = 2;
      this.pixelShadowPass.uniforms.uAltMode.value = isAscii ? 0 : 1;
      this.backdropMesh.visible = false;
      this.bloomPass.strength = 0.11;
      this.bloomPass.radius = 0.26;
      this.bloomPass.threshold = 0.80;
      this.embersMat.uniforms.uTintA.value.setRGB(0.42, 0.82, 1.0);
      this.embersMat.uniforms.uTintB.value.setRGB(1.0, 0.76, 0.88);
    }
  }

  private resetPastelTrails(): void {
    this.trailBirth.fill(-99);
    this.trailEmitAccum = 0;
    if (this.pastelTrailGeo) {
      const attr = this.pastelTrailGeo.getAttribute("aBirthTime") as THREE.BufferAttribute;
      attr.needsUpdate = true;
    }
  }

  private emitTrailSpark(src: THREE.Vector3): void {
    const i = this.trailCursor;
    this.trailCursor = (this.trailCursor + 1) % this.trailCount;
    const jx = (Math.random() - 0.5) * 0.14;
    const jy = (Math.random() - 0.5) * 0.12;
    const jz = (Math.random() - 0.5) * 0.14;
    this.trailPos[i * 3] = src.x + jx;
    this.trailPos[i * 3 + 1] = src.y + jy;
    this.trailPos[i * 3 + 2] = src.z + jz;
    this.trailBirth[i] = this.elapsed;
    this.trailDrift[i * 3] = (Math.random() - 0.5) * 0.24;
    this.trailDrift[i * 3 + 1] = 0.04 + Math.random() * 0.16;
    this.trailDrift[i * 3 + 2] = (Math.random() - 0.5) * 0.24;
    this.trailSeed[i] = Math.random();
  }

  public setSpecimen(id: SpecimenId): void {
    if (this.activeSpecimen === id) return;
    this.activeSpecimen = id;
    this.ensureSpecimen(id);

    this.specimenMap.forEach((res, key) => {
      res.group.visible = key === id;
    });

    this.assemble = id === "lily" || id === "pastel" ? 0.0 : 1.0;
    this.bloom = id === "rose" ? 0.14 : id === "daisies" ? 0.04 : 1.0;
    this.bloomGoal = 1.0;
    this.shatter = 0;
    this.shatterGoal = 0;
    this.wasShattered = false;
    this.bfPos.set(2.4, 1.85, 1.6);
    this.bfVel.set(0, 0, 0);
    this.bf2Pos.set(-2.4, 1.65, 1.4);
    this.bf2Vel.set(0, 0, 0);
    this.bfAppear = 0.0;
    this.resetPastelTrails();
    this.targetYaw = id === "rose" ? MOTION.DEFAULT_YAW : 0.16;
    this.targetPitch = id === "rose" ? MOTION.DEFAULT_PITCH : 0.20;
    this.targetZoom = MOTION.DEFAULT_ZOOM;
    this.applySpecimenProfile(id);
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    const pw = Math.max(1, Math.floor(w * this.dpr));
    const ph = Math.max(1, Math.floor(h * this.dpr));

    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
    this.bouquetRT.setSize(pw, ph);

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    this.backdropMat.uniforms.uAspect.value = w / h;
    this.pixelShadowPass.uniforms.uResolution.value.set(pw, ph);
    this.pixelShadowPass.uniforms.uCameraNear.value = this.camera.near;
    this.pixelShadowPass.uniforms.uCameraFar.value = this.camera.far;
    this.embersMat.uniforms.uPixelRatio.value = this.dpr;

    for (const m of this.roseMats) m.uniforms.uPixelRatio.value = this.dpr;
    if (this.daisiesMat) this.daisiesMat.uniforms.uPixelRatio.value = this.dpr;
    if (this.lilyMat) this.lilyMat.uniforms.uPixelRatio.value = this.dpr;
    if (this.pastelMat) this.pastelMat.uniforms.uPixelRatio.value = this.dpr;
    if (this.lilyButterflyMat) this.lilyButterflyMat.uniforms.uPixelRatio.value = this.dpr;
    if (this.pastelButterflyMat) this.pastelButterflyMat.uniforms.uPixelRatio.value = this.dpr;
    if (this.pastelBokehMat) this.pastelBokehMat.uniforms.uPixelRatio.value = this.dpr;
    if (this.pastelTrailMat) this.pastelTrailMat.uniforms.uPixelRatio.value = this.dpr;
  }

  public setRenderMode(mode: RenderMode): void {
    this.mode = mode;
    const modeVal = mode === "ascii" ? 0 : 1;
    for (const m of this.roseMats) m.uniforms.uMode.value = modeVal;
    this.applySpecimenProfile(this.activeSpecimen);
  }

  public setMood(mood: LightingMood): void {
    this.duskGoal = mood === "dusk" ? 1 : 0;
  }

  public setShatter(active: boolean): void {
    this.shatterGoal = active ? 1 : 0;
    if (this.activeSpecimen === "rose" || this.activeSpecimen === "daisies") {
      if (active) {
        this.wasShattered = true;
      } else if (this.wasShattered) {
        this.bloom = this.activeSpecimen === "rose" ? 0.16 : 0.08;
        this.bloomGoal = 1.0;
        this.wasShattered = false;
      }
    }
  }

  public setCalmMode(calm: boolean): void {
    this.calm = calm;
    const val = calm ? 1 : 0;
    for (const m of this.roseMats) m.uniforms.uCalm.value = val;
    if (this.daisiesMat) this.daisiesMat.uniforms.uCalm.value = val;
    if (this.lilyMat) this.lilyMat.uniforms.uCalm.value = val;
    if (this.pastelMat) this.pastelMat.uniforms.uCalm.value = val;
    if (this.lilyButterflyMat) this.lilyButterflyMat.uniforms.uCalm.value = val;
    if (this.pastelButterflyMat) this.pastelButterflyMat.uniforms.uCalm.value = val;
    if (this.pastelPetalsMat) this.pastelPetalsMat.uniforms.uCalm.value = val;
    if (this.pastelBokehMat) this.pastelBokehMat.uniforms.uCalm.value = val;
    this.pixelShadowPass.uniforms.uCalm.value = val;
    this.embersMat.uniforms.uCalm.value = val;
  }

  public replayEntrance(): void {
    if (this.activeSpecimen === "pastel" || this.activeSpecimen === "lily") {
      this.assemble = 0.0;
      this.bloom = 1.0;
    } else {
      this.assemble = 1.0;
      this.bloom = this.activeSpecimen === "rose" ? 0.14 : 0.04;
    }
    this.bloomGoal = 1.0;
    this.shatter = 0;
    this.shatterGoal = 0;
    this.wasShattered = false;
    this.bfPos.set(2.4, 1.85, 1.6);
    this.bfVel.set(0, 0, 0);
    this.bf2Pos.set(-2.4, 1.65, 1.4);
    this.bf2Vel.set(0, 0, 0);
    this.bfAppear = 0.0;
    this.resetPastelTrails();
  }

  public setDragging(dragging: boolean): void {
    this.isDragging = dragging;
  }

  public orbitBy(dx: number, dy: number): void {
    this.targetYaw += dx * 0.0072;
    this.targetPitch = Math.max(-0.52, Math.min(0.88, this.targetPitch + dy * 0.0055));
    this.velYaw = dx * 0.0022;
    this.velPitch = dy * 0.0016;
  }

  public zoomBy(deltaY: number): void {
    const step = -deltaY * 0.0011;
    this.targetZoom = Math.max(MOTION.MIN_ZOOM, Math.min(MOTION.MAX_ZOOM, this.targetZoom + step));
  }

  public resetCamera(): void {
    this.targetYaw = this.activeSpecimen === "rose" ? MOTION.DEFAULT_YAW : 0.16;
    this.targetPitch = this.activeSpecimen === "rose" ? MOTION.DEFAULT_PITCH : 0.20;
    this.targetZoom = MOTION.DEFAULT_ZOOM;
    this.velYaw = 0;
    this.velPitch = 0;
    this.shatterGoal = 0;
  }

  public updatePointer(clientX: number, clientY: number, inside: boolean): void {
    this.cursorTargetActive = inside ? 1 : 0;
    if (!inside) return;

    const rect = this.canvas.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.ndc.y = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);

    this.raycaster.setFromCamera(this.ndc, this.camera);
    if (this.raycaster.ray.intersectPlane(this.interactPlane, this.hitPoint)) {
      this.cursorVel.x += (this.hitPoint.x - this.cursorPos.x) * 0.55;
      this.cursorVel.y += (this.hitPoint.y - this.cursorPos.y) * 0.55;
      this.cursorPos.copy(this.hitPoint);
    }
  }

  public triggerPulse(clientX: number, clientY: number): void {
    this.updatePointer(clientX, clientY, true);
    this.pulseOrigin.copy(this.cursorPos);
    this.pulseAge = 0;
  }

  private tick = (now: number): void => {
    if (this.disposed) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += this.calm ? dt * 0.25 : dt;

    // Staggered ~5.1s entrance for Lily Bouquet & Pastel Bouquet (calm mode keeps soft fade-in, zero swirl)
    if (this.activeSpecimen === "lily" || this.activeSpecimen === "pastel") {
      this.assemble = Math.min(1, this.assemble + dt * 0.195);
    } else {
      this.assemble = Math.min(1, this.assemble + dt * 1.0);
    }

    // Organic Bud -> Bloom opening for Glass Rose (Video 3) & Dusk Daisies (Video 2)
    if (this.activeSpecimen === "rose" || this.activeSpecimen === "daisies") {
      this.bloom += (this.bloomGoal - this.bloom) * Math.min(1, dt * 0.72);
    }

    if (!this.isDragging && !this.calm) {
      this.targetYaw += dt * 0.14 + this.velYaw;
      this.targetPitch = Math.max(-0.52, Math.min(0.88, this.targetPitch + this.velPitch));
      this.velYaw *= 0.92;
      this.velPitch *= 0.92;
    }

    this.yaw += (this.targetYaw - this.yaw) * Math.min(1, dt * 7.5);
    this.pitch += (this.targetPitch - this.pitch) * Math.min(1, dt * 7.5);
    this.zoom += (this.targetZoom - this.zoom) * Math.min(1, dt * 8.0);

    if (Math.abs(this.zoom - this.lastReportedZoom) > 0.01) {
      this.lastReportedZoom = this.zoom;
      this.callbacks.onZoomChange?.(this.zoom);
    }

    const portraitSlope = this.activeSpecimen === "pastel" ? 2.18 : 1.15;
    const portraitBoost =
      this.camera.aspect < 0.85 ? 1.0 + (0.85 - this.camera.aspect) * portraitSlope : 1.0;
    const baseDist =
      this.activeSpecimen === "pastel" ? 7.20 : this.activeSpecimen === "rose" ? 5.65 : 5.75;
    const distance = (baseDist * portraitBoost) / this.zoom;
    const cp = Math.cos(this.pitch);
    const targetY =
      this.activeSpecimen === "pastel"
        ? this.camera.aspect < 0.85
          ? -0.10
          : -0.10
        : this.camera.aspect < 0.85
          ? -0.24
          : -0.16;
    this.camera.position.set(
      Math.sin(this.yaw) * cp * distance,
      Math.sin(this.pitch) * distance + targetY + 0.12,
      Math.cos(this.yaw) * cp * distance
    );
    this.camera.lookAt(0, targetY, 0);

    const effectiveShatterGoal = this.calm ? 0 : this.shatterGoal;
    const shatterRate = effectiveShatterGoal > this.shatter ? 4.2 : 2.9;
    this.shatter += (effectiveShatterGoal - this.shatter) * Math.min(1, dt * shatterRate);
    this.dusk += (this.duskGoal - this.dusk) * Math.min(1, dt * 3.8);
    this.cursorActive += (this.cursorTargetActive - this.cursorActive) * Math.min(1, dt * 8.0);
    this.cursorVel.multiplyScalar(0.88);

    if (this.pulseAge >= 0) {
      this.pulseAge += dt;
      if (this.pulseAge > 1.45) this.pulseAge = -1;
    }

    this.backdropMat.uniforms.uDusk.value = this.dusk;
    this.embersMat.uniforms.uTime.value = this.elapsed;
    this.embersMat.uniforms.uDusk.value = this.dusk;
    this.embersMat.uniforms.uCursorPos.value.copy(this.cursorPos);
    this.embersMat.uniforms.uCursorActive.value = this.cursorActive;

    if (this.activeSpecimen === "rose") {
      for (const mat of this.roseMats) {
        mat.uniforms.uTime.value = this.elapsed;
        mat.uniforms.uBloom.value = this.bloom;
        mat.uniforms.uShatter.value = this.shatter;
        mat.uniforms.uDusk.value = this.dusk;
        mat.uniforms.uZoom.value = this.zoom;
        mat.uniforms.uCursorPos.value.copy(this.cursorPos);
        mat.uniforms.uCursorVel.value.copy(this.cursorVel);
        mat.uniforms.uCursorActive.value = this.cursorActive;
        mat.uniforms.uPulseOrigin.value.copy(this.pulseOrigin);
        mat.uniforms.uPulseAge.value = this.pulseAge;
      }
      this.composer.render();
    } else {
      const mat =
        this.activeSpecimen === "daisies"
          ? this.daisiesMat
          : this.activeSpecimen === "pastel"
            ? this.pastelMat
            : this.lilyMat;
      if (mat) {
        mat.uniforms.uTime.value = this.elapsed;
        mat.uniforms.uBloom.value = this.bloom;
        mat.uniforms.uAssemble.value = this.assemble;
        mat.uniforms.uShatter.value = this.shatter;
        mat.uniforms.uDusk.value = this.dusk;
        mat.uniforms.uZoom.value = this.zoom;
        mat.uniforms.uCursorPos.value.copy(this.cursorPos);
        mat.uniforms.uCursorVel.value.copy(this.cursorVel);
        mat.uniforms.uCursorActive.value = this.cursorActive;
        mat.uniforms.uPulseOrigin.value.copy(this.pulseOrigin);
        mat.uniforms.uPulseAge.value = this.pulseAge;
      }

      const activeBfMat =
        this.activeSpecimen === "pastel"
          ? this.pastelButterflyMat
          : this.activeSpecimen === "lily"
            ? this.lilyButterflyMat
            : null;
      const activeBfPts =
        this.activeSpecimen === "pastel"
          ? this.pastelButterflyPts
          : this.activeSpecimen === "lily"
            ? this.lilyButterflyPts
            : null;

      if ((this.activeSpecimen === "lily" || this.activeSpecimen === "pastel") && mat) {
        const isPastel = this.activeSpecimen === "pastel";
        const t = this.elapsed;
        let goalX = isPastel ? Math.cos(t * 0.56) * 1.82 : Math.cos(t * 0.65) * 1.15;
        let goalY = isPastel ? 1.18 + Math.sin(t * 1.12) * 0.34 : 1.06 + Math.sin(t * 1.3) * 0.24;
        let goalZ = isPastel ? Math.sin(t * 0.56) * 1.05 + 0.56 : Math.sin(t * 0.65) * 0.92 + 0.24;

        if (this.cursorTargetActive > 0.5 && !this.calm) {
          const clampX = isPastel ? 2.1 : 1.6;
          const clampY = isPastel ? 2.05 : 1.58;
          goalX = Math.max(-clampX, Math.min(clampX, this.cursorPos.x * 0.92));
          goalY = Math.max(-0.5, Math.min(clampY, this.cursorPos.y * 0.92 + 0.12));
          goalZ = 1.06 + Math.sin(t * 1.7) * 0.14;
        }

        const bfTargetAppear = this.assemble >= 0.72 ? 1.0 : 0.0;
        this.bfAppear += (bfTargetAppear - this.bfAppear) * Math.min(1, dt * 2.6);

        if (this.assemble >= 0.68) {
          this.bfVel.x += (goalX - this.bfPos.x) * dt * 4.2;
          this.bfVel.y += (goalY - this.bfPos.y) * dt * 4.2;
          this.bfVel.z += (goalZ - this.bfPos.z) * dt * 4.2;
          this.bfVel.multiplyScalar(0.88);
          this.bfPos.addScaledVector(this.bfVel, dt * 2.2);
        } else {
          this.bfPos.set(2.4, 1.85, 1.6);
          this.bfVel.set(0, 0, 0);
        }

        if (isPastel && this.pastelCompanionPts) {
          if (this.assemble >= 0.70) {
            const goal2X = -Math.cos(t * 0.46 + 0.9) * 1.84;
            const goal2Y = 0.94 + Math.sin(t * 0.92 + 0.4) * 0.36;
            const goal2Z = Math.sin(t * 0.46 + 0.9) * 0.96 + 0.50;
            this.bf2Vel.x += (goal2X - this.bf2Pos.x) * dt * 3.8;
            this.bf2Vel.y += (goal2Y - this.bf2Pos.y) * dt * 3.8;
            this.bf2Vel.z += (goal2Z - this.bf2Pos.z) * dt * 3.8;
            this.bf2Vel.multiplyScalar(0.88);
            this.bf2Pos.addScaledVector(this.bf2Vel, dt * 2.1);
          } else {
            this.bf2Pos.set(-2.4, 1.65, 1.4);
            this.bf2Vel.set(0, 0, 0);
          }
          this.pastelCompanionPts.position.copy(this.bf2Pos);
          if (this.bf2Vel.length() > 0.02) {
            this.pastelCompanionPts.rotation.y = Math.atan2(this.bf2Vel.x, this.bf2Vel.z);
            this.pastelCompanionPts.rotation.x = Math.max(-0.35, Math.min(0.65, -this.bf2Vel.y * 0.28 + 0.28));
            this.pastelCompanionPts.rotation.z = Math.max(-0.35, Math.min(0.35, -this.bf2Vel.x * 0.12));
          }
        }

        if (activeBfPts && activeBfMat) {
          activeBfPts.position.copy(this.bfPos);
          const speed = this.bfVel.length();
          if (speed > 0.02) {
            activeBfPts.rotation.y = Math.atan2(this.bfVel.x, this.bfVel.z);
            activeBfPts.rotation.x = Math.max(
              -0.35,
              Math.min(0.65, -this.bfVel.y * 0.28 + (isPastel ? 0.28 : 0.0))
            );
            activeBfPts.rotation.z = Math.max(-0.35, Math.min(0.35, -this.bfVel.x * 0.12));
          }
          activeBfMat.uniforms.uTime.value = this.elapsed;
          activeBfMat.uniforms.uZoom.value = this.zoom;
          activeBfMat.uniforms.uAppear.value = this.bfAppear;
        }

        mat.uniforms.uButterflyPos.value.copy(this.bfPos);
        mat.uniforms.uButterflyActive.value = this.bfAppear;

        if (isPastel) {
          if (this.pastelPetalsMat) {
            this.pastelPetalsMat.uniforms.uTime.value = this.elapsed;
            this.pastelPetalsMat.uniforms.uDusk.value = this.dusk;
            this.pastelPetalsMat.uniforms.uCursorPos.value.copy(this.cursorPos);
            this.pastelPetalsMat.uniforms.uCursorVel.value.copy(this.cursorVel);
            this.pastelPetalsMat.uniforms.uCursorActive.value = this.cursorActive;
          }
          if (this.pastelBokehMat) {
            this.pastelBokehMat.uniforms.uTime.value = this.elapsed;
            this.pastelBokehMat.uniforms.uDusk.value = this.dusk;
            this.pastelBokehMat.uniforms.uZoom.value = this.zoom;
            this.pastelBokehMat.uniforms.uCursorPos.value.copy(this.cursorPos);
            this.pastelBokehMat.uniforms.uCursorActive.value = this.cursorActive;
            this.pastelBokehMat.uniforms.uPulseOrigin.value.copy(this.pulseOrigin);
            this.pastelBokehMat.uniforms.uPulseAge.value = this.pulseAge;
          }
          if (this.pastelTrailMat && this.pastelTrailGeo) {
            this.pastelTrailMat.uniforms.uTime.value = this.elapsed;
            this.pastelTrailMat.uniforms.uDusk.value = this.dusk;
            this.pastelTrailMat.uniforms.uZoom.value = this.zoom;
            if (this.assemble >= 0.72) {
              this.trailEmitAccum += dt;
              if (this.trailEmitAccum >= 0.035) {
                this.trailEmitAccum = 0;
                this.emitTrailSpark(this.bfPos);
                if (this.pastelCompanionPts) this.emitTrailSpark(this.bf2Pos);
                (this.pastelTrailGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
                (this.pastelTrailGeo.getAttribute("aBirthTime") as THREE.BufferAttribute).needsUpdate = true;
                (this.pastelTrailGeo.getAttribute("aDrift") as THREE.BufferAttribute).needsUpdate = true;
                (this.pastelTrailGeo.getAttribute("aSeed") as THREE.BufferAttribute).needsUpdate = true;
              }
            }
          }
        }
      }

      // Render Engine B solid Z-buffered pixel splats + depth buffer to offscreen target
      this.renderer.setRenderTarget(this.bouquetRT);
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);

      // Run screen-space raymarched self-shadow + bloom + output
      this.pixelShadowPass.uniforms.tColor.value = this.bouquetRT.texture;
      this.pixelShadowPass.uniforms.tDepth.value = this.bouquetDepthTex;
      this.pixelShadowPass.uniforms.uDusk.value = this.dusk;
      this.pixelShadowPass.uniforms.uTime.value = this.elapsed;
      this.composer.render();
    }

    this.rafId = requestAnimationFrame(this.tick);
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.specimenMap.forEach((res) => {
      for (const g of res.geometries) g.dispose();
      for (const m of res.materials) m.dispose();
    });
    this.specimenMap.clear();

    this.bouquetRT.dispose();
    this.bouquetDepthTex.dispose();
    this.backdropGeo.dispose();
    this.backdropMat.dispose();
    this.embersGeo.dispose();
    this.embersMat.dispose();
    this.glyphTexture.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
