# 2027-01-01 crossing glass (1.52.0)

- New recipe `crossing-glass-depth-peeling` (WebGLRenderer): the nearest layers peeled off pixel by pixel, the rest in three's order. Test: `tests/crossing-glass-recipe.test.mjs`.
- `transparency-and-blending`: what `oitPass` is good for and not, its weight at product-viewer distance, a fitted `weightNode`, `depthWrite: false` first.
- Trap found on the way: after three's two-pass draw of a see-through double-sided material, switching `forceSinglePass` needs `needsUpdate`.
- Numbers: `ai-docs/research/2027-01-01-transparency-order.md`. Source: The Modern Vulkan Cookbook, ch. 5.
