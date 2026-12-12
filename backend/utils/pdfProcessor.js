const { PDFParse } = require("pdf-parse");
const { createWorker } = require("tesseract.js");
const { createCanvas, loadImage } = require("@napi-rs/canvas");

/* =====================================================
   IMAGE PREPROCESSING FOR TABLE OCR
===================================================== */

const buildPreprocessedVariants = async (rawImageBuffer) => {
  const fallbackBuffer = Buffer.from(rawImageBuffer);

  try {
    const img = await loadImage(fallbackBuffer);
    const padding = 40;
    const width = img.width + padding * 2;
    const height = img.height + padding * 2;

    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, padding, padding);

    const imageData = ctx.getImageData(0, 0, width, height);
    const pixels = imageData.data;
    const pixelCount = width * height;
    const grayValues = new Uint8Array(pixelCount);
    const histogram = new Uint32Array(256);

    for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
      const lum = Math.round(
        0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]
      );
      grayValues[p] = lum;
      histogram[lum]++;
    }

    // Contrast stretch using 1st and 99th percentiles
    const lowTarget = Math.floor(pixelCount * 0.01);
    const highTarget = Math.floor(pixelCount * 0.99);
    let cumulative = 0;
    let lowClip = 0;
    let highClip = 255;

    for (let v = 0; v < 256; v++) {
      cumulative += histogram[v];
      if (cumulative >= lowTarget) {
        lowClip = v;
        break;
      }
    }

    cumulative = 0;
    for (let v = 255; v >= 0; v--) {
      cumulative += histogram[v];
      if (cumulative >= pixelCount - highTarget) {
        highClip = v;
        break;
      }
    }

    const range = Math.max(1, highClip - lowClip);
    const stretchedHistogram = new Uint32Array(256);

    for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
      const stretched = Math.min(
        255,
        Math.max(0, Math.round(((grayValues[p] - lowClip) * 255) / range))
      );
      grayValues[p] = stretched;
      stretchedHistogram[stretched]++;
      pixels[i] = stretched;
      pixels[i + 1] = stretched;
      pixels[i + 2] = stretched;
      pixels[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);
    const grayscaleBuffer = canvas.toBuffer("image/png");

    // Compute Otsu threshold for binarized fallback variant
    let sum = 0;
    for (let t = 0; t < 256; t++) {
      sum += t * stretchedHistogram[t];
    }

    let sumB = 0;
    let weightB = 0;
    let maxVariance = -1;
    let otsuThreshold = 128;

    for (let t = 0; t < 256; t++) {
      weightB += stretchedHistogram[t];
      if (weightB === 0) continue;

      const weightF = pixelCount - weightB;
      if (weightF === 0) break;

      sumB += t * stretchedHistogram[t];
      const meanB = sumB / weightB;
      const meanF = (sum - sumB) / weightF;
      const variance = weightB * weightF * (meanB - meanF) * (meanB - meanF);

      if (variance > maxVariance) {
        maxVariance = variance;
        otsuThreshold = t;
      }
    }

    for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
      const bin = grayValues[p] > otsuThreshold ? 255 : 0;
      pixels[i] = bin;
      pixels[i + 1] = bin;
      pixels[i + 2] = bin;
      pixels[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);
    const binaryBuffer = canvas.toBuffer("image/png");

    return { grayscaleBuffer, binaryBuffer };
  } catch (error) {
    console.warn("Image preprocessing fallback to raw buffer:", error.message);
    return { grayscaleBuffer: fallbackBuffer, binaryBuffer: null };
  }
};

/* =====================================================
   TSV BOUNDING-BOX TABLE ROW RECONSTRUCTION
===================================================== */

