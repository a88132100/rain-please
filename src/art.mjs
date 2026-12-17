// Original ink shapes and hatching. No external fonts, services, images or sound samples.
const iterate = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
export function landscape(scene) {
  let state = 21871;
  const unit = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const isWet = scene === 'rain';
  const ink = isWet ? '#113e3c' : '#222c2a';
  const art = isWet
    ? [
        '<rect width="600" height="184" fill="#a6d2c8"/>',
        '<path d="M0 74L67 38 105 51 180 12 231 54 300 16 367 52 401 43 475 61 572 16 600 30V184H0Z" fill="#83b6ad"/>',
        '<path d="M0 43L80 66 112 58 169 87 251 40 309 71 349 58 399 75 446 53 481 64 540 35 600 9V183H0Z" fill="#5f9792"/>',
        '<path d="M0 79L41 62 59 68 137 45 236 96 350 115 397 93 460 82 589 50 600 54V184H0Z" fill="#387774"/>',
        '<path d="M0 126L600 114V184H0Z" fill="#7eafa5"/>',
        iterate(94, () => {
          const x = unit() * 600,
            y = 126 + 58 * unit();
          return (
            '<path d="M' +
            x +
            ' ' +
            y +
            'h' +
            unit() * 75 +
            '" stroke="' +
            (unit() > 0.4 ? '#b5dbcd' : '#417a73') +
            '" stroke-width=".9"/>'
          );
        }),
        ...[0, 1].map((layer) =>
          iterate(layer ? 74 : 143, (i) => {
            const x = i * (layer ? 8.4 : 4.3) - 3 + unit() * 5;
            const edge = Math.abs(x - 306) / 306;
            const y = 119 + layer * 16 + (x < 305 ? 6 : 0) - Math.cos(x / 38) * 2;
            const h = (0.14 + edge ** 1.8) * (23 + unit() * 90) * (layer ? 1.0 : 0.65);
            if (edge < 0.19 + 0.31 * layer) return '';
            return (
              '<g transform="translate(' +
              x +
              ',' +
              y +
              ') scale(' +
              h / 80 +
              ')" fill="' +
              (layer ? ink : '#265d56') +
              '"><path d="M0 -83L-6 -59 -2 -62 -11 -46 -5 -49 -16 -27 -8 -31 -21 -8 -10 -12 -22 0H19L8 -14 18 -8 6 -34 15 -28 5 -50 10 -46 2 -63 5 -60Z"/></g>'
            );
          })
        ),
        '<path fill="#113e3c" d="M0 125L143 131 210 143 0 135ZM600 114L491 121 433 127 346 142 600 131Z"/>',
        iterate(24, () => {
          let x = unit() * 600,
            y = 140 + unit() * 51,
            r = 3 + unit() * 12;
          return (
            '<ellipse cx="' +
            x +
            '" cy="' +
            y +
            '" rx="' +
            r +
            '" ry="' +
            r / 6 +
            '" stroke="#d0eee0" opacity=".59" fill="none"/>'
          );
        }),
        iterate(365, () => {
          const x = unit() * 638,
            y = unit() * 224 - 35,
            len = 5 + unit() * 33;
          return (
            '<path d="M' +
            x +
            ' ' +
            y +
            'l-' +
            len * 0.36 +
            ' ' +
            len +
            '" fill="none" stroke="#e1f7eb" stroke-width="' +
            (0.35 + unit() * 0.98) +
            '" opacity="' +
            (0.26 + unit() * 0.63) +
            '"/>'
          );
        }),
      ]
    : [
        '<rect width="600" height="184" fill="#e6ad82"/>',
        '<circle cx="377" cy="72" r="64" fill="#ffe8b6"/>',
        iterate(84, () => {
          const x = unit() * 620,
            y = unit() * 165;
          return (
            '<path d="M' +
            x +
            ' ' +
            y +
            'h' +
            unit() * 75 +
            '" stroke="#8f4428" opacity=".23" stroke-width=".6"/>'
          );
        }),
        '<path fill="#bb7758" d="M0 162L39 139 123 151 171 134 236 140 306 110 418 150 484 129 512 136 579 107 600 99V184H0Z"/>',
        '<path fill="#8a5949" d="M0 184V139L43 153 68 147 151 165 203 135 323 168 392 143 459 156 511 140 550 147 600 134V184Z"/>',
        '<g fill="none" stroke="#37332f" stroke-linejoin="round"><path d="M86 53Q96 50 101 56Q104 48 116 46M131 73Q137 69 145 76Q149 67 160 68M42 81Q48 79 52 83Q53 78 62 77" stroke-width="2"/></g>',
        '<g fill="' +
          ink +
          '"><path d="M-7 116L51 133 91 134 175 149 232 151 322 155 375 152 433 155 484 146 534 147 600 125V153L552 154 480 165 404 166 350 164 291 170 217 163 147 155 68 146 0 129Z"/>',
        '<path d="M-6 169L120 147 133 150 66 167 14 184H-6ZM61 137L14 104 0 89V82L23 103 77 138ZM467 152L521 125 554 91 549 106 522 132 497 149ZM529 120L600 94 600 103 526 125ZM537 143L578 112 565 131Z"/>',
        // Bent tarsi, near and far toes.
        '<path d="M297 116L288 139 297 154 280 156 268 161 270 155 290 152 279 139 285 115ZM325 107L320 137 335 151 353 155 349 160 335 155 325 157 311 159 314 154 329 151 311 137 313 117Z"/>',
        // Body, layered remiges and the high crown.
        '<path d="M135 151L204 111Q227 83 275 68Q296 61 307 46Q326 12 364 37Q376 45 378 51Q401 52 419 64Q399 61 379 64Q397 67 410 70Q380 70 369 71L361 90 358 83 354 98 351 94Q346 112 329 119L333 115Q308 133 266 131L259 135 263 129 231 129 234 127 180 147 185 143 142 158 162 148Z"/>',
        '<path d="M284 93L165 138 138 136 194 112 186 111 246 83ZM327 37Q306 41 294 54L302 51 283 61 303 58 320 51Z"/></g>',
        '<circle cx="357" cy="49" r="3.6" fill="#e9b694"/><circle cx="358" cy="49" r="2.1" fill="#121f20"/><circle cx="356.7" cy="48" r=".85" fill="#fff1c5"/>',
        '<g fill="none" stroke="#bd9376" stroke-width="1.3"><path d="M196 116Q261 77 297 75Q323 76 312 95Q310 108 281 116M216 120L270 101M191 135L255 115 303 99M210 123L272 106M246 101Q267 89 286 88M375 57Q397 54 412 62M331 40Q338 34 347 36"/></g>',
        iterate(21, () => {
          const x = 301 + 60 * unit(),
            y = 55 + 14 * unit();
          return (
            '<path d="M' +
            x +
            ' ' +
            y +
            'l-6 7" stroke="#ecbd85" opacity=".36" stroke-width=".8"/>'
          );
        }),
      ];
  const svg = art.join('').replace(/\d+\.\d{3,}/g, (n) => Number(n).toFixed(2));
  return (
    '<svg viewBox="0 0 600 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    svg +
    '</svg>'
  );
}
