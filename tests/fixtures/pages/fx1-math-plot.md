---
id: fx1
title: Math and plot fixture
goals: [read math, move a plot]
---

::: concept #01
## Mean squared error
The prediction is $\hat y_i = m x_i + b$ and the loss averages the squared residuals:

$$
\mathrm{MSE} = \frac{1}{n}\sum_{i=1}^{n} (y_i - \hat y_i)^2
$$

A long formula must scroll sideways inside its own box:

$$
S = (y_1-\hat y_1)^2 + (y_2-\hat y_2)^2 + (y_3-\hat y_3)^2 + (y_4-\hat y_4)^2 + (y_5-\hat y_5)^2 + (y_6-\hat y_6)^2 + (y_7-\hat y_7)^2 + (y_8-\hat y_8)^2 + (y_9-\hat y_9)^2 + (y_{10}-\hat y_{10})^2 + (y_{11}-\hat y_{11})^2 + (y_{12}-\hat y_{12})^2
$$
:::

::: plot #02
Move $m$ and $b$ until the MSE stops falling.
```json
{ "x": [0, 7], "y": [0, 9],
  "points": [[1, 1.8], [2, 3.1], [3, 3.9], [4, 5.2], [5, 5.8], [6, 7.1]],
  "params": { "m": { "min": -1, "max": 3, "step": 0.05, "value": 0.5 },
              "b": { "min": -2, "max": 4, "step": 0.1, "value": 0 } },
  "fns": [ { "fn": "m * x + b" } ],
  "residuals": true,
  "readouts": [ { "label": "MSE", "expr": "points.reduce((s, [x, y]) => s + (y - (m * x + b)) ** 2, 0) / points.length" } ] }
```
:::

::: exercise #03 kind=mcq
Which one is the mean squared error of $n$ points?
- [x] $\frac{1}{n}\sum (y_i - \hat y_i)^2$
- [ ] $\sum \lvert y_i - \hat y_i \rvert$
```hint
Divide by $n$ and square each residual.
```
:::

::: recall #04
### What does $\hat y$ denote?
The predicted value $\hat y$ for an input.
:::

::: plot #05
Ranges that leave out 0 keep their axes: move $k$.
```json
{ "x": [100, 1000], "y": [50, 100],
  "params": { "k": { "min": 0, "max": 1, "step": 0.05, "value": 0.5 } },
  "fns": [ { "fn": "50 + k * x / 20" } ],
  "readouts": [ { "label": "f(500)", "expr": "50 + k * 25" } ] }
```
:::
