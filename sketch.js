// sketch.js - full sketch with ambient + heartbeat + static control via W + ESC to stop audio

// Graphics & particles
let bg, particlesG, uiG;
let silImg;
let particles = [];
let particleSpacing = 3;
let maxParticles = 45000;
let influenceRadius = 90;
let repelStrength = 1400;
let springK = 0.08;
let damping = 0.85;

// UI text state (overlay drawn to uiG to avoid WEBGL text font requirement)
let showIntro = true;
let showTranslation = false;
let introText = "Try to touch that man, press F when you finish";
let translatedText = "In our dreams, sometimes figures appear — even if you try to touch them you can't catch them. Don't try to catch them; they are just protecting you. Press W to discover more";
// fade
let overlayAlpha = 255;
let overlayTargetAlpha = 255;
let overlayPendingSwitch = null;
const overlayFadeSpeed = 0.12;

// Approach (W key)
let approach = 0; // 0..1
const approachMax = 1.0;
const approachSpeed = 0.02;
const approachDecay = 0.03;

// Audio
let ambientSound, heartbeatSound, staticSound, whooshSound, chimeSound;
let audioUnlocked = false;
let lastWhooshAt = 0;
const whooshMinInterval = 120;

// preload assets
function preload() {
  silImg = loadImage('assets/silhouette.jpg');

  // audio files (place them in the sketch folder)
  ambientSound = loadSound('assets/ambient.mp3');
  heartbeatSound = loadSound('assets/heartbeat.mp3');
  staticSound = loadSound('assets/static.mp3');
  whooshSound = loadSound('assets/whoosh.mp3');
  chimeSound = loadSound('assets/chime.mp3');
}

function setup() {
  createCanvas(windowWidth, windowHeight, WEBGL);
  pixelDensity(1);
  noStroke();

  // offscreen layers (2D)
  bg = createGraphics(windowWidth, windowHeight);
  bg.pixelDensity(1);
  drawGrain(bg);

  particlesG = createGraphics(windowWidth, windowHeight);
  particlesG.pixelDensity(1);

  uiG = createGraphics(windowWidth, windowHeight);
  uiG.pixelDensity(1);

  initParticlesFromImage();
  frameRate(60);
}

function draw() {
  background(0);

  // update approach according to W key
  if (keyIsDown(87)) { // W
    approach = min(approach + approachSpeed, approachMax);
  } else {
    approach = max(approach - approachDecay, 0);
  }

  // audio reaction to approach: ensure audio unlocked first
  if (audioUnlocked) {
    // ambient loops always (if loaded)
    if (ambientSound && ambientSound.isLoaded() && !ambientSound.isPlaying()) {
      ambientSound.setLoop(true);
      ambientSound.setVolume(0.45);
      ambientSound.play();
    }
    // heartbeat + static should be looped but volume controlled by approach
    if (heartbeatSound && heartbeatSound.isLoaded()) {
      if (!heartbeatSound.isPlaying()) {
        heartbeatSound.setLoop(true);
        heartbeatSound.play();
      }
      heartbeatSound.setVolume(map(approach, 0, 1, 0.0, 0.9));
    }
    if (staticSound && staticSound.isLoaded()) {
      if (!staticSound.isPlaying()) {
        staticSound.setLoop(true);
        staticSound.play();
      }
      staticSound.setVolume(map(approach, 0, 1, 0.0, 0.7));
      // optionally change playback rate slightly with approach
      staticSound.rate(map(approach, 0, 1, 0.95, 1.12));
    }
  }

  // draw background
  push();
  translate(-width / 2, -height / 2);
  image(bg, 0, 0);
  pop();

  // update and draw particles
  updateAndDrawParticles();

  push();
  translate(-width / 2, -height / 2);
  image(particlesG, 0, 0);
  pop();

  // fade overlay alpha and switch text when completely faded
  overlayAlpha = lerp(overlayAlpha, overlayTargetAlpha, overlayFadeSpeed);
  if (overlayPendingSwitch && overlayAlpha < 6) {
    if (overlayPendingSwitch === 'translation') {
      showIntro = false; showTranslation = true;
    } else if (overlayPendingSwitch === 'intro') {
      showIntro = true; showTranslation = false;
    }
    overlayPendingSwitch = null;
    overlayTargetAlpha = 255;
  }

  // draw overlay to uiG (2D) then render uiG as image over everything
  drawOverlayToUI();
  push();
  translate(-width / 2, -height / 2);
  image(uiG, 0, 0);
  pop();
}

