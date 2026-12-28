/* Makes the other files in this folder from the original packages:
 *
 *   npm install --ignore-scripts tesseract.js-core@6.1.2 @tesseract.js-data/eng@1.0.0 pdfjs-dist@3.11.174 fflate@0.8.4
 *   node vendor/build.js path/to/node_modules
 *
 * letters.js holds a network of our own and is made apart:
 *
 *   npm install --ignore-scripts assemblyscript@0.28.21
 *   npx asc vendor/letters/sums.ts -o sums.wasm -O3 --noAssert --runtime stub --enable simd --initialMemory 16
 *   node vendor/build.js --letters sums.wasm network.bin
 *
 * Each library is put inside a function. A page opened by double-click may not
 * load worker files, but it can start a worker from the text of a function.
 */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');

const [, , from, ...files] = process.argv;
if (!from) { console.log('Say where node_modules is: node vendor/build.js path/to/node_modules'); process.exit(1); }
if (from === '--letters') {
  const [sums, network] = files.map((file) => zlib.gzipSync(fs.readFileSync(file), { level: 9 }));
  write('letters.js', 'A small network that reads the lines of class schedules and blurry lessons (js/reading/letters.js).\n * It comes from PaddleOCR and was trained further. Its sums are vendor/letters/sums.ts, compiled.', [['sums', sums], ['network', network]]);
  process.exit();
}
const text = (file) => fs.readFileSync(path.join(from, file), 'utf8').replace(/\r\n/g, '\n').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n');
const bytes = (file) => fs.readFileSync(path.join(from, file));
const once = (source, old, now) => { if (source.split(old).length !== 2) throw new Error(`Expected exactly one: ${old}`); return source.replace(old, () => now); };

/** `parts` are [name, source of a library] or [name, bytes], all put in Isk.vendor. */
function write(file, about, parts) {
  const body = parts.map(([name, value]) => (typeof value === 'string'
    ? `  vendor.${name} = function (module, exports) {\n${value}\n  };`
    : `  vendor.${name} = '${value.toString('base64')}';`)).join('\n');
  const out = `/* ${about}\n * Made by vendor/build.js. Licences: vendor/LICENSES.txt */\n(function (Isk) {\n  const vendor = Isk.vendor = Isk.vendor || {};\n${body}\n})(globalThis.Isk = globalThis.Isk || {});\n`;
  fs.writeFileSync(path.join(__dirname, file), out);
  console.log(file, `${(out.length / 1e6).toFixed(2)} MB`);
}

const core = 'tesseract.js-core/tesseract-core', pack = (file) => zlib.gzipSync(bytes(file), { level: 9 });
write('unzip.js', 'fflate 0.8.4 opens .pptx and .docx files and the packed data next to it.', [['unzip', text('fflate/umd/index.js')]]);
write('pdf.js', 'PDF.js 3.11.174 (legacy build) opens PDF files.\n * One change: the worker also passes on the real name of each font, which tells bold words.', [
  ['pdf', text('pdfjs-dist/legacy/build/pdf.min.js')],
  ['pdfWorker', once(text('pdfjs-dist/legacy/build/pdf.worker.min.js'), '{fontFamily:e.fallbackName,', '{fontName:e.name,fontFamily:e.fallbackName,')],
]);
write('ocr-fast.js', 'Tesseract 5 (tesseract.js-core 6.1.2) reads text in pictures. For devices with SIMD, which is nearly all.', [['ocr', text(`${core}-simd-lstm.js`)], ['ocrData', pack(`${core}-simd-lstm.wasm`)]]);
write('ocr-plain.js', 'Tesseract 5 (tesseract.js-core 6.1.2) reads text in pictures. For older devices.', [['ocr', text(`${core}-lstm.js`)], ['ocrData', pack(`${core}-lstm.wasm`)]]);
write('english.js', 'What Tesseract knows about letters and English words (tessdata "best", integer).', [['english', bytes('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz')]]);

const licence = (name) => text(`${name}/LICENSE`).trim();
fs.writeFileSync(path.join(__dirname, 'LICENSES.txt'), `The files in this folder come from other projects. Thank you.

pdf.js       PDF.js 3.11.174, (c) Mozilla Foundation, Apache License 2.0
             https://github.com/mozilla/pdf.js
             Changed: the worker also passes on the real name of each font.
ocr-*.js     Tesseract OCR 5 (c) Google Inc. and others, Apache License 2.0
             https://github.com/tesseract-ocr/tesseract
             built for the web by tesseract.js-core 6.1.2, Apache License 2.0
             https://github.com/naptha/tesseract.js-core
english.js   English data for Tesseract (tessdata_best), Apache License 2.0
             https://github.com/tesseract-ocr/tessdata_best
             packed by @tesseract.js-data/eng 1.0.0, MIT License
letters.js   PP-OCRv5 mobile, for English (en_PP-OCRv5_mobile_rec),
             (c) PaddlePaddle Authors, Apache License 2.0
             https://github.com/PaddlePaddle/PaddleOCR
             Changed: trained further on lines of class schedules and lessons, for
             gray pictures and fewer signs, with weights of one byte.
unzip.js     fflate 0.8.4, (c) Arjun Barrett, MIT License
             https://github.com/101arrowz/fflate

------------------------------------------------------------------------
fflate (MIT License)
------------------------------------------------------------------------

${licence('fflate')}

------------------------------------------------------------------------
Apache License 2.0 (PDF.js, Tesseract OCR, tesseract.js-core, tessdata, PaddleOCR)
------------------------------------------------------------------------

${licence('tesseract.js-core')}
`);
