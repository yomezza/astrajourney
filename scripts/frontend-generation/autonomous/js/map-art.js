// Production canvas artwork from features/maps/cartography.js and features/objects/visuals.js.
(() => {
  "use strict";
  const Visuals={};

// Presentation resources only. No world generation, requests or hit testing.
const spectral = { O: '#9abaff', B: '#c4d8ff', A: '#f4f6ff', F: '#fff1c7', G: '#ffd987', K: '#f4ab71', M: '#ee8f87' };
function starColor(kind) { return spectral[kind] || '#f3c98a'; }

function createCartography() {
  const backdrop = document.createElement('canvas');
  backdrop.width = 1024;
  backdrop.height = 768;
  const b = backdrop.getContext('2d');
  b.fillStyle = '#050b14'; b.fillRect(0, 0, 1024, 768);
  for (const [x, y, radius, color] of [[220, 380, 520, '#204c663c'], [760, 260, 420, '#41416d32'], [580, 680, 400, '#15606924']]) {
    const mist = b.createRadialGradient(x, y, 0, x, y, radius);
    mist.addColorStop(0, color); mist.addColorStop(1, '#050b1400');
    b.fillStyle = mist; b.fillRect(0, 0, 1024, 768);
  }
  // Fine photographic grain, deliberately much smaller than system markers.
  for (let i = 0; i < 500; i++) {
    b.fillStyle = i % 7 ? '#b6d7ed0b' : '#b6d7ed18';
    b.fillRect((i * 97.37) % 1024, (i * 173.71) % 768, 1, 1);
  }
  const sprites = new Map(), starLayer = document.createElement('canvas');
  let lastPoints = null, lastKnowledge = null, lastRadius = 0;
  function sprite(color) {
    if (sprites.has(color)) return sprites.get(color);
    const image = document.createElement('canvas'); image.width = image.height = 40;
    const c = image.getContext('2d'), glow = c.createRadialGradient(20, 20, 0, 20, 20, 20);
    glow.addColorStop(0, '#ffffff'); glow.addColorStop(.09, color);
    glow.addColorStop(.2, color + 'aa'); glow.addColorStop(1, color + '00');
    c.fillStyle = glow; c.fillRect(0, 0, 40, 40); sprites.set(color, image); return image;
  }
  return {
    background(ctx, w, h, camera, mode) {
      ctx.drawImage(backdrop, 0, 0, w, h);
      ctx.save();
      ctx.strokeStyle = '#7496b515'; ctx.lineWidth = 1;
      const spacing = 100;
      const ox = ((camera.x % spacing) + spacing) % spacing;
      const oy = ((camera.y % spacing) + spacing) % spacing;
      for (let x = ox; x < w; x += spacing) for (let y = oy; y < h; y += spacing) {
        ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y);
        ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3); ctx.stroke();
      }
      if (mode === 'galaxy') {
        ctx.strokeStyle = '#91b9d016';
        for (let r = 100; r < Math.max(w, h); r += 140) {
          ctx.beginPath(); ctx.arc(w / 2 + camera.x, h / 2 + camera.y, r * camera.zoom, 0, Math.PI * 2); ctx.stroke();
        }
      }
      ctx.restore();
    },
    star(ctx, x, y, radius, kind, known) {
      const size = radius * (known ? 8 : 5);
      ctx.drawImage(sprite(known ? starColor(kind) : '#9cbed3'), x - size / 2, y - size / 2, size, size);
      if (!known) {
        ctx.strokeStyle = '#9cbed360'; ctx.lineWidth = .7;
        ctx.strokeRect(x - radius, y - radius, radius * 2, radius * 2);
      }
    },
    stars(ctx, points, radius, knowledge) {
      if (lastPoints !== points || lastKnowledge !== knowledge || lastRadius !== radius || starLayer.width !== ctx.canvas.width || starLayer.height !== ctx.canvas.height) {
        starLayer.width = ctx.canvas.width; starLayer.height = ctx.canvas.height;
        const layer = starLayer.getContext('2d'); layer.setTransform(ctx.getTransform());
        for (const point of points) this.star(layer, point.x, point.y, radius, point.star.class, knowledge.has(point.star.id));
        lastPoints = points; lastKnowledge = knowledge; lastRadius = radius;
      }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(starLayer, 0, 0); ctx.restore();
    },
    clear() { starLayer.width = starLayer.height = 0; lastPoints = lastKnowledge = null; },
    sun(ctx, x, y, radius, kind) {
      const color = starColor(kind);
      ctx.drawImage(sprite(color), x - radius * 3, y - radius * 3, radius * 6, radius * 6);
      const skin = ctx.createRadialGradient(x - radius * .35, y - radius * .3, 0, x, y, radius);
      skin.addColorStop(0, '#fff9e5'); skin.addColorStop(.6, color); skin.addColorStop(1, '#be7040');
      ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = color + '44'; ctx.lineWidth = 1;
      for (const k of [1.18, 1.4]) { ctx.beginPath(); ctx.arc(x, y, radius * k, 0, Math.PI * 2); ctx.stroke(); }
    },
    object(ctx, x, y, radius, site, paint) {
      ctx.save();
      if (site.kind === 'Орбитальная станция') {
        ctx.strokeStyle = '#81dbc080'; ctx.fillStyle = '#0c2b30'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = i * Math.PI / 3; const px = x + Math.cos(a) * radius * 1.3, py = y + Math.sin(a) * radius * 1.3;
          if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.fill(); ctx.stroke(); paint(ctx, x, y, radius * .7, site);
      } else {
        paint(ctx, x, y, radius, site);
        if (site.planet < 101) {
          // A terminator and atmosphere give the existing planet art volume.
          ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.clip();
          const shade = ctx.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
          shade.addColorStop(0, '#ffffff18'); shade.addColorStop(.45, '#00000000'); shade.addColorStop(1, '#020711e8');
          ctx.fillStyle = shade; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        }
      }
      ctx.restore();
    },
    label(ctx, text, x, y, accent = '#b6cdda') {
      ctx.save(); ctx.font = '11px system-ui, sans-serif';
      const width = ctx.measureText(text).width + 18;
      ctx.fillStyle = '#091522e8'; ctx.fillRect(x, y - 17, width, 25);
      ctx.fillStyle = accent; ctx.fillRect(x, y - 17, 2, 25); ctx.fillText(text, x + 9, y);
      ctx.restore();
    },
    ship(ctx, x, y, angle, color, paint) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
      ctx.fillStyle = '#8be4ef25'; ctx.beginPath();
      ctx.moveTo(-8, -5); ctx.lineTo(-32, 0); ctx.lineTo(-8, 5); ctx.fill();
      ctx.restore(); paint(ctx, x, y, 10, angle, color);
    },
    route(ctx, a, b) {
      ctx.save(); ctx.lineWidth = 7; ctx.strokeStyle = '#e8bc621c';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.lineWidth = 1.8; ctx.strokeStyle = '#f4cd80'; ctx.stroke();
      const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, angle = Math.atan2(b.y - a.y, b.x - a.x);
      if (Math.hypot(b.x - a.x, b.y - a.y) > 34) {
        ctx.translate(x, y); ctx.rotate(angle); ctx.beginPath();
        ctx.moveTo(-4, -4); ctx.lineTo(2, 0); ctx.lineTo(-4, 4); ctx.stroke();
      }
      ctx.restore();
    },
  };
}