// ---------------- particles ----------------
function initParticlesFromImage() {
  particles = [];
  let targetW = width * 0.45;
  let scaleFactor = targetW / silImg.width;
  let targetH = silImg.height * scaleFactor;

  let tmp = createGraphics(floor(targetW), floor(targetH));
  tmp.pixelDensity(1);
  tmp.background(255);
  tmp.imageMode(CORNER);
  tmp.image(silImg, 0, 0, tmp.width, tmp.height);
  tmp.loadPixels();

  let offsetX = (width - tmp.width) / 2;
  let offsetY = (height - tmp.height) / 2;

  for (let y = 0; y < tmp.height; y += particleSpacing) {
    for (let x = 0; x < tmp.width; x += particleSpacing) {
      let idx = (x + y * tmp.width) * 4;
      let r = tmp.pixels[idx];
      if (r < 200) {
        let cx = offsetX + x + random(-0.6, 0.6);
        let cy = offsetY + y + random(-0.6, 0.6);
        particles.push(new Particle(cx, cy));
        if (particles.length >= maxParticles) break;
      }
    }
    if (particles.length >= maxParticles) break;
  }
  tmp.remove();
  influenceRadius = constrain(min(width, height) * 0.08, 60, 180);
}

class Particle {
  constructor(x,y) {
    this.orig = createVector(x,y);
    this.pos = createVector(x + random(-1,1), y + random(-1,1));
    this.vel = createVector(0,0);
    this.acc = createVector(0,0);
    this.r = random(0.8, 2.2);
    this.k = springK * random(0.85, 1.25);
    this.d = damping * random(0.92, 1.02);
  }
  applyForce(f){ this.acc.add(f); }
  update(){
    let toOrig = p5.Vector.sub(this.orig, this.pos);
    toOrig.mult(this.k);
    this.applyForce(toOrig);
    this.vel.add(this.acc);
    this.vel.mult(this.d);
    this.pos.add(this.vel);
    this.acc.mult(0);
  }
  draw(g){
    g.noStroke();
    g.fill(0,255);
    g.ellipse(this.pos.x, this.pos.y, this.r, this.r);
  }
  repelFromPointSimple(px,py,strength,radius){
    let dx = this.pos.x - px;
    let dy = this.pos.y - py;
    let d2 = dx*dx + dy*dy;
    if (d2 < radius*radius){
      let d = sqrt(d2) || 1;
      let f = (1 - (d / radius)) * strength;
      this.applyForce(createVector(dx/d * (f/d), dy/d * (f/d)));
    }
  }
}

function updateAndDrawParticles(){
  particlesG.clear();
  particlesG.noStroke();

  let mx = mouseX;
  let my = mouseY;
  let localRepel = repelStrength * constrain(2000 / max(1000, particles.length), 0.6, 1.6);

  let frameStrongRepel = false;

  for (let i = 0; i < particles.length; i++){
    let p = particles[i];
    // mouse repulsion
    let inf = influenceRadius * (mouseIsPressed ? 1.8 : 1.0);
    let dx = mx - p.pos.x;
    let dy = my - p.pos.y;
    if (abs(dx) < inf && abs(dy) < inf){
      let dir = createVector(p.pos.x - mx, p.pos.y - my);
      let d = dir.mag();
      if (d < 0.0001) dir.set(random(-1,1), random(-1,1));
      if (d < inf){
        let s = (1 - (d / inf)) * localRepel;
        dir.normalize();
        dir.mult(s / max(d,6));
        dir.add(p5.Vector.random2D().mult(0.3));
        p.applyForce(dir);
        if (s > localRepel * 0.4) frameStrongRepel = true;
      }
    }

    // approach-based global repulsion from center of canvas (makes particles retreat when approaching)
    // use center point to approximate silhouette center for global retreat
    let centerX = width / 2;
    let centerY = height / 2;
    if (approach > 0.01){
      let strength = 1800 * (approach * approach); // non-linear
      let radius = influenceRadius * (1.2 + approach * 1.6);
      p.repelFromPointSimple(centerX, centerY, strength, radius);
    }

    p.update();
    p.draw(particlesG);
  }

  // whoosh audio throttle
  if (frameStrongRepel){
    let now = millis();
    if (now - lastWhooshAt > whooshMinInterval){
      lastWhooshAt = now;
      playWhoosh();
    }
  }
}

