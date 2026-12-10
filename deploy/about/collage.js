
(() => {
  const url = new URL(location.href);
  if (url.searchParams.has("collage")) {
    url.searchParams.delete("collage");
    history.replaceState(history.state, "", url);
  }

  const configurations = "@@LAYOUT@@";
  const assetBase = "@@ASSET_PREFIX@@";
  const gallery = document.querySelector(".about-panorama");
  const stage = gallery.querySelector(".about-film");
  const narrow = matchMedia("(max-width: 44rem)");
  const touchScreen = matchMedia("(pointer: coarse)");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const viewport = window.visualViewport;
  const isMagnified = () => (viewport?.scale ?? 1) > 1.02;
  let magnified = isMagnified();
  const downloads = new Map();
  const canObserve = typeof IntersectionObserver === "function";
  let approaching = !canObserve;
  let nearby = !canObserve;
  let mounted = null;
  let pending = null;
  let motion = null;
  let canvasPanel = null;
  let canvasUnavailable = false;

  const format = () => narrow.matches ? "phone" : "wide";
  const animationsAllowed = () => !reducedMotion.matches && !navigator.connection?.saveData;
  function syncSize() {
    if (!motion || canvasPanel) return;
    const width = configurations[mounted].width;
    motion.style.transform = `scale(${stage.clientWidth / width})`;
  }

  function loadRows(name) {
    if (!downloads.has(name)) {
      const images = configurations[name].rows.map(row => {
        const image = new Image();
        image.fetchPriority = nearby ? "high" : "low";
        image.src = assetBase + row.file;
        return image;
      });
      const ready = Promise.all(images.map(image => image.decode()));
      downloads.set(name, { images, ready });
    }
    return downloads.get(name);
  }

  function backdropRect(rows) {
    const first = rows[0], last = rows.at(-1);
    return {
      x: first.x, y: first.y + 1, width: first.width - first.period,
      height: last.y + last.height + last.gap - first.y - 1,
    };
  }

  function makePanel(name) {
    const { width, height, matrix, rows } = configurations[name];
    const panel = document.createElement("div");
    panel.className = "about-motion";
    panel.setAttribute("aria-hidden", "true");
    panel.style.width = width + "px";
    panel.style.height = height + "px";

    const camera = document.createElement("div");
    camera.className = "about-camera";
    camera.style.transform = `matrix3d(${matrix.join(",")})`;

    const box = backdropRect(rows);
    const backdrop = document.createElement("div");
    backdrop.className = "about-collage-backdrop";
    Object.assign(backdrop.style, {
      left: box.x + "px", top: box.y + "px",
      width: box.width + "px", height: box.height + "px",
    });
    camera.append(backdrop);

    for (const row of rows) {
      const window = document.createElement("div");
      window.className = "about-row-window";
      Object.assign(window.style, {
        left: row.x + "px", top: row.y + "px",
        width: row.width - row.period + "px", height: row.height + "px",
      });
      const strip = document.createElement("div");
      strip.className = "about-row-strip";
      Object.assign(strip.style, {
        width: row.width + "px",
        backgroundImage: `url("${assetBase + row.file}")`,
        backgroundSize: `${row.period}px ${row.height}px`,
        backgroundPosition: `${row.offset}px 0`,
      });
      strip.style.setProperty("--about-travel", -row.period + "px");
      window.append(strip);
      camera.append(window);
    }
    panel.append(camera);
    return panel;
  }

  function makeCanvasPanel({ width, height, matrix, rows }, images, onContextLost) {
    const canvas = document.createElement("canvas");
    canvas.className = "about-motion about-motion-canvas";
    canvas.setAttribute("aria-hidden", "true");
    // Pinch zoom enlarges this surface without rebuilding the textures.
    canvas.width = 1440;
    canvas.height = Math.round(canvas.width * height / width);
    const gl = canvas.getContext("webgl2", { alpha: false, depth: false, powerPreference: "low-power" });
    if (!gl) return null;

    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error("Collage shader did not compile");
      return shader;
    }

    const vertex = compile(gl.VERTEX_SHADER, `#version 300 es
      uniform mat4 camera;
      uniform vec2 designSize;
      uniform vec4 rect;
      out vec2 local;
      void main() {
        vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
        local = corner * rect.zw;
        vec4 projected = camera * vec4(rect.xy + local, 0.0, 1.0);
        gl_Position = vec4(
          2.0 * projected.x / designSize.x - projected.w,
          projected.w - 2.0 * projected.y / designSize.y,
          0.0, projected.w
        );
      }`);
    const fragment = compile(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      uniform sampler2D covers;
      uniform vec2 tileSize;
      uniform float phase;
      uniform bool drawBackdrop;
      in vec2 local;
      out vec4 color;
      void main() {
        color = drawBackdrop
          ? vec4(12.0, 10.0, 8.0, 255.0) / 255.0
          : texture(covers, local / tileSize + vec2(phase, 0.0));
      }`);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Collage shader did not link");
    gl.useProgram(program);

    const location = name => gl.getUniformLocation(program, name);
    const rect = location("rect");
    const tileSize = location("tileSize");
    const phase = location("phase");
    const drawBackdrop = location("drawBackdrop");
    const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const textures = images.map(image => {
      let source = image;
      if (image.naturalWidth > maxTextureSize) {
        source = document.createElement("canvas");
        source.width = maxTextureSize;
        source.height = Math.round(image.naturalHeight * source.width / image.naturalWidth);
        source.getContext("2d").drawImage(image, 0, 0, source.width, source.height);
      }
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      return texture;
    });
    if (gl.getError() !== gl.NO_ERROR) throw new Error("Collage textures could not be uploaded");
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniformMatrix4fv(location("camera"), false, matrix);
    gl.uniform2f(location("designSize"), width, height);
    gl.clearColor(1, 1, 1, 1);

    const backdrop = backdropRect(rows);
    function draw(elapsed) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1i(drawBackdrop, 1);
      gl.uniform4f(rect, backdrop.x, backdrop.y, backdrop.width, backdrop.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.uniform1i(drawBackdrop, 0);
      const progress = (elapsed % 70000) / 70000;
      rows.forEach((row, index) => {
        gl.bindTexture(gl.TEXTURE_2D, textures[index]);
        gl.uniform4f(rect, row.x, row.y, row.width - row.period, row.height);
        gl.uniform2f(tileSize, row.period, row.height);
        gl.uniform1f(phase, -progress - row.offset / row.period);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
    }

    let frame = 0;
    let elapsed = 0;
    let startedAt = 0;
    function tick(now) {
      draw(elapsed + now - startedAt);
      frame = requestAnimationFrame(tick);
    }
    function setRunning(running) {
      if (Boolean(frame) === running) return;
      if (running) {
        startedAt = performance.now();
        frame = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(frame);
        frame = 0;
        elapsed += performance.now() - startedAt;
      }
    }

    const lost = () => onContextLost(canvas);
    canvas.addEventListener("webglcontextlost", lost);
    draw(0);
    return {
      canvas,
      setRunning,
      dispose() {
        setRunning(false);
        canvas.removeEventListener("webglcontextlost", lost);
        textures.forEach(texture => gl.deleteTexture(texture));
        gl.deleteProgram(program);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      },
    };
  }

  function fallbackToCSS(canvas) {
    if (canvasPanel?.canvas !== canvas) return;
    canvasPanel.dispose();
    canvasPanel = null;
    canvasUnavailable = true;
    const panel = makePanel(mounted);
    motion.replaceWith(panel);
    motion = panel;
    syncSize();
    sync();
  }

  function mountPanel(name, images) {
    canvasPanel?.dispose();
    canvasPanel = null;
    if (!canvasUnavailable && (name === "phone" || touchScreen.matches)) {
      try {
        canvasPanel = makeCanvasPanel(configurations[name], images, fallbackToCSS);
      } catch {
        // The compositor version also works on devices without WebGL.
      }
      canvasUnavailable = !canvasPanel;
    }
    const panel = canvasPanel?.canvas ?? makePanel(name);
    if (motion) motion.replaceWith(panel);
    else stage.append(panel);
    motion = panel;
    mounted = name;
    syncSize();
  }

  function sync() {
    const wanted = format();
    const allowed = animationsAllowed();
    const readyToShow = allowed && mounted === wanted && (!magnified || Boolean(canvasPanel));
    const running = readyToShow && nearby && !document.hidden;
    gallery.toggleAttribute("data-collage-ready", readyToShow);
    gallery.toggleAttribute("data-collage-running", running);
    canvasPanel?.setRunning(running);
    if (mounted === wanted || !allowed || document.hidden || (!approaching && !nearby)) return;

    const { images, ready } = loadRows(wanted);
    if (nearby) images.forEach(image => { image.fetchPriority = "high"; });
    if (pending === wanted) return;

    pending = wanted;
    ready.then(() => {
      if (pending !== wanted) return;
      pending = null;
      if (!animationsAllowed() || format() !== wanted) return;
      mountPanel(wanted, images);
      sync();
    }).catch(() => {
      if (pending === wanted) pending = null;
      downloads.delete(wanted);
    });
  }

  if (typeof ResizeObserver === "function") new ResizeObserver(syncSize).observe(stage);
  else window.addEventListener("resize", syncSize, { passive: true });
  document.addEventListener("visibilitychange", sync);
  narrow.addEventListener("change", sync);
  reducedMotion.addEventListener("change", sync);
  viewport?.addEventListener("resize", () => {
    const next = isMagnified();
    if (magnified === next) return;
    // Only the CSS fallback needs the still while the page is magnified.
    magnified = next;
    sync();
  }, { passive: true });

  if (canObserve) {
    // Decode the correct layout while readers are still above the collage.
    const prepare = new IntersectionObserver(([entry]) => {
      approaching = entry.isIntersecting;
      sync();
    }, { rootMargin: "0px 0px 960px 0px" });
    prepare.observe(gallery);

    const observer = new IntersectionObserver(([entry]) => {
      nearby = entry.isIntersecting;
      sync();
    }, { rootMargin: "240px 0px" });
    observer.observe(gallery);
  } else {
    sync();
  }
})();
