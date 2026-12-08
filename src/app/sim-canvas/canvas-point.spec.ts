import { toWorldPoint } from './canvas-point';

const WORLD = { width: 960, height: 640 };
/** Canvas offset 100,50 on the page, x scaled by 1/2 and y by 1/4, so axis mix-ups show. */
const BOX = { left: 100, top: 50, width: 480, height: 160 };
const at = (clientX: number, clientY: number) => ({ clientX, clientY });

describe('toWorldPoint', () => {
  it('toWorldPoint_insideScaledCanvas_scalesEachAxisSeparately', () => {
    expect(toWorldPoint(at(340, 90), BOX, WORLD)).toEqual({ x: 480, y: 160 });
  });

  it('toWorldPoint_canvasTopLeftCorner_mapsToOrigin', () => {
    expect(toWorldPoint(at(100, 50), BOX, WORLD)).toEqual({ x: 0, y: 0 });
  });

  it('toWorldPoint_canvasBottomRightCorner_mapsToWorldSize', () => {
    expect(toWorldPoint(at(580, 210), BOX, WORLD)).toEqual({ x: 960, y: 640 });
  });

  it.each([
    ['left', 99, 100],
    ['right', 581, 100],
    ['above', 200, 49],
    ['below', 200, 211],
  ])('toWorldPoint_%sOfCanvas_returnsNull', (_side, clientX, clientY) => {
    expect(toWorldPoint(at(clientX, clientY), BOX, WORLD)).toBeNull();
  });

  it('toWorldPoint_zeroSizedBox_returnsNull', () => {
    const collapsed = { left: 0, top: 0, width: 0, height: 0 };

    expect(toWorldPoint(at(0, 0), collapsed, WORLD)).toBeNull();
  });
});
