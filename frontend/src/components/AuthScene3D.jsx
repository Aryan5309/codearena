import { Component, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Float } from '@react-three/drei';
import * as THREE from 'three';

function checkWebGL() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}

class Auth3DErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function WarmCodingSculpture({ isMobile, reducedMotion }) {
  const rootRef = useRef(null);

  useFrame((state) => {
    if (!rootRef.current || reducedMotion) return;
    const t = state.clock.getElapsedTime();
    const baseYaw = -0.35 + Math.sin(t * 0.28) * 0.08;
    const pointerYaw = isMobile ? 0 : state.pointer.x * 0.16;
    const pointerPitch = isMobile ? 0 : state.pointer.y * 0.06;

    rootRef.current.rotation.y = THREE.MathUtils.lerp(
      rootRef.current.rotation.y,
      baseYaw + pointerYaw,
      0.04,
    );
    rootRef.current.rotation.x = THREE.MathUtils.lerp(
      rootRef.current.rotation.x,
      pointerPitch,
      0.04,
    );
  });

  const segments = isMobile ? 20 : 36;

  return (
    <group ref={rootRef} position={[0, -0.25, 0]} scale={isMobile ? 0.85 : 1}>
      {/* Stepped Warm Ivory Architectural Pedestal */}
      <mesh position={[-0.35, -0.75, -0.35]} receiveShadow>
        <boxGeometry args={[2.1, 0.25, 1.8]} />
        <meshStandardMaterial color="#EAE3D5" roughness={0.78} metalness={0.04} />
      </mesh>
      <mesh position={[-0.45, -0.45, -0.45]} receiveShadow>
        <boxGeometry args={[1.6, 0.35, 1.3]} />
        <meshStandardMaterial color="#F2ECE1" roughness={0.74} metalness={0.04} />
      </mesh>
      <mesh position={[-0.55, -0.05, -0.65]} receiveShadow>
        <boxGeometry args={[1.05, 0.55, 0.85]} />
        <meshStandardMaterial color="#F7F3EA" roughness={0.7} metalness={0.04} />
      </mesh>

      {/* Warm Terracotta Sphere */}
      <mesh position={[-1.18, -0.42, 0.65]}>
        <sphereGeometry args={[0.42, segments, segments]} />
        <meshStandardMaterial color="#D8785B" roughness={0.55} metalness={0.08} />
      </mesh>

      {/* Sculptural Torus Rings */}
      <mesh position={[1.15, 0.85, -0.55]} rotation={[0.4, -0.5, 0.2]}>
        <torusGeometry args={[0.44, 0.1, 16, segments]} />
        <meshStandardMaterial color="#E59872" roughness={0.48} metalness={0.12} />
      </mesh>
      <mesh position={[1.08, 1.48, -0.75]} rotation={[0.2, 0.6, 0]}>
        <torusGeometry args={[0.22, 0.06, 12, segments]} />
        <meshStandardMaterial color="#E6DFD1" roughness={0.65} metalness={0.05} />
      </mesh>

      {/* Translucent Burnt-Orange / Amber Code Laptop & Tile */}
      <group position={[0.48, -0.42, 0.42]} rotation={[0, -0.25, 0]}>
        {/* Laptop base */}
        <mesh position={[0, -0.2, 0.22]}>
          <boxGeometry args={[1.42, 0.08, 0.96]} />
          <meshStandardMaterial color="#D9CBB9" roughness={0.45} metalness={0.2} />
        </mesh>
        {/* Keyboard accent bed */}
        <mesh position={[0, -0.15, 0.18]}>
          <boxGeometry args={[1.18, 0.02, 0.6]} />
          <meshStandardMaterial color="#D95D24" roughness={0.55} metalness={0.1} />
        </mesh>
        {/* Translucent amber-glass screen */}
        <mesh position={[0, 0.34, -0.26]} rotation={[-0.2, 0, 0]}>
          <boxGeometry args={[1.42, 0.96, 0.05]} />
          <meshPhysicalMaterial
            color="#E58B5B"
            transparent
            opacity={0.72}
            roughness={0.16}
            metalness={0.08}
          />
        </mesh>
        {/* Screen code line accents */}
        <mesh position={[-0.22, 0.48, -0.22]} rotation={[-0.2, 0, 0]}>
          <boxGeometry args={[0.68, 0.05, 0.02]} />
          <meshStandardMaterial color="#FAF7F2" roughness={0.4} />
        </mesh>
        <mesh position={[-0.12, 0.34, -0.22]} rotation={[-0.2, 0, 0]}>
          <boxGeometry args={[0.88, 0.05, 0.02]} />
          <meshStandardMaterial color="#D95D24" roughness={0.4} />
        </mesh>
        <mesh position={[-0.28, 0.2, -0.22]} rotation={[-0.2, 0, 0]}>
          <boxGeometry args={[0.52, 0.05, 0.02]} />
          <meshStandardMaterial color="#FAF7F2" roughness={0.4} />
        </mesh>
      </group>

      {/* Floating { / } Burnt-Orange Glass Emblem */}
      <Float
        speed={reducedMotion ? 0 : 1.3}
        rotationIntensity={reducedMotion ? 0 : 0.08}
        floatIntensity={reducedMotion ? 0 : 0.22}
      >
        <group position={[-0.42, 0.95, 0.15]} rotation={[0.05, 0.15, 0]}>
          {/* Left brace geometry */}
          <mesh position={[-0.5, 0, 0]}>
            <boxGeometry args={[0.14, 0.78, 0.14]} />
            <meshPhysicalMaterial
              color="#D95D24"
              transparent
              opacity={0.82}
              roughness={0.18}
              metalness={0.12}
            />
          </mesh>
          {/* Center slash */}
          <mesh position={[0, 0, 0.02]} rotation={[0, 0, -0.34]}>
            <boxGeometry args={[0.13, 0.86, 0.14]} />
            <meshPhysicalMaterial
              color="#C2410C"
              transparent
              opacity={0.88}
              roughness={0.16}
              metalness={0.15}
            />
          </mesh>
          {/* Right brace geometry */}
          <mesh position={[0.5, 0, 0]}>
            <boxGeometry args={[0.14, 0.78, 0.14]} />
            <meshPhysicalMaterial
              color="#D95D24"
              transparent
              opacity={0.82}
              roughness={0.18}
              metalness={0.12}
            />
          </mesh>
        </group>
      </Float>

      {/* Small Terracotta Glass Tile Accent */}
      <mesh position={[-0.68, -0.78, 1.05]} rotation={[0, 0.35, 0]}>
        <boxGeometry args={[0.55, 0.12, 0.55]} />
        <meshPhysicalMaterial
          color="#D95D24"
          transparent
          opacity={0.78}
          roughness={0.2}
          metalness={0.1}
        />
      </mesh>
    </group>
  );
}

function AuthSceneFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center p-6">
      <svg viewBox="0 0 280 220" className="h-full max-h-[220px] w-full" aria-hidden="true">
        <polygon points="140,185 245,135 140,85 35,135" fill="#E6DFD1" />
        <polygon points="65,120 115,96 115,52 65,76" fill="#F7F3EA" stroke="#D9D5CB" />
        <circle cx="72" cy="146" r="22" fill="#D8785B" />
        <rect x="132" y="88" width="84" height="58" rx="4" fill="#E58B5B" fillOpacity="0.78" stroke="#D95D24" strokeWidth="1.5" />
        <text
          x="110"
          y="64"
          textAnchor="middle"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="30"
          fontWeight="600"
          fill="#D95D24"
        >
          {'{/}'}
        </text>
      </svg>
    </div>
  );
}

export default function AuthScene3D() {
  const [webglReady] = useState(() => checkWebGL());
  const [isMobile, setIsMobile] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mobileMq = window.matchMedia('(max-width: 767px)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');

    const sync = () => {
      setIsMobile(mobileMq.matches);
      setReducedMotion(motionMq.matches);
    };

    sync();
    mobileMq.addEventListener('change', sync);
    motionMq.addEventListener('change', sync);

    return () => {
      mobileMq.removeEventListener('change', sync);
      motionMq.removeEventListener('change', sync);
    };
  }, []);

  if (!webglReady) {
    return <AuthSceneFallback />;
  }

  return (
    <Auth3DErrorBoundary fallback={<AuthSceneFallback />}>
      <Canvas
        dpr={isMobile ? [1, 1.25] : [1, 1.6]}
        camera={{ position: [3.8, 2.5, 4.6], fov: 36 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        frameloop={reducedMotion ? 'demand' : 'always'}
        className="h-full w-full"
      >
        <ambientLight intensity={0.95} color="#FFFBF5" />
        <directionalLight position={[5, 7, 5]} intensity={1.55} color="#FFF7ED" />
        <directionalLight position={[-4, 3, -3]} intensity={0.45} color="#E6DFD1" />
        <pointLight position={[2, 1.5, 2.5]} intensity={0.5} color="#D95D24" />

        <Suspense fallback={null}>
          <WarmCodingSculpture isMobile={isMobile} reducedMotion={reducedMotion} />
          {!isMobile && (
            <ContactShadows
              position={[0, -1.05, 0]}
              opacity={0.22}
              scale={6.5}
              blur={2.5}
              far={3}
              resolution={192}
              color="#78350F"
            />
          )}
        </Suspense>
      </Canvas>
    </Auth3DErrorBoundary>
  );
}
