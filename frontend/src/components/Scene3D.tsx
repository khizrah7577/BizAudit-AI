import { Canvas, useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'

const BARS = [0.7, 1.2, 0.9, 1.6, 2.1]

function Model() {
  const group = useRef<Group>(null)
  const rings = useRef<Group>(null)
  useFrame(({ clock, pointer }) => {
    const t = clock.elapsedTime
    if (group.current) {
      group.current.rotation.y = Math.sin(t * 0.35) * 0.35 + pointer.x * 0.25
      group.current.rotation.x = 0.15 - pointer.y * 0.1
    }
    if (rings.current) rings.current.rotation.z = t * 0.15
  })
  return (
    <group ref={group}>
      <mesh position={[0, -1.35, 0]}>
        <boxGeometry args={[3.6, 0.15, 1.8]} />
        <meshStandardMaterial color="#171726" metalness={0.6} roughness={0.35} />
      </mesh>
      {BARS.map((h, i) => (
        <mesh key={i} position={[-1.3 + i * 0.65, -1.27 + h / 2, 0]}>
          <boxGeometry args={[0.4, h, 0.4]} />
          <meshStandardMaterial color={i % 2 ? '#22d3ee' : '#8b5cf6'} emissive={i % 2 ? '#0e7490' : '#5b21b6'} emissiveIntensity={0.6} />
        </mesh>
      ))}
      <mesh position={[0.9, 1.25, -0.3]}>
        <icosahedronGeometry args={[0.55, 1]} />
        <meshStandardMaterial color="#c4b5fd" wireframe />
      </mesh>
      <group ref={rings} position={[0, 0.1, -0.8]}>
        <mesh><torusGeometry args={[2.1, 0.015, 8, 96]} /><meshBasicMaterial color="#8b5cf6" /></mesh>
        <mesh position={[2.1, 0, 0]}><sphereGeometry args={[0.09, 16, 16]} /><meshBasicMaterial color="#22d3ee" /></mesh>
      </group>
    </group>
  )
}

export default function Scene3D() {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 6], fov: 45 }} gl={{ antialias: true, alpha: true }} aria-hidden="true">
      <ambientLight intensity={0.7} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} />
      <pointLight position={[-4, 1, 2]} intensity={20} color="#22d3ee" />
      <Model />
    </Canvas>
  )
}
