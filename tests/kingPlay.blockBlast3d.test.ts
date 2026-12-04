import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyBoard,
  cloneBoard,
  canPlaceShape,
  placeShape,
  checkCompletedLines,
  clearCompletedLines,
  calculateScoreGain,
  hasAnyValidMove,
  findValidPositionsForShape,
  generateShapeFromTemplate,
  getFreshOfferShapes,
  RAW_SHAPE_TEMPLATES,
} from '../src/components/games/BlockBlast3D/engine/BlockGridLogic';
import {
  GRID_SIZE,
  BLOCK_PALETTE,
  BlockColor,
  BoardGrid,
  ShapeDefinition,
} from '../src/components/games/BlockBlast3D/types';

test('KING PLAY Phase 1: 3D Block Blast Game Logic Tests', async (t) => {
  await t.test('1. Board Initialization: creates empty 8x8 grid with null slots', () => {
    const board = createEmptyBoard();
    assert.equal(board.length, GRID_SIZE, `Board must have ${GRID_SIZE} rows`);
    assert.equal(board[0].length, GRID_SIZE, `Board must have ${GRID_SIZE} columns`);

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        assert.equal(board[r][c], null, `Cell (${r}, ${c}) must initially be null`);
      }
    }
  });

  await t.test('2. Shape Templates: validates matrices, dimensions, and palette mapping', () => {
    assert.ok(RAW_SHAPE_TEMPLATES.length >= 15, 'Must have at least 15 diverse shape templates');

    for (const tpl of RAW_SHAPE_TEMPLATES) {
      assert.ok(tpl.name.length > 0, 'Template must have a non-empty name');
      assert.ok(tpl.matrix.length > 0, 'Template height must be > 0');
      assert.ok(tpl.matrix[0].length > 0, 'Template width must be > 0');
      assert.ok(BLOCK_PALETTE[tpl.color] !== undefined, `Color ${tpl.color} must exist in BLOCK_PALETTE`);

      let hasAtLeastOneBlock = false;
      for (const row of tpl.matrix) {
        for (const cell of row) {
          if (cell === 1) hasAtLeastOneBlock = true;
        }
      }
      assert.ok(hasAtLeastOneBlock, `Template ${tpl.name} must have at least one active block cell`);
    }

    const randomShape = generateShapeFromTemplate();
    assert.ok(randomShape.id.startsWith('shape-'));
    assert.equal(randomShape.height, randomShape.matrix.length);
    assert.equal(randomShape.width, randomShape.matrix[0].length);
  });

  await t.test('3. Valid Block Placement: correctly updates board cells without mutating original', () => {
    const board = createEmptyBoard();
    const square2x2 = [
      [1, 1],
      [1, 1],
    ];

    assert.equal(canPlaceShape(board, square2x2, 2, 3), true, '2x2 square should fit at (2, 3)');

    const { newBoard, placedCells } = placeShape(board, square2x2, 2, 3, 'gold');

    // Immutable board check
    assert.equal(board[2][3], null, 'Original board must not be mutated');
    assert.equal(placedCells.length, 4, '4 cells placed');

    // Verify placed cells
    assert.equal(newBoard[2][3]?.color, 'gold');
    assert.equal(newBoard[2][4]?.color, 'gold');
    assert.equal(newBoard[3][3]?.color, 'gold');
    assert.equal(newBoard[3][4]?.color, 'gold');

    // Unplaced neighbor cells must remain null
    assert.equal(newBoard[2][2], null);
    assert.equal(newBoard[4][4], null);
  });

  await t.test('4. Invalid Placement Rejection: rejects out-of-bounds and overlapping positions', () => {
    const board = createEmptyBoard();
    const bar1x3 = [[1, 1, 1]];

    // Out of bounds checks
    assert.equal(canPlaceShape(board, bar1x3, 0, 6), false, '1x3 bar at col 6 extends to col 8 (out of bounds)');
    assert.equal(canPlaceShape(board, bar1x3, 0, -1), false, 'Negative col must be rejected');
    assert.equal(canPlaceShape(board, bar1x3, -1, 0), false, 'Negative row must be rejected');
    assert.equal(canPlaceShape(board, bar1x3, 8, 0), false, 'Row 8 must be rejected');

    // Place an initial block
    const { newBoard } = placeShape(board, [[1]], 4, 4, 'cyan');

    // Attempt to overlap on existing block
    const cross2x2 = [
      [1, 1],
      [1, 1],
    ];
    assert.equal(canPlaceShape(newBoard, cross2x2, 3, 3), false, 'Overlap with cell (4,4) must be rejected');

    assert.throws(() => {
      placeShape(newBoard, cross2x2, 3, 3, 'cyan');
    }, /Invalid block placement location/);
  });

  await t.test('5. Single Row and Column Line Clearing: accurately detects and blasts complete lines', () => {
    let board = createEmptyBoard();

    // Fill row 3 entirely (8 cells)
    for (let c = 0; c < GRID_SIZE; c++) {
      board[3][c] = { id: `b-3-${c}`, color: 'emerald', placedAt: Date.now() };
    }
    // Place a single unrelated block at (5, 5)
    board[5][5] = { id: 'b-5-5', color: 'ruby', placedAt: Date.now() };

    const { rowsToClear, colsToClear } = checkCompletedLines(board);
    assert.deepEqual(rowsToClear, [3], 'Row 3 should be marked for blast');
    assert.deepEqual(colsToClear, [], 'No columns should be completed');

    const { clearedBoard, blastedCells } = clearCompletedLines(board, rowsToClear, colsToClear);
    assert.equal(blastedCells.length, 8, '8 cells should be blasted in row 3');

    // Row 3 must be nullified
    for (let c = 0; c < GRID_SIZE; c++) {
      assert.equal(clearedBoard[3][c], null, `Row 3 col ${c} must be cleared`);
    }

    // Unrelated block must remain intact
    assert.ok(clearedBoard[5][5] !== null, 'Cell (5, 5) must be preserved');
    assert.equal(clearedBoard[5][5]?.color, 'ruby');
  });

  await t.test('6. Simultaneous Cross Blast: clears intersecting row and column in one move', () => {
    let board = createEmptyBoard();

    // Fill row 2 entirely
    for (let c = 0; c < GRID_SIZE; c++) {
      board[2][c] = { id: `r-${c}`, color: 'gold', placedAt: Date.now() };
    }
    // Fill col 4 entirely
    for (let r = 0; r < GRID_SIZE; r++) {
      board[r][4] = { id: `c-${r}`, color: 'cyan', placedAt: Date.now() };
    }

    const { rowsToClear, colsToClear } = checkCompletedLines(board);
    assert.deepEqual(rowsToClear, [2]);
    assert.deepEqual(colsToClear, [4]);

    const { clearedBoard, blastedCells } = clearCompletedLines(board, rowsToClear, colsToClear);

    // 8 + 8 - 1 (intersecting cell (2, 4)) = 15 unique blasted cells
    assert.equal(blastedCells.length, 15, 'Cross blast should clear 15 unique cells without duplicates');
    assert.equal(clearedBoard[2][4], null, 'Intersection cell must be cleared');
  });

  await t.test('7. Scoring & Combo Progression: verifies placement, blast bonuses, and streak multipliers', () => {
    // Basic placement without blast
    const res1 = calculateScoreGain(4, 0, 0);
    assert.equal(res1.points, 40, '4 cells * 10 = 40 points');
    assert.equal(res1.bonusLabel, '');

    // Single line blast (no combo streak)
    const res2 = calculateScoreGain(3, 1, 1);
    assert.equal(res2.points, 30 + 100, '30 placement + 100 line = 130');
    assert.equal(res2.bonusLabel, 'SINGLE!');

    // Double line blast (combo streak 2: 1.5x multiplier)
    // base line bonus = 300, multiplier = 1 + (2-1)*0.5 = 1.5x => 450 line pts
    const res3 = calculateScoreGain(2, 2, 2);
    assert.equal(res3.points, 20 + 450, '20 placement + 450 multiplied = 470');
    assert.ok(res3.bonusLabel.includes('DOUBLE BLAST!'));
    assert.ok(res3.bonusLabel.includes('2x COMBO!'));

    // Quad line blast (combo streak 3: 2.0x multiplier)
    // base line bonus = 1000, multiplier = 1 + (3-1)*0.5 = 2.0x => 2000 line pts
    const res4 = calculateScoreGain(4, 4, 3);
    assert.equal(res4.points, 40 + 2000, '40 placement + 2000 multiplied = 2040');
    assert.ok(res4.bonusLabel.includes('QUAD BLAST!!'));
    assert.ok(res4.bonusLabel.includes('3x COMBO!'));
  });

  await t.test('8. Game Over Detection: detects available moves vs board grid saturation', () => {
    const emptyBoard = createEmptyBoard();
    const shapes: ShapeDefinition[] = [
      { id: 's1', name: 'Square 2x2', matrix: [[1, 1], [1, 1]], color: 'gold', width: 2, height: 2 },
    ];

    assert.equal(hasAnyValidMove(emptyBoard, shapes), true, 'Empty board must have valid moves');

    // Fill the entire board with blocks
    const fullBoard = createEmptyBoard();
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        fullBoard[r][c] = { id: `b-${r}-${c}`, color: 'ruby', placedAt: Date.now() };
      }
    }

    assert.equal(hasAnyValidMove(fullBoard, shapes), false, 'Completely full board must trigger GAME OVER');

    // Leave a single 1x1 hole at (0, 0)
    fullBoard[0][0] = null;

    // 2x2 square cannot fit in a 1x1 hole
    assert.equal(hasAnyValidMove(fullBoard, shapes), false, '2x2 shape cannot fit in 1x1 hole');

    // A 1x1 dot shape CAN fit in the 1x1 hole
    const dotShape: ShapeDefinition[] = [
      { id: 's2', name: 'Dot', matrix: [[1]], color: 'gold', width: 1, height: 1 },
    ];
    assert.equal(hasAnyValidMove(fullBoard, dotShape), true, '1x1 dot fits in 1x1 hole');
  });

  await t.test('9. Offer Tray Replenishment: deals 3 non-empty distinct shape options', () => {
    const offers = getFreshOfferShapes(3);
    assert.equal(offers.length, 3, 'Must offer exactly 3 shapes');

    for (const shape of offers) {
      assert.ok(shape.id.length > 0);
      assert.ok(shape.matrix.length > 0);
      assert.ok(shape.width > 0);
      assert.ok(shape.height > 0);
    }
  });

  await t.test('10. Valid Position Helper: returns all possible placement anchors for preview shadow', () => {
    const board = createEmptyBoard();
    const dot = [[1]];
    const allPositions = findValidPositionsForShape(board, dot);
    assert.equal(allPositions.length, 64, '1x1 dot can be placed in any of the 64 slots on an empty board');

    const square2x2 = [
      [1, 1],
      [1, 1],
    ];
    const squarePositions = findValidPositionsForShape(board, square2x2);
    // 7 rows * 7 cols = 49 valid anchor positions
    assert.equal(squarePositions.length, 49, '2x2 square has 49 valid anchors on empty 8x8 board');
  });

  await t.test('11. Tutorial Board Simulation: validates row completion and blast clearing', () => {
    // Replicate tutorial step: row 3 pre-filled with 5 blocks at cols 0, 1, 2, 6, 7
    const board = createEmptyBoard();
    const prefilledCols = [0, 1, 2, 6, 7];
    for (const c of prefilledCols) {
      board[3][c] = { id: `pre-${c}`, color: 'emerald', placedAt: Date.now() };
    }

    // Target shape: 1x3 bar
    const bar1x3 = [[1, 1, 1]];
    assert.equal(canPlaceShape(board, bar1x3, 3, 3), true, '1x3 bar fits exactly at (3, 3)');

    // Place the bar
    const { newBoard, placedCells } = placeShape(board, bar1x3, 3, 3, 'gold');
    assert.equal(placedCells.length, 3, 'Placed 3 blocks');

    // Row 3 is now complete (all 8 cells filled)
    const { rowsToClear, colsToClear } = checkCompletedLines(newBoard);
    assert.deepEqual(rowsToClear, [3], 'Row 3 must complete');
    assert.deepEqual(colsToClear, [], 'No column completed');

    // Clear completed line
    const { clearedBoard, blastedCells } = clearCompletedLines(newBoard, rowsToClear, colsToClear);
    assert.equal(blastedCells.length, 8, '8 cells blasted in tutorial row');

    for (let c = 0; c < GRID_SIZE; c++) {
      assert.equal(clearedBoard[3][c], null, `Cell (3, ${c}) must be null after tutorial blast`);
    }

    // Verify tutorial score: 3 placed cells * 10 = 30 + 100 single line = 130
    const { points, bonusLabel } = calculateScoreGain(3, 1, 1);
    assert.equal(points, 130, 'Tutorial awards exact +130 points');
    assert.equal(bonusLabel, 'SINGLE!');
  });

  await t.test('12. Scoring Rules Invariant: validates documented line bonuses and combo multiplier tiers', () => {
    // 0 placed, 0 lines -> 0 pts
    assert.equal(calculateScoreGain(0, 0, 0).points, 0);

    // Single line: base 100
    assert.equal(calculateScoreGain(0, 1, 1).points, 100);

    // Double line: base 300
    assert.equal(calculateScoreGain(0, 2, 1).points, 300);

    // Triple line: base 600
    assert.equal(calculateScoreGain(0, 3, 1).points, 600);

    // Quad line: base 1000
    assert.equal(calculateScoreGain(0, 4, 1).points, 1000);

    // 5 lines: 5 * 300 = 1500
    assert.equal(calculateScoreGain(0, 5, 1).points, 1500);

    // Streak Multipliers:
    // Streak 2 on Single: 100 * 1.5 = 150
    assert.equal(calculateScoreGain(0, 1, 2).points, 150);

    // Streak 3 on Double: 300 * 2.0 = 600
    assert.equal(calculateScoreGain(0, 2, 3).points, 600);

    // Streak 4 on Quad: 1000 * 2.5 = 2500
    assert.equal(calculateScoreGain(0, 4, 4).points, 2500);
  });
});

