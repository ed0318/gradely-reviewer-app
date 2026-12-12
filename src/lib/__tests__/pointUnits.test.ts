import { describe, expect, it } from 'vitest';
import { calculateExamCostUnits, capSendableUnits, convertPointsToUnits, findMaxExamItems, formatPoints, formatPointsWithUnit, MAX_EXAM_ITEMS } from '../pointUnits';

describe('point units', () => {
  it('charges 0.25 point (1 unit) per item, so 30 items cost 30 units (7.5 points)', () => {
    expect(calculateExamCostUnits(1)).toBe(1);
    expect(formatPoints(calculateExamCostUnits(1))).toBe('0.25');
    expect(calculateExamCostUnits(30)).toBe(30);
    expect(formatPoints(calculateExamCostUnits(30))).toBe('7.5');
  });

  it('turns the point packs into units', () => {
    expect(convertPointsToUnits(50)).toBe(200);
    expect(convertPointsToUnits(120)).toBe(480);
    expect(convertPointsToUnits(200)).toBe(800);
    expect(convertPointsToUnits(375)).toBe(1_500);
  });

  it('refuses fractional points', () => {
    expect(() => convertPointsToUnits(7.5)).toThrow(RangeError);
  });

  it('shows units as points in quarters, without floats', () => {
    expect(formatPoints(0)).toBe('0');
    expect(formatPoints(1)).toBe('0.25');
    expect(formatPoints(2)).toBe('0.5');
    expect(formatPoints(3)).toBe('0.75');
    expect(formatPoints(600)).toBe('150');
    expect(formatPoints(6_081)).toBe('1,520.25');
    expect(formatPoints(-6)).toBe('−1.5');
    expect(() => formatPoints(0.5)).toThrow(RangeError);
  });

  it('allows 1 to 100 items', () => {
    expect(calculateExamCostUnits(MAX_EXAM_ITEMS)).toBe(100);
    expect(formatPoints(calculateExamCostUnits(MAX_EXAM_ITEMS))).toBe('25');
    expect(() => calculateExamCostUnits(0)).toThrow(RangeError);
    expect(() => calculateExamCostUnits(101)).toThrow(RangeError);
    expect(() => calculateExamCostUnits(2.5)).toThrow(RangeError);
  });

  it('caps an exam at the topic question count and at 100', () => {
    expect(findMaxExamItems(0)).toBe(0);
    expect(findMaxExamItems(12)).toBe(12);
    expect(findMaxExamItems(250)).toBe(100);
  });
});

describe('formatPointsWithUnit', () => {
  it('says "point" only for exactly 1 point', () => {
    expect(formatPointsWithUnit(4)).toBe('1 point');
  });

  it('says "points" for every other amount', () => {
    expect(formatPointsWithUnit(1)).toBe('0.25 points');
    expect(formatPointsWithUnit(3)).toBe('0.75 points');
    expect(formatPointsWithUnit(5)).toBe('1.25 points');
    expect(formatPointsWithUnit(8)).toBe('2 points');
    expect(formatPointsWithUnit(100)).toBe('25 points');
  });
});

describe('balances below zero (after a refund)', () => {
  it('draws a quarter-point balance below zero exactly, with a real minus sign', () => {
    expect(formatPoints(-120)).toBe('−30');
    expect(formatPoints(-161)).toBe('−40.25');
    expect(formatPoints(-1)).toBe('−0.25');
  });

  it('never leaves a negative sendable amount: the sendable part is capped at the balance and floored at zero', () => {
    expect(capSendableUnits(240, -120)).toBe(0);
    expect(capSendableUnits(0, -1)).toBe(0);
    expect(capSendableUnits(240, 80)).toBe(80);
    expect(capSendableUnits(40, 400)).toBe(40);
  });
});
