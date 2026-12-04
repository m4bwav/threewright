# Seed: trace a raster image into extruded 3D shapes

Status: backlog seed (harvest 2026-12-04, item ms-handwriting, source limin112/min-skill handwriting-stand-up; ideas only)

Gap: nothing in threewright turns a photo or scan (handwriting, a logo, a silhouette) into outlines with holes and
then into `ExtrudeGeometry` hinged at a baseline so pieces can "stand up" off a page. Single-file packaging
(`tw pack`), timelines (kb/recipes/film-timeline-director.md) and paper stages
(kb/recipes/multiplane-paper-diorama.md) are already covered.

Method seen (paraphrased): threshold the ink inside a region of interest (Otsu), drop ink already present in the
first frame of a recording, group connected components into at most ~8 pieces, keep contours with their holes,
smooth them, give each piece a pivot on its baseline, inpaint the plate so the paper is clean where pieces lift,
and write a trace-check image for a person to look at before animating. The source renders with stacked CSS
layers, not WebGL.

Proposed recipe: kb/recipes/trace-image-to-extruded-shapes.md (Shape with holes -> ExtrudeGeometry -> parent to a
baseline pivot; potrace-style SVG -> SVGLoader as the no-dependency route). A `tw trace` command waits until a
project needs it; it would add a tracing dependency against the package size budget.
