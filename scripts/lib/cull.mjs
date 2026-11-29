// tw perf --cull-report: find instanced and batched meshes that frustum culling can never drop.
// harvestwright: mrdoob-slop-newyork https://github.com/mrdoob/slop-newyork tier - 2026-11-28
// One InstancedMesh scattered over a whole map has a bounding sphere as big as the map, so it is
// always "in view" and every instance is transformed in every pass (view and each shadow cascade).
// Method from slop-newyork's chunked culling (MIT), written fresh: flag such meshes, suggest cells.

// Runs in the page. Bounds are world-space spheres; the scene radius is the union of every mesh's sphere.
export const CULL_REPORT_JS = `(() => {
  const t = window.__tw && window.__tw.target ? window.__tw.target() : {};
  const scene = t.scene, camera = t.camera;
  if (!scene) throw new Error('no scene found for --cull-report');
  scene.updateMatrixWorld(true);
  const all = [];
  scene.traverse((o) => {
    if (!o.isMesh && !o.isPoints && !o.isLine) return;
    if (o.isInstancedMesh || o.isBatchedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); }
    else if (o.geometry && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const bs = (o.isInstancedMesh || o.isBatchedMesh) ? o.boundingSphere : o.geometry && o.geometry.boundingSphere;
    if (!bs) return;
    const c = bs.center.clone().applyMatrix4(o.matrixWorld);
    const r = bs.radius * o.matrixWorld.getMaxScaleOnAxis();
    all.push({ o, c, r });
  });
  if (!all.length) return { meshes: [], flagged: 0, sceneRadius: 0 };
  const mid = all.reduce((m, x) => m.add(x.c), all[0].c.clone().multiplyScalar(0)).multiplyScalar(1 / all.length);
  const sceneRadius = Math.max(...all.map((x) => x.c.distanceTo(mid) + x.r));
  const far = camera && camera.far ? camera.far : Infinity;
  const meshes = all.filter((x) => x.o.isInstancedMesh || x.o.isBatchedMesh).map(({ o, r }) => {
    const count = o.isInstancedMesh ? o.count : (o._instanceInfo ? o._instanceInfo.length : o.instanceCount || 0);
    const why = [];
    if (o.frustumCulled === false) why.push('frustumCulled is false');
    if (r >= far) why.push('bounds radius ' + Math.round(r) + ' >= camera far ' + Math.round(far));
    else if (all.length > 1 && r >= 0.5 * sceneRadius) why.push('bounds radius ' + Math.round(r) + ' is over half the scene radius ' + Math.round(sceneRadius));
    const flag = count >= 100 && why.length > 0;
    return { name: o.name || o.type, type: o.isInstancedMesh ? 'InstancedMesh' : 'BatchedMesh', count, radius: +r.toFixed(2), castShadow: !!o.castShadow, flag, why };
  });
  return { meshes, flagged: meshes.filter((m) => m.flag).length, sceneRadius: +sceneRadius.toFixed(2), far };
})()`;

export function formatCull(r) {
  if (!r.meshes.length) return 'no InstancedMesh or BatchedMesh in the scene';
  const lines = r.meshes.map((m) => `${m.flag ? 'FAIL' : 'ok  '} ${m.type} "${m.name}" ${m.count} instances, radius ${m.radius}${m.castShadow ? ', casts shadow' : ''}${m.flag ? ': never culled (' + m.why.join('; ') + '); split it into spatial cells, hide small props past a size-based distance, give big shadow casters shadow-only proxies' : ''}`);
  return [`scene radius ${r.sceneRadius}, camera far ${r.far}`, ...lines, `${r.flagged} never-culled mesh(es)`].join('\n');
}
