/**
 * Utilidad global para generación de códigos de barras en formato SVG.
 * 
 * Tipo de código implementado: CODE 128 (Subconjunto B)
 * - Soporta caracteres alfanuméricos ASCII completos (letras, números y símbolos).
 * - Admite longitudes variables (SKUs cortos como "1057", largos, o alfanuméricos).
 * - Calcula automáticamente el dígito verificador / checksum (Módulo 103).
 * - Genera SVG vectorial puro escalable sin dependencias externas pesadas.
 */

const CODE128_PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213", // 0-9
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132", // 10-19
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211", // 20-29
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313", // 30-39
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331", // 40-49
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111", // 50-59
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214", // 60-69
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111", // 70-79
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141", // 80-89
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141", // 90-99
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112"                                // 100-106
];

/**
 * Genera el código SVG de un código de barras Code 128
 * @param {string|number} text Texto o código a codificar
 * @param {object} options Opciones de visualización (scale, height, fontSize, showText, maxWidth)
 * @returns {string} Código SVG del código de barras
 */
export const generateBarcodeSVG = (text, options = {}) => {
  if (!text) return '';
  const str = String(text).trim();
  if (!str) return '';

  // Inicio Code 128 Set B (104)
  let codeBuffer = [104];
  let checkSum = 104;

  for (let i = 0; i < str.length; i++) {
    const charCode = str.charCodeAt(i);
    let code = charCode - 32;
    if (code < 0 || code > 95) code = 0;
    codeBuffer.push(code);
    checkSum += code * (i + 1);
  }

  const checksumVal = checkSum % 103;
  codeBuffer.push(checksumVal);
  codeBuffer.push(106); // Stop (106)

  let bars = "";
  for (let i = 0; i < codeBuffer.length; i++) {
    bars += CODE128_PATTERNS[codeBuffer[i]] || "";
  }

  const scale = options.scale || 2.5;
  const height = options.height || 85;
  const fontSize = options.fontSize || 18;
  const quietZoneX = options.quietZone !== undefined ? options.quietZone : Math.max(24, Math.round(scale * 10));
  const quietZoneY = options.paddingY !== undefined ? options.paddingY : 12;

  let x = quietZoneX;
  let rects = "";
  let isBar = true;

  for (let i = 0; i < bars.length; i++) {
    const width = parseInt(bars[i], 10) * scale;
    if (isBar) {
      rects += `<rect x="${x}" y="${quietZoneY}" width="${width}" height="${height}" fill="#000000"/>`;
    }
    x += width;
    isBar = !isBar;
  }

  const totalWidth = x + quietZoneX;
  const showText = options.showText !== false;
  const svgHeight = quietZoneY + height + (showText ? fontSize + 14 : quietZoneY);

  const textHtml = showText 
    ? `<text x="${totalWidth / 2}" y="${quietZoneY + height + fontSize + 4}" font-family="Consolas, monospace" font-size="${fontSize}" font-weight="bold" letter-spacing="2" text-anchor="middle" fill="#000000">${str}</text>` 
    : '';

  const maxWidthCss = options.maxWidth || '380px';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${svgHeight}" shape-rendering="crispEdges" style="width: 100%; max-width: ${maxWidthCss}; height: auto; display: block; margin: 0 auto; background-color: #ffffff;">
    <rect width="100%" height="100%" fill="#ffffff"/>
    ${rects}
    ${textHtml}
  </svg>`;
};

/**
 * Validador y calculador de checksum para código EAN-13 si se requiere a futuro
 * @param {string} barcode12 Dígitos numéricos (12 o 13)
 * @returns {string|null} Código EAN-13 completo con su checksum correcto
 */
export const calcularEAN13 = (barcode12) => {
  const digits = String(barcode12).replace(/\D/g, '');
  if (digits.length < 12) return null;
  const base12 = digits.slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const n = parseInt(base12[i], 10);
    sum += (i % 2 === 0) ? n : n * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return `${base12}${check}`;
};
