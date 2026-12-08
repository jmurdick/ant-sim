import { seededRandom } from './random';

describe('seededRandom', () => {
  it('seededRandom_sameSeed_producesSameSequence', () => {
    const a = seededRandom(123);
    const b = seededRandom(123);

    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('seededRandom_manyDraws_staysWithinZeroInclusiveToOneExclusive', () => {
    const random = seededRandom(5);
    const draws = Array.from({ length: 1000 }, random);

    expect(Math.min(...draws)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...draws)).toBeLessThan(1);
  });
});