// ---------------- audio helpers ----------------
function unlockAudioIfNeeded(){
  if (audioUnlocked) return;
  audioUnlocked = true;

  if (ambientSound && ambientSound.isLoaded()){
    ambientSound.setLoop(true);
    ambientSound.setVolume(0.45);
    ambientSound.play();
  }
  // start heartbeat & static but volume zero initially; they will ramp with approach
  if (heartbeatSound && heartbeatSound.isLoaded()){
    heartbeatSound.setLoop(true);
    heartbeatSound.setVolume(0);
    heartbeatSound.play();
  }
  if (staticSound && staticSound.isLoaded()){
    staticSound.setLoop(true);
    staticSound.setVolume(0);
    staticSound.play();
  }
  // set volumes for whoosh/chime
  if (whooshSound && whooshSound.isLoaded()) whooshSound.setVolume(0.9);
  if (chimeSound && chimeSound.isLoaded()) chimeSound.setVolume(0.95);
}

function playWhoosh(){
  if (!audioUnlocked) return;
  if (whooshSound && whooshSound.isLoaded()){
    whooshSound.rate(random(0.92,1.08));
    whooshSound.play();
  }
}

function playChime(){
  if (!audioUnlocked) return;
  if (chimeSound && chimeSound.isLoaded()){
    chimeSound.rate(1.0);
    chimeSound.play();
  }
}

function stopAllAudio(){
  if (ambientSound && ambientSound.isLoaded()) ambientSound.stop();
  if (heartbeatSound && heartbeatSound.isLoaded()) heartbeatSound.stop();
  if (staticSound && staticSound.isLoaded()) staticSound.stop();
  if (whooshSound && whooshSound.isLoaded()) whooshSound.stop();
  if (chimeSound && chimeSound.isLoaded()) chimeSound.stop();
  audioUnlocked = false;
}

// ---------------- input handlers ----------------
function keyPressed(){
  // unlock/start audio on first gesture
  unlockAudioIfNeeded();

  if ((key === 'f' || key === 'F') && !showTranslation){
    overlayPendingSwitch = 'translation';
    overlayTargetAlpha = 0;
    playChime();
  } else if (keyCode === ESCAPE && showTranslation){
    overlayPendingSwitch = 'intro';
    overlayTargetAlpha = 0;
    playChime();
  } else if (keyCode === ESCAPE){
    // ESC full stop audio as requested
    stopAllAudio();
  }
}

function mousePressed(){
  unlockAudioIfNeeded();
}

// ---------------- UI drawing into uiG (2D) ----------------
function drawOverlayToUI(){
  uiG.clear();
  uiG.push();
  uiG.textAlign(CENTER, CENTER);

  let padding = 28;
  let maxW = width * 0.75;
  let introSize = constrain(floor(width / 36), 18, 36);
  let bodySize = constrain(floor(width / 60), 14, 22);
  let alpha = constrain(round(overlayAlpha), 0, 255);

  if (showIntro && !showTranslation){
    uiG.rectMode(CENTER);
    uiG.noStroke();
    uiG.fill(0, 160 * (alpha/255));
    uiG.textSize(introSize);
    let tW = uiG.textWidth(introText);
    let boxW = min(max(tW + padding * 2, 260), maxW);
    let boxH = introSize + padding;
    uiG.rect(width / 2, height * 0.12, boxW, boxH, 8);
    uiG.fill(255, alpha);
    uiG.textSize(introSize);
    uiG.text(introText, width / 2, height * 0.12);
  } else if (showTranslation){
    uiG.noStroke();
    uiG.textSize(bodySize);
    uiG.fill(0, 170 * (alpha/255));
    let wrapped = wrapTextUI(translatedText, maxW - padding * 2, bodySize);
    let lines = wrapped.split("\n");
    let boxW = min(max(textWidthLongestUI(lines, bodySize) + padding * 2, 360), maxW);
    let boxH = lines.length * (bodySize * 1.45) + padding;
    uiG.rectMode(CENTER);
    uiG.fill(0, 170 * (alpha/255));
    uiG.rect(width / 2, height * 0.12, boxW, boxH, 8);

    uiG.fill(255, alpha);
    uiG.textSize(bodySize);
    for (let i = 0; i < lines.length; i++){
      uiG.text(lines[i], width / 2, height * 0.12 - boxH / 2 + padding / 2 + (i + 0.5) * (bodySize * 1.45));
    }
    // hint
    let hint = "Press ESC to go back (ESC also mutes audio)";
    let hintSize = constrain(floor(width / 90), 12, 16);
    uiG.textSize(hintSize);
    uiG.fill(255, alpha * 0.85);
    uiG.text(hint, width / 2, height * 0.12 + boxH / 2 + hintSize);
  }

  // optionally draw a small approach meter when W is pressed
  if (approach > 0.01){
    let meterW = 200;
    let meterH = 8;
    let x = width / 2;
    let y = height * 0.08 + 50;
    uiG.noStroke();
    uiG.fill(0,120);
    uiG.rect(x, y, meterW, meterH, 4);
    uiG.fill(255,180);
    uiG.rectMode(CORNER);
    uiG.rect(x - meterW/2, y - meterH/2, meterW * approach, meterH, 4);
  }

  uiG.pop();
}

