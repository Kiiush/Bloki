import * as T from "three";

// Reuse the kit's geometry and material. Stage releases the instance buffers on scene change.
export function motionBatch(model: T.Mesh, count: number) {
  const batch = new T.InstancedMesh(model.geometry, model.material, count);
  batch.frustumCulled = false;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  model.parent!.add(batch);
  model.removeFromParent();
  return batch;
}

// Keep local transforms so the ring and each moving arm can still turn independently.
export function batchTrim(parent: T.Object3D) {
  const sets = new Map<T.BufferGeometry, T.Mesh[]>();
  for (const o of parent.children) {
    if (
      !(o instanceof T.Mesh) ||
      o instanceof T.InstancedMesh ||
      o.children.length
    )
      continue;
    if (!sets.has(o.geometry)) sets.set(o.geometry, []);
    sets.get(o.geometry)!.push(o);
  }
  for (const [geo, parts] of sets) {
    if (parts.length < 2 || parts.some((o) => o.material !== parts[0].material))
      continue;
    const batch = new T.InstancedMesh(geo, parts[0].material, parts.length);
    batch.receiveShadow = true;
    parent.add(batch);
    parts.forEach((part, i) => {
      part.updateMatrix();
      batch.setMatrixAt(i, part.matrix);
      part.removeFromParent();
    });
  }
}
