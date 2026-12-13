import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createSliderDragGuard } from '../../src/utils/sliderDragGuard.ts';

describe('createSliderDragGuard', () => {
  it('allows a normal primary click without movement', () => {
    const guard = createSliderDragGuard();
    guard.onMouseDown(100, 100, true);
    guard.onMouseUp();

    assert.equal(guard.consumeClickSuppression(true), false);
  });

  it('allows a click with tiny pointer jitter below the drag threshold', () => {
    const guard = createSliderDragGuard(6);
    guard.onMouseDown(100, 100, true);
    guard.onMouseMove(103, 104, true); // hypot = 5 < 6
    guard.onMouseUp();

    assert.equal(guard.consumeClickSuppression(true), false);
  });

  it('suppresses the synthetic click immediately after dragging past the threshold', () => {
    const guard = createSliderDragGuard(6);
    guard.onMouseDown(200, 100, true);
    guard.onMouseMove(190, 100, true); // dx = -10 >= 6
    guard.onMouseUp();

    assert.equal(guard.consumeClickSuppression(true), true);
    // Consuming clears the suppression so a later click is not blocked.
    assert.equal(guard.consumeClickSuppression(true), false);
  });

  it('never suppresses keyboard or programmatic clicks even after a drag', () => {
    const guard = createSliderDragGuard(6);
    guard.onMouseDown(200, 100, true);
    guard.onMouseMove(150, 100, true);
    // Suppose mouseup happened outside the slider, leaving suppression armed.
    assert.equal(guard.consumeClickSuppression(false), false);
    assert.equal(guard.consumeClickSuppression(true), false);
  });

  it('resets a dangling drag suppression when a fresh click starts', () => {
    const guard = createSliderDragGuard(6);
    guard.onMouseDown(200, 100, true);
    guard.onMouseMove(100, 100, true);
    // Released outside the slider (no mouseup/click inside).
    guard.onMouseMove(110, 100, false);

    // Next normal click inside the slider must succeed.
    guard.onMouseDown(110, 100, true);
    guard.onMouseUp();
    assert.equal(guard.consumeClickSuppression(true), false);
  });

  it('ignores non-primary mouse buttons and hover moves when not dragging', () => {
    const guard = createSliderDragGuard(6);
    guard.onMouseDown(100, 100, false);
    guard.onMouseMove(200, 100, true);
    guard.onMouseUp();
    assert.equal(guard.consumeClickSuppression(true), false);

    guard.onMouseMove(300, 100, true);
    assert.equal(guard.consumeClickSuppression(true), false);
  });

  it('does not suppress clicks after reset() is called (for example when slider becomes non-slidable)', () => {
    const guard = createSliderDragGuard(6);
    guard.onMouseDown(200, 100, true);
    guard.onMouseMove(120, 100, true);
    guard.reset();

    assert.equal(guard.consumeClickSuppression(true), false);
  });
});
