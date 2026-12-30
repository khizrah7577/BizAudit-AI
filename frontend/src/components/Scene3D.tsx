import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Color, DoubleSide, Object3D, type Group, type InstancedMesh } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

type V3 = [number, number, number]
const BEADS = ['#7b5dd6', '#ff8f4d', '#ffc42e', '#4da3f5', '#35b881', '#f7628f', '#f0624a', '#22aab1']
const C = { paper: '#fffaf3', plum: '#7b5dd6', pink: '#ffa6c4', peach: '#ffbf94', sky: '#93caff', yellow: '#ffd45c', mint: '#8adfb9', line: '#eadff8' }
const JAR = { y: -2.05, radius: 0.98, height: 2.1 }

const Clay = ({ color }: { color: string }) => <meshStandardMaterial color={color} roughness={0.55} />

function Block({ size, color, at, radius = 0.08 }: { size: V3; color: string; at: V3; radius?: number }) {
  const [w, h, d] = size
  const geometry = useMemo(() => new RoundedBoxGeometry(w, h, d, 4, Math.min(radius, w / 2, h / 2, d / 2)), [w, h, d, radius])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} position={at} castShadow receiveShadow><Clay color={color} /></mesh>
}

/** A web page made of clay, tipped forward so its contents run out of the bottom edge. */
function Page() {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime
    ref.current.position.y = 1.32 + Math.sin(t * 0.9) * 0.06
    ref.current.rotation.z = -0.12 + Math.sin(t * 0.7) * 0.025
  })
  return (
    <group ref={ref} position={[0, 1.32, 0]} rotation={[0.1, -0.2, -0.12]}>
      <Block size={[3.1, 2.45, 0.34]} color={C.paper} at={[0, 0, 0]} radius={0.17} />
      <Block size={[2.8, 0.34, 0.12]} color={C.plum} at={[0, 0.93, 0.17]} />
      {[C.pink, C.yellow, C.mint].map((c, i) => <mesh key={c} position={[-1.2 + i * 0.2, 0.93, 0.27]}><sphereGeometry args={[0.065, 18, 18]} /><Clay color={c} /></mesh>)}
      <Block size={[1.3, 0.9, 0.16]} color={C.peach} at={[-0.7, 0.2, 0.2]} radius={0.1} />
      <mesh position={[-0.98, 0.36, 0.34]} castShadow><sphereGeometry args={[0.15, 24, 24]} /><Clay color={C.yellow} /></mesh>
      <Block size={[0.7, 0.22, 0.12]} color={C.pink} at={[-0.5, 0.0, 0.32]} />
      {[[1.1, 0.5, C.plum], [0.86, 0.26, C.line], [1, 0.05, C.line]].map(([w, y, c]) => <Block key={y as number} size={[w as number, 0.13, 0.1]} color={c as string} at={[0.15 + (w as number) / 2, y as number, 0.18]} />)}
      {[C.sky, C.mint, C.pink].map((c, i) => <Block key={c} size={[0.8, 0.52, 0.14]} color={c} at={[-0.93 + i * 0.93, -0.72, 0.19]} radius={0.1} />)}
    </group>
  )
}

