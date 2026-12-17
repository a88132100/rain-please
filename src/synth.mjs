// Procedural sound design. All time arguments are in seconds, frequencies in Hz.
// Each scene has its own xorshift32 stream so adding one does not perturb another.
export const rate = 48000;
const tau = 2 * Math.PI;
const bell = (z) => Math.exp(-z * z);
const rise = (x) => 1 - Math.exp(-Math.max(0, x));
const env = (t, attack, decay) => rise(t / attack) * Math.exp(-t / decay);
function resonator(hz, q) {
  // Constant skirt bandpass. Unit RMS compensation keeps narrow bands audible.
  const w = (tau * hz) / rate,
    a = Math.sin(w) / (2 * q);
  const a1 = (2 * Math.cos(w)) / (1 + a),
    a2 = (a - 1) / (1 + a),
    b = Math.sqrt(a) / (1 + a);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  return (x) => {
    const y = b * (x - x2) + a1 * y1 + a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

export function synth({ id, duration }) {
  let seed = 75537;
  for (const c of id) seed = (Math.imul(seed, 33) ^ c.charCodeAt(0)) >>> 0;
  function random() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  }
  const span = (a, b) => a + (b - a) * random();
  const white = () => random() + random() + random() - 1.5;
  const out = new Float64Array(Math.round(duration * rate));
  function event(at, len, voice) {
    const start = Math.round(at * rate);
    const end = Math.min(start + Math.ceil(len * rate), out.length);
    for (let i = start; i < end; i++) {
      const t = (i - start) / rate;
      out[i] += voice(t) * Math.min(1, (end - i) / 144);
    }
  }
  function noise(at, len, hz, q, shape) {
    const filter = resonator(hz, q);
    event(at, len, (t) => shape(t) * filter(white()));
  }
  function burst(at, hz, q, gain, decay, attack = 0.0006) {
    noise(at, decay * 6, hz, q, (t) => gain * env(t, attack, decay));
  }
  function tone(at, hz, gain, decay, bend = 0, attack = 0.0005) {
    const phase = random() * tau;
    event(
      at,
      decay * 7,
      (t) =>
        gain *
        env(t, attack, decay) *
        Math.sin(phase + tau * hz * (t + bend * 0.024 * rise(t / 0.024)))
    );
  }
  function strike(at, base, gain, decay, ratios) {
    ratios.forEach((ratio, i) => {
      if (base * ratio < 15500)
        tone(at, base * ratio, gain / (1 + i * 0.64), decay / (1 + 0.4 * i), 0.006);
    });
    burst(at, Math.min(7900, base * 2.1), 1, gain * 0.7, 0.006);
  }
  function scatter(at, len, count, particle) {
    for (let i = 0; i < count; i++) particle(at + len * random());
  }
  switch (id) {
    case 'rain':
      for (const [hz, g] of [
        [270, 0.032],
        [920, 0.06],
        [2800, 0.076],
        [6900, 0.046],
        [11200, 0.018],
      ])
        noise(
          0,
          duration,
          hz,
          0.7,
          (t) => g * (1 + 0.12 * Math.sin(3 * t) + 0.14 * bell((t - 3.1) * 2))
        );
      scatter(0, duration, 730, (t) => {
        const pitch = span(550, 5500),
          g = 0.025 + 0.29 * random() ** 7;
        burst(t, pitch, span(2, 10), g, span(0.006, 0.038));
        burst(t, pitch * 1.78, 2, g * 0.8, 0.002);
      });
      for (const t of [0.23, 0.81, 1.825, 2.34, 2.57, 3.54, 4.14]) {
        const f = span(370, 1240);
        tone(t, f, 0.115, 0.031, -0.42);
        burst(t, f, 5, 0.23, 0.026);
        burst(t + 0.008, f * 4, 1, 0.13, 0.013);
      }
      break;
    case 'wind': {
      const gust = (t) =>
        0.17 + 0.86 * bell((t - 1.19) / 0.61) + 0.6 * bell((t - 3.16) / 0.82);
      for (const [hz, g] of [
        [83, 0.24],
        [170, 0.32],
        [300, 0.13],
        [920, 0.06],
        [2400, 0.023],
      ]) {
        const phase = span(0, 6);
        noise(
          0,
          duration,
          hz,
          0.89,
          (t) => g * gust(t) * (1 + 0.1 * Math.sin(t * 15 + phase) + 0.14 * Math.sin(8 * t))
        );
      }
      for (const [hz, x] of [
        [412, 1],
        [475, 1.48],
        [353, 2.87],
        [396, 3.36],
      ])
        noise(0, duration, hz, 38, (t) => 0.12 * bell((t - x) / 0.57));
      break;
    }
    case 'thunder':
      for (const [t, g] of [
        [0.04, 0.77],
        [0.072, 1],
        [0.156, 0.72],
        [0.291, 0.53],
        [0.425, 0.54],
        [0.87, 0.32],
        [1.44, 0.22],
        [2.36, 0.17],
      ]) {
        burst(t, 64, 0.96, g * 1.4, 0.48, 0.012);
        burst(t, 141, 1.6, g * 0.73, 0.35, 0.008);
        burst(t, 470, 0.86, g ** 2 * 0.82, 0.16);
        burst(t, 2100, 0.6, g ** 3 * 0.75, 0.045);
      }
      scatter(0.08, 3.7, 46, (t) =>
        burst(t, span(48, 112), 1.8, 0.65 * Math.exp(-t / 1.5), span(0.12, 0.44), 0.034)
      );
      break;
    case 'surf':
      for (const [hz, g, center, w] of [
        [108, 0.17, 1.06, 0.86],
        [310, 0.19, 1.3, 0.72],
        [1100, 0.16, 1.64, 0.81],
        [3900, 0.11, 2, 1.04],
        [8100, 0.057, 2.34, 1.18],
      ])
        noise(
          0,
          duration,
          hz,
          0.68,
          (t) => g * (0.095 + bell((t - center) / w)) * (1 + 0.07 * Math.cos(11 * t))
        );
      scatter(0.68, 3.92, 920, (t) => {
        const fizz = bell((t - 2.6) / 1.35);
        burst(t, span(1000, 9750), span(1, 5), span(0.018, 0.12) * fizz, span(0.003, 0.04));
      });
      break;
    case 'hearth':
      for (const hz of [128, 217, 490, 1530])
        noise(
          0,
          duration,
          hz,
          1,
          (t) => (hz < 450 ? 0.072 : 0.022) * (1 + 0.14 * Math.cos(11 * t))
        );
      scatter(0, duration, 310, (t) => {
        const g = 0.045 + 0.43 * random() ** 6;
        burst(t, span(900, 6500), 1.12, g, span(0.002, 0.009), 0.00016);
        if (g > 0.32) {
          burst(t, span(270, 780), 1.33, g, 0.018);
          burst(t + 0.009, 4100, 1.53, g * 0.36, 0.004);
        }
      });
      break;
    case 'wood':
    case 'gravel':
      for (const [t, g] of [
        [0.09, 1],
        [0.69, 0.87],
        [1.29, 0.98],
        [1.92, 0.91],
      ]) {
        const heel = t + span(-0.016, 0.02);
        const toe = heel + span(0.064, 0.118);
        burst(heel, 102, 1, g * 0.78, 0.064, 0.006);
        burst(toe, 149, 1.4, g * 0.58, 0.062, 0.012);
        burst(heel - 0.04, 920, 1.8, g * 0.095, 0.072, 0.024);
        burst(toe + 0.048, 1350, 1.4, g * 0.11, 0.065, 0.019);
        if (id === 'wood') {
          strike(heel, span(125, 147), g * 0.49, 0.086, [1, 1.411, 2.47, 4.9, 7.13]);
          burst(toe, span(460, 790), 1.08, g * 0.39, 0.048, 0.003);
          burst(toe + 0.104, 2175, 2.1, g * 0.065, 0.046, 0.012);
          burst(heel + 0.019, 103, 5, g * 0.21, 0.117, 0.01);
          burst(toe + 0.102, span(390, 700), 13, g * 0.051, 0.044, 0.016);
        } else {
          burst(heel + 0.017, 431, 1, g * 0.43, 0.068, 0.011);
          for (let i = 0; i < 70; i++) {
            const phase = random();
            const at = (i % 2 === 0 ? heel : toe) + phase * 0.284;
            burst(
              at,
              span(355, 5700),
              span(1.7, 5.4),
              g * span(0.05, 0.4) * (1.03 - phase * 0.77),
              span(0.002, 0.012)
            );
            if (i % 7 === 0) burst(at + 0.044, span(520, 2200), 3, g * 0.14, 0.015);
          }
        }
      }
      break;

    case 'keys':
      for (const [t, g] of [
        [0.08, 1],
        [0.67, 0.89],
        [1.05, 0.32],
      ]) {
        for (let i = 0; i < 18; i++) {
          const at = t + 0.24 * random() ** 1.65;
          const base = [1438, 1894, 2317, 2710][i % 4] * span(0.998, 1.002);
          strike(at, base, g * span(0.11, 0.46), span(0.035, 0.137), [1, 1.89, 2.69, 3.16]);
          burst(at, 604, 1.6, g * 0.18, 0.012);
        }
      }
      break;
    case 'paper':
      for (const [at, d, g] of [
        [0.14, 0.088, 0.26],
        [0.54, 0.18, 0.65],
        [0.81, 0.098, 0.5],
        [1.08, 0.054, 1],
      ]) {
        for (const hz of [410, 1430, 3900, 8300])
          noise(
            0,
            duration,
            hz,
            1.4,
            (t) => g * bell((t - at) / d) * (hz === 8300 ? 0.27 : 0.64)
          );
        scatter(at - d, 2 * d, 86, (t) =>
          burst(t, span(510, 6200), 1.5, g * random() * 0.54, 0.004)
        );
      }
      burst(1.08, 268, 1, 1.5, 0.056);
      break;
    case 'door': {
      let phase = 0;
      const grain = resonator(1200, 3);
      event(0.086, 1.47, (t) => {
        phase +=
          (tau / rate) *
          (457 +
            123 * bell((t - 0.55) / 0.34) -
            115 * t +
            26 * Math.sin(21 * t) +
            74 * white());
        const amp = bell((t - 0.34) / 0.22) + 0.7 * bell((t - 0.89) / 0.26);
        return (
          amp *
          (0.18 + 0.82 * Math.sin(t * 63 + 5 * Math.cos(9 * t)) ** 2) *
          (0.23 * Math.tanh(4 * Math.sin(phase)) +
            0.17 * Math.sin(3 * phase) +
            0.26 * grain(white()))
        );
      });
      burst(0.716, 185, 1.4, 0.34, 0.263, 0.27);
      strike(1.48, 91, 1, 0.155, [1, 1.68, 2.37, 4.14]);
      burst(1.48, 173, 1.15, 1.33, 0.089);
      burst(1.491, 470, 1, 0.73, 0.047);
      strike(1.532, 754, 0.47, 0.031, [1, 2.65, 4.91]);
      strike(1.61, 677, 0.3, 0.021, [1, 2.8, 5.2]);
      break;
    }
    case 'chime':
      strike(0.048, 978, 0.63, 0.634, [1, 1.486, 2.012, 2.79, 4.18, 6.22]);
      tone(0.048, 981.17, 0.31, 0.674);
      tone(0.048, 1964, 0.18, 0.38);
      break;
    case 'glass':
      burst(0.063, 670, 0.95, 0.87, 0.044);
      burst(0.063, 3920, 0.89, 0.87, 0.064);
      strike(0.06, 1070, 0.56, 0.112, [1, 2.107, 3.41, 4.68]);
      for (let i = 0; i < 56; i++) {
        const size = random();
        const pitch = span(1450, 2510) + 4350 * (1 - size);
        let at = 0.088 + 0.59 * random() ** 2;
        let step = span(0.039, 0.247);
        for (let k = 0; k < 4; k++) {
          strike(
            at,
            pitch * span(0.988, 1.012),
            (0.055 + 0.32 * size) * 0.55 ** k,
            0.092 * size + 0.022,
            [1, 1.72, 2.54]
          );
          at += step;
          step *= 0.61;
        }
      }
      break;
    case 'crow':
      for (const [at, length, pitch, amp] of [
        [0.11, 0.59, 458, 0.93],
        [1.04, 0.67, 417, 1],
      ]) {
        const filters = [710, 1390, 2480, 3890].map((hz) => resonator(hz, 2.3));
        let phase = 0,
          jitter = 0;
        event(at, length, (t) => {
          const u = t / length;
          jitter = 0.94 * jitter + 0.022 * white();
          phase +=
            ((tau * pitch) / rate) *
            (0.83 +
              0.24 * rise(u * 28) -
              0.16 * u -
              0.23 * u ** 6 +
              0.014 * Math.sin(41 * t) +
              jitter);
          const buzz =
            Math.tanh(3.4 * Math.sin(phase)) +
            0.64 * Math.sin(phase * 2) +
            0.4 * Math.sin(0.5 * phase);
          const voice =
            (buzz + 0.93 * white()) *
            (1 + 0.23 * Math.sin(217 * t) + 0.16 * Math.sin(152 * t));
          const [a, b, c, d] = filters.map((filter) => filter(voice));
          return (
            amp *
            rise(u * 22) *
            rise((1 - u) * 12) *
            (1 - 0.52 * u) *
            (0.31 * a + 0.72 * b + 0.44 * c + 0.14 * d)
          );
        });
      }
      break;
    default:
      throw Error('No synthesizer for ' + id);
  }
  // A small amount of early reflection keeps hard transients out of an anechoic space.
  const source = out.slice();
  for (const [delay, gain] of [
    [0.0153, 0.148],
    [0.0224, -0.086],
    [0.0391, 0.056],
    [0.061, 0.037],
    [0.091, 0.024],
  ]) {
    const n = Math.round(delay * rate);
    for (let i = n; i < out.length; i++) out[i] += source[i - n] * gain;
  }
  let peak = 0;
  const bed = ['rain', 'wind', 'surf', 'hearth'].includes(id);
  for (let i = 0; i < out.length; i++) {
    out[i] *= Math.min(
      1,
      i / (rate * (bed ? 0.135 : 0.012)),
      (out.length - 1 - i) / (rate * (bed ? 0.29 : 0.094))
    );
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (!(peak > 0)) throw Error('Empty or invalid synthesis');
  const buffer = Buffer.alloc(44 + 2 * out.length);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(2 * rate, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(2 * out.length, 40);
  const scale = (32767 * Math.pow(10, -3 / 20)) / peak;
  out.forEach((v, i) => buffer.writeInt16LE(Math.round(v * scale), 44 + i * 2));
  return buffer;
}
