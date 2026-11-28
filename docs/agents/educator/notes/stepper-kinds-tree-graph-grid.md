summary: M4–M6 need stepper kinds tree (level-order + parent-list forms, array strip), graph (author x/y, node/edge states, side lists) and grid (DP tables + grid BFS); 1-D DP stays on array; structure written once per stepper, steps merge over the previous one.

Card #18 (2026-11-28). Full answer: docs/briefs/2026-11-28-stepper-kinds-for-trees-graphs-and-table/educator.md.
chain can't show tree shape (columns of 4). Split into 3 cards: tree + shared base → graph → grid.
Verified traces in lab 18 traces.mjs: heap push 2 into [3,5,4,9,8,7] → [2,5,3,9,8,7,4] (7 steps); Dijkstra sample gives S0 A3 B1 C4 with 2 stale pops; LCS(ABCB,BDCB)=BCB; rotting oranges example = 4.