/** Beads that have landed form a pile; the rest fall from the page into the jar, over and over. */
function Beads() {
  const ref = useRef<InstancedMesh>(null)
  const { rest, falling, dummy } = useMemo(() => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const rest: V3[] = []
    for (let layer = 0; layer < 5; layer++) for (let i = 0; i < 17; i++) {
      const a = (i / 17) * Math.PI * 2 * 1.62 + layer, r = Math.sqrt((i + 0.5) / 17) * (0.78 - layer * 0.05)
      rest.push([Math.cos(a * 2.4) * r, JAR.y - JAR.height / 2 + 0.19 + layer * 0.2 + random() * 0.05, Math.sin(a * 2.4) * r])
    }
    const falling = Array.from({ length: 26 }, () => ({ x: random() - 0.5, z: random() - 0.5, at: random(), size: 0.7 + random() * 0.45 }))
    return { rest, falling, dummy: new Object3D() }
  }, [])
  const total = rest.length + falling.length

  useLayoutEffect(() => {
    const mesh = ref.current!
    const color = new Color()
    for (let i = 0; i < total; i++) mesh.setColorAt(i, color.set(BEADS[(i * 5 + (i >> 3)) % BEADS.length]))
    rest.forEach((p, i) => { dummy.position.set(...p); dummy.scale.setScalar(1); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix) })
    mesh.instanceColor!.needsUpdate = true
  }, [rest, total, dummy])

  useFrame(({ clock }) => {
    const mesh = ref.current
    if (!mesh) return
    const floor = JAR.y - JAR.height / 2 + 1.1
    falling.forEach((b, i) => {
      const p = (clock.elapsedTime * 0.34 + b.at) % 1
      const fall = p * p
      const narrow = 1 - Math.min(1, p * 1.5) * 0.45
      dummy.position.set(-0.12 + b.x * 1.9 * narrow, 0.02 + (floor - 0.02) * fall, 0.12 + b.z * 0.7)
      dummy.scale.setScalar(b.size * Math.min(1, p * 7, (1 - p) * 9))
      dummy.updateMatrix()
      mesh.setMatrixAt(rest.length + i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[undefined, undefined, total]} castShadow frustumCulled={false}><sphereGeometry args={[0.145, 18, 18]} /><meshStandardMaterial roughness={0.35} /></instancedMesh>
}

function Jar() {
  return (
    <group position={[0, JAR.y, 0]}>
      <mesh renderOrder={2}><cylinderGeometry args={[JAR.radius, JAR.radius * 0.94, JAR.height, 56, 1, true]} /><meshPhysicalMaterial color="#e4f2ff" transparent opacity={0.26} roughness={0.05} side={DoubleSide} depthWrite={false} /></mesh>
      <mesh position={[0, JAR.height / 2, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[JAR.radius, 0.045, 14, 64]} /><meshStandardMaterial color="#f4faff" roughness={0.1} /></mesh>
      <mesh position={[0, -JAR.height / 2, 0]} receiveShadow><cylinderGeometry args={[JAR.radius * 0.94, JAR.radius * 0.9, 0.09, 56]} /><meshStandardMaterial color="#eaf4ff" roughness={0.2} /></mesh>
      <mesh position={[0, 0.52, 0]}><cylinderGeometry args={[JAR.radius + 0.025, JAR.radius + 0.022, 0.24, 56, 1, true]} /><meshStandardMaterial color={C.plum} roughness={0.4} side={DoubleSide} /></mesh>
    </group>
  )
}

function Rig({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null)
  useFrame(({ pointer }, delta) => {
    if (!ref.current) return
    const k = 1 - Math.exp(-3 * delta)
    ref.current.rotation.y += (pointer.x * 0.24 - ref.current.rotation.y) * k
    ref.current.rotation.x += (0.1 - pointer.y * 0.07 - ref.current.rotation.x) * k
  })
  return <group ref={ref} rotation={[0.1, 0, 0]}>{children}</group>
}

export default function Scene3D() {
  const box = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    // Stop drawing when the scene is scrolled away.
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    if (box.current) observer.observe(box.current)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={box} className="h-full w-full" aria-hidden="true">
      <Canvas shadows flat dpr={[1, 1.75]} frameloop={visible ? 'always' : 'never'} camera={{ position: [0, 0, 10.6], fov: 36 }} gl={{ antialias: true, alpha: true }}>
        <hemisphereLight args={['#ffffff', '#ffe3d6', 2.3]} />
        <directionalLight position={[-3, 6, 6]} intensity={1.5} castShadow shadow-mapSize={[1024, 1024]} shadow-radius={6} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} />
        <Rig><Page /><Beads /><Jar /></Rig>
      </Canvas>
    </div>
  )
}
