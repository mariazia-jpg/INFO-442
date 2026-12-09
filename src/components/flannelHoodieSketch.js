// Draw the finished flannel and hoodie combinations without adding a photo or a second view.
export function renderFlannelHoodieSketch(designId) {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  const ink = '#353535';
  const stitch = '#626262';
  const fleece = '#f6f6f6';
  const rib = '#d5d5d5';

  function plaid(size, cloth) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = size;
    const fabric = tile.getContext('2d');
    fabric.fillStyle = cloth;
    fabric.fillRect(0, 0, size, size);
    fabric.fillStyle = 'rgba(0, 0, 0, 0.14)';
    fabric.fillRect(0, 0, size * 0.34, size);
    fabric.fillRect(0, 0, size, size * 0.34);
    fabric.fillStyle = 'rgba(0, 0, 0, 0.2)';
    fabric.fillRect(size * 0.53, 0, 1, size);
    fabric.fillRect(0, size * 0.53, size, 1);
    fabric.fillRect(size * 0.82, 0, 1, size);
    fabric.fillRect(0, size * 0.82, size, 1);
    return ctx.createPattern(tile, 'repeat');
  }

  const heavyPlaid = plaid(23, '#e1e1e1');
  const lightPlaid = plaid(15, '#e8e8e8');

  function draw(path, fill, stroke = ink, width = 1.6) {
    const shape = new Path2D(path);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(shape);
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke(shape);
  }

  function seam(path) {
    ctx.save();
    ctx.setLineDash([3, 3]);
    draw(path, null, stitch, 1.15);
    ctx.restore();
  }

  function overshirt() {
    draw('M98 81 65 94 49 124 20 244 51 252 85 164 99 108Z', heavyPlaid);
    draw('M202 81 235 94 251 124 280 244 249 252 215 164 201 108Z', heavyPlaid);
    draw('M23 233 55 241 51 256 18 248Z M277 233 245 241 249 256 282 248Z', heavyPlaid);
    draw('M121 68 95 81 80 112 85 157 81 261 Q104 273 150 268 Q197 273 219 261 L215 157 220 112 205 81 179 68Z', heavyPlaid);
    draw('M120 77 Q112 53 117 31 Q123 15 142 12 Q153 10 165 15 Q181 21 184 37 Q187 58 180 77 L150 102Z', fleece);
    draw('M126 72 Q120 49 126 34 Q132 24 148 22 Q163 22 172 34 Q180 51 174 72 L150 94Z', rib, stitch, 1.2);
    draw('M119 75 150 99 132 112 106 92Z M181 75 150 99 168 112 194 92Z', heavyPlaid);
    seam('M121 80 150 101 179 80');
    draw('M145 111 H155 V268 H145Z', heavyPlaid, stitch, 1);
    draw('M92 124 H134 V157 L113 165 92 157Z M166 124 H208 V157 L187 165 166 157Z', heavyPlaid);
    draw('M92 124 H134 V136 L113 141 92 136Z M166 124 H208 V136 L187 141 166 136Z', heavyPlaid);
    draw('M87 254 Q109 265 140 262 M160 262 Q191 265 213 254', null, stitch, 0.9);
    for (const [x, y] of [[112, 136], [188, 136], [150, 124], [150, 147], [150, 170], [150, 193], [150, 216], [150, 239]]) {
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = ink;
      ctx.fill();
    }
  }

  function pullover() {
    draw('M108 77 63 91 Q52 100 45 129 L15 232 51 246 88 166 112 113Z', fleece);
    draw('M192 77 237 91 Q248 100 255 129 L285 232 249 246 212 166 188 113Z', fleece);
    draw('M30 182 74 198 51 246 15 232Z M270 182 226 198 249 246 285 232Z', lightPlaid);
    seam('M30 185 73 201 M270 185 227 201');
    draw('M15 232 51 246 45 261 10 247Z M285 232 249 246 255 261 290 247Z', rib);
    draw('M119 69 96 80 81 110 88 167 83 255 Q150 266 217 255 L212 167 219 110 204 80 181 69Z', fleece);
    draw('M117 81 Q104 44 118 23 Q129 8 150 8 Q171 8 182 23 Q196 44 183 81 L150 112Z', fleece);
    draw('M122 78 Q113 47 124 29 Q134 18 150 18 Q166 18 176 29 Q187 47 178 78 L150 103Z', rib, stitch, 1.25);
    draw('M135 108 Q132 121 135 137 M165 108 Q168 121 165 137', null, ink, 1.5);
    draw('M124 185 H176 Q184 204 199 213 L195 237 H105 L101 213 Q116 204 124 185Z', lightPlaid);
    draw('M124 193 Q115 209 107 214 M176 193 Q185 209 193 214', null, stitch, 1.3);
    seam('M128 190 H172 M111 231 H189');
    draw('M84 247 Q150 258 216 247 L217 264 Q150 274 83 264Z', rib);
  }

  function zipUp() {
    const brushedFleece = '#bfbfbf';
    const flatRib = '#a4a4a4';

    draw('M77 94 Q56 97 47 121 L12 223 49 241 91 157 105 109Z', brushedFleece);
    draw('M223 94 Q244 97 253 121 L288 223 251 241 209 157 195 109Z', brushedFleece);
    draw('M13 219 53 237 46 256 7 238Z M287 219 247 237 254 256 293 238Z', flatRib);
    draw('M117 75 77 94 Q77 126 78 157 L75 242 Q150 253 225 242 L222 157 Q223 126 223 94 L183 75Z', brushedFleece);
    draw('M180 77 223 94 Q223 116 222 138 L202 127 171 98Z', lightPlaid);
    seam('M177 98 204 124 220 134');

    draw('M116 84 Q103 55 110 34 Q121 13 150 12 Q179 13 190 34 Q197 55 184 84 L150 107Z', brushedFleece);
    draw('M122 78 Q111 54 119 36 Q129 22 150 22 Q171 22 181 36 Q189 54 178 78 L150 98Z', lightPlaid, stitch, 1.2);
    draw('M125 76 Q118 53 124 39 Q132 28 150 28 Q168 28 176 39 Q182 53 175 76 L150 93Z', '#929292', stitch, 1);

    draw('M113 180 H147 V230 H91 L88 216 Q104 203 113 180Z', lightPlaid);
    draw('M187 180 H153 V230 H209 L212 216 Q196 203 187 180Z', brushedFleece);
    draw('M115 185 Q104 206 94 216 M185 185 Q196 206 206 216', null, ink, 1.4);
    seam('M119 185 H142 V225 H95');
    draw('M76 236 Q150 246 224 236 L226 253 Q150 265 74 253Z', flatRib);
    draw('M147 105 150 107 153 105 V257 H147Z', fleece, stitch, 1.15);
    draw('M150 110 V254', null, ink, 1);
    draw('M148.7 116 H151.3 V126 H148.7Z', rib, ink, 1);
  }

  ctx.fillStyle = '#f7f7f7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.beginPath();
  for (let x = 12; x < canvas.width; x += 18) { ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); }
  for (let y = 6; y < canvas.height; y += 18) { ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); }
  ctx.strokeStyle = '#e7e7e7';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.translate(127.5, 21);
  ctx.scale(1.15, 1.15);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const designs = { overshirt, pullover, 'zip-up': zipUp };
  (designs[designId] ?? overshirt)();
  return canvas.toDataURL();
}
