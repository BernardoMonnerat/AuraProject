"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import "./glaze-motion-landing.css";

/**
 * Abertura do Aura Studio com um chaveiro em 3D (física de verdade) e uma linha do tempo cujos clipes "voam" para dentro
 * de uma frase quando a pessoa rola a página.
 *
 * Base: "glaze-motion-landing" do 21st.dev. O que mudou para a Aura:
 * - Os pingentes do chaveiro são plaquinhas com os símbolos das IAs que trabalham no Studio (public/providers/studio,
 *   ícones MIT do @lobehub/icons). As marcas são das empresas; servem só para identificar cada IA.
 * - Sem o cabeçalho e a tela de carregamento próprios (o site já tem os dele), sem a faixa de marcas inventadas
 *   (no lugar, as IAs de verdade) e sem vídeo nem fonte de outros sites (a CSP do site bloqueia e não sabemos a licença).
 * - three e a física (Rapier) só são baixados no navegador, depois que a página aparece: o texto continua no HTML.
 * - Com "reduzir movimento", o chaveiro fica parado e os clipes não voam.
 */

export type ChaveiroIa = { nome: string; logo: string };

export interface GlazeLandingProps {
  /** Conteúdo do topo (trilha, título, texto e botões), já pronto, por cima do chaveiro. */
  topo: React.ReactNode;
  /** IAs dos pingentes (até 5) e da faixa. */
  ias: ChaveiroIa[];
  faixa: string;
  chaveiro: string;
  /** Frase com 6 pedaços; os 5 clipes entram entre eles. */
  frase: string[];
  /** 5 imagens dos clipes da linha do tempo. */
  clipes: string[];
  pausar: string;
  continuar: string;
  ilustrativa: string;
}

function buildSquirclePath(): string {
  const n = 4.2;
  const steps = 160;
  const exp = 2 / n;
  let d = "";
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const x = 0.5 + 0.5 * Math.sign(c) * Math.pow(Math.abs(c), exp);
    const y = 0.5 + 0.5 * Math.sign(s) * Math.pow(Math.abs(s), exp);
    d += (i === 0 ? "M" : "L") + x.toFixed(5) + " " + y.toFixed(5);
  }
  return d + "Z";
}

function carregarImagem(src: string) {
  return new Promise<HTMLImageElement>((ok, erro) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = erro;
    img.src = src;
  });
}

