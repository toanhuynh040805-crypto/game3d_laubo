// The staff GLB is authored at 1.80 m, then uniformly scaled per employee.
import * as T from 'three'
export function tailor(body, person) {
  body.scale.setScalar(person.height / 1.8)
  const done = new Set()
  body.traverse((part) => {
    if (part.userData.anatomical_head) {
      part.position.y -= 0.018
      part.scale.set(1.04, 1.058, 1.04)
    }
    if (!part.isMesh || done.has(part.geometry)) return
    const parent = part.parent.userData.name || part.parent.name
    if (!parent.includes('đồng phục')) return
    const g = part.geometry,
      attr = g.attributes.position
    done.add(g)
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i),
        y = attr.getY(i),
        z = attr.getZ(i)
      // Taper the neck, slope the shoulders and flatten the two collar flaps.
      if (
        y > 1.46 &&
        Math.abs(x) < 0.09 &&
        Math.abs(z) < 0.086 &&
        part.material.name.includes('da NV')
      ) {
        attr.setXYZ(i, x * 0.78, y, z * 0.82)
      } else if (y > 1.38 && Math.abs(x) > 0.14) {
        attr.setY(i, y - (Math.abs(x) - 0.14) * 0.32)
      } else if (
        y > 1.36 &&
        Math.abs(x) < 0.13 &&
        z < -0.09 &&
        part.material.name.includes('viền')
      ) {
        attr.setZ(i, -0.131 + (z + 0.13) * 0.38)
      }
    }
    attr.needsUpdate = true
    g.computeVertexNormals()
  })
}
export function footShadow() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d'),
    gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(20,8,4,0.63)')
  gradient.addColorStop(1, 'rgba(20,8,4,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.05, 0.76),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.018
  return shadow
}
