// @ts-nocheck
// Coupled 2D spring-mass cloth physics (click-hold-drag) + Particle text scatter/reform
export function initEffects(): () => void {
  const abort = new AbortController();
  const origAdd = EventTarget.prototype.addEventListener;
  const winCleanups: Array<() => void> = [];
  const trackAdd = (target: EventTarget, type: string, listener: any, opts?: any) => {
    if (typeof opts === 'object' && opts !== null) {
      target.addEventListener(type, listener, { ...opts, signal: abort.signal });
    } else {
      target.addEventListener(type, listener, { capture: !!opts, signal: abort.signal });
    }
  };

        const scrollBar = document.getElementById('scrollProgress');
        const root = document.documentElement;
        const bgImg = document.querySelector('.full-page-bg img');
        const sections = document.querySelectorAll('section, footer');
        const navLinks = document.querySelectorAll('.floating-nav a');
        const silkCanvas = document.getElementById('silkCanvas');
        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // =====================================================
        // REAL COUPLED 2D SPRING-MASS CLOTH ENGINE
        // - Zero initial / idle animation
        // - Zero motion on plain hover
        // - Click + hold + drag grabs, pinches, stretches,
        //   wrinkles, and folds the page like real cloth
        // - Release snaps & flutters back dead-flat and sleeps
        // =====================================================
        let vw = window.innerWidth;
        let vh = window.innerHeight;
        let scrollY = window.pageYOffset || 0;
        let rafId = null;
        let prevTime = performance.now();

        // Coupled 11x8 cloth grid (88 vertices, softly pinned at edges)
        const COLS = 11;
        const ROWS = 8;
        const grid = [];
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const pinned = (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1);
                grid.push({
                    u: c / (COLS - 1),
                    v: r / (ROWS - 1),
                    dx: 0, dy: 0, dz: 0,
                    vx: 0, vy: 0, vz: 0,
                    pinned
                });
            }
        }
        function idx(c, r) { return r * COLS + c; }

        // Individual DOM elements that ride directly on the cloth mesh
        const clothEls = Array.from(document.querySelectorAll(
            '.header, .profile-picture-container, .subtitle, .title, .contact-item, ' +
            '.section-title, .summary-text p, .stat-item, .experience-item, ' +
            '.project-card, .skills-tags span, .tool-item, .cert-badge, ' +
            '.edu-item, .lang-item, .footer-links a'
        )).map(el => ({ el, touched: false }));

        // Grab / drag state
        const grab = {
            active: false,
            pointerId: null,
            moved: false,
            startX: 0, startY: 0,
            curX: 0, curY: 0,
            pullX: 0, pullY: 0,
            strength: 0
        };

        // Release / quick-click concentric cloth flutter waves
        const WAVES = 4;
        const waves = Array.from({ length: WAVES }, () => ({ x: 0.5, y: 0.5, age: 99, s: 0 }));
        let waveIdx = 0;

        function wake() {
            if (prefersReducedMotion || document.hidden || rafId !== null) return;
            prevTime = performance.now();
            rafId = requestAnimationFrame(step);
        }

        function spawnWave(clientX, clientY, strength) {
            const w = waves[waveIdx];
            w.x = clientX / Math.max(vw, 1);
            w.y = 1.0 - clientY / Math.max(vh, 1);
            w.age = 0;
            w.s = strength;
            waveIdx = (waveIdx + 1) % WAVES;
        }

        // Bilinear cloth sample at screen position (px, py)
        function sampleCloth(px, py) {
            const fx = Math.max(0, Math.min(COLS - 1.001, (px / Math.max(vw, 1)) * (COLS - 1)));
            const fy = Math.max(0, Math.min(ROWS - 1.001, (py / Math.max(vh, 1)) * (ROWS - 1)));
            const c0 = Math.floor(fx), r0 = Math.floor(fy);
            const tx = fx - c0, ty = fy - r0;
            const a = grid[idx(c0, r0)];
            const b = grid[idx(c0 + 1, r0)];
            const c = grid[idx(c0, r0 + 1)];
            const d = grid[idx(c0 + 1, r0 + 1)];

            const lerp = (p, q, t) => p + (q - p) * t;
            const dx = lerp(lerp(a.dx, b.dx, tx), lerp(c.dx, d.dx, tx), ty);
            const dy = lerp(lerp(a.dy, b.dy, tx), lerp(c.dy, d.dy, tx), ty);
            const dz = lerp(lerp(a.dz, b.dz, tx), lerp(c.dz, d.dz, tx), ty);

            const slopeX = lerp(b.dz - a.dz, d.dz - c.dz, ty);
            const slopeY = lerp(c.dz - a.dz, d.dz - b.dz, tx);
            const shearX = lerp(c.dx - a.dx, d.dx - b.dx, tx);
            const shearY = lerp(b.dy - a.dy, d.dy - c.dy, ty);
            return { dx, dy, dz, slopeX, slopeY, shearX, shearY };
        }

        function isInteractive(target) {
            return !!(target && target.closest && target.closest('a, button, .floating-nav, .yb-nav, .gallery-card, .gallery-lightbox, input, textarea, select'));
        }

        function elasticPull(delta, maxPx = 155) {
            const sign = delta < 0 ? -1 : 1;
            const ad = Math.abs(delta);
            return sign * maxPx * (1 - Math.exp(-ad / 185));
        }

        function pokeGrid(clientX, clientY, zForce, rForce = 0) {
            const ux = clientX / Math.max(vw, 1);
            const uy = clientY / Math.max(vh, 1);
            for (let i = 0; i < grid.length; i++) {
                const n = grid[i];
                if (n.pinned) continue;
                const ex = n.u - ux;
                const ey = n.v - uy;
                const d2 = ex * ex + ey * ey;
                const w = Math.exp(-d2 * 13.0);
                if (w > 0.01) {
                    n.vz += zForce * w;
                    if (rForce !== 0) {
                        const d = Math.max(0.02, Math.sqrt(d2));
                        n.vx += (ex / d) * rForce * w;
                        n.vy += (ey / d) * rForce * w;
                    }
                }
            }
        }

        // Pointer Down -> Grab & pinch the cloth!
        trackAdd(window, 'pointerdown', e => {
            if (prefersReducedMotion || e.button !== 0) return;
            if (isInteractive(e.target)) return;

            grab.active = true;
            grab.pointerId = e.pointerId;
            grab.moved = false;
            grab.startX = grab.curX = grab.pullX = e.clientX;
            grab.startY = grab.curY = grab.pullY = e.clientY;

            document.body.classList.add('cloth-grabbing');
            pokeGrid(e.clientX, e.clientY, -210, -40);
            spawnWave(e.clientX, e.clientY, 0.55);
            wake();
        }, { passive: true });

        // Pointer Move -> Only pulls the cloth while mouse/finger is held down!
        trackAdd(window, 'pointermove', e => {
            if (!grab.active || (grab.pointerId !== null && e.pointerId !== grab.pointerId)) return;
            // Safety: if the primary button was released outside the window, end the grab cleanly
            if (e.pointerType === 'mouse' && e.buttons === 0) {
                releaseGrab(e);
                return;
            }
            if (Math.hypot(e.clientX - grab.startX, e.clientY - grab.startY) > 4) {
                grab.moved = true;
            }
            grab.curX = e.clientX;
            grab.curY = e.clientY;
            wake();
        }, { passive: true });

        // Pointer Up -> Let go so the cloth snaps & flutters flat!
        function releaseGrab(e) {
            if (!grab.active) return;
            if (e && grab.pointerId !== null && e.pointerId !== undefined && e.pointerId !== grab.pointerId) return;

            const pullDist = Math.hypot(grab.curX - grab.startX, grab.curY - grab.startY);
            const relStrength = grab.moved ? Math.min(1.0, 0.5 + pullDist / 240) : 0.65;

            spawnWave(grab.pullX, grab.pullY, relStrength);
            pokeGrid(grab.pullX, grab.pullY, grab.moved ? 280 * relStrength : -170, grab.moved ? 105 : 0);

            grab.active = false;
            grab.pointerId = null;
            document.body.classList.remove('cloth-grabbing');
            wake();
        }
        trackAdd(window, 'pointerup', releaseGrab, { passive: true });
        trackAdd(window, 'pointercancel', releaseGrab, { passive: true });
        trackAdd(window, 'contextmenu', () => releaseGrab(), { passive: true });
        trackAdd(window, 'blur', () => releaseGrab());
        trackAdd(window, 'dragstart', e => { if (grab.active) e.preventDefault(); });

        // Scroll tracking + active nav highlight
        function updateScrollUI() {
            const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            scrollBar.style.width = Math.min(100, (scrollY / docH) * 100) + '%';
            root.style.setProperty('--bg-blur', Math.min(8, scrollY / 100) + 'px');
            root.style.setProperty('--bg-brightness', Math.max(0.65, 1 - scrollY / 1200));
            root.style.setProperty('--bg-overlay-opacity', Math.min(0.4, scrollY / 1200));
            let cur = '';
            sections.forEach(s => { if (scrollY >= s.offsetTop - 220) cur = s.getAttribute('id') || ''; });
            navLinks.forEach(l => {
                l.classList.remove('active');
                if (cur && l.getAttribute('href').includes(cur)) l.classList.add('active');
            });
        }
        let scrollQueued = false;
        trackAdd(window, 'scroll', () => {
            scrollY = window.pageYOffset || 0;
            if (!scrollQueued) {
                scrollQueued = true;
                requestAnimationFrame(() => {
                    updateScrollUI();
                    scrollQueued = false;
                });
            }
        }, { passive: true });

        // Smooth quintic anchor scrolling
        let scrollAnimId = null;
        function smoothScrollTo(targetY, duration = 900) {
            if (scrollAnimId) cancelAnimationFrame(scrollAnimId);
            const startY = window.pageYOffset || 0;
            const delta = targetY - startY;
            if (prefersReducedMotion || Math.abs(delta) < 2) {
                window.scrollTo({ top: targetY, behavior: 'instant' });
                return;
            }
            const startTime = performance.now();
            const easeOutQuint = t => 1 - Math.pow(1 - t, 5);
            function anim(now) {
                const p = Math.min(1, (now - startTime) / duration);
                window.scrollTo({ top: startY + delta * easeOutQuint(p), behavior: 'instant' });
                if (p < 1) {
                    scrollAnimId = requestAnimationFrame(anim);
                } else {
                    scrollAnimId = null;
                }
            }
            scrollAnimId = requestAnimationFrame(anim);
        }
        navLinks.forEach(link => {
            link.addEventListener('click', e => {
                const href = link.getAttribute('href');
                if (!href || !href.startsWith('#')) return;
                const el = document.querySelector(href);
                if (!el) return;
                e.preventDefault();
                const top = href === '#home' ? 0 : Math.max(0, el.offsetTop - 24);
                smoothScrollTo(top, 950);
            });
        });

        // =====================================================
        // WEBGL 3D PINCHED-CLOTH FOLD & SHADOW SHADER
        // Normal alpha blending so fold valleys DARKEN into real
        // shadows and crests gleam with warm satin highlights!
        // =====================================================
        function createFabricShader(canvas) {
            const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: false })
                    || canvas.getContext('experimental-webgl', { alpha: true, antialias: false, premultipliedAlpha: false });

            if (!gl) {
                const ctx = canvas.getContext('2d');
                if (!ctx) return { resize() {}, clear() {}, render() {} };
                let cw = 1, ch = 1;
                return {
                    resize(w, h) {
                        cw = Math.max(1, Math.floor(w));
                        ch = Math.max(1, Math.floor(h));
                        canvas.width = cw;
                        canvas.height = ch;
                    },
                    clear() { ctx.clearRect(0, 0, cw, ch); },
                    render(grabUv, pullUv, strength, waveData) {
                        ctx.clearRect(0, 0, cw, ch);
                        if (strength > 0.02) {
                            const px = pullUv[0] * cw, py = (1 - pullUv[1]) * ch;
                            const dx = (pullUv[0] - grabUv[0]) * cw;
                            const dy = -(pullUv[1] - grabUv[1]) * ch;
                            const baseAng = Math.atan2(dy, dx);
                            for (let k = -4; k <= 4; k++) {
                                const ang = baseAng + Math.PI + k * 0.28;
                                ctx.beginPath();
                                ctx.moveTo(px, py);
                                ctx.lineTo(px + Math.cos(ang) * 280, py + Math.sin(ang) * 280);
                                ctx.strokeStyle = k % 2 === 0
                                    ? `rgba(255,210,120,${(strength * 0.16).toFixed(3)})`
                                    : `rgba(0,0,0,${(strength * 0.22).toFixed(3)})`;
                                ctx.lineWidth = 14;
                                ctx.stroke();
                            }
                        }
                        for (let i = 0; i < 4; i++) {
                            const w = waveData[i];
                            if (w.s > 0.01 && w.age < 2.0) {
                                const r = w.age * Math.max(cw, ch) * 0.55;
                                ctx.beginPath();
                                ctx.arc(w.x * cw, (1 - w.y) * ch, r, 0, Math.PI * 2);
                                ctx.strokeStyle = `rgba(255,205,110,${(w.s * 0.14).toFixed(3)})`;
                                ctx.lineWidth = 10;
                                ctx.stroke();
                            }
                        }
                    }
                };
            }

            const vsSource = `
                attribute vec2 a_pos;
                void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
            `;

            const fsSource = `
                precision highp float;
                uniform vec2 u_res;
                uniform vec2 u_grab;
                uniform vec2 u_pull;
                uniform float u_strength;
                uniform vec4 u_waves[4];

                float fabricHeight(vec2 p) {
                    float h = 0.0;

                    if (u_strength > 0.002) {
                        vec2 pv = u_pull - u_grab;
                        float pd = length(pv);
                        vec2 dir = pd > 0.002 ? pv / pd : vec2(1.0, 0.0);
                        vec2 perp = vec2(-dir.y, dir.x);

                        vec2 d = p - u_pull;
                        float r = length(d);
                        float along = dot(d, dir);
                        float across = dot(d, perp);
                        float ang = atan(across, along);

                        // 1. Radial gather pleats fanning from pinched fingers
                        float pleatWarp = sin(r * 5.0 - pd * 4.0) * 0.48;
                        float pleats =
                            sin(ang * 7.0 + pleatWarp) * 0.58 +
                            sin(ang * 13.0 - pleatWarp * 0.8) * 0.24 +
                            cos(ang * 4.0) * 0.18;
                        float backBias = mix(0.68, 1.30, smoothstep(0.4, -0.5, along));
                        float pinchEnv = exp(-r * 1.1) * smoothstep(0.0, 0.12, r + 0.03) * backBias;
                        h += pleats * pinchEnv * u_strength * (0.58 + min(pd * 1.45, 1.25));

                        // 2. Parallel compression bunching ahead of pushed cloth
                        if (pd > 0.015) {
                            float leadMask = smoothstep(-0.18, 0.18, along) * exp(-max(0.0, along) * 2.4 - across * across * 2.8);
                            float bunch = sin(along * 22.0 - pd * 16.0 + cos(across * 5.0) * 0.9);
                            h += bunch * leadMask * u_strength * min(pd * 2.4, 1.05) * 0.6;

                            // 3. Taut diagonal stretch creases between anchor & pinch point
                            vec2 mid = (u_grab + u_pull) * 0.5;
                            vec2 md = p - mid;
                            float mAlong = dot(md, dir);
                            float mAcross = dot(md, perp);
                            float stretchMask = exp(-(mAlong * mAlong) / max(0.08, pd * pd * 1.25) - mAcross * mAcross * 4.0);
                            h += sin(mAcross * 18.0 + mAlong * 4.5) * stretchMask * u_strength * min(pd * 2.1, 1.0) * 0.56;
                        }

                        // 4. Deep fingertip pinch dimple
                        h -= exp(-r * r * 34.0) * u_strength * 0.82;
                    }

                    // 5. Release / quick-click concentric cloth flutter waves
                    for (int i = 0; i < 4; i++) {
                        vec4 w = u_waves[i];
                        if (w.w > 0.004 && w.z < 2.6) {
                            vec2 wd = p - w.xy;
                            float r = length(wd);
                            float radius = w.z * 0.95;
                            float dr = (r - radius) * 4.6;
                            float env = exp(-(dr * dr)) * exp(-w.z * 1.25);
                            h += sin((r - radius) * 22.0) * env * w.w * 0.56;
                        }
                    }

                    return h;
                }

                void main() {
                    float aspect = u_res.x / max(u_res.y, 1.0);
                    vec2 uv = gl_FragCoord.xy / u_res.xy;
                    vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.0;

                    float eps = 0.015;
                    float h  = fabricHeight(p);
                    float hx = fabricHeight(p + vec2(eps, 0.0));
                    float hy = fabricHeight(p + vec2(0.0, eps));

                    float gx = (h - hx) / eps;
                    float gy = (h - hy) / eps;
                    float slope = length(vec2(gx, gy));

                    if (slope < 0.01 && abs(h) < 0.01) {
                        gl_FragColor = vec4(0.0);
                        return;
                    }

                    vec3 n = normalize(vec3(gx * 0.54, gy * 0.54, 1.0));
                    vec3 lightDir = normalize(vec3(0.45, 0.55, 0.75));
                    vec3 halfVec = normalize(lightDir + vec3(0.0, 0.0, 1.0));

                    float lambert = clamp(dot(n, lightDir), 0.0, 1.0);
                    float specSatin = pow(max(dot(n, halfVec), 0.0), 16.0);
                    float specEdge  = pow(max(dot(n, halfVec), 0.0), 50.0);

                    // Real dark fold shadows in valleys + bright satin crests
                    float valleyShadow = smoothstep(0.60, 0.06, lambert) * clamp(slope * 0.16 + max(-h, 0.0) * 0.62, 0.0, 1.0);
                    float crestLight   = (specSatin * 0.55 + specEdge * 0.78) * smoothstep(0.02, 0.50, slope + abs(h) * 0.42);

                    vec3 shadowCol = vec3(0.0, 0.0, 0.0);
                    vec3 sheenCol  = mix(vec3(1.0, 0.76, 0.28), vec3(1.0, 0.96, 0.84), specEdge);

                    float sAlpha = clamp(valleyShadow * 0.62, 0.0, 0.60);
                    float lAlpha = clamp(crestLight * 0.64, 0.0, 0.54);

                    float outA = clamp(sAlpha + lAlpha, 0.0, 0.66);
                    vec3 outRGB = (shadowCol * sAlpha + sheenCol * lAlpha) / max(outA, 0.0001);

                    gl_FragColor = vec4(outRGB, outA);
                }
            `;

            function compile(type, src) {
                const shader = gl.createShader(type);
                gl.shaderSource(shader, src);
                gl.compileShader(shader);
                if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                    gl.deleteShader(shader);
                    return null;
                }
                return shader;
            }

            const vs = compile(gl.VERTEX_SHADER, vsSource);
            const fs = compile(gl.FRAGMENT_SHADER, fsSource);
            if (!vs || !fs) return { resize() {}, clear() {}, render() {} };

            const prog = gl.createProgram();
            gl.attachShader(prog, vs);
            gl.attachShader(prog, fs);
            gl.linkProgram(prog);
            if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return { resize() {}, clear() {}, render() {} };

            gl.useProgram(prog);
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
            const aPos = gl.getAttribLocation(prog, 'a_pos');
            gl.enableVertexAttribArray(aPos);
            gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

            const uRes = gl.getUniformLocation(prog, 'u_res');
            const uGrab = gl.getUniformLocation(prog, 'u_grab');
            const uPull = gl.getUniformLocation(prog, 'u_pull');
            const uStrength = gl.getUniformLocation(prog, 'u_strength');
            const uWaves = Array.from({ length: 4 }, (_, i) => gl.getUniformLocation(prog, `u_waves[${i}]`));

            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

            let rw = 1, rh = 1;
            return {
                resize(w, h) {
                    const scale = Math.min(window.devicePixelRatio || 1, 1.5) * 0.78;
                    rw = Math.max(1, Math.floor(w * scale));
                    rh = Math.max(1, Math.floor(h * scale));
                    canvas.width = rw;
                    canvas.height = rh;
                    gl.viewport(0, 0, rw, rh);
                    gl.clearColor(0, 0, 0, 0);
                    gl.clear(gl.COLOR_BUFFER_BIT);
                },
                clear() {
                    gl.clearColor(0, 0, 0, 0);
                    gl.clear(gl.COLOR_BUFFER_BIT);
                },
                render(grabUv, pullUv, strength, waveData) {
                    const aspect = rw / Math.max(rh, 1);
                    const toP = (x, y) => [(x - 0.5) * aspect * 2.0, (y - 0.5) * 2.0];
                    const [gx, gy] = toP(grabUv[0], grabUv[1]);
                    const [px, py] = toP(pullUv[0], pullUv[1]);

                    gl.clearColor(0, 0, 0, 0);
                    gl.clear(gl.COLOR_BUFFER_BIT);
                    gl.useProgram(prog);
                    gl.uniform2f(uRes, rw, rh);
                    gl.uniform2f(uGrab, gx, gy);
                    gl.uniform2f(uPull, px, py);
                    gl.uniform1f(uStrength, strength);

                    for (let i = 0; i < 4; i++) {
                        const w = waveData[i];
                        const [wx, wy] = toP(w.x, w.y);
                        gl.uniform4f(uWaves[i], wx, wy, w.age, w.s);
                    }

                    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
                }
            };
        }

        const fabric = createFabricShader(silkCanvas);
        function handleResize() {
            vw = window.innerWidth;
            vh = window.innerHeight;
            fabric.resize(vw, vh);
        }
        handleResize();
        trackAdd(window, 'resize', handleResize, { passive: true });

        let syncPtNow = () => {};

        // =====================================================
        // COUPLED SPRING-MASS SOLVER (2 substeps, sleeps at rest)
        // =====================================================
        function step(now) {
            const rawDt = Math.min(0.032, Math.max(0.001, (now - prevTime) / 1000));
            prevTime = now;

            if (grab.active) {
                const f = 1 - Math.exp(-rawDt * 18);
                grab.pullX += (grab.curX - grab.pullX) * f;
                grab.pullY += (grab.curY - grab.pullY) * f;
                grab.strength += (1.0 - grab.strength) * (1 - Math.exp(-rawDt * 14));
            } else {
                grab.strength *= Math.exp(-rawDt * 4.8);
            }

            const pullDx = elasticPull(grab.pullX - grab.startX, 155);
            const pullDy = elasticPull(grab.pullY - grab.startY, 155);
            const grabU = grab.startX / Math.max(vw, 1);
            const grabV = grab.startY / Math.max(vh, 1);

            const SUB = 2;
            const dt = rawDt / SUB;
            const kAnchor = 50;
            const kCouple = 145;
            const damping = 5.8;

            for (let s = 0; s < SUB; s++) {
                for (let r = 1; r < ROWS - 1; r++) {
                    for (let c = 1; c < COLS - 1; c++) {
                        const n = grid[idx(c, r)];
                        const l = grid[idx(c - 1, r)];
                        const ri = grid[idx(c + 1, r)];
                        const u = grid[idx(c, r - 1)];
                        const d = grid[idx(c, r + 1)];

                        const avgDx = (l.dx + ri.dx + u.dx + d.dx) * 0.25;
                        const avgDy = (l.dy + ri.dy + u.dy + d.dy) * 0.25;
                        const avgDz = (l.dz + ri.dz + u.dz + d.dz) * 0.25;

                        let ax = (avgDx - n.dx) * kCouple - n.dx * kAnchor - n.vx * damping;
                        let ay = (avgDy - n.dy) * kCouple - n.dy * kAnchor - n.vy * damping;
                        let az = (avgDz - n.dz) * kCouple - n.dz * (kAnchor * 0.88) - n.vz * damping;

                        if (grab.active) {
                            const ex = n.u - grabU;
                            const ey = n.v - grabV;
                            const w = Math.exp(-(ex * ex + ey * ey) * 6.0);
                            const targX = pullDx * w;
                            const targY = pullDy * w;
                            const targZ = -56 * Math.exp(-(ex * ex + ey * ey) * 14.0);
                            ax += (targX - n.dx) * 280 * w;
                            ay += (targY - n.dy) * 280 * w;
                            az += (targZ - n.dz) * 210 * w;
                        }

                        n.vx += ax * dt;
                        n.vy += ay * dt;
                        n.vz += az * dt;
                    }
                }

                for (let i = 0; i < grid.length; i++) {
                    const n = grid[i];
                    if (n.pinned) continue;
                    n.dx += n.vx * dt;
                    n.dy += n.vy * dt;
                    n.dz += n.vz * dt;
                }
            }

            let energy = grab.active ? 10 : 0;
            for (let i = 0; i < grid.length; i++) {
                const n = grid[i];
                energy += Math.abs(n.dx) + Math.abs(n.dy) + Math.abs(n.dz) +
                          Math.abs(n.vx) * 0.08 + Math.abs(n.vy) * 0.08 + Math.abs(n.vz) * 0.08;
            }

            let waveEnergy = grab.strength;
            for (let i = 0; i < WAVES; i++) {
                const w = waves[i];
                if (w.age < 2.6) {
                    w.age += rawDt;
                    w.s *= Math.exp(-rawDt * 1.1);
                    waveEnergy += w.s;
                }
            }
            energy += waveEnergy * 2.0;

            if (energy > 0.35) {
                for (let i = 0; i < clothEls.length; i++) {
                    const item = clothEls[i];
                    const rect = item.el.getBoundingClientRect();
                    if (rect.bottom < -180 || rect.top > vh + 180) {
                        if (item.touched) { item.el.style.transform = ''; item.touched = false; }
                        continue;
                    }
                    const cx = rect.left + rect.width * 0.5;
                    const cy = rect.top + rect.height * 0.5;
                    const s = sampleCloth(cx, cy);
                    const mag = Math.abs(s.dx) + Math.abs(s.dy) + Math.abs(s.dz);
                    if (mag > 0.08) {
                        const rx = Math.max(-20, Math.min(20, -s.slopeY * 0.45));
                        const ry = Math.max(-20, Math.min(20,  s.slopeX * 0.45));
                        const skx = Math.max(-12, Math.min(12, s.shearX * 0.28));
                        const sky = Math.max(-9,  Math.min(9,  s.shearY * 0.20));
                        const sc = Math.max(0.84, Math.min(1.14, 1 + s.dz * 0.0024));
                        item.el.style.transform =
                            `perspective(950px) translate3d(${s.dx.toFixed(2)}px, ${s.dy.toFixed(2)}px, ${(s.dz * 0.7).toFixed(2)}px) ` +
                            `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) skew(${skx.toFixed(2)}deg, ${sky.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
                        item.touched = true;
                    } else if (item.touched) {
                        item.el.style.transform = '';
                        item.touched = false;
                    }
                }

                if (bgImg) {
                    const mid = sampleCloth(vw * 0.5, vh * 0.5);
                    bgImg.style.transform = `scale(1.06) translate3d(${(mid.dx * 0.35).toFixed(2)}px, ${(mid.dy * 0.35).toFixed(2)}px, 0) skew(${(mid.shearX * 0.06).toFixed(2)}deg, ${(mid.shearY * 0.06).toFixed(2)}deg)`;
                }

                const grabUv = [grab.startX / Math.max(vw, 1), 1.0 - grab.startY / Math.max(vh, 1)];
                const pullUv = [
                    (grab.startX + pullDx) / Math.max(vw, 1),
                    1.0 - (grab.startY + pullDy) / Math.max(vh, 1)
                ];
                fabric.render(grabUv, pullUv, grab.strength, waves);
                syncPtNow();

                rafId = requestAnimationFrame(step);
            } else {
                for (let i = 0; i < grid.length; i++) {
                    const n = grid[i];
                    n.dx = n.dy = n.dz = n.vx = n.vy = n.vz = 0;
                }
                for (let i = 0; i < clothEls.length; i++) {
                    if (clothEls[i].touched) {
                        clothEls[i].el.style.transform = '';
                        clothEls[i].touched = false;
                    }
                }
                if (bgImg) bgImg.style.transform = '';
                fabric.clear();
                syncPtNow();
                rafId = null;
            }
        }

        trackAdd(document, 'visibilitychange', () => {
            if (document.hidden && rafId !== null) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
        });

        updateScrollUI();
        fabric.clear();

        // =====================================================
        // INTERACTIVE PARTICLE TEXT SCATTER & REFORM
        // Each heading renders on its own position:absolute micro-canvas
        // inside the heading itself so scrolling, smooth wheel, touch
        // momentum, and cloth drag move particles at 0.000px lag on the
        // browser compositor — never stuck or floating on screen!
        // =====================================================
        (function initParticleText() {
            if (prefersReducedMotion) return;
            const getPad = () => (window.innerWidth < 768 ? 16 : 96);
            let PAD = getPad();
            const origPositions = [];
            let dpr = Math.min(window.devicePixelRatio || 1, 2);

            const selector = 'h1.title, p.subtitle, h2.section-title, .exp-header h3';
            const targets = Array.from(document.querySelectorAll(selector)).map(el => {
                if (getComputedStyle(el).position === 'static') {
                    origPositions.push({ el, pos: el.style.position });
                    el.style.position = 'relative';
                }
                return {
                    el,
                    canvas: null,
                    ctx: null,
                    cw: 0,
                    ch: 0,
                    particles: null,
                    scattered: false,
                    alwaysDotted: el.matches('h1.title, h2.section-title'),
                    introPlayed: !el.matches('h1.title'),
                    outTime: 0,
                    radius: 90,
                    stride: 3,
                    baseRgb: [255, 255, 255],
                    size: 2.0
                };
            });

            let mx = -9999, my = -9999;
            let lastScrollAt = -9999;
            let pointerActive = false;
            let ptRaf = null;
            let ptPrev = performance.now();

            function ensureCanvas(t, w, h) {
                if (!t.canvas) {
                    const c = document.createElement('canvas');
                    c.setAttribute('aria-hidden', 'true');
                    c.dataset.ptCanvas = '1';
                    c.style.cssText =
                        'position:absolute;pointer-events:none;z-index:2;max-width:none;';
                    t.el.appendChild(c);
                    t.canvas = c;
                    t.ctx = c.getContext('2d');
                }
                const cw = Math.max(1, Math.ceil(w + PAD * 2));
                const ch = Math.max(1, Math.ceil(h + PAD * 2));
                t.cw = cw;
                t.ch = ch;
                t.canvas.style.left = `${-PAD}px`;
                t.canvas.style.top = `${-PAD}px`;
                t.canvas.style.width = `${cw}px`;
                t.canvas.style.height = `${ch}px`;
                t.canvas.width = Math.max(1, Math.round(cw * dpr));
                t.canvas.height = Math.max(1, Math.round(ch * dpr));
                t.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
            }

            function drawTarget(t) {
                const cctx = t.ctx;
                const ps = t.particles;
                if (!cctx || !ps) return;
                cctx.clearRect(0, 0, t.cw, t.ch);
                const sz = t.size;
                const half = sz * 0.5;
                for (let i = 0; i < ps.length; i++) {
                    const p = ps[i];
                    const disp = Math.hypot(p.ox - p.x, p.oy - p.y);
                    if (disp > 3.5) {
                        const gMix = Math.min(0.85, disp / 55);
                        const r = Math.round(p.r + (255 - p.r) * gMix);
                        const g = Math.round(p.g + (196 - p.g) * gMix);
                        const b = Math.round(p.b + (68 - p.b) * gMix);
                        const a = Math.max(0.28, p.a * (1 - Math.min(0.45, disp / 220)));
                        cctx.fillStyle = `rgba(${r},${g},${b},${a.toFixed(2)})`;
                        const ds = sz * (1 + Math.min(0.45, disp / 95));
                        cctx.fillRect(PAD + p.x - ds * 0.5, PAD + p.y - ds * 0.5, ds, ds);
                    } else {
                        cctx.fillStyle = `rgba(${p.r},${p.g},${p.b},${p.a.toFixed(2)})`;
                        cctx.fillRect(PAD + p.x - half, PAD + p.y - half, sz, sz);
                    }
                }
            }

            function wakePt() {
                if (ptRaf !== null || document.hidden) return;
                ptPrev = performance.now();
                ptRaf = requestAnimationFrame(stepPt);
            }

            syncPtNow = () => {};

            function parseRgb(str) {
                const m = str && str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
                return m ? [+m[1], +m[2], +m[3]] : [255, 255, 255];
            }

            // Sample exact glyph pixel coordinates using real DOM Range positions
            function sampleElement(t) {
                const el = t.el;
                const wasScattered = el.dataset.ptScattered;
                if (wasScattered) delete el.dataset.ptScattered;
                const savedTransform = el.style.transform;
                if (savedTransform) el.style.transform = '';

                const elRect = el.getBoundingClientRect();
                const elW = elRect.width;
                const elH = elRect.height;
                if (elW < 2 || elH < 2) {
                    if (savedTransform) el.style.transform = savedTransform;
                    if (wasScattered) el.dataset.ptScattered = wasScattered;
                    return null;
                }

                const cs = window.getComputedStyle(el);
                const fontSize = parseFloat(cs.fontSize) || 18;
                const pad = 14;
                const ow = Math.max(1, Math.ceil(elW + pad * 2));
                const oh = Math.max(1, Math.ceil(elH + pad * 2));

                const off = document.createElement('canvas');
                off.width = ow;
                off.height = oh;
                const octx = off.getContext('2d');
                if (!octx) {
                    if (savedTransform) el.style.transform = savedTransform;
                    if (wasScattered) el.dataset.ptScattered = wasScattered;
                    return null;
                }

                const colorStr = cs.color || '#ffffff';
                t.baseRgb = parseRgb(colorStr);
                t.radius = fontSize >= 48 ? 118 : fontSize >= 24 ? 86 : 72;
                t.stride = fontSize >= 48 ? 3 : 2;
                t.size = fontSize >= 48 ? 2.35 : 1.7;

                octx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
                octx.fillStyle = colorStr;
                octx.textBaseline = 'alphabetic';
                if ('letterSpacing' in octx && cs.letterSpacing && cs.letterSpacing !== 'normal') {
                    octx.letterSpacing = cs.letterSpacing;
                }

                const metrics = octx.measureText('Hg');
                const ascent = metrics.fontBoundingBoxAscent || fontSize * 0.8;
                const descent = metrics.fontBoundingBoxDescent || fontSize * 0.2;

                const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
                const range = document.createRange();
                let node;
                while ((node = walker.nextNode())) {
                    const txt = node.textContent;
                    if (!txt) continue;
                    for (let i = 0; i < txt.length; i++) {
                        const ch = txt[i];
                        if (ch === ' ' || ch === '\n' || ch === '\r' || ch === '\t') continue;
                        range.setStart(node, i);
                        range.setEnd(node, i + 1);
                        const r = range.getBoundingClientRect();
                        if (r.width === 0 && r.height === 0) continue;
                        const x = r.left - elRect.left + pad;
                        const baselineY = (r.top - elRect.top + pad) + r.height * 0.5 + (ascent - descent) * 0.5;
                        octx.fillText(ch, x, baselineY);
                    }
                }

                if (savedTransform) el.style.transform = savedTransform;
                if (wasScattered) el.dataset.ptScattered = wasScattered;

                ensureCanvas(t, elW, elH);

                const data = octx.getImageData(0, 0, ow, oh).data;
                const step = t.stride;
                const list = [];
                for (let y = 0; y < oh; y += step) {
                    const row = y * ow * 4;
                    for (let x = 0; x < ow; x += step) {
                        const i = row + x * 4;
                        const a = data[i + 3];
                        if (a > 105) {
                            const ox = x - pad;
                            const oy = y - pad;
                            list.push({
                                ox, oy,
                                x: ox, y: oy,
                                vx: 0, vy: 0,
                                a: a / 255,
                                seed: Math.random() * 6.2832,
                                r: data[i], g: data[i + 1], b: data[i + 2]
                            });
                        }
                    }
                }
                return list;
            }

            function renderAllStaticDotted() {
                for (let i = 0; i < targets.length; i++) {
                    const t = targets[i];
                    if (!t.alwaysDotted) continue;
                    t.particles = sampleElement(t);
                    if (!t.particles || t.particles.length === 0) continue;
                    if (!t.introPlayed) {
                        t.introPlayed = true;
                        for (let j = 0; j < t.particles.length; j++) {
                            const p = t.particles[j];
                            const ang = p.seed;
                            const dist = 14 + (Math.sin(p.seed * 3.7) * 0.5 + 0.5) * 30;
                            p.x = p.ox + Math.cos(ang) * dist;
                            p.y = p.oy + Math.sin(ang) * dist * 0.72 + 12;
                            p.vx = -Math.cos(ang) * 18;
                            p.vy = -Math.sin(ang) * 14;
                        }
                    }
                    t.el.dataset.ptScattered = '1';
                    t.scattered = true;
                    drawTarget(t);
                }
                wakePt();
            }

            function resizePt() {
                PAD = getPad();
                dpr = Math.min(window.devicePixelRatio || 1, 2);
                for (let i = 0; i < targets.length; i++) {
                    const t = targets[i];
                    if (!t.alwaysDotted && t.scattered) {
                        delete t.el.dataset.ptScattered;
                        t.scattered = false;
                        t.ctx?.clearRect(0, 0, t.cw, t.ch);
                    }
                    t.particles = null;
                }
                renderAllStaticDotted();
            }

            // Re-sample once webfonts finish loading so dotted glyphs match Albert Sans exactly
            if (document.fonts && document.fonts.ready) {
                document.fonts.ready.then(() => {
                    renderAllStaticDotted();
                });
            }

            trackAdd(window, 'pointermove', e => {
                mx = e.clientX;
                my = e.clientY;
                pointerActive = true;
                if (grab.active) return;
                const vh = window.innerHeight;
                for (let i = 0; i < targets.length; i++) {
                    const t = targets[i];
                    if (t.scattered && !t.alwaysDotted) { wakePt(); return; }
                    const rect = t.el.getBoundingClientRect();
                    if (rect.bottom < -140 || rect.top > vh + 140) continue;
                    const pad = t.radius + 32;
                    if (mx >= rect.left - pad && mx <= rect.right + pad && my >= rect.top - pad && my <= rect.bottom + pad) {
                        wakePt();
                        return;
                    }
                }
            }, { passive: true });

            trackAdd(document, 'mouseleave', () => {
                mx = -9999;
                my = -9999;
                pointerActive = false;
                wakePt();
            });

            trackAdd(window, 'pointerdown', () => {
                pointerActive = false;
            }, { passive: true });

            trackAdd(window, 'scroll', () => {
                lastScrollAt = performance.now();
                pointerActive = false;
            }, { passive: true });

            let lastWinW = window.innerWidth;
            trackAdd(window, 'resize', () => {
                if (window.innerWidth !== lastWinW) {
                    lastWinW = window.innerWidth;
                    resizePt();
                }
            }, { passive: true });

            function stepPt(now) {
                ptRaf = null;
                const dt = Math.min(0.032, Math.max(0.001, (now - ptPrev) / 1000));
                ptPrev = now;
                const vh = window.innerHeight;
                const scrollingRecently = now - lastScrollAt < 140;
                const returnK = 145.0;
                const damp = Math.exp(-dt * 11.5);
                let anyActive = false;

                for (let ti = 0; ti < targets.length; ti++) {
                    const t = targets[ti];
                    const rect = t.el.getBoundingClientRect();
                    const visible = rect.bottom >= -140 && rect.top <= vh + 140;
                    const R = t.radius;
                    const pad = R + 24;
                    const inZone = pointerActive && !grab.active && !scrollingRecently && visible &&
                        mx >= rect.left - pad && mx <= rect.right + pad &&
                        my >= rect.top - pad && my <= rect.bottom + pad;

                    if (!t.alwaysDotted && !inZone && !t.scattered) continue;
                    if (t.alwaysDotted && !visible) {
                        if (t.particles) {
                            let dirtyOff = false;
                            for (let i = 0; i < t.particles.length; i++) {
                                const p = t.particles[i];
                                if (p.x !== p.ox || p.y !== p.oy || p.vx !== 0 || p.vy !== 0) {
                                    p.x = p.ox; p.y = p.oy; p.vx = 0; p.vy = 0;
                                    dirtyOff = true;
                                }
                            }
                            if (dirtyOff) drawTarget(t);
                        }
                        t.outTime = 0;
                        continue;
                    }

                    t.outTime = inZone ? 0 : t.outTime + dt;

                    if (!t.particles) {
                        t.particles = sampleElement(t);
                        if (!t.particles || t.particles.length === 0) continue;
                        t.el.dataset.ptScattered = '1';
                        t.scattered = true;
                        drawTarget(t);
                    }

                    const lmx = mx - rect.left;
                    const lmy = my - rect.top;
                    const R2 = R * R;
                    const ps = t.particles;
                    let movedCount = 0;
                    let maxDisp = 0;
                    let totalDisp = 0;

                    for (let i = 0; i < ps.length; i++) {
                        const p = ps[i];
                        if (!grab.active && inZone) {
                            const dx = p.x - lmx;
                            const dy = p.y - lmy;
                            const d2 = dx * dx + dy * dy;
                            if (d2 < R2) {
                                const d = Math.max(2, Math.sqrt(d2));
                                const norm = 1 - d / R;
                                const push = (norm * norm * 2400 + norm * 480) * dt;
                                const inv = 1 / d;
                                const jitX = Math.cos(p.seed) * 0.24;
                                const jitY = Math.sin(p.seed) * 0.24;
                                p.vx += (dx * inv + jitX) * push;
                                p.vy += (dy * inv + jitY) * push;
                            }
                        }

                        const hx = p.ox - p.x;
                        const hy = p.oy - p.y;
                        const kEff = returnK * (grab.active ? 2.6 : (!inZone ? 1.55 : 1.0));
                        p.vx += hx * kEff * dt;
                        p.vy += hy * kEff * dt;

                        p.vx *= damp;
                        p.vy *= damp;
                        p.x += p.vx * dt;
                        p.y += p.vy * dt;

                        const disp = Math.abs(p.ox - p.x) + Math.abs(p.oy - p.y);
                        const spd = Math.abs(p.vx) + Math.abs(p.vy);
                        totalDisp += disp;
                        if (disp > maxDisp) maxDisp = disp;
                        if (disp > 1.35 || spd > 18) movedCount++;
                    }
                    const avgDisp = totalDisp / Math.max(1, ps.length);

                    if (t.alwaysDotted || movedCount > 0 || t.scattered) {
                        if (!t.scattered) {
                            t.el.dataset.ptScattered = '1';
                            t.scattered = true;
                        }
                        const settledHome = !inZone && ((movedCount === 0 && maxDisp < 1.8) || (avgDisp < 0.55 && maxDisp < 3.5) || t.outTime > 1.1);
                        if (settledHome) {
                            for (let i = 0; i < ps.length; i++) {
                                const p = ps[i];
                                p.x = p.ox; p.y = p.oy; p.vx = 0; p.vy = 0;
                            }
                            t.outTime = 0;
                            if (!t.alwaysDotted) {
                                t.ctx?.clearRect(0, 0, t.cw, t.ch);
                                delete t.el.dataset.ptScattered;
                                t.scattered = false;
                                continue;
                            }
                        } else {
                            anyActive = true;
                        }
                        drawTarget(t);
                        if (inZone) anyActive = true;
                    }
                }

                if (anyActive) {
                    ptRaf = requestAnimationFrame(stepPt);
                }
            }

            // Paint all alwaysDotted headings immediately on load (zero flash, zero scroll lag!)
            renderAllStaticDotted();

            trackAdd(document, 'visibilitychange', () => {
                if (document.hidden && ptRaf !== null) {
                    cancelAnimationFrame(ptRaf);
                    ptRaf = null;
                }
            });

            winCleanups.push(() => {
                if (ptRaf !== null) {
                    cancelAnimationFrame(ptRaf);
                    ptRaf = null;
                }
                for (let i = 0; i < targets.length; i++) {
                    targets[i].canvas?.remove();
                }
                for (let i = 0; i < origPositions.length; i++) {
                    origPositions[i].el.style.position = origPositions[i].pos;
                }
            });
        })();

        
  return () => {
    abort.abort();
    winCleanups.forEach(fn => fn());
    document.body.classList.remove('cloth-grabbing');
    document.querySelectorAll('[data-pt-scattered]').forEach(el => el.removeAttribute('data-pt-scattered'));
  };
}
