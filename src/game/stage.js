/**
 * Three.js scene, orthographic camera and WebGL renderer.
 * The camera always shows VIEW_WIDTH_PIXELS game pixels across; the visible height
 * follows the window's aspect ratio.
 *
 * The scene is drawn into an off-screen picture first, then finished on its way to the screen:
 * bright, colourful things (coins, fire, neon, magic) get a soft glow, each world gets its own
 * colour mood (see GRADES) and the screen edges darken a little (a vignette).
 */
(function (Forest) {
  const { PIXEL_SCALE, VIEW_WIDTH_PIXELS, CAMERA_REST_Y } = Forest.Config;

  const CAMERA_DISTANCE = 20;
  const NEAR_PLANE = 0.1;
  const FAR_PLANE = 100;
  const MAX_PIXEL_RATIO = 3;
  /** The glow is worked out on a small picture: one of its pixels covers this many game pixels. */
  const GLOW_PIXEL_SIZE = 2;

  /**
   * Each world's colour mood. saturation and contrast: 1 leaves the picture as painted. gain tints
   * the bright parts (red, green, blue), lift the dark parts. glow: how strongly bright colours
   * shine, from glowFrom (how bright a colour must be to start shining). vignette: how dark the
   * corners get.
   */
  const DEFAULT_GRADE = {
    saturation: 1.08, contrast: 1.05, gain: [1, 1, 1], lift: [0, 0, 0],
    glow: 0.55, glowFrom: 0.6, vignette: 0.3
  };
  const GRADES = {
    forest: { gain: [1.04, 1.02, 0.94], lift: [0, 0.01, 0.02] },
    dungeon: { gain: [1.06, 0.97, 0.88], lift: [0.02, 0, 0.035], glow: 0.85, vignette: 0.55 },
    treetops: { gain: [1, 1.01, 1.03], glow: 0.35, glowFrom: 0.7, vignette: 0.22 },
    desert: { saturation: 1.1, gain: [1.07, 1, 0.88], glow: 0.4, glowFrom: 0.7 },
    ice: { gain: [0.94, 1, 1.08], lift: [0, 0.01, 0.03], glow: 0.4, glowFrom: 0.7 },
    volcano: { gain: [1.08, 0.96, 0.88], lift: [0.03, 0, 0], glow: 0.95, vignette: 0.5 },
    candy: { saturation: 1.12, gain: [1.03, 0.99, 1.02], glow: 0.45, glowFrom: 0.7 },
    moon: { saturation: 1, gain: [0.96, 0.98, 1.06], lift: [0, 0, 0.02], glow: 0.7, vignette: 0.5 },
    neon: { saturation: 1.15, lift: [0.02, 0, 0.04], glow: 1.05, glowFrom: 0.5, vignette: 0.5 },
    crystal: { gain: [0.96, 1, 1.06], lift: [0.01, 0, 0.03], glow: 0.95, glowFrom: 0.55, vignette: 0.42 },
    clockwork: { gain: [1.06, 1, 0.9], glow: 0.5 },
    atlantis: { gain: [0.88, 1.02, 1.08], lift: [0, 0.02, 0.045], glow: 0.75, vignette: 0.42 },
    fae: { saturation: 1.1, gain: [1.03, 0.98, 1.05], glow: 0.85, glowFrom: 0.55 },
    mechKeep: { gain: [1.04, 0.98, 0.94], glow: 0.8, vignette: 0.5 },
    rift: { gain: [0.98, 0.94, 1.08], lift: [0.02, 0, 0.04], glow: 1.05, glowFrom: 0.5, vignette: 0.55 },
    station: { gain: [0.96, 1, 1.05], glow: 0.75, vignette: 0.45 },
    noir: { saturation: 1, contrast: 1.12, glow: 0.3, vignette: 0.65 },
    mothership: { gain: [0.94, 1.04, 0.98], lift: [0, 0.02, 0.01], glow: 0.85, vignette: 0.5 },
    rainbow: { saturation: 1.05, glow: 0.45, glowFrom: 0.7 },
    rising: { gain: [0.96, 1, 1.04], lift: [0, 0.01, 0.02] },
    kitchen: { gain: [1.05, 1, 0.92], glow: 0.5 },
    concert: { saturation: 1.12, lift: [0.02, 0, 0.03], glow: 1.05, glowFrom: 0.5, vignette: 0.55 }
  };

  const FULLSCREEN_VERTEX = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }`;

  /** Keeps the bright, colourful parts of the picture (whites and greys shine less). */
  const BRIGHT_FRAGMENT = `
    uniform sampler2D picture;
    uniform vec2 tap;
    uniform float glowFrom;
    varying vec2 vUv;
    void main() {
      vec3 color = 0.25 * (
        texture2D(picture, vUv + tap * vec2(-1.0, -1.0)).rgb + texture2D(picture, vUv + tap * vec2(1.0, -1.0)).rgb +
        texture2D(picture, vUv + tap * vec2(-1.0, 1.0)).rgb + texture2D(picture, vUv + tap * vec2(1.0, 1.0)).rgb);
      float peak = max(color.r, max(color.g, color.b));
      float low = min(color.r, min(color.g, color.b));
      float saturation = peak > 0.0 ? (peak - low) / peak : 0.0;
      gl_FragColor = vec4(color * smoothstep(glowFrom, 1.0, peak) * (0.35 + 0.65 * saturation), 1.0);
    }`;

  /** One direction of a soft (gaussian) blur. */
  const BLUR_FRAGMENT = `
    uniform sampler2D picture;
    uniform vec2 stride;
    varying vec2 vUv;
    void main() {
      vec3 sum = texture2D(picture, vUv).rgb * 0.227027;
      sum += (texture2D(picture, vUv + stride * 1.3846).rgb + texture2D(picture, vUv - stride * 1.3846).rgb) * 0.316216;
      sum += (texture2D(picture, vUv + stride * 3.2308).rgb + texture2D(picture, vUv - stride * 3.2308).rgb) * 0.070270;
      gl_FragColor = vec4(sum, 1.0);
    }`;

  /** The finished picture: scene + glow, then the colour mood and the vignette. */
  const FINISH_FRAGMENT = `
    uniform sampler2D picture;
    uniform sampler2D glowPicture;
    uniform float glow;
    uniform float saturation;
    uniform float contrast;
    uniform vec3 gain;
    uniform vec3 lift;
    uniform float vignette;
    varying vec2 vUv;
    void main() {
      vec3 color = texture2D(picture, vUv).rgb;
      vec3 shine = texture2D(glowPicture, vUv).rgb * glow;
      // Screen blend: the glow brightens without burning everything to white
      color = 1.0 - (1.0 - color) * (1.0 - shine);
      float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
      color = mix(vec3(luma), color, saturation);
      color = (color - 0.5) * contrast + 0.5;
      color = color * gain + lift * (1.0 - color);
      float distance = length(vUv - 0.5);
      color *= 1.0 - vignette * smoothstep(0.32, 0.78, distance);
      gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
    }`;

  function passMaterial(fragmentShader, uniforms) {
    return new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false
    });
  }

  function renderTarget(filter, depthBuffer) {
    const target = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: filter, magFilter: filter, format: THREE.RGBAFormat, depthBuffer, stencilBuffer: false
    });
    target.texture.generateMipmaps = false;
    // The scene writes screen-ready (sRGB) colours into it, just as it would onto the screen
    target.texture.encoding = THREE.sRGBEncoding;
    return target;
  }

  class Stage {
    /** @param {HTMLElement} container element the canvas is added to */
    constructor(container) {
      this.viewWidthUnits = VIEW_WIDTH_PIXELS * PIXEL_SCALE;
      this.scene = new THREE.Scene();

      this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, NEAR_PLANE, FAR_PLANE);
      this.camera.position.set(0, CAMERA_REST_Y, CAMERA_DISTANCE);
      this.camera.lookAt(0, CAMERA_REST_Y, 0);

      this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      container.appendChild(this.renderer.domElement);

      this.createFinishing();
      this.setGrade('forest');
      this.fitToWindow();
      window.addEventListener('resize', () => this.fitToWindow());
    }

    /** The off-screen pictures and passes that add the glow, colour mood and vignette. */
    createFinishing() {
      this.sceneTarget = renderTarget(THREE.NearestFilter, true);
      this.glowTargets = [renderTarget(THREE.LinearFilter, false), renderTarget(THREE.LinearFilter, false)];

      this.brightPass = passMaterial(BRIGHT_FRAGMENT, {
        picture: { value: this.sceneTarget.texture }, tap: { value: new THREE.Vector2() }, glowFrom: { value: 0.6 }
      });
      this.blurPass = passMaterial(BLUR_FRAGMENT, { picture: { value: null }, stride: { value: new THREE.Vector2() } });
      this.finishPass = passMaterial(FINISH_FRAGMENT, {
        picture: { value: this.sceneTarget.texture },
        glowPicture: { value: this.glowTargets[0].texture },
        glow: { value: 0 },
        saturation: { value: 1 },
        contrast: { value: 1 },
        gain: { value: new THREE.Vector3(1, 1, 1) },
        lift: { value: new THREE.Vector3() },
        vignette: { value: 0 }
      });

      this.passScene = new THREE.Scene();
      this.passCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.passQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.finishPass);
      this.passQuad.frustumCulled = false;
      this.passScene.add(this.passQuad);
    }

    /** Switch to a world's colour mood (see GRADES); unknown worlds get the default. */
    setGrade(worldId) {
      const grade = { ...DEFAULT_GRADE, ...(GRADES[worldId] || {}) };
      const uniforms = this.finishPass.uniforms;
      uniforms.glow.value = grade.glow;
      uniforms.saturation.value = grade.saturation;
      uniforms.contrast.value = grade.contrast;
      uniforms.gain.value.fromArray(grade.gain);
      uniforms.lift.value.fromArray(grade.lift);
      uniforms.vignette.value = grade.vignette;
      this.brightPass.uniforms.glowFrom.value = grade.glowFrom;
    }

    fitToWindow() {
      const aspect = window.innerWidth / window.innerHeight;
      const viewHeightUnits = (VIEW_WIDTH_PIXELS / aspect) * PIXEL_SCALE;
      this.viewHeightUnits = viewHeightUnits;

      this.camera.left = -this.viewWidthUnits / 2;
      this.camera.right = this.viewWidthUnits / 2;
      this.camera.top = viewHeightUnits / 2;
      this.camera.bottom = -viewHeightUnits / 2;
      this.camera.updateProjectionMatrix();

      // Draw at the screen's real pixel density (capped for speed): on a phone a CSS pixel is 2-3
      // screen pixels, and drawing at CSS size then stretching made the picture blocky and uneven
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
      this.renderer.setSize(window.innerWidth, window.innerHeight);

      const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
      this.sceneTarget.setSize(size.x, size.y);
      const glowWidth = Math.max(1, Math.round(VIEW_WIDTH_PIXELS / GLOW_PIXEL_SIZE));
      const glowHeight = Math.max(1, Math.round(glowWidth / aspect));
      this.glowTargets.forEach(target => target.setSize(glowWidth, glowHeight));
      this.glowTexel = new THREE.Vector2(1 / glowWidth, 1 / glowHeight);
      this.brightPass.uniforms.tap.value.copy(this.glowTexel).multiplyScalar(0.25);
    }

    runPass(material, target) {
      this.passQuad.material = material;
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.passScene, this.passCamera);
    }

    render() {
      const renderer = this.renderer;
      renderer.setRenderTarget(this.sceneTarget);
      renderer.render(this.scene, this.camera);

      // Glow: keep the bright colours on the small picture, then blur them twice, wider the second time
      const [glowA, glowB] = this.glowTargets;
      this.runPass(this.brightPass, glowA);
      const blur = this.blurPass.uniforms;
      [1, 2].forEach(spread => {
        blur.picture.value = glowA.texture;
        blur.stride.value.set(this.glowTexel.x * spread, 0);
        this.runPass(this.blurPass, glowB);
        blur.picture.value = glowB.texture;
        blur.stride.value.set(0, this.glowTexel.y * spread);
        this.runPass(this.blurPass, glowA);
      });

      this.runPass(this.finishPass, null);
    }
  }

  Forest.Stage = Stage;
})(window.Forest);
