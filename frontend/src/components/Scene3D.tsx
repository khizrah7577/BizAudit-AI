import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CatmullRomCurve3, Vector3, type Group } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

type V3 = [number, number, number]
const C = { paper: '#fffaf3', lavender: '#cbb8f5', plum: '#7b5dd6', pink: '#f7b3c4', peach: '#fbc09a', sky: '#a5cbf2', line: '#e6daf6' }

const Clay = ({ color }: { color: string }) => <meshStandardMaterial color={color} roughness={0.62} />

function Block({ size, color, at, radius = 0.08 }: { size: V3; color: string; at: V3; radius?: number }) {
  const [w, h, d] = size
  const geometry = useMemo(() => new RoundedBoxGeometry(w, h, d, 4, Math.min(radius, w / 2, h / 2, d / 2)), [w, h, d, radius])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} position={at} castShadow receiveShadow><Clay color={color} /></mesh>
}

/** Gentle bobbing, each piece slightly out of step with the others. */
function Float({ at, tilt = [0, 0, 0], phase, children }: { at: V3; tilt?: V3; phase: number; children: ReactNode }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime * 0.8 + phase
    ref.current.position.y = at[1] + Math.sin(t) * 0.09
    ref.current.rotation.z = tilt[2] + Math.sin(t * 0.7) * 0.05
  })
  return <group ref={ref} position={at} rotation={tilt}>{children}</group>
}

function Bars() {
  const refs = useRef<(Group | null)[]>([])
  const bars: [number, string][] = [[0.55, C.sky], [0.85, C.pink], [0.7, C.peach], [1.15, C.plum]]
  useFrame(({ clock }) => refs.current.forEach((g, i) => {
    const p = Math.min(1, Math.max(0, clock.elapsedTime * 0.9 - i * 0.15))
    g?.scale.setY(Math.max(0.02, 1 - (1 - p) ** 3))
  }))
  return <>{bars.map(([h, color], i) => <group key={i} ref={(g) => { refs.current[i] = g }} position={[0.2 + i * 0.36, -1.02, 0.28]}><Block size={[0.25, h, 0.25]} color={color} at={[0, h / 2, 0]} /></group>)}</>
}

function Browser() {
  return (
    <group>
      <Block size={[3.9, 2.9, 0.26]} color={C.paper} at={[0, 0, 0]} radius={0.13} />
      <Block size={[3.62, 0.36, 0.1]} color={C.lavender} at={[0, 1.14, 0.14]} />
      {[C.pink, C.peach, C.sky].map((c, i) => <mesh key={c} position={[-1.58 + i * 0.22, 1.14, 0.22]}><sphereGeometry args={[0.07, 20, 20]} /><Clay color={c} /></mesh>)}
      <Block size={[1.55, 0.95, 0.12]} color={C.pink} at={[-0.98, 0.32, 0.16]} />
      <mesh position={[-1.38, 0.5, 0.26]} castShadow><sphereGeometry args={[0.14, 24, 24]} /><Clay color={C.peach} /></mesh>
      <Block size={[1.4, 0.15, 0.09]} color={C.plum} at={[0.86, 0.66, 0.15]} />
      <Block size={[1.05, 0.12, 0.08]} color={C.line} at={[0.68, 0.4, 0.15]} />
      <Block size={[1.25, 0.12, 0.08]} color={C.line} at={[0.78, 0.18, 0.15]} />
      {[-0.42, -0.66, -0.9].map((y, i) => <Block key={y} size={[1.5 - i * 0.28, 0.12, 0.08]} color={C.line} at={[-1 - i * 0.14, y, 0.15]} />)}
      <Bars />
    </group>
  )
}

function Magnifier() {
  return (
    <group>
      <mesh castShadow><torusGeometry args={[0.5, 0.1, 20, 56]} /><Clay color={C.plum} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.45, 0.45, 0.04, 48]} /><meshStandardMaterial color="#dcecff" transparent opacity={0.4} roughness={0.1} /></mesh>
      <mesh position={[0.6, -0.6, 0]} rotation={[0, 0, Math.PI / 4]} castShadow><capsuleGeometry args={[0.11, 0.55, 8, 20]} /><Clay color={C.pink} /></mesh>
    </group>
  )
}

function Dial() {
  const arc = Math.PI * 1.45
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow><cylinderGeometry args={[0.66, 0.66, 0.16, 56]} /><Clay color={C.paper} /></mesh>
      <mesh position={[0, 0, 0.1]} rotation={[0, 0, -Math.PI * 0.225]}><torusGeometry args={[0.44, 0.075, 16, 56, arc]} /><Clay color={C.sky} /></mesh>
      <mesh position={[0, 0, 0.11]} rotation={[0, 0, Math.PI * 0.2]}><torusGeometry args={[0.44, 0.08, 16, 56, arc * 0.7]} /><Clay color={C.peach} /></mesh>
    </group>
  )
}

function Check() {
  const curve = useMemo(() => new CatmullRomCurve3([new Vector3(-0.2, 0, 0), new Vector3(-0.05, -0.15, 0), new Vector3(0.22, 0.17, 0)], false, 'catmullrom', 0.05), [])
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.44, 0.44, 0.17, 48]} /><Clay color={C.lavender} /></mesh>
      <mesh position={[0, 0, 0.12]}><tubeGeometry args={[curve, 32, 0.055, 12]} /><Clay color={C.paper} /></mesh>
    </group>
  )
}

function Rig({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null)
  useFrame(({ pointer }, delta) => {
    if (!ref.current) return
    const k = 1 - Math.exp(-3 * delta)
    ref.current.rotation.y += (-0.34 + pointer.x * 0.16 - ref.current.rotation.y) * k
    ref.current.rotation.x += (0.12 - pointer.y * 0.08 - ref.current.rotation.x) * k
  })
  return <group ref={ref} rotation={[0.12, -0.34, 0]}>{children}</group>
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
      <Canvas shadows flat dpr={[1, 1.75]} frameloop={visible ? 'always' : 'never'} camera={{ position: [0, 0, 8.7], fov: 38 }} gl={{ antialias: true, alpha: true }}>
        <hemisphereLight args={['#ffffff', '#fbe3ea', 2.35]} />
        <directionalLight position={[-3, 5, 6]} intensity={1.35} castShadow shadow-mapSize={[1024, 1024]} shadow-radius={6} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} />
        <Rig>
          <Browser />
          <Float at={[-1.95, -1.1, 0.95]} tilt={[0, 0.2, 0.1]} phase={0}><Magnifier /></Float>
          <Float at={[1.95, 1.25, 0.7]} tilt={[0, -0.15, 0]} phase={2}><Dial /></Float>
          <Float at={[-1.95, 1.5, 0.55]} tilt={[0, 0.25, -0.1]} phase={4}><Check /></Float>
        </Rig>
      </Canvas>
    </div>
  )
}