const reconstructLinesFromTsv = (tsvText) => {
  if (!tsvText || typeof tsvText !== "string") {
    return "";
  }

  const lines = tsvText.split(/\r?\n/);
  if (lines.length < 2) {
    return "";
  }

  const words = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split("\t");
    if (cols.length < 12) continue;

    const level = Number(cols[0]);
    if (level !== 5) continue;

    const left = Number(cols[6]);
    const top = Number(cols[7]);
    const width = Number(cols[8]);
    const height = Number(cols[9]);
    const conf = Number(cols[10]);
    const wordText = cols.slice(11).join("\t").trim();

    if (!wordText) continue;
    // Skip low-confidence border line artifacts (e.g., "|", "_", "~")
    if (conf < 20 && /^[|_~`=\-\\\/]+$/.test(wordText)) continue;

    words.push({
      left,
      top,
      width,
      height,
      cy: top + height / 2,
      text: wordText
    });
  }

  if (words.length === 0) {
    return "";
  }

  const heights = words
    .map((w) => w.height)
    .filter((h) => h > 4 && h < 200)
    .sort((a, b) => a - b);

  const medianHeight =
    heights.length > 0 ? heights[Math.floor(heights.length / 2)] : 16;

  const rowTolerance = Math.max(8, medianHeight * 0.55);

  words.sort((a, b) => a.cy - b.cy || a.left - b.left);

  const rows = [];

  for (const word of words) {
    const lastRow = rows[rows.length - 1];
    if (lastRow && Math.abs(word.cy - lastRow.avgCy) <= rowTolerance) {
      lastRow.words.push(word);
      lastRow.avgCy =
        lastRow.words.reduce((sum, w) => sum + w.cy, 0) / lastRow.words.length;
    } else {
      rows.push({
        avgCy: word.cy,
        words: [word]
      });
    }
  }

  const columnGapThreshold = Math.max(18, medianHeight * 1.15);

  return rows
    .map((row) => {
      row.words.sort((a, b) => a.left - b.left);

      let rowLine = "";
      let prevRight = null;

      for (const word of row.words) {
        if (prevRight !== null) {
          const gap = word.left - prevRight;
          rowLine += gap >= columnGapThreshold ? " | " : " ";
        }
        rowLine += word.text;
        prevRight = word.left + word.width;
      }

      return rowLine.replace(/\s+/g, " ").trim();
    })
    .filter(Boolean)
    .join("\n");
};

/* =====================================================
   OCR QUALITY SCORING (FAVORS INTACT TABLE ROWS)
===================================================== */

const calculateOCRScore = (text) => {
  if (!text) return 0;

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return 0;

  const usefulCharacters = (text.match(/[a-zA-Z0-9]/g) || []).length;

  const multiTokenLines = lines.filter(
    (line) => line.split(/\s+/).length >= 2 && /[a-zA-Z]{2,}/.test(line)
  ).length;

  const numberedRowLines = lines.filter(
    (line) => /^\d{1,3}\b/.test(line) && /[a-zA-Z]{2,}/.test(line)
  ).length;

  const pipeStructuredLines = lines.filter((line) => line.includes(" | ")).length;

  const singleWordFragments = lines.filter(
    (line) => line.split(/\s+/).length === 1 && line.length < 15
  ).length;

  return (
    usefulCharacters +
    multiTokenLines * 14 +
    numberedRowLines * 25 +
    pipeStructuredLines * 12 -
    singleWordFragments * 6
  );
};

/* =====================================================
   PDF TEXT EXTRACTION + PREPROCESSED MULTI-MODE OCR
===================================================== */

const extractPdfText = async (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("Invalid PDF file.");
  }

  if (buffer.subarray(0, 5).toString() !== "%PDF-") {
    throw new Error("The uploaded file is not a valid PDF.");
  }

  const parser = new PDFParse({ data: buffer });

  try {
    // Step 1: Native PDF extraction
    const result = await parser.getText();
    const pageCount = result.total || result.pages?.length || 0;
    const nativePages = result.pages || [];

    // Step 2: Render PDF pages at high target width (~300 DPI for A4/Letter)
    console.log("Rendering all PDF pages for OCR...");

    const screenshots = await parser.getScreenshot({
      desiredWidth: 2400,
      imageBuffer: true,
      imageDataUrl: false
    });

    const screenshotPages = screenshots.pages || [];

    if (screenshotPages.length === 0) {
      throw new Error("Could not render PDF pages for OCR.");
    }

    // Step 3: Initialize Tesseract worker
    const worker = await createWorker("eng");
    const structuredPages = [];

    try {
      const primaryModes = ["6", "4"];

      for (let i = 0; i < screenshotPages.length; i++) {
        const pageNumber = i + 1;
        console.log(`\nProcessing OCR for page ${pageNumber}...`);

        const rawImageBuffer = screenshotPages[i]?.data;
        const nativeText = (nativePages[i]?.text || "").trim();
        const nativeScore = calculateOCRScore(nativeText);

        // Skip expensive OCR if native PDF text is already rich and structured
        if (nativeText.length >= 300 && nativeScore >= 600) {
          console.log(
            `Page ${pageNumber}: Using high-quality native text (${nativeText.length} chars, score ${nativeScore}).`
          );

          structuredPages.push({
            pageNumber,
            text: nativeText,
            nativeLength: nativeText.length,
            ocrLength: 0,
            source: "native"
          });
          continue;
        }

        if (!rawImageBuffer || rawImageBuffer.length === 0) {
          console.warn(`Missing image for page ${pageNumber}`);
          if (nativeText) {
            structuredPages.push({
              pageNumber,
              text: nativeText,
              nativeLength: nativeText.length,
              ocrLength: 0,
              source: "native-fallback"
            });
          }
          continue;
        }

        const { grayscaleBuffer, binaryBuffer } =
          await buildPreprocessedVariants(rawImageBuffer);

        let bestOCRText = "";
        let bestOCRScore = -1;

        const runOcrPass = async (imageInput, mode, label) => {
          await worker.setParameters({
            tessedit_pageseg_mode: mode,
            preserve_interword_spaces: "1",
            user_defined_dpi: "300"
          });

          const { data } = await worker.recognize(
            imageInput,
            {},
            { text: true, tsv: true }
          );

          const plainText = (data.text || "").trim();
          const tsvText = reconstructLinesFromTsv(data.tsv || "");

          const plainScore = calculateOCRScore(plainText);
          const tsvScore = calculateOCRScore(tsvText);

          const chosenText = tsvScore >= plainScore ? tsvText : plainText;
          const chosenScore = Math.max(plainScore, tsvScore);

          console.log(
            `Page ${pageNumber}, ${label} mode ${mode}: plain=${plainText.length} (score ${plainScore}), tsv=${tsvText.length} (score ${tsvScore})`
          );

          if (chosenScore > bestOCRScore) {
            bestOCRScore = chosenScore;
            bestOCRText = chosenText;
          }
        };

        for (const mode of primaryModes) {
          await runOcrPass(grayscaleBuffer, mode, "grayscale");
        }

        // Fallback to sparse mode and binarized image only if primary passes look weak
        if (bestOCRScore < 500 || bestOCRText.length < 250) {
          await runOcrPass(grayscaleBuffer, "11", "grayscale");
          if (binaryBuffer) {
            await runOcrPass(binaryBuffer, "6", "binary");
            await runOcrPass(binaryBuffer, "4", "binary");
          }
        }

        const useNative = nativeScore > bestOCRScore && nativeText.length > 0;
        const finalPageText = useNative ? nativeText : bestOCRText;

        console.log(
          `Page ${pageNumber}: Native=${nativeText.length} (score ${nativeScore}), Best OCR=${bestOCRText.length} (score ${bestOCRScore}), Selected=${useNative ? "native" : "ocr"}`
        );

        if (finalPageText) {
          console.log(`\n========== PAGE ${pageNumber} EXTRACTED TEXT ==========`);
          console.log(finalPageText);
          console.log(`========== END PAGE ${pageNumber} ==========`);

          structuredPages.push({
            pageNumber,
            text: finalPageText,
            nativeLength: nativeText.length,
            ocrLength: bestOCRText.length,
            source: useNative ? "native" : "ocr"
          });
        }
      }
    } finally {
      await worker.terminate();
    }

    const finalText = structuredPages
      .map((page) => `[Page ${page.pageNumber}]\n${page.text}`)
      .join("\n\n")
      .trim();

    if (!finalText || structuredPages.length === 0) {
      throw new Error("No readable text found in the uploaded PDF.");
    }

    console.log("\nPDF extraction completed.");
    console.log("Extraction method: text+preprocessed-multi-mode-ocr");
    console.log("Total pages:", pageCount);
    console.log("Extracted characters:", finalText.length);

    return {
      text: finalText,
      pages: structuredPages,
      pageCount,
      extractionMethod: "text+preprocessed-multi-mode-ocr"
    };
  } finally {
    await parser.destroy();
  }
};

/* =====================================================
   TEXT CHUNKING (LINE & TABLE-ROW PRESERVING)
===================================================== */

const chunkText = (text, chunkSize = 1400, overlap = 250) => {
  if (!text || typeof text !== "string") {
    throw new Error("Text is required for chunking.");
  }

  if (chunkSize <= 0 || overlap < 0 || overlap >= chunkSize) {
    throw new Error("Invalid chunk size or overlap.");
  }

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const chunks = [];
  let currentChunk = [];
  let currentLength = 0;

  const computeJoinedLength = (arr) =>
    arr.reduce((sum, item, idx) => sum + item.length + (idx > 0 ? 1 : 0), 0);

  for (const line of lines) {
    if (line.length > chunkSize) {
      if (currentChunk.length > 0) {
        chunks.push(currentChunk.join("\n"));
        currentChunk = [];
        currentLength = 0;
      }
      chunks.push(line);
      continue;
    }

    const additionalLength =
      line.length + (currentChunk.length > 0 ? 1 : 0);

    if (
      currentLength + additionalLength > chunkSize &&
      currentChunk.length > 0
    ) {
      chunks.push(currentChunk.join("\n"));

      const overlapLines = [];
      let overlapLength = 0;

      for (let i = currentChunk.length - 1; i >= 0; i--) {
        const previousLine = currentChunk[i];
        const lineLength =
          previousLine.length + (overlapLines.length > 0 ? 1 : 0);

        if (overlapLength + lineLength > overlap) {
          break;
        }

        overlapLines.unshift(previousLine);
        overlapLength += lineLength;
      }

      currentChunk = overlapLines;
      currentLength = computeJoinedLength(currentChunk);
    }

    currentChunk.push(line);
    currentLength = computeJoinedLength(currentChunk);
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk.join("\n"));
  }

  return chunks;
};

/* =====================================================
   PAGE-AWARE CHUNKING WITH METADATA
===================================================== */

const chunkDocumentPages = (
  pages,
  { chunkSize = 1400, overlap = 250, filename = "Document" } = {}
) => {
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new Error("Extracted pages are required for chunking.");
  }

  const structuredChunks = [];
  let globalIndex = 0;

  for (const page of pages) {
    const cleanedPageText = (page?.text || "")
      .replace(/--\s*\d+\s+of\s+\d+\s*--/gi, "")
      .trim();

    if (!cleanedPageText) {
      continue;
    }

    const pageChunks = chunkText(cleanedPageText, chunkSize, overlap);

    for (const chunkBody of pageChunks) {
      const numberedRowMatches = chunkBody.match(/^\d{1,3}\b/gm) || [];
      const hasTableRows =
        numberedRowMatches.length >= 2 || chunkBody.includes(" | ");

      const taggedText = `[Document: ${filename} | Page ${page.pageNumber}]\n${chunkBody}`;

      structuredChunks.push({
        chunkIndex: globalIndex++,
        pageNumber: page.pageNumber,
        hasTableRows,
        text: taggedText
      });
    }
  }

  return structuredChunks;
};

module.exports = {
  extractPdfText,
  chunkText,
  chunkDocumentPages
};