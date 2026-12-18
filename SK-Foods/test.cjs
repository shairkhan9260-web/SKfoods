const test = require("node:test"),
  assert = require("node:assert/strict"),
  { price } = require("./server.cjs");
test("Menu price ignores client totals", () =>
  assert.equal(price([{ id: 0, qty: 2, unit: 0 }])[0].unit, 13));
test("Custom pricing includes paid and free toppings", () =>
  assert.equal(
    price([{ id: 0, custom: true, qty: 1, extras: [0, 4] }])[0].unit,
    13,
  ));
test("Rejects unknown or duplicate extras, negative quantities and invalid burgers", () => {
  for (const change of [
    { extras: [0, 0] },
    { extras: [9] },
    { qty: -1 },
    { id: 9 },
    { qty: 0 },
  ])
    assert.throws(() => price([{ id: 0, qty: 1, custom: true, ...change }]));
});
