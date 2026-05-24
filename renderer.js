/* DecayRenderer — JS port of DecayRenderer.sol for off-chain preview.
   Output is byte-identical to the contract (uses keccak256 of the same preimage). */

(function (global) {
  const SHATTER_THRESHOLD = 1000;

  const PALETTES = [
    ["04050b", "ff2bd6", "fb7185", "151024", "f8fafc", "050816", "f472b6"],
    ["09070a", "ff3864", "ef4444", "171016", "fbbf24", "07040a", "fb7185"],
    ["020617", "f43f5e", "8b5cf6", "07131e", "e2e8f0", "02040a", "a3e635"],
    ["060606", "f97316", "f43f5e", "14100e", "fafafa", "030303", "fdba74"],
    ["030712", "c084fc", "f472b6", "111827", "f9a8d4", "05010b", "67e8f9"],
    ["05030a", "f43f5e", "38bdf8", "1e1b4b", "f5f5f4", "050207", "d946ef"],
    ["020204", "eab308", "f43f5e", "111111", "f4f4f5", "070707", "06b6d4"],
  ];

  const PALETTE_NAMES = [
    "Magenta Bone", "Alarm Rust", "Violet Cut", "Ember Wound",
    "Ghost Bruise", "Rose Static", "Gold Sepsis",
  ];

  function seedOf(id) {
    // keccak256(abi.encodePacked("decay.md", uint256(id)))
    const tag = utf8ToBytes("decay.md");
    const idBytes = uint256ToBytes(id);
    const buf = new Uint8Array(tag.length + idBytes.length);
    buf.set(tag, 0);
    buf.set(idBytes, tag.length);
    const hex = sha3_256_keccak(buf);
    return hexToBytes(hex);
  }

  function utf8ToBytes(s) {
    return new TextEncoder().encode(s);
  }

  function uint256ToBytes(n) {
    const out = new Uint8Array(32);
    let big = BigInt(n);
    for (let i = 31; i >= 0; i--) {
      out[i] = Number(big & 0xffn);
      big >>= 8n;
    }
    return out;
  }

  function hexToBytes(hex) {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) {
      out[i] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return out;
  }

  function sha3_256_keccak(bytes) {
    // js-sha3 exposes window.keccak256
    return global.keccak256(bytes);
  }

  function tier(views) {
    if (views < 50) return 0;
    if (views < 200) return 1;
    if (views < 500) return 2;
    if (views < 800) return 3;
    return 4;
  }

  function stateLabel(views) {
    const t = tier(views);
    return ["PRISTINE", "MARKED", "WOUNDED", "FADING", "SHATTERING"][t];
  }

  function palette(index, t) {
    const p = [...PALETTES[index]];
    if (t >= 3) {
      p[0] = "1a0410";
      p[4] = "fb7185";
    }
    return p;
  }

  function paletteName(index) {
    return PALETTE_NAMES[index];
  }

  function n(seed, offset, base, spread) {
    return base + (seed[offset % 32] % spread);
  }

  function padded(id) {
    const s = String(id);
    return s.length >= 4 ? s : "0".repeat(4 - s.length) + s;
  }

  function defs(p, t) {
    const scanW = t >= 3 ? "4" : "8";
    const scanOp = t >= 3 ? "32" : "14";
    return (
      "<defs>" +
      `<radialGradient id="bg" cx="50%" cy="42%" r="64%"><stop offset="0%" stop-color="#${p[5]}"/><stop offset="45%" stop-color="#${p[3]}"/><stop offset="100%" stop-color="#010104"/></radialGradient>` +
      `<linearGradient id="skin" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#020208"/><stop offset=".45" stop-color="#${p[0]}"/><stop offset="1" stop-color="#000"/></linearGradient>` +
      `<linearGradient id="edge" x1="0" x2="1"><stop stop-color="#${p[1]}"/><stop offset=".5" stop-color="#${p[6]}"/><stop offset="1" stop-color="#${p[2]}"/></linearGradient>` +
      `<pattern id="scan" width="${scanW}" height="${scanW}" patternUnits="userSpaceOnUse"><path d="M0 0H8" stroke="#${p[4]}" stroke-opacity=".${scanOp}"/></pattern>` +
      `<filter id="glow"><feGaussianBlur stdDeviation="3"/></filter>` +
      "</defs>"
    );
  }

  function corruptionBars(seed, p) {
    let out = "";
    for (let i = 0; i < 5; i++) {
      const y = 180 + (seed[(i + 9) % 32] % 500);
      const h = 2 + (seed[(i + 14) % 32] % 6);
      out += `<rect x="0" y="${y}" width="900" height="${h}" fill="#${i % 2 === 0 ? p[1] : p[2]}" opacity=".35"/>`;
    }
    return out;
  }

  function atmosphere(seed, p, t) {
    return (
      `<rect width="900" height="900" fill="#010104"/>` +
      `<rect width="900" height="900" fill="url(#bg)"/>` +
      `<rect width="900" height="900" fill="url(#scan)" opacity=".82"/>` +
      (t >= 2 ? corruptionBars(seed, p) : "") +
      `<g stroke="#${p[3]}" stroke-width="1" opacity=".38"><path d="M0 268H900M0 632H900M268 0V900M632 0V900"/></g>`
    );
  }

  function portrait(seed, p, t) {
    const edgeStroke = t === 0 ? "" : ` stroke-dasharray="22 6 4 12"`;
    const crown = n(seed, 4, 176, 36);
    const jaw = n(seed, 5, 664, 42);
    const cheek = n(seed, 6, 300, 56);
    const eyeR = t >= 4 ? "10" : "26";
    const haloOp = t >= 2 ? "42" : "82";
    const innerOp = t >= 3 ? "22" : "44";
    const strokeW = t >= 3 ? "2" : "4";
    return (
      `<g><path d="M450 ${crown}L568 238L626 ${cheek}L604 548L520 ${jaw}L450 724L380 ${jaw}L296 548L274 ${cheek}L332 238Z" fill="url(#skin)" stroke="url(#edge)" stroke-width="${strokeW}"${edgeStroke}/>` +
      `<path d="M450 340V578M414 514H486" stroke="#${p[4]}" stroke-opacity=".${innerOp}" stroke-width="2"/>` +
      `<circle cx="450" cy="464" r="${eyeR}" fill="#000"/>` +
      (t < 4 ? `<circle cx="450" cy="464" r="26" fill="none" stroke="#${p[1]}" stroke-opacity=".${haloOp}" stroke-width="2"/>` : "") +
      `</g>`
    );
  }

  function cracks(seed, p, t) {
    const count = 2 + t * 2;
    const op = t >= 3 ? "32" : "18";
    let out = "";
    for (let i = 0; i < count; i++) {
      const x1 = 280 + (seed[(i * 3) % 32] % 340);
      const y1 = 240 + (seed[(i * 3 + 1) % 32] % 440);
      const x2 = 280 + (seed[(i * 3 + 2) % 32] % 340);
      const y2 = 240 + (seed[(i * 5) % 32] % 440);
      out += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#fff" stroke-opacity=".${op}" stroke-width="1"/>`;
    }
    return `<g stroke-linecap="round">${out}</g>`;
  }

  function holes(seed, t) {
    const count = t * 4;
    let out = "";
    for (let i = 0; i < count; i++) {
      const x = 300 + (seed[(i * 2) % 32] % 300);
      const y = 260 + (seed[(i * 2 + 1) % 32] % 420);
      const w = 4 + (seed[(i + 7) % 32] % 16);
      const h = 4 + (seed[(i + 11) % 32] % 10);
      out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#000"/>`;
    }
    return out;
  }

  function shatterFracture(p) {
    return (
      `<g stroke="#${p[1]}" stroke-width="1" fill="none" opacity=".7">` +
      `<path d="M450 176L320 360L260 540L380 700M450 176L580 360L640 540L520 700"/>` +
      `<path d="M280 420L620 460M310 540L590 520"/>` +
      `</g>`
    );
  }

  function wounds(seed, p, t) {
    if (t === 0) return "";
    const c = cracks(seed, p, t);
    if (t === 1) return c;
    return c + holes(seed, t) + (t >= 4 ? shatterFracture(p) : "");
  }

  function telemetry(id, views, totalSupply, maxSupply, p) {
    const integrity = views >= SHATTER_THRESHOLD ? 0 : Math.floor(((SHATTER_THRESHOLD - views) * 100) / SHATTER_THRESHOLD);
    return (
      `<g font-family="ui-monospace, Menlo, monospace" font-size="12" letter-spacing="3">` +
      `<text x="450" y="118" text-anchor="middle" fill="#${p[4]}" font-size="30" letter-spacing="10">decay.md</text>` +
      `<text x="450" y="148" text-anchor="middle" fill="#${p[1]}" font-size="13" letter-spacing="5">ID/${padded(id)} / ${stateLabel(views)}</text>` +
      `<text x="106" y="820" fill="#${p[1]}">VIEWS ${views}/${SHATTER_THRESHOLD}</text>` +
      `<text x="106" y="840" fill="#${p[2]}">INTEGRITY ${integrity}%</text>` +
      `<text x="794" y="820" text-anchor="end" fill="#${p[4]}">SURVIVORS ${totalSupply}/${maxSupply}</text>` +
      `<text x="794" y="840" text-anchor="end" fill="#${p[2]}">EVERY VIEW · ANOTHER WOUND</text>` +
      `</g>`
    );
  }

  function svg(id, views, totalSupply, maxSupply) {
    const seed = seedOf(id);
    const t = tier(views);
    const p = palette(seed[0] % 7, t);
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 900" shape-rendering="crispEdges">` +
      defs(p, t) +
      atmosphere(seed, p, t) +
      portrait(seed, p, t) +
      wounds(seed, p, t) +
      telemetry(id, views, totalSupply, maxSupply, p) +
      `</svg>`
    );
  }

  function meta(id, views, totalSupply, maxSupply) {
    const seed = seedOf(id);
    const t = tier(views);
    const integrity = views >= SHATTER_THRESHOLD ? 0 : Math.floor(((SHATTER_THRESHOLD - views) * 100) / SHATTER_THRESHOLD);
    return {
      id,
      paletteName: paletteName(seed[0] % 7),
      tier: t,
      state: stateLabel(views),
      views,
      integrity,
      totalSupply,
      maxSupply,
    };
  }

  global.DecayRenderer = { svg, meta, tier, stateLabel, paletteName, SHATTER_THRESHOLD };
})(window);