// helper wrap for uiG
function wrapTextUI(str, maxW, size){
  uiG.textSize(size);
  let words = str.split(" ");
  let lines = [];
  let current = "";
  for (let i = 0; i < words.length; i++){
    let test = current.length === 0 ? words[i] : current + " " + words[i];
    if (uiG.textWidth(test) > maxW && current.length > 0){
      lines.push(current);
      current = words[i];
    } else {
      current = test;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines.join("\n");
}
function textWidthLongestUI(linesArr, size){
  uiG.textSize(size);
  let longest = 0;
  for (let i = 0; i < linesArr.length; i++){
    longest = max(longest, uiG.textWidth(linesArr[i]));
  }
  return longest;
}

// ---------------- window resize ----------------
function windowResized(){
  resizeCanvas(windowWidth, windowHeight);
  bg = createGraphics(windowWidth, windowHeight); bg.pixelDensity(1); drawGrain(bg);
  particlesG = createGraphics(windowWidth, windowHeight); particlesG.pixelDensity(1);
  uiG = createGraphics(windowWidth, windowHeight); uiG.pixelDensity(1);
  initParticlesFromImage();
}

// ---------------- background grain (white top -> black bottom) ----------------
function drawGrain(g){
  const w = g.width, h = g.height;
  g.noFill();
  for (let y=0; y<h; y++){
    let t = map(y, 0, h, 0, 1);
let c = lerpColor(g.color(245), g.color(10), t);
    g.stroke(c);
    g.line(0, y+0.5, w, y+0.5);
  }
  g.loadPixels();
  for (let i=0; i<w*h; i++){
    let idx = i*4;
    let base = g.pixels[idx];
    let offset = (random(-1,1)+random(-1,1)) * 18;
    if (random() < 0.001) offset -= random(40,120);
    let v = constrain(base + offset, 0, 255);
    g.pixels[idx] = v; g.pixels[idx+1] = v; g.pixels[idx+2] = v; g.pixels[idx+3] = 255;
  }
  g.updatePixels();
  let speckCount = Math.floor(w*h*0.0022);
  g.noStroke();
  for (let i=0;i<speckCount;i++){
    let x = random(w), y = random(h);
    let baseAlpha = map(y,0,h,110,8);
    let s = random(0.5,2.0);
    g.fill(0, random(baseAlpha*0.12, baseAlpha*0.8));
    g.ellipse(x,y,s,s);
  }
  let bandCount = Math.round(map(h,300,2000,2,7));
  for (let b=0;b<bandCount;b++){
    let bandY = random(h*0.05, h*0.95);
    let bandHeight = random(h*0.003, h*0.018);
    g.fill(0, random(6,20)); g.noStroke(); g.rect(0, bandY, w, bandHeight);
    let stripCount = Math.floor(w*bandHeight*0.6);
    for (let i=0;i<stripCount;i++){
      let x = random(w), y = bandY + random(bandHeight);
      g.fill(0, random(6,40));
      g.ellipse(x,y, random(0.4,1.8), random(0.4,1.8));
    }
  }
}