export function GlazeLanding({ topo, ias, faixa, chaveiro, frase, clipes, pausar, continuar, ilustrativa }: GlazeLandingProps) {
  const [isPaused, setIsPaused] = useState(false);

  const heroRef = useRef<HTMLElement | null>(null);
  const heroCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const marqueeRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const timelineSectionRef = useRef<HTMLElement | null>(null);
  const timelineBoxRef = useRef<HTMLDivElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const playheadPillRef = useRef<HTMLDivElement | null>(null);
  const statementHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const blockRefs = useRef<(HTMLDivElement | null)[]>([]);
  const innerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sentenceSlotRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const isPlayingRef = useRef(true);
  const squirclePath = useMemo(() => buildSquirclePath(), []);
  const logos = useMemo(() => ias.slice(0, 5).map((i) => i.logo).join("|"), [ias]);

  // Chaveiro em 3D com física (three + Rapier), carregados só no navegador.
  useEffect(() => {
    const heroEl = heroRef.current;
    const canvas = heroCanvasRef.current;
    if (!heroEl || !canvas) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let disposed = false;
    let limpar: (() => void) | null = null;

    (async () => {
      const [THREE, { RoomEnvironment }, { RoundedBoxGeometry }, rapierMod, imagens] = await Promise.all([
        import("three"),
        import("three/examples/jsm/environments/RoomEnvironment.js"),
        import("three/examples/jsm/geometries/RoundedBoxGeometry.js"),
        import("@dimforge/rapier3d-compat"),
        Promise.all(logos.split("|").map((l) => carregarImagem(l).catch(() => null))),
      ]);
      const RAPIER = rapierMod.default;
      await RAPIER.init();
      if (disposed) return;

      let rafId = 0;
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0x000000, 0);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 1.05;
      pmrem.dispose();

      const rimLight = new THREE.DirectionalLight(0xffffff, 1.6);
      rimLight.position.set(-29, -14.8, -35);
      rimLight.target.position.set(0, 2.2, 0);
      scene.add(rimLight, rimLight.target);
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.1);
      keyLight.position.set(6, 10, 12);
      scene.add(keyLight);

      const cameraRig = new THREE.Group();
      cameraRig.position.set(0, reducedMotion ? 0 : -4, 10);
      scene.add(cameraRig);
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500);
      cameraRig.add(camera);

      const updateHeroSize = () => {
        const w = heroEl.clientWidth || window.innerWidth;
        const h = heroEl.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        if (camera.aspect >= 0.9) camera.position.set(0, 1.3, -4.4);
        else camera.position.set(0, -0.2, 1.4);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      };
      updateHeroSize();
      window.addEventListener("resize", updateHeroSize);

      const geometrias: { dispose(): void }[] = [];
      const materiais: { dispose(): void }[] = [];
      const texturas: { dispose(): void }[] = [];

      const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
      const G_NONE = 1 << 0;
      const G_TAGS = 1 << 1;
      const G_CHAIN = 1 << 2;
      const makeGroups = (mem: number, filt: number) => ((mem << 16) | filt) >>> 0;

      const steelRingMat = new THREE.MeshStandardMaterial({ color: 0xcfd3da, metalness: 1, roughness: 0.18 });
      const steelLinkMat = new THREE.MeshStandardMaterial({ color: 0xa9afba, metalness: 1, roughness: 0.2 });
      materiais.push(steelRingMat, steelLinkMat);

      const startRingGeo = new THREE.TorusGeometry(0.12, 0.0144, 16, 32);
      startRingGeo.rotateY(Math.PI / 2);
      const endRingGeo = new THREE.TorusGeometry(0.08, 0.0096, 16, 32);
      endRingGeo.rotateY(Math.PI / 2);
      const steelLinkGeo = new THREE.TorusGeometry(0.062, 0.02, 12, 24);
      steelLinkGeo.scale(1, 1.5, 1);
      const hangingLoopGeo = new THREE.TorusGeometry(0.075, 0.0225, 16, 32);
      hangingLoopGeo.rotateY(Math.PI / 2);
      const mainRingGeo = new THREE.TorusGeometry(0.5, 0.04, 24, 64);
      geometrias.push(startRingGeo, endRingGeo, steelLinkGeo, hangingLoopGeo, mainRingGeo);

      const mainRingMesh = new THREE.Mesh(mainRingGeo, steelRingMat);
      mainRingMesh.position.set(0, 3.2, 0);
      scene.add(mainRingMesh);

      // Plaquinha de acrílico branco com o símbolo da IA dos dois lados.
      const TAG = 0.62;
      const ESPESSURA = 0.1;
      const corpoGeo = new RoundedBoxGeometry(TAG, TAG, ESPESSURA, 5, 0.12);
      const decalGeo = new THREE.PlaneGeometry(TAG * 0.62, TAG * 0.62);
      const corpoMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.14,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        iridescence: 0.35,
        iridescenceIOR: 1.6,
        iridescenceThicknessRange: [200, 700],
      });
      geometrias.push(corpoGeo, decalGeo);
      materiais.push(corpoMat);

      const texturaDoLogo = (img: HTMLImageElement | null) => {
        const c = document.createElement("canvas");
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext("2d")!;
        if (img) ctx.drawImage(img, 0, 0, 512, 512);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        texturas.push(tex);
        return tex;
      };

      const criarPlaquinha = (img: HTMLImageElement | null) => {
        const group = new THREE.Group();
        group.add(new THREE.Mesh(corpoGeo, corpoMat));
        const decalMat = new THREE.MeshPhysicalMaterial({ map: texturaDoLogo(img), transparent: true, roughness: 0.2, clearcoat: 1, depthWrite: false });
        materiais.push(decalMat);
        const frente = new THREE.Mesh(decalGeo, decalMat);
        frente.position.z = ESPESSURA / 2 + 0.002;
        const verso = new THREE.Mesh(decalGeo, decalMat);
        verso.position.z = -ESPESSURA / 2 - 0.002;
        verso.rotation.y = Math.PI;
        const loop = new THREE.Mesh(hangingLoopGeo, steelRingMat);
        loop.position.set(0, TAG / 2 + 0.07, 0);
        group.add(frente, verso, loop);
        return group;
      };

      const BASE = [
        { theta: -50, phi: -64, z: -0.2, links: 8 },
        { theta: -18, phi: -16, z: 0.4, links: 11 },
        { theta: 14, phi: 10, z: 0.8, links: 9 },
        { theta: 40, phi: 46, z: 0.15, links: 12 },
        { theta: 84, phi: 88, z: -0.25, links: 9 },
      ];
      const charmSpecs = imagens.slice(0, 5).map((img, i) => ({ ...BASE[i], linkLen: 0.06, offset: TAG / 2 + 0.12, mesh: criarPlaquinha(img) }));

      const allBodies: InstanceType<typeof RAPIER.RigidBody>[] = [];
      type Corpo = InstanceType<typeof RAPIER.RigidBody>;
      type Corrente = {
        startRingBody: Corpo;
        startRingMesh: InstanceType<typeof THREE.Mesh>;
        linkBodies: Corpo[];
        smoothedDirs: InstanceType<typeof THREE.Vector3>[];
        instMesh: InstanceType<typeof THREE.InstancedMesh>;
        endRingBody: Corpo;
        endRingMesh: InstanceType<typeof THREE.Mesh>;
        charmBody: Corpo;
        charmMesh: InstanceType<typeof THREE.Group>;
      };
      const chains: Corrente[] = [];

      const createDynamicBody = (x: number, y: number, z: number) => {
        const b = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(2.3).setAngularDamping(2.9).setCanSleep(true));
        if (!reducedMotion) b.setGravityScale(-0.25, true);
        allBodies.push(b);
        return b;
      };

      for (const spec of charmSpecs) {
        const thetaRad = ((spec.theta - 90) * Math.PI) / 180;
        const bx = 0.5 * Math.cos(thetaRad);
        const by = 3.2 + 0.5 * Math.sin(thetaRad);
        const bz = 0;
        const anchorBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(bx, by, bz));

        const startRingBody = createDynamicBody(bx, by, bz);
        world.createCollider(RAPIER.ColliderDesc.cuboid(0.12 * 0.12, 0.12, 0.12).setDensity(5).setCollisionGroups(makeGroups(G_CHAIN, G_TAGS | G_CHAIN)), startRingBody);
        const startRingMesh = new THREE.Mesh(startRingGeo, steelRingMat);
        scene.add(startRingMesh);
        world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }), anchorBody, startRingBody, true);

        const linkBodies: Corpo[] = [];
        const smoothedDirs: InstanceType<typeof THREE.Vector3>[] = [];
        for (let i = 0; i < spec.links; i++) {
          const lb = createDynamicBody(bx, by - 0.12 - i * spec.linkLen, bz);
          world.createCollider(RAPIER.ColliderDesc.ball(0.1).setDensity(1).setCollisionGroups(makeGroups(G_CHAIN, G_NONE)), lb);
          linkBodies.push(lb);
          smoothedDirs.push(new THREE.Vector3(0, -1, 0));
          if (i === 0) world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: -0.12, z: 0 }, { x: 0, y: 0, z: 0 }), startRingBody, lb, true);
          else world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: -spec.linkLen, z: 0 }, { x: 0, y: 0, z: 0 }), linkBodies[i - 1], lb, true);
        }
        const instMesh = new THREE.InstancedMesh(steelLinkGeo, steelLinkMat, spec.links);
        instMesh.frustumCulled = false;
        scene.add(instMesh);

        const endRingY = by - 0.12 - spec.links * spec.linkLen - 0.08;
        const endRingBody = createDynamicBody(bx, endRingY, bz);
        world.createCollider(RAPIER.ColliderDesc.cuboid(0.08 * 0.12, 0.08, 0.08).setDensity(5).setCollisionGroups(makeGroups(G_CHAIN, G_TAGS | G_CHAIN)), endRingBody);
        const endRingMesh = new THREE.Mesh(endRingGeo, steelRingMat);
        scene.add(endRingMesh);
        world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: -0.08, z: 0 }, { x: 0, y: 0, z: 0 }), linkBodies[linkBodies.length - 1], endRingBody, true);

        const charmBody = createDynamicBody(bx, endRingY - spec.offset, spec.z);
        world.createCollider(RAPIER.ColliderDesc.cuboid(TAG / 2, TAG / 2, ESPESSURA / 2).setDensity(1.4).setCollisionGroups(makeGroups(G_TAGS, G_TAGS)), charmBody);
        scene.add(spec.mesh);
        world.createImpulseJoint(
          RAPIER.JointData.fixed({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: spec.offset, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }),
          endRingBody,
          charmBody,
          true,
        );
        const phiRad = ((spec.phi - 90) * Math.PI) / 180;
        charmBody.addForce({ x: 0.7 * Math.cos(phiRad), y: 0.7 * Math.sin(phiRad), z: spec.z }, true);

        chains.push({ startRingBody, startRingMesh, linkBodies, smoothedDirs, instMesh, endRingBody, endRingMesh, charmBody, charmMesh: spec.mesh });
      }

      const _vZ = new THREE.Vector3();
      const _q = new THREE.Quaternion();
      const _rotY = new THREE.Quaternion();
      const _worldY = new THREE.Vector3(0, 1, 0);
      const _idQuat = new THREE.Quaternion();
      const _pA = new THREE.Vector3();
      const _pB = new THREE.Vector3();
      const _dir = new THREE.Vector3();
      const _up = new THREE.Vector3(0, 1, 0);
      const _linkQuat = new THREE.Quaternion();
      const _twistQuat = new THREE.Quaternion();
      const _scaleOne = new THREE.Vector3(1, 1, 1);
      const _mat4 = new THREE.Matrix4();
      const _raycaster = new THREE.Raycaster();
      const _ndc = new THREE.Vector2();
      const _planeZ0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
      const _hitP = new THREE.Vector3();
      const YAW_15 = THREE.MathUtils.degToRad(15);
      // As plaquinhas giram mais que os pingentes do original, para os símbolos aparecerem de frente e de verso.
      const YAW_TAG = THREE.MathUtils.degToRad(35);

      const clampBodyYaw = (body: Corpo, limit: number) => {
        const r = body.rotation();
        _q.set(r.x, r.y, r.z, r.w);
        _vZ.set(0, 0, 1).applyQuaternion(_q);
        const yaw = Math.atan2(_vZ.x, _vZ.z);
        if (Math.abs(yaw) > limit) {
          const clamped = THREE.MathUtils.clamp(yaw, -limit, limit);
          _rotY.setFromAxisAngle(_worldY, clamped - yaw);
          _q.premultiply(_rotY);
          body.setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }, false);
          const av = body.angvel();
          body.setAngvel({ x: av.x, y: 0, z: av.z }, false);
        }
      };

      const syncVisuals = (dt: number) => {
        for (const ch of chains) {
          clampBodyYaw(ch.startRingBody, YAW_15);
          clampBodyYaw(ch.endRingBody, YAW_TAG);
          clampBodyYaw(ch.charmBody, YAW_TAG);
          if (!ch.charmBody.isSleeping()) {
            const cr = ch.charmBody.rotation();
            _q.set(cr.x, cr.y, cr.z, cr.w);
            _q.slerp(_idQuat, 0.001);
            ch.charmBody.setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }, false);
          }
          const srP = ch.startRingBody.translation();
          const srR = ch.startRingBody.rotation();
          ch.startRingMesh.position.set(srP.x, srP.y, srP.z);
          ch.startRingMesh.quaternion.set(srR.x, srR.y, srR.z, srR.w);
          const erP = ch.endRingBody.translation();
          const erR = ch.endRingBody.rotation();
          ch.endRingMesh.position.set(erP.x, erP.y, erP.z);
          ch.endRingMesh.quaternion.set(erR.x, erR.y, erR.z, erR.w);
          const cmP = ch.charmBody.translation();
          const cmR = ch.charmBody.rotation();
          ch.charmMesh.position.set(cmP.x, cmP.y, cmP.z);
          ch.charmMesh.quaternion.set(cmR.x, cmR.y, cmR.z, cmR.w);

          const N = ch.linkBodies.length;
          const alpha = Math.min(1, 10 * dt);
          for (let i = 0; i < N; i++) {
            const tA = ch.linkBodies[i].translation();
            _pA.set(tA.x, tA.y, tA.z);
            if (i < N - 1) {
              const tB = ch.linkBodies[i + 1].translation();
              _pB.set(tB.x, tB.y, tB.z);
              _dir.subVectors(_pB, _pA);
            } else {
              const tPrev = ch.linkBodies[i - 1].translation();
              _pB.set(tPrev.x, tPrev.y, tPrev.z);
              _dir.subVectors(_pA, _pB);
            }
            if (_dir.lengthSq() > 1e-8) {
              _dir.normalize();
              ch.smoothedDirs[i].lerp(_dir, alpha).normalize();
            }
            _linkQuat.setFromUnitVectors(_up, ch.smoothedDirs[i]);
            _twistQuat.setFromAxisAngle(_up, THREE.MathUtils.degToRad(i * 16 + (i % 2) * 90));
            _linkQuat.multiply(_twistQuat);
            _mat4.compose(_pA, _linkQuat, _scaleOne);
            ch.instMesh.setMatrixAt(i, _mat4);
          }
          ch.instMesh.instanceMatrix.needsUpdate = true;
        }
      };

      let gravityLockedToOne = false;
      const setAllGravityScale = (g: number) => {
        if (gravityLockedToOne) return;
        if (g >= 1) gravityLockedToOne = true;
        for (const b of allBodies) b.setGravityScale(g, true);
      };

      let physicsTimeline: gsap.core.Timeline | null = null;
      let heroObserver: IntersectionObserver | null = null;
      let onPointerMove: ((e: PointerEvent) => void) | null = null;

      limpar = () => {
        cancelAnimationFrame(rafId);
        physicsTimeline?.kill();
        window.removeEventListener("resize", updateHeroSize);
        if (onPointerMove) window.removeEventListener("pointermove", onPointerMove);
        heroObserver?.disconnect();
        geometrias.forEach((g) => g.dispose());
        materiais.forEach((m) => m.dispose());
        texturas.forEach((t) => t.dispose());
        envRT.dispose();
        renderer.dispose();
        world.free();
      };

      if (reducedMotion) {
        for (let s = 0; s < 240; s++) {
          world.step();
          syncVisuals(1 / 60);
        }
        renderer.render(scene, camera);
        canvas.classList.add("is-ready");
        return;
      }

      world.step();
      syncVisuals(1 / 60);
      renderer.render(scene, camera);
      canvas.classList.add("is-ready");

      // Entrada: a câmera sobe e o chaveiro "cai" no lugar com um balanço.
      const dummy = { progress: 0 };
      physicsTimeline = gsap.timeline({ defaults: { duration: 1.5, ease: "elastic.out(1,1)" }, delay: 0.3 });
      physicsTimeline.to(cameraRig.position, { y: 0 }, 0);
      physicsTimeline.to(dummy, { progress: 1, ease: "none", onUpdate: () => setAllGravityScale(dummy.progress >= 1 ? 1 : -0.25), onComplete: () => setAllGravityScale(1) }, 0);

      let pointerInside = false;
      onPointerMove = (e: PointerEvent) => {
        const rect = canvas.getBoundingClientRect();
        if (e.clientY >= rect.top && e.clientY <= rect.bottom && rect.height > 0 && rect.width > 0) {
          pointerInside = true;
          _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        } else pointerInside = false;
      };
      window.addEventListener("pointermove", onPointerMove, { passive: true });

      const applyMousePush = (dt: number) => {
        if (!pointerInside || dt > 0.1) return;
        camera.updateMatrixWorld();
        _raycaster.setFromCamera(_ndc, camera);
        if (!_raycaster.ray.intersectPlane(_planeZ0, _hitP)) return;
        for (const ch of chains) {
          const p = ch.charmBody.translation();
          const dx = p.x - _hitP.x;
          const dy = p.y - _hitP.y;
          const dz = p.z - _hitP.z;
          const d = Math.hypot(dx, dy, dz);
          if (d > 0 && d < 2) {
            const factor = (4.4 * Math.pow(1 - d / 2, 2) * dt) / d;
            ch.charmBody.applyImpulse({ x: dx * factor, y: dy * factor, z: dz * factor }, true);
          }
        }
      };

      let heroVisible = true;

      let lastTime = performance.now();
      let accumulator = 0;
      const FIXED_DT = 1 / 60;
      const animateHero = (now: number) => {
        if (disposed) return;
        if (!heroVisible) return; // fora da tela o laço para; o observador abaixo religa
        rafId = requestAnimationFrame(animateHero);
        const dt = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;
        accumulator += dt;
        while (accumulator >= FIXED_DT) {
          applyMousePush(FIXED_DT);
          world.step();
          accumulator -= FIXED_DT;
        }
        syncVisuals(dt || FIXED_DT);
        renderer.render(scene, camera);
      };
      rafId = requestAnimationFrame(animateHero);
      heroObserver = new IntersectionObserver((entries) => {
        const agora = entries[0]?.isIntersecting ?? true;
        if (agora === heroVisible) return;
        heroVisible = agora;
        cancelAnimationFrame(rafId);
        if (!agora) return;
        lastTime = performance.now();
        rafId = requestAnimationFrame(animateHero);
      });
      heroObserver.observe(heroEl);
    })().catch(() => {
      // Sem WebGL (ou sem WebAssembly), a abertura fica só com o texto.
    });

    return () => {
      disposed = true;
      limpar?.();
    };
  }, [logos]);

  // Faixa das IAs andando sozinha (acelera um pouco quando a pessoa rola).
  useEffect(() => {
    const marquee = marqueeRef.current;
    const track = trackRef.current;
    const list = listRef.current;
    if (!marquee || !track || !list) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = true;
    const obs = new IntersectionObserver((entries) => (visible = entries[0]?.isIntersecting ?? true), { threshold: 0 });
    obs.observe(marquee);
    let x = 0;
    let boost = 0;
    let prevScrollY = window.scrollY;
    const onScroll = () => {
      const cur = window.scrollY;
      boost += Math.abs(cur - prevScrollY) * 2.2;
      prevScrollY = cur;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    let rafId = 0;
    let lastT = performance.now();
    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - lastT) / 1000, 0.1);
      lastT = now;
      if (!visible) return;
      const listWidth = list.offsetWidth;
      if (listWidth <= 0) return;
      const speedScale = (window.innerWidth / 1536) * (window.innerWidth <= 820 ? 2.4 : 1);
      x -= (70 + boost) * dt * speedScale;
      if (x <= -listWidth) x += listWidth;
      boost *= Math.pow(0.04, dt);
      track.style.transform = `translate3d(${x}px, 0, 0)`;
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      obs.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Cabeça de leitura andando pela linha do tempo.
  useEffect(() => {
    const playhead = playheadRef.current;
    const playheadPill = playheadPillRef.current;
    let t = 2.4;
    let naTela = true;
    const obs = new IntersectionObserver((e) => (naTela = e[0]?.isIntersecting ?? true));
    if (playhead) obs.observe(playhead);
    const render = () => {
      if (playhead) playhead.style.left = `${8 + 89.6 * (t / 6)}%`;
      const sec = Math.floor(t);
      const cs = Math.floor((t - sec) * 100);
      if (playheadPill) playheadPill.textContent = `00:${String(sec).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
    };
    render();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      isPlayingRef.current = false;
      setIsPaused(true);
      return;
    }
    let rafId = 0;
    let lastT = performance.now();
    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - lastT) / 1000, 0.1);
      lastT = now;
      if (isPlayingRef.current && naTela) {
        t = (t + dt) % 6;
        render();
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      obs.disconnect();
    };
  }, []);

  // Os clipes saem da linha do tempo e entram na frase quando a pessoa rola para baixo (e voltam ao subir).
  useEffect(() => {
    const section = timelineSectionRef.current;
    const timelineBox = timelineBoxRef.current;
    const sentenceEl = statementHeadingRef.current;
    if (!section || !sentenceEl) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let inSentence = false;
    let flightTl: gsap.core.Timeline | null = null;
    let revealTween: gsap.core.Tween | null = null;
    let firstRevealDone = false;

    const getTargetTransform = (i: number) => {
      const s = sentenceSlotRefs.current[i]?.getBoundingClientRect();
      const t = slotRefs.current[i]?.getBoundingClientRect();
      if (!s || !t || t.width === 0) return { x: 0, y: 0, scale: 1 };
      return { scale: s.width / t.width, x: s.left - t.left + (s.width - t.width) / 2, y: s.top - t.top + (s.height - t.height) / 2 };
    };
    const snapToCurrentState = () => {
      flightTl?.kill();
      flightTl = null;
      for (let i = 0; i < 5; i++) {
        const block = blockRefs.current[i];
        if (!block) continue;
        const target = inSentence ? getTargetTransform(i) : { x: 0, y: 0, scale: 1 };
        gsap.set(block, { x: target.x, y: target.y, scale: target.scale, rotation: 0 });
      }
    };
    const flyTo = (targetInSentence: boolean) => {
      if (inSentence === targetInSentence) return;
      inSentence = targetInSentence;
      if (reducedMotion) return snapToCurrentState();
      flightTl?.kill();
      flightTl = gsap.timeline();
      for (let i = 0; i < 5; i++) {
        const block = blockRefs.current[i];
        if (!block) continue;
        const start = inSentence ? i * 0.1 : i * 0.05;
        const target = inSentence ? getTargetTransform(i) : { scale: 1, x: 0, y: 0 };
        const angle = Math.random() * 30 - 15;
        flightTl.to(block, { x: target.x, y: target.y, scale: target.scale, duration: 1.5, ease: "power2.inOut" }, start);
        flightTl.to(block, { rotation: angle, duration: 0.75, ease: "power2.in" }, start);
        flightTl.to(block, { rotation: 0, duration: 0.75, ease: "power2.out" }, start + 0.75);
      }
    };
    if (document.fonts?.ready) document.fonts.ready.then(snapToCurrentState);
    else snapToCurrentState();

    let lastWidth = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth !== lastWidth) {
        lastWidth = window.innerWidth;
        snapToCurrentState();
      }
    };
    window.addEventListener("resize", onResize);

    let sectionOnScreen = false;
    const secObs = new IntersectionObserver((entries) => (sectionOnScreen = entries[0]?.isIntersecting ?? false), { threshold: 0 });
    secObs.observe(section);

    let revealObs: IntersectionObserver | null = null;
    if (!reducedMotion && timelineBox && innerRefs.current[0]) {
      revealObs = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting && !firstRevealDone) {
            firstRevealDone = true;
            revealObs?.disconnect();
            if (!inSentence && innerRefs.current[0]) revealTween = gsap.from(innerRefs.current[0], { y: -300, rotation: 15, duration: 2, ease: "power1.out" });
          }
        },
        { rootMargin: "0px 0px 300px 0px", threshold: 0 },
      );
      revealObs.observe(timelineBox);
    }

    let prevY = window.scrollY;
    const onScroll = () => {
      const curY = window.scrollY;
      const delta = curY - prevY;
      prevY = curY;
      if (!sectionOnScreen || delta === 0) return;
      const r = sentenceEl.getBoundingClientRect();
      if (!(r.top < window.innerHeight && r.bottom > 0)) return;
      if (delta > 0 && !inSentence) flyTo(true);
      else if (delta < 0 && inSentence) flyTo(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      flightTl?.kill();
      revealTween?.kill();
      secObs.disconnect();
      revealObs?.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const togglePause = () => {
    const next = !isPlayingRef.current;
    isPlayingRef.current = next;
    setIsPaused(!next);
  };

  const listaIas = (copia: boolean) =>
    ias.map((ia) => (
      <span key={(copia ? "c-" : "") + ia.nome} className="glaze-ticker-item">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ia.logo} alt="" width={40} height={40} />
        {ia.nome}
      </span>
    ));

  return (
    <div className="glaze-root">
      <svg width="0" height="0" style={{ position: "absolute", pointerEvents: "none" }} aria-hidden="true">
        <defs>
          <clipPath id="glaze-squircle-clip" clipPathUnits="objectBoundingBox">
            <path d={squirclePath} />
          </clipPath>
        </defs>
      </svg>

      <section className="glaze-hero" ref={heroRef}>
        <canvas className="glaze-hero-canvas" ref={heroCanvasRef} role="img" aria-label={chaveiro} />
        <div className="glaze-hero-content">{topo}</div>
      </section>

      <section className="glaze-ticker-section" aria-label={faixa}>
        <p className="glaze-ticker-caption">{faixa}</p>
        <div className="glaze-ticker-marquee" ref={marqueeRef}>
          <div className="glaze-ticker-track" ref={trackRef}>
            <div className="glaze-ticker-list" ref={listRef}>
              {listaIas(false)}
            </div>
            <div className="glaze-ticker-list" aria-hidden="true">
              {listaIas(true)}
            </div>
          </div>
        </div>
      </section>

      <section className="glaze-timeline-section" ref={timelineSectionRef}>
        <div className="glaze-timeline-block">
          <div className="glaze-timeline-box" ref={timelineBoxRef} aria-hidden="true">
            <div className="glaze-timeline-panel" />
            <div className="glaze-ruler">
              {[0, 1, 2, 3, 4, 5, 6].map((sec, idx) => (
                <React.Fragment key={sec}>
                  <span className="glaze-ruler-label">{sec}s</span>
                  {idx < 6 && (
                    <>
                      <i className="glaze-ruler-tick" />
                      <i className="glaze-ruler-tick" />
                    </>
                  )}
                </React.Fragment>
              ))}
            </div>
            <span className="glaze-track-label glaze-label-v1">V1</span>
            <span className="glaze-track-label glaze-label-v2">V2</span>
            <div className="glaze-track-lane glaze-track-v1" />
            <div className="glaze-track-lane glaze-track-v2" />
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className={`glaze-clip-slot glaze-clip-slot-${idx}`} ref={(el) => void (slotRefs.current[idx] = el)}>
                <div className="glaze-clip-block" ref={(el) => void (blockRefs.current[idx] = el)}>
                  <div className="glaze-clip-inner" ref={(el) => void (innerRefs.current[idx] = el)}>
                    <div className={`glaze-tile glaze-tile-${idx}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={clipes[idx]} alt="" draggable={false} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
            <div className="glaze-playhead" ref={playheadRef}>
              <div className="glaze-playhead-pill" ref={playheadPillRef}>
                00:02.40
              </div>
            </div>
          </div>
          <button type="button" className="glaze-pause-btn" aria-label={isPaused ? continuar : pausar} title={isPaused ? continuar : pausar} onClick={togglePause}>
            {isPaused ? (
              <svg viewBox="0 0 11 12" fill="currentColor" aria-hidden="true">
                <path d="M1 0.5L10.5 6L1 11.5V0.5Z" />
              </svg>
            ) : (
              <svg viewBox="0 0 11 12" fill="currentColor" aria-hidden="true">
                <rect x="0" y="0" width="3.5" height="12" rx="1" />
                <rect x="7.5" y="0" width="3.5" height="12" rx="1" />
              </svg>
            )}
          </button>
          <p className="glaze-ilustrativa">{ilustrativa}</p>
        </div>

        <div className="glaze-statement-block">
          <h2 className="glaze-statement-heading" ref={statementHeadingRef}>
            {frase.map((pedaco, i) => (
              <React.Fragment key={i}>
                {pedaco}
                {i < 5 && (
                  <>
                    {" "}
                    <span className="glaze-slot" ref={(el) => void (sentenceSlotRefs.current[i] = el)} />{" "}
                  </>
                )}
              </React.Fragment>
            ))}
          </h2>
        </div>
        <div className="glaze-timeline-spacer" />
      </section>
    </div>
  );
}

export default GlazeLanding;
