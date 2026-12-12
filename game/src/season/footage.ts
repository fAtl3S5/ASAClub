import strip0 from './shot0.webp';
import strip1 from './shot1.webp';
import strip2 from './shot2.webp';
import strip3 from './shot3.webp';
import strip4 from './shot4.webp';
import strip5 from './shot5.webp';
import strip6 from './shot6.webp';
import strip7 from './shot7.webp';
import strip8 from './shot8.webp';
import strip9 from './shot9.webp';
import strip10 from './shot10.webp';
import strip11 from './shot11.webp';
import strip12 from './shot12.webp';
import strip13 from './shot13.webp';
import strip14 from './shot14.webp';
import strip15 from './shot15.webp';
import strip16 from './shot16.webp';
import strip17 from './shot17.webp';
import strip18 from './shot18.webp';
import strip19 from './shot19.webp';
import strip20 from './shot20.webp';
import strip21 from './shot21.webp';
import strip22 from './shot22.webp';
import strip23 from './shot23.webp';
import strip24 from './shot24.webp';
import strip25 from './shot25.webp';
import strip26 from './shot26.webp';
import strip27 from './shot27.webp';
import strip28 from './shot28.webp';
import strip29 from './shot29.webp';
import strip30 from './shot30.webp';
import strip31 from './shot31.webp';
import strip32 from './shot32.webp';

// The three exposures in a strip may have slightly different heights.
// Each tuple records strip, first row, end row, width and height of the source.
const stills = [
  [3, 0, 512, 1024, 1536],
  [3, 512, 1024, 1024, 1536],
  [32, 0, 512, 1024, 1536],
  [17, 0, 511, 1024, 1536],
  [17, 1023, 1536, 1024, 1536],
  [17, 511, 1023, 1024, 1536],
  [18, 512, 1023, 1024, 1536],
  [18, 0, 512, 1024, 1536],
  [19, 0, 512, 1024, 1536],
  [18, 1023, 1536, 1024, 1536],
  [19, 1024, 1536, 1024, 1536],
  [19, 512, 1024, 1024, 1536],
  [20, 511, 1023, 1024, 1536],
  [20, 0, 511, 1024, 1536],
  [20, 1023, 1536, 1024, 1536],
  [21, 1023, 1536, 1024, 1536],
  [22, 512, 1024, 1024, 1536],
  [22, 0, 512, 1024, 1536],
  [22, 1024, 1536, 1024, 1536],
  [23, 0, 511, 1024, 1536],
  [23, 1023, 1536, 1024, 1536],
  [23, 511, 1023, 1024, 1536],
  [24, 511, 1023, 1024, 1536],
  [24, 0, 511, 1024, 1536],
  [25, 0, 511, 1024, 1536],
  [24, 1023, 1536, 1024, 1536],
  [25, 1023, 1536, 1024, 1536],
  [25, 511, 1023, 1024, 1536],
  [26, 510, 1023, 1024, 1536],
  [26, 0, 510, 1024, 1536],
  [26, 1023, 1536, 1024, 1536],
  [27, 0, 511, 1024, 1536],
  [27, 511, 1024, 1024, 1536],
  [27, 1024, 1536, 1024, 1536],
  [28, 0, 510, 1024, 1536],
  [28, 510, 1024, 1024, 1536],
  [28, 1024, 1536, 1024, 1536],
  [29, 0, 510, 1024, 1536],
  [29, 510, 1023, 1024, 1536],
  [29, 1023, 1536, 1024, 1536],
  [30, 0, 512, 1024, 1536],
  [30, 512, 1023, 1024, 1536],
  [31, 0, 512, 1024, 1536],
  [30, 1023, 1536, 1024, 1536],
  [31, 512, 1024, 1024, 1536],
  [12, 1024, 1536, 1024, 1536],
  [16, 511, 1023, 1024, 1536],
  [21, 512, 1023, 1024, 1536],
  [32, 512, 1024, 1024, 1536],
  [16, 0, 511, 1024, 1536],
  [16, 1023, 1536, 1024, 1536],
  [21, 0, 512, 1024, 1536],
  [31, 1024, 1536, 1024, 1536],
  [32, 1024, 1536, 1024, 1536],
  [0, 0, 511, 1024, 1536],
  [0, 511, 1023, 1024, 1536],
  [0, 1023, 1536, 1024, 1536],
  [1, 0, 512, 1024, 1536],
  [1, 512, 1024, 1024, 1536],
  [1, 1024, 1536, 1024, 1536],
  [2, 0, 512, 1024, 1536],
  [2, 512, 1024, 1024, 1536],
  [2, 1024, 1536, 1024, 1536],
  [3, 1024, 1536, 1024, 1536],
  [4, 0, 512, 1024, 1536],
  [4, 512, 1024, 1024, 1536],
  [4, 1024, 1536, 1024, 1536],
  [5, 0, 510, 1024, 1536],
  [5, 510, 1024, 1024, 1536],
  [5, 1024, 1536, 1024, 1536],
  [6, 0, 510, 1024, 1536],
  [6, 510, 1022, 1024, 1536],
  [6, 1022, 1536, 1024, 1536],
  [7, 0, 511, 1024, 1536],
  [7, 511, 1024, 1024, 1536],
  [7, 1024, 1536, 1024, 1536],
  [8, 0, 512, 1024, 1536],
  [8, 512, 1024, 1024, 1536],
  [8, 1024, 1536, 1024, 1536],
  [9, 0, 510, 1024, 1536],
  [9, 510, 1023, 1024, 1536],
  [9, 1023, 1536, 1024, 1536],
  [10, 0, 511, 1024, 1536],
  [10, 511, 1024, 1024, 1536],
  [10, 1024, 1536, 1024, 1536],
  [11, 0, 511, 1024, 1536],
  [11, 511, 1023, 1024, 1536],
  [11, 1023, 1536, 1024, 1536],
  [12, 0, 512, 1024, 1536],
  [12, 512, 1024, 1024, 1536],
  [13, 0, 512, 1024, 1536],
  [13, 512, 1024, 1024, 1536],
  [13, 1024, 1536, 1024, 1536],
  [14, 0, 512, 1024, 1536],
  [14, 512, 1024, 1024, 1536],
  [14, 1024, 1536, 1024, 1536],
  [15, 0, 511, 1024, 1536],
  [15, 511, 1024, 1024, 1536],
  [15, 1024, 1536, 1024, 1536],
] as const;
const strips = [
  strip0,
  strip1,
  strip2,
  strip3,
  strip4,
  strip5,
  strip6,
  strip7,
  strip8,
  strip9,
  strip10,
  strip11,
  strip12,
  strip13,
  strip14,
  strip15,
  strip16,
  strip17,
  strip18,
  strip19,
  strip20,
  strip21,
  strip22,
  strip23,
  strip24,
  strip25,
  strip26,
  strip27,
  strip28,
  strip29,
  strip30,
  strip31,
  strip32,
];

export function still(id: number) {
  const [index, first, end, width, height] = stills[id];
  // Exclude the seam even when the browser samples neighbouring pixels at fractional scale.
  const visible = end - first - 14;
  return { url: strips[index], ratio: width / visible, offset: (-(first + 7) * 100) / height };
}
