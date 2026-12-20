import cyrillicExt400 from "@fontsource/noto-sans/files/noto-sans-cyrillic-ext-400-normal.woff?url";
import cyrillicExt700 from "@fontsource/noto-sans/files/noto-sans-cyrillic-ext-700-normal.woff?url";
import cyrillic400 from "@fontsource/noto-sans/files/noto-sans-cyrillic-400-normal.woff?url";
import cyrillic700 from "@fontsource/noto-sans/files/noto-sans-cyrillic-700-normal.woff?url";
import greekExt400 from "@fontsource/noto-sans/files/noto-sans-greek-ext-400-normal.woff?url";
import greekExt700 from "@fontsource/noto-sans/files/noto-sans-greek-ext-700-normal.woff?url";
import greek400 from "@fontsource/noto-sans/files/noto-sans-greek-400-normal.woff?url";
import greek700 from "@fontsource/noto-sans/files/noto-sans-greek-700-normal.woff?url";
import latinExt400 from "@fontsource/noto-sans/files/noto-sans-latin-ext-400-normal.woff?url";
import latinExt700 from "@fontsource/noto-sans/files/noto-sans-latin-ext-700-normal.woff?url";
import latin400 from "@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff?url";
import latin700 from "@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff?url";
import vietnamese400 from "@fontsource/noto-sans/files/noto-sans-vietnamese-400-normal.woff?url";
import vietnamese700 from "@fontsource/noto-sans/files/noto-sans-vietnamese-700-normal.woff?url";

export interface PdfFontSource {
  name: string;
  regularUrl: string;
  boldUrl: string;
  unicodeRanges: readonly (readonly [number, number])[];
}

export const PDF_FONT_SOURCES: PdfFontSource[] = [
  {
    name: "latin",
    regularUrl: latin400,
    boldUrl: latin700,
    unicodeRanges: [
      [0x0000, 0x00ff],
      [0x0131, 0x0131],
      [0x0152, 0x0153],
      [0x02bb, 0x02bc],
      [0x02c6, 0x02c6],
      [0x02da, 0x02da],
      [0x02dc, 0x02dc],
      [0x0304, 0x0304],
      [0x0308, 0x0308],
      [0x0329, 0x0329],
      [0x2000, 0x206f],
      [0x20ac, 0x20ac],
      [0x2122, 0x2122],
      [0x2191, 0x2191],
      [0x2193, 0x2193],
      [0x2212, 0x2212],
      [0x2215, 0x2215],
      [0xfeff, 0xfeff],
      [0xfffd, 0xfffd],
    ],
  },
  {
    name: "latin-ext",
    regularUrl: latinExt400,
    boldUrl: latinExt700,
    unicodeRanges: [
      [0x0100, 0x02ba],
      [0x02bd, 0x02c5],
      [0x02c7, 0x02cc],
      [0x02ce, 0x02d7],
      [0x02dd, 0x02ff],
      [0x0304, 0x0304],
      [0x0308, 0x0308],
      [0x0329, 0x0329],
      [0x1d00, 0x1dbf],
      [0x1e00, 0x1e9f],
      [0x1ef2, 0x1eff],
      [0x2020, 0x2020],
      [0x20a0, 0x20ab],
      [0x20ad, 0x20c0],
      [0x2113, 0x2113],
      [0x2c60, 0x2c7f],
      [0xa720, 0xa7ff],
    ],
  },
  {
    name: "vietnamese",
    regularUrl: vietnamese400,
    boldUrl: vietnamese700,
    unicodeRanges: [
      [0x0102, 0x0103],
      [0x0110, 0x0111],
      [0x0128, 0x0129],
      [0x0168, 0x0169],
      [0x01a0, 0x01a1],
      [0x01af, 0x01b0],
      [0x0300, 0x0301],
      [0x0303, 0x0304],
      [0x0308, 0x0309],
      [0x0323, 0x0323],
      [0x0329, 0x0329],
      [0x1ea0, 0x1ef9],
      [0x20ab, 0x20ab],
    ],
  },
  {
    name: "cyrillic",
    regularUrl: cyrillic400,
    boldUrl: cyrillic700,
    unicodeRanges: [
      [0x0301, 0x0301],
      [0x0400, 0x045f],
      [0x0490, 0x0491],
      [0x04b0, 0x04b1],
      [0x2116, 0x2116],
    ],
  },
  {
    name: "cyrillic-ext",
    regularUrl: cyrillicExt400,
    boldUrl: cyrillicExt700,
    unicodeRanges: [
      [0x0460, 0x052f],
      [0x1c80, 0x1c8a],
      [0x20b4, 0x20b4],
      [0x2de0, 0x2dff],
      [0xa640, 0xa69f],
      [0xfe2e, 0xfe2f],
    ],
  },
  {
    name: "greek",
    regularUrl: greek400,
    boldUrl: greek700,
    unicodeRanges: [
      [0x0370, 0x0377],
      [0x037a, 0x037f],
      [0x0384, 0x038a],
      [0x038c, 0x038c],
      [0x038e, 0x03a1],
      [0x03a3, 0x03ff],
    ],
  },
  {
    name: "greek-ext",
    regularUrl: greekExt400,
    boldUrl: greekExt700,
    unicodeRanges: [[0x1f00, 0x1fff]],
  },
];