function initVisuals() {
  Object.assign(Visuals, {
    object(ctx, x, y, r, site, scale = 1) {
      const kind = site.kind;
      if (kind === "Звезда" || kind === "Чёрная дыра") {
        ctx.save();
        ctx.fillStyle = kind === "Звезда" ? "#efbd68" : "#050710";
        ctx.shadowColor = kind === "Звезда" ? "#efad58" : "#a68bcf";
        ctx.shadowBlur = r * 0.35;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#bba0e4";
        if (kind === "Чёрная дыра") {
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(x, y, r, r * 0.35, 0.3, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }
      if (kind === "Орбитальная станция") {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(0.4);
        ctx.strokeStyle = "#8ccfb8";
        ctx.lineWidth = Math.max(1, r * 0.12);
        ctx.strokeRect(-r, -r * 0.6, r * 2, r * 1.2);
        ctx.fillStyle = "#243f4d";
        ctx.fillRect(-r * 0.5, -r * 0.5, r, r);
        ctx.fillStyle = "#c5dadd";
        ctx.fillRect(-r * 1.4, -r * 0.1, r * 2.8, r * 0.2);
        ctx.restore();
        return;
      }
      if (kind === "Пояс астероидов" || kind === "Ледяное поле") {
        for (let i = 0; i < 5; i++) {
          const a = i * 2.4,
            px = x + Math.cos(a) * r * 0.65,
            py = y + Math.sin(a) * r * 0.6,
            size = r * (0.22 + i * 0.025);
          ctx.beginPath();
          for (let j = 0; j < 6; j++) {
            const theta = (j * Math.PI) / 3,
              rad = size * (j % 2 ? 0.75 : 1);
            const fx = px + Math.cos(theta) * rad,
              fy = py + Math.sin(theta) * rad;
            if (j === 0) ctx.moveTo(fx, fy);
            else ctx.lineTo(fx, fy);
          }
          ctx.closePath();
          ctx.fillStyle =
            kind === "Ледяное поле"
              ? ["#86cde8", "#c0ecfa"][i % 2]
              : ["#787c81", "#a29a8c", "#5d636c"][i % 3];
          ctx.fill();
          ctx.strokeStyle = kind === "Ледяное поле" ? "#d5f5ff" : "#c0b7a3";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        return;
      }
      const colors = {
        Ледяная: ["#b6edff", "#326bb1"],
        Каменистая: ["#b0b1b3", "#4b4f56"],
        "Садовый мир": ["#74ba86", "#225d7a"],
        Вулканическая: ["#ef9c4d", "#8a292b"],
        "Газовый гигант": ["#d1bb8b", "#72507e"],
      };
      const color = colors[kind] || ["#b8c4d0", "#485b70"];
      const gradient = ctx.createRadialGradient(
        x - r * 0.35,
        y - r * 0.4,
        r * 0.1,
        x,
        y,
        r,
      );
      gradient.addColorStop(0, color[0]);
      gradient.addColorStop(1, color[1]);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      if (kind === "Газовый гигант") {
        for (let i = -3; i <= 3; i++) {
          ctx.fillStyle = i % 2 ? "#d9bf9a66" : "#51406755";
          ctx.fillRect(x - r, y + i * r * 0.23, r * 2, r * 0.12);
        }
      } else if (kind === "Садовый мир") {
        ctx.fillStyle = "#8dbb6c";
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.ellipse(
            x + Math.sin(i * 2) * r * 0.55,
            y + Math.cos(i * 1.7) * r * 0.6,
            r * 0.3,
            r * 0.14,
            i,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      } else if (kind === "Каменистая") {
        ctx.fillStyle = "#333b4455";
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.arc(
            x + Math.sin(i * 2) * r * 0.6,
            y + Math.cos(i * 3) * r * 0.6,
            r * 0.12,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
      ctx.restore();
    },
    ship(ctx, x, y, size = 10, angle = 0, color = "#9de5f2") {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.strokeStyle = "#f4ffff";
      ctx.lineWidth = 1;
      ctx.shadowColor = color;
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.moveTo(size, 0);
      ctx.lineTo(-size * 0.65, -size * 0.6);
      ctx.lineTo(-size * 0.35, 0);
      ctx.lineTo(-size * 0.65, size * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },
  });
}

  initVisuals();
  globalThis.AstraMapArt={cartography:createCartography(),visuals:Visuals};
})();
